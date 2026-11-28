export async function peerDebugRuntime074(req){
 const prefix=(s,n)=>{let end=Math.min(s.length,n);if(end>0&&end<s.length&&s.charCodeAt(end-1)>=0xd800&&s.charCodeAt(end-1)<=0xdbff&&s.charCodeAt(end)>=0xdc00&&s.charCodeAt(end)<=0xdfff)end--;return s.slice(0,end);};
 const fail=(code,message)=>{throw Object.assign(Error(message),{code});};
 try{
  const self=await chrome.tabs.getCurrent(),contexts=await chrome.runtime.getContexts({contextTypes:['TAB'],documentIds:[req.connectionDocument]});if(!self||!contexts.some(x=>x.tabId===self.id&&x.documentId===req.connectionDocument))fail('DEBUG_CONNECTION_CHANGED','Connection document changed');
  const status=await chrome.runtime.sendMessage({type:'getConnectionStatus'}),connections=(status?.connections||[]).filter(x=>x.connectedTabIds?.includes(self.id));if(connections.length!==1||!connections[0].connectedTabIds.includes(req.tabId)||req.tabId===self.id)fail('DEBUG_TARGET_DENIED','Target not connected');
  let s=globalThis.__peerDebug074;if(!s||s.connectionDocument!==req.connectionDocument)s=globalThis.__peerDebug074={connectionDocument:req.connectionDocument,entries:new Map()};
  const send=(m,p={})=>chrome.debugger.sendCommand({tabId:req.tabId},m,p),get=()=>{const x=s.entries.get(req.id);if(!x||x.tabId!==req.tabId||x.session!==req.session)fail('DEBUG_HANDLE_UNAVAILABLE','Owned record unavailable');return x;};
  const blocksClose=x=>['owned-paused','resume-pending','resume-unknown','detach-cleanup-unknown'].includes(x.state);
  const removeBreakpoint=async x=>{
   if(x.breakpointRemoved)return;
   await send('Debugger.removeBreakpoint',{breakpointId:x.breakpointId});
   x.breakpointRemoved=true;
  };
  const finishClose=x=>{
   x.closed=true;
   clearTimeout(x.timer);
   chrome.debugger.onEvent.removeListener(x.listener);
   chrome.debugger.onDetach.removeListener(x.detachListener);
  };
  const retainedPause=x=>({state:'pause-or-resume-unknown',pauseState:x.state,breakpointRemoved:x.breakpointRemoved===true,meaning:'Retain the handle to reconcile current pause state. Only exclusively owned pauses can be resumed.'});
  async function gather(x,maxFrames,maxProperties,includeGlobals){
   if(x.state!=='owned-paused'||!x.pause)fail('DEBUG_PAUSE_CHANGED','Owned pause unavailable');
   const seq=x.seq,frames=[];let remaining=maxProperties;for(const [frameIndex,f] of (x.pause.callFrames||[]).slice(0,maxFrames).entries()){
    const scopes=[];for(const [scopeIndex,scope] of (f.scopeChain||[]).slice(0,30).entries()){
     let properties=[],state=scope.type==='global'&&!includeGlobals?'omitted-global':'unavailable',truncated=false;try{if(!(scope.type==='global'&&!includeGlobals)&&scope.object?.objectId&&remaining>0){const p=await send('Runtime.getProperties',{objectId:scope.object.objectId,ownProperties:true,generatePreview:false});const all=Array.isArray(p.result)?p.result:[];properties=all.slice(0,remaining).map(d=>({name:typeof d.name==='string'?prefix(d.name,512):null,value:d.value?{type:typeof d.value.type==='string'?prefix(d.value.type,64):null,subtype:typeof d.value.subtype==='string'?prefix(d.value.subtype,64):null,description:typeof d.value.description==='string'?prefix(d.value.description,512):undefined,value:['string','number','boolean'].includes(typeof d.value.value)?(typeof d.value.value==='string'?prefix(d.value.value,1024):d.value.value):undefined,unserializableValue:typeof d.value.unserializableValue==='string'?prefix(d.value.unserializableValue,512):undefined}:undefined,hasGetter:!!d.get,hasSetter:!!d.set,wasThrown:d.wasThrown===true,fieldTruncation:{name:typeof d.name==='string'&&d.name.length>512,description:typeof d.value?.description==='string'&&d.value.description.length>512,value:typeof d.value?.value==='string'&&d.value.value.length>1024,unserializableValue:typeof d.value?.unserializableValue==='string'&&d.value.unserializableValue.length>512}}));truncated=all.length>remaining;remaining-=properties.length;state='observed';}}catch{}scopes.push({scopeIndex,type:typeof scope.type==='string'?prefix(scope.type,64):null,name:typeof scope.name==='string'?prefix(scope.name,512):null,state,properties,truncated});if(x.seq!==seq||x.state!=='owned-paused')fail('DEBUG_PAUSE_CHANGED','Pause changed during inspection');
    }frames.push({frameIndex,functionName:typeof f.functionName==='string'?prefix(f.functionName,512):null,location:f.location?{scriptId:typeof f.location.scriptId==='string'?prefix(f.location.scriptId,256):null,lineNumber:Number.isSafeInteger(f.location.lineNumber)?f.location.lineNumber:null,columnNumber:Number.isSafeInteger(f.location.columnNumber)?f.location.columnNumber:null}:null,url:typeof f.url==='string'?prefix(f.url,2048):null,scopes,scopesTruncated:(f.scopeCount??(f.scopeChain||[]).length)>30,scopeCount:f.scopeCount??(f.scopeChain||[]).length});
   }return {frames,framesTruncated:(x.pause.frameCount??(x.pause.callFrames||[]).length)>maxFrames,frameCount:x.pause.frameCount??(x.pause.callFrames||[]).length};
  }
  if(req.action==='start'){
   if(s.entries.size>=32)fail('DEBUG_LIMIT','Pause record limit reached; reconcile existing handles');if([...s.entries.values()].some(x=>x.tabId===req.tabId&&!x.closed))fail('DEBUG_BUSY','This connection already owns a pause probe for this tab');
   const x={id:req.id,tabId:req.tabId,session:req.session,state:'starting',seq:0,breakpointId:null,mode:req.mode??'manual',maxFrames:req.captureMaxFrames??5,maxProperties:req.captureMaxProperties??50,includeGlobals:req.includeGlobals===true,expiresAt:Date.now()+req.ttlMs};s.entries.set(x.id,x);
   const projectPause=p=>{
    const frames=Array.isArray(p?.callFrames)?p.callFrames:[];
    const cap=x.mode==='capture'?x.maxFrames:100,bounded=(value,length)=>typeof value==='string'?prefix(value,length):null;
    return {frameCount:frames.length,callFrames:frames.slice(0,cap).map(frame=>{
     const scopes=Array.isArray(frame?.scopeChain)?frame.scopeChain:[];
     return {functionName:bounded(frame?.functionName,512),url:bounded(frame?.url,2048),
      location:frame?.location?{scriptId:bounded(frame.location.scriptId,256),lineNumber:Number.isSafeInteger(frame.location.lineNumber)?frame.location.lineNumber:null,columnNumber:Number.isSafeInteger(frame.location.columnNumber)?frame.location.columnNumber:null}:null,
      scopeCount:scopes.length,scopeChain:scopes.slice(0,30).map(scope=>({type:bounded(scope?.type,64),name:bounded(scope?.name,512),object:{objectId:typeof scope?.object?.objectId==='string'&&scope.object.objectId.length<=2048?scope.object.objectId:null}}))};
    })};
   };
   const ownPause=pause=>{
    x.state='owned-paused';
    x.pause=pause;
    if(x.mode==='capture')void x.capture();
   };
   x.listener=(src,method,params)=>{
    if(src.tabId!==x.tabId||src.sessionId||!['Debugger.paused','Debugger.resumed','Debugger.globalObjectCleared'].includes(method))return;
    if(['document-changed','detach-cleanup-unknown'].includes(x.state))return;
    x.seq++;
    x.pause=null;
    x.earlyPause=null;
    if(method==='Debugger.globalObjectCleared'){x.state='document-changed';return;}
    if(method==='Debugger.resumed'){
     if(!x.closed)x.state=x.breakpointRemoved?'breakpoint-removed':x.breakpointId?(x.expired?'resumed':'armed'):'starting';
     return;
    }
    const hits=params?.hitBreakpoints;
    const hit=Array.isArray(hits)&&hits.length===1&&typeof hits[0]==='string'&&hits[0].length<=512?hits[0]:null;
    if(hit&&hit===x.breakpointId){ownPause(projectPause(params));return;}
    if(hit&&x.installing){
     x.earlyPause={hit,pause:projectPause(params)};
     x.state='pause-awaiting-breakpoint-id';
     return;
    }
    x.state='foreign-or-ambiguous-pause';
   };
   chrome.debugger.onEvent.addListener(x.listener);
   x.detachListener=(src)=>{if(src.tabId!==x.tabId||src.sessionId)return;x.seq++;x.pause=null;x.earlyPause=null;x.state='detach-cleanup-unknown';clearTimeout(x.timer);chrome.debugger.onEvent.removeListener(x.listener);chrome.debugger.onDetach.removeListener(x.detachListener);};chrome.debugger.onDetach.addListener(x.detachListener);
   x.expire=async()=>{
    x.expired=true;
    if(!x.breakpointId||x.cleaning||x.removing||x.closed)return;
    x.cleaning=true;
    try{
     if(x.state==='owned-paused'){
      const seq=x.seq;
      x.state='resume-pending';
      try{await send('Debugger.resume');}
      catch{if(x.seq===seq&&x.state==='resume-pending')x.state='resume-unknown';return;}
      if(x.seq===seq&&x.state==='resume-pending'){x.pause=null;x.state='resume-acknowledged';}
     }
     if(blocksClose(x))return;
     await removeBreakpoint(x);
     if(blocksClose(x))return;
     x.state='expired-cleaned';
     finishClose(x);
     x.retainedUntil=Date.now()+60000;
     const retention=setTimeout(()=>{if(s.entries.get(x.id)===x)s.entries.delete(x.id);},60000);
     retention?.unref?.();
    }catch{if(!blocksClose(x))x.state='cleanup-unknown';}finally{x.cleaning=false;}
   };
   x.capture=async()=>{
    const generation=x.seq;let timeout,snapshot;
    try{
     const capture=await Promise.race([gather(x,x.maxFrames,x.maxProperties,x.includeGlobals),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('capture timeout')),1500);})]);
     snapshot={state:'observed',generation,...capture};
    }catch{snapshot={state:'incomplete',generation,frames:[],reason:'inspection-failed-or-timed-out'};}
    finally{clearTimeout(timeout);}
    if(x.seq!==generation||x.closed||x.state!=='owned-paused'){
     if(!x.supersededCapture||x.supersededCapture.generation<generation)x.supersededCapture={state:'incomplete',generation,frames:[],reason:'pause-generation-changed'};
     return;
    }
    x.snapshot=snapshot;
    await x.expire();
   };
   x.timer=setTimeout(()=>void x.expire(),req.ttlMs);x.timer?.unref?.();
   try{
    await send('Debugger.enable',{maxScriptsCacheSize:2097152});
    if(x.expired||Date.now()>=x.expiresAt||['document-changed','detach-cleanup-unknown'].includes(x.state)){
     finishClose(x);
     s.entries.delete(x.id);
     return {ok:false,error:{code:'DEBUG_START_INACTIVE',message:'Pause probe expired or lost its source before breakpoint placement'}};
    }
    x.installing=true;
    const r=await send('Debugger.setBreakpoint',{location:{scriptId:req.scriptId,lineNumber:req.lineNumber,columnNumber:req.columnNumber}});
    if(typeof r?.breakpointId!=='string')throw Error();
    x.breakpointId=r.breakpointId;
    x.installing=false;
    const early=x.earlyPause;
    x.earlyPause=null;
    if(x.state==='pause-awaiting-breakpoint-id'){
     if(early?.hit===x.breakpointId)ownPause(early.pause);
     else x.state='foreign-or-ambiguous-pause';
    }else if(x.state==='starting')x.state='armed';
    if(x.expired)await x.expire();
    return {ok:true,result:{state:x.state,expiresAt:x.expiresAt,actualLocation:r.actualLocation??null}};
   }catch{
    x.installing=false;
    x.earlyPause=null;
    x.state='start-unknown';
    fail('DEBUG_START_UNKNOWN','Breakpoint installation outcome unknown; retain handle, do not replay');
   }
  }
  const x=get();
  if(req.action==='read'){
   if(x.snapshot)return {ok:true,result:{state:'captured',capture:x.snapshot,cleanup:x.state,armingExpiresAt:x.expiresAt,retainedUntil:x.retainedUntil??null,meaning:'Retained one-shot paused-frame snapshot; pause has been resumed or cleanup is explicitly unknown.'}};
   if(x.state!=='owned-paused'||!x.pause)return {ok:true,result:{state:x.state,...(x.supersededCapture?{capture:x.supersededCapture}:{}),armingExpiresAt:x.expiresAt,retainedUntil:x.retainedUntil??null,frames:[]}};
   return {ok:true,result:{state:x.state,armingExpiresAt:x.expiresAt,retainedUntil:x.retainedUntil??null,...await gather(x,req.maxFrames,req.maxProperties,req.includeGlobals===true)}};
  }
  if(req.action==='resume'){
   if(x.state!=='owned-paused')fail('DEBUG_RESUME_DENIED','Pause is not exclusively attributable to owned breakpoint');
   const seq=x.seq;
   x.state='resume-pending';
   try{
    await send('Debugger.resume');
    if(x.seq===seq&&x.state==='resume-pending'){x.pause=null;x.state='resume-acknowledged';}
    return {ok:true,result:{state:x.state,meaning:'Resume command acknowledged; event delivery may lag.'}};
   }catch{
    if(x.seq===seq&&x.state==='resume-pending')x.state='resume-unknown';
    fail('DEBUG_RESUME_UNKNOWN','Resume outcome unknown; no retry performed');
   }
  }
  if(req.action==='close'){
   if(x.closed){s.entries.delete(x.id);return {ok:true,result:{state:'closed',meaning:'Owned breakpoint already removed by automatic cleanup.'}};}
   if(blocksClose(x))return {ok:true,result:retainedPause(x)};
   if(!x.breakpointId)return {ok:true,result:{state:'cleanup-unknown',meaning:'Breakpoint identifier unknown; no removal attempted.'}};
   if(x.cleaning||x.removing)return {ok:true,result:{state:'cleanup-pending'}};
   x.removing=true;
   try{
    await removeBreakpoint(x);
    if(blocksClose(x))return {ok:true,result:retainedPause(x)};
    finishClose(x);
    s.entries.delete(x.id);
    return {ok:true,result:{state:'closed',meaning:'Owned breakpoint removal acknowledged; foreign pauses are never resumed.'}};
   }catch{
    if(blocksClose(x))return {ok:true,result:retainedPause(x)};
    x.state='cleanup-unknown';
    return {ok:true,result:{state:'cleanup-unknown'}};
   }finally{x.removing=false;}
  }
  fail('DEBUG_INVALID','Unknown operation');
 }catch(e){return {ok:false,error:{code:e.code||'DEBUG_CHROME_ERROR',message:e.code?e.message:'Chrome operation failed; effect may be unknown'}};}
}

