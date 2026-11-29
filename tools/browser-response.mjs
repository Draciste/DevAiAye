import {scriptValue} from './script-data.mjs';
import {withArtifact} from './browser-exports.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {responseRuntime} from './response-runtime.mjs';
import {dataError066} from './data-boundary066.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {unavailablePageCapability092} from './extension-page-provider092.mjs';

const pause=ms=>new Promise(r=>setTimeout(r,ms));
export const responseMethods={
 async responseCall(action,payload={}){
  if(await this.pageProviderBinding092())throw unavailablePageCapability092('Legacy CDP response observer');
  const lease=payload.tabId===undefined?null:this.leases.get(payload.tabId);
  if(payload.tabId!==undefined&&!lease)throw new Error('Explicit claim required');
  const connectionDocument=lease?.connectionDocument||(await this.info()).connectionDocument;
  const req={...payload,protocol:2,connectionDocument,action};
  const r=await this.run(`async page=>{const w=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html'));if(w.length!==1)throw new Error('Ambiguous connection page');return w[0].evaluate(${responseRuntime.toString()},${scriptValue(req)});}`);
  if(!r?.ok){const e=new Error(r?.error?.message||'Response runtime unavailable');e.code=r?.error?.code;throw e;}return r.result;
 },
 async streamResponse(tabId,url,{output,maxBytes=64*1024*1024,bufferBytes=4*1024*1024,timeoutMs=30000,mode='stream',acknowledgeCost=false,diagnosticDetail=false,acknowledgeDiagnosticDetails=false}={}){
  if(typeof diagnosticDetail!=='boolean'||typeof acknowledgeDiagnosticDetails!=='boolean'||diagnosticDetail&&!acknowledgeDiagnosticDetails)throw Error('Native response detail requires diagnosticDetail and acknowledgeDiagnosticDetails:true');
  if(!['stream','buffered'].includes(mode))throw new Error('Response mode must be stream or buffered');
  if(mode==='buffered'){this.warn(['HIGH MEMORY: Network.getResponseBody transfers the full CDP response body in memory before local bounds are checked; this helper issues one new GET and does not issue a second replay GET. No automatic fallback.']);if(acknowledgeCost!==true){const e=new Error('Buffered body requires acknowledgeCost:true');e.code='WARNING_ACK_REQUIRED';throw e;}}
  this.warn(['RESPONSE BODY CAPTURE: copies a CDP response body representation through a bounded observer into a local file; can carry private data. After the observer is ready, the operation issues one same-origin GET with a random X-DevAiAye-Request-Id correlation header. No automatic replay. Buffer overflow fails visibly.']);
  if(!output||!Number.isSafeInteger(maxBytes)||maxBytes<1||!Number.isSafeInteger(bufferBytes)||bufferBytes<1||bufferBytes>16*1024*1024||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>3600000)throw new Error('Invalid response output or budget');
  const guard=originalClaimGuard083(this,tabId),identity=await this.effectIdentity(tabId,guard),u=new URL(url,identity.url);
  const changed=()=>Object.assign(Error('Authorized response source changed'),{code:'FETCH_SOURCE_CHANGED'});
  if(!['http:','https:'].includes(u.protocol)||u.origin!==new URL(identity.url).origin||u.username||u.password||u.hash)throw new Error('Same-origin HTTP(S) URL without embedded credentials/fragment required');
  let watch,bytes=0,ack=0,representation=null,fetchAttempted=false;
  const token=randomUUID(),hash=createHash('sha256');
  try{return await withArtifact(output,async file=>{
   try{
   guard.check();
   watch=(await this.responseCall('response.open',{tabId,url:u.href,mode,correlationId:token,maxBytes:bufferBytes,ttlMs:timeoutMs+5000,acknowledgeWarnings:true,diagnosticDetail})).handle;
   const ready=await this.responseCall('response.check',{handle:watch});
   if(ready?.ready!==true)throw Object.assign(new Error('Response observer not ready before fetch'),{code:'WATCH_CLOSED',dispatch:'not-dispatched'});
   const dispatchCode=await this.targetCode(tabId,`const source=await readTrustedTarget(),expected=${scriptValue(identity)};if(source.document!==expected.document||source.url!==expected.url)return {started:false};return target.evaluate(({url,token,timeout,sourceURL,origin})=>{if(location.href!==sourceURL||location.origin!==origin)return {started:false};const store=globalThis.__devaiayeFetches??=new Map();const controller=new AbortController();const state={controller,status:null,done:false,failed:false};store.set(token,state);state.timer=setTimeout(()=>controller.abort(),timeout);(async()=>{try{const r=await fetch(url,{mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{'X-DevAiAye-Request-Id':token},signal:controller.signal});state.status=r.status;if(r.body){const reader=r.body.getReader();while(!(await reader.read()).done){}}state.done=true;}catch{state.failed=true;}finally{clearTimeout(state.timer);}})();return {started:true};},${scriptValue({url:u.href,token,timeout:timeoutMs,sourceURL:identity.url,origin:u.origin})});`,{trustedDocument:true});
   fetchAttempted=true;
   const receipt=await this.run(dispatchCode,{admissionGuard:guard.check,sensitiveCode:true});
   if(receipt?.started===false){fetchAttempted=false;throw changed();}
   if(receipt?.started!==true)throw Error('Fetch dispatch could not be verified');
   const deadline=Date.now()+timeoutMs;
   for(;;){
    guard.check();
    const r=await this.responseCall('response.read',{handle:watch,after:ack,ack,limit:128});
    if(r.representation) representation=r.representation;
    if(r.reset||r.closed||r.failure){const e=new Error('Response observation lost: '+(r.failure||'reset/closed'));e.code=r.failure||'RESPONSE_WATCH_CLOSED';e.diagnostic={kind:'response-capture075',stage:r.stage??null,loadingFinishedObserved:r.loadingFinishedObserved===true,...(diagnosticDetail&&r.nativeFailure?{nativeFailure:r.nativeFailure}:{})};if(diagnosticDetail&&r.nativeFailure)e.message+='; native: '+r.nativeFailure.message;throw e;}
    for(const chunk of r.entries){if(chunk.seq!==ack+1)throw new Error('Response sequence gap');if(typeof chunk.data!=='string')throw new Error('Invalid response chunk');const decoded=Buffer.byteLength(chunk.data,'base64');if(decoded>maxBytes-bytes){const e=dataError066('bytes-budget',{phase:'transport',limit:maxBytes,observed:bytes+decoded});e.message='Response exceeds maxBytes';throw e;}const b=Buffer.from(chunk.data,'base64');bytes+=b.length;let offset=0;while(offset<b.length){const x=await file.write(b,offset,b.length-offset);if(!x.bytesWritten)throw new Error('File write made no progress');offset+=x.bytesWritten;}hash.update(b);ack=chunk.seq;}
    if(r.complete&&!r.next)break;
    if(Date.now()>=deadline)throw new Error('Response observation timed out; never auto-repeat the request');
    if(!r.next)await pause(100);
   }
   let state;const stateDeadline=Date.now()+2000;do{state=await this.run(await this.targetCode(tabId,`return target.evaluate(token=>{const s=globalThis.__devaiayeFetches?.get(token);return s?{status:s.status,done:s.done,failed:s.failed}:null;},${scriptValue(token)});`));if(state?.failed||state?.done||Date.now()>=stateDeadline)break;await pause(50);}while(true);
   const after=await this.effectIdentity(tabId,guard);
   if(after.document!==identity.document||after.url!==identity.url)throw changed();
   if(!representation || !['cdp-stream','cdp-base64-body','cdp-text-body'].includes(representation.type) || representation.wireBytes!==false || (mode==='stream' ? representation.type!=='cdp-stream' : representation.type==='cdp-stream')) throw new Error('Response representation unavailable or inconsistent');
   if(!state||!state.done||state.failed||!Number.isInteger(state.status))throw new Error('Own fetch result unavailable');
   return {kind:mode==='stream'?'cdp-response-stream':'cdp-response-buffered',dispatch:'new-get',status:state.status,httpOK:state.status>=200&&state.status<300,bytes,representation,sha256:hash.digest('hex'),meaning:'CDP representation of the body of the one fetch; it does not establish HTTP wire bytes. HTTP failure status remains distinct from successful capture.',warnings:[...(mode==='buffered'?['HIGH MEMORY: full CDP response body buffered/transferred before local size check.']:[]),'The explicit fetch sends a random X-DevAiAye-Request-Id header; servers may reject or vary by that header.','Browser/protocol-dependent Network.streamResourceContent; bounded local observer can overflow on a fast response.']};
   }finally{
   if(watch)await this.responseCall('response.close',{handle:watch}).catch(()=>{});
   if(fetchAttempted)try{await this.run(await this.targetCode(tabId,`return target.evaluate(token=>{const store=globalThis.__devaiayeFetches,s=store?.get(token);if(s){clearTimeout(s.timer);if(!s.done)s.controller.abort();store.delete(token);}return {closed:true};},${scriptValue(token)});`));}catch{}
   }
  });}catch(e){e.dispatch ||= fetchAttempted?'attempted-effect-unknown':'not-dispatched';throw e;}
 }
};
