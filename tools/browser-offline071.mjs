import {prefixUTF16} from './utf16-slice.mjs';
import {scriptValue} from './script-data.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const events=new Set(['queued','replay-started','replay-succeeded','replay-failed','removed']);
const only=(x,allowed)=>Object.keys(x).every(k=>allowed.includes(k));

// This analyzes caller supplied observations; it never opens storage or dispatches replay.
export function analyzeOffline071(input){
 if(!obj(input)||!only(input,['observations','offset','limit'])||!Array.isArray(input.observations)||input.observations.length>10000)throw Error('Expected at most 10000 observations');
 const offset=input.offset??0,limit=input.limit??20;
 if(!integer(offset,0,10000)||!integer(limit,1,500))throw Error('Invalid pagination');
 const queues=new Map(), counts={queued:0,replayStarted:0,replaySucceeded:0,replayFailed:0,removed:0};
 for(const [i,e] of input.observations.entries()){
  if(!obj(e)||!only(e,['item','event'])||!integer(e.item,0,1000000000)||!events.has(e.event))throw Error(`Invalid observation at index ${i}`);
  let q=queues.get(e.item);if(!q){q={item:e.item,observations:0,lastObservedQueueEvent:'unknown',replayState:'unknown',anomalies:[],lastIndex:i};queues.set(e.item,q);}
  const anomaly=x=>{if(!q.anomalies.includes(x))q.anomalies.push(x);};
  q.observations++;q.lastIndex=i;
  if(e.event==='queued'){
   counts.queued++;
   if(q.lastObservedQueueEvent==='queued')anomaly('repeated-queued');
   else{
    q.queueGeneration=(q.queueGeneration??0)+1;
    if(q.replayState==='reported-success'||q.replayState==='reported-failure')
     q.previousReplay={generation:q.queueGeneration-1,state:q.replayState};
    q.replayState='unknown';
   }
   q.lastObservedQueueEvent='queued';
  }
  if(e.event==='replay-started'){counts.replayStarted++;if(q.lastObservedQueueEvent!=='queued')anomaly('start-without-observed-queued');if(q.replayState==='started')anomaly('repeated-start');q.replayState='started';}
  if(e.event==='replay-succeeded'||e.event==='replay-failed'){
   if(e.event==='replay-succeeded')counts.replaySucceeded++;else counts.replayFailed++;
   if(q.replayState!=='started')anomaly('result-without-observed-start');
   q.replayState=e.event==='replay-succeeded'?'reported-success':'reported-failure';
  }
  if(e.event==='removed'){counts.removed++;if(q.lastObservedQueueEvent!=='queued')anomaly('removal-without-observed-queued');q.lastObservedQueueEvent='removed';}
 }
 const rows=[...queues.values()];
 return {kind:'offline-observation-analysis071',source:'caller-supplied observations',counts,items:rows.slice(offset,offset+limit),pagination:{offset,limit,totalObservedItems:rows.length,nextOffset:offset+limit<rows.length?offset+limit:null},coverage:{inputObservations:input.observations.length,complete:false},meaning:'Labels report supplied observations in input order, not independently verified browser or server state. An item identifier is caller assigned, not a request identity. A replay success does not prove a server commit or exactly-once effect. Queue events are last observations only, not current queue membership. Missing events and remaining queue state are unknown. Anomalies can result from partial or out-of-order capture.',action:'No queue, cache, service worker, network or storage was accessed; no replay was performed. Reconcile effects and obtain application-specific authorization before retrying.'};
}

export const offlineAnalysis071Schema={type:'object',additionalProperties:false,required:['observations'],properties:{observations:{type:'array',maxItems:10000,items:{type:'object',additionalProperties:false,required:['item','event'],properties:{item:{type:'integer',minimum:0,maximum:1000000000},event:{enum:['queued','replay-started','replay-succeeded','replay-failed','removed']}}}},offset:{type:'integer',minimum:0,maximum:10000},limit:{type:'integer',minimum:1,maximum:500}}};
export const offlineSnapshot071Schema={type:'object',additionalProperties:false,properties:{limit:{type:'integer',minimum:1,maximum:500},registrationOffset:{type:'integer',minimum:0,maximum:1000000},cacheOffset:{type:'integer',minimum:0,maximum:1000000},expectedCacheInventory:{type:'string',pattern:'^[a-f0-9]{64}$'},includeCacheNames:{type:'boolean'},includeWorkerURLs:{type:'boolean'},acknowledgeSensitiveNames:{type:'boolean'}}};

// Serialized into the selected page by Playwright. Page APIs and returned data are untrusted.
export async function offlineSnapshotRuntime071({limit,registrationOffset,cacheOffset,includeCacheNames,includeWorkerURLs},prefix=prefixUTF16){
 const bounded=async fn=>{let timer;const timeout=Symbol('timeout');try{const result=await Promise.race([Promise.resolve().then(fn),new Promise(resolve=>{timer=setTimeout(()=>resolve(timeout),5000);})]);return result===timeout?{reason:'timeout'}:{value:result};}catch{return {reason:'rejected'};}finally{clearTimeout(timer);}};
 const text=x=>{
  if(typeof x!=='string')return null;
  const part=prefix(x,2048),valid=part.isWellFormed();
  return {value:part.toWellFormed(),truncated:part.length<x.length||!valid};
 };
 const state=x=>['installing','installed','activating','activated','redundant'].includes(x?.state)?x.state:null;
 const worker=x=>x?{state:state(x),...(includeWorkerURLs?{scriptURL:text(x.scriptURL)}:{})}:null;
 const unavailable=reason=>({state:'unavailable',reason,count:null,entries:[],nextOffset:null});
 const output={document:String(performance.timeOrigin),secureContext:globalThis.isSecureContext===true,onlineHint:typeof navigator.onLine==='boolean'?navigator.onLine:null,controller:{state:'unavailable',reason:'unsupported',present:null,worker:null},registrations:unavailable('unsupported'),caches:unavailable('unsupported')};
 try{
  if(navigator.serviceWorker){
   try{const c=navigator.serviceWorker.controller;output.controller={state:'observed',reason:null,present:!!c,worker:worker(c)};}catch{output.controller.reason='rejected';}
   if(typeof navigator.serviceWorker.getRegistrations==='function'){
    const r=await bounded(()=>navigator.serviceWorker.getRegistrations());
    if(r.reason)output.registrations=unavailable(r.reason);
    else if(!Array.isArray(r.value))output.registrations=unavailable('invalid-result');
    else{const list=r.value;output.registrations={state:'observed',reason:null,count:list.length,entries:list.slice(registrationOffset,registrationOffset+limit).map(x=>({installing:worker(x?.installing),waiting:worker(x?.waiting),active:worker(x?.active),...(includeWorkerURLs?{scope:text(x?.scope)}:{})})),nextOffset:registrationOffset+limit<list.length?registrationOffset+limit:null};}
   }
  }
 }catch{output.registrations=unavailable('rejected');}
 try{
  if(globalThis.caches&&typeof globalThis.caches.keys==='function'){
   const r=await bounded(()=>globalThis.caches.keys());
   if(r.reason)output.caches=unavailable(r.reason);
   else if(!Array.isArray(r.value)||r.value.some(x=>typeof x!=='string'))output.caches=unavailable('invalid-result');
   else{
    const list=r.value;
    let inventoryDigest=null;
    const boundedNames=includeCacheNames&&list.length<=4096&&list.reduce((sum,name)=>sum+name.length,0)<=262144;
    if(boundedNames&&globalThis.crypto?.subtle){
     const digest=await bounded(()=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(list))));
     if(digest.value)inventoryDigest=Array.from(new Uint8Array(digest.value),byte=>byte.toString(16).padStart(2,'0')).join('');
    }
    output.caches={state:'observed',reason:null,count:list.length,entries:includeCacheNames?list.slice(cacheOffset,cacheOffset+limit).map(text):[],
     nextOffset:includeCacheNames&&cacheOffset+limit<list.length?cacheOffset+limit:null,...(includeCacheNames?{inventoryDigest}:{})};
   }
  }
 }catch{output.caches=unavailable('rejected');}
 return output;
}
function checkedSnapshot(result,limit,includeCacheNames,includeWorkerURLs){
 const fail=()=>{throw Error('Invalid offline snapshot result');};
 const plain=x=>obj(x)&&Object.getPrototypeOf(x)===Object.prototype;
 const str=x=>x===null||(plain(x)&&only(x,['value','truncated'])&&typeof x.value==='string'&&x.value.length<=2048&&typeof x.truncated==='boolean');
 const worker=x=>x===null||(plain(x)&&only(x,includeWorkerURLs?['state','scriptURL']:['state'])&&[null,'installing','installed','activating','activated','redundant'].includes(x.state)&&(!includeWorkerURLs||str(x.scriptURL)));
 const reason=x=>['unsupported','timeout','rejected','invalid-result'].includes(x);
 const section=(x,entry,cache=false)=>plain(x)&&only(x,['state','reason','count','entries','nextOffset',...(cache&&includeCacheNames?['inventoryDigest']:[])])&&
  (x.inventoryDigest==null||typeof x.inventoryDigest==='string'&&/^[a-f0-9]{64}$/.test(x.inventoryDigest))&&
  Array.isArray(x.entries)&&x.entries.length<=limit&&x.entries.every(entry)&&(x.state==='unavailable'?reason(x.reason)&&x.count===null&&x.entries.length===0&&x.nextOffset===null:x.state==='observed'&&x.reason===null&&integer(x.count,0,Number.MAX_SAFE_INTEGER)&&(x.nextOffset===null||integer(x.nextOffset,0,1000500)));
 if(!plain(result)||!only(result,['document','secureContext','onlineHint','controller','registrations','caches'])||typeof result.document!=='string'||result.document.length>128||typeof result.secureContext!=='boolean'||![true,false,null].includes(result.onlineHint))fail();
 const c=result.controller;
 if(!plain(c)||!only(c,['state','reason','present','worker'])||!(c.state==='unavailable'?reason(c.reason)&&c.present===null&&c.worker===null:c.state==='observed'&&c.reason===null&&typeof c.present==='boolean'&&worker(c.worker)&&c.present===(c.worker!==null)))fail();
 if(!section(result.registrations,x=>plain(x)&&only(x,includeWorkerURLs?['installing','waiting','active','scope']:['installing','waiting','active'])&&worker(x.installing)&&worker(x.waiting)&&worker(x.active)&&(!includeWorkerURLs||str(x.scope))))fail();
 if(!section(result.caches,x=>includeCacheNames&&str(x)&&x!==null,true))fail();
 return result;
}
export const offline071Methods={
 async offlineSnapshot071(tabId,options={}){
  if(!obj(options)||!only(options,['limit','registrationOffset','cacheOffset','expectedCacheInventory','includeCacheNames','includeWorkerURLs','acknowledgeSensitiveNames']))throw Error('Invalid offline snapshot options');
  const {limit=20,registrationOffset=0,cacheOffset=0,expectedCacheInventory,includeCacheNames=false,includeWorkerURLs=false,acknowledgeSensitiveNames=false}=options;
  if(!integer(limit,1,500)||!integer(registrationOffset,0,1000000)||!integer(cacheOffset,0,1000000)||typeof includeCacheNames!=='boolean'||typeof includeWorkerURLs!=='boolean'||typeof acknowledgeSensitiveNames!=='boolean')throw Error('Invalid offline snapshot options');
  if((includeCacheNames||includeWorkerURLs)&&!acknowledgeSensitiveNames)throw Error('Cache names and worker URLs may contain sensitive data; acknowledgeSensitiveNames:true required');
  if(expectedCacheInventory!==undefined&&(!includeCacheNames||typeof expectedCacheInventory!=='string'||!/^[a-f0-9]{64}$/.test(expectedCacheInventory)))throw Error('Expected cache inventory requires includeCacheNames and a previous inventory digest');
  const lease=this.leases?.get(tabId);if(!lease)throw Error('Explicit active claim required');
  const checkLease=()=>{if(this.leases?.get(tabId)!==lease)throw Error('Offline snapshot lease changed');};
  const before=await this.identity(tabId);checkLease();
  const args={limit,registrationOffset,cacheOffset,includeCacheNames,includeWorkerURLs};
  const result=checkedSnapshot(await this.run(await this.targetCode(tabId,`return target.evaluate(args=>(${offlineSnapshotRuntime071.toString()})(args,(${prefixUTF16.toString()})),${scriptValue(args)});`)),limit,includeCacheNames,includeWorkerURLs);
  checkLease();const after=await this.identity(tabId);checkLease();
  if(before.url!==after.url||before.document!==after.document||result.document!==before.document)throw Error('Offline snapshot document changed');
  if(expectedCacheInventory!==undefined&&result.caches.inventoryDigest!==expectedCacheInventory)
   throw Object.assign(Error('Cache inventory changed or could not be verified; start from offset zero'),{
    code:result.caches.inventoryDigest?'OFFLINE_CACHE_INVENTORY_CHANGED':'OFFLINE_CACHE_INVENTORY_UNVERIFIED',effectUnknown:false
   });
  return {kind:'offline-snapshot071',source:{tabId,document:before.document,scope:'claimed main document'},...result,meaning:'Page-realm API snapshot; page code can alter APIs or values. Online is a browser hint, not endpoint connectivity. Registration is not proof it handled a request; see existing network trace fromServiceWorker and cache evidence. Counts include only what this document can see. Pagination is a fresh snapshot on each call; changes can cause omissions or duplicates.',limits:'Native registration and cache name lists are returned in full to the page realm before projection; acquisition cannot be bounded in advance. Optional URLs and names may contain secrets, including in paths or queries, and are previewed up to 2048 UTF-16 code units; truncated entries are unsuitable as exact identities. No cache entries, bodies, queue contents, headers, cookies, or token APIs were read; no service worker, cache, network request or registration was changed. Unavailable is not zero. No replay or server effect verified.'};
 }
};

