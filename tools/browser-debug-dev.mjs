import {waitForReadInterval} from './read-contract.mjs';
import {scriptValue} from './script-data.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {debugDevRuntime} from './debug-dev-runtime.mjs';
import {withArtifact,writeAll} from './browser-exports.mjs';
import {readBounded061} from './read061-diagnostic.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {summarizeCPUProfile,lookupSourceMap} from './profile-analysis.mjs';
import {sourceMapDirective,inlineMappedLocations061,scriptDocumentKey,scriptTarget} from './source-map061-identity.mjs';
import {safeResourceURL} from './browser-inspection.mjs';
import {parseJSON066} from './data-boundary066.mjs';
import {scriptOrigin,projectSites} from './script-coordinates.mjs';
const states=new WeakMap();
const own=c=>{let s=states.get(c);if(!s){s={profiles:new Map(),logs:new Map()};states.set(c,s);}return s;};
const error=(code,msg)=>Object.assign(Error(msg),{code});
const valid=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const check=(c,t)=>{const lease=c.leases?.get(t);if(!lease||!c.session)throw error('DEBUG_LEASE_REQUIRED','Active claimed tab required');return lease;};
const get=(c,h,type)=>{if(!h||h.kind!==type||typeof h.id!=='string')throw Error('Invalid handle');const s=own(c)[type==='cpu-profile-handle'?'profiles':'logs'].get(h.id);if(!s||s.tabId!==h.tabId||s.lease!==check(c,s.tabId)||s.session!==c.session)throw error('DEBUG_HANDLE_UNAVAILABLE','Handle does not belong to this client and current claim');return s;};
const same=(a,b)=>a?.document===b?.document&&a?.url===b?.url;
const tok=v=>typeof v==='string'&&/^[\w.:-]{1,128}$/.test(v)?v:null;
const fingerprint=x=>createHash('sha256').update(JSON.stringify([x?.document,x?.url])).digest('hex');
async function runtime(c,tabId,action,payload={}){
 const lease=check(c,tabId);
 const req={...payload,action,tabId,session:c.session,connectionDocument:lease.connectionDocument};
 const r=c.debugRuntimeCall?await c.debugRuntimeCall(req):await c.run(`async page=>{const a=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html'));if(a.length!==1)throw Error('Ambiguous connection page');return a[0].evaluate(${debugDevRuntime.toString()},${scriptValue(req)});}`);
 if(!r?.ok){
  const e=error(r?.error?.code||'DEBUG_RUNTIME_UNAVAILABLE',r?.error?.message||'Debug runtime unavailable; effect may be unknown');
  if(action==='trace.begin-export'&&r?.ok===false&&['TRACE_EXPORT_UNAVAILABLE','DEBUG_HANDLE_UNAVAILABLE','DEBUG_TARGET_DENIED','DEBUG_CONNECTION_CHANGED'].includes(e.code))e.exportRejected=true;
  throw e;
 }
 return r.result;
}
function bound(c,h,kind){if(!h||h.kind!==kind||typeof h.id!=='string'||! /^[a-f0-9-]{36}$/.test(h.id)||h.session!==c.session||typeof h.documentKey!=='string'||! /^[a-f0-9]{64}$/.test(h.documentKey))throw error('DEBUG_HANDLE_UNAVAILABLE','Invalid or foreign handle');const lease=check(c,h.tabId);if(lease.connectionDocument!==h.connectionDocument)throw error('DEBUG_HANDLE_UNAVAILABLE','Connection changed');return h;}
async function closeInventoryWatch(client,handle,ttlMs,expiresAt){
 let receipt;
 try{receipt=await client.closeWatch(handle);}catch{}
 if(receipt?.closed===true&&receipt.reset===false)return {state:'closed',ttlMs,expiresAt};
 return {state:'unverified',reason:receipt?.reset===true?'watch-reset':'close-unconfirmed',ttlMs,expiresAt,
  recovery:{method:'closeWatch',handle}};
}
function diagnostic(trace,requestId,tabId=trace?.source?.tabId){
 if(!trace||trace.kind!=='network-trace-read'||!Array.isArray(trace.entries))throw Error('Expected network trace read');
 let events=trace.entries;if(events.length>10000)throw Error('Trace exceeds limit');if(requestId!==undefined&&(typeof requestId!=='string'||requestId.length>256))throw Error('Invalid request id');
 let selection;
 if(requestId!==undefined){
  events=events.filter(e=>typeof e?.method==='string'&&e.method.startsWith('Network.')&&e.params?.requestId===requestId);
  const sessions=new Set();
  let unbound=false;
  for(const event of events){
   const eventSource=event.source;
   if(!eventSource||!Number.isSafeInteger(eventSource.tabId)||(tabId!==undefined&&eventSource.tabId!==tabId)||
      (eventSource.sessionId!==undefined&&(typeof eventSource.sessionId!=='string'||!eventSource.sessionId||eventSource.sessionId.length>512))){unbound=true;continue;}
   sessions.add(JSON.stringify([eventSource.tabId,eventSource.sessionId??null]));
  }
  const state=sessions.size>1?'ambiguous':unbound||trace.reset||trace.source===null?'source-unavailable':sessions.size===1?'single-observed-session':'not-observed';
  selection={state,matchingSessions:sessions.size};
  if(state!=='single-observed-session')events=[];
 }
 const records=[];for(const e of events){const p=e?.params||{};let item=null;
 if(e.method==='Network.requestWillBeSentExtraInfo'||e.method==='Network.responseReceivedExtraInfo'){
 const list=e.method.includes('request')?p.associatedCookies:p.blockedCookies;
 if(Array.isArray(list)) item={event:e.method,requestId:tok(p.requestId),blockedCookieReasons:list.slice(0,100).map(x=>({reasons:Array.isArray(x.blockedReasons)?x.blockedReasons.slice(0,20).map(tok).filter(Boolean):[]}))};
 }else if(e.method==='Network.loadingFailed')item={event:e.method,requestId:tok(p.requestId),blockedReason:tok(p.blockedReason),corsError:tok(p.corsErrorStatus?.corsError),canceled:typeof p.canceled==='boolean'?p.canceled:null};
 else if(e.method==='Network.responseReceived')item={event:e.method,requestId:tok(p.requestId),status:Number.isFinite(p.response?.status)?p.response.status:null,cache:{disk:p.response?.fromDiskCache??null,serviceWorker:p.response?.fromServiceWorker??null,prefetch:p.response?.fromPrefetchCache??null}};
 else if(e.method==='Network.requestServedFromCache')item={event:e.method,requestId:tok(p.requestId),cache:true};
 if(item)records.push(item);
 }return {kind:'auth-diagnostics',records,...(selection?{selection}:{}),coverage:{complete:false,inputEvents:trace.entries.length,dropped:trace.dropped??null,rejected:trace.rejected??null,next:trace.next??null,reset:trace.reset??null,closed:trace.closed??null},meaning:'Only supplied observed metadata. Selection applies to retained events. ExtraInfo may be ambiguous across redirects; HTTP status is not a diagnosis. Cookie names/values, headers and URLs omitted.'};
}
export const debugDevMethods={
 async authDiagnostics(tabId,{trace,traceHandle,requestId,storage=false,raw=false,acknowledgeRaw=false}={}){
  check(this,tabId);if(raw&&acknowledgeRaw!==true)throw error('WARNING_ACK_REQUIRED','Raw trace may contain secrets; acknowledgeRaw:true required');if(traceHandle){if(trace||traceHandle.tabId!==tabId)throw Error('Select one same-tab trace');trace=await this.readNetworkTrace(traceHandle,{limit:10000,acknowledgeCost:true});}const result=diagnostic(trace??{kind:'network-trace-read',entries:[]},requestId,tabId);
  if(raw){if(acknowledgeRaw!==true)throw error('WARNING_ACK_REQUIRED','Raw trace may contain secrets; acknowledgeRaw:true required');result.raw=trace;}
  result.storage={state:'not_requested'};
  if(storage){const before=await this.identity(tabId);try{const r=await this.evaluateIsolated(tabId,{expression:'(()=>({origin:location.origin,localStorageCount:localStorage.length,sessionStorageCount:sessionStorage.length}))()',maxChars:3000,timeoutMs:3000});const after=await this.identity(tabId);if(!same(before,after))throw Error('Source changed');result.storage=r.value?{state:'observed',origin:r.value.origin,localStorageCount:r.value.localStorageCount,sessionStorageCount:r.value.sessionStorageCount,meaning:'Current main origin only; counts do not reveal values. Cookie and partitioned storage omitted.'}:{state:'unavailable'};}catch{result.storage={state:'unavailable',reason:'Storage access or stable document unavailable'};}}
  return result;
 },
 async resourceUsage(tabId,{includeHeap=false}={}){check(this,tabId);let heap={state:'not_requested'},registry;try{registry={state:'observed',...await runtime(this,tabId,'status')};}catch{registry={state:'unavailable'};}if(includeHeap){try{const x=await this.cdp(tabId,'Runtime.getHeapUsage');heap={state:'observed',usedSize:x.usedSize,totalSize:x.totalSize,scope:'target JS isolate; not process or GPU memory'};}catch{heap={state:'unavailable'};}}return {kind:'resource-usage',process:{pid:process.pid,platform:process.platform,arch:process.arch,node:process.version,memoryBytes:process.memoryUsage(),uptimeSeconds:process.uptime()},own:{claimedTabs:this.leases.size,registry},heap,limitations:['Current Node process only; no Chrome process private-memory measurement, other clients, browser remote objects, shared domains or other client handles accounted.','Bounded local event rings do not bound V8 console objects or Chrome memory; no shared object groups are released.']};},
 summarizeCPUProfile(profile,options){return summarizeCPUProfile(profile,options);},
 async startCPUProfile(tabId,{backend='tracing',acknowledgeExclusive=false,acknowledgeCost=false,acknowledgeBrowserScope=false,ttlMs=30000}={}){
  const lease=check(this,tabId);if(!['tracing','profiler'].includes(backend)||!valid(ttlMs,1000,120000))throw Error('Invalid backend or duration');if(backend==='tracing'&&(acknowledgeCost!==true||acknowledgeBrowserScope!==true))throw error('WARNING_ACK_REQUIRED','Tracing may capture browser/process-wide private activity and has overhead; acknowledgeCost:true and acknowledgeBrowserScope:true required');if(backend==='profiler'&&acknowledgeExclusive!==true)throw error('WARNING_ACK_REQUIRED','Profiler target-global exclusive use requires acknowledgeExclusive:true');
  if(backend==='tracing')this.warn?.(['BROWSER-WIDE SENSITIVE TRACE: trace may contain other tabs/processes, private URLs and CPU activity; only proceed when that scope is authorized.']);const identity=await this.identity(tabId),id=randomUUID();const handle={kind:'cpu-profile-handle',id,tabId,session:this.session,connectionDocument:lease.connectionDocument,documentKey:fingerprint(identity),backend};let result;try{result=await runtime(this,tabId,backend==='tracing'?'trace.start':'profiler.start',{id,kind:backend==='tracing'?'trace':'profiler',ttlMs});}catch(e){e.handle=handle;e.effectUnknown=true;throw e;}return {kind:'cpu-profile',handle,expiresAt:result.expiresAt,scope:backend==='tracing'?'potentially browser/process-wide':'target profiler',warning:'Save handle for explicit stop and cleanup. Browser-side TTL is best effort while the connection page stays alive; do not retry an uncertain start.'};
 },
 async stopCPUProfile(handle,{output,maxBytes=64*1024*1024,chunkBytes=65536,abandonUnknown=false,finishExportId}={}){
  const h=bound(this,handle,'cpu-profile-handle');if(!['tracing','profiler'].includes(h.backend))throw Error('Invalid backend');let changed=null;try{changed=fingerprint(await this.identity(h.tabId))!==h.documentKey;}catch{}
  if(finishExportId!==undefined){
   if(h.backend!=='tracing'||abandonUnknown||output!==undefined||typeof finishExportId!=='string'||!/^[-a-f0-9]{36}$/.test(finishExportId))throw Error('Exact trace export ID required, without another stop action');
   const result=await runtime(this,h.tabId,'trace.finish-export',{id:h.id,kind:'trace',exportId:finishExportId});
   return {kind:'cpu-trace-export-cleanup',exportId:finishExportId,...result};
  }
  if(abandonUnknown){if(h.backend!=='tracing')throw Error('Only tracing registry can be abandoned');return {kind:'cpu-profile-abandon',...await runtime(this,h.tabId,'trace.abandon',{id:h.id,kind:'trace',acknowledgeAbandon:true})};}
  if(h.backend==='profiler'){const r=await runtime(this,h.tabId,'profiler.stop',{id:h.id,kind:'profiler'});return {kind:'cpu-profile-result',profile:r.profile,sourceChanged:changed,scope:'target CPU sampling'};}
  if(typeof output!=='string'||!output||!valid(maxBytes,1,268435456)||!valid(chunkBytes,1,1048576))throw Error('Trace output path and valid byte bounds required');
  return withArtifact(output,async file=>{
   const request={id:h.id,kind:'trace'},exportId=randomUUID();
   await runtime(this,h.tabId,'trace.stop',request);
   const finish=async()=>{
    try{return {exportId,...await runtime(this,h.tabId,'trace.finish-export',{...request,exportId})};}
    catch(e){return {state:'unknown',code:e.code??'TRACE_FINISH_UNAVAILABLE',exportId,
     recovery:{method:'stopCPUProfile',handle:h,options:{finishExportId:exportId}}};}
   };
   let done;
   try{done=await runtime(this,h.tabId,'trace.begin-export',{...request,exportId});}
   catch(e){
    e.handle=h;
    if(e.exportRejected)e.recovery={method:'reconcileDebugStart',handle:h};
    else {e.exportId=exportId;e.recovery={method:'stopCPUProfile',handle:h,options:{finishExportId:exportId}};}
    throw e;
   }
   let total=0,reads=0;const hash=createHash('sha256');
   try{
    while(true){
     const size=Math.min(chunkBytes,maxBytes-total+1);
     const r=await this.cdp(h.tabId,'IO.read',{handle:done.stream,size},{maxPayloadBytes:4*size+4096});
     if(typeof r.data!=='string')throw Error('Invalid stream');
     if(Buffer.byteLength(r.data,r.base64Encoded?'base64':'utf8')>size)
      throw error('TRACE_LIMIT','Trace chunk exceeded its requested byte budget');
     const bytes=Buffer.from(r.data,r.base64Encoded?'base64':'utf8');
     total+=bytes.length;
     if(total>maxBytes)throw error('TRACE_LIMIT','Trace exceeds artifact limit; capture already stopped');
     await writeAll(file,bytes);hash.update(bytes);reads++;
     if(r.eof)break;
     if(!bytes.length)throw Error('Empty nonterminal stream');
    }
   }catch(e){e.cleanup=await finish();e.handle=h;throw e;}
   return {kind:'cpu-trace-artifact',bytes:total,reads,sha256:hash.digest('hex'),cleanup:await finish(),
    exportId,dataLossOccurred:done.dataLossOccurred,sourceChanged:changed,scope:'potentially browser-wide; raw sensitive trace',
    limitations:['Browser capture can consume memory before local byte cap.']};
  });
 },
 async scriptSources(tabId,{ttlMs=2000,observationMs=0,maxScripts=500,childSession}={}){
  const guard=originalClaimGuard083(this,tabId);
  if(!valid(ttlMs,100,10000)||!valid(observationMs,0,10000)||!valid(maxScripts,1,1000))throw Error('Invalid inventory bounds');
  const target=scriptTarget(childSession),before=await this.identity(tabId);
  const startedAt=Date.now();
  const w=await this.watch(tabId,['Debugger.scriptParsed'],{capacity:maxScripts,maxBytes:1048576,ttlMs,...(childSession===null?{rootOnly:true}:target)});
  const expiresAt=Number.isSafeInteger(w.expiresAt)?w.expiresAt:null;
  let result;
  try{
   await this.cdp(tabId,'Debugger.enable',{maxScriptsCacheSize:2097152},target);
   const observationWaitMs=expiresAt===null?observationMs:Math.min(observationMs,Math.max(0,expiresAt-Date.now()));
   if(observationWaitMs)await waitForReadInterval(observationWaitMs);
   const r=await this.readWatch(w.handle,{limit:maxScripts}),readAt=Date.now();
   if(!same(before,await this.identity(tabId)))throw error('DEBUG_SOURCE_CHANGED','Document changed');
   guard.check();
   const scripts=[];
   let unattributed=0;
   for(const entry of r.entries){
    const {source,params}=entry??{};
    const session=source?.sessionId;
    if(source?.tabId!==tabId||(session!==undefined&&(typeof session!=='string'||!session.length||session.length>512))){
     unattributed++;
     continue;
    }
    if(childSession!==undefined&&childSession!==(session??null))continue;
    scripts.push({origin:scriptOrigin(this,tabId,before,session,params),scriptId:params?.scriptId,childSession:session??null,url:safeResourceURL(params?.url),sourceMapURL:params?.sourceMapURL?safeResourceURL(params.sourceMapURL):null,startLine:params?.startLine,startColumn:params?.startColumn,hash:params?.hash??null});
   }
   result={kind:'script-inventory',scripts,coverage:{complete:false,dropped:r.dropped,rejected:r.rejected??null,closed:r.closed??null,reset:r.reset??null,next:r.next??null,
    unattributed,observationMs,observationWaitMs,ttlMs,expiresAt,startedAt,readAt,clock:'Host UTC epoch milliseconds',
    reason:'Closed and reset describe the inventory read. Events are retained up to read or watch expiry; late, worker and child targets may be absent.'}};
  }catch(e){
   const watchCleanup=await closeInventoryWatch(this,w.handle,ttlMs,expiresAt);
   throw Object.assign(e instanceof Error?e:error('SCRIPT_INVENTORY_FAILED','Script inventory failed'),{watchCleanup});
  }
  result.watchCleanup=await closeInventoryWatch(this,w.handle,ttlMs,expiresAt);
  return result;
 },
 async sourceMapInfo(tabId,{scriptId,childSession,scriptURL,map,mapURL,output,acknowledgeCost=false,maxBytes=5*1024*1024,generatedLine,generatedColumn}={}){check(this,tabId);if(mapURL!==undefined){if(acknowledgeCost!==true)throw error('WARNING_ACK_REQUIRED','Explicit same-origin map retrieval requires acknowledgeCost:true');if(typeof output!=='string'||!output||!valid(maxBytes,1,5*1024*1024))throw Error('Fresh output path and maxBytes up to 5 MiB required');this.warn?.(['SOURCE MAP FETCH: a new same-origin credentialed GET occurs; map contents and URL can be sensitive. Chrome may allocate before local limits.']);const guard=originalClaimGuard083(this,tabId),before=await this.effectIdentity(tabId,guard);let target;try{target=new URL(mapURL,scriptURL||before.url);const page=new URL(before.url);if(!['http:','https:'].includes(target.protocol)||target.username||target.password||target.origin!==page.origin)throw Error();}catch{throw Error('Map URL must resolve to same-origin HTTP(S) without embedded credentials');}const fetched=await this.authenticatedFetch(tabId,target.href,{output,maxBytes},{source:before,guard});const after=await this.effectIdentity(tabId,guard);if(!same(before,after))throw error('DEBUG_SOURCE_CHANGED','Document changed after fetch; saved artifact requires independent review');if(!fetched.httpOK)throw error('SOURCE_MAP_HTTP_ERROR','Map request returned non-success HTTP status; artifact retained');const bytes=await readBounded061(fetched.artifact.path,maxBytes);if(bytes.length>maxBytes||bytes.length!==fetched.artifact.bytes||createHash('sha256').update(bytes).digest('hex')!==fetched.artifact.sha256)throw Error('Map artifact changed');let parsed;try{parsed=parseJSON066(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxBytes,maxNodes:200000,maxDepth:64});}catch{throw error('SOURCE_MAP_INVALID','Map artifact is not valid JSON');}if(!parsed||parsed.version!==3||!Array.isArray(parsed.sources)||typeof parsed.mappings!=='string'||parsed.sections)throw error('SOURCE_MAP_INVALID','Unsupported source map format');const lookup=generatedLine===undefined&&generatedColumn===undefined?null:lookupSourceMap(parsed,{line:generatedLine,column:generatedColumn,mapURL:target.href});return {kind:'source-map-fetch',state:'observed',artifact:fetched.artifact,status:fetched.status,sourceMap:{version:parsed.version,sourceCount:parsed.sources.length,namesCount:Array.isArray(parsed.names)?parsed.names.length:null,mappingsChars:parsed.mappings.length},lookup,meaning:'Explicit credentialed same-origin GET, no redirects; saved map is untrusted and may contain sensitive sources.'};}if(map!==undefined)return lookupSourceMap(map,{line:generatedLine,column:generatedColumn});if(typeof scriptId!=='string'||!scriptId||scriptId.length>256)throw Error('Script id required');if(!valid(maxBytes,1,5*1024*1024))throw Error('Invalid script analysis limit');const before=await this.identity(tabId),target=scriptTarget(childSession),r=await this.cdp(tabId,'Debugger.getScriptSource',{scriptId},{...target,maxPayloadBytes:6*maxBytes+4096});if(!same(before,await this.identity(tabId)))throw error('DEBUG_SOURCE_CHANGED','Document changed during script read');const text=r.scriptSource;if(typeof text!=='string')return {kind:'source-map-info',state:'unavailable'};const sourceBytes=Buffer.byteLength(text);if(sourceBytes>maxBytes)return {kind:'source-map-info',state:'analysis-limit',scriptId,childSession:target.childSession??null,sourceBytes,maxBytes,complete:false,meaning:'Full CDP source received; directive not inspected.'};const value=sourceMapDirective(text);let sourceMapURL=null,resolution='absent';if(value){try{const absolute=scriptURL?new URL(value,scriptURL):new URL(value);sourceMapURL=safeResourceURL(absolute.href);resolution=scriptURL?'caller-supplied-script-url':'absolute';}catch{sourceMapURL='<relative URL; provide scriptURL>';resolution='relative-unresolved';}}return {kind:'source-map-info',state:'observed',scriptId,childSession:target.childSession??null,sourceMapURL,resolution,sourceChars:text.length,meaning:'Browser returned full script before local analysis; no map fetch. Relative URLs require the selected script URL; caller-supplied URL is not independently authenticated.'};},
 async resolveMappedLogpoint(tabId,{scriptId,childSession,source,line,column,map,origin,coordinateSpace}={},expectedScriptSha256){
  const guard=originalClaimGuard083(this,tabId);
  check(this,tabId);if(typeof scriptId!=='string'||!scriptId||scriptId.length>256)throw Error('Invalid script id');const target=scriptTarget(childSession),before=await this.identity(tabId),r=await this.cdp(tabId,'Debugger.getScriptSource',{scriptId},{...target,maxPayloadBytes:64*1024*1024});if(typeof r.scriptSource!=='string')throw error('DEBUG_SOURCE_CHANGED','Script unavailable');if(expectedScriptSha256!==undefined&&createHash('sha256').update(r.scriptSource).digest('hex')!==expectedScriptSha256)throw error('DEBUG_SOURCE_CHANGED','Script differs from reviewed resolution');const result=inlineMappedLocations061(r.scriptSource,{source,line,column,map});
  guard.check();
  if(origin===undefined&&typeof this.watch==='function'&&typeof this.scriptSources==='function'){
   const observed=await this.scriptSources(tabId,{childSession:childSession??null,observationMs:25});
   const candidates=observed.scripts.filter(s=>s.scriptId===scriptId&&s.childSession===(childSession??null));
   if(candidates.length&&candidates.every(s=>s.origin&&s.origin.binding===candidates[0].origin?.binding))
    origin=candidates[0].origin;
  }
  guard.check();
  const after=await this.identity(tabId);if(!same(before,after))throw error('DEBUG_SOURCE_CHANGED','Document changed');guard.check();
  const resolution={kind:'mapped-logpoint-resolution',scriptId,childSession:target.childSession??null,...result,documentKey:scriptDocumentKey(before,childSession)};
  return projectSites(this,tabId,resolution,origin,coordinateSpace);
 },
 async setMappedLogpoint(tabId,{scriptId,childSession,source,line,column,map,origin,coordinateSpace,scriptSha256,mapSha256,documentKey,expression,ttlMs=30000,acknowledgeExpression=false}={}){
  const lease=check(this,tabId);if(acknowledgeExpression!==true)throw error('WARNING_ACK_REQUIRED','Trusted expression runs in page context on each hit; acknowledgeExpression:true required');if(typeof expression!=='string'||!expression||expression.length>2048||!valid(ttlMs,1000,120000)||! /^[a-f0-9]{64}$/.test(scriptSha256??'')||! /^[a-f0-9]{64}$/.test(mapSha256??'')||! /^[a-f0-9]{64}$/.test(documentKey??''))throw Error('Invalid mapped logpoint');
  const guard=originalClaimGuard083(this,tabId);
  const target=scriptTarget(childSession),resolution=await this.resolveMappedLogpoint(tabId,{scriptId,childSession,source,line,column,map,origin,coordinateSpace},scriptSha256);
  guard.check();
  if(resolution.placement!=='origin-bound')throw Object.assign(error('DEBUG_SCRIPT_ORIGIN',resolution.next),{dispatch:'not-attempted',effectUnknown:false});
  if(resolution.scriptSha256!==scriptSha256||resolution.mapSha256!==mapSha256||resolution.documentKey!==documentKey)throw error('DEBUG_SOURCE_CHANGED','Script or document differs from reviewed resolution');const id=randomUUID(),handle={kind:'logpoint-handle',id,tabId,session:this.session,connectionDocument:lease.connectionDocument,documentKey,childSession:target.childSession??null};let r;try{r=await runtime(this,tabId,'log.start',{id,kind:'log',scriptId,...target,sites:resolution.positions.map(({lineNumber,columnNumber})=>({lineNumber,columnNumber})),expression,ttlMs});}catch(e){e.handle=handle;e.effectUnknown=true;throw e;}try{const after=await this.identity(tabId),script=await this.cdp(tabId,'Debugger.getScriptSource',{scriptId},{...target,maxPayloadBytes:64*1024*1024});guard.check();if(scriptDocumentKey(after,childSession)!==documentKey||typeof script.scriptSource!=='string'||createHash('sha256').update(script.scriptSource).digest('hex')!==scriptSha256)throw Error('changed');}catch{const cleanup=await this.closeLogpoint(handle).catch(()=>({state:'cleanup-unknown'}));throw Object.assign(error('DEBUG_SOURCE_CHANGED','Script or document changed after breakpoint placement; cleanup attempted'),{handle,cleanup});}return {kind:'mapped-logpoint',handle,locations:r.locations,requestedLocations:resolution.positions,origin:resolution.origin,coordinateSpace:resolution.coordinateSpace,expiresAt:r.expiresAt,mapSha256:resolution.mapSha256,mapBinding:resolution.mapBinding,warning:'Actual Chrome breakpoint locations may differ; source map and caller-supplied external map do not prove compiler provenance. Save handle for cleanup.'};
 },
 async setLogpoint(tabId,{url,lineNumber,columnNumber=0,expression,ttlMs=30000,acknowledgeExpression=false}={}){
  const lease=check(this,tabId);if(acknowledgeExpression!==true)throw error('WARNING_ACK_REQUIRED','Trusted expression runs in page context on each hit; acknowledgeExpression:true required');if(typeof url!=='string'||!url||url.length>4096||typeof expression!=='string'||!expression||expression.length>2048||!valid(lineNumber,0,10000000)||!valid(columnNumber,0,10000000)||!valid(ttlMs,1000,120000))throw Error('Invalid logpoint');
  const identity=await this.identity(tabId),id=randomUUID(),handle={kind:'logpoint-handle',id,tabId,session:this.session,connectionDocument:lease.connectionDocument,documentKey:fingerprint(identity)};let r;try{r=await runtime(this,tabId,'log.start',{id,kind:'log',url,lineNumber,columnNumber,expression,ttlMs});}catch(e){e.handle=handle;e.effectUnknown=true;throw e;}return {kind:'logpoint',handle,locations:r.locations,expiresAt:r.expiresAt,warning:'Expression can have side effects; bounded values and browser-side timer persist only while the connection page stays alive. Save handle for explicit cleanup.'};
 },
 async readLogpoint(handle,{after=0,limit=100}={}){const h=bound(this,handle,'logpoint-handle');if(!valid(after,0,Number.MAX_SAFE_INTEGER)||!valid(limit,1,200))throw Error('Invalid cursor or limit');const id=await this.identity(h.tabId);
  let childSession=h.childSession;
  if(childSession===undefined&&scriptDocumentKey(id)!==h.documentKey){
   const status=await runtime(this,h.tabId,'start.status',{id:h.id,kind:'log'});
   childSession=status.childSession;
  }
  if(scriptDocumentKey(id,childSession)!==h.documentKey)throw error('DEBUG_SOURCE_CHANGED','Document or child session changed; close this logpoint');const r=await runtime(this,h.tabId,'log.read',{id:h.id,kind:'log',after,limit});if(Object.hasOwn(r,'childSession')&&r.childSession!==(childSession??null))throw error('DEBUG_SOURCE_CHANGED','Logpoint registry session differs');return {kind:'logpoint-read',...r,coverage:'Bounded tagged console events; missing events or remote object retention remain possible.'};},
 async abandonDebugStart(handle,{acknowledgeLoss=false}={}){if(acknowledgeLoss!==true)throw error('WARNING_ACK_REQUIRED','Forgetting unknown ownership requires acknowledgeLoss:true');const h=bound(this,handle,handle?.kind);const kind=h.kind==='logpoint-handle'?'log':h.kind==='cpu-profile-handle'?(h.backend==='tracing'?'trace':h.backend==='profiler'?'profiler':null):null;if(!kind)throw Error('Invalid debug handle');return {kind:'debug-start-abandon',...await runtime(this,h.tabId,'start.abandon',{id:h.id,kind,acknowledgeLoss:true})};},
 async reconcileDebugStart(handle){const h=bound(this,handle,handle?.kind);const kind=h.kind==='logpoint-handle'?'log':h.kind==='cpu-profile-handle'?(h.backend==='tracing'?'trace':h.backend==='profiler'?'profiler':null):null;if(!kind)throw Error('Invalid debug handle');return {kind:'debug-start-reconciliation',...await runtime(this,h.tabId,'start.status',{id:h.id,kind})};},
 async closeLogpoint(handle){const h=bound(this,handle,'logpoint-handle');return {kind:'logpoint-close',...await runtime(this,h.tabId,'log.close',{id:h.id,kind:'log'})};}

};
export {diagnostic as summarizeAuthTrace};
