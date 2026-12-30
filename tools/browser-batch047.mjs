import {dataProperty066} from './data-boundary066.mjs';
import {browserReadResultShape} from './workflow-result-contract.mjs';
import {validateBatchEnvelope,validateExtractOptions} from './browser-extraction.mjs';
import {verifyGuardSpec,observeGuard,requireValidation,sameGuard,guardHash,validationReceipt} from './workflow-guard.mjs';
import {scriptValue} from './script-data.mjs';
import {acquisitionIdentityConflicts087,resultAcquisitionIdentities087,resultIncompleteness086} from './result-completeness086.mjs';
import {inspectData066,stringifyData066} from './data-boundary066.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {controlBudgetRecovery,partialScopeRecovery,validateWaitForState} from './browser-workflow.mjs';
import {ownBatchFile} from './batch-coordinator.mjs';
import {mkdir,unlink,writeFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {batchRetryable,storedBatchResultArtifact,compileBatchPlan,runBatch,inspectBatch,requestBatchControl,reconcileBatch,invalidateBatch} from './batch-runner047.mjs';
import {createAdaptiveCache,createCircuitBreaker,fingerprint,summarizeDelta,estimatePlan,parseRetryAfter,waitRetryInterval} from './batch-adaptation047.mjs';
import {inspectBatchLock,recoverBatchLock} from './batch-lock-recovery047.mjs';
import {userStateDirectory} from './platform-paths.mjs';
import {readBoundedJSON} from './bounded-json.mjs';
import {atomicReplace} from './atomic-replace.mjs';
import {windowsSnapshot,linuxSnapshot} from './host-diagnostics.mjs';
import {checkpointReadiness089} from './cli-readiness084.mjs';
import {formCleanupReceipt058,formFailureReason058} from './browser-routine.mjs';
import {offerDiagnostic076,errorFeedback076,findTimedFailure076,workflowActionFailure076,workflowCleanupHistory076,workflowReadRecovery076,workflowReconciliationReceipt076} from './feedback076.mjs';
import {projectDiagnosticsCleanup,projectFocusWatchCleanup,unverifiedFocusRelease} from './browser-diagnostics.mjs';
import {redactError} from './error-redaction.mjs';
import {comparableOfferSnapshot,validateProductOffer} from './browser-product-offer.mjs';

const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const idOK=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(x);
const methods=Object.freeze({readCompactBundle:'read',runSiteAdapter:'read',inspectCSSMedia:'read',formSummary:'read',semanticControls:'read',readBatch:'read',extract:'read',reader:'read',readPage:'read',readFrame050:'read',readProductOffer:'read',pageHealth:'read',loginSurface:'read',sessionAuth:'read',diagnoseRoutes:'read',addonInventory:'read',waitForState:'wait',pageReadiness:'read',observeContent:'read',delayedRead:'read',timedObservations:'read',runTimedCommands:'read',waitDelay:'wait',actOn:'action',routineAction:'action',fillForm:'action',addonOperation:'action',waitRetryAfter:'wait',waitDownloadProgress:'wait',waitJobProgress:'wait'});
const temporalMethods=new Set(['delayedRead','timedObservations','runTimedCommands']);
const readinessMethods=new Set(['observeContent','pageReadiness']);
const guardedActionMethods=new Set(['actOn','routineAction','fillForm']);
const waitReasons=new Set(['marker-limit','marker-time-budget','visible-text-incomplete','observation-after-deadline']);
const readinessStates=new Set(['usable','usable-provisional','pending','failed-observed','needs-interaction','observation-unavailable','budget-exhausted']);
const readinessGoalSpecified=args=>!!(args.goal||args.markers?.ready||args.expectedURL);
function formStepReceipt({status,stopCode,results,finalRead}){
 const state=dataProperty066(finalRead,'state'),reason=dataProperty066(finalRead,'reason');
 const finalCheck=['match','mismatch','unavailable','not-reached','not-requested'].includes(state)?
  {state,...(['deadline','observation-failed','source-or-target-unresolved'].includes(reason)?{reason}:{})}:null;
 return {kind:'form-step-receipt',status:status??null,stopCode:stopCode??null,
  automaticReplay:false,...(finalCheck?{finalRead:finalCheck}:{}),fields:(results??[]).map(field=>{
  const {stage,index,operationId,state,commandState,sourceRelation,valueMatch,valueObservation,lateValueMatch,errorCode,failurePhase}=field;
  const failureReason=formFailureReason058(field.failureReason),cleanup=formCleanupReceipt058(field.cleanup);
  const preDispatch=failurePhase==='pre-dispatch';
  return {stage,index,operationId,state,...(preDispatch||failurePhase==='journal-commit-or-cleanup'?{failurePhase}:{}),
   ...(failureReason||preDispatch?{failureReason:failureReason??null}:{}),...(cleanup?{cleanup}:{}),commandState:commandState??null,
   sourceRelation:sourceRelation??null,valueMatch:valueMatch??null,...(valueObservation?{valueObservation,lateValueMatch}:{}),errorCode:errorCode??null};
 })};
}
function readinessGate(result,args){
 const task=result?.task;
 if(args.requireWithinCallBudget===true&&task?.observationTiming!=='within-call-deadline')return false;
 const goalSpecified=readinessGoalSpecified(args)||task?.goalSpecified===true;
 const matched=task?.state==='matched-at-sample';
 if(task?.emptyMarker?.observed)return false;
 if(['observed-marker','verification-candidate','episode-retained'].includes(result?.verification?.state))return false;
 if(result?.state==='usable')return !goalSpecified||matched;
 if(result?.state!=='usable-provisional')return false;
 if(!goalSpecified)return !result.accessRoute&&!result.interstitial;
 return matched&&result.stopReason==='insufficient-capture-budget'&&result.source?.identityState==='current-coherent-sample'&&result.content?.state==='not-attempted';
}
function readinessSampleIdentity(result){
 const source=result?.source,identity=source?.identity;
 return source?.identityState==='current-coherent-sample'&&typeof identity?.document==='string'&&identity.document&&
  typeof identity.url==='string'&&identity.url?{url:identity.url,document:identity.document}:null;
}
function readinessDiagnostic(result,partialAccepted){
 const state=readinessStates.has(result?.state)?result.state:'observation-unavailable';
 const reason=typeof result?.stopReason==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(result.stopReason)?result.stopReason:'readiness-evidence-unavailable';
 const observationTiming=result?.task?.observationTiming;
 const accessCandidate=result?.accessRoute?.kind??result?.interstitial?.kind;
 const statusText=result?.verification?.statusText;
 return {phase:'readiness',state,reason,partialAccepted,...(accessCandidate?{accessCandidate}:{}),
  ...(observationTiming?{observationTiming}:{}),...(statusText?.strength==='uncorroborated'?{verificationStatusText:statusText}:{})};
}
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
function fields(o,keys){if(!object(o)||Object.keys(o).some(k=>!keys.includes(k)))throw Error('Invalid batch options');}
function integer(n,min,max){if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('Invalid batch numeric bound');}
function options(o){fields(o,['runId','plan','persist','resume','full','queueTimeoutMs','sourcePolicy','focusSteps','auth','resources','minIntervalMs','environmentRevision','validationGuard','acceptPartialSteps','adaptiveTiming','resetAdaptive']);if(!idOK(o.runId))throw Error('Safe runId required');for(const k of ['persist','resume','full','adaptiveTiming','resetAdaptive'])if(o[k]!==undefined&&typeof o[k]!=='boolean')throw Error('Invalid batch boolean');if(o.sourcePolicy!==undefined&&!['document','same-origin'].includes(o.sourcePolicy))throw Error('Invalid source policy');integer(o.queueTimeoutMs??0,0,300000);integer(o.minIntervalMs??0,0,60000);if(o.environmentRevision!==undefined&&(typeof o.environmentRevision!=='string'||o.environmentRevision.length>128))throw Error('Invalid environment revision');if(o.focusSteps!==undefined&&(!Array.isArray(o.focusSteps)||o.focusSteps.length>200||o.focusSteps.some(x=>typeof x!=='string')))throw Error('Invalid focus steps');if(o.acceptPartialSteps!==undefined&&(!Array.isArray(o.acceptPartialSteps)||o.acceptPartialSteps.length>200||o.acceptPartialSteps.some(x=>typeof x!=='string')))throw Error('Invalid partial-result policy');if(o.auth){fields(o.auth,['selectors','expected']);if(!object(o.auth.selectors)||!['logged-in-indicator','login-possible-indicator','expired-indicator'].includes(o.auth.expected))throw Error('Invalid auth guard');}if(o.validationGuard!==undefined){verifyGuardSpec(o.validationGuard,o.auth);if(o.persist!==true&&o.plan?.preset!=='durable')throw Error('validationGuard requires persistence');}if(o.resources){fields(o.resources,['minFreeBytes','minCommitHeadroomBytes','maxProcessBytes']);for(const n of Object.values(o.resources))integer(n,0,Number.MAX_SAFE_INTEGER);}return o;}
const boundSource=(i,tab,o)=>hash([stableSource(i,tab,o.sourcePolicy??'document'),{focus:o.focusSteps??[],auth:o.auth??null,partial:o.acceptPartialSteps??[],...(o.validationGuard?{validation:guardHash(o.validationGuard)}:{})}]);
const fail=(code,message)=>Object.assign(Error(message),{code});
const stableSource=(i,tab,policy)=>hash({tab,origin:new URL(i.url).origin,...(policy==='same-origin'?{}:{url:i.url,document:i.document})});
function waitSourceMatches(observation,after,tabId,options,expectedSource,pinned){
 try{
  if(typeof after?.url!=='string'||typeof after.document!=='string'||!after.document||boundSource(after,tabId,options)!==expectedSource)return false;
  if(observation?.state!=='ready')return true;
  const observed=observation.observed;
  return typeof observed?.url==='string'&&typeof observed.document==='string'&&!!observed.document&&boundSource(observed,tabId,options)===expectedSource&&
   (!pinned||[after,observed].every(source=>source.url===pinned.url&&source.document===pinned.document));
 }catch{return false;}
}
function readSourceGaps(outcome,before,after,{sameOrigin=false,temporalEpochs=false,readinessTransition=false}={}){
 const root={path:'result',blocking:true};
 if(!after)return [{...root,reason:'source-unavailable-after-read'}];
 if(sameOrigin&&new URL(before.url).origin!==new URL(after.url).origin)return [{...root,reason:'source-origin-changed-during-read'}];
 if(!temporalEpochs&&!readinessTransition&&acquisitionIdentityConflicts087(after,before))return [{...root,reason:'source-changed-during-read'}];
 const acquired=resultAcquisitionIdentities087(outcome);
 if(temporalEpochs){
  const origin=new URL(before.url).origin;
  const observedURLs=[outcome.source?.url,...outcome.steps.filter(step=>step.kind==='read').map(step=>step.url),...acquired.map(item=>item.identity?.url)];
  return observedURLs.some(url=>typeof url==='string'&&new URL(url).origin!==origin)?[{...root,reason:'acquisition-origin-conflict'}]:[];
 }
 return acquired.filter(item=>acquisitionIdentityConflicts087(item.identity,readinessTransition?after:before)).map(({path})=>({path,reason:'acquisition-source-conflict',blocking:true}));
}
function controlBudgetReceipt(step,outcome,tabId,document){
 const frame=step.method==='readFrame050'&&outcome?.kind==='frame-read050';
 if(!frame&&(step.method!=='readPage'||outcome?.kind!=='page-read'))return;
 const read=frame?outcome.read:outcome,method='browser.'+step.method;
 const control=controlBudgetRecovery(read?.coverage,method);
 const reason=control?'control-item-limit':partialScopeRecovery(read);
 if(!reason)return;
 return workflowReadRecovery076({reason,next:control??{method},tabId,document,httpStatus:read.navigationTiming?.status,frameTarget:frame?outcome.target:undefined});
}
function workflowInput(o){return options(JSON.parse(stringifyData066(o,{maxBytes:2*1024*1024,phase:'input'})));}
function condition(c){fields(c,['selector','text','attribute','value','count','atLeast','expectedURL','ready','empty','error','login','challenge','loading','timeoutMs','pollMs']);if(!Object.keys(c).some(k=>!['timeoutMs','pollMs'].includes(k)))throw Error('Empty batch condition');validateWaitForState(c);return c;}
function planCheck(p,c){const r=compileBatchPlan(p);for(const s of r.plan.steps){if(methods[s.method]!==s.kind||(!['waitDelay','waitRetryAfter','waitDownloadProgress','waitJobProgress'].includes(s.method)&&typeof c[s.method]!=='function'))throw Error('Unsupported batch method or effect classification: '+s.method);if(s.method==='readBatch')validateBatchEnvelope(s.args??{});if(s.method==='extract')validateExtractOptions(s.args??{});if(s.method==='readProductOffer')validateProductOffer(s.args??{});if(s.precondition)condition(s.precondition);if(s.postcondition)condition(s.postcondition);if(s.args?.id!==undefined)throw Error('Batch owns operation IDs');if(s.args?.focusTarget===true)throw Error('Batch does not implicitly take foreground');}return r;}

// Deliberately serializes batch controllers in this local user's shared state.
// Normal non-batch tools do not participate; this is cooperative coordination.
export async function acquireBatchProfile({directory,owner,queueTimeoutMs=0,signal}={}){
 await mkdir(directory,{recursive:true,mode:0o700});
 const start=performance.now();
 const lock=await ownBatchFile(path.join(directory,'existing-chrome-batch.lock'),
  ()=>({owner,pid:process.pid,at:new Date().toISOString()}),{queueTimeoutMs,signal});
 return {queueMs:performance.now()-start,release:lock.release};
}
async function saveJSON(file,data){const temp=file+'.'+randomUUID()+'.tmp';try{await writeFile(temp,JSON.stringify(data),{flag:'wx',mode:0o600});await atomicReplace(temp,file);}finally{await unlink(temp).catch(()=>{});}}
export async function waitBatchProgress(client,tabId,method,args,ctx){
 fields(args,['handle','timeoutMs','pollMs','progressFields']);if(args.handle?.tabId!==tabId)throw Error('Same-target progress handle required');const timeout=args.timeoutMs??30000,poll=args.pollMs??500;integer(timeout,1,3600000);integer(poll,50,10000);const selected=args.progressFields??['completed','bytes','stage'];if(!Array.isArray(selected)||selected.length>16||selected.some(x=>typeof x!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(x)))throw Error('Invalid progress fields');const start=performance.now();let lastBytes=0,lastStage=null,numeric={},last;
 while(!ctx.signal.aborted&&performance.now()-start<timeout){
  last=method==='waitDownloadProgress'?await client.downloadStatus(args.handle,{maxBatches:2}):await client.readBrowserJob(args.handle);
  if(ctx.signal.aborted||performance.now()-start>=timeout)return {state:ctx.signal.aborted?'cancelled':'timeout',observation:last,observationTiming:'after-cancellation-or-deadline'};
  if(method==='waitDownloadProgress'){if(last.observationLost||last.state==='unknown')return {state:'unknown',observation:last};const bytes=(last.operationObservation?.candidates??last.items??[]).reduce((n,x)=>n+(x.state!=='unknown'&&Number.isSafeInteger(x.receivedBytes)?Math.max(0,x.receivedBytes):0),0);if(bytes>lastBytes){ctx.progress();lastBytes=bytes;}}
  else for(const key of selected){const v=last.progress?.[key];if(typeof v==='number'&&Number.isFinite(v)&&v>(numeric[key]??0)){numeric[key]=v;ctx.progress();}else if(key==='stage'&&typeof v==='string'&&v.length<=128&&v!==lastStage){lastStage=v;ctx.progress();}}
  const op=method==='waitDownloadProgress'?last.operationObservation:null;
  const observedState=op?(op.state==='ambiguous'&&op.candidates?.length>0?op.candidateState:op.state):last.state;
  if(observedState==='completed')return {state:'ready',observationScope:op?(op.state==="ambiguous"?"operation-candidates":"operation-observation"):"watched-set",observation:last,meaning:op?'Post-baseline candidate downloads completed; causality remains unresolved, file bytes unverified.':'Observed completion of the watched job/download set; not operation causality, durable commit or local-file verification.'};
  if(['unknown','unavailable','failed','stopped','canceledOrInterrupted'].includes(observedState))return {state:observedState,observation:last};
  await delay(Math.min(poll,Math.max(1,timeout-(performance.now()-start))),undefined,{signal:ctx.signal});
 }
 return {state:ctx.signal.aborted?'cancelled':'timeout',observation:last??null};
}
export function batchEffectProxy(client,identity,policy,h,{signal,checkClaim=()=>{}}={}){
 let effectStarted=false;
 const guard=()=>{try{checkClaim();if(signal?.aborted)throw fail('BATCH_CANCELLED','Cancelled before browser command dispatch');}catch(e){throw Object.assign(e,effectStarted?{effectUnknown:true}:{dispatch:'not-attempted'});}};
 const effect=async(tabId,o,originalGuard,preflightSource,effectOptions={})=>{
  guard();
  const source=policy==='same-origin'?`new URL(target.url()).origin!==${scriptValue(new URL(identity.url).origin)}`:`target.url()!==${scriptValue(identity.url)}||await target.evaluate(()=>String(performance.timeOrigin))!==${scriptValue(identity.document)}`;
  const focusRefusal=h?randomUUID():null;
  const focus=h?`const focused=await welcome.evaluate(async id=>{const t=await chrome.tabs.get(id),w=await chrome.windows.get(t.windowId),a=await chrome.tabs.query({windowId:t.windowId,active:true});return t.active&&w.focused&&a.length===1&&a[0].id===id&&!t.discarded&&!t.frozen;},${scriptValue(tabId)});if(!focused)return {focusRefusal:${scriptValue(focusRefusal)}};if(target.url()!==${scriptValue(h.identity.url)}||await target.evaluate(()=>String(performance.timeOrigin))!==${scriptValue(h.identity.document)})throw Error('Focus/document changed before effect');`:'';
  const checkActionResult=focusRefusal?result=>{
   if(result?.focusRefusal===focusRefusal)
    throw Object.assign(fail('FOCUS_CHANGED','Focus changed before browser command dispatch'),{dispatch:'not-attempted',effectUnknown:false});
   effectOptions.checkActionResult?.(result);
  }:effectOptions.checkActionResult;
  // Carry the local guard through effect's identity/journal/mapping awaits.
  // Once effect handling starts, remain conservative about earlier commands.
  effectStarted=true;return client.effect(tabId,{...o,code:`async target=>{if(${source})throw Error('Batch source changed before effect');${focus}return (${o.code})(target);}`},originalGuard,preflightSource,{...effectOptions,checkActionResult,admissionGuard:()=>{guard();effectOptions.admissionGuard?.();}});
 };
 // Only action entry points need the intercepted effect. BrowserAccess helpers
 // retain the actual instance as receiver for private attachment/claim state.
 return new Proxy(client,{get(target,key,receiver){
  if(key==='effect')return effect;
  const value=Reflect.get(target,key,target);
  return typeof value==='function'?value.bind(guardedActionMethods.has(key)?receiver:target):value;
 }});
}
function compact(state){
 const steps=state.steps.map(s=>{
  const row={id:s.id,kind:s.kind,status:s.status};
  for(const key of ['error','errorCode','stepDiagnostic','readFailure','readRecovery','actionFailure','resultCompleteness','limitFailure','timedFailure','bodyWithheld','invalidation',
   'actionEvidence','dispatch','applicationVerification','stepPostcondition','focusCleanup','diagnosticsCleanup','operationId','evidenceInvalidated','pauseScope','pauseReason','operationVerification']){
   if(s[key])row[key]=s[key];
  }
  if(s.result?.kind==='form-step-receipt'){
   // The delta comparator accepts plain JSON objects. Keep the counter
   // safe for arbitrary persisted keys, then project known states only.
   const counts=Object.create(null);
   for(const field of Array.isArray(s.result.fields)?s.result.fields:[]){
    const key=field?.state;
    if(['completed','uncertain','not-attempted'].includes(key))counts[key]=(counts[key]??0)+1;
   }
   row.fieldSummary={...counts};
   const last=s.result.finalRead;
   if(['match','mismatch','unavailable','not-reached','not-requested'].includes(last?.state))
    row.finalRead={state:last.state,...(['deadline','observation-failed','source-or-target-unresolved'].includes(last.reason)?{reason:last.reason}:{})};
  }
  const gaps=Array.isArray(s.result?.incompleteness)?s.result.incompleteness:[];
  if(!row.readRecovery&&s.kind==='read'&&s.status==='partial'&&gaps.some(gap=>gap?.reason==='scope-excluded')){
   row.readRecovery={reason:'scope-excluded',next:'Review the selected scope and exclusions before repeating the read. Dependent steps have not used this result.'};
  }else if(s.kind==='read'&&s.status==='partial'){
   const active=gaps.find(gap=>gap?.reason==='required-active-option-unresolved');
   if(active?.detail){
    const activeOption={reason:active.detail,next:active.next??
     'Inspect the active-option coverage and any emitted next steps before continuing. Dependent steps have not used this result.'};
    row.readRecovery=row.readRecovery?{...row.readRecovery,activeOption}:activeOption;
   }
  }
  if(storedBatchResultArtifact(s))row.resultArtifact=s.result;
  if(!row.readRecovery&&s.kind==='read'&&s.status==='partial'&&gaps[0]?.reason==='unexpected-browser-result'){
   row.readRecovery={reason:'unexpected-browser-result',next:'Check the method, source and returned fields. Repeat only the affected read before continuing.'};
  }
  if(!row.readRecovery&&s.kind==='read'&&s.status==='partial'){
   row.readRecovery={reason:'partial-evidence',
    next:'Inspect the retained result or checkpoint for the limiting observation. Verify the original claim and current document before a new targeted read. Resume preserves the checkpoint and does not by itself refresh this result.'};
  }
  if(s.delivery==='unavailable'||(s.delivery===undefined&&(s.result?.truncated||s.result?.unserializable))){
   row.resultOmitted=true;
   row.delivery='unavailable';
  }
  return {...row,...workflowCleanupHistory076(s),...workflowReconciliationReceipt076(s)};
 });
 return {version:state.version,runId:state.runId,status:state.status,digest:state.digest,
  ...(state.artifactAccounting?{artifactAccounting:state.artifactAccounting}:{}),...(state.batchLockCleanup?{batchLockCleanup:state.batchLockCleanup}:{}),steps,
  meaning:'Compact statuses; full local results remain in checkpoint/artifacts where persistence was selected. Command completion is not server transaction proof.'};
}
async function pressure(resources){if(!resources)return null;if(os.freemem()<(resources.minFreeBytes??0))return 'physical-memory-headroom';if(process.memoryUsage().rss>(resources.maxProcessBytes??Infinity))return 'controller-memory-budget';if(resources.minCommitHeadroomBytes){const r=process.platform==='win32'?await windowsSnapshot(process.pid):process.platform==='linux'?await linuxSnapshot(process.pid):null;if(r?.commit?.state!=='observed')return 'commit-headroom-unavailable';if(r.commit.limitBytes-r.commit.committedBytes<resources.minCommitHeadroomBytes)return 'commit-headroom';}return null;}

import {transportDecision} from './command-observation072.mjs';

export const batch047Methods={
 async batchPreflight(tabId,o){o=workflowInput(o);const identity=await this.identity(tabId);if(o.sourcePolicy==='same-origin'&&new URL(identity.url).origin==='null')throw fail('BATCH_OPAQUE_ORIGIN','Same-origin continuity requires a non-opaque origin; use document binding');const source=boundSource(identity,tabId,o),compiled=planCheck({...o.plan,source:o.plan?.source??source},this);if(compiled.plan.source!==source)throw fail('BATCH_SOURCE_CHANGED','Current source does not match plan');for(const id of o.focusSteps||[])if(!compiled.plan.steps.some(s=>s.id===id&&s.method!=='addonOperation'))throw Error('Unknown or unsupported focus step');for(const id of o.acceptPartialSteps||[])if(!compiled.plan.steps.some(s=>s.id===id&&s.kind==='read'))throw Error('Unknown partial read step');return {kind:'batch-preflight047',source,plan:compiled.plan,digest:compiled.digest,steps:compiled.steps.map(s=>({...s,scope:s.method==='addonOperation'||s.method==='addonInventory'?'profile':'tab',foreground:(o.focusSteps||[]).includes(s.id)})),persistence:o.persist===true||compiled.plan.preset==='durable',meaning:'Plan shape and registered methods checked; individual method options, current permissions and runtime effects remain authoritative. No steps executed.'};},
 async runWorkflow(tabId,o,{signal,checkValidatedPlan}={}){
  o=workflowInput(o);const lease=this.leases?.get(tabId),session=this.session,connection=lease?.connectionDocument,generation=lease?.claimGeneration;
  const checkClaim=()=>{if(this.session!==session||(this.leases&&(this.leases.get(tabId)!==lease||lease?.connectionDocument!==connection||lease?.claimGeneration!==generation)))throw fail('BATCH_CLAIM_CHANGED','Original workflow claim changed');};
  const pre=await this.batchPreflight(tabId,o);checkClaim();const persist=o.persist===true||pre.plan.preset==='durable';if(o.resume&&!persist)throw Error('Resume requires persistence');
  const dir=path.join(this.dir,'batches',o.runId),global=userStateDirectory({env:this.env}).path;const adaptationFile=path.join(global,'batch-coordination','adaptation.json');const lock=await acquireBatchProfile({directory:path.join(global,'batch-coordination'),owner:this.session+':'+o.runId,queueTimeoutMs:o.queueTimeoutMs??0,signal});
   let cache,breaker,old=null,lastDispatch=0,lastResourceAt=-Infinity,resourceState=null,lastClock={wall:Date.now(),mono:performance.now()},focusHandle=null;
  try{
   if(signal?.aborted)throw fail('BATCH_CANCELLED','Cancelled before workflow setup');
    let stored={},adaptationWarning=null,writeAdaptation=persist;
    if(persist){
     await mkdir(dir,{recursive:true,mode:0o700});
     if(o.resume)old=await inspectBatch(dir);
     if(!o.resetAdaptive)try{stored=await readBoundedJSON(adaptationFile,{maxBytes:1048576})??{};}
     catch(e){if(e.code!=='ENOENT'){adaptationWarning='stored-state-unreadable';writeAdaptation=false;}}
    }
    cache=createAdaptiveCache({initialState:stored.version===2?stored.cache:undefined});
    breaker=createCircuitBreaker({initialState:stored.version===2?stored.breaker:undefined});
   const info=await this.info(),environment={platform:process.platform,node:process.versions.node,extension:info.extensionVersion,connection:hash(info.connectionDocument),revision:o.environmentRevision??'unspecified'};
   const key=step=>fingerprint({environment,source:pre.source,dependencies:{method:step.method,args:hash(step.args??{})}});
   const client=this;
   let providerHold=false;
   const checkIdentity=async()=>{
    try{return await client.identity(tabId);}
    catch(error){if(transportDecision(error).pause)providerHold=true;throw error;}
   };
   const sameOrigin=o.sourcePolicy==='same-origin',readinessSources=new Map();
   const readinessSteps=new Set(pre.plan.steps.filter(step=>readinessMethods.has(step.method)).map(step=>step.id));
   const readinessByStep=new Map();
   const freshOffers=new Map(pre.plan.steps.filter(step=>step.method==='readProductOffer'&&
    (step.args?.verifyOffer?.resumePolicy==='revalidate'||step.args?.verifyOffer?.validTodayIn!==undefined||
     step.args?.verifyOffer?.requirePriceReference===true)).map(step=>[step.id,step.args]));
   const offerDependencies=new Map(),qualifiedOffers=new Map();
   const snapshot=offer=>offer?.verification?.comparable===true?JSON.stringify(comparableOfferSnapshot(offer)):null;
   const checkPrice=async(id,signal)=>{
    const saved=qualifiedOffers.get(id);
    const current=saved&&await client.readProductOffer(tabId,freshOffers.get(id));
    checkClaim();
    if(signal?.aborted)throw fail('BATCH_CANCELLED','Cancelled while rechecking an offer');
    const measured=snapshot(current);
    if(!saved||saved!==measured){
     const reason=!saved?'stored-unverified':!measured?'current-unverified':'offer-changed';
     const detail=reason==='current-unverified'?
      'The current offer could not be verified. No change was established. Restore the evidence and recheck before use.':
      reason==='stored-unverified'?'Saved offer evidence is unavailable. Use batchInvalidate for a new read.':
      'The current offer differs from the saved evidence. Use batchInvalidate before relying on it.';
     throw Object.assign(fail('BATCH_OFFER_INVALIDATION_REQUIRED',`Offer step ${id}. ${detail}`),{
      offerRecheck:{reason,...offerDiagnostic076(current)}
     });
    }
   };
   for(const step of pre.plan.steps){
    const inherited=(step.dependsOn??[]).flatMap(id=>readinessSteps.has(id)?[id]:readinessByStep.get(id)??[]);
    readinessByStep.set(step.id,[...new Set(inherited)]);
    if(freshOffers.size){
     const required=new Set();
     for(const id of step.dependsOn??[]){
      if(freshOffers.has(id))required.add(id);
      for(const ancestor of offerDependencies.get(id)??[])required.add(ancestor);
     }
     offerDependencies.set(step.id,required);
    }
   }
   const pinnedReadiness=(step,identity)=>{
    if(!sameOrigin||readinessMethods.has(step.method)&&step.args?.allowNavigation===true)return null;
    const sources=readinessByStep.get(step.id)??[];
    for(const id of sources){
     const sample=readinessSources.get(id);
     if(!sample||sample.url!==identity?.url||sample.document!==identity?.document)
      throw fail('BATCH_READINESS_INVALIDATION_REQUIRED',`Readiness step ${id} needs explicit batchInvalidate before use on this document or URL`);
    }
    return sources.length?identity:null;
   };
   let validatedActionReturned=false,capturedGuard;
  const checkWorkflowScope=async()=>{
    if(!capturedGuard&&!checkValidatedPlan)return;
    const afterAction=validatedActionReturned;
    checkClaim();
    if(checkValidatedPlan)await checkValidatedPlan({afterAction});
    else sameGuard(await observeGuard(client,tabId,o.validationGuard,{checkCondition:!afterAction}),capturedGuard,{afterAction});
    checkClaim();
  };
   const adapter={methods:{...methods},resultPolicy:'browser-v1',
   async prepareValidation(state,resuming){
    if(!o.validationGuard){
      if(state.validation)throw fail('WORKFLOW_VALIDATION_MISSING','Original validationGuard required');
      return;
    }
    validatedActionReturned=resuming&&state.steps.some(s=>s.kind==='action'&&['effect-confirmed','state-observed'].includes(s.status));
    checkClaim();
    const actual=await observeGuard(client,tabId,o.validationGuard,{checkCondition:!validatedActionReturned});
    checkClaim();
    if(resuming)requireValidation(state,o.validationGuard,actual,{afterAction:validatedActionReturned});
    else state.validation=validationReceipt(state,o.validationGuard,actual);
    capturedGuard=state.validation.observed;
    await checkWorkflowScope();
   },
   needsStoredResult:record=>freshOffers.has(record.id)||record.method==='waitForState'||readinessMethods.has(record.method),
   async validateResume(state,readResult){
    const pendingDependencies=new Set();
    for(let i=state.steps.length-1;i>=0;i--){
     const record=state.steps[i];
     if(batchRetryable(record)||pendingDependencies.has(record.id)){
      for(const id of record.dependsOn)pendingDependencies.add(id);
     }
    }
    for(const [i,record] of state.steps.entries()){
     if(record.status!=='completed'||record.delivery==='unavailable'||record.dependencyUnavailable)continue;
     const args=pre.plan.steps[i].args??{};
     if(freshOffers.has(record.id)&&pendingDependencies.has(record.id)){
      const saved=await readResult(record);
      qualifiedOffers.set(record.id,snapshot(saved?.partialAcceptance?saved.result:saved));
      await checkPrice(record.id);
     }
     if(record.method==='waitForState'){
      const observation=await readResult(record);
      const after=await client.identity(tabId);checkClaim();
      const expected=pinnedReadiness(pre.plan.steps[i],after);
      if(observation?.state!=='ready'||!waitSourceMatches(observation,after,tabId,o,pre.source,expected))
       throw fail('BATCH_WAIT_INVALIDATION_REQUIRED','Saved wait evidence needs explicit batchInvalidate before resume');
     }
     if(!readinessMethods.has(record.method))continue;
     const result=await readResult(record);
     const evidence=result?.kind==='content-observation084'?result:result?.result;
     if(evidence?.kind!=='content-observation084'||typeof evidence.task?.state!=='string'||
        evidence.original?.retained===true||!readinessGate(evidence,args)){
      throw fail('BATCH_READINESS_INVALIDATION_REQUIRED',`Readiness evidence for completed step ${record.id} needs explicit batchInvalidate before resume`);
     }
     if(sameOrigin)readinessSources.set(record.id,readinessSampleIdentity(evidence));
    }
   },beforeStep:async(step,{signal})=>{
    if(providerHold)return {ready:false,pause:true,reason:'provider-reconciliation-required'};
    checkClaim();if(signal.aborted)return {ready:false,pause:true,reason:'cancelled'};
    const clock={wall:Date.now(),mono:performance.now()};if(Math.abs((clock.wall-lastClock.wall)-(clock.mono-lastClock.mono))>5000||clock.mono-lastClock.mono>300000){lastClock=clock;return {ready:false,pause:true,reason:'clock-or-suspend-discontinuity'};}lastClock=clock;
    if(clock.mono-lastResourceAt>1000){resourceState=await pressure(o.resources);lastResourceAt=performance.now();}if(resourceState)return {ready:false,pause:true,reason:resourceState};
    const actual=await checkIdentity();checkClaim();if(signal.aborted)return {ready:false,pause:true,reason:'cancelled'};if(boundSource(actual,tabId,o)!==pre.source)return {ready:false,pause:true,reason:'source-changed'};
    if(step.kind==='action'&&o.auth){const a=await client.sessionAuth(tabId,{selectors:o.auth.selectors});if(a.state!==o.auth.expected)return {ready:false,pause:true,reason:'authentication-state-changed-or-unknown'};}
    if(cache.getCapability(key(step),step.method).status==='unavailable')return {ready:false,pause:true,reason:'cached-capability-unavailable'};
     if((o.focusSteps||[]).includes(step.id)){const f=await client.focusInfo(tabId);if(!f?.targetActive||!f.windowFocused||f.activeTabId!==tabId||f.discarded||f.frozen)return {ready:false,pause:true,reason:'foreground-unavailable'};}
    checkClaim();return signal.aborted?{ready:false,pause:true,reason:'cancelled'}:{ready:true};
   },check:async(c,{signal,step,phase})=>{
    checkClaim();if(signal.aborted)return {ready:false,pause:true,reason:'cancelled'};
    const actual=await checkIdentity();checkClaim();
    if(signal.aborted)return {ready:false,pause:true,reason:'cancelled'};
    if(boundSource(actual,tabId,o)!==pre.source)return {ready:false,pause:true,reason:'source-changed'};
    let expected;
    if(phase==='precondition')try{expected=pinnedReadiness(step,actual);}
    catch{return {ready:false,pause:true,reason:'readiness-source-changed',sourceCheck:'source-changed'};}
    const observation=await client.waitForState(tabId,{...condition(c),timeoutMs:c.timeoutMs??1000},{expectedSource:expected});
    let same;
    try{
     checkClaim();
     if(signal.aborted)return {ready:false,pause:true,reason:'cancelled',observation,sourceCheck:'unverified'};
     const after=await checkIdentity();
     checkClaim();
     same=waitSourceMatches(observation,after,tabId,o,pre.source,expected);
    }catch(e){
     return {ready:false,reason:e?.code==='CLAIM_CHANGED'?'claim-changed':'source-unverified',observation,sourceCheck:'unverified'};
    }
    const ready=!signal.aborted&&same&&observation.state==='ready';
    return {ready,pause:!ready,reason:signal.aborted?'cancelled':same?observation.state:'source-changed',
     observation,sourceCheck:same?'matched-policy':'source-changed'};
   },
   execute:async(step,ctx)=>{
    const focusRequired=(o.focusSteps||[]).includes(step.id);
    const route=hash([environment.connection,step.method]);const admission=breaker.before(route);if(!admission.allowed){throw Object.assign(fail('BATCH_CIRCUIT_OPEN','Repeated route failure; inspect capability/transport before resuming'),{dispatch:'not-attempted'});}
    const k=key(step);let outcome,actionReceipt,sent=false,methodStart,actionIdentity,readIdentity;
    try{
     const interval=o.minIntervalMs??0;if(interval&&lastDispatch){const remaining=interval-(performance.now()-lastDispatch);if(remaining>0)await delay(remaining,undefined,{signal:ctx.signal});}
     if(providerHold)throw Object.assign(fail('PROVIDER_RECONCILIATION_REQUIRED','Check the original claim before resuming'),{dispatch:'not-attempted'});
     checkClaim();if(ctx.signal.aborted)throw fail('BATCH_CANCELLED','Cancelled before method dispatch');
     const args={...(step.args??{})};if(o.adaptiveTiming&&args.timeoutMs===undefined&&['actOn','routineAction','fillForm','waitForState'].includes(step.method)){const suggestion=cache.suggestTimeout(k,{floorMs:Math.min(1000,step.timeoutMs??1000),ceilingMs:30000,maxMs:Math.min(30000,step.timeoutMs??30000)});if(suggestion.status==='estimated')args.timeoutMs=suggestion.ms;}if(step.kind==='action')args.id=ctx.operationId??('batch_'+hash([ctx.runId,step.id,ctx.attempt]).slice(0,40));
     // Recheck after the precondition and throttle. A successful wait may itself
     // have changed the offer. Keep the final source, focus and auth guards.
     if(step.kind!=='wait')for(const id of offerDependencies.get(step.id)??[]){
      checkClaim();
      if(ctx.signal.aborted)throw fail('BATCH_CANCELLED','Cancelled before offer check');
      await checkPrice(id,ctx.signal);
     }
     if(step.kind==='action'){actionIdentity=await checkIdentity();if(boundSource(actionIdentity,tabId,o)!==pre.source)throw fail('BATCH_SOURCE_CHANGED','Source changed before action');if(o.auth&&(await client.sessionAuth(tabId,{selectors:o.auth.selectors})).state!==o.auth.expected)throw fail('BATCH_AUTH_CHANGED','Authentication changed before action');}
     if(step.kind==='read'){readIdentity=await checkIdentity();if(boundSource(readIdentity,tabId,o)!==pre.source)throw fail('BATCH_SOURCE_CHANGED','Source changed before read');}
     if(focusRequired)focusHandle=await client.acquireFocusLease(tabId,{ttlMs:Math.min(3600000,Math.max(1000,step.timeoutMs??60000))});
     if(focusHandle)await client.checkFocusLease(focusHandle);
     await checkWorkflowScope();
     const usesReadiness=sameOrigin&&(readinessByStep.get(step.id)?.length??0)>0&&!(readinessMethods.has(step.method)&&args.allowNavigation===true);
     const expected=usesReadiness?pinnedReadiness(step,await checkIdentity()):null;
     if(expected){
      if(step.kind==='action')actionIdentity=expected;
      if(step.kind==='read')readIdentity=expected;
     }
     checkClaim();if(ctx.signal.aborted)throw fail('BATCH_CANCELLED','Cancelled during action admission');
     const actionSourcePolicy=checkValidatedPlan||capturedGuard||expected?'document':o.sourcePolicy??'document';
     const executor=step.kind==='action'&&step.method!=='addonOperation'?batchEffectProxy(client,actionIdentity,actionSourcePolicy,focusHandle,{signal:ctx.signal,checkClaim}):client;lastDispatch=performance.now();methodStart=lastDispatch;sent=true;
     if(step.method==='waitDelay'){fields(args,['delayMs']);integer(args.delayMs,0,3600000);await delay(args.delayMs,undefined,{signal:ctx.signal});outcome={state:'ready',waitedMs:performance.now()-methodStart,requestedDelayMs:args.delayMs,meaning:'Explicit host delay; no page-readiness conclusion'};}
     else if(step.method==='waitRetryAfter'){fields(args,['value','maxDelayMs']);const retry=parseRetryAfter(args.value,{maxDelayMs:args.maxDelayMs??60000});if(retry.state==='above-budget'||retry.capped)throw fail('BATCH_BACKOFF_EXCEEDS_BUDGET','Retry-After exceeds permitted wait; do not retry early');if(retry.state!=='valid')throw fail('BATCH_INVALID_RETRY_AFTER','Invalid Retry-After');await waitRetryInterval(retry.delayMs,{signal:ctx.signal});outcome={state:'ready',backoff:retry};}
     else if(['waitDownloadProgress','waitJobProgress'].includes(step.method))outcome=await waitBatchProgress(client,tabId,step.method,args,ctx);
     else if(step.method==='readBatch')outcome=await client.readBatch(tabId,args.items,args.options??{});
     else if(step.method==='waitForState')outcome=await executor.waitForState(tabId,args,{expectedSource:expected});
     else if(temporalMethods.has(step.method)){
      const requiredOrigin=o.sourcePolicy==='same-origin'?new URL(readIdentity.url).origin:undefined;
      outcome=await executor[step.method](tabId,args,{signal:ctx.signal,requiredOrigin});
     }
     else outcome=await executor[step.method](tabId,args);
     if(step.method==='actOn'&&outcome?.result?.dispatch==='completed'&&outcome.result.postcondition==='observed')
      actionReceipt={dispatch:'completed',applicationVerification:'observed'};
     if(step.method==='routineAction'&&outcome?.result?.dispatch==='command-completed'&&outcome.result.applicationPostcondition==='not-checked')
      actionReceipt={dispatch:'completed',applicationVerification:'not-checked'};
     if(step.method==='fillForm'&&(outcome.stopCode||(outcome.status!==undefined&&outcome.status!=='completed')||outcome.results?.some(r=>r.state!=='completed'))){
      const noneAttempted=outcome.results?.length>0&&outcome.results.every(r=>r.state==='not-attempted');
      const field=outcome.results?.find(r=>r.state!=='completed'&&r.errorCode);
      throw Object.assign(fail('BATCH_FORM_UNRESOLVED','Form has unfinished or uncertain fields'),{
       effectUnknown:!noneAttempted,formState:outcome.status??(noneAttempted?'not-attempted':'uncertain'),formReason:outcome.stopCode??field?.errorCode,operationId:field?.operationId,
       failureReceipt:formStepReceipt(outcome),
       ...(noneAttempted?{dispatch:'not-attempted'}:{})
      });
     }
     if(step.method==='fillForm'&&outcome.kind==='form-batch'&&outcome.status==='completed'&&
        outcome.results.length>0&&outcome.results.every(field=>field.commandState==='completed'))
      actionReceipt={dispatch:'completed',applicationVerification:'not-checked'};
     if(step.method==='addonOperation'&&!['confirmed','removed'].includes(outcome.state))throw Object.assign(fail('BATCH_ADDON_UNRESOLVED','Add-on outcome unconfirmed'),{effectUnknown:true});
     if(step.kind==='action'&&boundSource(await checkIdentity(),tabId,o)!==pre.source)throw fail('BATCH_SOURCE_CHANGED_AFTER_ACTION','Source changed after action');
     if(focusHandle)await client.checkFocusLease(focusHandle);
      if(step.method==='waitForState'&&outcome.state==='ready'){
       const after=await checkIdentity();checkClaim();
       if(!waitSourceMatches(outcome,after,tabId,o,pre.source,expected))
        throw Object.assign(fail('BATCH_WAIT_SOURCE_CHANGED','Wait evidence is outside the workflow source'),{waitState:'source-changed',effectUnknown:false});
      }
      if(step.kind==='wait'&&outcome.state!=='ready')throw Object.assign(fail('BATCH_WAIT_NOT_READY','Requested application state not ready'),{waitState:outcome.state,...(outcome.observationTiming?{failureReceipt:outcome}:{}),...(step.method==='waitForState'&&waitReasons.has(outcome.reason)?{waitReason:outcome.reason}:{})});
     if(expected&&step.kind==='wait')pinnedReadiness(step,await checkIdentity());
     checkClaim();if(ctx.signal.aborted)throw fail('BATCH_CANCELLED','Cancelled after method dispatch; reconcile effects');
     if((checkValidatedPlan||capturedGuard)&&step.kind==='action')validatedActionReturned=true;
      const qualifiedRead=()=>{cache.recordLatency(k,performance.now()-methodStart);cache.putCapability(k,step.method,'available');breaker.success(route,admission.probe);ctx.progress();};
      // Non-read command return is not a measured success of its application postcondition.
      if(step.kind!=='read'){cache.recordLatency(k,performance.now()-methodStart);breaker.success(route,admission.probe);ctx.progress();}
     if(step.method==='actOn'&&outcome.result?.postcondition==='observed')return {...outcome,...actionReceipt,actionEvidence:{stateObserved:true,transitionObserved:outcome.result.observedTransition===true},confirmation:'Application predicate observed at check time. Attribution and durable commit are unverified.'};
     if(step.method==='addonOperation'&&['confirmed','removed'].includes(outcome.result?.state??outcome.state))return {...outcome,effectConfirmed:true};
     // Registered result envelopes carry completeness; row/model fields are data.
     // Explicit data-gap acceptance never waives auth/source/claim/cancel guards.
     if(step.kind==='read'){
      let after=null;try{after=await checkIdentity();}catch{}checkClaim();if(ctx.signal.aborted)throw fail('BATCH_CANCELLED','Cancelled after read');
      const temporal=temporalMethods.has(step.method),readiness=readinessMethods.has(step.method);
      let gaps,diagnostic;try{
       inspectData066(outcome,{phase:'output'});
       const temporalEpochs=sameOrigin&&temporal&&outcome?.sourcePolicy==='same-tab';
       const readinessTransition=sameOrigin&&readiness&&args.allowNavigation!==false&&outcome?.source?.identityState==='current-coherent-sample';
       gaps=[...resultIncompleteness086(outcome),...readSourceGaps(outcome,readIdentity,after,{sameOrigin,temporalEpochs,readinessTransition})];
       if(!browserReadResultShape(step.method,outcome,args))gaps.push({path:'result',reason:'unexpected-browser-result',blocking:true});
      const items=outcome?.itemStatuses;
       if(Array.isArray(items)&&items.length&&!items.some(item=>{
        if(item?.status==='completed')return true;
        if(item?.status!=='partial')return false;
        const data=outcome.results?.[item.resultIndex]?.result;
        return !!(data?.text?.length||data?.rows?.length||data?.candidates?.length||typeof data?.active==='boolean');
       }))gaps.push({path:'result.itemStatuses',reason:'no-usable-item',blocking:true});
        if(temporal&&outcome?.reason==='TEMPORAL_ORIGIN_CHANGED')gaps.push({path:'result',reason:'temporal-origin-changed',blocking:true});
       if(readiness){
        diagnostic=readinessDiagnostic(outcome,false);
        if(!readinessGate(outcome,args))gaps.push({path:'result',reason:'readiness-not-usable',blocking:true});
       }
       if(step.method==='readProductOffer'){
        const comparable=outcome.verification?.comparable===true;
        diagnostic={phase:'offer',state:comparable?'qualified':'needs-evidence',
         ...offerDiagnostic076(outcome)};
        if(!comparable)gaps.push({path:'result.verification',reason:'product-offer-evidence-unverified',blocking:true});
       }
      }catch{gaps=[{path:'result',reason:'result-unsafe-or-over-budget',blocking:true}];}
      const accepted=(o.acceptPartialSteps||[]).includes(step.id)&&!gaps.some(g=>g.blocking)&&(!temporal||outcome?.reason==='underlying-result-incomplete');
      const sourceUnverified=gaps.some(g=>g.blocking&&/source|origin|claim|unsafe/.test(g.reason));
      if(sourceUnverified){
       breaker.abandon(route,admission.probe);
       const checkpointDetail=temporal&&Array.isArray(outcome?.steps)?outcome.steps.find(step=>step.reason==='TEMPORAL_ORIGIN_CHANGED')?.sourceCheck:null;
       const timedFailure=temporal&&!gaps.some(g=>g.reason==='result-unsafe-or-over-budget')?findTimedFailure076(outcome):undefined;
       const state=outcome?.kind==='site-adapter061'&&outcome?.state==='drift'?'drift':undefined;
       if(diagnostic?.phase==='offer')diagnostic={phase:'offer',state:'needs-evidence',reason:'source-not-verified'};
       if(diagnostic?.phase==='readiness'&&!gaps.some(g=>g.blocking&&g.reason===diagnostic.reason))
        diagnostic={phase:'readiness',state:'observation-unavailable',reason:'source-not-verified',partialAccepted:false};
       return {batchIncomplete:true,incompleteness:gaps,bodyWithheld:'source-not-verified',...(diagnostic?{stepDiagnostic:diagnostic}:{}),
        ...(checkpointDetail?{sourceCheck:checkpointDetail}:{}),...(timedFailure?{timedFailure}:{}),...(state?{result:{kind:'site-adapter061',state}}:{})};
      }
      if(readiness&&sameOrigin&&(!gaps.length||accepted))readinessSources.set(step.id,readinessSampleIdentity(outcome));
      if(freshOffers.has(step.id)&&(!gaps.length||accepted))qualifiedOffers.set(step.id,snapshot(outcome));
      if(!gaps.length)qualifiedRead();else breaker.abandon(route,admission.probe);
      if(gaps.length){
       const readRecovery=controlBudgetReceipt(step,outcome,tabId,readIdentity.document);
       const unresolvedRequirements=['description','widget','active-option'].filter(name=>gaps.some(g=>g.reason===`required-${name}-unresolved`));
       return {batchIncomplete:!accepted,result:outcome,incompleteness:gaps,
        ...(readRecovery?{readRecovery}:{}),...(diagnostic?{stepDiagnostic:{...diagnostic,partialAccepted:accepted}}:{}),
        ...(accepted?{partialAcceptance:'explicit acceptPartialSteps',
         resultCompleteness:{state:'partial-accepted',policy:'explicit acceptPartialSteps',unresolvedRequirements}}:{})};
      }
      if(diagnostic)return {...outcome,stepDiagnostic:diagnostic};
     }
     return actionReceipt?{...outcome,...actionReceipt}:outcome;
     }catch(e){
      const cancelled=ctx.signal.aborted||e.code==='BATCH_CANCELLED'||e.name==='AbortError';
      const decision=transportDecision(e);
      if(!cancelled&&decision.pause)providerHold=true;
      if(!cancelled&&sent&&decision.countFailure)breaker.failure(route,'transport',admission.probe);
      else if(!cancelled&&sent&&['PROVIDER_CAPABILITY_UNAVAILABLE','CDP_UNAVAILABLE'].includes(e.code)){
       cache.putCapability(k,step.method,'unavailable');breaker.abandon(route,admission.probe);
      }else breaker.abandon(route,admission.probe);
      const message=['BATCH_READINESS_INVALIDATION_REQUIRED','BATCH_OFFER_INVALIDATION_REQUIRED'].includes(e.code)?e.message:'Batch method failed; inspect step journal and diagnostics';
      const notAttempted=!actionReceipt&&(!sent||['not-attempted','not-dispatched'].includes(e.dispatch));
      const pauseActions=focusRequired&&!cancelled&&notAttempted&&e.effectUnknown!==true&&
       (['FOCUS_CHANGED','FOCUS_LEASE_STALE'].includes(e.code)||e.code==='BATCH_FORM_UNRESOLVED'&&e.formReason==='FOCUS_CHANGED');
      const completed=!!actionReceipt||['completed','command-completed'].includes(e.dispatch);
      const dispatch=notAttempted?'not-attempted':completed?'completed':undefined;
      const {readFailure,limitFailure}=!cancelled&&step.kind==='read'&&['READ_OPERATION_FAILED','DATA_LIMIT_EXCEEDED'].includes(e.code)
       ?errorFeedback076(e,redactError):{};
      const actionFailure=step.method==='actOn'&&e.code==='ACTION_COMMAND_TIMEOUT'&&e.effectUnknown===true
       ?workflowActionFailure076(e.diagnostic,tabId):undefined;
      const diagnosticsCleanup=projectDiagnosticsCleanup(e.diagnosticsCleanup);
      throw Object.assign(Error(message),{
       code:cancelled?'BATCH_CANCELLED':e.code??'BATCH_METHOD_FAILED',operationId:e.operationId,
       effectUnknown:e.effectUnknown===true||(!notAttempted&&step.kind==='action'&&!(actionReceipt||completed&&e.effectUnknown===false)),
       ...(dispatch?{dispatch}:{}),applicationVerification:actionReceipt?.applicationVerification??e.applicationVerification,
       ...(e.operationVerification?{operationVerification:e.operationVerification}:{}),
       ...(!cancelled&&e.code==='BATCH_OFFER_INVALIDATION_REQUIRED'?{offerRecheck:e.offerRecheck}:{}),
       ...(pauseActions?{pauseActions:true}:{}),
       ...(readFailure?{readFailure}:{}),
       ...(actionFailure?{actionFailure}:{}),
       ...(limitFailure?{limitFailure}:{}),
       ...(diagnosticsCleanup?{diagnosticsCleanup}:{}),
       ...(e.waitState?{waitState:e.waitState}:{}),...(waitReasons.has(e.waitReason)?{waitReason:e.waitReason}:{}),
       ...(e.formState?{formState:e.formState,formReason:e.formReason}:{}),
       ...(actionReceipt?{failureReceipt:{...(step.method==='fillForm'?formStepReceipt(outcome):{kind:'action-step-receipt'}),...actionReceipt,stepPostcondition:step.postcondition?'not-checked':null}}:
        e.failureReceipt?{failureReceipt:e.failureReceipt}:e.postconditionCheck?{failureReceipt:{kind:'action-step-receipt',dispatch:e.dispatch??'unknown',postconditionCheck:e.postconditionCheck,applicationVerification:e.applicationVerification??null}}:{})
      });
     }
   },
   releaseStepFocus:async()=>{
    if(!focusHandle)return;
    const handle=focusHandle;
    focusHandle=null;
    let receipt;
    try{receipt=await client.releaseFocusLease(handle);}
    catch(error){return unverifiedFocusRelease(handle.watches,error);}
    const results=receipt?.results;
    if(!Array.isArray(results)||results.length!==2||!results.every(item=>item==='fulfilled'||item==='rejected'))
     return unverifiedFocusRelease(handle.watches);
    const complete=receipt.closed===true&&results.every(item=>item==='fulfilled');
    const evidence=projectFocusWatchCleanup(receipt.watches);
    return {state:complete?'released':'incomplete',results:[...results],...(evidence?{watches:evidence.watches}:{})};
   }};
   const execution=persist?{...adapter,execute:async(step,ctx)=>{
    const value=await adapter.execute(step,ctx);
    await checkWorkflowScope();
    return readinessMethods.has(step.method)?checkpointReadiness089(client,value):value;
   }}:adapter;
   const state=await runBatch(pre.plan,{adapter:execution,directory:persist?dir:undefined,resume:o.resume??false,signal});
    if(writeAdaptation)try{await saveJSON(adaptationFile,{version:2,cache:cache.snapshot(),breaker:breaker.snapshot()});}
    catch{adaptationWarning='state-not-saved';}
    const result={...compact(state),runId:o.runId,executionId:state.runId,source:pre.source,queueMs:lock.queueMs,...(persist?{checkpoint:path.join(dir,'batch-checkpoint.json')}:{}),...(adaptationWarning?{adaptation:{state:adaptationWarning}}:{}),delta:summarizeDelta(compact(old??{steps:[]}).steps,compact(state).steps),latency:pre.plan.steps.map(s=>({id:s.id,estimate:cache.estimateLatency(key(s)),scope:s.kind==='read'?'qualified-read':'command-return'})),limits:['Coordinator covers batch users of the same local user state; other browser clients and humans can still act.','Node-host resources are not automatically guest resources.','Timeout/cancellation is cooperative; no rollback or exactly-once server guarantee.']};if(o.full||!persist)result.full=state;return result;
  }finally{if(focusHandle)await this.releaseFocusLease(focusHandle).catch(()=>{});await lock.release();}
 }
};

const schemaObject=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
const stepSchema=schemaObject({id:{type:'string',pattern:'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'},kind:{enum:['read','action','wait']},method:{enum:Object.keys(methods)},args:{type:'object'},dependsOn:{type:'array',items:{type:'string'},uniqueItems:true},requiresEvidence:{type:'object',additionalProperties:{enum:['state','transition']},description:'Optional evidence strength by explicitly listed prerequisite step ID.'},precondition:{type:'object',description:'waitForState condition'},postcondition:{type:'object',description:'waitForState condition'},timeoutMs:{type:'integer',minimum:1,maximum:86400000},idleTimeoutMs:{type:'integer',minimum:1,maximum:86400000}},['id','kind','method']);
const planSchema=schemaObject({preset:{enum:['read','guarded','durable']},source:{type:'string',description:'Bound source from batchPreflight; omitted only for a new current-source plan'},steps:{type:'array',minItems:1,maxItems:200,items:stepSchema},timeoutMs:{type:'integer',minimum:1,maximum:86400000},idleTimeoutMs:{type:'integer',minimum:1,maximum:86400000},maxArtifactBytes:{type:'integer',minimum:1,maximum:134217728}},['preset','steps']);
const workflowSchema=schemaObject({runId:{type:'string',pattern:'^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$'},plan:planSchema,validationGuard:{type:'object',description:'Original guard for saveValidatedPlan. Captured during this run and checked again at reuse. Requires auth and a durable checkpoint.',required:['auth','authRecordRecipe','recordRecipe','recordKey','recordValue','condition'],properties:{auth:{type:'object'},authRecordRecipe:{type:'object'},recordRecipe:{type:'object'},recordKey:{type:'string',minLength:1},recordValue:{type:['string','integer']},condition:{type:'object'}}},persist:{type:'boolean'},resume:{type:'boolean'},full:{type:'boolean'},queueTimeoutMs:{type:'integer',minimum:0,maximum:300000},minIntervalMs:{type:'integer',minimum:0,maximum:60000},sourcePolicy:{enum:['document','same-origin']},focusSteps:{type:'array',items:{type:'string'},maxItems:200},acceptPartialSteps:{type:'array',items:{type:'string'},maxItems:200},auth:schemaObject({selectors:{type:'object'},expected:{enum:['logged-in-indicator','login-possible-indicator','expired-indicator']}},['selectors','expected']),resources:schemaObject({minFreeBytes:{type:'integer',minimum:0},minCommitHeadroomBytes:{type:'integer',minimum:0},maxProcessBytes:{type:'integer',minimum:0}}),environmentRevision:{type:'string',maxLength:128},adaptiveTiming:{type:'boolean'},resetAdaptive:{type:'boolean'}},['runId','plan']);
export const batch047Schemas={batchPreflight:workflowSchema,runWorkflow:workflowSchema};
const directory={type:'string',minLength:1,maxLength:4096};
export const batchOfflineSchemas={batchMethods:schemaObject({}),batchLockStatus:schemaObject({directory,kind:{enum:['run','profile']}},['directory','kind']),batchLockRecover:schemaObject({directory,kind:{enum:['run','profile']},expectedHash:{type:'string',pattern:'^[a-f0-9]{64}$'}},['directory','kind','expectedHash']),batchCompile:{...planSchema,required:[...planSchema.required,'source']},batchStatus:schemaObject({directory,full:{type:'boolean'}},['directory']),batchControl:schemaObject({directory,action:{enum:['pause','cancel','resume']}},['directory','action']),batchReconcile:schemaObject({directory,stepId:{type:'string'},outcome:{enum:['confirmed','not-applied','state-observed']},evidence:{type:'string',minLength:1,maxLength:4096}},['directory','stepId','outcome','evidence']),batchInvalidate:schemaObject({directory,stepIds:{type:'array',items:{type:'string'}},reason:{type:'string',minLength:1}},['directory','stepIds','reason']),batchEstimate:schemaObject({individualCalls:{type:'integer',minimum:0},plannedCalls:{type:'integer',minimum:0},roundtripLatencyMs:{type:'number',minimum:0},measuredTokens:{type:'number',minimum:0}},['individualCalls','plannedCalls'])};
export const batchOfflineDispatch={batchLockStatus:async o=>{fields(o,['directory','kind']);return inspectBatchLock(o);},batchLockRecover:async o=>{fields(o,['directory','kind','expectedHash']);return recoverBatchLock(o);},batchMethods:o=>{fields(o,[]);return {kind:'batch-method-catalogue',methods:Object.entries(methods).map(([method,kind])=>({method,kind})),guide:'docs/BATCH047_WORKFLOWS.md',limits:'Method availability is checked against the current adapter; no runtime success or permission implied.'};},batchCompile:compileBatchPlan,batchStatus:async o=>{fields(o,['directory','full']);const s=await inspectBatch(o.directory);return o.full?s:compact(s);},batchControl:async o=>{fields(o,['directory','action']);return requestBatchControl(o.directory,{action:o.action});},batchReconcile:async o=>{fields(o,['directory','stepId','outcome','evidence']);return compact(await reconcileBatch(o.directory,o));},batchInvalidate:async o=>{fields(o,['directory','stepIds','reason']);return compact(await invalidateBatch(o.directory,o));},batchEstimate:estimatePlan};
