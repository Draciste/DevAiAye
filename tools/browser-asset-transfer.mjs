import {scriptValue} from './script-data.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {permitsLoopbackAssets,scopedAssetLookup} from './asset-network-policy.mjs';
import {acquireAsset,assetURL} from './asset-transfer.mjs';

export function browserAssetRuntime(q){
 const key=Symbol.for('DevAiAye.assetReaders.v1'),items=globalThis[key]??=new Map();
 const source={document:String(performance.timeOrigin),url:location.href};
 if((!q.resource&&source.document!==q.source.document)||(q.op!=='close'&&source.url!==q.source.url))throw Error('Asset source document changed');
 if(q.op==='open')return (async()=>{if(items.size>=8)throw Error('Asset reader registry full');if(items.has(q.id))throw Error('Reader already exists');const controller=new AbortController(),state={controller,pending:null,at:0,reader:null,input:null,eof:false,expired:false};items.set(q.id,state);state.timer=setTimeout(()=>{
  state.expired=true;controller.abort();state.reader?.cancel().catch(()=>{});state.pending=null;state.reader=null;
  state.timer=setTimeout(()=>items.delete(q.id),30000);
 },q.timeoutMs);
  try{const headers={};if(q.range)headers.Range=`bytes=${q.range.start}-${q.range.end}`;else if(q.offset)headers.Range=`bytes=${q.offset}-`;if(q.offset&&q.validator)headers['If-Range']=q.validator.value;
   if(q.resource){
    const target=new URL(q.url),current=new URL(source.url);
    if(!['http:','https:'].includes(current.protocol)||target.origin!==current.origin||target.username||target.password)
     throw Error('Resource URL must be same-origin HTTP(S) without embedded credentials');
   }
   const policy=q.resource?{mode:'same-origin',credentials:q.includeCredentials?'same-origin':'omit',cache:q.disableCache?'no-store':'default'}:{credentials:'include',cache:'no-store'};
   const response=await fetch(q.url,{headers,...policy,redirect:'manual',signal:controller.signal});
   if(response.type==='opaqueredirect'||response.redirected){
    clearTimeout(state.timer);
    items.delete(q.id);
    controller.abort();
    return {failure:'redirect-blocked',phase:'response-headers',readerRemoved:true};
   }
   state.reader=response.body?.getReader();
   const selected={};
   for(const name of ['content-type','content-length','content-range','content-encoding','etag','last-modified','date','content-digest','accept-ranges','retry-after']){
    const value=response.headers.get(name);
    if(typeof value==='string')selected[name]=name==='retry-after'?value.slice(0,257):value;
   }
   const crossOrigin=new URL(q.url).origin!==new URL(source.url).origin;
   const visibility=name=>selected[name]!==undefined?'exposed':crossOrigin?'unknown-cors':'absent-same-origin';
   const headerVisibility={contentEncoding:visibility('content-encoding'),retryAfter:visibility('retry-after')};
   if(headerVisibility.contentEncoding==='unknown-cors')selected['content-encoding']='unknown-cors';
   return {status:response.status,headers:selected,headerVisibility,reader:!!state.reader,representation:'browser-decoded-response-body; not HTTP wire bytes'};
  }catch(e){
   clearTimeout(state.timer);
   items.delete(q.id);
   controller.abort();
   // Return confirmed deadline evidence across the bridge as data. An
   // evaluation exception cannot reliably carry the browser's failure phase.
   if(state.expired)return {failure:'deadline',phase:'response-headers',readerRemoved:true};
   throw e;
  }})();
 const s=items.get(q.id);if(!s)return {failure:'reader-missing'};
 if(q.op==='close'){clearTimeout(s.timer);s.controller.abort();const cleanup=s.reader?.cancel();cleanup?.catch(()=>{});items.delete(q.id);return {closed:true,...(s.expired?{reason:'deadline-cleanup'}:{})};}
 if(q.op==='read')return (async()=>{
  if(s.expired)return {failure:'deadline'};
  if(s.readFailed)return {failure:'stream-error',sourceReads:0};
  if(!s.reader||s.eof)return {done:true,sourceReads:0};
  const parts=[];let bytes=0,sourceReads=0,flushAt=Infinity;
  // An exact multiple can finish in this call too. In the remaining flush
  // window peek at the reader, retaining pending data or the pending promise.
  while(bytes<=q.chunkBytes){
   if(!s.pending||s.at>=s.pending.length){
    if(bytes&&(sourceReads>=64||Date.now()>=flushAt))break;
    if(!s.input){sourceReads++;s.input=s.reader.read().catch(()=>({failed:true}));}
    let timer,next;
    try{next=bytes?await Promise.race([s.input,new Promise(resolve=>{timer=setTimeout(resolve,Math.max(0,flushAt-Date.now()));})]):await s.input;}
    finally{clearTimeout(timer);}
    if(!next)break; // Retain the outstanding read for the next bridge call.
    s.input=null;
    if(s.expired){if(bytes)break;return {failure:'deadline',sourceReads};}
    if(next.failed){s.readFailed=true;break;}
    if(next.done){s.eof=true;break;}
    s.pending=next.value;s.at=0;
    if(!s.pending.length&&sourceReads>=64)break;
   }
   if(s.expired){if(bytes)break;return {failure:'deadline',sourceReads};}
   if(bytes===q.chunkBytes)break;
   const part=s.pending.subarray(s.at,s.at+q.chunkBytes-bytes);
   if(!bytes&&part.length)flushAt=Date.now()+40;
   s.at+=part.length;bytes+=part.length;parts.push(part);
  }
  if(bytes){let text='';for(const part of parts)for(let at=0;at<part.length;at+=8192)text+=String.fromCharCode(...part.subarray(at,at+8192));return {done:false,data:btoa(text),bytes,sourceReads,endOfStream:s.eof};}
  if(s.readFailed)return {failure:'stream-error',sourceReads};
  return {done:s.eof,sourceReads,...(!s.eof?{failure:'empty-read-budget'}:{})};
 })();
 throw Error('Unknown reader operation');
}
function chunkOptions(options){const {maxChunkBytes=1048576,chunkBytes=Number.isSafeInteger(maxChunkBytes)?Math.min(262144,maxChunkBytes):262144,adaptiveChunks=false}=options;if(!Number.isSafeInteger(chunkBytes)||chunkBytes<16384||chunkBytes>1048576||!Number.isSafeInteger(maxChunkBytes)||maxChunkBytes<16384||maxChunkBytes>1048576||chunkBytes>maxChunkBytes||typeof adaptiveChunks!=='boolean')throw Error('Invalid browser asset chunk options');return {chunkBytes,maxChunkBytes,adaptiveChunks};}
function checkBrowserAssetHeaders({headers,headersForOrigin}){
 const emptyRecord=value=>value===undefined||(value!==null&&typeof value==='object'&&
  [Object.prototype,null].includes(Object.getPrototypeOf(value))&&Reflect.ownKeys(value).length===0);
 if(!emptyRecord(headers)||!emptyRecord(headersForOrigin))throw Object.assign(
  Error('Caller-supplied headers require an explicitly selected Node asset transport. The in-page reader uses browser credentials and internal range headers.'),
  {code:'ASSET_BROWSER_HEADERS_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false});
}
function assertBrowserAssetScope(url,allowedOrigins,acknowledged){
 const target=assetURL(url,allowedOrigins),allowLoopback=permitsLoopbackAssets(target,url,allowedOrigins);
 // Reject explicitly out-of-scope literals and local DNS names. A browser fetch
 // can't reuse Node's lookup to constrain the actual connection.
 scopedAssetLookup(target,{allowLoopback,checkDispatch:()=>{}});
 if(!allowLoopback&&acknowledged!==true)throw Object.assign(
  Error('Browser media inherits the page and its network context. Set acknowledgeBrowserTrust:true for this route or select transport:node.'),
  {code:'WARNING_ACK_REQUIRED',dispatch:'not-attempted',effectUnknown:false}
 );
}

export async function openBrowserAsset(client,tabId,url,options={},original){
 checkBrowserAssetHeaders(options);
 options.signal?.throwIfAborted();
 const config=chunkOptions(options),timeoutMs=options.timeoutMs??30000;if(!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>3600000)throw Error('Invalid browser asset timeout');
 const guard=original?.guard??originalClaimGuard083(client,tabId);
 guard.check();
 const source=original?.source??await client.identity(tabId);
 guard.check();
 const lease=guard.lease,u=assetURL(url,options.allowedOrigins||[new URL(source.url).origin]);
 assertBrowserAssetScope(url,options.allowedOrigins||[new URL(source.url).origin],options.acknowledgeBrowserTrust);
 const id=randomUUID(),handle={kind:'asset-reader',id,tabId,source:{document:source.document},session:client.session,connectionDocument:lease.connectionDocument};
 const call=async req=>{
  const admit=()=>{guard.check();if(req.op!=='close')options.signal?.throwIfAborted();if(req.op==='open')options.requestGuard?.(u.origin);};
  admit();
  const code=await client.targetCode(tabId,`return target.evaluate(${browserAssetRuntime.toString()},${scriptValue({...req,id,source})});`);
  admit();
  return client.run(code,{admissionGuard:admit,timeoutMs:req.op==='close'?5000:Math.min(timeoutMs+5000,3605000),sensitiveCode:true});
 };
 const openBegan=performance.now();
 let opened;try{opened=await call({op:'open',url:u.href,offset:options.offset,validator:options.validator,range:options.range,timeoutMs});}catch(e){e.handle=handle;throw e;}
 if(opened?.failure==='deadline'&&opened.phase==='response-headers'&&opened.readerRemoved===true){
  throw Object.assign(Error('Browser asset deadline expired while waiting for response headers'),{
   code:'ASSET_BROWSER_READER_FAILED',readerFailure:'deadline',phase:'response-headers',readerTimeoutMs:timeoutMs,
   readerCleanup:{state:'registry-entry-removed',reason:'browser-header-deadline'}
  });
 }
 if(opened?.failure==='redirect-blocked'&&opened.phase==='response-headers'&&opened.readerRemoved===true){
  throw Object.assign(Error('Browser asset redirect was blocked before following it; redirect headers are unavailable'),{
   code:'ASSET_BROWSER_REDIRECT_BLOCKED',phase:opened.phase,
   readerCleanup:{state:'registry-entry-removed',reason:'browser-redirect-blocked'}
  });
 }
 const openElapsedMs=performance.now()-openBegan;
 // One bounded bridge call for a small, declared identity response. The
 // consumer still gets the selected chunk size. Length never certifies EOF.
 const declared=opened.headers?.['content-length'];
 const smallBody=opened.headerVisibility?.contentEncoding==='absent-same-origin'&&
  typeof declared==='string'&&/^[1-9]\d{0,4}$/.test(declared)&&Number(declared)<=Math.min(65536,config.maxChunkBytes)?Number(declared):0;
 let closed=false, closing;
 const close=async()=>{
  if(closed)return;
  const started=performance.now();
  closing??=call({op:'close'}).then(result=>{
   if(result?.closed!==true)throw Error('Browser did not confirm asset reader closure');
   closed=true;
  }).finally(()=>{transferMetrics.cleanupElapsedMs=performance.now()-started;closing=undefined;});
  return closing;
 };
 const transferMetrics={openElapsedMs,lastDataElapsedMs:null,eofElapsedMs:null,cleanupElapsedMs:null,maxBridgePayloadBytes:0,readRequests:0,failedReads:0,shortReads:0,maxReturnedChunkBytes:0,endOfStreamObserved:false,sourceReadCalls:0,
  returnedBytes:0,readElapsedMs:0,initialChunkBytes:config.chunkBytes,maxChunkBytes:config.maxChunkBytes,
  adaptiveChunks:config.adaptiveChunks,readSamples:[],omittedReadSamples:0,
  meaning:'Attempted read calls include the terminal read. Read time includes bridge and browser waits. Data and EOF times start at open. Small declared bodies can cross the bridge together before bounded delivery.'};
 let currentChunk=config.chunkBytes;
 async function* body(){
  for(;;){
   const began=performance.now(),deliveryBytes=currentChunk;
   const requestedBytes=transferMetrics.readRequests?deliveryBytes:Math.max(deliveryBytes,smallBody);
   transferMetrics.readRequests++;
   let r,b,elapsedMs,failed=false;
   try{
    r=await call({op:'read',chunkBytes:requestedBytes});
    options.signal?.throwIfAborted();
    elapsedMs=performance.now()-began;
    if(Number.isSafeInteger(r?.sourceReads)&&r.sourceReads>=0&&r.sourceReads<=64)transferMetrics.sourceReadCalls+=r.sourceReads;
    if(['reader-missing','deadline','stream-error','empty-read-budget'].includes(r?.failure)){
     transferMetrics.failureReason=r.failure;
     throw Object.assign(Error('Browser asset reader: '+r.failure),{code:'ASSET_BROWSER_READER_FAILED',readerFailure:r.failure,phase:'response-body',readerTimeoutMs:timeoutMs});
    }
    if(typeof r?.done!=='boolean'||(r.endOfStream!==undefined&&typeof r.endOfStream!=='boolean')||(r.done&&(r.data!==undefined||r.bytes>0)))throw Error('Invalid browser asset read result');
    if(!r.done&&(typeof r.data!=='string'||r.data.length>4*Math.ceil(requestedBytes/3)))throw Error('Invalid browser asset chunk');
    b=r.done?null:Buffer.from(r.data,'base64');
    if(b&&(b.length!==r.bytes||b.length>requestedBytes||b.length===0))throw Error('Invalid browser asset chunk');
   }catch(e){transferMetrics.failedReads++;failed=true;throw e;}
   finally{
    elapsedMs??=performance.now()-began;
    transferMetrics.readElapsedMs+=elapsedMs;
    const metric={requestedBytes,returnedBytes:failed?0:b?.length??0,elapsedMs,done:r?.done===true||r?.endOfStream===true,...(failed?{failed:true}:{})};
    if(transferMetrics.readSamples.length<1000)transferMetrics.readSamples.push(metric);else transferMetrics.omittedReadSamples++;
   }
   if(r.done||r.endOfStream===true)transferMetrics.eofElapsedMs=performance.now()-openBegan;
   if(r.done){transferMetrics.endOfStreamObserved=true;break;}
   transferMetrics.lastDataElapsedMs=performance.now()-openBegan;
   transferMetrics.maxBridgePayloadBytes=Math.max(transferMetrics.maxBridgePayloadBytes,b.length);
   transferMetrics.returnedBytes+=b.length;
   transferMetrics.lastProgressRead=transferMetrics.readRequests;
   transferMetrics.maxReturnedChunkBytes=Math.max(transferMetrics.maxReturnedChunkBytes,Math.min(deliveryBytes,b.length));
   if(b.length<requestedBytes)transferMetrics.shortReads++;
   if(config.adaptiveChunks&&b.length===requestedBytes&&elapsedMs>=50)currentChunk=Math.min(requestedBytes*2,config.maxChunkBytes);
   for(let at=0;at<b.length;at+=deliveryBytes){
    guard.check();
    options.signal?.throwIfAborted();
    yield b.subarray(at,at+deliveryBytes);
   }
   if(r.endOfStream===true){transferMetrics.endOfStreamObserved=true;break;}
  }
 }
 return {...opened,resourceKey:createHash('sha256').update(u.href).digest('hex'),internalFinalURL:u.href,body:body(),close,handle,transferMetrics};
}
export const browserAssetMethods={
 async downloadMediaAsset(tabId,options={}){
  if(!this.leases.has(tabId))throw Error('Claim required');const {transport='browser',...o}=options;
  this.warn('NEW MEDIA GET / LOCAL STORAGE: complete selected response may be large; cookies stay in the browser for browser transport. No automatic replay/fallback.');
  if(transport==='node')return acquireAsset({...o,transport});
  if(transport!=='browser')throw Error('Unknown asset transport');
  checkBrowserAssetHeaders(o);
  const chunk=chunkOptions(o),guard=originalClaimGuard083(this,tabId);
 const source=await this.identity(tabId);
 guard.check();
 const allowedOrigins=o.allowedOrigins||[new URL(source.url).origin];
 assertBrowserAssetScope(o.url,allowedOrigins,o.acknowledgeBrowserTrust);
 const requestContext=createHash('sha256').update(JSON.stringify([guard.connection,guard.generation??null,source.document,new URL(source.url).origin])).digest('hex');
 return acquireAsset({...o,allowedOrigins,transport,requestContext,
  openResponse:(url,args)=>openBrowserAsset(this,tabId,url,{...args,...chunk,acknowledgeBrowserTrust:o.acknowledgeBrowserTrust},{guard,source})});
 },
 async closeAssetReader(handle){if(handle?.kind!=='asset-reader'||handle.session!==this.session||this.leases.get(handle.tabId)?.connectionDocument!==handle.connectionDocument)throw Error('Original same-session reader handle required');return this.run(await this.targetCode(handle.tabId,`return target.evaluate(${browserAssetRuntime.toString()},${scriptValue({op:'close',id:handle.id,source:{document:handle.source.document}})});`),{sensitiveCode:true});}
};
