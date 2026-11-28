import {deadline073,within073} from './deadline073.mjs';
import {inspectData066} from './data-boundary066.mjs';

export const lifecycle073Methods={
 async readiness073(tabId,options={}){
  inspectData066(options,{maxBytes:1024,maxNodes:10,maxDepth:2});if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['timeoutMs','cleanupMs'].includes(k)))throw Error('Invalid readiness options');const {timeoutMs=10000,cleanupMs=250}=options;
  if(!Number.isSafeInteger(tabId)||tabId<0)throw Error('Explicit tab ID required');
  const deadline=deadline073(timeoutMs,{cleanupMs}),out={kind:'readiness073',session:this.session,tabId,doctor:null,connection:null,claim:null,capability:null,deadline:{timeoutMs,cleanupMs},limits:['Existing session only; no attach, profile selection, fallback or takeover.','Facts are point-in-time, not proof of past command completion.']};
  let phase='doctor';
  try{
   out.doctor=await within073(deadline,phase,()=>this.doctor(tabId,{browser:true}));
   phase='connection';out.connection=await within073(deadline,phase,()=>this.info());
   const lease=this.leases.get(tabId);out.claim={state:lease&&lease.connectionDocument===out.connection.connectionDocument&&out.connection.tabIds.includes(tabId)?'matched':lease?'stale':'missing',owned:lease?.owned??null};
   phase='capability';out.capability=await within073(deadline,phase,()=>this.nativeDescribe('tabs.get',{expectedConnectionDocument:out.connection.connectionDocument}));
   phase='connection-recheck';const after=await within073(deadline,phase,()=>this.info());out.connectionStable=after.connectionDocument===out.connection.connectionDocument&&after.tabIds.includes(tabId);if(!out.connectionStable)out.claim.state='stale';
  }catch(e){out.failure={phase,code:e.code??'UNAVAILABLE',effectUnknown:e.effectUnknown??null};}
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
 readiness073:object({timeoutMs:timeout,cleanupMs:{type:'integer',minimum:0,maximum:299999}}),
 initializeExecutor073:object({}),
 runExecutorOperation073:object({handle:executorHandle,operationId:id,operation,timeoutMs:timeout},['handle','operationId','operation']),
 inspectExecutorOperation073:object({handle:executorHandle,operationId:id,timeoutMs:timeout},['handle','operationId']),
 siteAcquire073:object({...scope,waitMs:{type:'integer',minimum:0,maximum:300000}},['directory','origin','account']),
 siteStatus073:object(scope,['directory','origin','account']),releaseSite073:object({handle:siteHandle},['handle'])
};
export const lifecycle073GlobalNames=['initializeExecutor073','runExecutorOperation073','inspectExecutorOperation073','siteAcquire073','siteStatus073','releaseSite073'];
export const lifecycle073TabNames=['readiness073'];
