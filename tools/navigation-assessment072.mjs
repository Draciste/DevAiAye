import {createHash} from 'node:crypto';
import {dataProperty066,inspectData066} from './data-boundary066.mjs';
import {projectCommandObservation072} from './command-observation072.mjs';
import {projectTransfer,navigationOutcomes072,navigationTargetStates072,projectNavigationWarnings072,challengeHeaderStates072,validWafAction072,redirectCount072} from './navigation-receipt072.mjs';
import {parseRetryAfterValue} from './retry-after.mjs';
const origin = value => { try { const u=new URL(value); return ['http:','https:'].includes(u.protocol)?u.origin:u.protocol; } catch { return null; } };
const hashURL=value=>{try{return createHash('sha256').update(new URL(value).href).digest('hex');}catch{return null;}};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const errFrame = f => typeof f?.url==='string' && f.url.startsWith('chrome-error://');
const iso=x=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x))return false;const d=new Date(x);return Number.isFinite(d.getTime())&&d.toISOString()===x;};
const str=x=>typeof x==='string'&&x.length>0&&x.length<=1024;
const nullableString={type:['string','null']};
const hashSchema={type:'string',pattern:'^[a-f0-9]{64}$'};
export const navigationReceipt072Schema={type:'object',required:['kind','version','attemptId','session','tabId','connectionDocument','requestedOrigin','requestedUrlHash','startedAtUTC','finishedAtUTC','commandOutcome','committedDocument','committedUrlHash','response','commandObservation'],properties:{kind:{const:'navigation-receipt072'},version:{const:1},attemptId:{type:'string',minLength:1,maxLength:1024},session:{type:'string',minLength:1,maxLength:1024},tabId:{type:'integer',minimum:0},connectionDocument:{type:'string',minLength:1,maxLength:1024},requestedOrigin:nullableString,requestedUrlHash:hashSchema,startedAtUTC:{type:'string',format:'date-time'},finishedAtUTC:{type:'string',format:'date-time'},commandOutcome:{enum:navigationOutcomes072},snapshotState:{const:'unavailable'},targetAccess:{enum:navigationTargetStates072},committedDocument:nullableString,committedUrlHash:{anyOf:[hashSchema,{type:'null'}]},metadataWarnings:{type:'array',maxItems:16,items:{type:'string',maxLength:128}},response:{anyOf:[{type:'null'},{type:'object',required:['status','fromServiceWorker','urlOrigin','urlHash'],properties:{status:{type:['integer','null'],minimum:100,maximum:599},fromServiceWorker:{type:['boolean','null']},urlOrigin:{type:['string','null'],maxLength:8192},urlHash:{anyOf:[hashSchema,{type:'null'}]},retryAfter:{type:['string','null'],maxLength:256},retryAfterTruncated:{type:'boolean'},challengeHeader:{enum:challengeHeaderStates072},wafAction:{enum:['challenge','captcha']},source:{const:'same-page-navigation-event'},redirectCount:{type:'integer',minimum:1,maximum:12}}}]},commandObservation:{anyOf:[{type:'null'},{type:'object',required:['resultEnvelopeReceived','commandErrorObserved','navigationErrorCode','cancellationUnknown'],properties:{resultEnvelopeReceived:{type:'boolean'},commandErrorObserved:{type:['boolean','null']},navigationErrorCode:{anyOf:[{type:'null'},{type:'string',pattern:'^ERR_[A-Z0-9_]{1,100}$'}]},cancellationUnknown:{const:true}}}]}}};
function retryHint(response,warnings,referenceAtUTC){
 const raw=response?.retryAfter;
 if(typeof raw!=='string'){
  const failed=warnings.includes('response-headers-failed'),unavailable=warnings.includes('response-headers-unavailable');
  return {state:failed?'read-failed':unavailable?'unavailable':'not-observed',raw:null,truncated:false,meaning:'Retry-After was not recorded; no delay or request was initiated.'};
 }
 const truncated=response.retryAfterTruncated===true;let format='unparsed',deltaSeconds=null,leapSecond=false;
 if(!truncated){
  const parsed=parseRetryAfterValue(raw,{now:referenceAtUTC===undefined?0:Date.parse(referenceAtUTC)});
  const date=parsed.date;
  if(parsed.format==='seconds'){format='delta-seconds';deltaSeconds=parsed.deltaSeconds??null;}
  if(date&&(date.format!=='rfc850-date'||referenceAtUTC!==undefined)){
   format='http-date';
   leapSecond=date.leapSecond===true;
  }
 }
 return {state:'observed',raw,truncated,format,deltaSeconds,...(referenceAtUTC!==undefined?{referenceAtUTC}:{}),
  ...(leapSecond?{leapSecond:true,unixMapping:'next-posix-second'}:{}),meaning:'Recorded goto response header only; applicability to current document, request age and current applicability are not determined. No delay or retry was initiated.'};
}
export function receiptAssessment(receipt,context,identity,frame,requestedUrl,receiptSource){
 if(receipt==null)return {state:'not-available',source:receiptSource};
 const r=receipt,o=r?.commandObservation,v=r?.response;
 if(typeof r!=='object'||Array.isArray(r)||r.kind!=='navigation-receipt072'||r.version!==1||!str(r.attemptId)||!str(r.session)||!Number.isSafeInteger(r.tabId)||!str(r.connectionDocument)||!hex(r.requestedUrlHash)||!iso(r.startedAtUTC)||!iso(r.finishedAtUTC)||Date.parse(r.finishedAtUTC)<Date.parse(r.startedAtUTC)||!navigationOutcomes072.includes(r.commandOutcome)||(r.snapshotState!==undefined&&r.snapshotState!=='unavailable')||!(r.committedDocument===null||str(r.committedDocument))||!(r.committedUrlHash===null||hex(r.committedUrlHash))||!(r.requestedOrigin===null||typeof r.requestedOrigin==='string'&&r.requestedOrigin.length<=8192)||!(v===null||v&&typeof v==='object'&&!Array.isArray(v)&&(v.status===null||Number.isInteger(v.status)&&v.status>=100&&v.status<=599)&&(v.fromServiceWorker===null||typeof v.fromServiceWorker==='boolean')&&(v.urlHash===null||hex(v.urlHash))&&(v.urlOrigin===null||typeof v.urlOrigin==='string'&&v.urlOrigin.length<=8192)&&(v.challengeHeader===undefined||challengeHeaderStates072.includes(v.challengeHeader))&&(v.wafAction===undefined||validWafAction072(v.wafAction,v.status))&&(v.retryAfter===undefined||v.retryAfter===null||typeof v.retryAfter==='string'&&v.retryAfter.length<=256)&&(v.retryAfterTruncated===undefined||typeof v.retryAfterTruncated==='boolean')&&!(v.retryAfterTruncated===true&&(v.retryAfter===null||v.retryAfter===undefined)))||!(o===null||o&&typeof o==='object'&&!Array.isArray(o)&&typeof o.resultEnvelopeReceived==='boolean'&&(o.commandErrorObserved===null||typeof o.commandErrorObserved==='boolean')&&(o.navigationErrorCode===null||typeof o.navigationErrorCode==='string'&&/^ERR_[A-Z0-9_]{1,100}$/.test(o.navigationErrorCode))&&o.cancellationUnknown===true))return {state:'invalid',source:receiptSource};
 if(!context||!str(context.session)||!str(context.connectionDocument)||!Number.isSafeInteger(context.tabId)||!str(context.attemptId)||r.session!==context.session||r.tabId!==context.tabId||r.connectionDocument!==context.connectionDocument||r.attemptId!==context.attemptId)return {state:'foreign-or-stale',source:receiptSource};
 if(requestedUrl!==null&&hashURL(requestedUrl)!==r.requestedUrlHash)return {state:'request-mismatch',source:receiptSource};
 const transfer=projectTransfer(r.transfer,v);
 if(r.transfer!==undefined&&(!transfer||r.commandOutcome==='not-dispatched'))return {state:'invalid',source:receiptSource};
 const targetAccess={...(r.targetAccess===undefined?{}:{targetAccess:r.targetAccess}),...(transfer?{transfer}:{})};
 if(r.targetAccess!==undefined&&(!navigationTargetStates072.includes(r.targetAccess)||r.commandOutcome==='not-dispatched'))return {state:'invalid',source:receiptSource};
 if(v?.source!==undefined&&(v.source!=='same-page-navigation-event'||r.commandOutcome!=='reported-error'||!(v.status>=400&&v.status<=599||(r.targetAccess==='provider-page-lost'||v.contentType==='application/pdf'||transfer?.disposition==='attachment'||
    transfer?.correlation==='response-url-match'||o?.downloadCandidate===true)&&Number.isInteger(v.status)&&v.status>=200&&v.status<=299)))
  return {state:'invalid',source:receiptSource};
 if(v?.redirectCount!==undefined&&(v.source!=='same-page-navigation-event'||!redirectCount072(v.redirectCount)))
  return {state:'invalid',source:receiptSource};
 if(r.commandOutcome==='completed'){
  const snapshotState=r.snapshotState==='unavailable'||!r.committedDocument||!r.committedUrlHash?'unavailable':'recorded';
  const metadataWarnings=projectNavigationWarnings072(r.metadataWarnings);
  const attempt={source:receiptSource,attemptId:r.attemptId,commandOutcome:r.commandOutcome,recordedAttemptStatus:v?.status??null,
   snapshotState,...targetAccess,...(v?.challengeHeader?{challengeHeader:{state:v.challengeHeader,source:'goto-response',scope:'original-attempt'}}:{}),...(v?.wafAction?{wafAction:{state:v.wafAction,source:'goto-response',scope:'original-attempt'}}:{}),...(metadataWarnings.length?{metadataWarnings}:{}),retryAfter:typeof v?.retryAfter==='string'||v?.status===429||v?.status===503||metadataWarnings.some(w=>w.startsWith('response-headers-'))?retryHint(v,metadataWarnings,r.finishedAtUTC):null};
  if(snapshotState==='unavailable'||!identity?.document||!hashURL(identity.url))return {state:'attempt-only',...attempt,
   meaning:snapshotState==='unavailable'?'Recorded goto result. The post-navigation document snapshot is unavailable.':'Recorded goto result. The current document identity is unavailable.'};
  if(r.committedDocument!==identity.document||r.committedUrlHash!==hashURL(identity.url)||errFrame(frame))return {state:'document-mismatch',...attempt,meaning:'Recorded goto response only; snapshot does not match the current document.'};
  return {state:'document-correlated',...attempt,responseBinding:!v?'not-observed':v.urlHash===null?'response-url-unavailable':v.urlHash!==r.committedUrlHash?'url-mismatch':'same-url-not-proof',fromServiceWorker:v?.fromServiceWorker??null,responseOrigin:v?.urlOrigin??null,meaning:'Snapshot matches current document; recorded goto response was collected separately, and its binding to this document is not proven, even for matching URLs.'};
 }
 if(r.commandOutcome==='not-dispatched'){
  if(o!==null||v!==null||r.committedDocument!==null||r.committedUrlHash!==null)return {state:'invalid',source:receiptSource};
  return {state:'attempt-only',source:receiptSource,attemptId:r.attemptId,commandOutcome:r.commandOutcome,commandObservation:null,
   meaning:'The original operation recorded that this navigation did not dispatch. The current document and any later navigation are separate observations.'};
 }
 const matchesUnreachable=!!frame?.unreachableUrl&&hashURL(frame.unreachableUrl)===r.requestedUrlHash;
 const responseSource=v?.source;
 const observedResponse=responseSource==='same-page-navigation-event'?{
  recordedAttemptStatus:v.status,recordedResponseSource:responseSource,
  ...(v.redirectCount?{recordedRedirectCount:v.redirectCount}:{}),
  ...(v.challengeHeader?{challengeHeader:{state:v.challengeHeader,source:responseSource,scope:'original-attempt'}}:{}),
  ...(v.wafAction?{wafAction:{state:v.wafAction,source:responseSource,scope:'original-attempt'}}:{}),
  retryAfter:retryHint(v,projectNavigationWarnings072(r.metadataWarnings),r.finishedAtUTC)
 }:{};
 return {state:matchesUnreachable&&errFrame(frame)?'partial-error-frame-match':'attempt-only',source:receiptSource,attemptId:r.attemptId,commandOutcome:r.commandOutcome,commandObservation:o?{resultEnvelopeReceived:o.resultEnvelopeReceived,commandErrorObserved:o.commandErrorObserved,navigationErrorCode:o.navigationErrorCode,downloadCandidate:o.resultEnvelopeReceived===true&&o.commandErrorObserved===true&&o.downloadCandidate===true,cancellationUnknown:o.cancellationUnknown}:null,...targetAccess,...observedResponse,
  meaning:responseSource?'A response event was linked to the failed navigation. Current document binding remains unestablished.':'Reported command observation only; no confirmed frame/loader correlation or current cause. Matching unreachable URL is partial evidence, not proof.'};
}
export function downloadHandoff072(attempt,receipt){
 const observed=attempt?.commandObservation;
 const event=projectTransfer(receipt?.transfer,receipt?.response);
 const hasMatch=event&&['request-url-match','response-url-match'].includes(event.correlation);
 if(hasMatch&&attempt?.source!=='caller-supplied'&&attempt?.attemptId===receipt.attemptId&&
    ['attempt-only','document-correlated','document-mismatch','partial-error-frame-match',undefined].includes(attempt?.state)&&
    ['reported-error','completed'].includes(receipt.commandOutcome)&&hex(receipt.requestedUrlHash)&&iso(receipt.startedAtUTC)&&iso(receipt.finishedAtUTC)){
  return {state:'event-observed',completion:'unobserved',correlation:event.correlation,requestUrlHash:receipt.requestedUrlHash,
   startedAtUTC:receipt.startedAtUTC,observedAtUTC:receipt.finishedAtUTC,next:event.next};
 }
 if(observed?.downloadCandidate!==true||observed.resultEnvelopeReceived!==true||observed.commandErrorObserved!==true||
    !hex(receipt?.requestedUrlHash)||!iso(receipt.startedAtUTC)||!iso(receipt.finishedAtUTC))return null;
 return {state:'start-reported',completion:'unobserved',requestUrlHash:receipt.requestedUrlHash,
  startedAtUTC:receipt.startedAtUTC,observedAtUTC:receipt.finishedAtUTC,
  next:'Inspect the matching Chrome Downloads entry or an already armed observer. Use inspectFieldDownload069 with the expected absolute file path, size, format or hash. Reconcile before requesting again.'};
}
export function pdfHandoff072(attempt,receipt){
 const source=attempt?.recordedResponseSource??receipt?.response?.source??'goto-response';
 if(receipt?.response?.contentType!=='application/pdf'||!['goto-response','same-page-navigation-event'].includes(source)||
    !['attempt-only','document-correlated','document-mismatch','partial-error-frame-match',undefined].includes(attempt?.state)||
    !['reported-error','completed'].includes(receipt.commandOutcome)||attempt?.attemptId!==receipt.attemptId||
    !hex(receipt.requestedUrlHash)||!hex(receipt.response.urlHash)||!Number.isInteger(receipt.response.status)||
    receipt.response.status<200||receipt.response.status>=300)return null;
 if(attempt?.source==='caller-supplied')return null;
 return {state:'pdf-response-observed',source,scope:'original-attempt',requestUrlHash:receipt.requestedUrlHash,
  responseUrlHash:receipt.response.urlHash,contentType:'application/pdf',bytes:'unverified',
  method:'local.inspectBrowserArtifact',options:{kind:'pdf'},acquisition:'Prefer an authorized existing copy. For a permitted repeatable GET, downloadMediaAsset instead of opening the viewer. Check status, version, byte count and parser output.',automaticReplay:false,
  next:'Use an authorized local copy of the exact document. Check the original response URL and revision. With its SHA-256 as expectedSha256, use kind:pdf-text and a one-based page for embedded text. An unread page can require separate authorized OCR. Viewer text, filename and MIME alone are insufficient.'};
}
export function projectNavigationSourceChange072(value){
 const stage=dataProperty066(value,'stage');
 if(dataProperty066(value,'state')!=='source-changed'||!['native-tab-identity','isolated-navigation-timing','page-sample','final-identity'].includes(stage))return undefined;
 const history=dataProperty066(value,'attempt'),get=key=>dataProperty066(history,key);
 const state=get('state'),source=get('source');
 if(!['attempt-only','not-available','invalid','foreign-or-stale','request-mismatch'].includes(state)||!['local-navigation-receipt','caller-supplied'].includes(source))return undefined;
 const attempt={state,source};
 if(state==='attempt-only'){
  const id=get('attemptId'),command=get('commandOutcome'),status=get('recordedAttemptStatus'),snapshot=get('snapshotState'),hint=get('retryAfter');
  if(str(id))attempt.attemptId=id;
  if(navigationOutcomes072.includes(command))attempt.commandOutcome=command;
  if(status===null||Number.isInteger(status)&&status>=100&&status<=599)attempt.recordedAttemptStatus=status;
  if(navigationTargetStates072.includes(get('targetAccess')))attempt.targetAccess=get('targetAccess');
  if(get('recordedResponseSource')==='same-page-navigation-event'&&command==='reported-error'&&Number.isInteger(status)&&(status>=400&&status<=599||attempt.targetAccess==='provider-page-lost'&&status>=200&&status<=299))
   attempt.recordedResponseSource='same-page-navigation-event';
  const redirects=get('recordedRedirectCount');
  if(attempt.recordedResponseSource&&redirectCount072(redirects))attempt.recordedRedirectCount=redirects;
  const challengeHeader=get('challengeHeader'),headerState=dataProperty066(challengeHeader,'state');
  const headerSource=command==='completed'?'goto-response':attempt.recordedResponseSource;
  if(headerSource&&challengeHeaderStates072.includes(headerState)&&dataProperty066(challengeHeader,'source')===headerSource)
   attempt.challengeHeader={state:headerState,source:headerSource,scope:'original-attempt'};
  if(['recorded','unavailable'].includes(snapshot))attempt.snapshotState=snapshot;
  const waf=get('wafAction'),wafState=dataProperty066(waf,'state');
  if(headerSource&&validWafAction072(wafState,status)&&dataProperty066(waf,'source')===headerSource)
   attempt.wafAction={state:wafState,source:headerSource,scope:'original-attempt'};
  const warnings=projectNavigationWarnings072(get('metadataWarnings'));
  if(warnings.length)attempt.metadataWarnings=warnings;
  const raw=dataProperty066(hint,'raw'),truncated=dataProperty066(hint,'truncated')===true;
  const reference=dataProperty066(hint,'referenceAtUTC');
  if(typeof raw==='string'&&raw.length<=256)attempt.retryAfter=retryHint({retryAfter:raw,retryAfterTruncated:truncated},warnings,iso(reference)?reference:undefined);
  else if(hint===null)attempt.retryAfter=null;
  else if(status===429||status===503||warnings.some(w=>w.startsWith('response-headers-')))attempt.retryAfter=retryHint(null,warnings);
  const observation=get('commandObservation');
  if(observation!==undefined)attempt.commandObservation=projectCommandObservation072(observation)??null;
 }
 return {state:'source-changed',stage,attempt,meaning:'Current document correlation failed. The receipt describes the original attempt only.',
  nextSteps:[{method:'browser.observeContent',scope:'same-claimed-tab',reason:'Observe the current document with the expected URL and content predicate before considering a reload.'}]};
}
export function httpNavigationState072(status){
 return status===null?'unknown':status===401?'http-unauthorized':status===403?'http-forbidden':status===404?'http-not-found':status===429?'http-rate-limited':status>=500?'http-server-error':'http-response';
}
export function accessObservation072({page,status,attempt,hints=[],browserError=false}){
 const observed=[];
 if(browserError)observed.push({type:'browser-error-document',source:'cdp-main-frame'});
 if(page?.clientWarning===true)observed.push({type:'client-warning-candidate',source:'visible-warning-controls-and-certificate-text'});
 if(page?.verificationPageHint===true)observed.push({type:'verification-interstitial-candidate',source:'visible-status-corroborated-by-title-or-route',
  ...(typeof page.verificationLanguage==='string'&&/^[a-z]{2}$/.test(page.verificationLanguage)?{language:page.verificationLanguage}:{})});
 if(page?.widget===true)observed.push({type:'verification-widget-present',source:'visible-provider-frame',
  ...(Array.isArray(page.verificationProviders)?{providers:page.verificationProviders.filter(value=>['cloudflare-turnstile','google-recaptcha','hcaptcha','datadome'].includes(value)).slice(0,4)}:{})});
 if(status===401||status===403||status===429)observed.push({type:httpNavigationState072(status),source:'current-document-navigation-timing'});
 if(attempt?.challengeHeader?.state==='challenge')observed.push({type:'challenge-header',source:attempt.challengeHeader.source,scope:'original-attempt',binding:attempt.state});
 if(attempt?.wafAction)observed.push({type:'waf-verification-header',provider:'aws-waf',action:attempt.wafAction.state,source:attempt.wafAction.source,scope:'original-attempt',binding:attempt.state});
 const header=attempt?.challengeHeader?.state;
 const originalAttemptAccess={state:header==='challenge'||attempt?.wafAction?'challenge-observed':header==='absent'?'challenge-header-absent':'not-established',
  scope:'original-attempt',binding:attempt?.state??'unavailable'};
 const goalConflict=page?.goal?.state==='observed'&&(page.clientWarning===true||page.verificationPageHint===true);
 return {state:observed.find(signal=>signal.scope!=='original-attempt')?.type??'unknown',originalAttemptAccess,
  ...(goalConflict?{goalConflict:'target-observed-alongside-a-page-warning-candidate'}:{}),hints:[...hints,...observed],
  meaning:'Page signals are bounded observations. A widget alone does not establish a gate. Goto response headers describe the original attempt. Native warning UI is separate.'};
}

// The caller is responsible for the authenticity of supplied observations. Source labels describe their acquisition, not cryptographic proof.
export function assessNavigation072(input={}) {
 inspectData066(input,{maxBytes:16777216,maxNodes:200000,maxDepth:64});
 const {identity,tab,frame,page=null,requestedUrl=null,receipt=null,context=null,receiptSource='caller-supplied',currentResponse=null}=input;
 if(!identity || typeof identity.url!=='string' || typeof identity.document!=='string' || !frame || typeof frame.url!=='string') throw Error('Invalid navigation observations');
 const error=errFrame(frame), requestedHash=typeof requestedUrl==='string'?hashURL(requestedUrl):null, currentHash=hashURL(identity.url), mismatch=typeof requestedUrl==='string' && (requestedHash===null||currentHash===null||requestedHash!==currentHash);
 const outcome=error?'browser-error-document':identity.url==='about:blank'?'blank-document':'document-observed';
 const hints=[];
 if(page?.passwordInputs>0) hints.push({type:'password-input',source:'page-dom',meaning:'Possible login form; not proof of an access gate'});
 if(page?.frameElements>0) hints.push({type:'frame-elements',source:'page-dom',meaning:'Inspect child frames if relevant'});
 if(page?.bodyTextLength===0) hints.push({type:'no-sampled-body-text',source:'page-dom',meaning:'Bounded text-node sample is empty; may be blank, frameset, loading SPA, another representation, or incomplete'});
 const attempt=receiptAssessment(receipt,context,identity,frame,requestedUrl,receiptSource),timing=currentResponse?.state==='observed'&&currentResponse.document===identity.document&&currentResponse.url===identity.url?currentResponse.navigation:null;
 const status=!error&&Number.isInteger(timing?.responseStatus)&&timing.responseStatus>=100&&timing.responseStatus<=599?timing.responseStatus:null;
 const transport=httpNavigationState072(status);
 return {kind:'navigation-assessment072',version:1,navigationOutcome:{state:outcome,source:'cdp-main-frame',requestedUrlOrigin:origin(requestedUrl),documentUrlOrigin:origin(identity.url),requestedUrlMatchesDocument:requestedUrl===null?null:!mismatch,tabStatus:tab?.status??null,unreachableUrlOrigin:origin(frame.unreachableUrl),attempt,currentResponse:status===null?{state:'unavailable',reason:currentResponse?.state==='unavailable'?'isolated-navigation-timing-unavailable':'status-unavailable-or-source-mismatch'}:{state:'observed',source:'isolated-navigation-timing'},transport:{state:transport,status,source:status===null?'not-observed':'isolated-navigation-timing',scope:'Current main document navigation timing; not XHR, fetch, or proof of task content.',entryUrlOrigin:origin(timing?.name),meaning:'Zero or missing timing status is unknown. Recorded goto Retry-After applies to that attempt only; applicability to current document is unknown. No automatic retry.'},meaning:error?'Browser error document observed; specific cause and native UI unknown.':'Current document observed; this alone does not prove requested content loaded.'},contentGate:accessObservation072({page,status,attempt,hints,browserError:error}),taskPostcondition:page?.goal??{state:'not-checked'},next:error?['Inspect correlated evidence or native browser UI; do not infer the cause from an error document alone.']:mismatch?['Check redirects and intended destination; URL mismatch alone is not a failure.']:['Verify the actual task-specific content or postcondition.'],coverage:{nativeUI:'not-observed',httpStatus:status===null?'not-observed':'isolated-navigation-timing',navigationAttempt:attempt.state,networkErrors:'not-consulted',effectsDispatched:false}};
}
