import {deadline073,within073} from './deadline073.mjs';
import {inspectData066} from './data-boundary066.mjs';

// Snapshot mutable lease fields even if a provider mutates the object in place.
export function claimSnapshot(lease) {
 const {connectionDocument,creationId,claimGeneration,owned,tabId}=lease??{};
 return {connectionDocument,creationId,claimGeneration,owned,tabId};
}
export function sameClaim(lease,snapshot){
 return !!lease&&Object.keys(snapshot).every(k=>lease[k]===snapshot[k]);
}

// A Page ID is local to the Playwright connection. It is not a Chrome tab ID.
function sampleConnection(info){
 const {provider,idScope,connectionDocument,tabIds}=info;
 if(typeof connectionDocument!=='string'||!connectionDocument.trim()||!Array.isArray(tabIds)||
    (provider==='playwright-extension-pages')!==(idScope==='playwright-session'))
  throw Object.assign(Error('Missing or inconsistent connection identity'),{
   code:'CONNECTION_IDENTITY_UNVERIFIED',effectUnknown:false,dispatch:'not-attempted'
  });
 return {...info,tabIds:[...tabIds]};
}
const seenOnce=({tabIds},id)=>tabIds.includes(id)&&tabIds.indexOf(id)===tabIds.lastIndexOf(id);
export const lifecycle073Methods={
 async readiness073(tabId,options={}){
  inspectData066(options,{maxBytes:1024,maxNodes:10,maxDepth:2});if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['timeoutMs','cleanupMs'].includes(k)))throw Error('Invalid readiness options');const {timeoutMs=10000,cleanupMs=Math.min(250,Math.floor(timeoutMs/10))}=options;
  if(!Number.isSafeInteger(tabId)||tabId<0)throw Error('Explicit tab ID required');
  const deadline=deadline073(timeoutMs,{cleanupMs}),out={kind:'readiness073',session:this.session,tabId,doctor:null,connection:null,claim:null,capability:null,deadline:{timeoutMs,cleanupMs},limits:['Existing session only; no attach, profile selection, fallback or takeover.','Facts are point-in-time, not proof of past command completion.']};
  const first=this.leases.get(tabId);
  const witness=claimSnapshot(first);
  let phase='doctor';
  try{
   out.doctor=await within073(deadline,phase,()=>this.doctor(tabId,{browser:true}));
   phase='connection';out.connection=await within073(deadline,phase,async()=>sampleConnection(await this.info()));
   const visible=seenOnce(out.connection,tabId);
   const {connectionDocument,provider,idScope}=out.connection;
   out.claim={state:'unverified',owned:null};
   const matches=()=>!!first&&this.leases.get(tabId)===first&&sameClaim(first,witness)&&
    (witness.tabId===undefined||witness.tabId===tabId)&&witness.connectionDocument===out.connection.connectionDocument&&visible;
   const observed=matches();
   phase='capability';
   out.capability=provider==='playwright-extension-pages'?
    {method:'tabs.get',present:null,state:'unavailable',provider,idScope,
     code:'PROVIDER_CAPABILITY_UNAVAILABLE',dispatch:'not-attempted',
     caveats:['The Page relay does not expose native tabs. A matched Page claim grants no native permissions.']}:
    await within073(deadline,phase,()=>this.nativeDescribe('tabs.get',{expectedConnectionDocument:connectionDocument}));
   phase='connection-recheck';
   const after=await within073(deadline,phase,()=>this.info());
   out.connectionStable=visible&&after.connectionDocument===connectionDocument&&after.provider===provider&&
    after.idScope===idScope&&Array.isArray(after.tabIds)&&seenOnce(after,tabId);
   const last=this.leases.get(tabId);
   const qualified=observed&&out.connectionStable&&matches()&&
    typeof witness.owned==='boolean'&&typeof witness.claimGeneration==='string'&&witness.claimGeneration.length>0;
   out.claim={state:!last?'missing':qualified?'matched':observed&&matches()&&out.connectionStable?'unverified':'stale',
    owned:qualified?witness.owned:null,checkedAt:'connection-recheck',...(idScope?{idScope}:{})};
  }catch(e){
   out.connectionStable=null;
   out.claim={state:'unverified',owned:null};
   out.failure={phase,code:e.code??'UNAVAILABLE',effectUnknown:e.effectUnknown??null,
     dispatch:e.dispatch??'unknown',...(Object.hasOwn(e,'lateResult')?{lateObservation:e.lateResult}:{})};
  }
  out.deadline.elapsedMs=deadline.elapsed();out.deadline.remainingMs=deadline.remaining(true);out.cleanup={state:'not-required',meaning:'No resource was acquired by this diagnosis; timed-out calls may continue.'};return out;
 }
};
const object=(properties,required=[])=>({type:'object',additionalProperties:false,properties,required});
const string={type:'string',minLength:1,maxLength:4096},id={type:'string',pattern:'^[A-Za-z0-9_-]{1,96}$'},timeout={type:'integer',minimum:1,maximum:300000};
const executorHandle=object({kind:{const:'executor073'},session:id,connectionDocument:string,generation:string},['kind','session','connectionDocument','generation']);
const siteHandle=object({kind:{const:'site-lease073'},directory:string,origin:string,account:{type:'string',minLength:1,maxLength:256},token:string},['kind','directory','origin','account','token']);
const operation={oneOf:[object({type:{const:'tabs.get'},tabId:{type:'integer',minimum:0}},['type','tabId']),object({type:{const:'tabs.update.muted'},tabId:{type:'integer',minimum:0},muted:{type:'boolean'}},['type','tabId','muted'])]};
const scope={directory:string,origin:string,account:{type:'string',minLength:1,maxLength:256}};
export const lifecycle073Schemas={
 readiness073:object({timeoutMs:timeout,cleanupMs:{type:'integer',minimum:0,maximum:299999,description:'Must be less than timeoutMs. Defaults to the smaller of 250 and floor(timeoutMs / 10).'}}),
 initializeExecutor073:object({}),
 runExecutorOperation073:object({handle:executorHandle,operationId:id,operation,timeoutMs:timeout},['handle','operationId','operation']),
 inspectExecutorOperation073:object({handle:executorHandle,operationId:id,timeoutMs:timeout},['handle','operationId']),
 siteAcquire073:object({...scope,waitMs:{type:'integer',minimum:0,maximum:300000}},['directory','origin','account']),
 siteStatus073:object(scope,['directory','origin','account']),releaseSite073:object({handle:siteHandle},['handle'])
};
export const lifecycle073GlobalNames=['initializeExecutor073','runExecutorOperation073','inspectExecutorOperation073','siteAcquire073','siteStatus073','releaseSite073'];
export const lifecycle073TabNames=['readiness073'];
