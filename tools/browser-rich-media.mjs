import {scriptValue} from './script-data.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {richMediaRuntime} from './rich-media-runtime.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import fsPath from 'node:path';
import {withArtifact,writeAll} from './browser-exports.mjs';
import {watchSetupFailure} from './browser-diagnostics.mjs';
const fail=(code,message)=>Object.assign(new Error(message),{code});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const uint=(x,d,min,max,n)=>{x??=d;if(!Number.isSafeInteger(x)||x<min||x>max)throw fail('MEDIA_INVALID','Invalid '+n);return x;};
const options=(o,keys)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k)))throw fail('MEDIA_INVALID','Invalid options');};
const selector=s=>{if(typeof s!=='string'||!s.trim()||s.length>512)throw fail('MEDIA_INVALID','Explicit media selector required');return s;};
const path=p=>{if(!Array.isArray(p)||p.length<1||p.length>8||p.some(x=>typeof x!=='string'||!/^[$A-Z_a-z][$\w]*$/.test(x)||['__proto__','prototype','constructor'].includes(x)))throw fail('MEDIA_INVALID','Explicit safe page object path required');return p;};
const identityKey=i=>hash([i?.document,i?.url]);
const selectionReasons={'invalid-selector':'Invalid native CSS selector','no-match':'No element matches the media selector',
 'ambiguous-selector':'More than one element matches the media selector','not-media':'The selected element is not an HTML video or audio element'};
function verifyMediaSelection(result){
 const reason=result?.selectionFailure;
 if(!Object.hasOwn(selectionReasons,reason))return;
 throw Object.assign(fail('MEDIA_SELECTION_'+reason.toUpperCase().replaceAll('-','_'),selectionReasons[reason]),{
  dispatch:'observation-incomplete',effectUnknown:false,diagnostic:{kind:'media-selection',reason,scope:'native CSS in the selected document',
   ...(Number.isSafeInteger(result.matches)?{matches:result.matches}:{}),next:'Inspect the same document and select exactly one video or audio element using a native CSS selector.'}
 });
}
async function invoke(c,tabId,q,timeoutMs=10000){return c.run(await c.targetCode(tabId,`return target.evaluate(${richMediaRuntime.toString()},${scriptValue(q)});`),{timeoutMs});}
function lease(c,id){const l=c.leases?.get(id);if(!l||typeof l.connectionDocument!=='string'||!c.session)throw fail('MEDIA_LEASE_REQUIRED','Active claimed tab and session required');return l;}
async function bounded(c,id,q,timeout){const l=lease(c,id),s=c.session,before=await c.identity(id),r=await invoke(c,id,q,timeout),after=await c.identity(id);if(c.session!==s||c.leases.get(id)!==l||identityKey(before)!==identityKey(after)||identityKey(before)!==identityKey(r.identity))throw fail('MEDIA_SOURCE_CHANGED','Document or lease changed during operation');verifyMediaSelection(r);return {...r,identity:undefined,source:{tabId:id,document:before.document,documentKey:identityKey(before)}};}
function handle(c,h){options(h,['kind','version','id','tabId','session','connectionKey','documentKey','expiresAt','claimGeneration']);if(h.kind!=='media-observer'||h.version!==1||typeof h.id!=='string'||! /^[0-9a-f-]{36}$/i.test(h.id)||!Number.isSafeInteger(h.tabId)||typeof h.session!=='string'||!Number.isSafeInteger(h.expiresAt)||![h.connectionKey,h.documentKey].every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)))throw fail('MEDIA_INVALID_HANDLE','Invalid observer handle');const l=lease(c,h.tabId);if(c.session!==h.session||hash(l.connectionDocument)!==h.connectionKey||h.claimGeneration!==undefined&&h.claimGeneration!==l.claimGeneration)throw fail('MEDIA_SOURCE_CHANGED','Connection or session changed');return l;}
async function boundHandle(c,h,q){const l=handle(c,h),before=await c.identity(h.tabId);if(identityKey(before)!==h.documentKey)throw fail('MEDIA_SOURCE_CHANGED','Document changed');const r=await invoke(c,h.tabId,{...q,id:h.id});const after=await c.identity(h.tabId);if(c.leases.get(h.tabId)!==l||c.session!==h.session||identityKey(after)!==h.documentKey||identityKey(r.identity)!==h.documentKey)throw fail('MEDIA_SOURCE_CHANGED','Document changed during observer operation');return {...r,identity:undefined};}
export const mediaMethods={
 async mediaInfo(tabId,o={}){options(o,['selector','includeCues','acknowledgeContent','maxTracks','maxCues','maxCueTextChars','maxTrackLabelChars']);if(o.includeCues!==undefined&&typeof o.includeCues!=='boolean')throw fail('MEDIA_INVALID','Invalid includeCues');if(o.includeCues&&o.acknowledgeContent!==true)throw fail('MEDIA_ACK_REQUIRED','Cue text can contain sensitive content; acknowledgeContent:true required');const maxTracks=uint(o.maxTracks,20,1,100,'maxTracks'),maxCues=uint(o.maxCues,30,1,500,'maxCues'),maxCueTextChars=uint(o.maxCueTextChars,1000,1,65536,'maxCueTextChars'),maxTrackLabelChars=uint(o.maxTrackLabelChars,200,1,4096,'maxTrackLabelChars');if(o.includeCues&&maxTracks*maxCues>2000)throw fail('MEDIA_INVALID','Combined cue budget exceeds 2000; lower maxTracks or maxCues');if(o.includeCues&&maxTracks*(maxCues*maxCueTextChars+maxTrackLabelChars)>4194304)throw fail('MEDIA_INVALID','Combined cue/label text budget exceeds 4194304 Unicode code points; lower maxTracks/maxCues or per-field text bounds to inspect a smaller, fuller selection');return bounded(this,tabId,{op:'info',selector:selector(o.selector),includeCues:o.includeCues===true,maxTracks,maxCues,maxCueTextChars,maxTrackLabelChars});},
 async startMediaObserver(tabId,o={}){
  options(o,['selector','ttlMs','intervalMs','capacity']);
  const l=lease(this,tabId),session=this.session,before=await this.identity(tabId),connection=l.connectionDocument,generation=l.claimGeneration;
  const q={op:'open',id:randomUUID(),selector:selector(o.selector),ttlMs:uint(o.ttlMs,10000,100,120000,'ttlMs'),intervalMs:uint(o.intervalMs,250,50,10000,'intervalMs'),capacity:uint(o.capacity,200,1,2000,'capacity'),expectedDocument:before.document,expectedURL:before.url};
  const h={kind:'media-observer',version:1,id:q.id,tabId,session,connectionKey:hash(connection),documentKey:identityKey(before),expiresAt:Date.now()+q.ttlMs,...(generation?{claimGeneration:generation}:{})};
  const current=()=>this.session===session&&this.leases.get(tabId)===l&&l.connectionDocument===connection&&l.claimGeneration===generation;
  if(!current())throw fail('MEDIA_SOURCE_CHANGED','Media claim changed before observer admission');
  try{
   const r=await invoke(this,tabId,q),after=await this.identity(tabId);
   if(!current()||identityKey(before)!==identityKey(after)||identityKey(before)!==identityKey(r?.identity))throw fail('MEDIA_SOURCE_CHANGED','Document or lease changed during observer start');
   verifyMediaSelection(r);
   if(!Number.isSafeInteger(r?.expiresAt))throw fail('MEDIA_SOURCE_CHANGED','Observer start did not return its expiration');
   return {...r,identity:undefined,source:{tabId,document:before.document,documentKey:h.documentKey},handle:{...h,expiresAt:r.expiresAt},coverage:'Bounded future samples/events and video frame callbacks; overflow and asynchronous gaps possible.'};
  }catch(cause){
   const e=cause instanceof Error?cause:Error('Media observer start failed',{cause});
   if(e.diagnostic?.kind!=='media-selection'){e.handle=h;e.observerHandle=h;e.effectUnknown=true;}throw e;
  }
 },
 async readMediaObserver(h,o={}){options(o,['cursor','limit']);return boundHandle(this,h,{op:'read',cursor:uint(o.cursor,0,0,Number.MAX_SAFE_INTEGER,'cursor'),limit:uint(o.limit,100,1,2000,'limit')});},
 async closeMediaObserver(h){return boundHandle(this,h,{op:'close'});},
 async sampleMedia(tabId,o={}){options(o,['selector','durationMs','intervalMs','capacity']);const durationMs=uint(o.durationMs,2000,100,10000,'durationMs'),q={op:'open',id:randomUUID(),selector:selector(o.selector),ttlMs:durationMs+1000,intervalMs:uint(o.intervalMs,250,50,10000,'intervalMs'),capacity:uint(o.capacity,200,1,2000,'capacity'),durationMs};const l=lease(this,tabId),session=this.session,before=await this.identity(tabId);const r=await this.run(await this.targetCode(tabId,`return target.evaluate(async q=>{const runtime=${richMediaRuntime.toString()};const opened=await runtime(q);if(opened.selectionFailure)return {opened};let result,cleanup;const started=performance.now();try{await new Promise(resolve=>setTimeout(resolve,q.durationMs));result=await runtime({op:'read',id:q.id,cursor:0,limit:2000});}finally{cleanup=await runtime({op:'close',id:q.id});}return {opened,result,cleanup,elapsedMs:performance.now()-started};},${scriptValue(q)});`),{timeoutMs:durationMs+30000});const after=await this.identity(tabId);if(this.session!==session||this.leases.get(tabId)!==l||identityKey(before)!==identityKey(after)||identityKey(before)!==identityKey(r.opened?.identity))throw fail('MEDIA_SOURCE_CHANGED','Document or lease changed during sample');verifyMediaSelection(r.opened);if(identityKey(before)!==identityKey(r.result?.identity)||identityKey(before)!==identityKey(r.cleanup?.identity))throw fail('MEDIA_SOURCE_CHANGED','Media sample did not return matching observation and cleanup');return {...r.result,identity:undefined,cleanup:{...r.cleanup,identity:undefined},source:{tabId,document:before.document,documentKey:identityKey(before)},windowRequestedMs:durationMs,windowElapsedMs:r.elapsedMs,frameCallbackAvailable:r.opened.frameCallbackAvailable,limitations:['Timer scheduling and background throttling can create gaps or extend the actual window; clock progression is not proof of presented video or audible audio.']};},
 async mediaCapabilities(tabId,o={}){options(o,['direction','config']);if(!['decoding','encoding'].includes(o.direction)||!o.config||typeof o.config!=='object'||Array.isArray(o.config)||JSON.stringify(o.config).length>4096)throw fail('MEDIA_INVALID','Exact direction and configuration required');return bounded(this,tabId,{op:'capability',direction:o.direction,config:o.config});},
 async rtcStats(tabId,o={}){options(o,['path','limit']);return bounded(this,tabId,{op:'rtc',path:path(o.path),limit:uint(o.limit,100,1,500,'limit')});},
 async timelineState(tabId,o={}){options(o,['path']);return bounded(this,tabId,{op:'timeline',path:path(o.path)});},
 async timelineChange(tabId,o={}){options(o,['path','action','expectedVersion','expectedAfter','summary']);path(o.path);if(!o.action||o.expectedVersion===undefined||o.expectedAfter===undefined||typeof o.summary!=='string'||!o.summary)throw fail('MEDIA_INVALID','Action, expected version, expected full state and summary required');const q={op:'timeline',path:o.path,action:o.action,expectedVersion:o.expectedVersion,expectedAfter:o.expectedAfter};const encoded=JSON.stringify(q);if(encoded.length>12000)throw fail('MEDIA_INVALID','Adapter request too large');return this.effect(tabId,{summary:o.summary,code:`async target=>{const r=await target.evaluate(${richMediaRuntime.toString()},JSON.parse(${scriptValue(encoded)}));return {...r,identity:undefined,verified:r.state==='dispatched'&&r.expectedMatched===true};}`});},
 async webAudioRealtime(tabId,{contextId}={}){if(typeof contextId!=='string'||!contextId||contextId.length>256)throw fail('MEDIA_INVALID','Explicit WebAudio contextId required');lease(this,tabId);try{const r=await this.cdp(tabId,'WebAudio.getRealtimeData',{contextId});if(!r?.realtimeData||typeof r.realtimeData!=='object'||Array.isArray(r.realtimeData)||!Object.values(r.realtimeData).some(x=>typeof x==='number'&&Number.isFinite(x)))return {state:'unavailable',reason:'Invalid or missing CDP realtime metrics'};return {state:'available',realtimeData:r.realtimeData,meaning:'Browser realtime metrics; no proof of audible output.'};}catch{return {state:'unavailable',reason:'CDP method, context or permission unavailable'};}}
};

const AUDIO_EVENTS=['contextCreated','contextWillBeDestroyed','contextChanged','audioListenerCreated','audioListenerWillBeDestroyed','audioNodeCreated','audioNodeWillBeDestroyed','audioParamCreated','audioParamWillBeDestroyed','nodesConnected','nodesDisconnected','nodeParamConnected','nodeParamDisconnected'].map(x=>'WebAudio.'+x);
mediaMethods.openWebAudioGraph=async function(tabId,o={}){
 options(o,['capacity','maxBytes','ttlMs']);const l=lease(this,tabId);if(!l.owned)throw fail('MEDIA_OWNED_REQUIRED','WebAudio domain enable requires a task-owned tab');const before=await this.identity(tabId);const w=await this.watch(tabId,AUDIO_EVENTS,{capacity:uint(o.capacity,256,1,2000,'capacity'),maxBytes:uint(o.maxBytes,1048576,1024,4194304,'maxBytes'),ttlMs:uint(o.ttlMs,30000,100,120000,'ttlMs')});
 let stage='domain-enable';
 try{
  await this.cdp(tabId,'WebAudio.enable');
  stage='watch-verification';
  const after=await this.identity(tabId);
  if(identityKey(before)!==identityKey(after)||this.leases.get(tabId)!==l)throw fail('MEDIA_SOURCE_CHANGED','Source changed while enabling');
  return {kind:'webaudio-graph',handle:{kind:'webaudio-graph',tabId,session:this.session,connectionKey:hash(l.connectionDocument),documentKey:identityKey(before),watch:w.handle},expiresAt:w.expiresAt,coverage:'Events available after subscription and domain enable; loss, unsupported events and context lifetimes can make graph incomplete. Domain remains enabled to avoid disrupting other consumers.'};
 }catch(e){
  throw await watchSetupFailure(e,{stage,observer:'openWebAudioGraph',tabId,watch:w.handle,expiresAt:w.expiresAt},()=>this.closeWatch(w.handle));
 }
};
mediaMethods.readWebAudioGraph=async function(h,o={}){
 options(o,['after','limit']);if(!h||h.kind!=='webaudio-graph')throw fail('MEDIA_INVALID_HANDLE','WebAudio graph handle required');const l=lease(this,h.tabId);if(this.session!==h.session||hash(l.connectionDocument)!==h.connectionKey||identityKey(await this.identity(h.tabId))!==h.documentKey)throw fail('MEDIA_SOURCE_CHANGED','Source changed');const r=await this.readWatch(h.watch,{after:uint(o.after,0,0,Number.MAX_SAFE_INTEGER,'after'),limit:uint(o.limit,100,1,2000,'limit')});if(this.leases.get(h.tabId)!==l||identityKey(await this.identity(h.tabId))!==h.documentKey)throw fail('MEDIA_SOURCE_CHANGED','Source changed');return {...r,coverage:'Observed events only; no proof of complete graph, signal, or audible output.'};
};
mediaMethods.closeWebAudioGraph=async function(h){if(!h||h.kind!=='webaudio-graph')throw fail('MEDIA_INVALID_HANDLE','WebAudio graph handle required');const l=lease(this,h.tabId);if(this.session!==h.session||hash(l.connectionDocument)!==h.connectionKey)throw fail('MEDIA_SOURCE_CHANGED','Source changed');const r=await this.closeWatch(h.watch);return {...r,domain:'left enabled; may be shared'};};

// Sequential screenshot/write pipeline. The byte budget is checked after each
// browser PNG is produced; it bounds local spool bytes, not browser allocation.
mediaMethods.captureMediaFrames=async function(tabId,o={}){
 options(o,['selector','directory','durationMs','intervalMs','maxFrames','maxBytes','acknowledgeCapture']);selector(o.selector);
 if(o.acknowledgeCapture!==true)throw fail('MEDIA_ACK_REQUIRED','Capture may contain sensitive page pixels; acknowledgeCapture:true required');
 if(typeof o.directory!=='string'||!o.directory.trim())throw fail('MEDIA_INVALID','Fresh output directory required');
 const durationMs=uint(o.durationMs,2000,100,120000,'durationMs'),intervalMs=uint(o.intervalMs,500,50,60000,'intervalMs'),maxFrames=uint(o.maxFrames,30,1,500,'maxFrames'),maxBytes=uint(o.maxBytes,32*1024*1024,1,256*1024*1024,'maxBytes');
 const l=lease(this,tabId),session=this.session,original=await this.identity(tabId),documentKey=identityKey(original),dir=fsPath.resolve(o.directory),id=randomUUID();
 await mkdir(dir,{mode:0o700});
 this.warn?.(['MEDIA FRAME CAPTURE: selected element pixels can contain sensitive content; PNG generation allocates before the local byte limit. Screenshot may scroll the element into view.']);
 const started=performance.now(),startedAt=new Date().toISOString(),records=[];let bytes=0,missed=0,slot=0,reason='duration-elapsed',generation=null,manifestWritten=false;
 const req={op:'captureProbe',selector:o.selector,id};
 try{
  while(true){
   const elapsed=performance.now()-started;if(elapsed>=durationMs){reason='duration-elapsed';break;}if(records.length>=maxFrames){reason='frame-limit';break;}
   const current=Math.floor(elapsed/intervalMs);if(current>slot){missed+=current-slot;slot=current;}const requestedOffsetMs=slot*intervalMs,wait=requestedOffsetMs-(performance.now()-started);if(wait>0)await new Promise(resolve=>setTimeout(resolve,wait));if(performance.now()-started>=durationMs){reason='duration-elapsed';break;}
   if(this.session!==session||this.leases.get(tabId)!==l||identityKey(await this.identity(tabId))!==documentKey){reason='source-changed';break;}
   const attemptStart=performance.now();let r;
   try{r=await this.run(await this.targetCode(tabId,`const before=await target.evaluate(${richMediaRuntime.toString()},${scriptValue(req)});if(before.state!=='available')return {before};const png=await target.locator(${scriptValue(o.selector)}).screenshot({type:'png',timeout:5000});const after=await target.evaluate(${richMediaRuntime.toString()},${scriptValue(req)});return {before,after,png:png.toString('base64')};`),{timeoutMs:15000,maxOutputBytes:Math.min(96*1024*1024,Math.ceil(maxBytes*4/3)+20000)});}catch{reason='capture-unavailable';break;}
   const attemptEnd=performance.now();
   if(r?.before?.selectionFailure&&identityKey(r.before.identity)===documentKey){reason='media-'+r.before.selectionFailure;break;}
   if(r?.before?.state&&r.before.state!=='available'&&r.before.state!=='element-changed'){reason='media-element-unavailable';break;}
   if(this.session!==session||this.leases.get(tabId)!==l||identityKey(await this.identity(tabId))!==documentKey||!r?.before?.identity||identityKey(r.before.identity)!==documentKey||!r.after?.identity||identityKey(r.after.identity)!==documentKey||r.before.state!=='available'||r.after.state!=='available'||r.before.generation!==r.after.generation||(generation!==null&&generation!==r.before.generation)){reason='source-changed';break;}
   generation=r.before.generation;if(typeof r.png!=='string'){reason='capture-unavailable';break;}const b=Buffer.from(r.png,'base64');
   if(b.length<24||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||b.toString('ascii',12,16)!=='IHDR'){reason='invalid-png';break;}
   if(bytes+b.length>maxBytes){reason='byte-limit';break;}
   const filename=`frame-${String(records.length+1).padStart(5,'0')}.png`;
   try{await withArtifact(fsPath.join(dir,filename),fh=>writeAll(fh,b));}catch{reason='write-failed';break;}
   bytes+=b.length;records.push({filename,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex'),requestedOffsetMs,attemptStartOffsetMs:attemptStart-started,attemptEndOffsetMs:attemptEnd-started,mediaTimeBefore:r.before.mediaTime,mediaTimeAfter:r.after.mediaTime,clockBeforeMs:r.before.at,clockAfterMs:r.after.at,paused:r.before.paused,seeking:r.before.seeking,videoWidth:r.before.videoWidth,videoHeight:r.before.videoHeight,cssWidth:r.before.cssWidth,cssHeight:r.before.cssHeight,pngWidth:b.readUInt32BE(16),pngHeight:b.readUInt32BE(20)});slot++;
  }
 }catch{reason='source-or-io-unavailable';}
 finally{try{if(this.session===session&&this.leases.get(tabId)===l&&identityKey(await this.identity(tabId))===documentKey)await invoke(this,tabId,{op:'captureRelease',id});}catch{}}
 if(reason==='duration-elapsed')missed+=Math.max(0,Math.ceil(durationMs/intervalMs)-slot);
 const receipt={kind:'media-frame-capture',state:reason==='duration-elapsed'?'window-ended':'partial',reason,directory:dir,source:{tabId,documentKey},startedAt,offsetClock:'host performance.now milliseconds',endedAt:new Date().toISOString(),durationMs,intervalMs,maxFrames,maxBytes,bytes,frames:records,missedScheduledSlots:missed,coverage:'Sequential element screenshots; not complete source frames or audio. Timing brackets each screenshot; media time is not an exact frame PTS. Limits, screenshot latency and timer throttling can omit samples. Pixel dimensions are PNG dimensions. Source changes between checks may be missed.',queue:'one capture/write at a time; no frame queue',browserAllocation:'PNG produced before byte budget check'};
 try{await writeFile(fsPath.join(dir,'manifest.json'),JSON.stringify(receipt,null,2),{flag:'wx',mode:0o600});manifestWritten=true;}catch{}
 return {...receipt,manifestWritten};
};
