import {projectRecovery075,cleanCliError} from './cli-output.mjs';
import {errorFeedback076} from './feedback076.mjs';
import {dataProperty066} from './data-boundary066.mjs';
import {projectCommandObservation072} from './command-observation072.mjs';
import {projectNavigationReceipt072} from './navigation-receipt072.mjs';
import {surfaceRecovery060} from './surface-recovery060.mjs';
import {targetFailure050} from './target-failure050.mjs';
import {redactError} from './error-redaction.mjs';
import {browserActions085} from './browser-entry-contract085.mjs';
import {downloadHandoff072,pdfHandoff072} from './navigation-assessment072.mjs';
import {projectOperationVerification} from './operation-journal.mjs';
// Read each field independently: corrupt errors must not suppress other recovery data.
const get=(v,k)=>dataProperty066(v,k,{inherit:true});
const primitive=(v,max=4096)=>typeof v==='string'&&v.length<=max?v:typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v))?v:undefined;
const fields=(v,keys,max=4096)=>Object.fromEntries(keys.map(k=>[k,primitive(get(v,k),max)]).filter(([,x])=>x!==undefined));
const safeList=v=>{try{if(!Array.isArray(v))return [];const out=[];for(let i=0;i<Math.min(get(v,'length')??0,3);i++){const x=get(v,i);if(typeof x==='string'&&x.length<=4096)out.push(x);}return out;}catch{return [];}};
function safeError(raw){
 const e=fields(raw,['message','code','phase','originCode','closureState','retryAllowed','stage','causeCode','effectUnknown','dispatch','operationId','tabId','navigation','mockId','traceStopped','postcheckReason','commandState','reservationPath','temporaryPath','cleanup'],65536);
 for(const k of ['lease','handle','uploadHandle','focusEmulationHandle','printMediaHandle'])e[k]=fields(get(raw,k),['kind','id','version','tabId','owned','session','connectionDocument','creationId','claimedAt','claimGeneration','documentKey','backend','slot','token','document','selectorHash','generation','childSession','url','status','effectUnknown'],4096);
 // Preserve the distinction between an absent surface handle and an invalid one.
 for(const k of ['focusEmulationHandle','printMediaHandle'])if(get(raw,k)===undefined)delete e[k];
 const p=get(raw,'providerRecovery');e.providerRecovery={...fields(p,['kind']),reservedOutputs:safeList(get(p,'reservedOutputs')),completedArtifacts:safeList(get(p,'completedArtifacts'))};
 e.commandObservation=projectCommandObservation072(get(raw,'commandObservation'));e.navigationReceipt=projectNavigationReceipt072(get(raw,'navigationReceipt'));e.navigationReceiptPersistence=fields(get(raw,'navigationReceiptPersistence'),['state','path','code','meaning']);
 const d=get(raw,'effectDiagnostic');e.effectDiagnostic=fields(d,['state','observedAt','clock','operationId','source','reason']);
 e.effectDiagnostic.source=fields(get(d,'source'),['tabId','connectionDocument','dispatchDocument','returnedDocument']);
 e.effectDiagnostic.artifact=fields(get(d,'artifact'),['state','path','bytes','maxBytes','sha256']);
 e.defense=fields(get(raw,'defense'),['state','control','scope','reason','maliciousIntent'],512);
 const diagnostic=get(raw,'diagnostic');
 e.diagnostic=fields(diagnostic,['kind','state','phase','reason','field','limit','observed','matches','scope','next'],1024);
 const childFrames=get(diagnostic,'childFrames');
 if(e.code==='READ_PAGE_SCOPE_EVALUATION_TIMEOUT'&&e.diagnostic.kind==='semantic-scope'){
  const matchesAfter=get(diagnostic,'matchesAfter');
  e.diagnostic.matchesAfter=Number.isSafeInteger(matchesAfter)&&matchesAfter>=0?matchesAfter:null;
 }
 if(e.code==='READ_PAGE_SCOPE_NOT_FOUND'&&e.diagnostic.kind==='semantic-scope'&&e.diagnostic.reason==='scope_not_found'&&
    Number.isSafeInteger(childFrames)&&childFrames>0){
  e.diagnostic.childFrames=childFrames;
  if(e.diagnostic.scope==='frameset')e.diagnostic.nextStep={method:'browser.frameSummary',options:{includeReadTargets:true}};
 }
 if(e.diagnostic.kind==='action-command'&&get(diagnostic,'preflightCenterHit')===false)e.diagnostic.preflightCenterHit=false;
 if(e.diagnostic.kind==='routine-input')Object.assign(e.diagnostic,fields(get(raw,'diagnostic'),['visibility','hasFocus','visible','inViewport','hitState','stability'],64));
 if(['routine-input','data-boundary066','action-command'].includes(e.diagnostic.kind)){
  const providerStage=get(diagnostic,'providerStage'),nextMethod=get(diagnostic,'nextMethod');
  if(['locator-wait-reported','locator-ambiguity-reported','locator-syntax-reported','pointer-interception-reported'].includes(providerStage))e.diagnostic.providerStage=providerStage;
  if(['browser.controlCandidates','browser.readPage'].includes(nextMethod))e.diagnostic.nextMethod=nextMethod;
 }
 const systemCode=get(get(raw,'diagnostic'),'systemCode');
 if(e.diagnostic.kind==='data-boundary066'&&e.diagnostic.phase==='transport'&&typeof systemCode==='string'&&/^[A-Z][A-Z0-9_]{1,39}$/.test(systemCode))e.diagnostic.systemCode=systemCode;
 e.ownedCloseReceipt=fields(get(raw,'ownedCloseReceipt'),['tabId','creationId','closeRequest','verificationState','leasePersistence'],128);
 e.serverEffect=get(raw,'serverEffect');e.responseReceipt=fields(get(raw,'responseReceipt'),['state','status','bytes']);e.cause=fields(get(raw,'cause'),['message'],65536);return e;
}
// Preserve only known recovery metadata, never arbitrary error objects or URLs.
export function mcpErrorResult(raw){
 const e=safeError(raw);const projected=projectRecovery075(raw),details=cleanCliError(raw);
 const codes=new Set(['OPEN_NAVIGATION_UNCERTAIN','CREATED_NOT_ENROLLED']);
 const uncertain=e.effectUnknown===true||codes.has(e.code)||e.navigation==='failed-or-unknown';
 const out={error:typeof e.message==='string'?redactError(e.message.slice(0,65536)):'Operation failed; error details unavailable. Reconcile any potentially completed effect before retry.',code:typeof e.code==='string'&&/^[A-Z][A-Z0-9_]{0,127}$/.test(e.code)?e.code:null,effectUnknown:uncertain?true:e.dispatch==='not-attempted'||e.effectUnknown===false?false:null};
 if(e.code==='SESSION_BUSY'&&e.dispatch==='not-attempted'){
  const blocker=fields(get(raw,'blockingOperation'),['action','id','method','tabId','startedAt'],128);
  if(Object.hasOwn(browserActions085,blocker.action)){
   out.blockingOperation={scope:'mcp-session',action:blocker.action,...(blocker.startedAt?{startedAt:blocker.startedAt}:{}),
    ...(typeof blocker.id==='string'&&/^[a-f0-9-]{36}$/.test(blocker.id)?{id:blocker.id}:{}),
    ...(blocker.action==='dev'&&typeof blocker.method==='string'&&/^[a-z][A-Za-z0-9]{0,127}$/.test(blocker.method)?{method:blocker.method}:{}),
    ...(Number.isSafeInteger(blocker.tabId)&&blocker.tabId>=0?{tabId:blocker.tabId}:{})};
   out.next='Check sessionStatus for the in-flight call, then reconcile effects before an explicit retry. The gate covers every tab in this session.';
  }
 }
 for(const key of ['preflight','surface','afterAction','resultsObservation','pointerProgress','release','validationErrors','reporting','setupEffects','targetNavigationDispatch','allowedSources'])if(details[key]!==undefined)out[key]=details[key];
 const readerCleanup=fields(get(raw,'readerCleanup'),['state','reason'],64);
 if(['not-opened','close-returned','registry-entry-removed','unverified'].includes(readerCleanup.state))out.readerCleanup=readerCleanup;
 if(details.retryAfter)out.retryAfter=details.retryAfter;
 if(details.redirectDispatch)out.redirectDispatch=details.redirectDispatch;
 if(e.code==='ASSET_BODY_LIMIT'||e.code==='ASSET_VALIDATOR_CHANGED'||e.phase==='end-of-stream')
  out.transferDecision={automaticReplay:false,next:e.phase==='end-of-stream'?'Length reached without verified EOF. No completion. Review the timeout and chunk size before another authorized transfer.':
   e.code==='ASSET_BODY_LIMIT'?'Check the expected size and budget before requesting the file.':'Keep the prefix separate. Verify the new representation before a fresh transfer.'};
 if(e.code==='ASSET_BROWSER_READER_FAILED'){
  const reason=get(raw,'readerFailure');
  if(['reader-missing','deadline','stream-error','empty-read-budget'].includes(reason))out.readerFailure=reason;
  if(details.partial!==undefined)out.partial=details.partial;
  const metrics=get(raw,'transferMetrics');
  if(metrics)out.transferMetrics=fields(metrics,['readRequests','failedReads','sourceReadCalls','returnedBytes','endOfStreamObserved','lastDataElapsedMs','eofElapsedMs','openElapsedMs','cleanupElapsedMs','maxBridgePayloadBytes']);
 }
 if(typeof e.phase==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(e.phase))out.phase=e.phase;
 if(e.code==='OPERATION_RECONCILE_REQUIRED'&&typeof details.operationId==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(details.operationId))
  out.operationId=details.operationId;
 if(e.code==='SESSION_ORIGIN_UNAVAILABLE'&&typeof e.originCode==='string'&&/^[A-Z][A-Z0-9_]{0,63}$/.test(e.originCode))out.originCode=e.originCode;
 if(['JOB_CLOSE_RECEIPT_FAILED','PORTABLE_CLOSE_UNKNOWN','PORTABLE_STARTUP_CLOSE_UNKNOWN','PORTABLE_CONTEXT_FAILED'].includes(e.code)){if(['closed-observed','closed','unknown'].includes(e.closureState))out.closureState=e.closureState;if(typeof e.retryAllowed==='boolean')out.retryAllowed=e.retryAllowed;}
 for(const key of ['dispatch','creationDispatch','navigationDispatch','postconditionCheck','progressiveClaimState','navigationSourceChange'])if(projected[key]!==undefined)out[key]=projected[key];
 if(projected.applicationVerification)out.applicationVerification=projected.applicationVerification;
 if(['OPERATION_JOURNAL_COMMIT_UNCONFIRMED','OPERATION_JOURNAL_CLEANUP_UNCONFIRMED'].includes(out.code)){
  const receipt=projectOperationVerification(get(raw,'operationVerification'));
  if(receipt){out.operationVerification=receipt;out.applicationVerification=receipt.applicationVerification;}
  if(typeof details.journalError==='string')out.journalError=redactError(details.journalError.slice(0,1024));
 }
 const batchLock=fields(get(raw,'batchLockCleanup'),['kind','state','phase','lockPath','checkpoint','code','checkpointPersistence','runId','checkpointStatus','recovery']);
 if(batchLock.kind==='batch-lock-cleanup'&&batchLock.state==='unconfirmed')out.batchLockCleanup=batchLock;
 if(['ACTION_POSTCONDITION_NOT_OBSERVED','ACTION_TRANSITION_BASELINE_UNKNOWN'].includes(e.code)){out.stage=e.stage==='application-verification'?e.stage:'application-verification';if(typeof e.causeCode==='string'&&/^[A-Z][A-Z0-9_]{0,127}$/.test(e.causeCode))out.causeCode=e.causeCode;}
 if(out.stage==='application-verification'&&out.effectUnknown===false){
  if(out.dispatch==='completed')out.outcomeEvidence={command:'completed',ui:'unconfirmed',serverCommit:'unverified',exactlyOnce:'unverified',automaticReplay:false,next:'Reconcile by operation ID before any replay. A completed command does not prove a durable result.'};
  const operation=fields(get(raw,'operation'),['id','state','revision'],128);
  if(typeof operation.id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(operation.id)&&['dispatched','command-completed'].includes(operation.state)&&Number.isSafeInteger(operation.revision)&&operation.revision>=0)out.operation=operation;
  if(typeof details.journalError==='string')out.journalError=redactError(details.journalError.slice(0,1024));
 }
 if(e.code==='FOCUS_POSTCHECK_UNCERTAIN'){out.postcheckReason=typeof e.postcheckReason==='string'&&/^[A-Z][A-Z0-9_]{0,127}$/.test(e.postcheckReason)?e.postcheckReason:'UNAVAILABLE';out.commandState='completed';out.applicationVerification='not-checked';}
 if(e.commandObservation)out.commandObservation=e.commandObservation;
 if(e.commandObservation?.modal)out.diagnostic={kind:'browser-modal',state:'blocked',phase:'provider-command',
  reason:e.commandObservation.modal.type,next:e.commandObservation.modal.next};
 const pn=fields(get(raw,'progressiveNavigation'),['kind','version','id','tabId','state','navigationFinality','requestedOrigin','requestedURLHash','startedAtUTC','acknowledgedAtUTC','connectionDocument','claimGeneration','claimState']);if(pn.kind==='progressive-navigation084')out.progressiveNavigation=pn;
 const progressivePersistence=get(raw,'progressiveNavigationPersistence');
 const pp=fields(progressivePersistence,['state','path','lastSavedState']);
 if(['saved','not-saved'].includes(pp.state)){
  if(get(progressivePersistence,'lastSavedState')===null)pp.lastSavedState=null;
  out.progressiveNavigationPersistence=pp;
 }
 const setupReceipt=projectNavigationReceipt072(get(raw,'setupNavigationReceipt'));
 if(setupReceipt)out.setupNavigationReceipt=setupReceipt;
 const setupPersistence=fields(get(raw,'setupNavigationReceiptPersistence'),['state','path','code','meaning']);
 if(['saved','not-saved'].includes(setupPersistence.state))out.setupNavigationReceiptPersistence=setupPersistence;
 if(e.navigationReceipt){
  out.navigationReceipt=e.navigationReceipt;
  const response=e.navigationReceipt.response;
  if(Number.isInteger(response?.status))out.httpStatus=response.status;
  const pdf=pdfHandoff072(e.navigationReceipt,e.navigationReceipt);
  if(pdf)out.documentHandoff=pdf;
  const timing=fields(get(raw,'navigationTiming'),['navigationTimeoutMs','providerExecutionTimeoutMs','setupMs','navigationAndReceiptMs','totalUntilReceiptMs']);
  if(Object.keys(timing).length===5&&Object.values(timing).every(value=>Number.isSafeInteger(value)&&value>=0))
   out.navigationTiming={...timing,meaning:'Local elapsed time through receipt handling. The navigation timeout governs goto only.'};
  if(e.navigationReceipt.targetAccess==='provider-page-lost'&&Number.isSafeInteger(e.navigationReceipt.tabId))
   Object.assign(out,{resolution:'provider-page-lost',documentReadable:false,nativeTabState:'unverified',groupState:'unverified',automaticReplay:false,
    navigationRecovery:{method:'browser.navigationStatus072',tabId:e.navigationReceipt.tabId,options:{includePage:false},
    reason:'The provider lost the original Playwright Page. Inspect its attempt without reloading. Native tab state and task success are unverified.'}});
  const download=e.code==='OPEN_NAVIGATION_UNCERTAIN'&&e.dispatch!=='not-attempted'&&e.dispatch!=='not-dispatched'
   ?downloadHandoff072(e.navigationReceipt,e.navigationReceipt):null;
  if(e.code==='OPEN_NAVIGATION_UNCERTAIN'){
   out.navigationCheck={state:download?'download-started':'document-unverified',file:'unverified',
    next:download?'Check the original download receipt, destination, length and format before using the file.':
     'Use navigationStatus072 on the original tab. Verify the document, response and intended content before any new navigation.'};
  }
  if(download){
   out.error='Browser reported a download start. File completion is unobserved.';
   out.download=download;
  }
 }
 if(['saved','not-saved'].includes(e.navigationReceiptPersistence?.state))out.navigationReceiptPersistence=e.navigationReceiptPersistence;
 if(e.serverEffect==='unknown')out.serverEffect='unknown';
 if(['complete','limit-exceeded','unknown'].includes(e.responseReceipt?.state)){out.responseReceipt={state:e.responseReceipt.state,meaning:'Response receipt does not establish server business effects.'};if(Number.isInteger(e.responseReceipt.status)&&e.responseReceipt.status>=100&&e.responseReceipt.status<=599)out.responseReceipt.status=e.responseReceipt.status;if(Number.isSafeInteger(e.responseReceipt.bytes)&&e.responseReceipt.bytes>=0)out.responseReceipt.bytes=e.responseReceipt.bytes;}
 if(Number.isSafeInteger(e.ownedCloseReceipt.tabId)&&e.ownedCloseReceipt.tabId>=0&&['accepted','unknown','not-dispatched'].includes(e.ownedCloseReceipt.closeRequest)){const c=e.ownedCloseReceipt;out.ownedCloseReceipt={tabId:c.tabId,closeRequest:c.closeRequest,verificationState:['absent-observed','page-closure-observed','present','unknown','not-requested'].includes(c.verificationState)?c.verificationState:'unknown',leasePersistence:['saved','failed'].includes(c.leasePersistence)?c.leasePersistence:'unchanged',next:'Inspect the original creation, never automatically repeat remove.'};if(typeof c.creationId==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(c.creationId))out.ownedCloseReceipt.creationId=c.creationId;}
 if(['data-boundary066','png-defense067','schema-validation082','semantic-scope','frame-ax073','result-mode087','selector090','provider-capability100','routine-input','action-command','observation-source','observation-selector'].includes(e.diagnostic.kind))out.diagnostic=e.diagnostic;
 if(Object.keys(e.defense).length)out.defense=e.defense;
 const {exportId,cleanup:exportCleanup,recovery:exportRecovery,watchCleanup,...recovery}=projected;
 for(const key of ['handle','recoveryHandle','observerHandle'])if(projected[key])out[key]=projected[key];if(typeof e.operationId==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(e.operationId))recovery.operationId=e.operationId;if(Number.isSafeInteger(e.tabId)&&e.tabId>=0)recovery.tabId=e.tabId;
 if(['failed-or-unknown','not-attempted','not-dispatched','prior-effect-unknown','completed','request-accepted'].includes(e.navigation))recovery.navigation=e.navigation;
 if(e.lease&&Number.isSafeInteger(e.lease.tabId)){recovery.lease={tabId:e.lease.tabId,owned:e.lease.owned===true};for(const k of ['connectionDocument','creationId','claimedAt','claimGeneration'])if(typeof e.lease[k]==='string'&&e.lease[k].length<=128)recovery.lease[k]=e.lease[k];}
 if(typeof e.mockId==='string'&&e.mockId.length<=128)recovery.mockId=e.mockId;
 if(e.traceStopped===true)recovery.traceStopped=true;
 const traceCleanup=fields(raw,['temporaryDirectory','temporaryCleanup','markerCleared','registryCleanup']);
 if(e.traceStopped===true||e.phase==='trace-start'||e.effectUnknown===true&&e.handle.kind==='parity-action-trace')Object.assign(recovery,traceCleanup);
 if(e.phase==='trace-start')Object.assign(recovery,fields(raw,['registryPath']));
 if(exportId){
  out.exportId=exportId;
  if(exportCleanup)out.cleanup=exportCleanup;
  recovery.exportId=exportId;
  recovery.next=exportRecovery??'The owned export stream was released.';
 }else if(['cpu-profile-handle','logpoint-handle'].includes(projected.handle?.kind)){
  recovery.next=exportRecovery??'Use reconcileDebugStart(handle) to inspect this exact start; do not repeat the start or reset unrelated clients.';
 }
 if(watchCleanup){
  out.watchCleanup=watchCleanup;
  if(watchCleanup.state==='unverified')recovery.watchCleanup=watchCleanup;
 }
 if(e.providerRecovery?.kind==='lighthouse-job'){
  const p=e.providerRecovery;recovery.provider={kind:'lighthouse-job',reservedOutputs:(p.reservedOutputs??[]).filter(x=>typeof x==='string'&&x.length<=4096).slice(0,3),completedArtifacts:(p.completedArtifacts??[]).filter(x=>typeof x==='string'&&x.length<=4096).slice(0,3),meaning:'Inspect reserved/partial files and provider state before retry; no automatic replay.'};
 }
 if(e.code==='PROVIDER_STALE_LOCK'&&typeof e.reservationPath==='string'&&e.reservationPath.length<=4096)recovery.reservationPath=e.reservationPath;
 if(typeof e.temporaryPath==='string'&&e.temporaryPath.length<=4096)recovery.temporaryPath=e.temporaryPath;
 if(e.uploadHandle?.version===1&&Number.isSafeInteger(e.uploadHandle.tabId)){
  const h=e.uploadHandle;recovery.uploadHandle={version:1,tabId:h.tabId,slot:h.slot};
  for(const k of ['session','token','document','connectionDocument','selectorHash'])if(typeof h[k]==='string'&&h[k].length<=256)recovery.uploadHandle[k]=h[k];
 }
 if(e.effectDiagnostic?.state==='unverified'){
  const d=e.effectDiagnostic;out.effectDiagnostic={state:'unverified',reasonCode:'caller-postcondition-not-verified',observedAt:d.observedAt,clock:d.clock,operationId:d.operationId,source:d.source,artifact:d.artifact};
  if(typeof d.reason==='string')out.effectDiagnostic.reason=redactError(d.reason).slice(0,500);
 }
 const surface=surfaceRecovery060(e);if(surface.effectUnknown===true)out.effectUnknown=true;for(const [k,v] of Object.entries(surface))if(k!=='effectUnknown')recovery[k]=v;
 if(e.phase==='effect-or-journal'&&e.dispatch==='attempted-effect-unknown'&&e.effectUnknown===true&&
    Number.isSafeInteger(recovery.tabId)&&recovery.operationId&&!recovery.next)
  recovery.next='Inspect the operation record and use a passive check of the intended result on the original claimed tab. If the original source is unavailable, preserve the uncertainty before deciding whether to repeat.';
 if(e.code==='OPEN_NAVIGATION_UNCERTAIN'&&Number.isSafeInteger(recovery.tabId)){
  out.tabId=recovery.tabId;
  if(e.navigationReceipt?.targetAccess==='provider-page-lost')recovery.next='Use browser.navigationStatus072 with includePage:false. Reconcile the original creation before cleanup. Do not retry navigation on an unverified replacement.';
  recovery.next??='Use browser.readPage or browser.pageReadiness only on the originally claimed tab if still available. Inspect navigationReceipt.response and content type separately. For a PDF, check the original document instead of relying on viewer text. Reconcile ownership before cleanup or another navigation.';
 }
 if(Object.keys(recovery).length)out.reconciliation=recovery;
 const targetDiagnostic=targetFailure050(e.message)||targetFailure050(e.cause?.message);if(targetDiagnostic)out.targetDiagnostic=targetDiagnostic;
 const sample=fields(get(raw,'targetDiagnostic'),['stage','reason','count','visible','enabled','inViewport','centerHit','documentFocused','width','height','sentCodePoints'],96);
 if((e.code==='ACTION_INPUT_BLOCKED'&&sample.stage==='input-preflight'||e.code==='ACTION_POSTCONDITION_NOT_OBSERVED'&&sample.stage==='input-readback')&&
    ['directory-bridge-unavailable','directory-target-unavailable','directory-budget','directory-empty','file-readback-unavailable','file-input-disabled','input-not-unique','input-disabled','file-byte-budget','file-not-found','file-source-unavailable','unsupported-file-input','baseline-already-matched','baseline-unavailable','document-changed','input-unavailable',
     'file-bytes-unavailable','file-bytes-mismatch','file-metadata-mismatch','input-replaced','input-changed-or-disabled','file-selection-unverified','text-not-matched','source-changed'].includes(sample.reason)){
  const input=get(raw,'targetDiagnostic');
  out.targetDiagnostic={stage:sample.stage,reason:sample.reason};
  for(const key of ['metadataMatched','bytesMatched','selectionIntact','sameDocument']){
   const v=get(input,key);if(v===null||typeof v==='boolean')out.targetDiagnostic[key]=v;
  }
  const n=get(input,'samples');if(Number.isSafeInteger(n)&&n>=0)out.targetDiagnostic.samples=n;
 }
 const commandStage=get(get(raw,'targetDiagnostic'),'providerStage');
 if(sample.stage==='semantic-action'&&['pointer-interception-reported','provider-timeout','command-error'].includes(commandStage))sample.providerStage=commandStage;
 if(['ACTION_FIELD_BLOCKED','ACTION_FIELD_UNCONFIRMED'].includes(e.code)&&['field-preflight','field-readback'].includes(sample.stage)
   ||['SEMANTIC_ACTION_UNCONFIRMED','SEMANTIC_ACTION_BLOCKED','SEMANTIC_REFERENCE_STALE'].includes(e.code)&&sample.stage==='semantic-action'
   ||['ACTION_TARGET_CHANGED','SCROLL_PRECONDITION_FAILED'].includes(e.code)&&sample.stage==='target-before-action')out.targetDiagnostic=sample;
 Object.assign(out,errorFeedback076(raw,redactError));return out;
}
