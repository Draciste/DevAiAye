import {projectWatchIdentity} from './watch-identity.mjs';
import {sliceUTF16} from './utf16-slice.mjs';
import {types} from 'node:util';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {dataProperty066,inspectData066} from './data-boundary066.mjs';

const SOURCE_EVENTS = {
 console: ['Runtime.consoleAPICalled'], exceptions: ['Runtime.exceptionThrown'],
 network: ['Network.loadingFailed'], log: ['Log.entryAdded'], audit: ['Audits.issueAdded']
};
const SOURCE_DOMAINS = {console:'Runtime', exceptions:'Runtime', network:'Network', log:'Log', audit:'Audits'};
const DEFAULT_SOURCES = ['console','exceptions','network','log'];
const networkPolicySignals=new Set(['csp','mixed-content','origin','integrity','inspector','subresource-filter','content-type']);
const auditPolicySignals=new Map([
 ['BlockedByResponseIssue','response-policy'],['CorsIssue','cors'],
 ['SRIMessageSignatureIssue','integrity'],['UnencodedDigestIssue','integrity'],
 ['PermissionElementIssue','permission-element'],['SelectivePermissionsInterventionIssue','permission-intervention']
]);
export function browserPolicySignal108(event){
 const get=dataProperty066,params=get(event,'params'),method=get(event,'method');
 if(method==='Network.loadingFailed'){
  const reason=get(params,'blockedReason');
  if(networkPolicySignals.has(reason))return {rule:reason,disposition:'blocked-reported',source:'Network.loadingFailed'};
 }
 if(method==='Audits.issueAdded'){
  const issue=get(params,'issue'),type=get(issue,'code'),details=get(issue,'details');
  if(type==='MixedContentIssue'){
   const state=get(get(details,'mixedContentIssueDetails'),'resolutionStatus');
   const disposition={MixedContentBlocked:'blocked-reported',MixedContentAutomaticallyUpgraded:'upgraded-reported',MixedContentWarning:'warning-reported'};
   return {rule:'mixed-content',disposition:typeof state==='string'&&Object.hasOwn(disposition,state)?disposition[state]:'issue-reported',source:method};
  }
  if(type==='ContentSecurityPolicyIssue'){
   const reportOnly=get(get(details,'contentSecurityPolicyIssueDetails'),'isReportOnly');
   return {rule:'csp',disposition:reportOnly===true?'report-only':reportOnly===false?'enforced-policy-reported':'issue-reported',source:method};
  }
  if(auditPolicySignals.has(type))return {rule:auditPolicySignals.get(type),disposition:'issue-reported',source:method};
 }
 return null;
}
function cleanText(v) {
 if (typeof v !== 'string') return undefined;
 return v.replace(/\b(?:https?|wss?):\/\/[^\s"'<>]+/gi, s => {
  try { const u = new URL(s); u.username=''; u.password=''; u.search=''; u.hash=''; return u.href; } catch { return '[url]'; }
 }).replace(/\b(?:authorization|cookie|set-cookie)\s*[:=]\s*[^\r\n]*/gi,'[redacted]').replace(/\bBearer\s+\S+/gi,'Bearer [redacted]');
}
function compact(e) {
 const p=e.params || {}, x=p.exceptionDetails || {}, l=p.entry || {};
 const record={seq:e.seq,at:e.at,method:e.method,source:e.source};
 let clipped=false;
 const short=(value,limit=500)=>{
  if(typeof value!=='string')return undefined;
  const text=sliceUTF16(value,0,limit);
  if(text.length<value.length)clipped=true;
  return text;
 };
 const clean=value=>short(cleanText(short(value,4096)));
 const args=Array.isArray(p.args)?p.args:[];
 if(e.method==='Runtime.consoleAPICalled') {
  record.type=short(p.type,80);
  const parts=args.slice(0,8).map(a=>clean(['string','number','boolean'].includes(typeof a?.value)?String(a.value):a?.description));
  record.text=short(parts.filter(Boolean).join(' '));
 }
 else if(e.method==='Runtime.exceptionThrown') { record.text=clean(x.text); record.url=clean(x.url); record.line=x.lineNumber; record.column=x.columnNumber; }
 else if(e.method==='Network.loadingFailed') { record.type=short(p.type,80); record.errorText=clean(p.errorText); record.canceled=p.canceled; record.blockedReason=short(p.blockedReason,80); }
 else if(e.method==='Log.entryAdded') { record.level=short(l.level,80); record.category=short(l.source,80); record.text=clean(l.text); record.url=clean(l.url); record.line=l.lineNumber; }
 else if(e.method==='Audits.issueAdded') record.code=short(p.issue?.code,120);
 const policySignal=browserPolicySignal108(e);
 if(policySignal)record.policySignal=policySignal;
 let large=false;
 try{inspectData066(p,{maxBytes:500,maxNodes:64,maxDepth:8,phase:'output'});}catch{large=true;}
 record.summaryTruncated = clipped || args.length>8 || large;
 return record;
}
function validSources(sources) {
 return Array.isArray(sources) && sources.length > 0 && sources.length <= Object.keys(SOURCE_EVENTS).length &&
  new Set(sources).size === sources.length && [...sources].every(s=>typeof s==='string'&&Object.hasOwn(SOURCE_EVENTS,s));
}
function validateHandle(handle) {
 const {kind,tabId,watch,sources}=handle??{};
 if(kind!=='diagnostics'||!Number.isSafeInteger(tabId)||tabId<0||!watch||typeof watch!=='object'||
   Array.isArray(watch)||!validSources(sources))throw new Error('Invalid diagnostics handle');
 const identity=projectWatchIdentity(watch);
 if(!identity||identity.claimTabId!==undefined&&identity.claimTabId!==tabId)
  throw new Error('Invalid diagnostics watch identity');
 return {tabId,watch:identity,sources:[...sources]};
}
function checkWatchPage(page,{tabId,sources}) {
 if(page?.closed===true&&page.reset===true&&page.tabId===undefined&&Array.isArray(page.entries)&&page.entries.length===0)
  return 'reset-unverified';
 const events=new Set(sources.flatMap(s=>SOURCE_EVENTS[s]));
 if(page?.reset!==false||page.tabId!==tabId||!Array.isArray(page.entries)||
   page.entries.some(event=>event?.source?.tabId!==tabId||!events.has(event.method))){
  throw Object.assign(Error('Diagnostics watch results do not match the requested tab and event categories'),{
   code:'DIAGNOSTICS_SOURCE_MISMATCH'
  });
 }
 return 'observed';
}

const errorCode=value=>typeof value==='string'&&/^[A-Z][A-Z0-9_]{0,127}$/.test(value)?value:null;
const identityToken=value=>typeof value==='string'&&/^[\w.:-]{1,512}$/.test(value);
const enableCommands=new Set(Object.values(SOURCE_DOMAINS).map(domain=>domain+'.enable'));
const observerEnableCommands={
 openNetworkTrace:'Network.enable',openRealtime:'Network.enable',prepareDownload:'Page.enable',armDialog:'Page.enable',openWebAudioGraph:'WebAudio.enable'
};
const focusWatchKeys=['tabs','windows'];
const watchCleanupStates=['closed','reset-unverified','unconfirmed'];

function projectWatchRecovery(raw) {
 const get=dataProperty066;
 const expiresAt=get(raw,'expiresAt'),watch=projectWatchIdentity(get(raw,'recoveryHandle'));
 return {errorCode:errorCode(get(raw,'errorCode')),
  ...(Number.isSafeInteger(expiresAt)&&expiresAt>=0?{expiresAt}:{}),
  ...(watch?{recoveryHandle:watch,recoveryMethod:'closeWatch'}:{})};
}

export function projectFocusWatchCleanup(raw) {
 const watches={};
 for(const key of focusWatchKeys){
  const receipt=dataProperty066(raw,key),state=dataProperty066(receipt,'state');
  if(watchCleanupStates.includes(state))watches[key]={state,...(state==='closed'?{}:projectWatchRecovery(receipt))};
 }
 const states=Object.values(watches).map(receipt=>receipt.state);
 if(!states.length)return;
 const state=states.includes('unconfirmed')?'unconfirmed':states.includes('reset-unverified')?'reset-unverified':'closed';
 return {state,watches};
}

export function unverifiedFocusRelease(watches, error) {
 const code=errorCode(dataProperty066(error,'code',{inherit:true}));
 const watchReceipts={};
 for(const key of focusWatchKeys){
  const handle=projectWatchIdentity(dataProperty066(watches,key));
  if(handle)watchReceipts[key]={state:'unconfirmed',errorCode:code,recoveryHandle:handle,recoveryMethod:'closeWatch'};
 }
 return {state:'unverified',...(code?{code}:{}),...(Object.keys(watchReceipts).length?{watches:watchReceipts}:{})};
}

// Keep the primary error intact and record cleanup separately. Normal browser
// errors are extensible, but cleanup must not mask frozen errors or bare throws.
function withCleanup(error,key,receipt) {
 if(types.isNativeError(error)&&!types.isProxy(error)){
  try{return Object.defineProperty(error,key,{value:receipt,writable:true,configurable:true,enumerable:true});}catch{}
 }
 const get=key=>dataProperty066(error,key,{inherit:true});
 const message=typeof error==='string'?error:get('message');
 return Object.assign(Error(typeof message==='string'?message:'Browser diagnostics operation failed',{cause:error}),
  {code:get('code'),phase:get('phase'),diagnostic:get('diagnostic'),dispatch:get('dispatch'),
   effectUnknown:get('effectUnknown'),commandObservation:get('commandObservation'),[key]:receipt});
}

// Project only reconciliation fields. In particular the handle never includes
// provider payload, transport credentials, or a second observer's identity.
export function projectDiagnosticsCleanup(raw) {
 const get=dataProperty066,state=get(raw,'state'),stage=get(raw,'stage'),tabId=get(raw,'tabId'),command=get(raw,'command'),observer=get(raw,'observer');
 if(!Number.isSafeInteger(tabId)||tabId<0)return;
 if(observer==='acquireFocusLease'){
  if(!['watch-open','watch-verification'].includes(stage))return;
  const result=projectFocusWatchCleanup(get(raw,'watches'));
  if(result)return {stage,tabId,observer,...result};
  return;
 }
 const watchOnly=typeof observer==='string'&&Object.hasOwn(observerEnableCommands,observer);
 if(observer!==undefined&&!watchOnly)return;
 const validStage=stage==='handle-persistence'||
  stage==='domain-enable'&&(watchOnly?command===observerEnableCommands[observer]:enableCommands.has(command))||
  stage==='watch-verification'&&['openNetworkTrace','openWebAudioGraph'].includes(observer)||stage==='popup-setup'&&observer==='prepareDownload';
 if(!validStage||!watchCleanupStates.includes(state))return;
 const receipt={stage,tabId,state,...(watchOnly?{observer}:{}),...(stage==='domain-enable'?{command}:{})};
 const enabled=get(raw,'confirmedEnableCommands');
 if(!watchOnly&&stage==='domain-enable'&&Array.isArray(enabled)){
  const confirmed=[];
  for(let i=0;i<Math.min(get(enabled,'length')??0,enableCommands.size);i++){
   const item=get(enabled,i);if(enableCommands.has(item)&&item!==command&&!confirmed.includes(item))confirmed.push(item);
  }
  receipt.confirmedEnableCommands=confirmed;
  receipt.cleanupScope='observer-watch';
  receipt.domainStateAfterCleanup='not-observed';
 }
 if(state==='closed')return receipt;
 if(watchOnly)return {...receipt,...projectWatchRecovery(raw)};
 receipt.errorCode=errorCode(get(raw,'errorCode'));
 const expiresAt=get(raw,'expiresAt');
 if(Number.isSafeInteger(expiresAt)&&expiresAt>=0)receipt.expiresAt=expiresAt;
 const handle=get(raw,'recoveryHandle');
 const watch=projectWatchIdentity(get(handle,'watch')),sources=get(handle,'sources');
 if(get(handle,'kind')==='diagnostics'&&get(handle,'tabId')===tabId&&watch){
  const length=get(sources,'length');
  if(Number.isInteger(length)&&length>0&&length<=Object.keys(SOURCE_EVENTS).length&&Array.isArray(sources)){
   const selected=Array.from({length},(_,i)=>get(sources,String(i)));
   if(validSources(selected))receipt.recoveryHandle={kind:'diagnostics',tabId,watch,sources:selected};
  }
 }
 return receipt;
}

export function projectPerformanceCleanup(raw) {
 const get=dataProperty066,state=get(raw,'state'),tabId=get(raw,'tabId'),command=get(raw,'command');
 if(state!=='unconfirmed'||!Number.isSafeInteger(tabId)||tabId<0)return;
 const code=errorCode(get(raw,'errorCode'));
 if(command==='Performance.disable')return {state,tabId,command,errorCode:code};
 if(command!=='Performance.enable'||get(raw,'stage')!=='domain-enable')return;
 const receipt={state,tabId,command,errorCode:code,stage:'domain-enable',domainState:'possibly-enabled',cleanupAttempted:false};
 for(const key of ['session','connectionDocument','claimGeneration']){
  const value=get(raw,key);if(identityToken(value))receipt[key]=value;
 }
 return receipt;
}

export async function closeWatchOutcome(close) {
 try{
  const result=await close();
  if(dataProperty066(result,'closed')===true){
   const reset=dataProperty066(result,'reset');
   if(typeof reset==='boolean')return {state:reset?'reset-unverified':'closed',settlement:'fulfilled'};
  }
  return {state:'unconfirmed',settlement:'fulfilled'};
 }catch(e){return {state:'unconfirmed',settlement:'rejected',errorCode:dataProperty066(e,'code',{inherit:true})};}
}

export function withDiagnosticsCleanup(error,details) {
 const receipt=projectDiagnosticsCleanup(details);
 return receipt?withCleanup(error,'diagnosticsCleanup',receipt):error;
}

async function setupFailure(error,details,close) {
 return withDiagnosticsCleanup(error,{...details,...await closeWatchOutcome(close)});
}

export function diagnosticsSetupFailure(error,{handle,expiresAt},stage,close,command,confirmedEnableCommands) {
 return setupFailure(error,{stage,tabId:handle.tabId,command,confirmedEnableCommands,recoveryHandle:handle,expiresAt},close);
}

export function watchSetupFailure(error,{observer,tabId,watch,expiresAt,stage='domain-enable'},close) {
 return setupFailure(error,{stage,observer,tabId,command:observerEnableCommands[observer],recoveryHandle:watch,expiresAt},close);
}

async function samplePerformance(client,tabId,managed,options) {
 const r=await client.cdp(tabId,'Performance.getMetrics',{},options);
 return {available:Array.isArray(r?.metrics)&&r.metrics.length>0,metrics:r?.metrics||[],managed};
}

export const diagnosticsMethods = {
 async openDiagnostics(tabId,{sources=DEFAULT_SOURCES,capacity=256,maxBytes=1048576,ttlMs=900000}={}) {
  if (!validSources(sources)) throw Object.assign(new Error('Invalid diagnostics sources; allowed categories: '+Object.keys(SOURCE_EVENTS).join(', ')+'; pageerror/requestfailed are event names, not categories. See catalog --method browser.openDiagnostics.'),{code:'DIAGNOSTICS_SOURCES_INVALID',dispatch:'not-attempted',effectUnknown:false,allowedSources:Object.keys(SOURCE_EVENTS)});
  sources=[...sources];
  const w=await this.watch(tabId,sources.flatMap(s=>SOURCE_EVENTS[s]),{capacity,maxBytes,ttlMs});
  const result={handle:{kind:'diagnostics',tabId,watch:w.handle,sources},expiresAt:w.expiresAt,capacity:w.capacity,maxBytes:w.maxBytes};
  const confirmedEnableCommands=[];
  for(const domain of new Set(sources.map(s=>SOURCE_DOMAINS[s]))){
   const command=domain+'.enable';
   try{await this.cdp(tabId,command);confirmedEnableCommands.push(command);}
   catch(e){throw await diagnosticsSetupFailure(e,result,'domain-enable',()=>this.closeWatch(w.handle),command,confirmedEnableCommands);}
  }
  return result;
 },
 async readDiagnostics(handle,{mode='compact',after=0,limit=128}={}) {
  const source=validateHandle(handle); if(!['compact','full'].includes(mode)) throw new Error('Invalid diagnostics mode');
  const r=await this.readWatch(source.watch,{after,limit});
  const tabBinding=checkWatchPage(r,source);
  // A reset only carries the requested tab for the existing reader contract.
  const policySignals=new Map();
  for(const entry of r.entries){
   const signal=browserPolicySignal108(entry);
   if(signal){
    const key=signal.source+':'+signal.rule+':'+signal.disposition;
    if(policySignals.has(key))policySignals.get(key).count++;
    else policySignals.set(key,{...signal,count:1});
   }
  }
  return {...r,tabId:r.tabId??source.tabId,tabBinding,sources:source.sources,mode,entries:mode==='full'?r.entries:r.entries.map(compact),
   policyFeedback:{state:tabBinding==='reset-unverified'?'source-reset-unverified':policySignals.size?'signals-observed':'no-signal-in-returned-events',
    signals:[...policySignals.values()],scope:'Returned events for this diagnostic page',intent:'unverified',
    ...(policySignals.size?{next:'Compare policy disposition with the current source, caller goal and independent effect receipts.'}:{})},
   privacy:mode==='full'?'Raw events may contain sensitive page data':'Best-effort redaction; text may still contain sensitive data'};
 },
 async closeDiagnostics(handle) {
  const source=validateHandle(handle);
  const page=await this.readWatch(source.watch,{after:0,limit:1});
  if(checkWatchPage(page,source)==='reset-unverified')return page;
  return this.closeWatch(source.watch);
 },
 async performanceSnapshot(tabId,{manageDomain=false}={}) {
  if(typeof manageDomain!=='boolean') throw new Error('Invalid manageDomain');
  if(manageDomain && !this.leases.get(tabId)?.owned) throw new Error('Performance domain management requires a task-owned tab');
  this.warn('Performance metrics sampling has overhead; values are not an elapsed benchmark.');
  if(!manageDomain)return samplePerformance(this,tabId,false);
  const guard=originalClaimGuard083(this,tabId,{requireOwned:true}),options={admissionGuard:guard.check};
  try{await this.cdp(tabId,'Performance.enable',{},options);}
  catch(e){
   const get=key=>dataProperty066(e,key,{inherit:true}),dispatch=get('dispatch'),effectUnknown=get('effectUnknown');
   if(['not-attempted','not-dispatched'].includes(dispatch)||effectUnknown===false||
      (effectUnknown!==true&&dispatch!=='attempted-effect-unknown'))throw e;
   const receipt=projectPerformanceCleanup({state:'unconfirmed',tabId,stage:'domain-enable',command:'Performance.enable',
    errorCode:get('code'),session:guard.session,connectionDocument:guard.connection,claimGeneration:guard.generation});
   throw withCleanup(e,'performanceCleanup',receipt);
  }
  let snapshot,primaryError,readFailed=false;
  try{snapshot=await samplePerformance(this,tabId,true,options);}
  catch(e){primaryError=e;readFailed=true;}
  try{await this.cdp(tabId,'Performance.disable',{},options);}
  catch(e){
   const performanceCleanup=projectPerformanceCleanup({state:'unconfirmed',tabId,command:'Performance.disable',errorCode:dataProperty066(e,'code',{inherit:true})});
   if(readFailed)throw withCleanup(primaryError,'performanceCleanup',performanceCleanup);
   return {...snapshot,performanceCleanup};
  }
  if(readFailed)throw primaryError;
  return snapshot;
 }
};

