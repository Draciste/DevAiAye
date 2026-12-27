import {projectWatchIdentity,watchIdentityFields,watchIdentitySchema} from './watch-identity.mjs';
import {inspectData066} from './data-boundary066.mjs';
const obj=(x,keys)=>{inspectData066(x,{maxBytes:131072,maxNodes:10000,maxDepth:16});if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!keys.includes(k)))throw Error('Invalid options');};
const str=(x,n=512)=>typeof x==='string'&&x.length>0&&x.length<=n;
const id=x=>Number.isSafeInteger(x)&&x>=0;
const handle=h=>{obj(h,watchIdentityFields);if(!projectWatchIdentity(h))throw Error('Invalid watch handle');};
function frames(tree,limit){let rows=[],stack=[tree],seen=new Set(),truncated=false;while(stack.length){let n=stack.pop();if(!n||typeof n!=='object'||seen.has(n)||!n.frame||!str(n.frame.id)||!Array.isArray(n.childFrames??[]))throw Error('Malformed frame tree');seen.add(n);if(rows.length===limit){truncated=true;break;}const f=n.frame;rows.push({id:f.id,loaderId:str(f.loaderId)?f.loaderId:null,parentId:str(f.parentId)?f.parentId:null});const children=n.childFrames??[];for(let i=children.length-1;i>=0;i--)stack.push(children[i]);}return {items:rows,truncated};}
const validInfo=i=>i&&str(i.connectionDocument,4096)&&Array.isArray(i.tabIds)&&i.tabIds.every(id);
import {claimSnapshot,sameClaim} from './browser-lifecycle073.mjs';

function observerKey(h){
 return JSON.stringify(watchIdentityFields.map(k=>h[k]));
}

function compareObservers(a,b,sourceSame) {
 const table=inv=>{
  const data=new Map();
  for(const entry of inv.observers){
   const key=observerKey(entry.handle);
   if(data.has(key))throw Error('Duplicate observer identity');
   if(entry.dropped!=null&&!id(entry.dropped))throw Error('Invalid observer loss count');
   data.set(key,entry);
  }
  return data;
 };
 const before=table(a),after=table(b);
 const rows=[];
 for(const key of new Set([...before.keys(),...after.keys()])){
  const was=before.get(key),now=after.get(key);
  const handle=(now??was).handle;
  const presence=was&&now?'both':was?'not-resampled':'newly-sampled';
  const droppedBefore=was?.dropped??null,droppedAfter=now?.dropped??null;
  const loss=droppedBefore>0||droppedAfter>0;
  const compatible=sourceSame&&handle.connectionDocument===a.connectionDocument&&
   (handle.claimTabId===undefined||handle.claimTabId===a.tabId);
  let state='unknown';
  if(!now)state='unverified';
  else if(now.state==='needs-rearm'||a.state==='stale'||b.state==='stale'||
     a.state==='observed'&&b.state==='observed'&&!compatible)state='needs-rearm';
  else if(compatible)state=now.state;
  const bothActive=compatible&&was?.state==='observed-active'&&state==='observed-active';
  rows.push({handle,state,presence,prior:was?.state??null,current:now?.state??null,droppedBefore,droppedAfter,
    continuity:loss?'events-dropped':bothActive&&droppedBefore===0&&droppedAfter===0?'no-reported-drop':'unverified'});
 }
 return rows;
}
export const peerLifecycle074Methods={
 async dispatchExecutor074(tabId,options={}){obj(options,['handle','operationId','operation','timeoutMs']);const lease=this.leases?.get(tabId),h=options.handle;if(!id(tabId)||!lease||!h||h.kind!=='executor073'||h.session!==this.session||h.connectionDocument!==lease.connectionDocument||!str(h.generation,4096)||options.operation?.tabId!==tabId)throw Error('Current claimed executor and matching tab required');try{const result=await this.runExecutorOperation073(options);return {kind:'dispatch-evidence074',stage:'executor-response-received',transportAcceptance:'unknown',ledger:result,limits:'No byte-write visibility; executor outcome is not a general exactly-once guarantee.'};}catch(e){return {kind:'dispatch-evidence074',stage:'caller-error',transportAcceptance:'unknown',effect:'unknown',error:{code:typeof e?.code==='string'?e.code:'UNCLASSIFIED'},recovery:{method:'inspectExecutorOperation073',handle:options.handle,operationId:options.operationId},limits:'The caller cannot infer whether the executor received or dispatched the request. Inspect the same ledger generation; do not replay blindly.'};}},
 async recoveryInventory074(tabId,options={}){obj(options,['maxFrames','observers']);const maxFrames=options.maxFrames??100,observers=options.observers??[];if(!id(tabId)||!Number.isInteger(maxFrames)||maxFrames<1||maxFrames>500||!Array.isArray(observers)||observers.length>32)throw Error('Invalid inventory bounds');observers.forEach(handle);
  if(new Set(observers.map(observerKey)).size!==observers.length)throw Error('Duplicate observer identity');
  const lease=this.leases.get(tabId),witness=claimSnapshot(lease);if(!lease)throw Error('Explicit claim required');const report={kind:'recovery-inventory074',session:this.session,tabId,connectionDocument:lease.connectionDocument,source:null,frames:null,observers:[],state:'unknown',limits:['Point-in-time non-atomic observations; frame acquisition occurs before bounding.','No action, observer, settings or permissions are replayed. Missing events do not prove continuity.']};let before;try{before=await this.info();if(!validInfo(before))throw Error('Invalid connection response');if(before.connectionDocument!==lease.connectionDocument||!before.tabIds.includes(tabId)){report.state='stale';report.observers=observers.map(h=>({handle:h,state:'needs-rearm'}));return report;}const a=await this.identity(tabId);if(!str(a?.document,4096)||!str(a?.url,8192))throw Error('Invalid identity');const tree=frames((await this.cdp(tabId,'Page.getFrameTree'))?.frameTree,maxFrames);const b=await this.identity(tabId);const after=await this.info();if(!validInfo(after)||this.leases.get(tabId)!==lease||!sameClaim(lease,witness)||after.connectionDocument!==before.connectionDocument||!after.tabIds.includes(tabId)||a.document!==b?.document||a.url!==b?.url){report.state='stale';report.observers=observers.map(h=>({handle:h,state:'needs-rearm'}));return report;}report.source={document:a.document,url:a.url};report.frames=tree;report.state='observed';}catch(e){report.failure={stage:'source-or-connection',code:typeof e?.code==='string'?e.code:'UNAVAILABLE'};report.observers=observers.map(h=>({handle:h,state:'unknown'}));return report;}for(const h of observers){if(h.connectionDocument!==before.connectionDocument||h.claimTabId!==undefined&&(h.claimTabId!==tabId||h.claimGeneration!==lease.claimGeneration)){report.observers.push({handle:h,state:'needs-rearm'});continue;}try{const r=await this.readWatch(h,{after:0,limit:1});report.observers.push({handle:h,state:r?.reset||r?.closed?'needs-rearm':r?.tabId===tabId&&(r.id===undefined||r.id===h.id)&&
     (r.generation===undefined||r.generation===h.generation)?'observed-active':'unknown',dropped:id(r?.dropped)?r.dropped:null});}catch(e){report.observers.push({handle:h,state:'unknown',code:typeof e?.code==='string'?e.code:'UNAVAILABLE'});}}try{
   const current=await this.identity(tabId);
   const final=await this.info();
   if(!validInfo(final)||final.connectionDocument!==before.connectionDocument||!final.tabIds.includes(tabId)||
     current?.document!==report.source.document||current?.url!==report.source.url||
     this.leases.get(tabId)!==lease||!sameClaim(lease,witness)){report.state='stale';report.observers=report.observers.map(x=>({...x,state:'needs-rearm'}));}}catch{report.state='unknown';report.observers=report.observers.map(x=>({...x,state:'unknown'}));}return report;},
 compareRecoveryInventory074(options={}){obj(options,['before','after']);const {before:a,after:b}=options;for(const x of [a,b]){if(!x||x.kind!=='recovery-inventory074'||!id(x.tabId)||!str(x.session)||!str(x.connectionDocument,4096)||!Array.isArray(x.observers)||x.observers.length>32||!['observed','unknown','stale'].includes(x.state))throw Error('Invalid inventory');if(Object.keys(x).some(k=>!['kind','session','tabId','connectionDocument','source','frames','observers','state','limits','failure'].includes(k)))throw Error('Invalid inventory fields');if(x.frames!==null&&(!x.frames||Object.keys(x.frames).some(k=>!['items','truncated'].includes(k))||!Array.isArray(x.frames.items)||x.frames.items.length>500||typeof x.frames.truncated!=='boolean'||x.frames.items.some(f=>!f||typeof f!=='object'||Array.isArray(f)||Object.keys(f).some(k=>!['id','loaderId','parentId'].includes(k))||!str(f.id)||(f.loaderId!==null&&!str(f.loaderId))||(f.parentId!==null&&!str(f.parentId)))))throw Error('Invalid frame inventory');if(x.state==='observed'&&(!x.frames||!x.source||Object.keys(x.source).some(k=>!['document','url'].includes(k))||!str(x.source.document,4096)||!str(x.source.url,8192)))throw Error('Invalid observed source');for(const observer of x.observers){if(!observer||typeof observer!=='object'||Array.isArray(observer)||Object.keys(observer).some(k=>!['handle','state','dropped','code'].includes(k))||!['observed-active','needs-rearm','unknown'].includes(observer.state))throw Error('Invalid observer inventory');handle(observer.handle);}}const same=a.session===b.session&&a.tabId===b.tabId&&a.connectionDocument===b.connectionDocument;const sourceSame=same&&a.state==='observed'&&b.state==='observed'&&str(a.source?.document,4096)&&a.source.document===b.source?.document&&a.source.url===b.source?.url;const old=a.frames?.items??[],cur=b.frames?.items??[];const index=new Map(cur.map(f=>[f.id,f]));
  if(index.size!==cur.length||new Set(old.map(f=>f.id)).size!==old.length)throw Error('Duplicate frame identity');
  const changes=old.map(f=>{const now=index.get(f.id);return {id:f.id,state:!sourceSame?'stale':!now?(b.frames.truncated?'unknown':'absent-observed'):!f.loaderId||!now.loaderId?'unknown':f.loaderId===now.loaderId&&f.parentId===now.parentId?'identity-observed':'changed'};});return {kind:'recovery-comparison074',connection:same?'same-label-observed':'changed',source:sourceSame?'identity-observed':same&&a.state==='observed'&&b.state==='observed'?'changed':'unknown',frames:changes,added:sourceSame&&!a.frames.truncated?cur.filter(f=>!old.some(x=>x.id===f.id)).map(f=>f.id):[],newlyObserved:sourceSame&&a.frames.truncated?cur.filter(f=>!old.some(x=>x.id===f.id)).map(f=>f.id):[],observerState:compareObservers(a,b,sourceSame),limits:'Matching identities are observations, not durable continuity. Only caller-supplied owned observers are inventoried; no replay.'};},
 async diagnoseSharedCapture074(tabId,options={}){obj(options,[]);if(!id(tabId)||!this.leases.has(tabId))throw Error('Explicit claim required');let connection='unknown';try{const i=await this.info();if(validInfo(i))connection=i.connectionDocument===this.leases.get(tabId).connectionDocument&&i.tabIds.includes(tabId)?'matched':'stale';}catch{}
  const binding=await this.pageProviderBinding092?.();
  if(binding)return {kind:'shared-capture-diagnosis074',connection,sharedCapture:'unavailable',
   transport:'playwright-extension-pages',reason:'This page provider does not expose generic CDP send or event watches.',
   alternatives:['captureParityVisual'],limits:'A still image cannot supply a continuous event stream. No capture, probe or focus change was sent.'};
  return {kind:'shared-capture-diagnosis074',connection,sharedCapture:'conditional-cooperative',transport:'Existing bridge exposes scoped generic CDP send and bounded event watches; actual protocol and target support are unverified.',reason:'The optional capture module supplies an event listener and cooperative registry in this connection document; it does not coordinate nonparticipants. Chrome support and actual effective settings require observation.',alternatives:['captureParityVisual','annotatedCapture073'],limits:'No start, stop, probe, replay or cleanup was sent. Other debuggers and captures are outside this diagnosis.'};}
};
const object=(properties,required=[])=>({type:'object',additionalProperties:false,properties,required});
const watch=watchIdentitySchema;
export const peerLifecycle074Schemas={dispatchExecutor074:object({handle:{type:'object'},operationId:{type:'string',minLength:1,maxLength:96},operation:{type:'object'},timeoutMs:{type:'integer',minimum:1,maximum:300000}},['handle','operationId','operation']),recoveryInventory074:object({maxFrames:{type:'integer',minimum:1,maximum:500},observers:{type:'array',maxItems:32,items:watch}}),compareRecoveryInventory074:object({before:{type:'object'},after:{type:'object'}},['before','after']),diagnoseSharedCapture074:object({})};
export const peerLifecycle074GlobalNames=['compareRecoveryInventory074'];
export const peerLifecycle074TabNames=['dispatchExecutor074','recoveryInventory074','diagnoseSharedCapture074'];
