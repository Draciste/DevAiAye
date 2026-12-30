import {inspectData066} from './data-boundary066.mjs';
// Scope is a capability of the provider, never inferred from closed:true.
// Accept older Page-only receipts as weaker evidence during upgrade.
export function pageOnly(result,scoped=false){
 const v=result?.verification;
 return scoped||result?.nativeTabClosure==='unverified'||result?.nativeCleanupState==='unverified'||
  v?.evidenceScope==='provider-page'||v?.state==='page-closure-observed'||typeof v?.scope==='string'&&v.scope.startsWith('Playwright Page');
}
export function normalizeClosure(result,scoped=false){
 const v=result?.verification;
 if(!v)return result;
 if(v.state==='absent-observed'&&(pageOnly(result,scoped)||v.evidenceScope!==undefined&&v.evidenceScope!=='native-tab'))
  return {...result,verification:{...v,state:'unknown',reason:'conflicting-evidence-scope'}};
 return result;
}
export function closureEvidence070(raw,{tabId,creationId,scoped=false,pairedNativeTabId}={}){
 const mismatch=creationId!==undefined&&raw.creationId!==undefined&&creationId!==raw.creationId||
  tabId!==undefined&&[raw.tabId,raw.verification?.tabId].some(id=>id!==undefined&&id!==tabId);
 if(mismatch)raw={closed:false,verification:{state:'unknown',reason:'identity-mismatch'},next:'Reconcile the original claim. Received evidence belongs to a different target.'};
 const result=normalizeClosure(raw,scoped);
 scoped=pageOnly(result,scoped);
 const verification=result.verification?.state;
 const w=result.tabWitness;
 const paired=scoped&&w?.basis==='paired-tab-witness'&&w.historical!==true&&Number.isSafeInteger(w.nativeTabId)&&w.nativeTabId>=0&&w.nativeTabId===pairedNativeTabId&&
  verification==='page-closure-observed'&&result.closed===true;
 const c=paired?w.childEvents:undefined;
 const childEvents=c&&Number.isInteger(c.opened)&&c.opened>=1&&c.opened<=64&&Number.isInteger(c.withoutRemoval)&&
  c.withoutRemoval>=0&&c.withoutRemoval<=c.opened&&typeof c.incomplete==='boolean'?
  {opened:c.opened,withoutRemoval:c.withoutRemoval,incomplete:c.incomplete,ownership:'unverified'}:null;
 const reviewChildren=childEvents&&(childEvents.withoutRemoval>0||childEvents.incomplete);
 const nativeTab=paired&&w.state==='removed'?'absent-observed':paired&&w.state==='present'?'present-observed':verification==='absent-observed'?'absent-observed':
  !scoped&&verification==='present'?'present-observed':'unverified';
 const providerPage=verification==='page-closure-observed'||scoped&&result.closed===true&&verification!=='present'?'closure-observed':
  scoped&&verification==='present'?'present-observed':'unverified';
 const labels={'already-closed':'skipped',accepted:'returned',pending:'pending',rejected:'failed',returned:'returned',sent:'sent'};
 const closeDispatch=Object.hasOwn(labels,result.closeRequest)?labels[result.closeRequest]:'unknown';
 const resolution=nativeTab==='absent-observed'?'native-tab-absent':nativeTab==='present-observed'?'native-tab-present':
  providerPage==='closure-observed'?'provider-page-closed-native-unverified':'closure-unverified';
 const skipNote=closeDispatch==='skipped'?'No close was sent because the provider Page had already disappeared. ':'';
 const next=skipNote+(reviewChildren?'Check possible child tabs separately. A shared opener does not establish ownership. ':'')+(paired&&w.state==='present'?'The paired native tab is still open. Inspect the original tab without replaying the close.':
  paired&&['replaced','conflict'].includes(w.state)?'Reconcile the original and any successor independently. No authority transfers to a replacement.':closeDispatch==='skipped'?'Check the exact native tab independently, especially after a PDF handoff. Do not retry by title or URL.':
   result.next??'Verify the original native tab independently. A PDF viewer can replace the provider Page. Keep a possible successor open unless its ownership and continuity are established.');
 const reference=Number.isSafeInteger(tabId)&&tabId>=0&&typeof creationId==='string'&&/^[a-zA-Z0-9_-]{1,96}$/.test(creationId)?
  {tabId,creationId,...(Number.isSafeInteger(pairedNativeTabId)&&pairedNativeTabId>=0?{pairedNativeTabId}:{}),
   historical:true,authority:'none',...(paired?{continuity:w.moved?'moved':['replaced','conflict'].includes(w.state)?w.state:'not-established'}:{}),
   ...(childEvents?{childEvents}:{})}:undefined;
 const needsReview=nativeTab!=='absent-observed'||w?.helper==='unverified'||!!reviewChildren;
 // Lead with the decision. Keep 'closed' in its historic scope for existing
 // callers. Neither that boolean nor the lease file is a native observation.
 const closureDecision={state:nativeTab==='present-observed'?'native-tab-present':needsReview?'review-required':'original-native-tab-absent',
  nativeClosed:nativeTab==='unverified'?null:nativeTab==='absent-observed',providerPage,nativeTab,
  group:'unverified',requiresReview:needsReview,automaticReplay:false,
  summary:nativeTab==='unverified'?(skipNote+'Native tab closure unverified. Check the original tab independently.'):
    nativeTab==='present-observed'?'Original native tab still present. Inspect before another action.':
    needsReview?'Original native tab absent. Related tabs need independent review.':'Original native tab absent. Group removal unverified.'};
 return {closureDecision,...Object.fromEntries(Object.entries(result).filter(([k])=>k!=='closureDecision')),resolution,...(reference?{reconciliationReference:reference}:{}),cleanupSummary:{providerPage,nativeTab,closeDispatch,group:'unverified',
  next:nativeTab==='absent-observed'&&!reviewChildren?'Verify the original group separately.':next},...(paired?{nativeTabClosure:nativeTab,providerNativeTabClosure:'unverified'}:{}),providerPageClosed:providerPage==='unverified'?null:providerPage==='closure-observed',
  closeDispatch,closureAttribution:closeDispatch==='skipped'?'already-closed-before-dispatch':'causation-unverified',
  groupVerification:'Check the original group separately using a complete native inventory in the same profile. A closed Page does not establish group removal.',
  closedScope:scoped?'provider-page':'native-tab',nativeClosureVerified:nativeTab==='absent-observed',nativeTabState:nativeTab,groupState:'unverified',basis:paired?'paired-tab-witness':scoped?'provider-page':nativeTab==='unverified'?'unknown':'native-tab',
  reportedAtUTC:new Date().toISOString(),automaticReplay:false,
  ...(nativeTab!=='absent-observed'||reviewChildren?{next}:w?.helper==='unverified'?{next:'Independently verify cleanup of the observer control Page.'}:{}),nativeCleanupState:nativeTab,nativeReconciliationRequired:needsReview,
  ...(providerPage!=='unverified'?{providerClosed:providerPage==='closure-observed'}:{}),
  closureEvidence:{nativeTab,providerPage,group:'unverified',
  ...(result.closeRequest==='already-closed'?{providerCloseDispatch:'not-dispatched-page-already-closed'}:{}),
  outcome:resolution,
  ...(tabId!==undefined?{tabId}:{}),...(creationId?{creationId}:{}),
  ...(nativeTab==='unverified'?{next}:{} )}};
}
export const ownedLifecycle070Schemas={verifyOwnedTabClosure070:{type:'object',additionalProperties:false,required:['creationId'],properties:{creationId:{type:'string',pattern:'^[A-Za-z0-9_-]{1,96}$'}}}};
export const ownedLifecycle070Methods={
 async verifyOwnedTabClosure070(o={}){
  inspectData066(o,{maxBytes:1024,maxNodes:8,maxDepth:2,phase:'input'});
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>k!=='creationId')||typeof o.creationId!=='string'||!/^[A-Za-z0-9_-]{1,96}$/.test(o.creationId))throw Error('Original creation ID required; arbitrary historical tab IDs are not accepted');
  const result=await this.bridgeCall('tab.verifyCreatedClosed',{creationId:o.creationId});
  return closureEvidence070(result,{tabId:result.verification?.tabId,creationId:o.creationId});
 }
};
