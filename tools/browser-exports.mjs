import {open, lstat, unlink} from 'node:fs/promises';
import {createHash, randomUUID} from 'node:crypto';
import path from 'node:path';

const MiB=1024*1024;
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
 while(true){const r=await client.cdp(tabId,'IO.read',{handle,size:chunkBytes});if(typeof r.data!=='string')throw new Error('Invalid IO.read response');const b=Buffer.from(r.data,r.base64Encoded?'base64':'utf8');bytes+=b.length;if(bytes>maxBytes)throw new Error('Output exceeds maxBytes');await put(fh,b);hash.update(b);reads++;if(r.eof)break;if(!b.length)throw new Error('IO.read made no progress');}
 return {bytes,reads,sha256:hash.digest('hex')};
}
async function streamArtifact(client,tabId,handle,output,maxBytes,chunkBytes){
 streamLimits(maxBytes,chunkBytes);return artifact(output,fh=>streamToHandle(client,tabId,handle,fh,maxBytes,chunkBytes));
}
const archiveWarnings=['MHTML may contain sensitive page and embedded frame/resource data.','Snapshot is not a complete replay of runtime state; frame and resource coverage is browser-dependent.','MHTML is produced in browser memory before the local size limit is checked.'];
const domWarnings=['Snapshot may contain sensitive document and frame content.','Coverage of frames, processes, runtime state and layout is not guaranteed.'];
const resourceWarnings=['HIGH_MEMORY_NEW_REQUEST: Network.loadNetworkResource issues a new GET and Chrome can buffer the entire response before IO.read; maxBytes limits local output, not browser memory.','Redirects and browser loader authentication differ from the original request. includeCredentials:false does not guarantee cookie-free same-origin requests.'];
export const exportMethods={
 async captureArchive(tabId,{output,maxBytes=limits.archive}={}){
  positive(maxBytes,'maxBytes');outputPath(output);this.warn(archiveWarnings);
  const r=await this.cdp(tabId,'Page.captureSnapshot',{format:'mhtml'});if(typeof r.data!=='string')throw new Error('MHTML data unavailable');
  return {kind:'mhtml',...(await bufferArtifact(output,Buffer.from(r.data,'utf8'),maxBytes)),warnings:archiveWarnings};
 },
 async captureDOM(tabId,{output,computedStyles=['display','visibility','opacity'],includeDOMRects=true,includePaintOrder=false,mode='compact',maxBytes=32*MiB}={}){
  positive(maxBytes,'maxBytes');if(!['compact','full'].includes(mode))throw new Error('mode must be compact or full');if(!Array.isArray(computedStyles)||computedStyles.some(x=>typeof x!=='string'))throw new Error('computedStyles must be strings');if(output!==undefined)outputPath(output);
  const data=await this.cdp(tabId,'DOMSnapshot.captureSnapshot',{computedStyles,includeDOMRects,includePaintOrder});if(!Array.isArray(data.documents)||!Array.isArray(data.strings))throw new Error('Invalid DOMSnapshot result');
  const summary={documents:data.documents.length,strings:data.strings.length,nodes:data.documents.reduce((n,d)=>n+(d.nodes?.nodeName?.length||0),0),layoutBoxes:data.documents.reduce((n,d)=>n+(d.layout?.bounds?.length||0),0)};
  let serialized;if(output!==undefined||mode==='full'){serialized=Buffer.from(JSON.stringify(data),'utf8');if(serialized.length>maxBytes)throw Object.assign(Error('DOMSnapshot serialized bytes exceed maxBytes; acquisition already occurred, choose a narrower representation or explicit larger output bound'),{code:'OBSERVATION_BYTE_LIMIT',dispatch:'read-completed',effectUnknown:false,diagnostic:{kind:'data-boundary066',phase:'output',reason:'maxBytes',limit:maxBytes,observed:serialized.length,next:'No oversized artifact was published. CDP snapshot acquisition occurred before this output bound.'}});}
  const saved=output===undefined?{}:await bufferArtifact(output,serialized,maxBytes);
  return {kind:'dom-snapshot',mode,summary,coverage:{acquisition:'full CDP DOMSnapshot before local bound',maxBytes,boundScope:'serialized returned/stored snapshot; not upstream CDP allocation',serializedBytes:serialized?.length??null},...saved,...(mode==='full'?{data}:{}),warnings:domWarnings};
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
  const identity=await this.identity(tabId);let page,target;try{page=new URL(identity.url);target=new URL(url,page);}catch{throw new Error('Valid same-origin HTTP(S) URL required');}
  if(!['http:','https:'].includes(page.protocol)||!['http:','https:'].includes(target.protocol)||target.username||target.password||target.origin!==page.origin)throw new Error('Valid same-origin HTTP(S) URL without credentials required');
  const tree=await this.cdp(tabId,'Page.getFrameTree',{});const frameId=tree.frameTree?.frame?.id;if(!frameId)throw new Error('Main frame unavailable');const current=await this.identity(tabId);if(current.document!==identity.document||current.url!==identity.url)throw new Error('Page changed before resource request');
  let requestAttempted=false,responseObserved=false;try{return await artifact(output,async fh=>{
   let handle;try{requestAttempted=true;const loaded=await this.cdp(tabId,'Network.loadNetworkResource',{frameId,url:target.href,options:{disableCache,includeCredentials}},{acknowledgeWarnings:true});responseObserved=true;const r=loaded.resource||{};handle=r.stream;if(!r.success||!Number.isFinite(r.httpStatusCode)||r.httpStatusCode<200||r.httpStatusCode>=300||!handle){const e=new Error('Resource request failed or returned non-success HTTP status');e.status=Number.isFinite(r.httpStatusCode)?r.httpStatusCode:undefined;throw e;}
    return {kind:'network-resource',status:r.httpStatusCode,requestUrl:target.href,includeCredentials,disableCache,...(await streamToHandle(this,tabId,handle,fh,maxBytes,chunkBytes)),warnings:resourceWarnings};
   }finally{if(handle)try{await this.cdp(tabId,'IO.close',{handle});}catch{}}
  });}catch(e){e.dispatch=requestAttempted?(responseObserved?'loader-response-observed':'attempted-effect-unknown'):'not-attempted';e.effectUnknown=requestAttempted;if(requestAttempted)e.serverEffect='unknown';throw e;}
 },
 async capturePDF(tabId,{output,maxBytes=limits.pdf,chunkBytes=64*1024,options={}}={}){
  outputPath(output);streamLimits(maxBytes,chunkBytes);if(!options||typeof options!=='object'||Array.isArray(options))throw new Error('Invalid PDF options');let handle;
  try{const r=await this.cdp(tabId,'Page.printToPDF',{...options,transferMode:'ReturnAsStream'});handle=r.stream;if(!handle)throw new Error('PDF stream unavailable');return {kind:'pdf',...(await streamArtifact(this,tabId,handle,output,maxBytes,chunkBytes)),warnings:['PDF stream passed the owned Windows fixture; other renderers/platforms/documents remain conditional.','PDF generation may use substantial browser memory; maxBytes limits local output only.','PDF may include sensitive page content.']};}finally{if(handle)try{await this.cdp(tabId,'IO.close',{handle});}catch{}}
 }
};


// Shared artifact primitives for local adapters; no new transport or overwrite.
export {artifact as withArtifact, put as writeAll};
