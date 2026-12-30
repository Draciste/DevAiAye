import {withDOMReader} from './dom-native057.mjs';
import {scriptValue} from './script-data.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {domWatchRuntime} from './dom-watch-runtime.mjs';
import {safeResourceURL} from './browser-inspection.mjs';

const clients=new WeakMap();
const getMap=c=>{let m=clients.get(c);if(!m){m=new Map();clients.set(c,m);}return m;};
const fail=(code,message)=>Object.assign(new Error(message),{code});
const uint=(v,d,min,max,n)=>{v??=d;if(!Number.isSafeInteger(v)||v<min||v>max)throw fail('DOM_WATCH_INVALID','Invalid '+n);return v;};
const bool=(v,d,n)=>{v??=d;if(typeof v!=='boolean')throw fail('DOM_WATCH_INVALID','Invalid '+n);return v;};
const find=(tree,id)=>{const pending=[tree];let n=0;while(pending.length){if(++n>100000)throw fail('DOM_WATCH_FRAME_LIMIT','Frame tree limit');const x=pending.pop();if(x?.frame?.id===id)return x.frame;pending.push(...(x?.childFrames||[]));}return null;};
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const frameURL=f=>String(f?.url??'')+String(f?.urlFragment??'');
const frameKey=f=>digest([f?.id,f?.parentId??null,f?.loaderId??null,frameURL(f)]);
const mainKey=i=>digest([i?.document,i?.url]);
const documentKey=i=>digest([i?.document,i?.url]);
const values=(o,allowed)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))throw fail('DOM_WATCH_INVALID','Invalid options');};
function opts(o){
 values(o,['selector','frameId','ttlMs','maxRecords','maxBytes','maxPerBatch','mode','acknowledgeContent','watchAttributes','watchText','attributes','maxTextChars']);
 const selector=o.selector??'body';if(typeof selector!=='string'||!selector.trim()||selector.length>512)throw fail('DOM_WATCH_INVALID','Invalid selector');
 if(o.frameId!==undefined&&(typeof o.frameId!=='string'||!o.frameId||o.frameId.length>256))throw fail('DOM_WATCH_INVALID','Invalid frameId');
 const mode=o.mode??'signal';if(!['signal','content'].includes(mode))throw fail('DOM_WATCH_INVALID','Invalid mode');
 if(mode==='content'&&o.acknowledgeContent!==true)throw fail('DOM_WATCH_CONTENT_ACK_REQUIRED','Content mode can expose sensitive page data and costs more; acknowledgeContent:true required');
 const attrs=o.attributes??[];if(!Array.isArray(attrs)||attrs.length>8||attrs.some(a=>typeof a!=='string'||! /^(?:title|alt|aria-label|role|class)$/.test(a)))throw fail('DOM_WATCH_INVALID','Only explicitly allowlisted non-form attribute names may be summarized');
 return {selector,frameId:o.frameId,ttlMs:uint(o.ttlMs,30000,100,3600000,'ttlMs'),maxRecords:uint(o.maxRecords,200,1,1000,'maxRecords'),maxBytes:uint(o.maxBytes,32768,1024,131072,'maxBytes'),maxPerBatch:uint(o.maxPerBatch,100,1,500,'maxPerBatch'),maxTextChars:uint(o.maxTextChars,80,1,256,'maxTextChars'),watchAttributes:bool(o.watchAttributes,false,'watchAttributes'),watchText:bool(o.watchText,false,'watchText'),attributes:attrs,mode};
}
async function frameState(c,tabId,frameId){const tree=await c.cdp(tabId,'Page.getFrameTree');frameId??=tree.frameTree?.frame?.id;const frame=find(tree.frameTree,frameId);if(!frame)throw fail('DOM_WATCH_FRAME_UNAVAILABLE','Selected frame is unavailable; no main-frame fallback');return {frame,frameId};}
function leaseCheck(c,s){if(c.session!==s.session||c.leases?.get(s.tabId)!==s.lease||s.lease.connectionDocument!==s.connection||s.lease.claimGeneration!==s.claimGeneration)throw fail('DOM_WATCH_SOURCE_CHANGED','Claim, session or connection changed');}
async function check(c,s){leaseCheck(c,s);const main=await c.identity(s.tabId),{frame}=await frameState(c,s.tabId,s.frameId);leaseCheck(c,s);if(mainKey(main)!==s.mainKey||frameKey(frame)!==s.frameKey)throw fail('DOM_WATCH_SOURCE_CHANGED','Frame or main document changed');}
async function invoke(c,s,req){const result=await c.evaluateIsolated(s.tabId,{frameId:s.frameId,expression:`(${withDOMReader(domWatchRuntime,1)})(${scriptValue(req)})`,maxChars:500000,timeoutMs:3000});if(result.truncated||!result.value)throw fail('DOM_WATCH_UNAVAILABLE','Isolated observation unavailable or truncated');return result.value;}
function checkIdentity(s,r){if(!r.identity||documentKey(r.identity)!==s.documentKey)throw fail('DOM_WATCH_SOURCE_CHANGED','Selected frame document changed');}
function publicHandle(s){return {kind:'dom-watch-handle',version:1,id:s.id,tabId:s.tabId,session:s.session,connectionKey:digest(s.connection),frameId:s.frameId,frameKey:s.frameKey,mainKey:s.mainKey,documentKey:s.documentKey,expiresAt:s.expiresAt,...(s.claimGeneration?{claimGeneration:s.claimGeneration}:{})};}
function get(c,h){
 values(h,['kind','version','id','tabId','session','connectionKey','frameId','frameKey','mainKey','documentKey','expiresAt','claimGeneration']);
 if(h.kind!=='dom-watch-handle'||h.version!==1||typeof h.id!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(h.id)||!Number.isSafeInteger(h.tabId)||h.tabId<0||typeof h.session!=='string'||!h.session||typeof h.frameId!=='string'||!h.frameId||h.frameId.length>256||!Number.isSafeInteger(h.expiresAt)||h.claimGeneration!==undefined&&(typeof h.claimGeneration!=='string'||!h.claimGeneration||h.claimGeneration.length>128)||![h.connectionKey,h.frameKey,h.mainKey,h.documentKey].every(v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)))throw fail('DOM_WATCH_INVALID_HANDLE','Invalid watch handle');
 const lease=c.leases?.get(h.tabId);if(!lease||typeof lease.connectionDocument!=='string'||c.session!==h.session||digest(lease.connectionDocument)!==h.connectionKey)throw fail('DOM_WATCH_SOURCE_CHANGED','Claim, session or connection changed');
 const owned=getMap(c).get(h.id);
 if((h.claimGeneration!==undefined||lease.claimGeneration!==undefined)&&h.claimGeneration!==lease.claimGeneration)throw fail('DOM_WATCH_SOURCE_CHANGED','Original claim generation is unavailable or changed');
 if(owned&&JSON.stringify(publicHandle(owned))!==JSON.stringify(publicHandle({...h,connection:lease.connectionDocument})))throw fail('DOM_WATCH_INVALID_HANDLE','Handle binding differs from owned watch');
 return owned||{...h,lease,connection:lease.connectionDocument};
}
const limitations=['Only the selected element and its light DOM subtree; child frames and shadow roots are not followed.','Observer callbacks are asynchronous; content summaries are callback-time values, not historical mutation-time values. Transient changes or root detach/reinsert between callbacks can be missed.','Selector evaluation and browser mutation batches can allocate before application limits; this is a bounded change signal, not a DOM snapshot, complete history, rendered view, or proof of readiness.','closeOwnDOMWatches closes only watches opened by this client instance; a serialized handle is needed to close a watch opened by another CLI process.'];
export const domWatchMethods={
 async openDOMWatch(tabId,options={}){
  const req=opts(options),map=getMap(this),now=Date.now();for(const [id,s] of map)if(s.expiresAt&&now>s.expiresAt+60000)map.delete(id);
  if(req.mode==='content')this.warn?.(['HIGH OVERHEAD / SENSITIVE: DOM callback-time content summaries may expose page text/attributes; capture is bounded, not a complete history.']);
  if(map.size>=4)throw fail('DOM_WATCH_LIMIT','At most four watches per client, including pending or retained ended watches');
  const lease=this.leases?.get(tabId);if(!lease||!this.session||typeof lease.connectionDocument!=='string')throw fail('DOM_WATCH_LEASE_REQUIRED','An active claimed source is required');
  const s={id:randomUUID(),tabId,lease,claimGeneration:lease.claimGeneration,connection:lease.connectionDocument,session:this.session,expiresAt:now+req.ttlMs};map.set(s.id,s);
  try{
   s.mainKey=mainKey(await this.identity(tabId));const f=await frameState(this,tabId,req.frameId);s.frameId=f.frameId;s.frameKey=frameKey(f.frame);leaseCheck(this,s);
   const result=await invoke(this,s,{op:'open',id:s.id,...req});if(result.error)throw fail('DOM_WATCH_OPEN_FAILED',result.error);
   s.document=result.identity;s.documentKey=documentKey(s.document);s.expiresAt=result.expiresAt;if(!s.document||s.document.url!==frameURL(f.frame)||typeof s.document.document!=='string')throw fail('DOM_WATCH_SOURCE_CHANGED','Frame identity inconsistent');
   await check(this,s);
   return {kind:'dom-watch',state:'watching',handle:publicHandle(s),source:{tabId,frameId:s.frameId,document:s.document.document,url:safeResourceURL(s.document.url),loaderId:f.frame.loaderId??null},expiresAt:s.expiresAt,mode:req.mode,limitations,warnings:req.mode==='content'?['Content mode may reveal sensitive page data and consumes more memory and transport; form controls and editable content are excluded where identifiable.']:[]};
  }catch(e){if(s.frameId)await invoke(this,s,{op:'close',id:s.id}).catch(()=>{});map.delete(s.id);throw e;}
 },
 async readDOMWatch(handle,options={}){
  values(options,['cursor','limit']);const cursor=uint(options.cursor,0,0,Number.MAX_SAFE_INTEGER,'cursor'),limit=uint(options.limit,50,1,500,'limit');let s;try{s=get(this,handle);}catch(e){if(e.code==='DOM_WATCH_SOURCE_CHANGED')return {kind:'dom-watch-read',state:'unavailable',reason:e.code,records:[],coverage:{completeHistory:false,lossPossible:true},limitations};throw e;}
  try{leaseCheck(this,s);const r=await invoke(this,s,{op:'read',id:s.id,cursor,limit});if(r.error)throw fail('DOM_WATCH_UNAVAILABLE',r.error);checkIdentity(s,r);await check(this,s);return {kind:'dom-watch-read',...r,identity:undefined,coverage:{dropped:r.dropped,lossPossible:r.gaps.length>0||r.dropped>0||Boolean(r.reason),contentTruncated:r.records.some(x=>x.textTruncated===true||x.valueTruncated===true),contentTruncationScope:'returned records only; separate from event loss',completeHistory:false},limitations};}
  catch(e){if(e.code==='DOM_WATCH_SOURCE_CHANGED'||e.code==='DOM_WATCH_FRAME_UNAVAILABLE'||e.code==='DOM_WATCH_UNAVAILABLE'||e.code==='ISOLATED_EVALUATION_FAILED')return {kind:'dom-watch-read',state:'unavailable',reason:e.code,records:[],coverage:{completeHistory:false,lossPossible:true},limitations};throw e;}
 },
 async closeDOMWatch(handle){let s;try{s=get(this,handle);}catch(e){if(e.code==='DOM_WATCH_SOURCE_CHANGED')return {kind:'dom-watch-close',state:'unavailable',reason:e.code,cleanup:'unavailable'};throw e;}try{await check(this,s);const r=await invoke(this,s,{op:'close',id:s.id});if(r.error)throw fail('DOM_WATCH_UNAVAILABLE',r.error);checkIdentity(s,r);await check(this,s);return {kind:'dom-watch-close',...r,identity:undefined};}catch{let cleanup='unavailable';try{leaseCheck(this,s);const r=await invoke(this,s,{op:'close',id:s.id});if(r.state==='closed')cleanup='observer disconnected';}catch{}return {kind:'dom-watch-close',state:'unavailable',reason:'source_or_observer_unavailable',cleanup};}finally{getMap(this).delete(s.id);}},
 async closeOwnDOMWatches(){const handles=[...getMap(this).values()].filter(s=>s.documentKey).map(publicHandle),results=[];for(const h of handles)results.push(await this.closeDOMWatch(h));return results;}
};





