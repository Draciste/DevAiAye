import {scriptValue} from './script-data.mjs';
export async function debugDevRuntime(req){
 const later=(fn,ms)=>{const timer=setTimeout(fn,ms);timer?.unref?.();return timer;};
 const fail=(code,message)=>{const e=Error(message);e.code=code;throw e;};
 try{
  const self=await chrome.tabs.getCurrent(), contexts=await chrome.runtime.getContexts({contextTypes:['TAB'],documentIds:[req.connectionDocument]});if(!self||!contexts.some(x=>x.tabId===self.id&&x.documentId===req.connectionDocument))fail('DEBUG_CONNECTION_CHANGED','Connection document changed');
  const status=await chrome.runtime.sendMessage({type:'getConnectionStatus'}),connections=(status?.connections||[]).filter(x=>x.connectedTabIds?.includes(self.id));if(connections.length!==1||!connections[0].connectedTabIds.includes(req.tabId)||req.tabId===self.id)fail('DEBUG_TARGET_DENIED','Target not connected');
  let state=globalThis.__devaiayeDebug030;if(!state||state.connectionDocument!==req.connectionDocument)state=globalThis.__devaiayeDebug030={connectionDocument:req.connectionDocument,entries:new Map()};
  const send=(method,params={},childSession)=>chrome.debugger.sendCommand({tabId:req.tabId,...(childSession===undefined?{}:{sessionId:childSession})},method,params);
  const get=()=>{const x=state.entries.get(req.id);if(!x||x.tabId!==req.tabId||x.session!==req.session||x.kind!==req.kind)fail('DEBUG_HANDLE_UNAVAILABLE','Owned capture unavailable');return x;};
  const cleanLog=async x=>{
   if(x.cleanup==='removed')return;
   if(!x.closed){x.closed=true;clearTimeout(x.timer);chrome.debugger.onEvent.removeListener(x.listener);}
   if(x.startState==='pending'){x.cleanup='installation-pending';return;}
   if(x.cleaning)fail('DEBUG_CLEANUP_PENDING','Cleanup in progress; retry later');
   x.cleaning=true;
   try{
    const ids=x.breakpointIds??(x.breakpointId?[x.breakpointId]:[]);let failed=false;
    for(const id of [...ids])try{await send('Debugger.removeBreakpoint',{breakpointId:id},x.childSession);ids.splice(ids.indexOf(id),1);}catch{failed=true;}
    x.breakpointIds=ids;x.cleanup=x.startState==='unknown'?'identifier-unknown':failed?'pending':'removed';
    if(x.cleanup==='removed')later(()=>{if(state.entries.get(x.id)===x)state.entries.delete(x.id);},60000);
   }finally{x.cleaning=false;}
  };
  const closeTraceStream=async x=>{
   if(x.closingStream)fail('TRACE_CLEANUP_PENDING','Stream cleanup in progress');
   x.closingStream=true;
   try{
    await send('IO.close',{handle:x.stream});
    x.stream=null;
    x.cleanup='stream-close-confirmed';
   }catch{
    x.cleanup='stream-close-unknown';
    fail('TRACE_STREAM_CLOSE_UNKNOWN','Stream close failed; ownership retained');
   }finally{x.closingStream=false;}
  };
  if(req.action==='log.start'&&req.childSession!==undefined)
   fail('CDP_SCOPE_UNAVAILABLE','Child debugger ownership cannot be established on this connection.');
  if(req.action==='status'){const items=[...state.entries.values()].filter(x=>x.session===req.session);return {ok:true,result:{profiles:items.filter(x=>x.kind==='trace'||x.kind==='profiler').length,logpoints:items.filter(x=>x.kind==='log'&&!x.closed).length,scope:'This connection and session registry only'}};}
  if(req.action==='start.abandon'){if(req.acknowledgeLoss!==true)fail('WARNING_ACK_REQUIRED','Explicit acknowledgement required');const x=get();if(x.startState!=='unknown')fail('DEBUG_ABANDON_DENIED','Only unknown start records can be forgotten');if(x.listener)chrome.debugger.onEvent.removeListener(x.listener);state.entries.delete(x.id);return {ok:true,result:{state:'forgotten',effectUnknown:true,captureStopped:false,meaning:'Only local ownership evidence was forgotten; no Chrome cleanup command was sent.'}};}
  if(req.action==='start.status'){const x=get();const breakpointCount=x.breakpointIds?.length??(typeof x.breakpointId==='string'?1:0);return {ok:true,result:{state:x.startState??'started',cleanup:x.cleanup??null,breakpointIdKnown:breakpointCount>0,...(x.kind==='trace'&&x.exportStarted?{exportId:x.exportId??x.releasedExportId??null,exportState:x.exported?'released':x.cleanup??'active'}:{}),...(x.kind==='log'?{breakpointCount,childSession:x.childSession??null}:{}),...(x.stopState?{stopState:x.stopState}:{}),meaning:'Registry evidence only; unknown does not establish a Chrome effect or orphan.'}};}
  if(req.action==='trace.start'){
   if([...state.entries.values()].some(x=>x.kind==='trace'&&!x.finished))fail('TRACE_BUSY','This connection already owns a trace');
   if([...state.entries.values()].filter(x=>x.kind==='trace').length>=3)fail('DEBUG_LIMIT','Retained trace limit; reconcile existing traces');
   const x={id:req.id,kind:'trace',tabId:req.tabId,session:req.session,finished:false,startState:'pending',expiresAt:Date.now()+req.ttlMs};state.entries.set(x.id,x);
   x.listener=(src,method,p)=>{if(src.tabId!==x.tabId||src.sessionId||method!=='Tracing.tracingComplete')return;x.stream=p?.stream||null;x.finished=true;x.dataLossOccurred=p?.dataLossOccurred===true;chrome.debugger.onEvent.removeListener(x.listener);x.resolve?.();};chrome.debugger.onEvent.addListener(x.listener);
   try{await send('Tracing.start',{categories:'disabled-by-default-v8.cpu_profiler,disabled-by-default-v8.cpu_profiler.hires',transferMode:'ReturnAsStream',streamFormat:'json'});}catch(e){x.startState='unknown';fail('TRACE_START_UNKNOWN','Tracing.start result unknown; retain handle and reconcile, do not retry');}x.startState='started';
   x.timer=later(async()=>{if(x.finished||x.ending)return;x.ending=true;try{await chrome.debugger.sendCommand({tabId:x.tabId},'Tracing.end');}catch{x.endError=true;}},req.ttlMs);
   x.disposeTimer=later(async()=>{
    x.retentionElapsed=true;
    if(!x.finished){x.cleanup='capture-state-unknown';return;}
    if(x.exportId||x.closingStream)return;
    if(x.stream)try{await closeTraceStream(x);}catch{return;}
    chrome.debugger.onEvent.removeListener(x.listener);
    state.entries.delete(x.id);
   },req.ttlMs+120000);
   return {ok:true,result:{expiresAt:x.expiresAt}};
  }
  if(req.action==='trace.abandon'){const x=get();if(req.acknowledgeAbandon!==true)fail('WARNING_ACK_REQUIRED','Explicit acknowledgement required');if(x.exportId&&!x.retentionElapsed)fail('TRACE_EXPORT_ACTIVE','An export owns the stream; reconcile it before abandoning');if(x.stream)await closeTraceStream(x);clearTimeout(x.timer);clearTimeout(x.disposeTimer);chrome.debugger.onEvent.removeListener(x.listener);state.entries.delete(x.id);return {ok:true,result:{state:'forgotten',captureStopped:false,meaning:'Local ownership record removed; browser trace may still be running. No Tracing.end sent.'}};}
  if(req.action==='trace.stop'){
   const x=get();if(x.startState!=='started')fail('TRACE_START_UNKNOWN','Cannot safely stop an unconfirmed start; retain or explicitly abandon ownership record');clearTimeout(x.timer);if(!x.finished&&!x.ending){x.ending=true;try{await send('Tracing.end');}catch{x.endError=true;}}
   if(!x.finished&&!x.endError)await Promise.race([new Promise(resolve=>{x.resolve=resolve;}),new Promise(resolve=>later(resolve,10000))]);
   if(!x.finished||!x.stream&&!x.exported)fail('TRACE_COMPLETION_UNKNOWN','Trace completion or stream unavailable; do not blindly retry Tracing.end');
   return {ok:true,result:{state:x.exported?'export-released':'stopped',dataLossOccurred:x.dataLossOccurred}};
  }
  if(req.action==='trace.begin-export'){
   const x=get();
   if(!x.finished||!x.stream||x.exportStarted||x.closingStream||x.retentionElapsed)fail('TRACE_EXPORT_UNAVAILABLE','Capture stream is missing, expired or already assigned to an export');
   x.exportId=req.exportId;
   x.exportStarted=true;
   return {ok:true,result:{stream:x.stream,dataLossOccurred:x.dataLossOccurred}};
  }
  if(req.action==='trace.finish-export'){
   const x=get();
   if(x.exported&&x.releasedExportId===req.exportId)return {ok:true,result:{state:'released'}};
   if(x.exportId!==req.exportId||!x.stream)fail('TRACE_EXPORT_UNAVAILABLE','Exact active export required');
   await closeTraceStream(x);
   x.exportId=null;
   x.exported=true;
   x.releasedExportId=req.exportId;
   if(x.retentionElapsed)later(()=>{if(state.entries.get(x.id)===x)state.entries.delete(x.id);},60000);
   return {ok:true,result:{state:'released'}};
  }
  if(req.action==='profiler.start'){
   if([...state.entries.values()].some(x=>x.kind==='profiler'&&!x.finished))fail('PROFILE_BUSY','This connection already owns a profile');
   if([...state.entries.values()].filter(x=>x.kind==='profiler').length>=3)fail('DEBUG_LIMIT','Retained profile limit; allow current retained results to expire');
   const x={id:req.id,kind:'profiler',tabId:req.tabId,session:req.session,finished:false,startState:'pending',expiresAt:Date.now()+req.ttlMs};state.entries.set(x.id,x);
   try{await send('Profiler.enable');await send('Profiler.start');}catch{x.startState='unknown';fail('PROFILER_UNAVAILABLE','Profiler start result unknown; retain handle and reconcile, do not retry');}x.startState='started';
   const end=async()=>{
    if(x.stopState)return;
    x.stopState='pending';
    let response;
    try{response=await send('Profiler.stop');}catch{x.stopState='unknown';return;}
    x.stopState='acknowledged';
    x.finished=true;
    try{
     const data=JSON.stringify(response?.profile);
     if(typeof data==='string'&&data.length<=16000000)x.profile=response.profile;
    }catch{}
   };
   x.end=end;
   x.timer=later(()=>void end(),req.ttlMs);
   x.disposeTimer=later(()=>{if(x.finished)state.entries.delete(x.id);},req.ttlMs+120000);
   return {ok:true,result:{expiresAt:x.expiresAt}};
  }
  if(req.action==='profiler.stop'){
   const x=get();if(x.startState!=='started')fail('PROFILER_START_UNKNOWN','Cannot safely stop an unconfirmed start; ownership retained');
   clearTimeout(x.timer);
   if(!x.stopState)await x.end();
   if(x.stopState==='pending')fail('PROFILE_STOP_PENDING','Profile stop in progress; retry read only');
   if(x.stopState==='unknown')fail('PROFILE_STOP_UNKNOWN','Profile stop effect is unknown; ownership retained and stop will not be replayed');
   if(!x.profile)fail('PROFILE_RESULT_UNAVAILABLE','Profile stopped; result missing or exceeds retention limit');
   return {ok:true,result:{profile:x.profile}};
  }
  if(req.action==='log.start'){
   if([...state.entries.values()].filter(x=>x.kind==='log'&&x.cleanup!=='removed').length>=4)fail('DEBUG_LIMIT','Logpoint limit');
   const x={id:req.id,kind:'log',tabId:req.tabId,session:req.session,childSession:req.childSession,entries:[],seq:0,dropped:0,closed:false,startState:'pending',expiresAt:Date.now()+req.ttlMs};state.entries.set(x.id,x);
   x.listener=(src,method,p)=>{if(src.tabId!==x.tabId||src.sessionId!==x.childSession)return;if(method==='Debugger.globalObjectCleared'){void cleanLog(x).catch(()=>{});return;}if(method!=='Runtime.consoleAPICalled'||p?.args?.[0]?.value!=='devaiaye:'+x.id)return;const args=(p.args||[]).slice(1,9).map(a=>({type:a.type,subtype:a.subtype,description:typeof a.description==='string'?a.description.slice(0,512):undefined,value:['string','number','boolean'].includes(typeof a.value)?(typeof a.value==='string'?a.value.slice(0,512):a.value):undefined}));const item={seq:++x.seq,at:Date.now(),args};if(x.entries.length>=200){x.entries.shift();x.dropped++;}x.entries.push(item);};
   x.breakpointIds=[];x.locations=[];chrome.debugger.onEvent.addListener(x.listener);
   let sitePending=false;
   try{
    await send('Runtime.enable',{},x.childSession);if(x.closed)throw Error('Document changed');
    await send('Debugger.enable',{maxScriptsCacheSize:2097152},x.childSession);if(x.closed)throw Error('Document changed');
    const condition=`(console.debug(${scriptValue('devaiaye:'+x.id)}, (${req.expression})), false)`;
    const install=async(method,params)=>{
     sitePending=true;const r=await send(method,params,x.childSession);
     if(typeof r?.breakpointId!=='string'||!r.breakpointId)throw Error('Missing breakpoint ID');
     x.breakpointIds.push(r.breakpointId);sitePending=false;
     if(x.closed)throw Error('Document changed during placement');
     return r;
    };
    if(req.sites){for(const site of req.sites){const r=await install('Debugger.setBreakpoint',{location:{scriptId:req.scriptId,...site},condition});x.locations.push(r.actualLocation);}}
    else{const r=await install('Debugger.setBreakpointByUrl',{url:req.url,lineNumber:req.lineNumber,columnNumber:req.columnNumber,condition});x.locations=r.locations;}
   }catch{
    x.startState=sitePending?'unknown':'aborted';
    await cleanLog(x);
    fail('LOG_START_UNKNOWN','Logpoint start failed; known sites cleanup attempted. Reconcile the retained handle before retrying');
   }
   x.startState='started';
   x.timer=later(()=>void cleanLog(x).catch(()=>{}),req.ttlMs);return {ok:true,result:{expiresAt:x.expiresAt,locations:x.locations}};
  }
  if(req.action==='log.read'){const x=get();const available=x.entries.filter(e=>e.seq>req.after),entries=available.slice(0,req.limit);return {ok:true,result:{entries,childSession:x.childSession??null,cursor:entries.at(-1)?.seq??req.after,next:available.length>entries.length,dropped:x.dropped,closed:x.closed,cleanup:x.cleanup??null}};}
  if(req.action==='log.close'){const x=get();await cleanLog(x);return {ok:true,result:{state:x.cleanup==='removed'?'closed':'cleanup-unknown'}};}
  fail('DEBUG_INVALID','Unknown operation');
 }catch(e){return {ok:false,error:{code:e.code||'DEBUG_CHROME_ERROR',message:e.code?e.message:'Chrome operation failed; effect may be unknown'}};}
}
