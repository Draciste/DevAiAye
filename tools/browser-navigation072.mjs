import {assessNavigation072,downloadHandoff072,pdfHandoff072,receiptAssessment,accessObservation072,httpNavigationState072} from './navigation-assessment072.mjs';
import {readBoundedJSON} from './bounded-json.mjs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {inspectData066} from './data-boundary066.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {sampleNavigationPage072} from './navigation-page-sample072.mjs';
import {verificationSignals107} from './verification-signals107.mjs';
import {scriptValue} from './script-data.mjs';
const goalSelectorSchema={type:'string',minLength:1,maxLength:1024,pattern:'\\S'};
const validGoalSelector=value=>typeof value==='string'&&!!value.trim()&&value.length<=1024;
export const navigationStatus072Schema={type:'object',additionalProperties:false,properties:{requestedUrl:{type:['string','null'],maxLength:8192},includePage:{type:'boolean'},goalSelector:goalSelectorSchema,goalShadowPath:{type:'array',minItems:1,maxItems:8,items:goalSelectorSchema,description:'Ordered CSS host selectors from the main document through open shadow roots. Requires goalSelector.'},full:{type:'boolean'},maxBytes:{type:'integer',minimum:1024,maximum:16777216},receipt:{type:['object','null'],description:'Caller-supplied assertion; omitted loads current local receipt'}},dependencies:{goalShadowPath:['goalSelector']}};
const same=(a,b)=>a?.url===b?.url&&a?.document===b?.document;
const identityAvailable=value=>typeof value?.url==='string'&&typeof value?.document==='string'&&value.document.length>0;
const frameAvailable=value=>typeof value?.id==='string'&&typeof value?.loaderId==='string'&&typeof value?.url==='string';
export const navigation072Methods={
 async navigationStatus072(tabId,options={}){
  inspectData066(options,{maxBytes:16777216,maxNodes:200000,maxDepth:64});
  if(!Number.isSafeInteger(tabId)||tabId<0||!options||typeof options!=='object'||Array.isArray(options))throw Error('Invalid navigation request');
  for(const k of Object.keys(options))if(!Object.hasOwn(navigationStatus072Schema.properties,k))throw Error('Unknown navigation option: '+k);
  const {requestedUrl=null,goalSelector,goalShadowPath,includePage=goalSelector!==undefined,full=false,maxBytes=1048576}=options;
  if(goalSelector!==undefined&&(!validGoalSelector(goalSelector)||!includePage))throw Error('Invalid navigation goal selector');
  if(goalShadowPath!==undefined&&(goalSelector===undefined||!Array.isArray(goalShadowPath)||goalShadowPath.length<1||goalShadowPath.length>8||!goalShadowPath.every(validGoalSelector)))throw Error('Invalid navigation goal shadow path');
  if(requestedUrl!==null&&(typeof requestedUrl!=='string'||requestedUrl.length>8192||requestedUrl.length===0))throw Error('Invalid requestedUrl');
  if(typeof includePage!=='boolean'||typeof full!=='boolean')throw Error('Invalid navigation option');
  if(!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>16777216)throw Error('Invalid maxBytes');
  if(full)this.warn('Navigation full output includes original URLs and native metadata, which may contain sensitive information; no network trace will be started.');
  const lease=this.leases?.get(tabId),session=this.session;if(!lease?.connectionDocument||typeof session!=='string')throw Error('Active claimed tab and session required');
  const guard=originalClaimGuard083(this,tabId);
  const withGoalCoverage=(result,page)=>{
   if(goalSelector===undefined)return result;
   result.coverage.goal={state:page?.goal?'sampled':'unavailable',scope:goalShadowPath?'selected-open-shadow-root':'main-document-light-dom',
    visibility:'positive-layout-box-and-css-visibility',viewportIntersection:'not-checked',childFrames:'not-checked'};
   if(page?.goal?.state==='not-observed'&&!goalShadowPath)result.next.push('If the target may be inside an open shadow root or a child frame, use a selected goalShadowPath, or frameSummary and readFrame050 for that frame.');
   return result;
  };
  let receipt=null,receiptSource='local-navigation-receipt',receiptRead='not-available';
  if(Object.hasOwn(options,'receipt')){receipt=options.receipt;receiptSource='caller-supplied';if(receipt!==null&&(typeof receipt!=='object'||Array.isArray(receipt)))throw Error('Invalid receipt option');if(receipt!==null)inspectData066(receipt,{maxBytes:1048576,maxNodes:200000,maxDepth:64});receiptRead=receipt===null?'not-provided':'provided';}
  else if(typeof this.dir==='string'){try{receipt=await readBoundedJSON(path.join(this.dir,'navigation-'+tabId+'.json'),{maxBytes:1048576});receiptRead='read';}catch(e){receiptRead=e?.code==='ENOENT'?'not-available':'unreadable-or-invalid';}}
  const context={session,tabId,connectionDocument:guard.connection,attemptId:lease.creationId};
  const sourceChanged=(stage,message)=>{
   guard.check();
   throw Object.assign(Error(message),{code:'NAVIGATION_SOURCE_CHANGED',tabId,dispatch:'not-attempted',effectUnknown:false,
    navigationSourceChange:{state:'source-changed',stage,attempt:receiptAssessment(receipt,context,null,null,requestedUrl,receiptSource)}});
  };
  const fallback=(identity,sensor,page=null)=>{
   guard.check();
   const attempt=receiptAssessment(receipt,context,identity,null,requestedUrl,receiptSource);
   const download=downloadHandoff072(attempt,receipt);
   const pdf=pdfHandoff072(attempt,receipt);
   const status=Number.isInteger(page?.status)&&page.status>=100&&page.status<=599?page.status:null;
   const priorStatus=attempt.recordedAttemptStatus;
   const originalTransport=Number.isInteger(priorStatus)?{state:httpNavigationState072(priorStatus),status:priorStatus,
    scope:'original-attempt',source:attempt.recordedResponseSource??'goto-response',currentApplicability:'unverified'}:null;
   const result={kind:'navigation-assessment072',version:1,
    navigationOutcome:{state:identity?(identity.url==='about:blank'?'blank-document':'document-observed'):'current-document-unavailable',
     ...(attempt.targetAccess==='provider-page-lost'?{resolution:'provider-page-lost',originalDocumentReadable:false,nativeTabState:'unverified',groupState:'unverified',automaticReplay:false,basis:'original-navigation'}:{}),
    source:identity?'scoped-playwright-page':sensor?'current-observation-unavailable':'saved-navigation-attempt',attempt,download,...(pdf?{documentHandoff:pdf}:{}),
     transport:{state:httpNavigationState072(status),status,source:status===null?'native-observation-unavailable':'scoped-page-navigation-timing'},
     ...(originalTransport?{originalTransport}:{})},
    contentGate:accessObservation072({page,status,attempt}),taskPostcondition:page?.goal??{state:'not-checked'},
    next:[...(download?[download.next]:[]),...(pdf?[pdf.next]:[]),attempt.targetAccess==='provider-page-lost'?
     'The provider lost the original Playwright Page. The recorded response is scoped to the prior attempt. Native tab state and task success are unverified.':
     'Inspect the current scoped page on the same tab if available; the receipt describes only the original attempt.'],
    coverage:{receiptRead,nativeUI:'not-observed',httpStatus:status===null?'not-observed':'scoped-page-navigation-timing',navigationAttempt:attempt.state,networkErrors:'not-consulted',
     pageSample:page?(page.textSampleComplete?'observed':'partial'):includePage?(sensor?'unavailable':'not-collected-on-scoped-route'):'not-requested',...(sensor?{currentObservation:{state:'unavailable',sensor}}:{}),effectsDispatched:false},
    source:{tabId,session,connectionDocument:guard.connection,document:identity?.document??null,frameId:null,loaderId:null}};
   if(full){inspectData066({identity,receipt,requestedUrl,page},{maxBytes,maxNodes:200000,maxDepth:64,phase:'output'});result.raw={identity,receipt,requestedUrl,page};}
   return withGoalCoverage(result,page);
  };
  const readPageSample=async()=>{
   const code=await this.targetCode(tabId,`return target.evaluate(input=>(${sampleNavigationPage072.toString()})(input,(${verificationSignals107.toString()})()),${scriptValue({goal:goalSelector??null,shadowPath:goalShadowPath??[]})});`);
   const sample=await this.run(code,{admissionGuard:guard.check});
   inspectData066(sample,{maxBytes:32768,maxNodes:512,maxDepth:8,phase:'output'});
   return sample;
  };
  let binding;
  try{binding=await this.pageProviderBinding092?.();}catch{return fallback(null,'provider-binding');}
  guard.check();
  if(binding===guard.connection){
   let identity=null;
   try{const observed=await this.identity(tabId);if(identityAvailable(observed))identity=observed;}catch{}
   if(!identity||!includePage)return fallback(identity,identity?null:'initial-identity');
   let page;
   try{page=await readPageSample();}catch{return fallback(identity,'page-sample');}
   guard.check();
   if(!identityAvailable(page?.before)||!identityAvailable(page?.after))return fallback(identity,'page-sample');
   if(!same(identity,page.before)||!same(identity,page.after))sourceChanged('page-sample','Document changed during scoped page observation');
   return fallback(identity,null,page);
  }
  let before,tab,tree;
  try{before=await this.identity(tabId);}catch{return fallback(null,'initial-identity');}
  if(!identityAvailable(before))return fallback(null,'initial-identity');
  guard.check();
  try{tab=await this.nativeCall('tabs.get',[tabId],{mode:'promise',expectedConnectionDocument:guard.connection});}catch{return fallback(null,'native-tab');}
  if(tab?.id!==tabId)sourceChanged('native-tab-identity','Native tab identity mismatch');
  guard.check();
  try{tree=await this.cdp(tabId,'Page.getFrameTree');}catch{return fallback(null,'initial-frame-tree');}
  const frame=tree?.frameTree?.frame;
  if(!frameAvailable(frame))return fallback(null,'initial-frame-tree');
  let currentResponse={state:'unavailable',reason:'isolated-navigation-timing-unavailable'},timingRaw=null;
  try{
   const world=await this.cdp(tabId,'Page.createIsolatedWorld',{frameId:frame.id,worldName:'devaiaye-navigation072-'+createHash('sha256').update(session).digest('hex').slice(0,16),grantUniveralAccess:false});
   inspectData066(world,{maxBytes:8192,maxNodes:100,maxDepth:8});
   if(!Number.isSafeInteger(world?.executionContextId))throw Error('Isolated world unavailable');
   const timing=await this.cdp(tabId,'Runtime.evaluate',{contextId:world.executionContextId,returnByValue:true,expression:"(()=>{const n=performance.getEntriesByType('navigation')[0];return {document:String(performance.timeOrigin),url:location.href,navigation:n?{name:n.name,responseStatus:typeof n.responseStatus==='number'?n.responseStatus:null}:null};})()"});
   inspectData066(timing,{maxBytes:32768,maxNodes:100,maxDepth:12});
   const value=timing?.result?.value;
   if(timing?.exceptionDetails||!value||typeof value.document!=='string'||typeof value.url!=='string'||value.document.length>1024||value.url.length>8192||!(value.navigation===null||value.navigation&&typeof value.navigation==='object'&&!Array.isArray(value.navigation)&&typeof value.navigation.name==='string'&&value.navigation.name.length<=8192&&(value.navigation.responseStatus===null||Number.isInteger(value.navigation.responseStatus))))throw Error('Invalid isolated timing result');
   timingRaw=value;
   currentResponse={state:'observed',document:value.document,url:value.url,navigation:value.navigation};
  }catch{currentResponse={state:'unavailable',reason:'isolated-navigation-timing-unavailable'};}
  guard.check();
  if(currentResponse.state==='observed'&&(currentResponse.document!==before.document||currentResponse.url!==before.url))sourceChanged('isolated-navigation-timing','Navigation source changed during isolated timing observation');
  let page=null;
  if(includePage){
   try{page=await readPageSample();}catch{return fallback(null,'page-sample');}
   if(typeof page?.document!=='string')return fallback(null,'page-sample');
   if(!same(before,page.before)||!same(before,page.after))sourceChanged('page-sample','Document changed during page observation');
  }
  guard.check();
  let treeAfter,after;
  try{treeAfter=await this.cdp(tabId,'Page.getFrameTree');}catch{return fallback(null,'final-frame-tree');}
  const f=treeAfter?.frameTree?.frame;
  if(!frameAvailable(f))return fallback(null,'final-frame-tree');
  guard.check();
  try{after=await this.identity(tabId);}catch{return fallback(null,'final-identity');}
  if(!identityAvailable(after))return fallback(null,'final-identity');
  guard.check();
  if(!same(before,after)||f.id!==frame.id||f.loaderId!==frame.loaderId||f.url!==frame.url)sourceChanged('final-identity','Navigation source changed during observation');
  const result=assessNavigation072({identity:before,tab,frame,page,requestedUrl,receipt,receiptSource,currentResponse,context});
  const download=downloadHandoff072(result.navigationOutcome.attempt,receipt);
  if(download){result.navigationOutcome.download=download;result.next.unshift(download.next);}
  const pdf=pdfHandoff072(result.navigationOutcome.attempt,receipt);
  if(pdf){result.navigationOutcome.documentHandoff=pdf;result.next.unshift(pdf.next);}
  result.coverage.receiptRead=receiptRead;
  result.source={tabId,session,connectionDocument:lease.connectionDocument,document:before.document,frameId:frame.id,loaderId:frame.loaderId};
  if(full){inspectData066({identity:before,tab,frameTree:tree,page,requestedUrl,receipt,timing:timingRaw},{maxBytes,maxNodes:200000,maxDepth:64,phase:'output'});result.raw={identity:before,tab,frameTree:tree,page,requestedUrl,receipt,timing:timingRaw};}
  return withGoalCoverage(result,page);
 }
};
