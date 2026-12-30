// Executed in the selected page's main world. No capture, playback or permissions are initiated.
export async function richMediaRuntime(q) {

 const identity={document:String(performance.timeOrigin),url:location.href};
 if(q.expectedDocument!==undefined&&(q.expectedDocument!==identity.document||q.expectedURL!==identity.url))throw Error('Media source changed before observer installation');
 const key=Symbol.for('DevAiAye.richMedia.v1'), reg=globalThis[key] ||= new Map();
 const clean=n=>Number.isFinite(n)?n:null;
 let selection;
 if(['info','open','captureProbe'].includes(q.op)){
  let matches;
  try{matches=document.querySelectorAll(q.selector);}catch{return {identity,selectionFailure:'invalid-selector'};}
  if(matches.length!==1)return {identity,selectionFailure:matches.length?'ambiguous-selector':'no-match',matches:matches.length};
  if(!(matches[0] instanceof HTMLMediaElement))return {identity,selectionFailure:'not-media',matches:1};
  selection=matches[0];
 }
 const source=m=>({present:!!m.currentSrc,kind:m.srcObject?'srcObject':m.currentSrc?.startsWith('blob:')?'blob':m.currentSrc?'url':'none'});
 const ranges=r=>Array.from({length:Math.min(r?.length??0,100)},(_,i)=>({start:clean(r.start(i)),end:clean(r.end(i))}));
 const snap=m=>{let quality=null;try{if(m.getVideoPlaybackQuality){const x=m.getVideoPlaybackQuality();quality={totalVideoFrames:x.totalVideoFrames,droppedVideoFrames:x.droppedVideoFrames,corruptedVideoFrames:x.corruptedVideoFrames,creationTime:clean(x.creationTime)};}}catch{}return {at:performance.now(),timeOrigin:performance.timeOrigin,currentTime:clean(m.currentTime),duration:clean(m.duration),durationKind:Number.isNaN(m.duration)?'unknown':Number.isFinite(m.duration)?'finite':'infinite',paused:m.paused,ended:m.ended,seeking:m.seeking,readyState:m.readyState,networkState:m.networkState,playbackRate:m.playbackRate,muted:m.muted,volume:m.volume,buffered:ranges(m.buffered),seekable:ranges(m.seekable),rangeCoverage:{buffered:{total:m.buffered.length,returned:Math.min(m.buffered.length,100),truncated:m.buffered.length>100},seekable:{total:m.seekable.length,returned:Math.min(m.seekable.length,100),truncated:m.seekable.length>100}},error:m.error?{code:m.error.code}:null,source:source(m),videoWidth:m.videoWidth??null,videoHeight:m.videoHeight??null,quality};};
 if(q.op==='captureProbe'||q.op==='captureRelease'){
  const k=Symbol.for('DevAiAye.mediaCapture.v1'), captures=globalThis[k] ||= new Map();let c=captures.get(q.id);
  if(q.op==='captureRelease'){if(c){c.el.removeEventListener('emptied',c.empty);clearTimeout(c.timer);captures.delete(q.id);}return {identity,state:c?'released':'unavailable'};}
  const m=selection;if(!c){if(captures.size>=4)throw Error('capture tracker limit');c={el:m,src:m.currentSrc,obj:m.srcObject,generation:0};c.empty=()=>{c.generation++;};m.addEventListener('emptied',c.empty);c.timer=setTimeout(()=>{m.removeEventListener('emptied',c.empty);captures.delete(q.id);},120000);captures.set(q.id,c);}else if(c.el!==m)return {identity,state:'element-changed'};
  if(c.src!==m.currentSrc||c.obj!==m.srcObject){c.generation++;c.src=m.currentSrc;c.obj=m.srcObject;}const rect=m.getBoundingClientRect();return {identity,state:'available',generation:c.generation,at:performance.now(),mediaTime:clean(m.currentTime),paused:m.paused,seeking:m.seeking,videoWidth:m.videoWidth??null,videoHeight:m.videoHeight??null,cssWidth:rect.width,cssHeight:rect.height};
 }
 const stop=(w,reason)=>{if(w.reason)return;w.reason=reason;clearInterval(w.interval);clearTimeout(w.timer);if(w.frameId!==null&&w.el.cancelVideoFrameCallback)w.el.cancelVideoFrameCallback(w.frameId);for(const [e,f] of w.listeners)w.el.removeEventListener(e,f);w.gc=setTimeout(()=>{if(reg.get(w.id)===w)reg.delete(w.id);},60000);};
 if(q.op==='info'){
  // Walk only the selected prefix; source .length is an O(1) UTF-16 measure.
  // Iteration advances by code point and never cuts a valid surrogate pair.
  const clip=(value,limit,prefix)=>{const raw=String(value??'');let end=0,count=0;while(end<raw.length&&count<limit){end+=raw.codePointAt(end)>0xffff?2:1;count++;}return {[prefix]:raw.slice(0,end),[prefix+'Truncated']:end<raw.length,[prefix+'OriginalUTF16Units']:raw.length,[prefix+'ReturnedUTF16Units']:end,[prefix+'ReturnedCodePoints']:count};};
  const m=selection, tracks=Array.from({length:Math.min(m.textTracks?.length??0,q.maxTracks)},(_,i)=>m.textTracks[i]).map(t=>{let cues=[],count=null,active=null;try{count=t.cues?.length??null;active=t.activeCues?.length??null;if(q.includeCues&&t.cues)cues=Array.from({length:Math.min(t.cues.length,q.maxCues)},(_,i)=>{const c=t.cues[i];return {start:clean(c.startTime),end:clean(c.endTime),...clip(c.text,q.maxCueTextChars??1000,'text')};});}catch{}return {kind:t.kind,language:t.language,...(q.includeCues?clip(t.label,q.maxTrackLabelChars??200,'label'):{}),mode:t.mode,cueCount:count,activeCount:active,cues,overlaps:cues.some((c,i)=>cues.some((d,j)=>j>i&&[c.start,c.end,d.start,d.end].every(Number.isFinite)&&c.start<d.end&&d.start<c.end))?true:q.includeCues&&count!==null&&count===cues.length&&cues.every(c=>Number.isFinite(c.start)&&Number.isFinite(c.end))?false:null,cuesTruncated:count!==null&&count>cues.length};});
  // Capability hints are independent of this source. In particular,
  // MEDIA_ERR_SRC_NOT_SUPPORTED alone does not identify a missing codec.
  const state=snap(m);
  const formats=m.tagName==='VIDEO'?['video/mp4; codecs="avc1.42E01E"','video/webm; codecs="vp9"','video/webm; codecs="vp8"']:
   ['audio/mpeg','audio/mp4; codecs="mp4a.40.2"','audio/ogg; codecs="opus"'];
  const support=formats.map(type=>{
   let advertised='unknown';
   try{const answer=m.canPlayType(type);advertised=['probably','maybe'].includes(answer)?answer:answer===''?'not-advertised':'unknown';}catch{}
   return {type,advertised};
  });
  const assessment={source:state.error?(['unknown','aborted','network-error','decode-error','source-not-supported'][state.error.code]??'media-error'):
   state.readyState>=2?'current-data-available':state.readyState===1?'metadata-only':state.networkState===3?'no-source':'no-current-data',
   support,meaning:'Format claims do not prove playback. Check the original response, a local known-good sample, and frame evidence in this engine.'};
  return {identity,state,assessment,tracks,trackCount:m.textTracks?.length??0,textBounds:{maxCueTextChars:q.maxCueTextChars??1000,maxTrackLabelChars:q.maxTrackLabelChars??200,budgetUnit:'Unicode code points',originalLengthUnit:'UTF-16 code units',fullerText:'Select larger maxCueTextChars/maxTrackLabelChars with fewer tracks/cues within the combined budget; count coverage and field text loss are independent.'},trackCoverage:{returned:tracks.length,truncated:(m.textTracks?.length??0)>tracks.length},controls:m.controls,accessibility:{ariaLabelPresent:m.hasAttribute('aria-label')||m.hasAttribute('aria-labelledby'),tabIndex:m.tabIndex,captionTrackPresent:tracks.some(t=>['captions','subtitles'].includes(t.kind))?true:(m.textTracks?.length??0)>tracks.length?null:false,scope:'element attributes and accessible text tracks only; custom and burned-in captions unknown'},limitations:['Media clock and decoded frame counters do not prove visible output or audible sound.','Protected content is not inspected; metadata and cue availability depend on browser and track mode.']};
 }
 if(q.op==='capability'){
  const mc=navigator.mediaCapabilities;if(!mc)return {identity,state:'unavailable',reason:'MediaCapabilities unavailable'};
  try{const r=await (q.direction==='decoding'?mc.decodingInfo(q.config):mc.encodingInfo(q.config));return {identity,state:'advertised',direction:q.direction,config:q.config,supported:r.supported,smooth:r.smooth,powerEfficient:r.powerEfficient,actualDecode:'not tested',hardwareUse:'not established'};}catch(e){return {identity,state:'invalid-or-unavailable',name:e.name,actualDecode:'not tested',hardwareUse:'not established'};}
 }
 const resolve=path=>{let x=globalThis;for(const k of path){if(x==null)throw Error('reference unavailable');x=x[k];}return x;};
 if(q.op==='rtc'){
  const pc=resolve(q.path);if(!pc||typeof pc.getStats!=='function')throw Error('explicit peer connection unavailable');const stats=await pc.getStats(), items=[];let total=0,matching=0;for(const s of stats.values()){total++;if(!['inbound-rtp','outbound-rtp','remote-inbound-rtp','remote-outbound-rtp','codec','transport','candidate-pair'].includes(s.type))continue;matching++;if(items.length>=q.limit)continue;const a={type:s.type};for(const k of ['kind','mediaType','timestamp','packetsLost','packetsReceived','packetsSent','bytesReceived','bytesSent','framesDecoded','framesDropped','jitter','roundTripTime','mimeType','clockRate','channels','state','nominated'])if(['string','number','boolean'].includes(typeof s[k]))a[k]=s[k];items.push(a);}return {identity,connectionState:pc.connectionState??null,iceConnectionState:pc.iceConnectionState??null,records:items,totalRecords:total,matchingRecords:matching,truncated:items.length<matching,coverage:'Selected explicit peer only; counters are snapshots, no device capture or audible proof.'};
 }
 if(q.op==='timeline'){
  // Adapter state is copied with size/depth bounds, and expected state is JSON.
  // This comparison runs inside the function serialized into the page.
  const equal=(a,b)=>{
   if(a===b)return true;
   if(a===null||b===null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
   const keys=Object.keys(a);
   return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  };
  const a=resolve(q.path);if(!a||typeof a.getState!=='function')throw Error('explicit timeline adapter unavailable');const copy=v=>{let nodes=0,chars=0;const seen=new WeakSet();const visit=(x,depth)=>{if(++nodes>5000||depth>20)throw Error('timeline state exceeds structural limit');if(x===null||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return x;if(typeof x==='string'){chars+=x.length;if(chars>100000)throw Error('timeline state exceeds string limit');return x;}if(typeof x!=='object'||seen.has(x))throw Error('timeline state must be acyclic JSON data');seen.add(x);let out;if(Array.isArray(x)){out=[];for(const item of x)out.push(visit(item,depth+1));}else{out=Object.create(null);for(const k of Object.keys(x)){chars+=k.length;if(chars>100000)throw Error('timeline state exceeds string limit');out[k]=visit(x[k],depth+1);}}seen.delete(x);return out;};return visit(v,0);};const before=copy(await a.getState());if(q.action){if(typeof a.apply!=='function')throw Error('adapter apply unavailable');if(JSON.stringify(before?.version)!==JSON.stringify(q.expectedVersion))return {identity,state:'stale',before};await a.apply(q.action);}const after=copy(await a.getState());return {identity,state:q.action?'dispatched':'observed',before,after,expectedMatched:q.action?equal(after,q.expectedAfter):null,meaning:'Caller-supplied adapter state; independently verify app/export behavior.'};
 }
 if(q.op==='open'){
  if(reg.has(q.id))throw Error('duplicate observer');if([...reg.values()].filter(w=>!w.reason).length>=4)throw Error('observer limit');const m=selection;const w={id:q.id,el:m,source:m.currentSrc,srcObject:m.srcObject,records:[],seq:0,dropped:0,reason:null,frameId:null,listeners:[],expiresAt:Date.now()+q.ttlMs};
  const add=r=>{r.seq=++w.seq;if(w.records.length>=q.capacity){w.records.shift();w.dropped++;}w.records.push(r);};
  const check=()=>{if(!m.isConnected){stop(w,'element-detached');return false;}if(m.currentSrc!==w.source||m.srcObject!==w.srcObject){stop(w,'source-changed');return false;}return true;};
  for(const e of ['play','playing','pause','waiting','stalled','seeking','seeked','ended','ratechange','emptied','error','loadedmetadata']){const f=()=>{if(check())add({type:'event',event:e,...snap(m)});};m.addEventListener(e,f);w.listeners.push([e,f]);}
  const frame=(now,meta)=>{w.frameId=null;if(!check())return;add({type:'frame',at:now,mediaTime:clean(meta.mediaTime),expectedDisplayTime:clean(meta.expectedDisplayTime),presentationTime:clean(meta.presentationTime),presentedFrames:meta.presentedFrames,processingDuration:clean(meta.processingDuration)});if(!w.reason)w.frameId=m.requestVideoFrameCallback(frame);};
  if(typeof m.requestVideoFrameCallback==='function')w.frameId=m.requestVideoFrameCallback(frame);
  w.interval=setInterval(()=>{if(check())add({type:'sample',...snap(m)});},q.intervalMs);w.timer=setTimeout(()=>stop(w,'expired'),q.ttlMs);reg.set(q.id,w);add({type:'initial',...snap(m)});return {identity,state:'watching',expiresAt:w.expiresAt,frameCallbackAvailable:typeof m.requestVideoFrameCallback==='function'};
 }
 const w=reg.get(q.id);if(!w)return {identity,state:'unavailable',reason:'observer-unavailable'};
 if(!w.el.isConnected)stop(w,'element-detached');if(w.el.currentSrc!==w.source||w.el.srcObject!==w.srcObject)stop(w,'source-changed');
 if(q.op==='close'){stop(w,'closed');clearTimeout(w.gc);reg.delete(q.id);return {identity,state:'closed',latest:w.seq,dropped:w.dropped};}
 if(q.op!=='read')throw Error('invalid operation');if(q.cursor>w.seq)throw Error('cursor ahead');const all=w.records.filter(x=>x.seq>q.cursor),records=all.slice(0,q.limit),more=all.length>records.length;let p=q.cursor;const gaps=[];for(const x of records){if(x.seq>p+1)gaps.push({from:p+1,to:x.seq-1});p=x.seq;}if(!more&&p<w.seq)gaps.push({from:p+1,to:w.seq});return {identity,state:w.reason?'partial':'watching',reason:w.reason,records,next:more?p:Math.max(p,w.seq),latest:w.seq,more,gaps,dropped:w.dropped,expiresAt:w.expiresAt};
}
