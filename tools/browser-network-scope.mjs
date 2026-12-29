import {activeSuffix} from './public-suffix-cache.mjs';
import {inspectSuffixAge} from './public-suffix.mjs';
import {summarizeNetwork} from './network-scope.mjs';
import {explainNetworkTrace,traceSourceIdentity} from './trace-explanation.mjs';
import {watchSetupFailure} from './browser-diagnostics.mjs';

function pageHealthRuntime(){
 const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null;
 const entry=performance.getEntriesByType('navigation')[0],paint=performance.getEntriesByName('first-contentful-paint')[0];
 const nav=entry?{type:['navigate','reload','back_forward','prerender'].includes(entry.type)?entry.type:'other',responseStartMs:finite(entry.responseStart),responseEndMs:finite(entry.responseEnd),domInteractiveMs:finite(entry.domInteractive),domCompleteMs:finite(entry.domComplete),loadEventEndMs:finite(entry.loadEventEnd),redirectCount:finite(entry.redirectCount),transferSize:finite(entry.transferSize),encodedBodySize:finite(entry.encodedBodySize),decodedBodySize:finite(entry.decodedBodySize)}:null;
 return {document:String(performance.timeOrigin),navigation:{state:nav?(nav.loadEventEndMs>0?'observed':'in-progress'):'unavailable',values:nav},paint:{state:paint?'observed':'unavailable',firstContentfulPaintMs:finite(paint?.startTime)},environment:{readyState:document.readyState,visibility:document.visibilityState,onlineHint:navigator.onLine,secureContext:isSecureContext,crossOriginIsolated:globalThis.crossOriginIsolated===true},memoryAPIs:{legacyHeapAvailable:typeof performance.memory==='object',userAgentMemoryAvailable:typeof performance.measureUserAgentSpecificMemory==='function'},meaning:'One document snapshot; zero/missing timestamps do not establish zero latency. Online is a browser hint, not endpoint availability. No polling or heavy memory measurement was run.'};
}
export const networkScopeMethods={
 async openNetworkScope(tabId,options={}){
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.hasOwn(options,'urlDetail'))throw Error('Use mode summary/full, not urlDetail');
  const {mode='summary',acknowledgeCost=false,...capture}=options;if(!['summary','full'].includes(mode))throw Error('Invalid scope mode');
  if(mode==='full'){this.warn('HIGH DETAIL / SENSITIVE / HIGHER OVERHEAD: retains request paths and metadata in bounded memory; paths may contain secrets. No body/headers collection here; raw trace and original body export are separate deliberate routes.');if(acknowledgeCost!==true)throw Object.assign(Error('Full network scope requires acknowledgeCost:true'),{code:'WARNING_ACK_REQUIRED'});}
  return {...await this.observeResponses(tabId,{includeWebSockets:true,networkOnly:true,...capture,urlDetail:mode==='full'?'full':'origin'}),kind:'network-scope',mode};
 },
 async closeNetworkScope(handle){return this.closeResponses(handle);},
 async networkDetails(handle,{maxRecords=1000,acknowledgeCost=false}={}){
  this.warn('HIGHER OVERHEAD / DETAILED NETWORK METADATA: returns retained request paths when full mode was selected. Paths can contain secrets; origin-only captures cannot reconstruct prior omitted paths. No headers or bodies are included.');
  if(acknowledgeCost!==true)throw Object.assign(Error('Detailed network read requires acknowledgeCost:true'),{code:'WARNING_ACK_REQUIRED'});
  if(!Number.isSafeInteger(maxRecords)||maxRecords<1||maxRecords>1000)throw Error('Invalid detail limit');
  return {kind:'network-details',...await this.readResponses(handle,{limit:maxRecords}),meaning:'Only retained source metadata. Origin-mode paths are irreversibly omitted; exact original bodies/raw headers require separately selected supported routes. No request replay.'};
 },
 async networkSummary(handle,{maxGroups=100,maxBytes=65536}={}){
  if(!Number.isSafeInteger(maxGroups)||maxGroups<1||maxGroups>1000||!Number.isSafeInteger(maxBytes)||maxBytes<4096||maxBytes>262144)throw Error('Invalid network summary budget');
  if(!handle||!Number.isSafeInteger(handle.tabId)||!this.leases.has(handle.tabId))throw Error('Claimed observer handle required');
  const before=await this.identity(handle.tabId),observed=await this.readResponses(handle,{limit:1000,hostOnly:true});
  if(observed.state!=='observing')return {kind:'network-summary',state:'unavailable',reason:observed.reason||'observer-unavailable',counts:null,coverage:{complete:false,meaning:'Unavailable observation is not zero traffic'}};
  const loaded=await activeSuffix(this.root,{refresh:true});
  const after=await this.identity(handle.tabId);if(before.url!==after.url||before.document!==after.document)throw Error('Network summary document changed');
  const result=summarizeNetwork(observed.records,{pageURL:before.url,resolver:loaded,maxGroups,maxBytes:maxBytes-2048,coverage:observed});
  const w=observed.window||{},f=w.filters||{};
  const out={...result,state:'observed',source:{tabId:handle.tabId,document:before.document},suffixSource:loaded.source,suffixStatus:{storage:loaded.storage,maintenance:loaded.maintenance,...inspectSuffixAge(loaded.source)},observation:{startedAt:w.startedAt??null,endedAt:w.endedAt??null,expiresAt:w.expiresAt??null,capacity:w.capacity??null,retainedRecords:w.retainedRecords??null,acknowledgedTotal:w.acknowledgedTotal??null,urlDetail:w.urlDetail??'unknown',networkOnly:w.networkOnly??false,ignoredNonNetwork:w.ignoredNonNetwork??0,includeSubframes:w.includeSubframes??false,includeWebSockets:w.includeWebSockets??false,filters:{urlConfigured:typeof f.url==='string',prefixConfigured:typeof f.urlPrefix==='string',method:f.method??null,resourceTypes:f.resourceTypes??null},dropped:observed.dropped,next:observed.next,cursor:observed.cursor},delivery:{mode:'domain-summary',rawURLsIncluded:false,pathsTransferred:false,headersIncluded:false,bodiesIncluded:false}};
  if(Buffer.byteLength(JSON.stringify(out))>maxBytes)throw Error('Network summary envelope exceeds maxBytes');return out;
 },
 async networkScope(tabId,{responseHandle,...options}={}){if(responseHandle?.tabId!==tabId)throw Error('Same-target response handle required');return this.networkSummary(responseHandle,options);},
 async openNetworkTrace(tabId,{capacity=256,maxBytes=2097152,ttlMs=120000,acknowledgeCost=false,includePayloads=false,allNetworkEvents=false,maxEventNodes=10000,maxEventDepth=32}={}){
  this.warn('HIGH OVERHEAD / RAW SENSITIVE NETWORK TRACE: captures raw URL/headers (possibly credentials), initiators, cache and failure events from the claimed target; optional WebSocket/SSE payloads add sensitive content. Bounded buffers can drop events. Save raw data locally and select needed fields before AI use; no complete wire/OOPIF/history guarantee.');
  if(acknowledgeCost!==true)throw Object.assign(Error('Raw trace requires acknowledgeCost:true'),{code:'WARNING_ACK_REQUIRED'});if(typeof includePayloads!=='boolean'||typeof allNetworkEvents!=='boolean')throw Error('Invalid trace option');
  if(allNetworkEvents){this.warn('MAXIMUM NETWORK EVENT COVERAGE / VERY HIGH OVERHEAD: accepts every Network.* event actually forwarded by this target, including future event types and potentially request/response content. Not full wire/browser/OOPIF history.');if(includePayloads!==true)throw Error('All Network events require includePayloads:true to acknowledge content may be included');}
  const events=['Network.requestWillBeSent','Network.requestWillBeSentExtraInfo','Network.responseReceived','Network.responseReceivedExtraInfo','Network.requestServedFromCache','Network.loadingFinished','Network.loadingFailed','Network.webSocketCreated','Network.webSocketWillSendHandshakeRequest','Network.webSocketHandshakeResponseReceived','Network.webSocketClosed','Network.webSocketFrameError','Network.webTransportCreated','Network.webTransportConnectionEstablished','Network.webTransportClosed'];
  if(includePayloads)events.push('Network.webSocketFrameReceived','Network.webSocketFrameSent','Network.eventSourceMessageReceived');
  const openedAt=new Date().toISOString(),openingLease=this.leases?.get(tabId),claimGeneration=openingLease?.claimGeneration;
  const w=await this.watch(tabId,allNetworkEvents?[]:events,{capacity,maxBytes,ttlMs,maxEventNodes,maxEventDepth,...(allNetworkEvents?{cdpDomains:['Network']}:{})});
  let stage='domain-enable';
  try{
   await this.cdp(tabId,'Network.enable');
   stage='watch-verification';
   const state=await this.readWatch(w.handle,{limit:1});
   if(this.leases?.get(tabId)!==openingLease||openingLease?.claimGeneration!==claimGeneration)
    throw Object.assign(Error('Claim changed during trace setup'),{code:'NETWORK_TRACE_SOURCE_MISMATCH'});
   if(state.closed||state.reset)throw Object.assign(Error('Raw trace unavailable after setup'),{code:'TRACE_CLOSED'});
  }catch(e){
   throw await watchSetupFailure(e,{stage,observer:'openNetworkTrace',tabId,watch:w.handle,expiresAt:w.expiresAt},()=>this.closeWatch(w.handle));
  }
  return {kind:'network-trace',tabId,openedAt,claimGeneration:claimGeneration??null,watch:w.handle,includePayloads,allNetworkEvents,eventBounds:w.eventBounds??null,events:allNetworkEvents?['Network.*']:events,expiresAt:w.expiresAt,capacity:w.capacity,maxBytes:w.maxBytes,coverage:'Future selected events (or every actually forwarded Network.* event in allNetworkEvents mode) from the existing claimed target and already forwarded child sessions only; no automatic child attachment, history, body acquisition or full wire capture'};
 },
 async readNetworkTrace(handle,{after=0,limit=128,acknowledgeCost=false}={}){
  const tabId=handle?.tabId,lease=this.leases.get(tabId);
  if(handle?.kind!=='network-trace'||!lease)throw Error('Claimed network trace handle required');
  this.warn('RAW SENSITIVE TRACE OUTPUT / HIGH TOKEN COST: results may contain full headers, URLs and selected payloads. Prefer a local artifact and targeted queries; do not publish credentials.');
  if(acknowledgeCost!==true)throw Object.assign(Error('Raw trace read requires acknowledgeCost:true'),{code:'WARNING_ACK_REQUIRED'});
  const sourceIdentity=traceSourceIdentity(handle),document=lease.connectionDocument,generation=lease.claimGeneration;
  if(!sourceIdentity||document!==handle.watch.connectionDocument||(handle.claimGeneration!=null && generation!==handle.claimGeneration))
   throw Object.assign(Error('The trace watch does not match the current claimed connection'),{code:'NETWORK_TRACE_SOURCE_MISMATCH',dispatch:'not-attempted',effectUnknown:false});
  const selectedEvents=Array.isArray(handle.events)?new Set(handle.events):null;
  const allEvents=handle.allNetworkEvents===true&&handle.includePayloads===true&&selectedEvents?.has('Network.*');
  const watch={...handle.watch},result=await this.readWatch(watch,{after,limit});
  const current=this.leases.get(tabId);
  const claimed=current===lease&&current.connectionDocument===document&&current.claimGeneration===generation;
  if(!Array.isArray(result?.entries))throw Object.assign(Error('Network trace watch receipt unavailable'),{code:'NETWORK_TRACE_RESULT_UNAVAILABLE'});
  const match=claimed&&result.reset===false&&result.tabId===tabId;
  const entries=match?result.entries.filter(event=>event?.source?.tabId===tabId&&typeof event.method==='string'&&event.method.startsWith('Network.')&&
   (!selectedEvents||allEvents||selectedEvents.has(event.method))&&
   (event.source.sessionId===undefined||typeof event.source.sessionId==='string'&&event.source.sessionId.length>0&&event.source.sessionId.length<=512)):[];
  const withheldEvents=result.entries.length-entries.length;
  const attribution={claimBinding:handle.claimGeneration==null?'opening-generation-unrecorded':claimed?'matched-opening-generation':'claim-changed',openedAt:handle.openedAt??null,readAt:new Date().toISOString(),state:!match?'unavailable':withheldEvents?'partially-matched':'matched',
   observedEvents:result.entries.length,withheldEvents,
   ...(!match?{reason:!claimed?'claim-changed':result.reset===true?'watch-reset':'watch-tab-unverified'}:
    withheldEvents?{reason:'event-source-or-category-unverified'}:{})};
  return {kind:'network-trace-read',...result,entries,source:match?sourceIdentity:null,attribution,readAfter:after,coverage:handle.coverage,includePayloads:handle.includePayloads,meaning:'Only bounded source-matched raw events are included. Header/cookie information is sensitive. Use the attribution counters to identify withheld events. Body retrieval is a separate explicit retained-response export without replay.'};
 },
 async explainNetwork(handle,{after=0,limit=128,acknowledgeCost=false,...options}={}){
  const trace=await this.readNetworkTrace(handle,{after,limit,acknowledgeCost});
  return explainNetworkTrace(trace,options);
 },
 async closeNetworkTrace(handle){if(handle?.kind!=='network-trace')throw Error('Network trace handle required');return this.closeWatch(handle.watch);},
 async pageHealth(tabId,{includeHeap=false}={}){
  if(typeof includeHeap!=='boolean')throw Error('Invalid heap option');
  const before=await this.identity(tabId),result=await this.run(await this.targetCode(tabId,`return target.evaluate(${pageHealthRuntime.toString()});`));
  let memory={state:'not_checked',reason:'includeHeap not requested'};
  if(includeHeap){try{const r=await this.cdp(tabId,'Runtime.getHeapUsage'),n=r.usedSize;memory=Number.isFinite(n)&&n>=0?{state:'observed',usedJSHeapBytes:n,totalJSHeapBytes:Number.isFinite(r.totalSize)?r.totalSize:null,basis:'CDP Runtime.getHeapUsage; JS heap only, not total page/process/worker/GPU memory'}:{state:'unavailable',reason:'heap metric unavailable'};}catch{memory={state:'unavailable',reason:'heap metric rejected; cause unknown'};}}
  const after=await this.identity(tabId);if(before.url!==after.url||before.document!==after.document||result?.document!==before.document)throw Error('Page health document changed');
  return {kind:'page-health',...result,memory,coverage:{complete:false,scope:'current claimed main document; child frames/workers/process/GPU omitted',newRequests:0,heavyMemoryAPIInvoked:false}};
 }
};
export {pageHealthRuntime};
