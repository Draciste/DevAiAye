import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import {open,writeFile,rename,unlink,lstat,link,copyFile,constants} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {readBoundedJSON} from './bounded-json.mjs';
import {parseHTTPDate066} from './http-time066.mjs';
import {dataError066,parseJSON066} from './data-boundary066.mjs';
import {isNativeAbsolute} from './platform-paths.mjs';
import {observeRetryAfter} from './retry-after.mjs';
import {permitsLoopbackAssets,scopedAssetLookup} from './asset-network-policy.mjs';

const integer=(n,min,max,name)=>{if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('Invalid '+name);return n;};
const hash=s=>createHash('sha256').update(s).digest('hex');
const exists=async f=>{try{return await lstat(f);}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const sameFile=(a,b)=>a?.isFile()&&a.dev===b.dev&&a.ino===b.ino;
const mimeEssence=value=>typeof value==='string'?value.split(';',1)[0].trim().toLowerCase():null;
const jsonBudget=1048576;
const jsonType=type=>type==='application/json'||/^[\w.+-]+\/[\w.+-]+\+json$/.test(type??'');

async function validateAssetContent(file,bytes,mime,{range,transport,encoding,sha256}){
 if(mime===undefined)return {state:'not-requested',reason:'no-expected-media-type'};
 if(!jsonType(mime))return {state:'reader-required',reason:'format-parser-not-provided'};
 if(range)return {state:'reader-required',reason:'explicit-byte-range'};
 if(transport==='node'&&encoding!=='identity')return {state:'reader-required',reason:'encoded-local-representation'};
 if(bytes>jsonBudget)return {state:'reader-required',reason:'json-byte-budget',limitBytes:jsonBudget};
 const data=Buffer.alloc(bytes);
 let position=0;
 while(position<bytes){
  const {bytesRead}=await file.read(data,position,bytes-position,position);
  if(!bytesRead)throw Error('Acquired asset changed during validation');
  position+=bytesRead;
 }
 if(hash(data)!==sha256)throw Error('Acquired asset changed during validation');
 let value;
 try{value=new TextDecoder('utf-8',{fatal:true}).decode(data);}
 catch{return {state:'invalid',reason:'invalid-utf8'};}
 try{parseJSON066(value,{maxBytes:jsonBudget,phase:'artifact'});}
 catch(e){
  const reason=e.diagnostic?.reason;
  if(reason==='invalid-json')return {state:'invalid',reason};
  if(typeof reason==='string')return {state:'reader-required',reason};
  throw e;
 }
 return {state:'validated',reason:'bounded-json-parser'};
}

function rangeEvidence(headers,confirmed){
 if(confirmed)return 'confirmed-206';
 const value=headers?.['accept-ranges'];
 if(typeof value!=='string')return 'not-observed';
 const units=value.toLowerCase().split(',').map(x=>x.trim());
 if(units.includes('bytes'))return 'advertised-bytes';
 return units.includes('none')?'advertised-none':'not-observed';
}

function resumeEvidence({range,transportState,bytes,state,validator,resourceKey,total,maxBytes,safeRepresentation,ranges,requestMode,rejectedResume}){
 const observed={ranges,validator:validator?.type??null,totalBytes:total??null};
 if(transportState==='complete')return {...observed,state:'not-needed'};
 if(range)return {...observed,state:'unavailable',reason:'explicit-byte-range'};
 if(requestMode==='dynamic-origin-headers')return {...observed,state:'unavailable',reason:'dynamic-request-context'};
 if(!bytes)return {...observed,state:'unavailable',reason:'no-byte-prefix'};
 if(state!=='checkpoint-written'&&state!=='checkpoint-unchanged')return {...observed,state:'unavailable',reason:'local-checkpoint-unverified'};
 if(!safeRepresentation)return {...observed,state:'unavailable',reason:'identity-representation-unverified'};
 if(!validator||!resourceKey)return {...observed,state:'unavailable',reason:'resource-identity-or-validator-missing'};
 if(bytes>=maxBytes||total!=null&&(total<=bytes||total>maxBytes))return {...observed,state:'unavailable',reason:'no-bounded-remainder'};
 if(rejectedResume)return {...observed,state:'attempt-rejected',reason:'response-could-not-be-verified-for-append'};
 if(ranges==='advertised-none')return {...observed,state:'unavailable',reason:'server-advertised-no-ranges'};
 return {...observed,state:'requires-range-confirmation',reason:'same-resource-validator-and-range-must-match'};
}
export const publicURL=url=>{const u=new URL(url);return u.origin+u.pathname;};
export function assetURL(url,allowedOrigins){const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.hash)throw Error('HTTP(S) resource without embedded credentials/fragment required');if(allowedOrigins&&!allowedOrigins.includes(u.origin))throw Error('Resource origin outside explicit scope');return u;}
export function resumeValidator(headers){const etag=headers.etag;if(typeof etag==='string'&&/^"[\x21\x23-\x7e\x80-\xff]*"$/.test(etag))return {type:'etag',value:etag};const lm=parseHTTPDate066(headers['last-modified']),date=parseHTTPDate066(headers.date);return lm&&date&&date.unixMilliseconds-lm.unixMilliseconds>=60000?{type:'http-date',value:headers['last-modified']}:null;}
export function validateTransferResponse(status,headers,{offset=0,validator,total,range}={}){
 const encoding=String(headers['content-encoding']||'identity').toLowerCase();
 let expectedBytes=null,fullBytes=null;
 if(range||offset){
  if(status!==206)throw Object.assign(Error('Range request was not honored; do not append'),{code:'RANGE_NOT_HONORED'});
  if(encoding!=='identity')throw Error('Encoded ranged representation cannot be safely appended');
  const match=/^bytes (\d+)-(\d+)\/(\d+|\*)$/i.exec(headers['content-range']||'');
  if(!match)throw Error('Invalid Content-Range');
  const start=Number(match[1]),end=Number(match[2]),size=match[3]==='*'?null:Number(match[3]);
  const length=end-start+1;
  const requiresCompleteTail=!range||offset>0;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||!Number.isSafeInteger(length)||length<1||
   size!==null&&(!Number.isSafeInteger(size)||end>=size)||start!==(range?.start??offset)||
   range&&end!==range.end||total!=null&&size!==total||requiresCompleteTail&&(size===null||end!==size-1))
   throw Error('Range coverage/total mismatch');
  expectedBytes=length;fullBytes=size;
  if(validator){const now=resumeValidator(headers);if(!now||now.type!==validator.type||now.value!==validator.value)throw Object.assign(Error('Resource validator changed; reconciliation required'),{code:'ASSET_VALIDATOR_CHANGED',phase:'response-headers'});}
 }else{if(status!==200)throw Object.assign(Error('Expected complete HTTP200 response'),{code:'HTTP_STATUS_'+status});}
 const length=headers['content-length'];if(length!==undefined){if(!/^\d+$/.test(String(length))||!Number.isSafeInteger(Number(length)))throw Error('Invalid Content-Length');if(expectedBytes!==null&&Number(length)!==expectedBytes)throw Error('Range length mismatch');expectedBytes=Number(length);if(!range&&!offset)fullBytes=expectedBytes;}
 return {expectedBytes,fullBytes,encoding,validator:resumeValidator(headers)};
}
export async function openNodeAsset(url,{allowedOrigins=[new URL(url).origin],headers={},headersForOrigin,requestGuard,offset=0,validator,range,timeoutMs=30000,signal,maxRedirects=3}={}){
 integer(timeoutMs,100,3600000,'timeoutMs');integer(maxRedirects,0,20,'maxRedirects');
 if(!Array.isArray(allowedOrigins)||allowedOrigins.some(origin=>typeof origin!=='string'))throw Error('Explicit origin scope must be an array of origin strings');
 allowedOrigins=[...allowedOrigins];
 const allowLoopback=permitsLoopbackAssets(assetURL(url,allowedOrigins),url,allowedOrigins);
 const custom={};for(const [k,v]of Object.entries(headers)){if(!/^[\w-]+$/.test(k)||typeof v!=='string'||/[\r\n]/.test(v)||['host','connection','transfer-encoding','content-length','range','if-range','accept-encoding'].includes(k.toLowerCase()))throw Error('Invalid/transport-owned request header');custom[k]=v;}
 const transportHeaders={};if(range)transportHeaders.Range=`bytes=${range.start}-${range.end}`;else if(offset)transportHeaders.Range=`bytes=${offset}-`;if(offset&&validator)transportHeaders['If-Range']=validator.value;
 const deadline=performance.now()+timeoutMs;
 const redirect=async(res,u,left)=>{
  if(left<=0||!res.headers.location)throw Error('Redirect budget/unavailable location');
  const next=assetURL(new URL(res.headers.location,u).href,allowedOrigins);
  if(!headersForOrigin&&next.origin!==u.origin&&Object.keys(custom).length)
   throw Error('Cross-origin redirect with custom headers requires separate explicit request');
  const retryAfter=observeRetryAfter(res.headers['retry-after'],{
   status:res.statusCode,origin:u.origin,budgetMs:Math.floor(deadline-performance.now())-1
  });
  if(!['valid','missing'].includes(retryAfter.state))throw Object.assign(Error('Redirect deferred by Retry-After'),{
   code:'ASSET_REDIRECT_DEFERRED',status:res.statusCode,phase:'redirect',retryAfter,redirectDispatch:'not-attempted'
  });
  if(retryAfter.delayMs>0)await wait(retryAfter.delayMs,undefined,{signal});
  return visit(next.href,left-1);
 };
 const visit=async(current,left)=>new Promise((resolve,reject)=>{
  const u=assetURL(current,allowedOrigins);
  const scoped=headersForOrigin?headersForOrigin(u.origin):custom;
  for(const [k,v] of Object.entries(scoped)){
   if(!/^[\w-]+$/.test(k)||typeof v!=='string'||/[\r\n]/.test(v)||
      ['host','connection','transfer-encoding','content-length','range','if-range','accept-encoding'].includes(k.toLowerCase()))
    throw Error('Invalid/transport-owned request header');
  }
  const headers={'accept-encoding':'identity',...scoped,...transportHeaders};
  signal?.throwIfAborted();
  const remaining=Math.ceil(deadline-performance.now());
  if(remaining<=0)throw Error('Asset transfer deadline');
  const checkDispatch=()=>{
   signal?.throwIfAborted();
   if(performance.now()>=deadline)throw Error('Asset transfer deadline');
   requestGuard?.(u.origin);
  };
  const lookup=scopedAssetLookup(u,{allowLoopback,checkDispatch});
  if(!lookup)checkDispatch();
  let response;
  // A fresh socket for each hop ensures the validated lookup is used. Retain
  // the URL hostname for HTTP Host, TLS server name and certificate checks.
  const req=(u.protocol==='https:'?https:http).get(u,{headers,signal,agent:false,lookup},res=>{
   response=res;
   if([301,302,303,307,308].includes(res.statusCode)){
    clearTimeout(timer);
    res.destroy();
    redirect(res,u,left).then(resolve,reject);
    return;
   }
   // The deadline can expire before iteration. Avoid an unhandled stream error.
   res.on('error',()=>{});
   res.once('close',()=>clearTimeout(timer));
   resolve({status:res.statusCode,headers:res.headers,body:res,representation:'http-content-encoded-body; transfer framing removed',
    resourceKey:hash(u.href),finalURL:publicURL(u.href),internalFinalURL:u.href,close:async()=>{clearTimeout(timer);res.destroy();}});
  });
  const timer=setTimeout(()=>{response?.destroy(Error('Asset transfer deadline'));req.destroy(Error('Asset transfer deadline'));},remaining);
  req.setTimeout(Math.min(timeoutMs,remaining),()=>req.destroy(Error('Asset connection/idle timeout')));
  req.once('error',e=>{clearTimeout(timer);reject(e);});
 });
 return visit(url,maxRedirects);
}
async function put(f,b,position){let at=0;while(at<b.length){const r=await f.write(b,at,b.length-at,position+at);if(!r.bytesWritten)throw Error('File write made no progress');at+=r.bytesWritten;}}
async function atomicJSON(file,value){const temp=file+'.'+randomUUID()+'.tmp';try{await writeFile(temp,JSON.stringify(value,null,2),{flag:'wx',mode:0o600});await rename(temp,file);}finally{await unlink(temp).catch(()=>{});}}
export async function acquireAsset(options={}){
 if(options.acknowledgeRequest!==true)throw Error('Explicit acknowledgeRequest:true required for a new network request');
 if(!isNativeAbsolute(options.output))throw Error('Absolute native output path required');
 options.signal?.throwIfAborted();
 const lockFile=path.resolve(options.output)+'.transfer-lock';
 let lock;
 try{lock=await open(lockFile,'wx',0o600);}catch(e){
  if(e.code!=='EEXIST')throw e;
  throw Object.assign(Error('Transfer reservation already exists. Check its owner before reconciling; no request was sent.'),{code:'EEXIST',transferState:'locked',lock:lockFile,dispatch:'not-attempted',effectUnknown:false});
 }
 let original;
 try{
  original=await lock.stat();
  await lock.writeFile(JSON.stringify({schema:1,pid:process.pid,startedAt:new Date().toISOString()}));
  return await acquireAssetLocked(options);
 }finally{
  await lock.close().catch(()=>{});
  try{const current=await lstat(lockFile);if(original&&current.ino===original.ino&&current.dev===original.dev)await unlink(lockFile);}catch{}
 }
}
async function acquireAssetLocked({url,output,transport='node',openResponse,headers={},headersForOrigin,requestGuard,requestContext,allowedOrigins,maxBytes=536870912,timeoutMs=30000,resume=false,expected={},range,acknowledgeRequest=false,signal,onProgress}={}){
 if(acknowledgeRequest!==true)throw Error('Explicit acknowledgeRequest:true required for a new network request');if(!isNativeAbsolute(output))throw Error('Absolute native output path required');integer(maxBytes,1,68719476736,'maxBytes');integer(timeoutMs,100,3600000,'timeoutMs');if(typeof resume!=='boolean'||!['node','browser'].includes(transport))throw Error('Invalid transport/resume');
 const u=assetURL(url,allowedOrigins);if(range&&(!Number.isSafeInteger(range.start)||!Number.isSafeInteger(range.end)||range.end>=Number.MAX_SAFE_INTEGER||range.start<0||range.end<range.start||resume))throw Error('Invalid explicit range');
 if(!expected||typeof expected!=='object'||Array.isArray(expected)||Object.keys(expected).some(k=>!['sha256','bytes','mimeType'].includes(k))||expected.mimeType!==undefined&&(typeof expected.mimeType!=='string'||!expected.mimeType||expected.mimeType.length>256))throw Error('Unknown/invalid asset expectation');
 if(expected.sha256!==undefined&&!/^[a-fA-F0-9]{64}$/.test(expected.sha256))throw Error('Invalid expected SHA256');if(expected.bytes!==undefined)integer(expected.bytes,0,68719476736,'expected bytes');
 const destination=path.resolve(output),part=destination+'.part',metaFile=part+'.json',receiptFile=destination+'.receipt.json',failureFile=destination+'.failed-receipt.json';
 if(await exists(destination)||await exists(receiptFile)||await exists(failureFile))throw Object.assign(Error('Output/receipt already exists'),{code:'EEXIST'});
 if(requestContext!==undefined&&(typeof requestContext!=='string'||!/^[a-f0-9]{64}$/.test(requestContext)))throw Error('Invalid non-secret transfer context identity');
 const requestMode=headersForOrigin?'dynamic-origin-headers':'static-headers';
 const entries=Object.entries(headers).map(([name,value])=>[name.toLowerCase(),value]).sort(([a],[b])=>a<b?-1:a>b?1:0);
 if(new Set(entries.map(([name])=>name)).size!==entries.length)throw Error('Duplicate request header names');
 const urlKey=hash(u.href),requestKey=hash(JSON.stringify(requestContext?[entries,requestContext]:entries)),partial=await exists(part);let old=null,offset=0;
 if(partial){
  if(!resume||!partial.isFile()||partial.isSymbolicLink())throw Error('Partial exists; explicit validated resume required');
  if(headersForOrigin)throw Error('Scoped dynamic headers cannot establish the original request context for resume');
  old=await readBoundedJSON(metaFile,{maxBytes:16384});
  if(old.requestMode!=='static-headers'&&!(old.schema===undefined&&partial.size===0))
   throw Object.assign(Error('Checkpoint does not establish a whole-file prefix with known static request headers; preserve it for reconciliation.'),{code:'ASSET_PARTIAL_ORIGIN_UNVERIFIED'});
  if(!(old.schema===undefined&&partial.size===0)&&(old.schema!==2||old.coverage?.kind!=='full-prefix'||old.coverage.start!==0||old.coverage.endExclusive!==partial.size))
   throw Object.assign(Error('Checkpoint does not establish a whole-file prefix. Preserve the partial and reconcile before a fresh request.'),{code:'ASSET_PARTIAL_ORIGIN_UNVERIFIED'});
  const identityMatches=old.urlKey===urlKey&&old.requestKey===requestKey&&old.transport===transport;
  const validPrefix=Number.isSafeInteger(old.bytes)&&old.bytes===partial.size&&typeof old.prefixSha256==='string'&&/^[a-f0-9]{64}$/.test(old.prefixSha256);
  const encodedPrefix=partial.size>0&&old.encoding!=null&&old.encoding!=='identity';
  const totalOutsideBudget=partial.size>0&&old.total!=null&&(old.total<=partial.size||old.total>maxBytes);
  if(old.state==='publication-pending')throw Object.assign(Error('Complete locally validated bytes are awaiting publication; inspect the .part checkpoint before another network request'),{code:'ASSET_PUBLICATION_PENDING'});
  if(old.state==='validation-failed'||!identityMatches||!old.validator||!validPrefix||encodedPrefix||totalOutsideBudget||partial.size>=maxBytes||range)
   throw Error('Partial identity/validator/budget mismatch');
  offset=partial.size;
 }
 else if(resume)throw Error('No partial to resume');else if(await exists(metaFile))throw Error('Orphan partial metadata exists; reconcile before new transfer');
 let f,response,original,bytes=offset,received=0,info,outputLengthKnown=true,complete=false,prefixVerified=!partial;
 let readerCleanup={state:'not-opened'};
 let cleanupAttempted=false;
 async function finishReader(){
  if(!response||cleanupAttempted)return;
  cleanupAttempted=true;
  try{await response.close();readerCleanup={state:'close-returned'};}
  catch{readerCleanup={state:'unverified',reason:'reader-close-failed'};}
 }
 let transportState='response-unavailable', data={state:'unverified',reason:'transfer-incomplete'}, ranges='not-observed', publication='not-started';
 const digest=createHash('sha256'),expectedMime=expected.mimeType===undefined?undefined:mimeEssence(expected.mimeType);
 const prior={kind:'asset-partial',urlKey,requestKey,requestMode,source:publicURL(url),transport,bytes,validator:old?.validator??null,total:old?.total??null};
 const evidence=(prefix,storedBytes=bytes)=>{
  const status=response?.status??null, rawContentType=response?.headers?.['content-type'];
  const contentType=typeof rawContentType==='string'&&rawContentType.length<=256?rawContentType:null;
  const validator=info?.validator??old?.validator??null, resourceKey=response?.resourceKey??old?.resourceKey;
  const metrics=response?.transferMetrics;
  return {kind:'asset-evidence',transport:{state:transportState,status,contentType,contentTypeOmitted:typeof rawContentType==='string'&&contentType===null,expectedMimeType:expectedMime??null,bytesStored:storedBytes,
    executionContext:transport==='browser'?'page-realm':openResponse?'custom-provider':'node-http',
    destinationAssurance:!response?'not-observed':transport==='browser'?'browser-managed-unverified':openResponse?'custom-provider-unverified':'validated-direct-address',
    byteProvenance:!response?'not-observed':transport==='browser'?'page-reported':openResponse?'custom-provider-reported':'network-response'},
   data,publication,localPrefix:prefix,resume:resumeEvidence({range,transportState,bytes:storedBytes,state:prefix.state,validator,resourceKey,
    total:info?.fullBytes??old?.total,maxBytes,safeRepresentation:(info?.encoding??old?.encoding)==='identity',
    ranges,requestMode,rejectedResume:offset>0&&!!response&&!info}),
   ...(metrics?{reads:{requests:metrics.readRequests,failed:metrics.failedReads,short:metrics.shortReads,largestChunkBytes:metrics.maxReturnedChunkBytes,
    returnedBytes:metrics.returnedBytes,elapsedMs:metrics.readElapsedMs,endOfStreamObserved:metrics.endOfStreamObserved,
    sourceReadCalls:metrics.sourceReadCalls??null,failureReason:metrics.failureReason??null}}:{})};
 };
 try{f=await open(part,partial?'r+':'wx+',0o600);original=await f.stat();if(!original.isFile()||partial&&(!sameFile(original,partial)||original.size!==partial.size))throw Error('Partial file identity changed');if(partial){let at=0;while(at<offset){const b=Buffer.alloc(Math.min(262144,offset-at)),r=await f.read(b,0,b.length,at);if(!r.bytesRead)throw Error('Partial changed during prefix hash');digest.update(b.subarray(0,r.bytesRead));at+=r.bytesRead;}if(digest.copy().digest('hex')!==old.prefixSha256)throw Object.assign(Error('Partial prefix integrity mismatch; reconcile before resuming'),{code:'PARTIAL_INTEGRITY_MISMATCH'});prefixVerified=true;}
  signal?.throwIfAborted();
  response=await (openResponse||openNodeAsset)(openResponse?u.href:url,{allowedOrigins:allowedOrigins||[u.origin],headers,headersForOrigin,requestGuard,offset,validator:old?.validator,range,timeoutMs,signal});
  transportState='response-rejected';
  ranges=rangeEvidence(response.headers,false);
  if(offset&&(!old.resourceKey||old.resourceKey!==response.resourceKey))throw Error('Final response resource changed; do not combine redirected representations');
  if(offset&&old.representation&&old.representation!==response.representation)throw Error('Response representation changed; do not append');
  info=validateTransferResponse(response.status,response.headers,{offset,validator:old?.validator,total:old?.total,range});outputLengthKnown=!(response.representation?.startsWith('browser-decoded')&&info.encoding!=='identity');if(outputLengthKnown&&info.expectedBytes!==null&&bytes+info.expectedBytes>maxBytes)throw Object.assign(Error('Expected body exceeds budget'),{code:'ASSET_BODY_LIMIT',phase:'response-headers',limit:maxBytes});
  ranges=rangeEvidence(response.headers,!!(offset||range));
  transportState='incomplete';
  for await(const chunk of response.body){if(signal?.aborted)throw Error('Transfer aborted');const size=typeof chunk==='string'?Buffer.byteLength(chunk):chunk?.byteLength;if(!Number.isSafeInteger(size)||size<0)throw Error('Invalid transfer chunk');if(size>maxBytes-bytes)throw dataError066('bytes-budget',{phase:'transport',limit:maxBytes,observed:bytes+size});const b=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);await put(f,b,bytes);bytes+=b.length;received+=b.length;digest.update(b);if(onProgress)await onProgress({bytes,received,expected:outputLengthKnown?info.expectedBytes:null});}
  if(outputLengthKnown&&info.expectedBytes!==null&&received!==info.expectedBytes)throw Error('Incomplete response length');
  transportState='complete';
  const sha256=digest.copy().digest('hex'),checks={transfer:'complete',length:info.expectedBytes===null?'not-provided':!outputLengthKnown?'unverified-encoded-or-hidden-length':'matched-response-length',expectation:'not-specified',prefixIntegrity:offset?'matched-local-checkpoint':'not-applicable',publisherIntent:'not-established'};
  const mismatch=(code,message,reason)=>{
   data={state:'invalid',reason};
   throw Object.assign(Error(message),{code,actual:{bytes,sha256},checks});
  };
  if(expected.bytes!==undefined&&bytes!==expected.bytes||expected.sha256&&sha256!==expected.sha256.toLowerCase()||expectedMime!==undefined&&mimeEssence(response.headers['content-type'])!==expectedMime){
   checks.expectation='mismatch';
   mismatch('ASSET_EXPECTATION_MISMATCH','Acquired representation differs from expected bytes/hash/MIME','selected-fields-mismatch');
  }
  if(Object.keys(expected).length)checks.expectation='matched-selected-fields';
  const cd=response.headers['content-digest'],match=typeof cd==='string'&&/(?:^|,)\s*sha-256=:([A-Za-z0-9+/=]+):/.exec(cd);if(match&&offset===0&&outputLengthKnown){checks.contentDigest=Buffer.from(match[1],'base64').toString('hex')===sha256?'matched':'mismatch';if(checks.contentDigest==='mismatch')mismatch('ASSET_CONTENT_DIGEST_MISMATCH','Content-Digest mismatch','content-digest-mismatch');}else checks.contentDigest=cd?'unverified-scope-or-algorithm':'not-provided';
  data=await validateAssetContent(f,bytes,expectedMime,{range,transport,encoding:info.encoding,sha256});
  if(data.state==='invalid')mismatch('ASSET_CONTENT_INVALID','Acquired body failed the selected media type content check',data.reason);
  if(data.state==='not-requested'&&checks.expectation==='matched-selected-fields')data={state:'selected-fields-matched',reason:'no-expected-media-type'};
  publication='pending';
  await f.sync();await f.close();f=null;const current=await lstat(part);if(!current.isFile()||current.dev!==original.dev||current.ino!==original.ino||current.size!==bytes)throw Error('Partial file identity changed');
  try{await link(part,destination);}catch(e){if(!['ENOSYS','EPERM','ENOTSUP','EOPNOTSUPP'].includes(e.code))throw e;await copyFile(part,destination,constants.COPYFILE_EXCL);}
  complete=true;publication='published';await unlink(part);await unlink(metaFile).catch(()=>{});
  await finishReader();
  const result={kind:'asset-acquisition',state:'complete',output:destination,bytes,sha256,status:response.status,source:publicURL(url),urlKey,resourceKey:response.resourceKey,headerVisibility:response.headerVisibility,transferMetrics:response.transferMetrics,transport,representation:response.representation,validator:info.validator,range:range||null,resumedBytes:offset,readerCleanup,contentEncoding:info.encoding,contentType:response.headers['content-type']||null,checks,assetEvidence:evidence({state:offset?'verified-on-resume':'not-applicable',bytes:offset,sha256:old?.prefixSha256??null}),meaning:'Complete selected acquired response representation; local prefix checkpoint is not authenticated and cannot prevent all concurrent modification. Not proof of publisher original, all variants, intended content or decoder validity.'};await writeFile(receiptFile,JSON.stringify(result,null,2),{flag:'wx',mode:0o600});Object.defineProperty(result,'internalFinalURL',{value:response.internalFinalURL||u.href});return result;
 }catch(e){
  if(e.code==='ASSET_BROWSER_READER_FAILED'&&e.phase==='response-body'&&outputLengthKnown&&
     received>0&&received===info?.expectedBytes&&response?.transferMetrics?.endOfStreamObserved!==true)e.phase='end-of-stream';
  if([429,503].includes(response?.status)){
   e.retryAfter=observeRetryAfter(response.headers['retry-after'],{
    status:response.status,origin:new URL(response.internalFinalURL||u.href).origin,
    unavailable:response.headerVisibility?.retryAfter==='unknown-cors'
   });
  }
  let prefix={state:complete?'not-applicable':'unverified',bytes:complete?0:null,sha256:null},storedBytes=complete?bytes:null;
  e.partial=null;
  if(!response&&e.handle)readerCleanup={state:'unverified',reason:'open-outcome-unknown'};
  if(!response&&['ASSET_BROWSER_READER_FAILED','ASSET_BROWSER_REDIRECT_BLOCKED'].includes(e.code)&&e.phase==='response-headers'&&e.readerCleanup?.state==='registry-entry-removed'){
   readerCleanup=e.readerCleanup;
  }
  await finishReader();
  e.readerCleanup=readerCleanup;
  try{
   if(!complete&&original){
    const current=await exists(part);
    if(!sameFile(current,original))throw Error('Partial file identity changed before checkpoint');
    storedBytes=current.size;
    if(storedBytes===0&&!partial){
     await f.close();f=null;
     const empty=await exists(part);
     if(!sameFile(empty,original)||empty.size!==0)throw Error('Empty partial file changed before cleanup');
     await unlink(part);
     prefix={state:'absent',bytes:0,sha256:null};
     const readerFailure=['ASSET_BROWSER_READER_FAILED','ASSET_BROWSER_REDIRECT_BLOCKED'].includes(e.code)&&['response-headers','response-body','end-of-stream'].includes(e.phase);
     await writeFile(failureFile,JSON.stringify({...prior,kind:'asset-acquisition-failure',errorCode:e.code||'TRANSFER_FAILED',
      ...(readerFailure?{phase:e.phase,readerFailure:e.readerFailure,readerTimeoutMs:e.readerTimeoutMs}:{}),
      ...(e.retryAfter?{retryAfter:e.retryAfter}:{}),
      ...(e.code==='ASSET_REDIRECT_DEFERRED'?{phase:e.phase,redirectDispatch:e.redirectDispatch}:{}),
      readerCleanup,assetEvidence:evidence(prefix,0),transferMetrics:response?.transferMetrics},null,2),{flag:'wx',mode:0o600});
     e.failureReceipt=failureFile;
    }else{
     e.partial={output:part,metadata:metaFile,bytes:storedBytes};
     prefix={state:'unverified',bytes:storedBytes,sha256:null};
     if(prefixVerified&&storedBytes===bytes){
      const prefixSha256=digest.copy().digest('hex');
      if(offset&&!info)prefix={state:'checkpoint-unchanged',bytes,sha256:prefixSha256};
      else{
       await f?.sync();
       await atomicJSON(metaFile,{...prior,schema:2,coverage:{kind:range?'selected-range':'full-prefix',start:range?.start??0,endExclusive:(range?.start??0)+bytes},requestedRange:range??null,bytes,prefixSha256,validator:outputLengthKnown?(info?.validator||old?.validator||null):null,total:range||!outputLengthKnown?null:info?.fullBytes??old?.total??null,
        resourceKey:response?.resourceKey||old?.resourceKey||null,representation:response?.representation||null,encoding:info?.encoding??null,
        ...(e.code==='ASSET_BROWSER_READER_FAILED'&&['response-body','end-of-stream'].includes(e.phase)?{
         phase:e.phase,readerFailure:e.readerFailure,readerTimeoutMs:e.readerTimeoutMs,readerCleanup,
         returnedBytes:response?.transferMetrics?.returnedBytes,endOfStreamObserved:response?.transferMetrics?.endOfStreamObserved}:{}),
        state:publication==='pending'?'publication-pending':transportState==='complete'?'validation-failed':'partial',errorCode:e.code||'TRANSFER_FAILED'});
       prefix={state:'checkpoint-written',bytes,sha256:prefixSha256};
      }
     }
    }
   }
  }catch(checkpointError){e.checkpointError={code:checkpointError.code||'CHECKPOINT_WRITE_FAILED',message:checkpointError.message};}
  e.assetEvidence=evidence(prefix,storedBytes);
  if(response?.status!==undefined)e.status=response.status;
  if(response?.transferMetrics)e.transferMetrics=response.transferMetrics;
  e.effect=complete?'file-acquired-receipt-unavailable':'partial-or-no-transfer';
  throw e;
 }finally{if(f)await f.close().catch(()=>{});}
}

