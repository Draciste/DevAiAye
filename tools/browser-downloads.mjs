import {scriptValue} from './script-data.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {watchSetupFailure} from './browser-diagnostics.mjs';

const fingerprint=s=>createHash('sha256').update(s).digest('hex');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const warning='Page download events are deprecated/experimental. Completion is browser-reported, not a file-byte verification; no final path, pause/resume or detailed interruption reason is provided.';
const stateOf=items=>!items.length?'waiting':items.some(x=>!['completed','canceled'].includes(x.state))?'inProgress':items.every(x=>x.state==='completed')?'completed':'canceledOrInterrupted';
const validate=h=>{if(h?.kind!=='page-download'||!h.subscription||!Number.isSafeInteger(h.tabId))throw new Error('Original Page download observation handle required');};
// A GUID identifies a browser transfer, not a local file or an operation.
// Count repeated notices without multiplying the number of transfers. Once
// signals disagree a later sample cannot silently restore a terminal result.
function recordEvent(handle,event){
 const p=event?.params;
 const begin=event?.method==='Page.downloadWillBegin';
 if(!begin&&event?.method!=='Page.downloadProgress')return;
 if(typeof p?.guid!=='string'||!p.guid||p.guid.length>256){handle.observationLost=true;return;}
 const guid=p.guid;
 let item=Object.hasOwn(handle.items,guid)?handle.items[guid]:undefined;
 const lost=reason=>{
  handle.observationLost=true;
  if(item){item.state='unknown';item.reason=reason;}
 };
 if(begin){
  if(typeof p.url!=='string'||!p.url)return lost('missing-download-url');
  const hash=fingerprint(p.url);
  if(handle.urlHash&&hash!==handle.urlHash){
   if(item)return lost('conflicting-download-url');
   // Remember excluded identities across batches without retaining their URLs.
   const excluded=handle.excludedGuidHashes??=[],key=fingerprint(guid);
   if(!excluded.includes(key)){
    if(excluded.length>=128)return lost('excluded-item-limit');
    excluded.push(key);
   }
   return;
  }
  if(!item){
   if(Object.keys(handle.items).length>=128)return lost('item-limit');
   item={guid,suggestedFilename:p.suggestedFilename,receivedBytes:0,totalBytes:0,state:'inProgress',
    lastProgress:null,beginEvents:1,terminalEvents:0,sourceHash:hash};
   Object.defineProperty(handle.items,guid,{value:item,writable:true,configurable:true,enumerable:true});
   if(handle.excludedGuidHashes?.includes(fingerprint(guid)))lost('conflicting-download-url');
   const op=handle.activeOperation;
   if(op&&event.seq>op.baseline&&!op.knownGuids.includes(guid)&&!op.candidateGuids.includes(guid))op.candidateGuids.push(guid);
  }else{
   if(item.beginEvents!=null)item.beginEvents++;
   if((item.sourceHash&&item.sourceHash!==hash)||item.suggestedFilename!==p.suggestedFilename)lost('conflicting-download-begin');
  }
  return;
 }
 // Progress can also belong to a transfer outside the URL filter or one
 // which began before the watch. It must not create a post-action candidate.
 if(!item||item.state==='unknown')return;
 if(!['inProgress','completed','canceled'].includes(p.state)||
    ![p.receivedBytes,p.totalBytes].every(n=>Number.isSafeInteger(n)&&n>=0))return lost('invalid-download-progress');
 if(p.totalBytes>0&&(p.receivedBytes>p.totalBytes||p.state==='completed'&&p.receivedBytes!==p.totalBytes)){
  item.reportedState=p.state;
  return lost('inconsistent-download-bytes');
 }
 if(p.state!=='inProgress'&&item.terminalEvents!=null)item.terminalEvents++;
 if(['completed','canceled'].includes(item.state)){
  if(p.state!==item.state||item.receivedBytes!==p.receivedBytes||item.totalBytes!==p.totalBytes)
   lost('conflicting-download-progress');
  return;
 }
 if(p.receivedBytes>item.receivedBytes)item.lastProgress=event.at;
 item.receivedBytes=p.receivedBytes;item.totalBytes=p.totalBytes;item.state=p.state;
 if(p.state==='canceled')item.reason='canceled or interrupted; protocol does not distinguish the cause';
}

export const downloadMethods={
 async prepareDownload(tabId,{url,ttlMs=900000,capacity=512,maxBytes=1048576}={}){
  if(url){const u=new URL(url);if(!['http:','https:','blob:'].includes(u.protocol)||u.username||u.password)throw new Error('Unsupported download URL');}
  const subscription=await this.watch(tabId,['Page.downloadWillBegin','Page.downloadProgress'],{ttlMs,capacity,maxBytes});
  try{await this.cdp(tabId,'Page.enable');}
  catch(e){
   throw await watchSetupFailure(e,{observer:'prepareDownload',tabId,watch:subscription.handle,expiresAt:subscription.expiresAt},
    ()=>this.closeWatch(subscription.handle));
  }
  return {kind:'page-download',tabId,subscription:subscription.handle,expiresAt:subscription.expiresAt,cursor:0,urlHash:url?fingerprint(url):null,items:{},observationLost:false,warnings:[warning]};
 },
 async downloadStatus(handle,{deadline=Infinity,maxBatches=32}={}){
  validate(handle);
  if((deadline!==Infinity&&!Number.isFinite(deadline))||!Number.isSafeInteger(maxBatches)||maxBatches<1||maxBatches>10000)throw new Error('Invalid observation budget');
  let batch,batches=0,backlog=false;
  do{
   batch=await this.readWatch(handle.subscription,{after:handle.cursor,limit:1000});batches++;
   if(batch.reset||batch.closed||batch.dropped||batch.tabId!==handle.tabId||Date.now()>=handle.expiresAt||handle.closed)handle.observationLost=true;
   if(handle.closeUnconfirmed&&(batch.closed===true||batch.reset===false&&batch.closed===false&&batch.tabId===handle.tabId)){
    if(batch.closed===true)handle.closed=true;
    delete handle.closeUnconfirmed;
   }
   if(batch.rejected||!Array.isArray(batch.entries))handle.observationLost=true;
   if(batch.tabId===handle.tabId&&Array.isArray(batch.entries)){
    for(const event of batch.entries)recordEvent(handle,event);
   }
   handle.cursor=batch.cursor??handle.cursor;
   backlog=!!batch.next;
  }while(backlog&&batches<maxBatches&&Date.now()<deadline);
  const items=Object.values(handle.items);
  const state=handle.observationLost?'unknown':backlog?'partial':stateOf(items);
  const op=handle.activeOperation;
  const candidates=op?.candidateGuids.flatMap(g=>Object.hasOwn(handle.items,g)?[handle.items[g]]:[])??[];
  const operationObservation=op?{id:op.id,baseline:op.baseline,candidates,attribution:'Candidates appeared after the baseline; timing and matching URL do not establish causation.',state:handle.observationLost?'unknown':backlog?'partial':op.candidateGuids.length?'ambiguous':'waiting',candidateState:handle.observationLost?'unknown':backlog?'partial':stateOf(candidates)}:undefined;
  return {state,items,...(operationObservation?{operationObservation}:{}),observation:{distinctGuids:items.length,fileDelivery:'unverified',lost:handle.observationLost,closed:!!batch.closed||!!handle.closed,...(handle.closeUnconfirmed?{closeState:'unconfirmed'}:{}),reset:!!batch.reset,cursor:handle.cursor,expiresAt:handle.expiresAt,backlog,batches},warnings:handle.warnings,meaning:state==='unknown'?'Observation unavailable or incomplete; reconcile actual effects before retry.':state==='partial'?'Observation has unread backlog; continue reading before drawing conclusions.':warning};
 },
 async waitDownload(handle,{timeoutMs=30000,intervalMs=750,maxBatches=32}={}){
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<0||timeoutMs>3600000||!Number.isSafeInteger(intervalMs)||intervalMs<100||intervalMs>10000)throw new Error('Invalid observation budget');
  const end=Date.now()+timeoutMs;let samples=0;
  for(;;){const r=await this.downloadStatus(handle,{deadline:end,maxBatches});samples++;const candidateTerminal=r.operationObservation?.state==='ambiguous'&&['completed','canceledOrInterrupted'].includes(r.operationObservation.candidateState);const terminal=r.operationObservation?r.operationObservation.state==='unknown'||candidateTerminal:['completed','canceledOrInterrupted','unknown'].includes(r.state);const timedOut=!terminal&&Date.now()>=end;
   if(terminal||timedOut||r.observation.backlog)return {...r,observation:{...r.observation,samples,timedOut},...(timedOut?{meaning:'Observation timed out; download is not declared failed. Reconcile before retry.'}:candidateTerminal?{meaning:'Candidate download reached a terminal state; causal attribution to the operation remains unresolved.'}:{})};
   await sleep(Math.min(intervalMs,end-Date.now()));}
 },
 async closeDownload(handle){
  validate(handle);
  try {
   const result=await this.closeWatch(handle.subscription);
   if(result?.closed===true){handle.closed=true;delete handle.closeUnconfirmed;}
   return result;
  } catch(error) {
   if(error.dispatch!=='not-attempted'||error.effectUnknown===true)handle.closeUnconfirmed=true;
   throw error;
  }
 },
 async startDownload(tabId,url,{id,handle,beforeDispatch}={}){
  if(typeof url!=='string'||typeof id!=='string'||!id||!handle||handle.tabId!==tabId||handle.urlHash!==fingerprint(url))throw new Error('Prepare and persist a URL-bound observation handle and unique operation id first');
  validate(handle);if(beforeDispatch!==undefined&&typeof beforeDispatch!=='function')throw new Error('beforeDispatch must be a function');const u=new URL(url);if(!['http:','https:','blob:'].includes(u.protocol)||u.username||u.password)throw new Error('Unsupported download URL');
  if(handle.closed||handle.observationLost||!Number.isFinite(handle.expiresAt)||Date.now()>=handle.expiresAt)throw new Error('Download observation is closed, expired or incomplete; prepare a new watch');
  const lease=this.leases?.get(tabId);
  if(!lease||lease.connectionDocument!==handle.subscription.connectionDocument)throw new Error('Download watch belongs to a different connection or target lease');
  const info=await this.info();
  if(info.connectionDocument!==lease.connectionDocument||!info.tabIds.includes(tabId))throw new Error('Download watch connection or target is no longer active');
  const before=await this.downloadStatus(handle);
  if(before.state==='unknown'||before.observation.backlog||handle.closeUnconfirmed||Date.now()>=handle.expiresAt)throw new Error('Download observation is closed, expired, incomplete or has backlog; no activation performed');
  if(handle.activeOperation)throw new Error('This watch is already bound to an operation; reconcile it and prepare a fresh watch for a different activation');
  handle.activeOperation={id,baseline:handle.cursor,knownGuids:Object.keys(handle.items),candidateGuids:[],lifecycle:'prepared; dispatch outcome requires operation journal'};
  if(beforeDispatch)await beforeDispatch(handle);
  const finalCheck=await this.readWatch(handle.subscription,{after:handle.cursor,limit:1});
  if(finalCheck.closed||finalCheck.reset||finalCheck.dropped||finalCheck.tabId!==tabId||Date.now()>=handle.expiresAt){handle.observationLost=true;throw new Error('Download observation became unavailable before activation');}
  const linkId='devaiaye-download-'+randomUUID();
  const result=await this.effect(tabId,{id,summary:'Explicit download link activation (not file completion)',code:`async target=>{await target.evaluate(({url,id})=>{const a=document.createElement('a');a.id=id;a.href=url;a.download='';a.textContent='DevAiAye: download';a.style.cssText='position:fixed;top:4px;left:4px;z-index:2147483647;background:white;color:black;padding:8px';document.body.append(a);},${scriptValue({url,id:linkId})});try{await target.locator('#'+${scriptValue(linkId)}).click({timeout:5000,noWaitAfter:true});}finally{await target.evaluate(id=>document.getElementById(id)?.remove(),${scriptValue(linkId)});}return {verified:true,meaning:'Link activated once by browser input; watch the separately prepared observer for browser outcome.'};}`});
  return {operation:result.operation,handle,meaning:'Activation acknowledged; download completion and saved file remain separate observations.'};
 }
};





