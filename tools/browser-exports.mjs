import {scriptValue} from './script-data.mjs';
import {open, lstat, unlink} from 'node:fs/promises';
import {createHash, randomUUID} from 'node:crypto';
import path from 'node:path';
import {browserAssetRuntime} from './browser-asset-transfer.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';

const MiB=1024*1024;
const debuggerBudget=maxBytes=>Math.min(128*MiB,maxBytes);
const limits={archive:32*MiB,blob:64*MiB,resource:16*MiB,pdf:64*MiB};
function positive(n,name){if(!Number.isSafeInteger(n)||n<=0)throw new Error(`${name} must be a positive safe integer`);return n;}
function streamLimits(maxBytes,chunkBytes){positive(maxBytes,'maxBytes');positive(chunkBytes,'chunkBytes');if(chunkBytes>4*MiB)throw new Error('chunkBytes must not exceed 4 MiB');}
function outputPath(output){if(typeof output!=='string'||!output)throw new Error('An output path is required');return path.resolve(output);}
async function artifact(output,write){
 const file=outputPath(output); const fh=await open(file,'wx',0o600); let stat;
 try{stat=await fh.stat();const matches=async()=>{try{const current=await lstat(file);return current.dev===stat.dev&&current.ino===stat.ino;}catch{return false;}};const verify=async()=>{if(!await matches())throw Object.assign(Error('Artifact path changed; result not published'),{code:'ARTIFACT_REPLACED'});};await verify();const result=await write(fh);await fh.close();await verify();return {output:file,...result};}
 catch(e){try{await fh.close();}catch{}try{const current=await lstat(file);if(stat&&current.dev===stat.dev&&current.ino===stat.ino)await unlink(file);}catch{}throw e;}
}
async function put(fh,buffer){let offset=0;while(offset<buffer.length){const {bytesWritten}=await fh.write(buffer,offset,buffer.length-offset);if(!bytesWritten)throw new Error('File write made no progress');offset+=bytesWritten;}}
async function bufferArtifact(output,buffer,maxBytes){positive(maxBytes,'maxBytes');if(buffer.length>maxBytes)throw new Error('Output exceeds maxBytes');return artifact(output,async fh=>{await put(fh,buffer);return {bytes:buffer.length,sha256:createHash('sha256').update(buffer).digest('hex')};});}
async function streamToHandle(client,tabId,handle,fh,maxBytes,chunkBytes){
 streamLimits(maxBytes,chunkBytes);let bytes=0,reads=0;const hash=createHash('sha256');
 while(true){const remaining=maxBytes-bytes+1,size=Math.min(chunkBytes,remaining);
  const r=await client.cdp(tabId,'IO.read',{handle,size},{maxPayloadBytes:4*size+4096});
  if(typeof r.data!=='string')throw new Error('Invalid IO.read response');
  const expected=Buffer.byteLength(r.data,r.base64Encoded?'base64':'utf8');
  if(expected>size)throw captureByteLimit(bytes+expected,maxBytes);
  const b=Buffer.from(r.data,r.base64Encoded?'base64':'utf8');bytes+=b.length;if(bytes>maxBytes)throw new Error('Output exceeds maxBytes');await put(fh,b);hash.update(b);reads++;if(r.eof)break;if(!b.length)throw new Error('IO.read made no progress');}
 return {bytes,reads,sha256:hash.digest('hex')};
}
async function streamArtifact(client,tabId,handle,output,maxBytes,chunkBytes){
 streamLimits(maxBytes,chunkBytes);return artifact(output,fh=>streamToHandle(client,tabId,handle,fh,maxBytes,chunkBytes));
}
const archiveWarnings=['MHTML may contain sensitive page and embedded frame/resource data.','Snapshot is not a complete replay of runtime state; frame and resource coverage is browser-dependent.','MHTML is produced in browser memory before the local size limit is checked.'];
const domWarnings=['Snapshot may contain sensitive document and frame content.','Coverage of frames, processes, runtime state and layout is not guaranteed.','Even compact mode acquires the full CDP snapshot. Use a scoped page read when you only need selected content.'];
export function captureBudget(maxBytes,{scope='output',check='after-acquisition',measuredBytes=null}={}){
 return {scope,maxBytes,check,measuredBytes,browserProduction:'no byte quota'};
}
export function captureByteLimit(observed,limit,scope='output'){
 return Object.assign(Error('Output exceeds maxBytes after acquisition'),{code:'OBSERVATION_BYTE_LIMIT',
  dispatch:'read-completed',effectUnknown:false,
  diagnostic:{kind:'data-boundary066',phase:'output',reason:'maxBytes',scope,limit,observed,
   next:'No oversized artifact was published. Use a scoped capture or select a larger output budget.'}});
}
const resourceWarnings=[
 'NEW RESOURCE GET: Chrome fetches the selected same-origin URL. The export streams decoded response bytes under the configured local limit.',
 'Redirects are refused. Browser policy, CSP, and service workers can affect the result. The original page request is not replayed.'
];

function resourceFrame(tree){
 const f=tree?.frameTree?.frame;
 if(typeof f?.id!=='string'||!f.id||typeof f.loaderId!=='string'||!f.loaderId||typeof f.url!=='string'||!f.url)
  throw Object.assign(Error('Chrome main-frame identity unavailable for safe resource retrieval'),{code:'RESOURCE_CONTEXT_UNAVAILABLE'});
 return {id:f.id,loaderId:f.loaderId,url:f.url+(f.urlFragment??'')};
}

async function resourceContext(client,tabId,frame,guard){
 const options={admissionGuard:guard.check};
 let watch;
 try{
  guard.check();
  ({handle:watch}=await client.watch(tabId,['Runtime.executionContextCreated'],{
   rootOnly:true,capacity:128,maxBytes:262144,ttlMs:30000
  }));
  const worldName='DevAiAye-resource-'+randomUUID();
  await client.cdp(tabId,'Runtime.enable',{},options);
  const world=await client.cdp(tabId,'Page.createIsolatedWorld',{
   frameId:frame.id,worldName,grantUniveralAccess:false
  },options);
  guard.check();
  const observation=await client.readWatch(watch);
  const matches=(observation?.entries??[]).filter(event=>{
   const c=event.params?.context;
   return event.method==='Runtime.executionContextCreated'&&event.source?.tabId===tabId&&
    event.source.sessionId===undefined&&c?.name===worldName&&Number.isSafeInteger(c.id)&&c.id===world.executionContextId&&
    c.auxData?.type==='isolated'&&c.auxData.frameId===frame.id;
  });
  const uniqueContextId=matches[0]?.params?.context?.uniqueId;
  if(observation?.closed!==false||observation.reset!==false||matches.length!==1||typeof uniqueContextId!=='string'||!uniqueContextId)
   throw Error('Exact isolated resource context was not observed');
  await checkResourceFrame(client,tabId,frame,guard);
  return uniqueContextId;
 }catch(cause){
  if(['CLAIM_CHANGED','RESOURCE_SOURCE_CHANGED'].includes(cause.code))throw cause;
  throw Object.assign(Error('An isolated Chrome context is required for resource retrieval'),{code:'RESOURCE_CONTEXT_UNAVAILABLE',cause});
 }finally{
  if(watch)await client.closeWatch(watch).catch(()=>{});
 }
}

async function checkResourceFrame(client,tabId,expected,guard){
 const actual=resourceFrame(await client.cdp(tabId,'Page.getFrameTree',{}, {admissionGuard:guard.check}));
 guard.check();
 if(actual.id!==expected.id||actual.loaderId!==expected.loaderId||actual.url!==expected.url)
  throw Object.assign(Error('Page changed during resource retrieval'),{code:'RESOURCE_SOURCE_CHANGED'});
}

async function readResource(client,tabId,{frame,target,maxBytes,chunkBytes,includeCredentials,disableCache,guard},fh,progress){
 const uniqueContextId=await resourceContext(client,tabId,frame,guard);
 const id=randomUUID(),source={url:frame.url};
 const call=async request=>{
  guard.check();
  const expression=`(${browserAssetRuntime.toString()})(${scriptValue({...request,id,source,resource:true})})`;
  if(request.op==='open')progress.requestAttempted=true;
  let r;
  try{
   r=await client.cdp(tabId,'Runtime.evaluate',{uniqueContextId,expression,awaitPromise:true,returnByValue:true},{
    admissionGuard:guard.check,sensitiveCode:true
   });
  }catch(error){
   if(request.op==='open'&&error.dispatch==='not-attempted')progress.requestAttempted=false;
   throw error;
  }
  guard.check();
  if(r?.exceptionDetails||!Object.hasOwn(r?.result??{},'value'))throw Error('Isolated resource reader unavailable');
  return r.result.value;
 };
 try{
  const r=await call({op:'open',url:target.href,includeCredentials,disableCache,timeoutMs:300000});
  if(r?.failure==='redirect-blocked'){
   progress.responseObserved=true;
   throw Object.assign(Error('Resource redirect blocked before following it'),{code:'RESOURCE_REDIRECT_BLOCKED'});
  }
  if(Number.isSafeInteger(r?.status))progress.responseObserved=true;
  if(!Number.isSafeInteger(r?.status)||r.status<200||r.status>=300)
   throw Object.assign(Error('Resource request failed or returned non-success HTTP status'),{status:r?.status});
  let bytes=0,reads=0;
  const hash=createHash('sha256');
  while(true){
   // Read one byte past the limit to distinguish complete exact-size output.
   const size=Math.min(chunkBytes,maxBytes-bytes+1);
   const chunk=await call({op:'read',chunkBytes:size});
   reads++;
   if(chunk?.failure||typeof chunk?.done!=='boolean')throw Error('Isolated resource stream ended without a complete response');
   if(chunk.done)break;
   if(typeof chunk.data!=='string'||chunk.data.length>4*Math.ceil(size/3))throw Error('Invalid isolated resource chunk');
   const buffer=Buffer.from(chunk.data,'base64');
   if(buffer.length!==chunk.bytes||!buffer.length||buffer.length>size)throw Error('Invalid isolated resource chunk');
   bytes+=buffer.length;
   if(bytes>maxBytes)throw Error('Output exceeds maxBytes');
   await put(fh,buffer);
   hash.update(buffer);
  }
  await checkResourceFrame(client,tabId,frame,guard);
  return {kind:'network-resource',status:r.status,requestUrl:target.href,includeCredentials,disableCache,
   bytes,reads,sha256:hash.digest('hex'),warnings:resourceWarnings};
 }finally{
  if(progress.requestAttempted)await call({op:'close'}).catch(()=>{});
 }
}
export const exportMethods={
 async captureArchive(tabId,{output,maxBytes=limits.archive}={}){
  positive(maxBytes,'maxBytes');outputPath(output);this.warn(archiveWarnings);
  const r=await this.cdp(tabId,'Page.captureSnapshot',{format:'mhtml'},{maxPayloadBytes:debuggerBudget(6*maxBytes+4096)});if(typeof r.data!=='string')throw new Error('MHTML data unavailable');
  const bytes=Buffer.byteLength(r.data,'utf8');
  if(bytes>maxBytes)throw captureByteLimit(bytes,maxBytes);
  return {kind:'mhtml',...(await bufferArtifact(output,Buffer.from(r.data,'utf8'),maxBytes)),
   resourceBudget:captureBudget(maxBytes,{measuredBytes:bytes}),warnings:archiveWarnings};
 },
 async captureDOM(tabId,{output,computedStyles=['display','visibility','opacity'],includeDOMRects=true,includePaintOrder=false,mode='compact',maxBytes=32*MiB}={}){
  positive(maxBytes,'maxBytes');if(!['compact','full'].includes(mode))throw new Error('mode must be compact or full');if(!Array.isArray(computedStyles)||computedStyles.some(x=>typeof x!=='string'))throw new Error('computedStyles must be strings');if(output!==undefined)outputPath(output);
  this.warn?.(domWarnings);
  const fullOutput=output!==undefined||mode==='full';
  const data=await this.cdp(tabId,'DOMSnapshot.captureSnapshot',{computedStyles,includeDOMRects,includePaintOrder},
   fullOutput?{maxPayloadBytes:debuggerBudget(maxBytes)}:{responseShape:'dom-summary',maxPayloadBytes:4096});
  const valid=Array.isArray(data?.documents)&&Array.isArray(data?.strings);
  if(!valid&&!(!fullOutput&&data?.summary))throw new Error('Invalid DOMSnapshot result');
  const summary=data.summary??{documents:data.documents.length,strings:data.strings.length,nodes:data.documents.reduce((n,d)=>n+(d.nodes?.nodeName?.length||0),0),layoutBoxes:data.documents.reduce((n,d)=>n+(d.layout?.bounds?.length||0),0)};
  let serialized,measuredBytes=null;
  if(fullOutput){
   let bytes;
   try{({bytes}=inspectData066(data,{maxBytes:debuggerBudget(maxBytes),maxNodes:2000000,phase:'output'}));}
   catch(error){if(error.diagnostic?.reason==='bytes-budget')throw captureByteLimit(error.diagnostic.observed??maxBytes+1,maxBytes);throw error;}
   if(bytes>maxBytes)throw captureByteLimit(bytes,maxBytes);
   if(output!==undefined)serialized=Buffer.from(JSON.stringify(data),'utf8');
   measuredBytes=bytes;
  }
  const saved=output===undefined?{}:await bufferArtifact(output,serialized,maxBytes);
  return {kind:'dom-snapshot',mode,summary,coverage:{acquisition:'full CDP DOMSnapshot before local bound',maxBytes,boundScope:'serialized returned/stored snapshot; not upstream CDP allocation',serializedBytes:measuredBytes??null},resourceBudget:captureBudget(maxBytes,{check:fullOutput?'after-acquisition':'not-applied-to-summary',measuredBytes:measuredBytes??null}),...saved,...(mode==='full'?{data}:{}),warnings:domWarnings};
 },
 async exportBlob(tabId,{expression,output,maxBytes=limits.blob,chunkBytes=64*1024}={}){
  if(typeof expression!=='string'||!expression.trim())throw new Error('A trusted caller Blob expression is required');outputPath(output);streamLimits(maxBytes,chunkBytes);
  const group='devaiaye-blob-'+randomUUID();let handle;
  try{const evaluated=await this.cdp(tabId,'Runtime.evaluate',{expression,objectGroup:group,returnByValue:false});if(evaluated.exceptionDetails||!evaluated.result?.objectId)throw new Error('Blob expression did not return a remote object');
   const resolved=await this.cdp(tabId,'IO.resolveBlob',{objectId:evaluated.result.objectId});if(typeof resolved.uuid!=='string'||!resolved.uuid)throw new Error('IO.resolveBlob returned no UUID');handle='blob:'+resolved.uuid;
   return {kind:'blob',...(await streamArtifact(this,tabId,handle,output,maxBytes,chunkBytes)),warnings:['IO.resolveBlob is deprecated and availability is browser-dependent.','The trusted expression executes in the page and may have side effects.']};
  }finally{if(handle)try{await this.cdp(tabId,'IO.close',{handle});}catch{}try{await this.cdp(tabId,'Runtime.releaseObjectGroup',{objectGroup:group});}catch{}}
 },
 async retrieveResource(tabId,url,{output,acknowledgeCost=false,maxBytes=limits.resource,chunkBytes=64*1024,includeCredentials=true,disableCache=true}={}){
  this.warn(resourceWarnings);
  if(acknowledgeCost!==true){const e=new Error(resourceWarnings[0]+' Set acknowledgeCost:true to proceed.');e.code='WARNING_ACK_REQUIRED';throw e;}
  outputPath(output);streamLimits(maxBytes,chunkBytes);if(typeof includeCredentials!=='boolean'||typeof disableCache!=='boolean')throw new Error('Credential and cache options must be boolean');
  const progress={requestAttempted:false,responseObserved:false};
  try{
   const guard=originalClaimGuard083(this,tabId);
   const frame=resourceFrame(await this.cdp(tabId,'Page.getFrameTree',{}, {admissionGuard:guard.check}));
   let page,target;try{page=new URL(frame.url);target=new URL(url,page);}catch{throw Error('Valid same-origin HTTP(S) URL required');}
   if(!['http:','https:'].includes(page.protocol)||!['http:','https:'].includes(target.protocol)||target.username||target.password||target.origin!==page.origin)
    throw Error('Valid same-origin HTTP(S) URL without credentials required');
   return await artifact(output,fh=>readResource(this,tabId,{frame,target,maxBytes,chunkBytes,includeCredentials,disableCache,guard},fh,progress));
  }catch(e){
   e.dispatch=progress.requestAttempted?(progress.responseObserved?'loader-response-observed':'attempted-effect-unknown'):'not-attempted';
   e.effectUnknown=progress.requestAttempted;
   if(progress.requestAttempted)e.serverEffect='unknown';
   throw e;
  }
 },
 async capturePDF(tabId,{output,maxBytes=limits.pdf,chunkBytes=64*1024,options={}}={}){
  outputPath(output);streamLimits(maxBytes,chunkBytes);if(!options||typeof options!=='object'||Array.isArray(options))throw new Error('Invalid PDF options');let handle;
  try{const r=await this.cdp(tabId,'Page.printToPDF',{...options,transferMode:'ReturnAsStream'});handle=r.stream;if(!handle)throw new Error('PDF stream unavailable');const saved=await streamArtifact(this,tabId,handle,output,maxBytes,chunkBytes);return {kind:'pdf',...saved,resourceBudget:captureBudget(maxBytes,{check:'while-streaming',measuredBytes:saved.bytes}),warnings:['PDF stream passed the owned Windows fixture; other renderers/platforms/documents remain conditional.','PDF generation may use substantial browser memory; maxBytes limits local output only.','PDF may include sensitive page content.']};}finally{if(handle)try{await this.cdp(tabId,'IO.close',{handle});}catch{}}
 }
};


// Shared artifact primitives for local adapters; no new transport or overwrite.
export {artifact as withArtifact, put as writeAll};
