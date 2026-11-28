// Executed only on explicit request in the selected document. No network activity.
export function vitalsPage071(options={}) {
 if(!options || typeof options!=='object' || Array.isArray(options) || Object.keys(options).some(k=>!['operation','owner','binding','limit','offset','capacity','ttlMs','includeScriptSources','retention','expectedDocument'].includes(k)))throw Error('Invalid vitals options');
 const {operation, owner, binding, expectedDocument, limit=50, offset=0, capacity=500, ttlMs=60000, includeScriptSources=false, retention='recent'}=options;
 const key='__devaiayeVitals071';
 const validInt=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 if(typeof binding!=='string'||binding.length<1||binding.length>512||/[\x00-\x1f\x7f]/.test(binding)||typeof owner!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(owner)||!['start','read','stop','dispose'].includes(operation)||!validInt(limit,1,500)||!validInt(offset,0,1000000)||!validInt(capacity,1,5000)||!validInt(ttlMs,1000,300000)||typeof includeScriptSources!=='boolean'||!['recent','prefix'].includes(retention))throw Error('Invalid vitals options');
 if(expectedDocument!==undefined&&(typeof expectedDocument!=='string'||String(performance.timeOrigin)!==expectedDocument))throw Error('Vitals document changed before dispatch');
 let sessions=globalThis[key];
 if(sessions!==undefined && !(sessions instanceof Map))throw Error('Vitals session store unavailable');
 let session=sessions?.get(owner);
 if(session&&session.binding!==binding)throw Error('Vitals session binding mismatch');
 const discard=()=>{
  if(!session||sessions?.get(owner)!==session)return;
  clearTimeout(session.retentionTimer);sessions.delete(owner);
  if(!sessions.size&&globalThis[key]===sessions)delete globalThis[key];
 };
 const stop=reason=>{
  if(session.stopped)return;
  session.flush();
  for(const {observer,type} of session.observers)try{observer.disconnect();}catch{session.features[type]='disconnect_failed';}
  for(const [target,type,fn] of session.listeners)try{target.removeEventListener(type,fn);}catch{}
  clearTimeout(session.timer);session.stopped=true;session.stopReason=reason;
  session.retentionTimer=setTimeout(discard,60000);session.retentionTimer?.unref?.();
 };
 if(operation==='start') {
  if(session)throw Error('Vitals session already exists');
  if(sessions?.size>=8)throw Error('Vitals session capacity reached');
  if(!sessions){sessions=new Map();globalThis[key]=sessions;}
  const types=['paint','largest-contentful-paint','layout-shift','event','navigation','long-animation-frame'];
  const supported=Array.isArray(globalThis.PerformanceObserver?.supportedEntryTypes)?PerformanceObserver.supportedEntryTypes:[];
  session={binding,timeOrigin:performance.timeOrigin,startedAt:performance.now(),visibility:document.visibilityState,capacity,records:[],head:0,total:0,discarded:0,segment:0,retention,features:{},observers:[],listeners:[],browserDropped:0,browserDroppedKnown:false,ttlMs,includeScriptSources};
  const record=(type,data)=>{const item={sequence:++session.total,type,segment:session.segment,...data};if(session.records.length<capacity)session.records.push(item);else {session.discarded++;if(session.retention==='recent'){session.records[session.head]=item;session.head=(session.head+1)%capacity;}}};
  const finite=n=>typeof n==='number'&&Number.isFinite(n)?n:null;
  const consume=(type,entries,info)=>{if(session.stopped)return;if(Number.isFinite(info?.droppedEntriesCount)){session.browserDroppedKnown=true;session.browserDropped+=info.droppedEntriesCount;}for(const e of entries){
   const data={preStart:finite(e.startTime)===null?null:e.startTime<session.startedAt,name:typeof e.name==='string'&&type==='paint'?e.name.slice(0,80):null,startTime:finite(e.startTime),duration:finite(e.duration)};
   if(type==='largest-contentful-paint'){data.size=finite(e.size);data.elementTag=typeof e.element?.tagName==='string'?e.element.tagName.slice(0,40):null;data.attributionLimit={elementTagTruncated:typeof e.element?.tagName==='string'&&e.element.tagName.length>40};}
   if(type==='layout-shift'){data.value=finite(e.value);data.hadRecentInput=typeof e.hadRecentInput==='boolean'?e.hadRecentInput:null;data.sourceCount=Array.isArray(e.sources)?e.sources.length:null;data.sourceTags=Array.isArray(e.sources)?e.sources.slice(0,5).map(s=>typeof s.node?.tagName==='string'?s.node.tagName.slice(0,40):null):[];data.attributionLimit={sourceTagsTruncated:Array.isArray(e.sources)&&e.sources.length>5,sourceTagTextTruncated:Array.isArray(e.sources)&&e.sources.slice(0,5).some(s=>typeof s.node?.tagName==='string'&&s.node.tagName.length>40)};}
   if(type==='event'){data.eventName=typeof e.name==='string'?e.name.slice(0,80):null;data.interactionId=finite(e.interactionId);data.processingStart=finite(e.processingStart);data.processingEnd=finite(e.processingEnd);}
   if(type==='long-animation-frame'){const scripts=Array.isArray(e.scripts)?e.scripts:[];data.scriptCount=scripts.length;data.scripts=scripts.slice(0,10).map(s=>({duration:finite(s.duration),invoker:typeof s.invoker==='string'?s.invoker.slice(0,120):null,sourceURL:session.includeScriptSources&&typeof s.sourceURL==='string'?s.sourceURL.slice(0,500):null,attributionLimit:{invokerTruncated:typeof s.invoker==='string'&&s.invoker.length>120,sourceURLTruncated:session.includeScriptSources&&typeof s.sourceURL==='string'&&s.sourceURL.length>500,sourceURLNotRequested:!session.includeScriptSources}}));data.attributionLimit={scriptsTruncated:scripts.length>10};}
   if(type==='navigation'){data.responseStart=finite(e.responseStart);data.activationStart=finite(e.activationStart);data.navigationType=typeof e.type==='string'?e.type.slice(0,40):null;}
   record(type,data);
  }};
  const flush=()=>{for(const {observer,type} of session.observers)try{consume(type,observer.takeRecords());}catch{session.features[type]='flush_failed';}};
  session.flush=flush;
  try{
   for(const type of types){if(!supported.includes(type)){session.features[type]='unsupported';continue;}let observer;try{observer=new PerformanceObserver((list,_observer,info)=>consume(type,list.getEntries(),info));observer.observe({type,buffered:true,...(type==='event'?{durationThreshold:16}:{})});session.observers.push({observer,type});session.features[type]='observing';}catch{try{observer?.disconnect();}catch{}session.features[type]='observe_failed';}}
   const listen=(target,type,fn)=>{target.addEventListener(type,fn);session.listeners.push([target,type,fn]);};
   listen(document,'visibilitychange',()=>{flush();record('lifecycle',{event:'visibilitychange',visibility:document.visibilityState,at:performance.now()});});
   listen(globalThis,'pagehide',e=>{flush();record('lifecycle',{event:'pagehide',persisted:e.persisted===true,at:performance.now()});});
   listen(globalThis,'pageshow',e=>{if(e.persisted){session.segment++;record('lifecycle',{event:'bfcache_restore',at:performance.now()});}});
   sessions.set(owner,session);
   session.timer=setTimeout(()=>stop('ttl_expired'),ttlMs);session.timer?.unref?.();
  }catch(e){sessions.delete(owner);if(!sessions.size)delete globalThis[key];for(const {observer} of session.observers)try{observer.disconnect();}catch{}for(const [target,type,fn] of session.listeners)try{target.removeEventListener(type,fn);}catch{}throw e;}
 } else if(!session) return {kind:'vitals-observations-071',owner,state:'missing',reason:'No session in this document; navigation, reload, page closure or no start may explain this.'};
 if(operation==='dispose'){if(!session.stopped)throw Error('Stop vitals session before dispose');discard();return {kind:'vitals-observations-071',owner,state:'disposed'};}
 if(operation==='stop')stop('requested');
 else if(!session.stopped)session.flush();
 const retained=Array.from({length:session.records.length},(_,i)=>session.records[(session.head+i)%session.records.length]);
 return {kind:'vitals-observations-071',owner,state:session.stopped?'stopped':'observing',stopReason:session.stopReason??null,ttlMs:session.ttlMs,documentTimeOrigin:session.timeOrigin,startedAt:session.startedAt,observedAt:performance.now(),initialVisibility:session.visibility,currentVisibility:document.visibilityState,segment:session.segment,features:{...session.features},coverage:{total:session.total,retained:retained.length,discarded:session.discarded,capacity:session.capacity,retention:session.retention,offsetMeaning:'index within retained window at this read; window can move while observing',firstSequence:retained[0]?.sequence??null,lastSequence:retained.at(-1)?.sequence??null,browserDropped:session.browserDroppedKnown?session.browserDropped:null,offset,returned:Math.max(0,Math.min(limit,session.records.length-offset)),hasMore:offset+limit<session.records.length},records:retained.slice(offset,offset+limit),limitation:'Buffered entries may precede start. Retained entries are bounded; browser losses may be unknown. Segments mark BFCache restores, not independent certified metrics. LCP, CLS and INP require the full web-vitals lifecycle and algorithms; these raw candidates are not those metrics. Stopped records are retained for up to a further 60 seconds of page timer time. Timers may be delayed by suspension, BFCache or throttling. Attribution includes bounded element tags and script metadata; script source URLs are opt-in and may contain sensitive data.'};
}
export async function browserVitals071(page,options={}) {
 if(!page||typeof page.evaluate!=='function')throw Error('Playwright page required');
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['operation','owner','binding','limit','offset','capacity','ttlMs','includeScriptSources','retention','expectedDocument'].includes(k))||typeof options.binding!=='string'||options.binding.length<1||options.binding.length>512||/[\x00-\x1f\x7f]/.test(options.binding)||typeof options.owner!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(options.owner)||!['start','read','stop','dispose'].includes(options.operation))throw Error('Invalid vitals options');
 for(const [key,lo,hi] of [['limit',1,500],['offset',0,1000000],['capacity',1,5000],['ttlMs',1000,300000]])if(options[key]!==undefined&&(!Number.isSafeInteger(options[key])||options[key]<lo||options[key]>hi))throw Error('Invalid vitals options');
 if(options.retention!==undefined&&!['recent','prefix'].includes(options.retention))throw Error('Invalid vitals options');
 if(options.includeScriptSources!==undefined&&typeof options.includeScriptSources!=='boolean')throw Error('Invalid vitals options');
 return page.evaluate(vitalsPage071,options);
}



