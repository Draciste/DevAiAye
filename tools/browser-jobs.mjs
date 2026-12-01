import {scriptValue} from './script-data.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {mkdir,open,opendir,readdir,writeFile,rename} from 'node:fs/promises';
import path from 'node:path';
import {jobRuntime} from './job-runtime.mjs';
import {createOperation,readOperation,updateOperation} from './operation-journal.mjs';
import {inspectSession} from './session-inspect.mjs';
import {readBoundedJSON} from './bounded-json.mjs';
import {createAtomicReplacer} from './atomic-replace.mjs';
import {validateStartBrowserJob083,validateCloseOwnBrowserJobs083,validateCloseAllOwnBrowserJobs083} from './lifecycle083-schema.mjs';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex'),idOK=v=>typeof v==='string'&&/^[\w-]{1,96}$/.test(v);
const integer=(v,min,max,name)=>{if(!Number.isSafeInteger(v)||v<min||v>max)throw Error('Invalid '+name);return v;};
const docKey=i=>hash([i.document,i.url]);
const validPostcondition=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===2&&Object.keys(p).every(k=>['selector','text'].includes(k))&&typeof p.selector==='string'&&p.selector.trim().length>0&&p.selector.length<=2048&&typeof p.text==='string'&&p.text.length>0&&p.text.length<=4096;
const own=(c,tabId)=>{const l=c.leases.get(tabId);if(!l?.owned)throw Error('Task-owned disposable target required');return l;};
const handleOK=h=>h?.kind==='browser-job-handle'&&h.version===1&&idOK(h.id)&&Number.isSafeInteger(h.tabId)&&idOK(h.session)&&/^[a-f0-9]{64}$/.test(h.connectionKey||'')&&/^[a-f0-9]{64}$/.test(h.documentKey||'')&&['read','effect'].includes(h.mode);
// Capture the original claim, rather than adopting a replacement after an await.
function claimGuard(c,tabId,{requireOwned=false}={}){
 const lease=c.leases.get(tabId),session=c.session,connection=lease?.connectionDocument,generation=lease?.claimGeneration,owned=lease?.owned;
 const check=()=>{if(!lease||c.session!==session||c.leases.get(tabId)!==lease||lease.connectionDocument!==connection||lease.claimGeneration!==generation||lease.owned!==owned||(requireOwned&&owned!==true))throw Object.assign(Error('Original browser job claim changed'),{code:'JOB_CLAIM_CHANGED',dispatch:'not-attempted',effectUnknown:false});};
 check();return {lease,session,connection,generation,check};
}
async function invoke(c,h,op){
 if(!handleOK(h))throw Error('Invalid browser job handle');const l=c.leases.get(h.tabId);if(!l||h.session!==c.session||hash(l.connectionDocument)!==h.connectionKey||(h.claimGeneration!==undefined&&h.claimGeneration!==l.claimGeneration))return {kind:'browser-job',state:'unavailable',effect:'unknown',reason:'connection_or_claim_changed',handle:h};
 const guard=claimGuard(c,h.tabId),i=await c.identity(h.tabId);guard.check();if(docKey(i)!==h.documentKey)return {kind:'browser-job',state:'unavailable',effect:'unknown',reason:'document_changed',handle:h};
 const r=await c.evaluateIsolated(h.tabId,{expression:`(${jobRuntime.toString()})(${scriptValue({op,id:h.id,expectedIdentity:i})})`,maxChars:500000,timeoutMs:3000,admissionGuard:guard.check});
 if(r.truncated||!r.value||typeof r.value.error==='string'||docKey(r.value.identity)!==h.documentKey)return {kind:'browser-job',state:'unavailable',effect:'unknown',reason:typeof r.value?.error==='string'?r.value.error:'source_or_output_unavailable',handle:h};
 const {identity,...data}=r.value;return {kind:'browser-job',...data,handle:h,effect:h.mode==='effect'?'unverified':'caller-declared-read',applicationVerified:false};
}
const handleKey=h=>hash([h.id,h.tabId,h.session,h.connectionKey,h.claimGeneration??null,h.documentKey,h.mode,h.expiresAt]);
function closeReceipt(handle,result){const receipt={kind:'browser-job-close-receipt',version:1,id:handle.id,handleKey:handleKey(handle),closed:true,observedAt:new Date().toISOString()};for(const key of ['state','cancellation','stopConfirmed','effect'])if(typeof result[key]==='boolean'||typeof result[key]==='string')receipt[key]=typeof result[key]==='string'?result[key].slice(0,1024):result[key];return receipt;}
async function closedReceipt(c,h){
 try{const r=await readBoundedJSON(path.join(c.dir,'jobs','closed',h.id+'.json'),{maxBytes:8192,maxNodes:32,maxDepth:3});if(r.kind!=='browser-job-close-receipt'||r.version!==1||r.id!==h.id||r.handleKey!==handleKey(h)||r.closed!==true||typeof r.observedAt!=='string'||!Number.isFinite(Date.parse(r.observedAt)))throw Error('Invalid close receipt');return {...closeReceipt(h,r),observedAt:r.observedAt,handle:h,historical:true,browserChecked:false,applicationVerified:false,meaning:'Historical close acknowledgement for this exact handle; no browser call, current document check, rollback or side-effect verification.'};}catch(e){if(e.code==='ENOENT')return null;throw Object.assign(Error('Saved job close receipt is unreadable or mismatched; preserve evidence and inspect before cleanup'),{code:'JOB_CLOSE_RECEIPT_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:true});}
}
export const jobMethods={
 async startBrowserJob(tabId,options={}){
  validateStartBrowserJob083(options);
  const {id=randomUUID(),functionCode,mode='read',summary='Task-owned browser job',ttlMs=30000,maxResultBytes=32768,acknowledgeImpact=false,postcondition}=options;
  let h,op,attempted=false;const operationDir=path.join(this.dir,'operations');
  try{
   if(mode==='effect')this.warn('BACKGROUND EFFECT: cancellation is cooperative; timeout/detach is not rollback. Explicit outcome verification required.');
   own(this,tabId);const guard=claimGuard(this,tabId,{requireOwned:true}),identity=await this.identity(tabId);guard.check();h={kind:'browser-job-handle',version:1,id,tabId,session:guard.session,connectionKey:hash(guard.connection),...(guard.generation!==undefined?{claimGeneration:guard.generation}:{}),documentKey:docKey(identity),mode,expiresAt:Date.now()+ttlMs};
   const dir=path.join(this.dir,'jobs');await mkdir(dir,{recursive:true,mode:0o700});guard.check();const f=await open(path.join(dir,id+'.json'),'wx',0o600);try{await f.writeFile(JSON.stringify(h));}finally{await f.close();}guard.check();
   if(mode==='effect'){op=await createOperation(operationDir,{id,identity:{session:guard.session,browser:guard.connection,tab:String(tabId),document:identity.document},summary});guard.check();op=await updateOperation(operationDir,id,{expectedRevision:op.revision,state:'dispatched'});}
   guard.check();attempted=true;const r=await this.evaluateIsolated(tabId,{expression:`(${jobRuntime.toString()})(${scriptValue({op:'start',id,ttlMs,maxResultBytes,expectedIdentity:identity,postcondition})},(${functionCode}))`,maxChars:500000,timeoutMs:3000,admissionGuard:guard.check});
   if(r.truncated||!r.value||typeof r.value.error==='string'||docKey(r.value.identity)!==h.documentKey)throw Error(r.value?.error||'Job launch source/result unavailable');
   (this.ownJobs??=new Map()).set(id,h);const {identity:ignored,...data}=r.value;return {kind:'browser-job',...data,handle:h,applicationVerified:false,effect:mode==='effect'?'unverified':'caller-declared-read'};
  }catch(e){
   const notAttempted=!attempted||e.dispatch==='not-attempted'||e.dispatch==='not-dispatched';
   if(op){try{let current=await readOperation(operationDir,id);if(current.id===op.id&&current.summary===op.summary&&JSON.stringify(current.identity)===JSON.stringify(op.identity)&&['prepared','dispatched'].includes(current.state)&&(current.revision===op.revision||(!attempted&&op.state==='prepared'&&current.state==='dispatched'&&current.revision===op.revision+1)))current=await updateOperation(operationDir,id,{expectedRevision:current.revision,state:notAttempted?'failed':'unknown'});e.operation=current;}catch(journalError){e.journalError=String(journalError.code||'JOURNAL_UPDATE_FAILED');}}
   if(h)e.handle=h;if(op)e.operationId=id;else if(mode==='effect')e.requestedOperationId=id;
   e.dispatch=notAttempted?'not-attempted':(e.dispatch??'attempted-effect-unknown');e.effectUnknown=!notAttempted;e.phase=notAttempted?'job-preparation':'job-launch-or-result';throw e;
  }
 },
 async readBrowserJob(handle){return invoke(this,handle,'read');},
 async cancelBrowserJob(handle){return invoke(this,handle,'cancel');},
 async closeBrowserJob(handle){
  if(!handleOK(handle))throw Error('Invalid browser job handle');const saved=await closedReceipt(this,handle);if(saved){this.ownJobs?.delete(handle.id);return saved;}
  const r=await invoke(this,handle,'close');if(r.closed===true){const receipt=closeReceipt(handle,r),dir=path.join(this.dir,'jobs','closed');try{await mkdir(dir,{recursive:true,mode:0o700});await writeFile(path.join(dir,handle.id+'.json'),JSON.stringify(receipt),{flag:'wx',mode:0o600});}catch(cause){if(cause.code!=='EEXIST'||!await closedReceipt(this,handle))throw Object.assign(Error('Browser job close returned, but durable close evidence could not be saved; inspect before retrying'),{code:'JOB_CLOSE_RECEIPT_FAILED',closureState:'closed-observed',dispatch:'command-completed',effectUnknown:handle.mode==='effect',handle,closeReceipt:receipt,cause});}}
  if(r.closed||r.state==='unavailable')this.ownJobs?.delete(handle.id);return r;
 },
 async closeOwnBrowserJobs(options={}){validateCloseOwnBrowserJobs083(options);const {maxItems=100,cursor=0}=options;const handles=new Map(),results=[];let scanned=0,skipped=0,truncated=false,enumeration='complete';for(const h of this.ownJobs?.values()||[])handles.set(h.id,h);try{const dir=await opendir(path.join(this.dir,'jobs'));for await(const entry of dir){if(skipped<cursor){skipped++;continue;}if(scanned>=maxItems){truncated=true;break;}scanned++;if(!entry.isFile()||!/^[\w-]{1,96}\.json$/.test(entry.name))continue;try{const h=await readBoundedJSON(path.join(this.dir,'jobs',entry.name),{maxBytes:4096});if(!handleOK(h)||h.session!==this.session||entry.name!==h.id+'.json'){results.push({state:'unavailable',effect:'unknown',reason:'invalid_saved_handle'});continue;}handles.set(h.id,h);}catch{results.push({state:'unavailable',effect:'unknown',reason:'saved_handle_unreadable'});}}}catch(e){if(e.code!=='ENOENT')enumeration='unavailable';}for(const h of handles.values()){try{if(!this.leases.get(h.tabId)?.owned&&!await closedReceipt(this,h)){results.push({id:h.id,state:'unavailable',effect:'unknown',reason:'owned_claim_unavailable'});continue;}results.push(await this.closeBrowserJob(h));}catch{results.push({state:'unavailable',effect:'unknown',id:h.id});}}return {kind:'own-job-cleanup',results,enumeration,scanned,truncated,cursor,nextCursor:truncated?cursor+scanned:null,meaning:'Cancellation is cooperative; a requested stop or unavailable job does not prove execution stopped. Continue with nextCursor. Directory enumeration order can change between calls; concurrent changes may cause gaps or duplicates, so reconcile or restart after changes.'};},
 async closeAllOwnBrowserJobs(options={}){
  validateCloseAllOwnBrowserJobs083(options);const {maxItems=100,maxPages=100,timeoutMs=30000}=options;const results=[],seen=new Set(),limit=maxItems*maxPages,deadline=performance.now()+timeoutMs;let scanned=0,truncated=false,enumeration='complete',limitReason=null;
  const stop=reason=>{truncated=true;limitReason??=reason;};
  const close=async h=>{
   if(seen.has(h.id))return;
   if(performance.now()>=deadline||seen.size>=limit){stop(performance.now()>=deadline?'deadline':'action-limit');return;}
   seen.add(h.id);
   try{if(!this.leases.get(h.tabId)?.owned&&!await closedReceipt(this,h)){results.push({id:h.id,state:'unavailable',effect:'unknown',reason:'owned_claim_unavailable'});return;}const r=await this.closeBrowserJob(h),receipt={id:h.id};for(const key of ['state','closed','cancellation','stopConfirmed','effect','reason','historical','browserChecked'])if(typeof r[key]==='boolean'||typeof r[key]==='string')receipt[key]=typeof r[key]==='string'?r[key].slice(0,1024):r[key];results.push(receipt);}catch{results.push({id:h.id,state:'unavailable',effect:'unknown'});}
  };
  for(const h of this.ownJobs?.values()||[]){await close(h);if(truncated)break;}
  // One iterator remains open across pages, so saved-only jobs beyond page one
  // receive a close request before detach. Files/IDs remain as no-replay evidence.
  if(!truncated)try{
   const dir=await opendir(path.join(this.dir,'jobs'));
   for await(const entry of dir){
    if(performance.now()>=deadline){stop('deadline');break;}
    if(!entry.isFile()||!/^[\w-]{1,96}\.json$/.test(entry.name)||seen.has(entry.name.slice(0,-5)))continue;
    if(scanned>=limit){stop('scan-limit');break;}
    scanned++;
    try{const h=await readBoundedJSON(path.join(this.dir,'jobs',entry.name),{maxBytes:4096});if(!handleOK(h)||h.session!==this.session||entry.name!==h.id+'.json'){results.push({state:'unavailable',effect:'unknown',reason:'invalid_saved_handle'});continue;}await close(h);if(truncated)break;}
    catch{results.push({state:'unavailable',effect:'unknown',reason:'saved_handle_unreadable'});}
   }
  }catch(e){if(e.code!=='ENOENT')enumeration='unavailable';}
  return {kind:'own-job-cleanup',results,enumeration,scanned,pages:Math.ceil(scanned/maxItems),maxPages,truncated,limitReason,cleanupActions:seen.size,timeoutMs,nextCursor:truncated?scanned:null,meaning:'Deadline bounds new cleanup admission; in-flight commands may settle after it. Bounded saved-job pages were processed in one enumeration. Cleanup receipts omit job progress/results. Cancellation is cooperative; requested, failed or unavailable cleanup does not prove spawned work stopped. Truncation or concurrent directory changes require explicit reconciliation before detaching/replay.'};
 },
 async verifyBrowserJob(handle,postcondition){
  if(!validPostcondition(postcondition))throw Error('Exact selector and nonempty text postcondition required');if(!handleOK(handle))throw Error('Invalid browser job handle');const guard=claimGuard(this,handle.tabId);
  if(handle.session!==guard.session||handle.connectionKey!==hash(guard.connection)||(handle.claimGeneration!==undefined&&handle.claimGeneration!==guard.generation))throw Object.assign(Error('Original browser job claim changed'),{code:'JOB_CLAIM_CHANGED',dispatch:'not-attempted',effectUnknown:false});
  const r=await this.readBrowserJob(handle);guard.check();if(handle.mode!=='effect'||!['completed','failed','stopped'].includes(r.state))throw Error('A terminal effect job and explicit postcondition are required');
  const check=await this.waitForState(handle.tabId,postcondition);guard.check();const dir=path.join(this.dir,'operations');let op=await readOperation(dir,handle.id);guard.check();
  const current=await this.identity(handle.tabId);guard.check();if(op.identity.session!==guard.session||op.identity.browser!==guard.connection||op.identity.tab!==String(handle.tabId)||op.identity.document!==current.document||docKey(current)!==handle.documentKey)throw Error('Job operation source mismatch');const verified=check.state==='ready'&&check.observed&&docKey(check.observed)===handle.documentKey;
  const contract=r.contract,transition=verified&&r.state==='completed'&&contract?.before===false&&contract.selector===postcondition.selector&&contract.text===postcondition.text;
  if(transition&&['dispatched','unknown'].includes(op.state))op=await updateOperation(dir,handle.id,{expectedRevision:op.revision,state:'confirmed'},{replaceFile:createAtomicReplacer({renameFile:async(from,to)=>{guard.check();return rename(from,to);}})});
  return {kind:'browser-job-verification',state:transition?'observed':verified?'observed-current-state':'unverified',transitionObserved:transition,operation:op,check,basis:'A transition of the selected predicate is not proof of causation, rollback, or all side effects; failed/stopped or missing/preexisting contracts remain unconfirmed.'};
 },
 async recoverySummary({maxItems=30,checkBrowser=false}={}){
  integer(maxItems,1,100,'maxItems');if(typeof checkBrowser!=='boolean')throw Error('Invalid checkBrowser');const session=await inspectSession({root:this.root,session:this.session,stateRoot:this.paths.mode==='explicit-user-state'?path.dirname(this.dir):undefined,maxOperations:maxItems});
  const jobs=[];let names=[];try{names=await readdir(path.join(this.dir,'jobs'));}catch(e){if(e.code!=='ENOENT')throw e;}
  names=names.filter(n=>/^[\w-]{1,96}\.json$/.test(n));for(const n of names.slice(0,maxItems)){try{const h=await readBoundedJSON(path.join(this.dir,'jobs',n),{maxBytes:4096});if(!handleOK(h)||h.session!==this.session)continue;const historical=await closedReceipt(this,h);jobs.push(historical??(checkBrowser?await this.readBrowserJob(h):{handle:h,state:'not-checked',expiryPassed:Date.now()>h.expiresAt}));}catch{jobs.push({state:'unavailable',reason:'job_record_unreadable'});}}
  return {kind:'recovery-summary',session,jobs,browserChecked:checkBrowser,coverage:{jobsAvailable:names.length,jobsRead:jobs.length,jobsTruncated:names.length>maxItems},next:'Reconcile unknown/dispatched effects before replay; restored IDs do not establish live document identity.'};
 },
 async createHandoff(tabId,{reason='interruption',next='Revalidate source and reconcile effects',operationIds=[],checkpoints=[],ttlMs=86400000}={}){
  if(!['login','permission','manual','resource','interruption','unknown'].includes(reason)||typeof next!=='string'||!next||next.length>512||!Array.isArray(operationIds)||operationIds.length>30||operationIds.some(x=>!idOK(x))||!Array.isArray(checkpoints)||checkpoints.length>20||checkpoints.some(x=>typeof x!=='string'||x.length>1024))throw Error('Invalid handoff');integer(ttlMs,1000,604800000,'handoff TTL');
  const guard=claimGuard(this,tabId);
  const identity=await this.identity(tabId);guard.check();
  const id=randomUUID(),h={kind:'browser-handoff',version:1,id,session:guard.session,tabId,connectionKey:hash(guard.connection),documentKey:docKey(identity),document:identity.document,owned:guard.lease.owned===true,...(guard.generation!==undefined?{claimGeneration:guard.generation}:{}),reason,next,operationIds,checkpoints,createdAt:new Date().toISOString(),expiresAt:Date.now()+ttlMs,meaning:'Cooperative work evidence, not authority; caller text/paths may be sensitive. Do not include secrets.'};
  await mkdir(path.join(this.dir,'handoffs'),{recursive:true,mode:0o700});guard.check();
  await writeFile(path.join(this.dir,'handoffs',id+'.json'),JSON.stringify(h),{flag:'wx',mode:0o600});guard.check();return h;
 },
 async resumeHandoff(h){
  if(h?.kind!=='browser-handoff'||h.version!==1||!idOK(h.id)||h.session!==this.session||!Number.isSafeInteger(h.tabId)||!Number.isSafeInteger(h.expiresAt)||h.expiresAt<0||typeof h.document!=='string'||![h.connectionKey,h.documentKey].every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x))||!Array.isArray(h.operationIds)||h.operationIds.length>30||h.operationIds.some(x=>!idOK(x)))throw Error('Invalid handoff');
  let guard,source='unavailable';
  if(this.leases.has(h.tabId)){
   guard=claimGuard(this,h.tabId);
   if(hash(guard.connection)!==h.connectionKey||h.owned!==(guard.lease.owned===true)||h.claimGeneration!==undefined&&h.claimGeneration!==guard.generation)source='claim-changed';
   else if(h.claimGeneration===undefined||guard.generation===undefined)source='claim-generation-unverified';
   else try{source=docKey(await this.identity(h.tabId))===h.documentKey?'matching':'changed';guard.check();}catch{source='claim-or-source-unavailable';}
  }
  const unresolved=[];for(const id of h.operationIds)try{const op=await readOperation(path.join(this.dir,'operations'),id);if(op.identity.session!==this.session||op.identity.tab!==String(h.tabId)||hash(op.identity.browser)!==h.connectionKey||op.identity.document!==h.document||!['confirmed','failed'].includes(op.state))unresolved.push({id,state:op.state,action:'reconcile'});}catch{unresolved.push({id,state:'unavailable',action:'inspect evidence'});}
  if(source==='matching')try{
   guard.check();
   if(docKey(await this.identity(h.tabId))!==h.documentKey)source='changed';
   guard.check();
  }catch{source='claim-or-source-unavailable';}
  const expired=Date.now()>h.expiresAt;return {kind:'handoff-resume-check',state:expired?'expired':source==='matching'&&!unresolved.length?'ready-for-caller':'attention-required',source,unresolved,expired,reason:h.reason,next:h.next,effectsDispatched:false,meaning:'No attachment, target remapping, permission change or replay was performed.'};
 },
 async focusInfo(tabId){
  if(!this.leases.has(tabId))throw Error('Claim required');const r=await this.run(`async page=>{const candidates=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html'));const t=candidates.length===1?candidates[0]:null;if(!t)throw Error('Connection unavailable');return t.evaluate(async id=>{const target=await chrome.tabs.get(id),self=await chrome.tabs.getCurrent(),status=await chrome.runtime.sendMessage({type:'getConnectionStatus'}),own=status.connections.filter(c=>c.connectedTabIds.includes(self.id));const contexts=await chrome.runtime.getContexts({contextTypes:['TAB'],tabIds:[self.id]});if(contexts.find(c=>c.documentId)?.documentId!==${scriptValue(this.leases.get(tabId).connectionDocument)}||own.length!==1||!own[0].connectedTabIds.includes(id))throw Error('Target not connected');const active=await chrome.tabs.query({windowId:target.windowId,active:true});let focused=null;try{focused=(await chrome.windows.get(target.windowId)).focused;}catch{}return {tabId:id,activeTabId:active[0]?.id??null,targetActive:target.active===true,windowFocused:focused,discarded:target.discarded===true,frozen:typeof target.frozen==='boolean'?target.frozen:null,status:target.status};},${scriptValue(tabId)});}`);
  return {kind:'focus-info',...r,dialogState:'not-observed; native focus does not prove absence of a modal',effectsDispatched:false,limits:['No focus was changed','No other tab URLs, titles or cookies collected','Browser focus and DOM keyboard focus are different']};
 }
};
