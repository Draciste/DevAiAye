// Serialized into the selected page. All counters and observers live for this call only.
export async function layeredPageRuntime(options) {
 const start=performance.now(), origin=String(performance.timeOrigin), observers=[], counts={}, durations={}, dropped={}, raf=[];
 let rafId=null, timer=null, callbackMs=0, closed=false;
 const cap=1000;
 const features={};
 const collect=(type,entries)=>{
  for(const entry of entries){
   counts[type]++;
   if(durations[type].length<cap)durations[type].push(entry.duration);
   else dropped[type]++;
  }
 };
 for(const type of ['longtask','long-animation-frame','event']) {
  features[type]=typeof PerformanceObserver==='function'&&Array.isArray(PerformanceObserver.supportedEntryTypes)&&PerformanceObserver.supportedEntryTypes.includes(type);
  counts[type]=0;durations[type]=[];dropped[type]=0;
  if(!features[type]||!options.sampleMs)continue;
  let obs;try {obs=new PerformanceObserver((list,observer,info)=>{const t=performance.now();collect(type,list.getEntries());if(Number.isFinite(info?.droppedEntriesCount))dropped[type]+=info.droppedEntriesCount;callbackMs+=performance.now()-t;});obs.observe({type,buffered:false,...(type==='event'?{durationThreshold:16}:{})});observers.push({observer:obs,type});}catch{try{obs?.disconnect();}catch{}features[type]=false;}
 }
 const frame=t=>{if(closed)return;if(raf.length<cap)raf.push(t);else dropped.raf=(dropped.raf||0)+1;rafId=requestAnimationFrame(frame);};
 const stop=()=>{
  if(closed)return;
  closed=true;
  if(timer!==null)clearTimeout(timer);
  if(rafId!==null)cancelAnimationFrame(rafId);
  for(const {observer,type} of observers){
   try{if(typeof observer.takeRecords==='function')collect(type,observer.takeRecords());}catch{}
   try{observer.disconnect();}catch{}
  }
 };
 try {
  if(options.sampleMs){if(typeof requestAnimationFrame==='function')rafId=requestAnimationFrame(frame);await new Promise(resolve=>{timer=setTimeout(resolve,options.sampleMs);});}
  const samplingEnded=performance.now();stop();
  let storage={state:'not_requested'};
  if(options.storage){try{if(!navigator.storage?.estimate)storage={state:'unavailable'};else {const e=await navigator.storage.estimate();storage={state:'observed',usageBytes:Number.isFinite(e.usage)?e.usage:null,quotaBytes:Number.isFinite(e.quota)?e.quota:null,persisted:'unknown',scope:'current origin estimate; not free disk or completed save'};}}catch{storage={state:'unavailable',reason:'estimate rejected'};}}
  const gpu={webGPUAvailable:!!navigator.gpu,existingContext:{state:'not_requested'},device:{state:'not_requested'},probe:'none; no canvas context or device allocated'};
  if(options.gpuRef){let obj=globalThis;for(const part of options.gpuRef.split('.'))obj=obj?.[part];if(!obj)gpu.existingContext={state:'unavailable'};else {try{gpu.existingContext={state:'observed',contextLost:typeof obj.isContextLost==='function'?obj.isContextLost():null,renderer:typeof obj.getExtension==='function'?(()=>{const ext=obj.getExtension('WEBGL_debug_renderer_info');return ext?obj.getParameter(ext.UNMASKED_RENDERER_WEBGL):null;})():null,meaning:'caller-provided existing context; renderer may be masked or unavailable'};}catch{gpu.existingContext={state:'unavailable'};}}}
  return {document:origin,environment:{visibility:document.visibilityState,focused:document.hasFocus(),readyState:document.readyState,secureContext:isSecureContext,crossOriginIsolated:globalThis.crossOriginIsolated===true},storage,gpu,sampling:{requestedMs:options.sampleMs,elapsedMs:samplingEnded-start,clock:'performance.now, document timeOrigin',features,counts,durations,dropped,raf,callbackMs,eventCoverage:'Only delivered events above browser threshold; browser losses may be unknown.'}};
 } finally {stop();}
}

export function summarizePageSample(sample) {
 const s=sample.sampling, percent=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1]:null;
 const intervals=s.raf.slice(1).map((t,i)=>t-s.raf[i]).filter(n=>Number.isFinite(n)&&n>=0);
 return {...sample,renderState:{documentVisibility:sample.environment?.visibility??null,documentFocus:sample.environment?.focused??null,readyState:sample.environment?.readyState??null,raf:{requestedMs:s.requestedMs??null,deliveredCallbacks:s.raf.length+(s.dropped.raf??0),retainedCallbacks:s.raf.length,unretainedCallbacks:s.dropped.raf??0,state:s.raf.length?'callbacks-observed':s.requestedMs===0?'not-sampled':typeof s.requestedMs==='number'&&s.requestedMs>0?'no-callback-observed':'unknown'},meaning:'Document observation and delivered callbacks only; no inference of OS focus, occlusion, cause, or future actionability.'},sampling:{...s,raf:undefined,durations:undefined,rafSummary:{frames:s.raf.length,retainedFrames:s.raf.length,intervalCount:intervals.length,p50Ms:percent(intervals,.5),p95Ms:percent(intervals,.95),over16_67ms:intervals.filter(n=>n>1000/60).length,maxMs:intervals.length?Math.max(...intervals):null,meaning:'Delivered callbacks only; background throttling and missed callbacks are not proof of smoothness.'},durationSummary:Object.fromEntries(Object.entries(s.durations).map(([k,a])=>[k,{retained:a.length,p95Ms:percent(a,.95),maxMs:a.length?Math.max(...a):null}])),observerCost:{callbackMs:s.callbackMs,scope:'measured callback time only; total overhead unknown'},loss:{...s.dropped,browserDroppedCountMayBeUnavailable:true}}};
}
