import {projectWatchIdentity,watchIdentityFields} from './watch-identity.mjs';
import {actionCollectionSummary} from './collection-feedback.mjs';
import {surfaceSummary,outcomeSurface} from './document-surface.mjs';
import {projectFailedPreflight,projectPostconditionReason,projectPredicateEvidence} from './error-redaction.mjs';
import {stringifyData066,dataError066} from './data-boundary066.mjs';
import {types} from 'node:util';
import {open,lstat,unlink} from 'node:fs/promises';
import path from 'node:path';
import {projectNavigationSourceChange072} from './navigation-assessment072.mjs';
import {projectRetryAfter} from './retry-after.mjs';

// Reserve before dispatch and retain the exclusive handle until publication.
// Cleanup can remove only the still-matching file created by this reservation.
export async function reserveCliOutput(output,io={open,lstat,unlink}){
 if(typeof output!=='string'||!output.trim())throw Object.assign(Error('Explicit local output path required'),{code:'INVALID_CLI_OUTPUT'});
 const destination=path.resolve(output),file=await io.open(destination,'wx',0o600);let original,closed=false,committed=false;
 const close=async()=>{if(!closed){await file.close();closed=true;}};
 const matches=async()=>{const current=await io.lstat(destination);return original&&current.dev===original.dev&&current.ino===original.ino;};
 const abort=async()=>{await close().catch(()=>{});if(!committed&&original)try{if(await matches())await io.unlink(destination);}catch{}};
 try{original=await file.stat();}catch(e){await abort();throw e;}
 return {path:destination,abort,async write(value){
  if(committed||closed)throw Object.assign(Error('CLI output reservation already closed'),{code:'CLI_OUTPUT_CLOSED'});
  try{
   if(!await matches())throw Object.assign(Error('CLI output path changed after reservation; result not published'),{code:'CLI_OUTPUT_REPLACED'});
   await file.writeFile(stringifyData066(value,{maxBytes:134217728,maxNodes:1000000,phase:'output'}));await close();
   if(!await matches())throw Object.assign(Error('CLI output path changed while saving; result not published at requested path'),{code:'CLI_OUTPUT_REPLACED'});
   committed=true;return destination;
  }catch(e){await abort();throw e;}
 }};
}

// Selected data properties only; never call accessors, Proxy traps, or coercion hooks.
// An inherited Error data property is permitted; traversal is deliberately bounded.
function property(value,key){
 try{let current=value;for(let i=0;i<8&&current!==null&&['object','function'].includes(typeof current);i++){
  if(types.isProxy(current))return {unsafe:true};
  const d=Object.getOwnPropertyDescriptor(current,key);
  if(d)return Object.hasOwn(d,'value')?{value:d.value}:{unsafe:true};
  current=Object.getPrototypeOf(current);
 }return {};}catch{return {unsafe:true};}
}
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const claimToken=v=>typeof v==='string'&&/^[\w.:-]{1,128}$/.test(v);
// Producer-specific, bounded recovery identities shared by CLI and MCP. Only inert data properties are read.
export function projectRecovery075(raw){
 const get=(v,k)=>property(v,k).value, text=(v,n=4096)=>typeof v==='string'&&v.length>0&&v.length<=n?v:undefined;
 const kinds={
  'content-observation084':['id','tabId'],
  'asset-reader':['id','tabId','session','connectionDocument','source'],
  'peer-pause074':['id','tabId','session','connectionDocument','documentKey','scriptId','scriptSha256','frameTreeHash'],
  'cdp-tools074':['id','tabId','session','connectionDocument','source'],
  'vitals-handle071':['id','tabId','session','connectionDocument','document'],
  'rich-observer-handle':['id','tabId','session','connectionDocument','document','url'],
  'browser-job-handle':['version','id','tabId','session','connectionKey','documentKey','mode','expiresAt'],
  'parity-action-trace':['id','tabId','session','connectionDocument']
 };
 const result={};
 const dispatch=get(raw,'dispatch');if(['not-attempted','not-dispatched','partial','attempted','completed','command-completed','loader-response-observed','attempted-effect-unknown','attempted-result-unusable'].includes(dispatch))result.dispatch=dispatch;
 for(const key of ['creationDispatch','navigationDispatch']){const value=get(raw,key);if(['not-attempted','command-completed','attempted-effect-unknown'].includes(value))result[key]=value;}
 const check=get(raw,'postconditionCheck');const mode=get(check,'mode'),reason=get(check,'reason'),baseline=get(check,'baselineSatisfied');
 if(['state','transition'].includes(mode)&&typeof reason==='string'&&/^[a-z-]{1,48}$/.test(reason)&&(baseline===null||typeof baseline==='boolean'))result.postconditionCheck={mode,reason:projectPostconditionReason(reason,'undetermined'),baselineSatisfied:baseline,...projectPredicateEvidence(check)};
 const application=get(raw,'applicationVerification');if(['not-observed','transition-baseline-unknown'].includes(application))result.applicationVerification=application;
 if(get(raw,'progressiveClaimState')==='changed')result.progressiveClaimState='changed';
 const navigationSourceChange=projectNavigationSourceChange072(get(raw,'navigationSourceChange'));
 if(navigationSourceChange)result.navigationSourceChange=navigationSourceChange;
 for(const field of ['handle','recoveryHandle','observerHandle']){
  const h=get(raw,field),kind=get(h,'kind'),keys=typeof kind==='string'&&Object.hasOwn(kinds,kind)?kinds[kind]:null;if(!keys)continue;const out={kind};let valid=true;
  for(const key of keys){let v=get(h,key);if(key==='source'){const document=text(get(v,'document'),2048),url=text(get(v,'url'),32768);v=document&&url?{document,url}:undefined;}
   else if(key==='tabId'||key==='expiresAt'||key==='version')v=Number.isSafeInteger(v)&&v>=0?v:undefined;
   else v=text(v,key==='url'?32768:4096);
   if(v===undefined){valid=false;break;}out[key]=v;
  }
  if(valid&&kind==='browser-job-handle'){const generation=text(get(h,'claimGeneration'),256);if(generation!==undefined)out.claimGeneration=generation;}
  if(valid&&typeof out.id==='string'&&(kind==='browser-job-handle'?/^[\w-]{1,96}$/.test(out.id):/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(out.id))&&(kind==='content-observation084'||/^[A-Za-z0-9_.-]{1,96}$/.test(out.session))&&(!out.connectionKey||/^[a-f0-9]{64}$/.test(out.connectionKey))&&(!out.documentKey||/^[a-f0-9]{64}$/.test(out.documentKey))&&(!out.scriptSha256||/^[a-f0-9]{64}$/.test(out.scriptSha256))&&(!out.frameTreeHash||/^[a-f0-9]{64}$/.test(out.frameTreeHash))&&(kind!=='browser-job-handle'||out.version===1&&['read','effect'].includes(out.mode)))result[field]=out;
 }
 const handle=get(raw,'handle'),kind=get(handle,'kind');
 if(kind==='cpu-profile-handle'||kind==='logpoint-handle'){
  const id=get(handle,'id'),tabId=get(handle,'tabId'),session=get(handle,'session'),connectionDocument=get(handle,'connectionDocument');
  const documentKey=get(handle,'documentKey'),backend=get(handle,'backend'),childSession=get(handle,'childSession');
  if(uuid(id)&&Number.isSafeInteger(tabId)&&tabId>=0&&typeof session==='string'&&/^[A-Za-z0-9_.-]{1,96}$/.test(session)&&
     claimToken(connectionDocument)&&typeof documentKey==='string'&&/^[a-f0-9]{64}$/.test(documentKey)&&
     (kind==='logpoint-handle'||['tracing','profiler'].includes(backend))){
   result.handle={kind,id,tabId,session,connectionDocument,documentKey};
   if(kind==='cpu-profile-handle')result.handle.backend=backend;
   if(kind==='logpoint-handle'&&typeof childSession==='string'&&/^[A-Za-z0-9_.:-]{1,512}$/.test(childSession))result.handle.childSession=childSession;
  }
 }
 if(result.handle?.kind==='cpu-profile-handle'&&result.handle.backend==='tracing'){
  const cleanup=get(raw,'cleanup'),state=get(cleanup,'state'),cleanupId=get(cleanup,'exportId');
  const pendingId=get(raw,'exportId'),next=get(raw,'recovery');
  if(uuid(cleanupId)&&['released','unknown'].includes(state)){
   result.exportId=cleanupId;
   const code=get(cleanup,'code');
   result.cleanup={state,exportId:cleanupId};
   if(state==='unknown'){
    result.cleanup.code=typeof code==='string'&&/^[A-Z][A-Z0-9_]{0,127}$/.test(code)?code:'TRACE_FINISH_UNAVAILABLE';
    result.recovery=result.cleanup.recovery={method:'stopCPUProfile',handle:result.handle,options:{finishExportId:cleanupId}};
   }
  }else if(uuid(pendingId)&&get(next,'method')==='stopCPUProfile'&&get(get(next,'options'),'finishExportId')===pendingId){
   result.exportId=pendingId;
   result.recovery={method:'stopCPUProfile',handle:result.handle,options:{finishExportId:pendingId}};
  }else if(get(next,'method')==='reconcileDebugStart'){
   result.recovery={method:'reconcileDebugStart',handle:result.handle};
  }
 }
 const watchCleanup=get(raw,'watchCleanup'),state=get(watchCleanup,'state'),ttlMs=get(watchCleanup,'ttlMs'),expiresAt=get(watchCleanup,'expiresAt');
 if(['closed','unverified'].includes(state)&&Number.isSafeInteger(ttlMs)&&ttlMs>=100&&ttlMs<=10000&&
    (expiresAt===null||Number.isSafeInteger(expiresAt)&&expiresAt>=0)){
  result.watchCleanup={state,ttlMs,expiresAt};
  if(state==='unverified'){
   result.watchCleanup.reason=get(watchCleanup,'reason')==='watch-reset'?'watch-reset':'close-unconfirmed';
   const watch=get(get(watchCleanup,'recovery'),'handle'),id=get(watch,'id'),generation=get(watch,'generation'),connectionDocument=get(watch,'connectionDocument');
   if(uuid(id)&&uuid(generation)&&claimToken(connectionDocument))
    result.watchCleanup.recovery={method:'closeWatch',handle:projectWatchIdentity(watch)};
  }
 }
 const partial=get(raw,'partial');if(partial!==null&&partial!==undefined){const output=text(get(partial,'output')),metadata=text(get(partial,'metadata')),bytes=get(partial,'bytes');if(output&&metadata&&Number.isSafeInteger(bytes)&&bytes>=0)result.partial={output,metadata,bytes};}else if(partial===null)result.partial=null;
 for(const k of ['creationId','creationState','leasePersistence','effect']){const v=text(get(raw,k),128);if(v&&/^[A-Za-z0-9_.:-]+$/.test(v))result[k]=v;}
 const status=get(raw,'status');if(Number.isInteger(status)&&status>=100&&status<=599)result.status=status;
 return result;
}
const report=()=>({state:'partial',reason:'unsafe-or-oversized-error-metadata-omitted'});
const errorFields=['code','surface','afterAction','resultsObservation','effectUnknown','dispatch','applicationVerification','postcheckReason','commandState','allowedSources','progressiveNavigation','progressiveNavigationPersistence','setupNavigationReceipt','setupNavigationReceiptPersistence','phase','setupEffects','targetNavigationDispatch','originCode','closureState','retryAllowed','stage','causeCode','pointerProgress','release','validationErrors','connectionDiagnostic','ownedCloseReceipt','commandObservation','navigationReceipt','navigationReceiptPersistence','defense','providerRecovery','reservationPath','viewport','diagnostic','effectDiagnostic','uploadHandle','targetDiagnostic','lock','operation','journalError','operationId','effectReceipt','failurePhase','recovery','preflight','tabId','lease','navigation','creationId','warnings','handle','focusEmulationHandle','printMediaHandle','cleanup','environmentHandle','uncertainSetting','partial','effect','output','checks','actual','status','creationState','leasePersistence','readerFailure','readerCleanup'];
function safeCopy(value,budget){
 if(value===undefined)return undefined;
 const text=stringifyData066(value,{maxBytes:Math.min(262144,Math.max(1,budget.left)),maxNodes:20000,maxDepth:32,phase:'output'});
 const bytes=Buffer.byteLength(text);if(bytes>budget.left)throw Error('metadata budget');budget.left-=bytes;
 return JSON.parse(text);
}
export function cleanCliError(raw){
 const budget={left:524288};let partial=false,message;
 if(raw===null||!['object','function'].includes(typeof raw)){
  // Primitive coercion cannot execute user code; bound output before any allocation.
  if(typeof raw==='string')message=raw.length<=65536?raw:'Error message exceeds report budget';
  else if(typeof raw==='number'||typeof raw==='boolean'||typeof raw==='undefined'||raw===null)message=String(raw);
  else if(typeof raw==='bigint'||typeof raw==='symbol'){message='Primitive error value omitted';partial=true;}
  if(typeof raw==='string'&&raw.length>65536)partial=true;
 }else{
  const m=property(raw,'message');if(m.unsafe)partial=true;
  if(typeof m.value==='string'&&m.value.length<=65536)message=m.value;
  else if(m.value!==undefined)partial=true;
 }
 const e=Object.create(null);try{e.message=safeCopy(message??'Operation failed; error details unavailable. Reconcile any potentially completed effect before retry.',budget);}catch{e.message='Operation failed; error details unavailable. Reconcile any potentially completed effect before retry.';partial=true;}
 for(const key of errorFields){const p=property(raw,key);if(p.unsafe){partial=true;continue;}if(p.value===undefined)continue;
  try{const copy=safeCopy(p.value,budget);e[key]=key==='preflight'?projectFailedPreflight(copy):key==='surface'?surfaceSummary(copy):key==='afterAction'?outcomeSurface(copy):key==='resultsObservation'?actionCollectionSummary(copy):copy;}catch{partial=true;}
 }
 for(const key of ['diagnosticsReceipt','watchReceipt','recoveryCleanup','operationVerification','batchLockCleanup','traceStopped','temporaryPath','temporaryDirectory','temporaryCleanup','markerCleared','registryCleanup','registryPath']){
  const p=property(raw,key);if(p.unsafe){partial=true;continue;}if(p.value===undefined)continue;
  try{e[key]=safeCopy(p.value,budget);}catch{partial=true;}
 }
 const retryAfter=projectRetryAfter(property(raw,'retryAfter').value);
 if(retryAfter)e.retryAfter=retryAfter;
 if(e.code==='ASSET_REDIRECT_DEFERRED'&&property(raw,'redirectDispatch').value==='not-attempted')e.redirectDispatch='not-attempted';
 Object.assign(e,projectRecovery075(raw));if(partial)e.reporting=report();return e;
}

// Keep only effect metadata, never the full potentially private action result.
export function cliEffectReceipt(result,watchReceipt){
 const budget={left:262144},receipt={};let partial=false;
 const get=(v,k)=>{const p=property(v,k);if(p.unsafe)partial=true;return p.value;};
 const copy=(k,v,target=receipt)=>{if(v===undefined)return;try{target[k]=safeCopy(v,budget);}catch{partial=true;}};
 const operation=get(result,'operation'),inner=get(result,'result'),watchEffect=watchReceipt??get(result,'watchReceipt');
 const resultKind=get(result,'kind'),closeDiagnostics=resultKind==='diagnostics-close'?result:get(result,'diagnosticsReceipt');
 const operationId=get(result,'operationId')??get(operation,'id');
 const dispatch=get(result,'dispatch')??get(inner,'dispatch')??get(watchEffect,'dispatch')??get(closeDiagnostics,'dispatch');
 const applicationVerification=get(result,'applicationVerification')??get(inner,'applicationVerification')??(get(inner,'postcondition')==='observed'?'observed':undefined);
 copy('operationId',operationId);copy('dispatch',dispatch);copy('applicationVerification',applicationVerification);
 if(operation&&typeof operation==='object'){
  const op={};for(const k of ['id','state','revision'])copy(k,get(operation,k),op);receipt.operation=op;
 }
 const kind=resultKind;if(['asset-acquisition','media-derived-artifact','media-asset-collection','media-frame-capture'].includes(kind)){
  const artifact={};for(const k of ['kind','state','output','directory','bytes','sha256'])copy(k,k==='kind'?kind:get(result,k),artifact);receipt.artifact=artifact;
 }
 if(['diagnostics-export','diagnostics-acknowledgement'].includes(kind)){
  const diagnostics={};
  for(const key of ['kind','state','output','cursor','pageId','cursorPersistence','handlePath','checkpoint','checkpointCleanup','replayed','recoveredFromCheckpoint'])
   copy(key,get(result,key),diagnostics);
  receipt.diagnostics=diagnostics;
 }
 if(get(closeDiagnostics,'kind')==='diagnostics-close'){
  const diagnostics={};
  for(const key of ['kind','state','dispatch','handlePath','handlePersistence','closed','reset','tabId','output','replayed'])copy(key,get(closeDiagnostics,key),diagnostics);
  const observer=get(closeDiagnostics,'observer');
  if(observer){
   diagnostics.observer={};
   for(const key of watchIdentityFields)copy(key,get(observer,key),diagnostics.observer);
  }
  receipt.diagnostics=diagnostics;
 }
 if(kind==='event-watch-ack'){
  const watch={};
  for(const key of ['kind','state','cursor','pageId','cursorPersistence','replayed'])copy(key,get(result,key),watch);
  receipt.watch=watch;
 }
 if(['event-watch-open','event-watch-close'].includes(get(watchEffect,'kind'))){
  const watch={};
  for(const key of ['kind','operation','state','dispatch','handlePath','handlePersistence','reset','expiresAt','cleanup','replayed'])copy(key,get(watchEffect,key),watch);
  const observer=get(watchEffect,'observer');
  if(observer){
   watch.observer={};
   for(const key of watchIdentityFields)copy(key,get(observer,key),watch.observer);
  }
  receipt.watch=watch;
 }
 if(partial)receipt.reporting=report();return receipt;
}

export function withCliEffectReceipt(error,result,phase){
 const e=cleanCliError(error),receipt=cliEffectReceipt(result,e.watchReceipt);
 for(const key of ['operationId','dispatch','applicationVerification'])if(e[key]===undefined&&receipt[key]!==undefined)e[key]=receipt[key];
 if(receipt.reporting)e.reporting=report();
 if(e.diagnosticsReceipt)receipt.diagnostics=e.diagnosticsReceipt;
 if(Object.keys(receipt).length)e.effectReceipt={...e.effectReceipt,...receipt};
 if(receipt.diagnostics?.output)e.output??=receipt.diagnostics.output;
 if(e.recoveryCleanup===undefined){
  try{e.recoveryCleanup=safeCopy(property(result,'recoveryCleanup').value,{left:4096});}catch{e.reporting=report();}
 }
 if(e.failurePhase===undefined){try{e.failurePhase=safeCopy(phase,{left:4096});}catch{e.reporting=report();}}
 if(receipt.diagnostics){
  e.recovery??=receipt.diagnostics.kind==='diagnostics-acknowledgement'
   ?'Repeat diagnostics ack with the same handle, page ID and cursor in this receipt to recover the acknowledgement and finish checkpoint cleanup.'
   :receipt.diagnostics.kind==='diagnostics-close'
    ?'Inspect the diagnostics handle or repeat close with the same handle to recover the original closure receipt.'
    :'Inspect the diagnostic receipt and saved cursor before issuing another read. If needed, recover the same page from the checkpoint named in the receipt.';
 }else if(receipt.watch){
  e.recovery??=receipt.watch.kind==='event-watch-ack'
   ?'Inspect the watch acknowledgement receipt or retry the same page ID and cursor before issuing another read.'
   :'Inspect the exact local watch handle and observer identity in this receipt before opening or closing another observer.';
 }
 else if(!e.exportId&&e.recovery?.method!=='reconcileDebugStart'&&Object.keys(receipt).some(k=>k!=='reporting'))e.recovery='Inspect the operation receipt/journal and reconcile; do not replay the action to recover output.';
 return e;
}

export function validateCliWorkOutput(request,output){
 if(!request||typeof request!=='object'||Array.isArray(request))throw Error('Work request must be an object');
 if(output!==undefined&&request.options?.output!==undefined)throw Object.assign(Error('Use request.options.output for artifact output or --output for the JSON result; both outputs together are ambiguous'),{code:'CLI_OUTPUT_COLLISION'});
 return request;
}

// Resolve only after Node confirms the complete bounded page was written. The caller
// still requires explicit consumer acknowledgement before committing a watch cursor.
export function writeCliStdout086(text,stream=process.stdout,maxBytes=Infinity){
 const bytes=Buffer.byteLength(text)+1; // Include the delivered newline.
 if(bytes>maxBytes)throw dataError066('bytes-budget',{phase:'output',limit:maxBytes,observed:bytes});
 return new Promise((resolve,reject)=>{
  const onError=e=>{stream.off('error',onError);reject(e);};stream.once('error',onError);
  try{stream.write(text+'\n',e=>{if(e){reject(e);return;}stream.off('error',onError);resolve();});}catch(e){stream.off('error',onError);reject(e);}
 });
}
