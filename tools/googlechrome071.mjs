import {scriptValue} from './script-data.mjs';
import {randomUUID} from 'node:crypto';
import {vitalsPage071} from './browser-vitals071.mjs';
import {summarizePerformanceBaseline071} from './performance-baseline071.mjs';
import {analyzeOffline071,offline071Methods,offlineSnapshot071Schema,offlineAnalysis071Schema} from './browser-offline071.mjs';
import {diagnoseExtensionLifecycle071,extensionLifecycle071Schema} from './extension-api071.mjs';
import {compute071Methods,compute071Schemas} from './browser-compute071.mjs';
import {lighthouseCompareSchema064} from './lighthouse-results064.mjs';
import {inspectData066} from './data-boundary066.mjs';
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const fields=(o,keys)=>{inspectData066(o,{maxBytes:4096,maxNodes:40,phase:'input'});if(!object(o)||Object.keys(o).some(k=>!keys.includes(k)))throw Error('Invalid vitals options');};
const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
async function ownedCall(client,handle,options){
 inspectData066(handle,{maxBytes:4096,maxNodes:32,phase:'input'});
 handle=object(handle)?{...handle}:handle;
 if(!object(handle)||Object.keys(handle).some(k=>!['kind','id','session','tabId','document','connectionDocument'].includes(k))||handle.kind!=='vitals-handle071'||!uuid(handle.id)||handle.session!==client.session||!integer(handle.tabId,0,Number.MAX_SAFE_INTEGER)||typeof handle.document!=='string'||typeof handle.connectionDocument!=='string')throw Error('Foreign or invalid vitals handle');
 const lease=client.leases?.get(handle.tabId);if(!lease||lease.connectionDocument!==handle.connectionDocument)throw Error('Stale vitals connection');
 const before=await client.identity(handle.tabId);if(before.document!==handle.document)throw Error('Vitals document changed; old document may be retained in BFCache, no cleanup inferred');
 const current=()=>client.session===handle.session&&client.leases.get(handle.tabId)===lease&&lease.connectionDocument===handle.connectionDocument;
 if(!current())throw Error('Vitals claim/session changed before dispatch');
 const code=await client.targetCode(handle.tabId,`return target.evaluate(${vitalsPage071.toString()},${scriptValue({...options,owner:handle.id,expectedDocument:handle.document,binding:JSON.stringify([handle.session,handle.connectionDocument])})});`);
 if(!current())throw Error('Vitals claim/session changed before dispatch');
 let result,after;try{result=await client.run(code);after=await client.identity(handle.tabId);}catch(e){e.effectUnknown=true;e.recoveryHandle=handle;throw e;}
 if(after.document!==handle.document||after.url!==before.url||!current())throw Object.assign(Error('Vitals source changed during observation; reconcile original handle before retry'),{effectUnknown:true,recoveryHandle:handle});
 inspectData066(result,{maxBytes:8388608,maxNodes:100000,phase:'output'});
 const allowedStates={start:['observing','stopped'],read:['observing','stopped','missing'],stop:['stopped','missing'],dispose:['disposed','missing']}[options.operation];
 if(!object(result)||result.kind!=='vitals-observations-071'||result.owner!==handle.id||!allowedStates?.includes(result.state)||['observing','stopped'].includes(result.state)&&(!Array.isArray(result.records)||result.records.length>500||!object(result.coverage)||String(result.documentTimeOrigin)!==handle.document))throw Object.assign(Error('Invalid vitals source response; cleanup/result unverified'),{effectUnknown:true});
 return {...result,source:{tabId:handle.tabId,document:handle.document,urlChangedSinceStart:'not tracked; document identity is checked'},handle};
}
export const googleChrome071Methods={
 ...offline071Methods,...compute071Methods,
 async startVitals071(tabId,options={}){
  fields(options,['capacity','ttlMs','limit','includeScriptSources','retention']);
  const {capacity=500,ttlMs=60000,limit=50,includeScriptSources=false,retention='recent'}=options;
  if(!integer(capacity,1,5000)||!integer(ttlMs,1000,300000)||!integer(limit,1,500)||typeof includeScriptSources!=='boolean'||!['recent','prefix'].includes(retention))throw Error('Invalid vitals bounds');
  const session=this.session,lease=this.leases?.get(tabId);if(!lease)throw Error('Active claimed tab required');
  const before=await this.identity(tabId);if(this.session!==session||this.leases.get(tabId)!==lease)throw Error('Vitals claim/session changed before start');
  const handle={kind:'vitals-handle071',id:randomUUID(),session,tabId,document:before.document,connectionDocument:lease.connectionDocument};
  this._vitals071??=new Map();this._vitals071.set(handle.id,handle);
  try{return await ownedCall(this,handle,{operation:'start',capacity,ttlMs,limit,includeScriptSources,retention});}
  catch(e){e.recoveryHandle=handle;e.effectUnknown=true;e.recovery='Start may have installed observers; close this exact handle or let its page timer stop them. Do not blindly start another session.';throw e;}
 },
 async readVitals071(handle,options={}){
  fields(options,['offset','limit','stop']);const {offset=0,limit=50,stop=false}=options;
  if(!integer(offset,0,1000000)||!integer(limit,1,500)||typeof stop!=='boolean')throw Error('Invalid vitals read bounds');
  return ownedCall(this,handle,{operation:stop?'stop':'read',offset,limit});
 },
 async closeVitals071(handle,options={}){
  fields(options,[]);const stopped=await ownedCall(this,handle,{operation:'stop',limit:1});
  const result=stopped.state==='missing'?stopped:await ownedCall(this,handle,{operation:'dispose'});
  this._vitals071?.delete(handle.id);return result;
 }
};
export async function cleanupVitals071(client){
 const results=[];for(const h of client._vitals071?.values()??[]){try{const r=await client.closeVitals071(h);results.push({id:h.id,tabId:h.tabId,state:r.state});}catch{results.push({id:h.id,tabId:h.tabId,state:'unknown',reason:'Original claim/document unavailable; original timer is only a delayed backup.'});}}
 return {state:results.some(r=>r.state==='unknown')?'partial':'completed',sessions:results};
}
const int=(a,b)=>({type:'integer',minimum:a,maximum:b});
export const googleChrome071Schemas={...compute071Schemas,offlineSnapshot071:offlineSnapshot071Schema,startVitals071:{type:'object',additionalProperties:false,properties:{capacity:int(1,5000),ttlMs:int(1000,300000),limit:int(1,500),includeScriptSources:{type:'boolean'},retention:{enum:['recent','prefix']}}},readVitals071:{type:'object',additionalProperties:false,properties:{offset:int(0,1000000),limit:int(1,500),stop:{type:'boolean'}}},closeVitals071:{type:'object',additionalProperties:false,properties:{}}};
export const googleChrome071HandleNames=['readVitals071','closeVitals071'];
export const googleChrome071TabNames=['startVitals071','offlineSnapshot071','probeCompute071','probeComputeAdapters071'];
export const googleChrome071OfflineDispatch={summarizePerformanceBaseline071,analyzeOffline071,diagnoseExtensionLifecycle071};
export const googleChrome071OfflineSchemas={summarizePerformanceBaseline071:{...lighthouseCompareSchema064,properties:{...lighthouseCompareSchema064.properties,files:{...lighthouseCompareSchema064.properties.files,uniqueItems:true},warmupCount:int(0,18),minSamples:int(2,20)}},analyzeOffline071:offlineAnalysis071Schema,diagnoseExtensionLifecycle071:extensionLifecycle071Schema};
