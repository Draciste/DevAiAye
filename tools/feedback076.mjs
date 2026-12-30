import {projectPostconditionReason,projectPredicateEvidence} from './error-redaction.mjs';
import {AsyncLocalStorage} from 'node:async_hooks';
import {dataProperty066,stringifyData066} from './data-boundary066.mjs';
import {projectDiagnosticsCleanup,projectFocusWatchCleanup,projectPerformanceCleanup} from './browser-diagnostics.mjs';
import {navigationOutcomes072} from './navigation-receipt072.mjs';

const context=new AsyncLocalStorage();
const MAX_ITEMS=16,MAX_CHARS=16384,MAX_TEXT=2048;
const readStages=['target-preparation','pre-read-identity','read-command','post-read-identity'];
const readRecovery=Object.freeze({
 'browser.pageReadiness':'Reconfirm the same local tab binding and attachment before a fresh read. Reconcile any earlier uncertain action independently.',
 'browser.reconcileTab':'Check the original claim once within a shared budget. Stop dependent reads on a stale binding. Review previous effects before any new action.',
 'browser.navigationStatus072':'Inspect the saved navigation and current availability for the original tab. If the tab is owned, use closeOwned when finished. Do not retry the original navigation based on this read failure.',
 'browser.waitForState':'Reconfirm the same tab claim. Check the intended URL and a specific page marker using expectedURL and selector before another read. Decide whether a changed document is relevant. Do not replay an earlier action based on this read failure.',
 'browser.readPage':'Correct the CSS selector and repeat the read on the same tab. For a literal ID with punctuation use an attribute selector such as [id="section-7.4"].'
});
const recoveryFor=method=>({method,condition:readRecovery[method]});
const readFailureMeaning=category=>category==='execution-context-lost'
 ?'The provider reported context loss. Navigation and the document currently shown require separate verification.'
 :category==='source-changed'?'The original source and a later sample differ; the read result was withheld.'
 :category==='source-unverified'?'The claim or document observations were insufficient; the read result was withheld.'
 :'Underlying error code is reported when available, not proof of root cause; the source message is not included.';

function originalNavigationReference(value,tabId,responseEvidence=false){
 const get=dataProperty066,attemptId=get(value,'attemptId'),commandOutcome=get(value,'commandOutcome');
 if(!Number.isSafeInteger(tabId)||tabId<0||get(value,'tabId')!==tabId||
    typeof attemptId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(attemptId)||
    !navigationOutcomes072.includes(commandOutcome)||commandOutcome==='completed'&&!responseEvidence)return;
 const observation=get(value,'commandObservation')??value;
 const code=get(observation,'navigationErrorCode'),reason=get(observation,'transportReason');
 return {attemptId,tabId,commandOutcome,
  ...(typeof code==='string'&&/^ERR_[A-Z0-9_]{1,100}$/.test(code)?{navigationErrorCode:code}:{}),
  ...(typeof reason==='string'&&/^[a-z_]{1,128}$/.test(reason)?{transportReason:reason}:{})};
}

function originalResponseHint(value){
 const status=dataProperty066(value,'status');
 return {...(Number.isInteger(status)&&status>=100&&status<=599?{status}:{}),
  ...(dataProperty066(value,'representation')==='pdf'?{representation:'pdf'}:{}),
  currentContent:'unverified',next:'Verify the original tab and document. Check downloads or a PDF viewer separately. HTTP status alone cannot confirm the current content.'};
}
import {formRoute,projectActionTabs} from './action-tabs.mjs';
import {commandSummary,projectCommandObservation072} from './command-observation072.mjs';

export function readFailureReceipt076(value){
 const get=dataProperty066;
 if(get(value,'phase')!=='read-operation')return;
 const stage=get(value,'stage'),claim=get(value,'claim'),category=get(value,'category'),document=get(value,'document'),tabId=get(value,'tabId');
 const method=get(get(value,'next'),'method'),causeCode=get(get(value,'cause'),'code'),layer=get(value,'layer');
 const observation=projectCommandObservation072(get(value,'provider'));
 const navigationAttempt=originalNavigationReference(get(value,'navigationAttempt'),tabId,!!get(value,'initialResponse'));
 return {phase:'read-operation',meaning:readFailureMeaning(category),...(observation?{provider:observation,command:commandSummary(observation)}:{}),...(readStages.includes(stage)?{stage}:{}),
  ...(['present-locally','unverified'].includes(claim)?{claim}:{}),
  ...(['execution-context-lost','source-changed','source-unverified','invalid-selector','claim-unavailable'].includes(category)?{category}:{}),
  ...(['changed','unverified'].includes(document)?{document}:{}),
  ...(['target-preparation','target-binding','transport-result','browser-protocol','browser-context','selector','undetermined'].includes(layer)?{layer}:{}),
  ...(typeof causeCode==='string'&&/^[A-Z][A-Z0-9_]{0,127}$/.test(causeCode)?{cause:{code:causeCode}}:{}),
  ...(Number.isSafeInteger(tabId)&&tabId>=0?{tabId}:{}),
  ...(navigationAttempt?{navigationAttempt,...(get(value,'initialResponse')?{initialResponse:originalResponseHint(get(value,'initialResponse'))}:{})}:{}),
  ...(typeof method==='string'&&Object.hasOwn(readRecovery,method)?{next:recoveryFor(method)}:{})};
}

export function workflowActionFailure076(value,tabId=dataProperty066(value,'tabId')){
 const get=dataProperty066,reason=get(value,'reason');
 if(get(value,'kind')!=='action-command'||get(value,'phase')!=='browser-command'||
    !['pointer-interception-reported','provider-timeout'].includes(reason)||!Number.isSafeInteger(tabId)||tabId<0)return;
 return {kind:'action-command',phase:'browser-command',reason,tabId,
  ...(get(value,'preflightCenterHit')===false?{preflightCenterHit:false}:{}),
  next:{method:'browser.waitForState',tabId,operation:'read-only',
   condition:'Revalidate the original tab and the intended change. Inspect a fresh locator and any overlay before considering more input.'}};
}

export function workflowReadRecovery076(value){
 const get=dataProperty066,next=get(value,'next'),method=get(next,'method'),tabId=get(value,'tabId'),document=get(value,'document');
 const validDocument=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.isWellFormed();
 const reason=get(value,'reason'),status=get(value,'httpStatus');
 if(!['control-item-limit','scope-budget-reached','scope-without-text'].includes(reason)||!['browser.readPage','browser.readFrame050'].includes(method)||
    reason==='control-item-limit'&&(get(next,'reuseScope')!==true||get(get(next,'optionsPatch'),'collectControls')!==false)||
    !Number.isSafeInteger(tabId)||tabId<0||!validDocument(document))return;
 let frameTarget;
 if(method==='browser.readFrame050'){
  const frame=get(value,'frameTarget'),ref=get(frame,'frameRef'),path=get(frame,'path'),length=get(path,'length'),frameDocument=get(frame,'document');
  if(get(frame,'tabId')!==tabId||get(frame,'topDocument')!==document||!validDocument(frameDocument)||
     !Number.isSafeInteger(ref)||ref<1||!Array.isArray(path)||!Number.isSafeInteger(length)||length<1||length>16)return;
  const framePath=Array.from({length},(_,i)=>get(path,i));
  if(framePath.some(n=>!Number.isSafeInteger(n)||n<0||n>1000))return;
  frameTarget={tabId,frameRef:ref,path:framePath,document:frameDocument,topDocument:document};
 }
 const source={tabId,document,...(frameTarget?{frameTarget}:{}),...(Number.isInteger(status)&&status>=100&&status<=599?{httpStatus:status}:{})};
 if(reason!=='control-item-limit')return {reason,...source,next:{method,
  reason:reason==='scope-budget-reached'?'Read a narrower panel or explicitly increase its acquisition budget on this document.':'The selected region yielded no text. Check the original document, then inspect an enclosing region or the owning frame.'}};
 return {reason,...source,
  next:{method,reuseScope:true,optionsPatch:{collectControls:false},
   reason:'Verify the same tab and document before applying this patch to the original read scope.'}};
}

export function workflowResultCompleteness076(value){
 const get=dataProperty066,unresolved=get(value,'unresolvedRequirements'),count=get(unresolved,'length');
 if(get(value,'state')!=='partial-accepted'||!Array.isArray(unresolved)||!Number.isSafeInteger(count)||count>3)return;
 const requirements=Array.from({length:count},(_,i)=>get(unresolved,i));
 if(requirements.some(name=>!['description','widget','active-option'].includes(name)))return;
 return {state:'partial-accepted',policy:'explicit acceptPartialSteps',unresolvedRequirements:[...new Set(requirements)]};
}

const limitUnits=Object.freeze({'bytes-budget':'utf8-bytes','nodes-budget':'nodes','depth-budget':'levels'});
export function readLimitReceipt076(value){
 const get=dataProperty066,phase=get(value,'phase'),reason=get(value,'reason');
 if(get(value,'kind')!=='data-boundary066'||get(value,'state')!=='rejected'||
    !['input','output','artifact','parse','transport'].includes(phase)||typeof reason!=='string'||!Object.hasOwn(limitUnits,reason))return;
 const field=get(value,'field'),limit=get(value,'limit'),observed=get(value,'observed');
 return {kind:'data-boundary066',state:'rejected',phase,reason,unit:limitUnits[reason],
  ...(typeof field==='string'&&/^[A-Za-z0-9_.-]{1,80}$/.test(field)?{field}:{}),
  ...(Number.isSafeInteger(limit)&&limit>=0?{limit}:{}),
  ...(Number.isSafeInteger(observed)&&observed>=0?{observed,measurement:reason==='bytes-budget'&&field==='maxResultBytes'&&phase==='output'?'result-size':'at-limit-check'}:{})};
}

export function timedFailureReceipt076(value){
 const get=dataProperty066,index=get(value,'index'),rawCode=get(value,'errorCode')??get(value,'reason');
 if(!Number.isSafeInteger(index)||index<0||index>=200)return;
 const readFailure=readFailureReceipt076(get(value,'readFailure'));
 const limitFailure=readLimitReceipt076(get(value,'limitFailure'));
 if(!readFailure&&!limitFailure)return;
 return {index,...(typeof rawCode==='string'&&/^[A-Z][A-Z0-9_]{0,95}$/.test(rawCode)?{errorCode:rawCode}:{}),
  ...(readFailure?{readFailure}:{}),...(limitFailure?{limitFailure}:{})};
}

export function findTimedFailure076(value){
 const get=dataProperty066;
 if(get(value,'kind')!=='temporal084')return;
 const steps=get(value,'steps'),count=get(steps,'length');
 if(!Array.isArray(steps)||!Number.isSafeInteger(count))return;
 for(let index=0;index<Math.min(200,count);index++){
  const failure=timedFailureReceipt076(get(steps,index));
  if(failure)return failure;
 }
}

export function projectReadinessAccessCandidate(value){
 return ['sign-in','verification','client-warning-candidate','market-selection-candidate'].includes(value)?{accessCandidate:value}:{};
}
export function projectReadinessStatusText(value){
 const language=dataProperty066(value,'language');
 if(dataProperty066(value,'strength')!=='uncorroborated'||typeof language!=='string'||!/^[a-z]{2,3}$/u.test(language))return {};
 return {verificationStatusText:{strength:'uncorroborated',language,followUp:'sample the same tab again if the requested content is missing'}};
}
// A recheck can lose a readable field while the amount stays unchanged.
// Only retain bounded category names across the journal and feedback boundary.
const offerLimits=new Set(['time','nodes','icons','former-values','attributes','code-units','text','generated-content','adjacent-length',
 'aria-read-budget','aria-text-limit','aria-source-limit','field-source-limit','field-text-limit']);
export function projectOfferBlockers(value,limits){
 const result={};
 if(Array.isArray(value)){
  result.blockers=[];
  for(let i=0;i<Math.min(dataProperty066(value,'length'),16);i++){
   const code=dataProperty066(value,i);
   if(typeof code==='string'&&/^[a-z][a-z0-9-]{0,95}$/u.test(code))result.blockers.push(code);
  }
 }
 if(Array.isArray(limits)){
  const names=new Set();
  for(let i=0;i<Math.min(dataProperty066(limits,'length'),64);i++){
   const name=dataProperty066(limits,i);
   if(offerLimits.has(name))names.add(name);
  }
  if(names.size)result.sourceLimits=[...names];
 }
 return result;
}
export function offerDiagnostic076(observation){
 const get=dataProperty066,limits=get(get(observation,'nextStep'),'limitedFields'),reasons=[];
 if(Array.isArray(limits)){
  for(let i=0;i<Math.min(get(limits,'length'),64);i++){
   const row=get(limits,i),reason=get(row,'reason');
   reasons.push(offerLimits.has(reason)?reason:get(row,'state'));
  }
 }
 return projectOfferBlockers(get(get(observation,'verification'),'blockers'),reasons);
}

export function workflowObservationReceipt076(value){
 const get=dataProperty066,diagnostic=get(value,'stepDiagnostic'),out={};
 const verification=get(value,'applicationVerification'),postcondition=get(value,'stepPostcondition');
 if(['observed','not-checked','not-observed','transition-baseline-unknown'].includes(verification))out.applicationVerification=verification;
 if(['observed','not-checked','not-observed'].includes(postcondition))out.stepPostcondition=postcondition;
 const phase=get(diagnostic,'phase'),state=get(diagnostic,'state'),reason=get(diagnostic,'reason');
 const identifier=text=>typeof text==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(text);
 if(['precondition','postcondition','readiness','wait','form','offer'].includes(phase)&&identifier(state)){
  out.stepDiagnostic={phase,state,...(identifier(reason)?{reason}:{}),
   ...(phase==='readiness'?{...projectReadinessAccessCandidate(get(diagnostic,'accessCandidate')),
    ...projectReadinessStatusText(get(diagnostic,'verificationStatusText'))}:{}),
   ...(phase==='offer'?projectOfferBlockers(get(diagnostic,'blockers'),get(diagnostic,'sourceLimits')):{})};
  const timing=get(diagnostic,'observationTiming');
  if(['within-call-deadline','received-after-call-deadline','received-after-total-deadline'].includes(timing))out.stepDiagnostic.observationTiming=timing;
 }
 if(get(value,'bodyWithheld')==='source-not-verified')out.bodyWithheld='source-not-verified';
 if(get(value,'pauseReason')==='foreground-unavailable')out.pauseReason='foreground-unavailable';
 const actionFailure=workflowActionFailure076(get(value,'actionFailure'));
 if(actionFailure)out.actionFailure=actionFailure;
 const readRecovery=workflowReadRecovery076(get(value,'readRecovery'));
 if(readRecovery)out.readRecovery=readRecovery;
 const resultCompleteness=workflowResultCompleteness076(get(value,'resultCompleteness'));
 if(resultCompleteness)out.resultCompleteness=resultCompleteness;
 return out;
}

export function workflowReconciliationReceipt076(value){
 const get=dataProperty066;
 const receipt=(step,reconciliation)=>{
  const outcome=get(reconciliation,'outcome'),at=get(reconciliation,'at');
  if(!['confirmed','not-applied','state-observed'].includes(outcome)||typeof at!=='string'||at.length>40)return;
  const attempt=get(step,'attempt'),operationId=get(reconciliation,'operationId')??get(step,'operationId');
  return {outcome,at,...(Number.isSafeInteger(attempt)&&attempt>=1?{attempt}:{}),
   ...(typeof operationId==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(operationId)?{operationId}:{})};
 };
 const active=receipt(value,get(value,'reconciliation')),history=get(value,'attemptHistory');
 let last=receipt(get(value,'lastReconciledAttempt'),get(value,'lastReconciledAttempt'));
 if(!last&&Array.isArray(history)){
  const length=get(history,'length');
  for(let i=length-1;i>=Math.max(0,length-1024);i--){
   const step=get(history,i);last=receipt(step,get(step,'reconciliation'));
   if(last)break;
  }
 }
 return {...(active?{reconciliation:active}:{}),...(last?{lastReconciledAttempt:last}:{})};
}

export function hasUnresolvedWorkflowCleanup(value) {
 const focus=dataProperty066(dataProperty066(value,'focusCleanup'),'state');
 const setup=dataProperty066(dataProperty066(value,'diagnosticsCleanup'),'state');
 return ['unverified','incomplete'].includes(focus)||['reset-unverified','unconfirmed'].includes(setup);
}

export function workflowFocusCleanup076(value) {
 const state=dataProperty066(value,'state');
 if(!['released','incomplete','unverified'].includes(state))return;
 const code=dataProperty066(value,'code'),evidence=projectFocusWatchCleanup(dataProperty066(value,'watches'));
 const results=dataProperty066(value,'results');
 const settlements=[dataProperty066(results,0),dataProperty066(results,1)];
 return {state,...(typeof code==='string'&&/^[A-Z0-9_]{1,96}$/.test(code)?{code}:{}),
  ...(Array.isArray(results)&&dataProperty066(results,'length')===2&&settlements.every(value=>['fulfilled','rejected'].includes(value))?{results:settlements}:{}),
  ...(evidence?{watches:evidence.watches}:{})};
}

export function workflowCleanupHistory076(value,{maxEntries=Infinity,maxScanned=Infinity}={}) {
 const history=dataProperty066(value,'attemptHistory');
 if(!Array.isArray(history))return {};
 const length=dataProperty066(history,'length'),entries=[];
 let omitted=0;
 const first=Math.max(0,length-maxScanned);
 for(let i=length-1;i>=first;i--){
  const prior=dataProperty066(history,i);
  if(!hasUnresolvedWorkflowCleanup(prior))continue;
  if(entries.length>=maxEntries){omitted++;continue;}
  const attempt=dataProperty066(prior,'attempt'),operationId=dataProperty066(prior,'operationId');
  const status=dataProperty066(prior,'status'),focusCleanup=workflowFocusCleanup076(dataProperty066(prior,'focusCleanup'));
  const diagnosticsCleanup=projectDiagnosticsCleanup(dataProperty066(prior,'diagnosticsCleanup'));
  if(focusCleanup||diagnosticsCleanup)entries.push({
   ...(Number.isSafeInteger(attempt)&&attempt>=1?{attempt}:{}),
   ...(typeof operationId==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(operationId)?{operationId}:{}),
   ...(typeof status==='string'&&/^[a-z-]{1,32}$/.test(status)?{status}:{}),
   ...(focusCleanup?{focusCleanup}:{}),...(diagnosticsCleanup?{diagnosticsCleanup}:{})
  });
 }
 return {...(entries.length?{attemptHistory:entries.reverse()}:{}),
  ...(omitted?{attemptHistoryOmitted:omitted}:{}),...(first>0?{attemptHistoryScanTruncated:true}:{})};
}

// Diagnostic summaries are bounded; original operation data/artifact routes are unchanged.
export function projectWarnings076(raw,sanitize=s=>s){
 const state={warnings:[],duplicatesSuppressed:0,omitted:0,truncated:0},seen=new Set();let chars=0;
 const add=v=>{if(typeof v!=='string'){state.omitted++;return;}let text=v.slice(0,MAX_TEXT).toWellFormed();if(v.length>MAX_TEXT)state.truncated++;
  try{text=sanitize(text);if(typeof text!=='string')throw Error();text=text.slice(0,MAX_TEXT).toWellFormed();}catch{state.omitted++;return;}
  if(seen.has(text)){state.duplicatesSuppressed++;return;}if(state.warnings.length>=MAX_ITEMS||chars+text.length>MAX_CHARS){state.omitted++;return;}seen.add(text);chars+=text.length;state.warnings.push(text);
 };
 try{if(Array.isArray(raw)){const n=dataProperty066(raw,'length');if(!Number.isSafeInteger(n)||n<0){state.omitted++;}else{for(let i=0;i<Math.min(n,64);i++)add(dataProperty066(raw,String(i)));state.omitted+=Math.max(0,n-64);}}else if(raw!==undefined)add(raw);}catch{state.omitted++;}
 return state;
}
export function recordWarnings076(raw,sanitize){
 const projected=projectWarnings076(raw,sanitize),scope=context.getStore();if(!scope||scope.closed)return projected;
 scope.duplicatesSuppressed+=projected.duplicatesSuppressed;scope.omitted+=projected.omitted;scope.truncated+=projected.truncated;
 for(const warning of projected.warnings){if(scope.seen.has(warning)){scope.duplicatesSuppressed++;continue;}if(scope.warnings.length>=MAX_ITEMS||scope.chars+warning.length>MAX_CHARS){scope.omitted++;continue;}scope.seen.add(warning);scope.chars+=warning.length;scope.warnings.push(warning);}
 return projected;
}
export async function captureFeedback076(fn){
 const scope={warnings:[],seen:new Set(),chars:0,duplicatesSuppressed:0,omitted:0,truncated:0,closed:false};
 return context.run(scope,async()=>{let value;try{value=await fn();}finally{scope.closed=true;}
  const {warnings,duplicatesSuppressed,omitted,truncated}=scope;
  return {value,feedback:warnings.length||omitted||truncated?{kind:'operation-feedback076',warnings,duplicatesSuppressed,omitted,truncated,complete:omitted===0&&truncated===0,...(omitted||truncated?{meaning:'Warning summary is incomplete; inspect the selected operation and detailed diagnostics before assuming no other issues.'}:{})}:null};
 });
}
export function appendMCPFeedback076({value,feedback}){
 return feedback?{...value,content:[...value.content,{type:'text',text:JSON.stringify({feedback})}]}:value;
}
// Retained/unavailable envelopes must not hide important flags until the full body is read.
export function deliveryFeedback076(value){
 const out={};for(const key of ['complete','partial','truncated','outputTruncated','reset','closed','next','dropped','applicationVerification']){const v=dataProperty066(value,key);if(typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&v.length<=256)out[key]=v;}
 const kind=dataProperty066(value,'kind');
 if(kind==='page-read'||kind==='frame-read050'){
  const read=kind==='frame-read050'?dataProperty066(value,'read'):value;
  const trust=dataProperty066(read,'contentTrust'),signals=dataProperty066(trust,'signals');
  if(dataProperty066(trust,'authority')==='none'){
   const observed=[];
   for(let index=0;index<2;index++){
    const signal=dataProperty066(dataProperty066(signals,index),'kind');
    if(['instruction-like-text','bidirectional-formatting'].includes(signal))observed.push(signal);
   }
   out.contentTrust={authority:'none',signals:observed,partial:dataProperty066(dataProperty066(trust,'coverage'),'partial')===true};
  }
 }
 const warnings=dataProperty066(value,'warnings');if(warnings!==undefined)out.warnings=projectWarnings076(warnings);
 const coverage=dataProperty066(value,'coverage');if(coverage!==undefined){try{out.coverage=JSON.parse(stringifyData066(coverage,{maxBytes:8192,maxNodes:512,maxDepth:8,phase:'output'}));}catch{out.coverage={state:'summary-unavailable',meaning:'Coverage metadata exceeds the summary contract or is invalid; inspect retained full output when available.'};}}
 const performanceCleanup=projectPerformanceCleanup(dataProperty066(value,'performanceCleanup'));if(performanceCleanup)out.performanceCleanup=performanceCleanup;
 return out;
}

// Build fixed guidance from operation receipts and allowlisted evidence, never
// prescribing another input automatically or echoing source selectors/values.
export function actionRecovery076(raw){
 const get=(v,k)=>dataProperty066(v,k,{inherit:true}),code=get(raw,'code'),tabId=get(raw,'tabId');
 if(!Number.isSafeInteger(tabId)||tabId<0)return;
 const followup=get(raw,'actionFollowup');
 if(code==='ACTION_POSTCONDITION_NOT_OBSERVED'&&get(raw,'dispatch')==='completed'
    &&get(get(raw,'postconditionCheck'),'baselineSatisfied')===false&&['menu-control','inline-hover-handler'].includes(followup)){
  return {tabId,state:'same-tab-read-required',evidence:followup,
   read:{method:'browser.waitForState',condition:'Revalidate the original tab, document and target. Check the specific visible menu before any new input.'},
   action:{method:'browser.routineAction',options:{kind:'hover'},condition:'Only if the menu is still closed and current UI or trusted documentation supports hover opening it, choose the confirmed target and explicitly hover.'},
   verify:{method:'browser.waitForState',condition:'Check the specific visible menu or expected visible menu text on that tab.'}};
 }
 if(code==='SEMANTIC_ACTION_UNCONFIRMED'&&get(raw,'effectUnknown')===true&&followup==='focus-after-read'){
  const sample=get(raw,'targetDiagnostic');
  if(get(sample,'stage')!=='semantic-action'||get(sample,'reason')!=='no-blocker-in-sample'||get(sample,'documentFocused')!==false
     ||!['visible','enabled','inViewport','centerHit'].every(key=>get(sample,key)===true))return;
  return {tabId,state:'same-tab-read-required',evidence:'document-unfocused-in-later-sample',
   read:{method:'browser.waitForState',condition:'Revalidate the original tab and document. Check the intended observable result before any new input.'},
   action:{method:'browser.actOn',options:{focusTarget:true,acknowledgeFocusChange:true},condition:'Only if input is still needed and a focus change is intentional, select the current verified target and supply an explicit UI postcondition.'},
   meaning:'The document lacked focus when sampled after the attempt. This does not identify the cause or resolve the earlier action outcome.'};
 }
 if(code==='ACTION_POSTCONDITION_NOT_OBSERVED'||code==='ACTION_COMMAND_TIMEOUT')
  return {tabId,state:'same-tab-read-required',evidence:'effect-unconfirmed',
   read:{method:'browser.waitForState',condition:'Check the intended panel on the original tab and document. Compare its previous value or row keys. Use atLeast: 1 when several matches are valid. Reconcile this observation before repeating input.'}};

}

import {localBundleReceipt} from './bundle-receipt.mjs';
export function errorFeedback076(raw,sanitize=s=>s){
 const get=(v,k)=>dataProperty066(v,k,{inherit:true}),out={},code=get(raw,'code'),d=get(raw,'diagnostic');
 const provider=projectCommandObservation072(get(raw,'commandObservation')??(code==='READ_OPERATION_FAILED'?get(get(raw,'cause'),'commandObservation'):null));
 const summary=commandSummary(provider);
 if(summary)out.commandSummary=summary;
 const popups=projectActionTabs(get(raw,'actionTabs')),form=formRoute(get(raw,'formSubmission'));
 if(popups)out.actionTabs=popups;
 if(form)out.formSubmission=form;
 if(code==='BATCH_OFFER_INVALIDATION_REQUIRED'){
  const check=dataProperty066(raw,'offerRecheck'),reason=dataProperty066(check,'reason');
  if(['stored-unverified','current-unverified','offer-changed'].includes(reason))
   out.offerRecheck={reason,...projectOfferBlockers(dataProperty066(check,'blockers'),dataProperty066(check,'sourceLimits'))};
 }
 if(['PAGE_OBSERVATION_SOURCE_UNAVAILABLE','PAGE_OBSERVATION_SOURCE_CHANGED'].includes(code))
  out.observationSource={state:code==='PAGE_OBSERVATION_SOURCE_CHANGED'?'source-changed':'source-unavailable',bodyWithheld:true,
   next:'Verify the currently claimed tab and its document before requesting another passive observation.'};
 const pick=(v,keys)=>{const result={};for(const key of keys){const x=get(v,key);if(typeof x==='string'){try{result[key]=sanitize(x.slice(0,2048).toWellFormed()).slice(0,2048).toWellFormed();}catch{}}else if(typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x)||x===null)result[key]=x;}return result;};
 const receipt=localBundleReceipt(raw);
 if(receipt){
  const paths=pick(receipt,['directory','stagingDirectory']);
  out.publication={...paths,state:receipt.state,phase:receipt.phase,artifactsMoved:receipt.artifactsMoved,
   manifestMayExist:receipt.manifestMayExist,cleanup:receipt.cleanup,next:receipt.next};
 }
 if(get(raw,'warnings')!==undefined)out.warningFeedback=projectWarnings076(get(raw,'warnings'),sanitize);
 const diagnosticsCleanup=projectDiagnosticsCleanup(get(raw,'diagnosticsCleanup'));if(diagnosticsCleanup)out.diagnosticsCleanup=diagnosticsCleanup;
 const performanceCleanup=projectPerformanceCleanup(get(raw,'performanceCleanup'));if(performanceCleanup)out.performanceCleanup=performanceCleanup;
 if(code==='OPEN_CLAIM_CHANGED_AFTER_NAVIGATION'&&get(raw,'navigationDispatch')==='command-completed'){
  out.navigationRecovery={state:'historical-attempt-only',claim:'changed',
   next:'Use the receipt as evidence of the original navigation. Later browser work requires an independently verified claim.'};
 }
 const cancellation=get(raw,'cancellation'),originalInvocation=get(raw,'originalInvocation');
 if(typeof code==='string'&&code.startsWith('WEBMCP074_')&&['not-attempted','unknown'].includes(cancellation)){
  out.webMCPInvocation={cancellation,originalInvocation:['pending','completed','canceled','failed','outcome-unknown'].includes(originalInvocation)?originalInvocation:'unknown'};
  const cancellationEffectUnknown=get(raw,'cancellationEffectUnknown'),priorCancellation=get(raw,'priorCancellation');
  if(typeof cancellationEffectUnknown==='boolean')out.webMCPInvocation.cancellationEffectUnknown=cancellationEffectUnknown;
  if(['requested','unknown','dispatch-pending'].includes(priorCancellation))out.webMCPInvocation.priorCancellation=priorCancellation;
 }
 const connection=get(raw,'connectionDiagnostic');if(get(connection,'kind')==='connection077')out.connectionDiagnostic=pick(connection,['kind','phase','attachDispatch','attachmentState','tokenPresent','tokenState','interactiveConsent','timeoutMs','attachCommandTimeoutMs','next']);
 if(code==='PACING_RETRY_AFTER_INVALID'){
  const outside=get(d,'reason')==='retry-after-time-outside-safe-range';
  out.diagnostic={kind:'origin-pacing',reason:outside?'retry-after-time-outside-safe-range':'invalid-or-unsupported-retry-after',
   next:outside?'Keep this origin paused until the library owner reviews the server limit.':'The library owner must reconcile this origin using its retained pacer; no automatic retry or public CLI/MCP reset method is implied.'};
 }
 if(['CAPTURE_PIXEL_LIMIT','CAPTURE_BYTE_LIMIT','OBSERVATION_BYTE_LIMIT','CAPTURE_INVALID_PNG',
     'CAPTURE_GEOMETRY_UNAVAILABLE','CAPTURE_SOURCE_CHANGED','CAPTURE_INVALID_ARGUMENT','CAPTURE_DEADLINE',
     'CAPTURE_CANCELLED','CAPTURE_OUTPUT_UNAVAILABLE','CAPTURE_FRAME_UNAVAILABLE','CAPTURE_MASK_UNVERIFIED'].includes(code)&&get(d,'kind')==='capture-result'){
  out.diagnostic=pick(d,['kind','phase','output','reason','field','matches','width','height','measuredBytes','limit','unit','browserEffects','next']);
  if(code==='CAPTURE_MASK_UNVERIFIED'){
   const count=get(d,'count');
   if(Number.isSafeInteger(count)&&count>=0)out.diagnostic.count=count;
  }
  for(const key of ['initialVisibility','visibility'])if(['visible','hidden','prerender'].includes(get(d,key)))out.diagnostic[key]=get(d,key);
  for(const key of ['focusTarget','initialFocus','hasFocus','focusRequestCompleted'])if(typeof get(d,key)==='boolean')out.diagnostic[key]=get(d,key);
  if(get(d,'afterCapture')==='unverified')out.diagnostic.afterCapture='unverified';
 }else if(code==='INVALID_TEXT_INPUT'){
  out.diagnostic=pick(d,['field','unit','limit']);
 }else if(get(d,'kind')==='response-capture075'){
  out.diagnostic=pick(d,['kind','stage','loadingFinishedObserved']);const native=get(d,'nativeFailure');if(native)out.diagnostic.nativeFailure=pick(native,['message','code','sanitized','truncated']);
 }else if(code==='CHROME_ERROR'&&get(d,'stage')==='chrome.debugger.sendCommand'&&get(d,'action')==='cdp.send')out.diagnostic=pick(d,['stage','action','method','protocolCode','category','meaning']);
 // The read wrapper deliberately suppresses the underlying message. Forward only
 // its bounded code and already-selected structured CDP diagnostic, never the
 // arbitrary cause object/message or an inferred site/transport root cause.
 if(code==='DATA_LIMIT_EXCEEDED'){
  const limitFailure=readLimitReceipt076(d);if(limitFailure)out.limitFailure=limitFailure;
 }
 if(code==='READ_OPERATION_FAILED'){
  const cause=get(raw,'cause'),causeCode=get(cause,'code'),causeDiagnostic=get(cause,'diagnostic');
  const validCode=typeof causeCode==='string'&&/^[A-Z][A-Z0-9_]{0,127}$/.test(causeCode)?causeCode:null;
  const read=get(raw,'readDiagnostic'),stage=get(read,'stage'),claim=get(read,'claim');
  const category=get(read,'category'),receipt=get(raw,'navigationReceipt'),tabId=get(raw,'tabId');
  out.readFailure={phase:'read-operation',cause:{code:validCode},meaning:readFailureMeaning(category)};
  if(summary)Object.assign(out.readFailure,{provider,command:summary});
  if(readStages.includes(stage))out.readFailure.stage=stage;
  if(['present-locally','unverified'].includes(claim))out.readFailure.claim=claim;
  out.readFailure.layer=stage==='target-preparation'?'target-preparation':validCode==='TRANSPORT_RESULT_UNAVAILABLE'?'transport-result':validCode==='CHROME_ERROR'?'browser-protocol':'undetermined';
  out.readFailure.document='unverified';
  out.readFailure.next=recoveryFor('browser.pageReadiness');
  const initialStatus=get(get(receipt,'response'),'status');
  const navigationAttempt=get(receipt,'kind')==='navigation-receipt072'&&get(receipt,'version')===1
   ?originalNavigationReference(receipt,tabId,Number.isInteger(initialStatus)&&initialStatus>=400&&initialStatus<=599||get(get(receipt,'response'),'contentType')==='application/pdf'||get(receipt,'snapshotState')==='unavailable'||get(receipt,'targetAccess')==='provider-page-lost'):undefined;
  if(category==='claim-unavailable'||navigationAttempt){
   if(category==='claim-unavailable'){out.readFailure.layer='target-binding';out.readFailure.category=category;}
   if(Number.isSafeInteger(tabId)&&tabId>=0)out.readFailure.tabId=tabId;
   if(navigationAttempt){
    out.readFailure.navigationAttempt=navigationAttempt;
    const response=get(receipt,'response'),status=get(response,'status');
    out.readFailure.initialResponse=originalResponseHint({status,representation:get(response,'contentType')==='application/pdf'?'pdf':null});
   }
   out.readFailure.next=category==='claim-unavailable'&&!navigationAttempt
     ?'Check the original session, tab claim and extension permission first. A missing claim is not a navigation failure.'
     :recoveryFor('browser.navigationStatus072');
  }
  if(['execution-context-lost','source-changed','source-unverified'].includes(category)){
   out.readFailure.layer='browser-context';
   out.readFailure.category=category;
   out.readFailure.document=category==='source-changed'?'changed':'unverified';
   if(Number.isSafeInteger(tabId)&&tabId>=0)out.readFailure.tabId=tabId;
   if(!navigationAttempt)out.readFailure.next=recoveryFor('browser.waitForState');
  }
  if(stage==='read-command'&&get(read,'category')==='invalid-selector'){
   out.readFailure.layer='selector';
   out.readFailure.category='invalid-selector';
   out.readFailure.next=recoveryFor('browser.readPage');
  }
  if(summary?.pauseDependentCalls||summary?.providerSignal==='deadline')out.readFailure.next=recoveryFor('browser.reconcileTab');
  if(validCode==='CHROME_ERROR'&&get(causeDiagnostic,'stage')==='chrome.debugger.sendCommand'&&get(causeDiagnostic,'action')==='cdp.send')out.readFailure.cause.diagnostic=pick(causeDiagnostic,['stage','action','method','protocolCode','category','meaning']);
 }
 if(code==='SEMANTIC_CURSOR_STALE'&&get(d,'kind')==='semantic-options'&&
    ['expired-or-consumed','different-select','query-changed','source-changed','unverified'].includes(get(d,'reason')))
  out.diagnostic={kind:'semantic-options',reason:get(d,'reason'),next:'Use only a current cursor from this select and query or restart from page one without merging observations.'};
 if(['SEMANTIC_ACTION_UNCONFIRMED','ACTION_COMMAND_TIMEOUT','ACTION_POSTCONDITION_NOT_OBSERVED'].includes(code)&&
    (get(raw,'dispatch')==='completed'||get(raw,'effectUnknown')===true)){
  out.outcome={command:get(raw,'dispatch')==='completed'?'completed':'unconfirmed',application:'unverified',server:'unverified',
   replay:'reconcile-first',next:'Check the original document, operation and object. Verify the intended state and whether it persists. Do not repeat input on timeout alone.'};
 }
 const postconditionUnverified=['ACTION_POSTCONDITION_NOT_OBSERVED','ACTION_TRANSITION_BASELINE_UNKNOWN'].includes(code);
 if(postconditionUnverified){
  const check=get(raw,'postconditionCheck'),reason=get(check,'reason'),baseline=get(check,'baselineSatisfied'),mode=get(check,'mode');
  const effective=get(check,'effectiveTextMode');
  out.postconditionCheck={...projectPredicateEvidence(check),...(get(check,'inputCaveat')==='key-events-unverified'?{inputCaveat:'key-events-unverified'}:{}),...(['equals','rendered-equals','exact','rendered'].includes(effective)?{effectiveTextMode:effective}:{}),reason:projectPostconditionReason(reason,'undetermined'),baselineSatisfied:typeof baseline==='boolean'?baseline:null,...(['state','transition'].includes(mode)?{mode}:{})};
 }
 if(postconditionUnverified||out.outcome||get(raw,'actionFollowup')==='same-tab-read'&&get(raw,'effectUnknown')===true){
  const tabId=get(raw,'tabId');
  out.sameTabRead={method:'browser.waitForState',...(Number.isSafeInteger(tabId)&&tabId>=0?{tabId}:{}),operation:'read-only',
   inspect:{method:'browser.readPage',options:{visibility:'css-visible',urlMode:'path',maxNodes:500,maxItems:12,maxChars:1000}},
   ...(typeof get(raw,'operationId')==='string'?{operationId:get(raw,'operationId')}:{}),
   next:'Revalidate the original claim and observe the expected result in the same tab without reloading. Compare with the baseline before considering another action.'};
  if(out.postconditionCheck?.effectiveTextMode){
   out.sameTabRead.textMode=out.postconditionCheck.effectiveTextMode;
   out.sameTabRead.next+=' Preserve the original selector and text. Set textMode to '+out.sameTabRead.textMode+' when checking the same condition.';
  }
  if(out.postconditionCheck?.inputCaveat==='key-events-unverified')
   out.sameTabRead.next+=' Check the field value and the application response separately. Non-ASCII text may arrive without a keyup event. Do not replay the fill automatically.';
  const reason=out.postconditionCheck?.reason;
   if(out.postconditionCheck?.complete===false)
    out.sameTabRead.next+=' The predicate was not readable. Narrow the selector to the visible result and check overlaid, hidden or busy content.';
   if(out.postconditionCheck?.propertyMatched===true&&out.postconditionCheck.visible===false)
    out.sameTabRead.next+=' The DOM value matched on a hidden control. Verify the visible replacement and the result separately.';
  if(reason==='stability-window-incomplete')
   out.sameTabRead.next+=' The condition appeared but its stability window did not finish. Observe the same state again without repeating the action.';
  if(code==='ACTION_POSTCONDITION_NOT_OBSERVED'&&get(raw,'dispatch')==='completed'
     &&Number.isSafeInteger(tabId)&&tabId>=0
     &&['selector-not-found','selector-ambiguous','not-visible','text-not-matched','attribute-not-matched','value-not-matched','count-mismatch'].includes(reason)){
   out.sameTabRead.inspectNearby={
    method:'browser.readPage',optionsHint:{visibility:'css-visible',urlMode:'path',maxNodes:500,maxItems:12,maxChars:1000},
    next:'If the predicate may describe the wrong UI, read a narrow area around the current target or result. Select an observed label or control for a better check.'
   };
   out.sameTabRead.inspectGeometry={
    method:'browser.preflight',optionsHint:{maxCandidates:1},
    next:'If text can stay unchanged, inspect the CSS box of a specific current element or a directly related application state. Compare with earlier evidence if available.'
   };
  }
 }
 const actionRecovery=actionRecovery076(raw);
 if(actionRecovery)out.actionRecovery=actionRecovery;
 const capture=get(raw,'captureDiagnostic'),captureStage=get(capture,'stage');
 if(['initial-identity','capture-command','viewport-check','final-identity','source-check','artifact-write'].includes(captureStage)){
  const change=get(capture,'change'),tabId=get(capture,'tabId');
  out.captureFailure={stage:captureStage,change:['document-changed','same-document-url-changed','viewport-changed','unverified','none-observed'].includes(change)?change:'unverified',
   ...(Number.isSafeInteger(tabId)&&tabId>=0?{tabId}:{}),frame:'main',
   next:{method:'browser.pageReadiness',condition:'Verify the current same-tab source before a new capture. Recompute any clip from current viewport geometry; historical coordinates require fresh evidence.'}};
 }
 if(get(d,'kind')==='schema-validation082'){
  const errors=get(raw,'validationErrors'),count=get(errors,'length');
  if(Array.isArray(errors)&&Number.isSafeInteger(count)&&count>=0){
   out.validationErrors=Array.from({length:Math.min(count,8)},(_,i)=>{
    const row=get(errors,i),fields=pick(row,['keyword','instancePath','schemaPath','field','missingField','limit']);
    const names=get(row,'allowedFields'),size=get(names,'length');
    if(Array.isArray(names)&&Number.isSafeInteger(size)&&size>=0&&size<=32){
     fields.allowedFields=Array.from({length:size},(_,j)=>get(names,j)).filter(name=>typeof name==='string'&&/^[A-Za-z][A-Za-z0-9]{0,64}$/.test(name));
    }
    return fields;
   });
  }
 }
 if(code==='PARITY_SCHEMA_UNKNOWN'){
  const ids=get(raw,'suggestedSchemaIds'),count=get(ids,'length');
  if(Array.isArray(ids)&&Number.isSafeInteger(count))
   out.suggestedSchemaIds=Array.from({length:Math.min(count,3)},(_,i)=>get(ids,i))
    .filter(id=>typeof id==='string'&&/^(?:mcp\.browser|browser|local)\.[\w-]{1,80}$/.test(id));
 }
 if(code==='ASSET_BROWSER_READER_FAILED'){
  const phase=get(raw,'phase'),timeout=get(raw,'readerTimeoutMs'),metrics=get(raw,'transferMetrics');
  if(['response-headers','response-body','end-of-stream'].includes(phase)){
   const transfer={phase,next:'Check the failure receipt and prefix before a new request. Budget for bridge calls and the final EOF read. Verify the file separately.'};
   if(Number.isSafeInteger(timeout)&&timeout>0)transfer.timeoutMs=timeout;
   for(const k of ['readRequests','returnedBytes','lastProgressRead','initialChunkBytes','maxChunkBytes']){
    const value=get(metrics,k);
    if(Number.isSafeInteger(value)&&value>=0)transfer[k]=value;
   }
   if(typeof get(metrics,'endOfStreamObserved')==='boolean')transfer.eofObserved=get(metrics,'endOfStreamObserved');
   out.readerProgress=transfer;
  }
 }
 if(['ASSET_EXPECTATION_MISMATCH','ASSET_CONTENT_DIGEST_MISMATCH','ASSET_CONTENT_INVALID'].includes(code)){
  const actual=get(raw,'actual'),bytes=get(actual,'bytes'),sha256=get(actual,'sha256');out.actual={};if(Number.isSafeInteger(bytes)&&bytes>=0)out.actual.bytes=bytes;if(typeof sha256==='string'&&/^[a-f0-9]{64}$/i.test(sha256))out.actual.sha256=sha256;
  const checks=get(raw,'checks');out.checks={};const allowed={transfer:['complete'],length:['not-provided','unverified-encoded-or-hidden-length','matched-response-length'],expectation:['mismatch','matched-selected-fields','not-specified'],prefixIntegrity:['matched-local-checkpoint','not-applicable'],contentDigest:['matched','mismatch','unverified-scope-or-algorithm','not-provided'],publisherIntent:['not-established']};for(const [key,values]of Object.entries(allowed)){const value=get(checks,key);if(values.includes(value))out.checks[key]=value;}
 }
 const asset=get(raw,'assetEvidence');
 if(get(asset,'kind')==='asset-evidence'){
  out.assetEvidence={kind:'asset-evidence',transport:pick(get(asset,'transport'),['state','status','contentType','contentTypeOmitted','expectedMimeType','bytesStored','executionContext','destinationAssurance','byteProvenance']),
   data:pick(get(asset,'data'),['state','reason','limitBytes']),localPrefix:pick(get(asset,'localPrefix'),['state','bytes','sha256']),
   resume:pick(get(asset,'resume'),['state','reason','ranges','validator','totalBytes'])};
  if(get(asset,'reads'))out.assetEvidence.reads=pick(get(asset,'reads'),['requests','failed','short','largestChunkBytes','returnedBytes','elapsedMs','endOfStreamObserved']);
  Object.assign(out,pick(raw,['failureReceipt']));
  const checkpoint=get(raw,'checkpointError');
  if(checkpoint)out.checkpointError=pick(checkpoint,['code']);
 }
 return out;
}
// Playwright locators also accept non-CSS engines. Only classify the parser's
// explicit selector error; transport failures retain their original semantics.
export function playwrightSelectorSyntaxError(message){
 if(typeof message!=='string')return false;
 const prefix=message.slice(0,512);
 return /^locator\.\w+: (?:(?:(?:Unexpected|Unsupported) token [^\r\n]{1,256}|Error) while parsing css selector\b|Malformed selector:|SyntaxError: Failed to execute 'querySelectorAll')/i.test(prefix);
}
