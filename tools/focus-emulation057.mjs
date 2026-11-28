import {randomUUID,createHash} from 'node:crypto';
import {inspectData066} from './data-boundary066.mjs';
import {join} from 'node:path';
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {acquireSessionFlight} from './session-flight.mjs';
import {createOperation,updateOperation} from './operation-journal.mjs';

const marker=(c,id)=>join(c.dir,`focus-emulation057-${id}.json`);
function validate(c,h){if(!h||h.kind!=='focus-emulation057'||h.session!==c.session||!Number.isSafeInteger(h.tabId)||h.tabId<0||typeof h.generation!=='string'||typeof h.document!=='string'||typeof h.url!=='string'||typeof h.connectionDocument!=='string')throw Error('Invalid focus-emulation handle');}
const handleBinding=h=>createHash('sha256').update(JSON.stringify([h.kind,h.session,h.tabId,h.document,h.url,h.connectionDocument,h.generation])).digest('hex');
const leaseBinding=l=>createHash('sha256').update(JSON.stringify([l.owned,l.connectionDocument,l.creationId??null,l.claimedAt??null])).digest('hex');
const record=(h,lease,state)=>({generation:h.generation,session:h.session,state,handleBinding:handleBinding(h),leaseBinding:leaseBinding(lease)});
async function current(c,h,{targetURL=h.url,requireBinding=true}={}){
 validate(c,h);const lease=c.leases.get(h.tabId);if(!lease?.owned||lease.connectionDocument!==h.connectionDocument)throw Error('Task-owned lease or connection changed');
 const i=await c.identity(h.tabId);if(i.document!==h.document||typeof i.url!=='string'||!i.url||targetURL!==null&&i.url!==targetURL||c.leases.get(h.tabId)!==lease)throw Error('Focus-emulation source changed');
 const m=JSON.parse(await readFile(marker(c,h.tabId),'utf8'));if(m.generation!==h.generation||m.session!==h.session||m.state==='released')throw Error('Focus-emulation handle superseded or released');
 if(m.handleBinding===undefined||m.leaseBinding===undefined){if(m.handleBinding!==undefined||m.leaseBinding!==undefined)throw Error('Incomplete focus-emulation marker binding');if(requireBinding)throw Error('Original handle binding unavailable; legacy marker cannot safely establish the original handle');}
 else if(m.handleBinding!==handleBinding(h)||m.leaseBinding!==leaseBinding(lease))throw Error('Original handle or owned lease does not match marker');
 if(c.leases.get(h.tabId)!==lease||c.session!==h.session)throw Error('Focus-emulation lease or session changed');
 return {lease,identity:i,marker:m};
}
async function mark(c,h,state){const file=marker(c,h.tabId),old=JSON.parse(await readFile(file,'utf8')),tmp=file+'.'+randomUUID()+'.tmp';if(old.generation!==h.generation||old.session!==h.session)throw Error('Focus-emulation handle superseded');await writeFile(tmp,JSON.stringify({...old,state}),{flag:'wx',mode:0o600});await rename(tmp,file);}
async function command(c,h,enabled,{targetURL=h.url,requireBinding=true}={}){const id=randomUUID(),dir=join(c.dir,'operations');let op=await createOperation(dir,{id,identity:{session:h.session,browser:h.connectionDocument,tab:String(h.tabId),document:h.document},summary:`Focus emulation ${enabled?'enable':'disable'}`});op=await updateOperation(dir,id,{expectedRevision:op.revision,state:'dispatched'});try{await current(c,h,{targetURL,requireBinding});await c.cdp(h.tabId,'Emulation.setFocusEmulationEnabled',{enabled});await current(c,h,{targetURL,requireBinding});await updateOperation(dir,id,{expectedRevision:op.revision,state:'confirmed'});return id;}catch(e){await updateOperation(dir,id,{expectedRevision:op.revision,state:'unknown'}).catch(()=>{});e.operationId=id;throw e;}}

export const focusEmulation057Schemas={
 acquireFocusEmulation057:{type:'object',additionalProperties:false,required:['expectedDocument','acknowledge','acknowledgeUnknownPrior'],properties:{expectedDocument:{type:'string',minLength:1},acknowledge:{const:true},acknowledgeUnknownPrior:{const:true}}},
 releaseFocusEmulation057:{type:'object',additionalProperties:false,properties:{}},
 reconcileFocusEmulation057:{type:'object',additionalProperties:false,properties:{disable:{type:'boolean'},acknowledgeURLChange:{type:'boolean'}}}
};
export const focusEmulation057Methods={
 async acquireFocusEmulation057(tabId,{expectedDocument,acknowledge=false,acknowledgeUnknownPrior=false}={}){
  if(acknowledge!==true||acknowledgeUnknownPrior!==true||typeof expectedDocument!=='string'||!expectedDocument)throw Error('expectedDocument, acknowledge:true and acknowledgeUnknownPrior:true required');
  const lease=this.leases.get(tabId);if(!lease?.owned)throw Error('Task-owned tab required');const i=await this.identity(tabId);if(i.document!==expectedDocument||this.leases.get(tabId)!==lease)throw Error('Source changed');
  const h={kind:'focus-emulation057',session:this.session,tabId,document:i.document,url:i.url,connectionDocument:lease.connectionDocument,generation:randomUUID()};
  const flight=await acquireSessionFlight(this.dir,'environment');try{await mkdir(this.dir,{recursive:true,mode:0o700});try{await writeFile(marker(this,tabId),JSON.stringify(record(h,lease,'acquiring')),{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;const old=JSON.parse(await readFile(marker(this,tabId),'utf8'));if(old.state!=='released')throw Error('Focus emulation lease exists or cleanup is unknown');const tmp=marker(this,tabId)+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify(record(h,lease,'acquiring')),{flag:'wx',mode:0o600});await rename(tmp,marker(this,tabId));}
   try{const operationId=await command(this,h,true);await mark(this,h,'active');return {state:'active',handle:h,operationId,meaning:'CDP command accepted; simulated focus is not native focus or proof of physical user behavior. Prior override state cannot be read and will not be restored exactly.'};}catch(e){e.focusEmulationHandle=h;e.cleanup='unknown';throw e;}
  }finally{try{await flight.release();}catch(e){e.focusEmulationHandle=h;e.cleanup='unknown';throw e;}}
 },
 async releaseFocusEmulation057(handle){
  validate(this,handle);const flight=await acquireSessionFlight(this.dir,'environment');let attempted=false,operationId=null;try{try{const state=await current(this,handle,{requireBinding:true});if(state.marker.state!=='active')throw Error('Focus-emulation state is not confirmed active; reconcile before further reset');await mark(this,handle,'releasing');attempted=true;operationId=await command(this,handle,false,{requireBinding:true});await mark(this,handle,'released');return {state:'released',operationId,remainingHandle:null,meaning:'Disable command accepted on the pinned target; prior override state is unknown and exact restoration is not established.'};}catch(e){if(attempted)await mark(this,handle,'cleanup-unknown').catch(()=>{});return {state:'unknown',remainingHandle:handle,operationId:e.operationId??operationId,reason:e.message,meaning:'Cleanup could not be confirmed; do not replay without reconciling target and effects.'};}}finally{try{await flight.release();}catch(e){e.focusEmulationHandle=handle;e.cleanup='unknown';throw e;}}
 },
 async reconcileFocusEmulation057(handle,options={}){
  inspectData066(handle,{maxBytes:16384,maxNodes:32,maxDepth:3,phase:'input'});inspectData066(options,{maxBytes:1024,maxNodes:8,maxDepth:2,phase:'input'});
  validate(this,handle);if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['disable','acknowledgeURLChange'].includes(k))||options.disable!==undefined&&typeof options.disable!=='boolean'||options.acknowledgeURLChange!==undefined&&typeof options.acknowledgeURLChange!=='boolean')throw Error('Invalid focus reconciliation options');
  const {disable=false,acknowledgeURLChange=false}=options,flight=await acquireSessionFlight(this.dir,'environment');let attempted=false,operationId=null;
  try{try{
   const observed=await current(this,handle,{targetURL:null,requireBinding:true}),changed=observed.identity.url!==handle.url,status=observed.marker.state;
   if(!disable)return {state:'diagnostic',urlChanged:changed,markerState:status,disableEligible:status==='active',priorOverride:'unreadable',remainingHandle:handle,meaning:'Read-only identity and marker check; focus override state and exact restoration remain unknown.'};
   if(status!=='active')throw Error('Focus-emulation acquisition or cleanup outcome is uncertain; do not repeat reset automatically');
   if(changed&&!acknowledgeURLChange)throw Error('Explicit acknowledgeURLChange:true required before disabling after URL change');
   await mark(this,handle,'releasing');attempted=true;operationId=await command(this,handle,false,{targetURL:observed.identity.url,requireBinding:true});await mark(this,handle,'released');return {state:'released',operationId,urlChanged:changed,remainingHandle:null,priorOverride:'unreadable',meaning:'Disable command accepted on the pinned same document and observed URL; prior state cannot be restored exactly.'};
  }catch(e){if(attempted)await mark(this,handle,'cleanup-unknown').catch(()=>{});return {state:'unknown',remainingHandle:handle,operationId:e.operationId??operationId,reason:e.message,meaning:'No confirmed cleanup; reconcile before any further reset. No exact prior-state restoration is established.'};}}finally{try{await flight.release();}catch(e){e.focusEmulationHandle=handle;e.cleanup='unknown';throw e;}}
 }

};

// For in-process callers only: an explicit callback scope guarantees an attempted
// release even when the operation throws. Cross-process clients must release the
// returned handle explicitly; a crash cannot run finally.
export async function withFocusEmulation057(client,tabId,options,operation){
 if(typeof operation!=='function')throw Error('Explicit operation callback required');
 let acquired, value, operationError, caught=false, cleanup;
 try{acquired=await client.acquireFocusEmulation057(tabId,options);value=await operation(acquired.handle);}catch(e){caught=true;operationError=e instanceof Error?e:Object.assign(Error('Focus-emulated operation failed with a non-Error value'),{cause:e});}
 finally{if(acquired?.handle)try{cleanup=await client.releaseFocusEmulation057(acquired.handle);}catch(e){cleanup={state:'unknown',remainingHandle:acquired.handle,reason:e?.message??'release failed'};}}
 if(caught){operationError.focusCleanup=cleanup??(operationError.focusEmulationHandle?{state:'unknown',remainingHandle:operationError.focusEmulationHandle,reason:'Acquisition outcome is uncertain; reconcile before reset'}:{state:'not-acquired'});throw operationError;}
 return {value,acquisition:acquired,cleanup};
}
