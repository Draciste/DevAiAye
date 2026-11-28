import {browserRuntime} from './browser-runtime.mjs';
import {stringifyData066} from './data-boundary066.mjs';
const welcome="const pages=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html'));if(pages.length!==1)throw Error('Connection page unavailable or ambiguous');const welcome=pages[0];";
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(x);

// Runs only in the official extension connection document. browserRuntime is our
// trusted bundled function, supplied by the caller as source, not page content.
export async function executorRuntime073(req,bridge){
 const fail=(code,message)=>({ok:false,error:{code,message}});
 if(!req||!req.session||!req.connectionDocument)return fail('INVALID_REQUEST','Session and connection document required');
 const check=await bridge({protocol:2,connectionDocument:req.connectionDocument,action:'native.describe',method:'tabs.get'});
 if(!check?.ok)return check;
 let state=globalThis.__devaiayeExecutor073;
 if(req.action==='initialize'){
  if(!state){state=globalThis.__devaiayeExecutor073={session:req.session,connectionDocument:req.connectionDocument,generation:crypto.randomUUID(),records:new Map(),tombstones:new Set()};}
  if(state.session!==req.session||state.connectionDocument!==req.connectionDocument)return fail('GENERATION_MISMATCH','Executor belongs to another session or connection');
  return {ok:true,result:{kind:'executor073',session:state.session,connectionDocument:state.connectionDocument,generation:state.generation}};
 }
 if(!state||state.session!==req.session||state.connectionDocument!==req.connectionDocument||state.generation!==req.generation)return fail('GENERATION_LOST','Executor generation unavailable; no operation dispatched');
 const existing=state.records.get(req.id);
 if(req.action==='status')return {ok:true,result:existing?{state:existing.state,...(existing.state==='completed'?{outcome:existing.outcome}:{})}:state.tombstones.has(req.id)?{state:'evicted-unknown'}:{state:'unknown'}};
 if(req.action!=='execute'||!['tabs.get','tabs.update.muted'].includes(req.operation?.type)||!Number.isSafeInteger(req.operation.tabId)||req.operation.tabId<0||(req.operation.type==='tabs.update.muted'&&typeof req.operation.muted!=='boolean'))return fail('INVALID_REQUEST','Unsupported operation');
 if(req.operation.type==='tabs.update.muted'){const created=globalThis.__devaiayeV2?.createdTabs?.get(req.creationId);if(!created||created.connectionDocument!==req.connectionDocument||created.state!=='enrolled'||created.tabId!==req.operation.tabId)return fail('OWNERSHIP_REQUIRED','An enrolled task-created tab is required');}
 const fingerprint=JSON.stringify([req.operation.type,req.operation.tabId,req.operation.muted??null]);
 if(existing){if(existing.fingerprint!==fingerprint)return fail('ID_COLLISION','Operation ID belongs to a different request');await existing.promise;return {ok:true,result:{state:'completed',reused:true,outcome:existing.outcome}};}
 if(state.tombstones.has(req.id))return fail('EVICTED_UNKNOWN','ID evicted; replay refused');
 if(state.records.size+state.tombstones.size>=512)return fail('LEDGER_FULL','Generation identity capacity reached; no dispatch');
 if(state.records.size>=128){const evict=[...state.records].find(([,r])=>r.state==='completed');if(!evict)return fail('LEDGER_BUSY','All result slots in flight');state.records.delete(evict[0]);state.tombstones.add(evict[0]);}
 const record={fingerprint,state:'pending',outcome:null,promise:null};state.records.set(req.id,record);
 record.promise=(async()=>{try{const update=req.operation.type==='tabs.update.muted';const r=await bridge({protocol:2,connectionDocument:req.connectionDocument,action:'native.call',method:update?'tabs.update':'tabs.get',args:update?[req.operation.tabId,{muted:req.operation.muted}]:[req.operation.tabId],mode:'promise'});if(!r?.ok){record.outcome={ok:false,error:{code:r?.error?.code??'UNAVAILABLE',message:'Executor operation failed; effect or cause may be unknown'}};}else{const t=r.result;record.outcome={ok:true,result:{id:t?.id,windowId:t?.windowId,active:t?.active,muted:t?.mutedInfo?.muted??null,status:t?.status??null}};}}catch{record.outcome={ok:false,error:{code:'EXECUTOR_ERROR',message:'Executor operation failed; cause unknown'}};}record.state='completed';})();
 await record.promise;return {ok:true,result:{state:'completed',reused:false,outcome:record.outcome}};
}
async function call(client,req,options={}){
 const code=`async page=>{${welcome}return welcome.evaluate(async p=>(${executorRuntime073.toString()})(p,${browserRuntime.toString()}),${stringifyData066(req,{maxBytes:4096,phase:'input'})});}`;
 const r=await client.run(code,options);if(!r?.ok)throw Object.assign(Error(r?.error?.message??'Executor unavailable'),{code:r?.error?.code??'EXECUTOR_UNAVAILABLE'});return r.result;
}
function checkHandle(client,h){if(!h||h.kind!=='executor073'||h.session!==client.session||typeof h.connectionDocument!=='string'||typeof h.generation!=='string')throw Error('Current executor handle required');}
export const executor073Methods={
 async executorInitialize073(){const info=await this.info();return call(this,{action:'initialize',session:this.session,connectionDocument:info.connectionDocument});},
 async executorOperation073(handle,id,operation,options={}){strict({handle,id,operation,options},['handle','id','operation','options']);strict(options,['timeoutMs']);const {timeoutMs=35000}=options;checkHandle(this,handle);const get=operation?.type==='tabs.get'&&Object.keys(operation).sort().join(',')==='tabId,type',update=operation?.type==='tabs.update.muted'&&Object.keys(operation).sort().join(',')==='muted,tabId,type'&&typeof operation.muted==='boolean';if(!validId(id)||(!get&&!update)||!Number.isSafeInteger(operation.tabId)||operation.tabId<0)throw Error('Invalid executor operation');const lease=this.leases.get(operation.tabId);if(!lease||lease.connectionDocument!==handle.connectionDocument||(update&&(!lease.owned||!validId(lease.creationId))))throw Error('Current explicit claim and task creation for update required');return call(this,{action:'execute',session:handle.session,connectionDocument:handle.connectionDocument,generation:handle.generation,id,operation,...(update?{creationId:lease.creationId}:{})},{timeoutMs});},
 async executorStatus073(handle,id,options={}){strict({handle,id,options},['handle','id','options']);strict(options,['timeoutMs']);const {timeoutMs=35000}=options;checkHandle(this,handle);if(!validId(id))throw Error('Invalid operation ID');return call(this,{action:'status',session:handle.session,connectionDocument:handle.connectionDocument,generation:handle.generation,id},{timeoutMs});},
 async initializeExecutor073(options={}){strict(options,[]);return this.executorInitialize073();},
 async runExecutorOperation073(options={}){strict(options,['handle','operationId','operation','timeoutMs']);return this.executorOperation073(options.handle,options.operationId,options.operation,{timeoutMs:options.timeoutMs??35000});},
 async inspectExecutorOperation073(options={}){strict(options,['handle','operationId','timeoutMs']);return this.executorStatus073(options.handle,options.operationId,{timeoutMs:options.timeoutMs??35000});}
};
function strict(o,keys){stringifyData066(o,{maxBytes:8192,phase:'input'});if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k)))throw Error('Invalid options');}
