// Serialized into the existing extension connection. No new transport/provider.
export async function peerWebMCPRuntime074(q){
 const localErrors=new WeakSet();
 const fail=(code,message)=>{const error=Object.assign(Error(message),{code});localErrors.add(error);throw error;};
 const field=(v,key)=>{try{for(let i=0;v&&i<8;i++,v=Object.getPrototypeOf(v)){const d=Object.getOwnPropertyDescriptor(v,key);if(d)return Object.hasOwn(d,'value')?d.value:undefined;}}catch{}return undefined;};
 const later=(fn,ms)=>{const t=setTimeout(fn,ms);t?.unref?.();return t;};
 let phase='webmcp-connection',pendingOriginal=false,dispatchAttempted=false,cancelTarget,priorCancellation;
 try{
  const self=await chrome.tabs.getCurrent(),contexts=await chrome.runtime.getContexts({contextTypes:['TAB'],documentIds:[q.connectionDocument]});
  const status=await chrome.runtime.sendMessage({type:'getConnectionStatus'}),connections=(status?.connections??[]).filter(c=>c.connectedTabIds?.includes(self?.id));
  if(!self||!contexts.some(c=>c.tabId===self.id&&c.documentId===q.connectionDocument)||connections.length!==1||!connections[0].connectedTabIds.includes(q.tabId)||q.tabId===self.id)fail('WEBMCP074_CONNECTION','Connection or claimed target unavailable');
  const send=(method,params={})=>chrome.debugger.sendCommand({tabId:q.tabId},method,params);
  let registry=globalThis.__devaiayeWebMCP074;
  if(!registry||registry.connection!==q.connectionDocument)registry=globalThis.__devaiayeWebMCP074={connection:q.connectionDocument,entries:new Map()};
  const identity=async()=>{const r=await send('Runtime.evaluate',{expression:'({url:location.href,document:String(performance.timeOrigin)})',returnByValue:true});if(r.exceptionDetails||typeof r.result?.value?.document!=='string')fail('WEBMCP074_IDENTITY','Current document unavailable');return r.result.value;};
  const same=(a,b)=>a?.document===b?.document&&a?.url===b?.url;
  const copy=(v,maxBytes)=>{
   let nodes=0,chars=0;const seen=new WeakSet();
   const visit=(x,d)=>{if(++nodes>20000||d>32)throw Error('event-structure-limit');if(x===null||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return x;if(typeof x==='string'){chars+=x.length;if(chars>maxBytes)throw Error('event-size-limit');return x;}if(typeof x!=='object'||seen.has(x))throw Error('event-not-inert');const a=Array.isArray(x),p=Object.getPrototypeOf(x);if(!a&&p!==Object.prototype&&p!==null)throw Error('event-prototype');if(a&&x.length>20000)throw Error('event-array-limit');seen.add(x);const out=a?[]:Object.create(null);for(const k of Object.keys(x)){if((chars+=k.length)>maxBytes)throw Error('event-key-limit');const dsc=Object.getOwnPropertyDescriptor(x,k);if(!dsc||!('value'in dsc))throw Error('event-accessor');if(dsc.value===undefined)continue;Object.defineProperty(out,k,{enumerable:true,configurable:true,writable:true,value:visit(dsc.value,d+1)});}seen.delete(x);return out;};
   const value=visit(v,0),bytes=new TextEncoder().encode(JSON.stringify(value)).length;if(bytes>maxBytes)throw Error('event-size-limit');return {value,bytes};
  };
  const close=x=>{if(x.closed)return;x.closed=true;clearTimeout(x.timer);chrome.debugger.onEvent.removeListener(x.listener);chrome.debugger.onDetach.removeListener(x.detach);x.closedAt=Date.now();later(()=>registry.entries.delete(x.id),60000);};
  let x=registry.entries.get(q.id);
  phase='webmcp-watch-admission';
  if(q.action==='open'){
   if(!same(await identity(),q.source))fail('WEBMCP074_SOURCE_CHANGED','Document changed; no watch opened');
   for(const [id,e]of registry.entries)if(e.closed&&Date.now()-e.closedAt>60000)registry.entries.delete(id);
   if(registry.entries.size>=8)fail('WEBMCP074_LIMIT','At most eight retained WebMCP watches per connection');
   if(x)fail('WEBMCP074_DUPLICATE','Watch identity already exists');
   x={id:q.id,tabId:q.tabId,session:q.session,claimGeneration:q.claimGeneration,source:q.source,tools:new Map(),nextToolRevision:0,nameOnlyCount:0,nameOnlyExamples:[],invocations:new Map(),early:new Map(),bytes:0,resultBytes:0,earlyBytes:0,dropped:0,toolLoss:0,epoch:0,pending:0,closed:false,stale:false,expiresAt:Date.now()+q.ttlMs,maxBytes:q.maxBytes,maxEventBytes:q.maxEventBytes};registry.entries.set(x.id,x);
   x.listener=(from,method,raw)=>{
    if(from.tabId!==x.tabId||from.sessionId||x.closed)return;
    if(method==='Page.frameNavigated'||method==='Page.frameDetached'){x.epoch++;try{const p=copy(raw,x.maxEventBytes).value;if(method==='Page.frameNavigated'&&!p?.frame?.parentId){x.stale=true;close(x);}}catch{x.stale=true;close(x);}return;}
    if(!method.startsWith('WebMCP.'))return;
    let p,eventBytes,outputOmitted=false;
    try{const copied=copy(raw,x.maxEventBytes);p=copied.value;eventBytes=copied.bytes;}
    catch{
     x.dropped++;
     if(method!=='WebMCP.toolResponded'){x.toolLoss++;return;}
     // Retain only inert, own protocol fields. The payload can exceed the event budget.
     const own=(k)=>Object.getOwnPropertyDescriptor(raw??{},k)?.value;
     const id=own('invocationId'),status=own('status');
     if(typeof id!=='string'||!id||id.length>2048||!['Completed','Canceled','Error'].includes(status))return;
     p={invocationId:id,status};eventBytes=new TextEncoder().encode(JSON.stringify(p)).length;outputOmitted=true;
    }
    if(method==='WebMCP.toolsAdded'){
     if(!Array.isArray(p.tools)){x.dropped++;x.toolLoss++;return;}
     for(const t of p.tools){
      if(typeof t?.toolId!=='string'||!t.toolId||t.toolId.length>2048||typeof t.frameId!=='string'||typeof t.name!=='string'){
       if(t&&t.toolId===undefined&&typeof t.frameId==='string'&&typeof t.name==='string'){
        x.nameOnly=true;x.nameOnlyCount++;
        if(x.nameOnlyExamples.length<8&&t.frameId.length<=128&&t.name.length<=128)
         x.nameOnlyExamples.push({frameId:t.frameId,name:t.name});
       }
       x.dropped++;x.toolLoss++;continue;
      }
      const bytes=new TextEncoder().encode(JSON.stringify(t)).length,old=x.tools.get(t.toolId);if((!old&&x.tools.size>=512)||x.bytes+x.resultBytes+x.earlyBytes-(old?.bytes??0)+bytes>x.maxBytes){x.dropped++;x.toolLoss++;continue;}
      x.bytes=x.bytes-(old?.bytes??0)+bytes;
      x.tools.set(t.toolId,{tool:t,bytes,revision:++x.nextToolRevision});
     }
    }else if(method==='WebMCP.toolsRemoved'){
     if(!Array.isArray(p.tools)){x.dropped++;x.toolLoss++;return;}for(const t of p.tools){if(typeof t?.toolId!=='string'||!t.toolId){if(t&&typeof t.frameId==='string'&&typeof t.name==='string')x.nameOnly=true;x.dropped++;x.toolLoss++;continue;}const old=x.tools.get(t.toolId);if(old){x.bytes-=old.bytes;x.tools.delete(t.toolId);}}
    }else if(method==='WebMCP.toolResponded'){
     if(typeof p.invocationId!=='string'||!p.invocationId||p.invocationId.length>2048||!['Completed','Canceled','Error'].includes(p.status)){x.dropped++;return;}
     const record=[...x.invocations.values()].find(v=>v.invocationId===p.invocationId);
     if(record){if(record.state==='pending'){record.state=p.status==='Completed'?'completed':p.status==='Canceled'?'canceled':'failed';if(outputOmitted){record.outputOmitted=true;}else if(x.bytes+x.resultBytes+x.earlyBytes+eventBytes<=x.maxBytes){record.raw=p;record.bytes=eventBytes;x.resultBytes+=eventBytes;}else{record.outputOmitted=true;record.originalEventBytes=eventBytes;x.dropped++;}record.finishedAt=Date.now();}}
     else if(x.pending&&!x.early.has(p.invocationId)){
      if(x.early.size>=32){x.dropped++;return;}
      if(x.bytes+x.resultBytes+x.earlyBytes+eventBytes>x.maxBytes&&!outputOmitted){outputOmitted=true;x.dropped++;}
      // At most 32 bounded identity/status projections may await the dispatch reply.
      const bytes=outputOmitted?0:eventBytes;
      x.early.set(p.invocationId,{raw:outputOmitted?null:p,status:p.status,bytes,outputOmitted,finishedAt:Date.now()});
      x.earlyBytes+=bytes;
     }
    }
   };
   x.detach=from=>{if(from.tabId===x.tabId){x.stale=true;close(x);}};
   chrome.debugger.onEvent.addListener(x.listener);chrome.debugger.onDetach.addListener(x.detach);x.timer=later(()=>close(x),q.ttlMs);
   try{await send('WebMCP.enable');}catch(e){close(x);const m=field(e,'message'),code=field(e,'code'),message=typeof m==='string'?m.slice(0,4096):'';const unsupported=code===-32601||/(?:wasn['’]t found|method not found|unknown method)/i.test(message);return {ok:true,result:{state:unsupported?'unsupported':'unavailable',available:false,classification:unsupported?'explicit-method-not-found':'cause-unknown',cleanup:'own-listeners-removed',browserFlagsChanged:false}};}
   if(q.discoveryMs)await new Promise(r=>later(r,q.discoveryMs));
  }else if(!x||x.tabId!==q.tabId||x.session!==q.session||x.claimGeneration!==q.claimGeneration||!same(x.source,q.source))fail('WEBMCP074_HANDLE','Same-session retained watch, claim generation and original source required');
  if(q.action==='close'){close(x);return {ok:true,result:{state:'closed',pendingInvocations:[...x.invocations.values()].filter(v=>v.state==='pending').length,invocationsCanceled:false,domainDisabled:false,meaning:'Only owned listeners closed; no shared domain disable or rollback.'}};}
  const operation=()=>{
   const record=x.invocations.get(q.operationId);
   if(!record)fail('WEBMCP074_INVOCATION','Retained local operation unavailable; absence is not evidence of nonexecution');
   return record;
  };
  const operationResult=(record,retained=false)=>({ok:true,result:{
   ...record,effectUnknown:record.state==='pending'||record.state==='outcome-unknown',cancelIsRollback:false,dropped:x.dropped,
   evidence:retained?'retained-terminal-response':'watch-observation',clock:'Host browser Date.now milliseconds UTC epoch',
   ...(retained?{sourceState:'historical-document'}:{}),
   trust:'Untrusted tool result; terminal response is not server/business truth'
  }});
  const applyEarlyResponse=record=>{
   const early=record.invocationId&&x.early.get(record.invocationId);
   if(!early||record.state!=='pending')return;
   record.state=early.status==='Completed'?'completed':early.status==='Canceled'?'canceled':'failed';
   record.raw=early.raw;record.outputOmitted=early.outputOmitted;record.finishedAt=early.finishedAt;record.bytes=early.bytes;
   x.earlyBytes-=early.bytes;x.resultBytes+=early.bytes;x.early.delete(record.invocationId);
  };
  const isTerminal=record=>['completed','canceled','failed'].includes(record.state);
  if(Date.now()>=x.expiresAt&&!x.closed)close(x);
  const requireActive=()=>{
   if(Date.now()>=x.expiresAt&&!x.closed)close(x);
   if(x.closed||x.stale||!same(x.source,q.source))fail('WEBMCP074_STALE','Watch expired, detached or document changed; effects may continue');
  };
  if(q.action==='invocation'){
   const record=operation();
   pendingOriginal=!isTerminal(record);
   if(!x.closed){
    // A missed navigation event can leave the watch open. Preserve only terminal
    // responses already recorded before the source check observed that gap.
    const terminalBeforeCheck=new Set([...x.invocations.values()].filter(isTerminal).map(v=>v.operationId));
    if(!same(await identity(),x.source)){
     x.terminalBeforeSourceChange??=terminalBeforeCheck;
     x.stale=true;close(x);
     if(!x.terminalBeforeSourceChange.has(record.operationId))fail('WEBMCP074_SOURCE_CHANGED','Document changed; original invocation outcome remains unknown');
    }
   }
   if(Date.now()>=x.expiresAt&&!x.closed)close(x);
   if(x.closed){
    if(Date.now()-x.closedAt>=60000)fail('WEBMCP074_STALE','Closed watch retention expired');
    if(!isTerminal(record)||(x.terminalBeforeSourceChange&&!x.terminalBeforeSourceChange.has(record.operationId))){
     pendingOriginal=true;
     fail('WEBMCP074_STALE','Closed watch contains no retained terminal response for this operation');
    }
    return operationResult(record,true);
   }
   requireActive();
   applyEarlyResponse(record);
   return operationResult(record);
  }
  if(q.action==='cancel'){
   phase='webmcp-invocation-lookup';
   const record=operation();
   cancelTarget=record;
   priorCancellation=record.cancelState;
   requireActive();
   phase='webmcp-source-check';
   const currentSource=await identity();
   priorCancellation=record.cancelState;
   if(!same(currentSource,x.source))fail('WEBMCP074_SOURCE_CHANGED','Document changed before cancellation');
   phase='webmcp-cancel-admission';
   requireActive();
   if(!record.cancelState&&!record.cancelRequested&&!record.cancelUnknown){
    if(record.state!=='pending'||!record.invocationId)fail('WEBMCP074_CANCEL','Only identified pending own invocations can request cancellation');
    record.cancelState='dispatch-pending';
    dispatchAttempted=true;
    try{await send('WebMCP.cancelInvocation',{invocationId:record.invocationId});record.cancelRequested=true;record.cancelState='requested';}
    catch{record.cancelUnknown=true;record.cancelState='unknown';}
   }
   applyEarlyResponse(record);
   const result=operationResult(record);
   result.result.cancellation=dispatchAttempted?record.cancelState:'not-attempted';
   result.result.cancellationEffectUnknown=dispatchAttempted&&record.cancelState==='unknown';
   if(priorCancellation)result.result.priorCancellation=priorCancellation;
   result.result.originalInvocation=record.state;
   return result;
  }
  if(q.action!=='open'&&!same(await identity(),q.source))fail('WEBMCP074_SOURCE_CHANGED','Document changed; no tool invocation dispatched');
  requireActive();
  const tree=await send('Page.getFrameTree'),frames=new Map();
  requireActive();
  const walk=(t,depth=0)=>{if(!t||depth>32||frames.size>=256)return;const f=t.frame;if(f?.id)frames.set(f.id,{frameId:f.id,loaderId:f.loaderId??null,url:f.url??null,origin:f.securityOrigin??null});for(const child of t.childFrames??[])walk(child,depth+1);};walk(tree.frameTree);
  if(q.action==='invoke'){
   if(!same(await identity(),q.source))fail('WEBMCP074_SOURCE_CHANGED','Document changed before invocation');
   requireActive();
   if(x.nameOnly)fail('WEBMCP074_PROTOCOL','Name-only registration dialect cannot pin exact invocation identity');
   if(x.toolLoss)fail('WEBMCP074_COVERAGE','Tool event history lost; open a fresh catalogue before invoking');
   if(x.invocations.has(q.operationId))fail('WEBMCP074_DUPLICATE','Local operation ID already used; inspect original result');
   const registration=x.tools.get(q.reference.toolId),selected=registration?.tool,frame=frames.get(q.reference.frameId);
   if(!selected||selected.frameId!==q.reference.frameId||!frame?.loaderId||frame.loaderId!==q.reference.loaderId||x.epoch!==q.reference.epoch||
    !Number.isSafeInteger(q.reference.registrationRevision)||registration.revision!==q.reference.registrationRevision||JSON.stringify(selected)!==q.descriptorJSON)
    fail('WEBMCP074_REGISTRATION_CHANGED','Exact registration, frame or descriptor changed; invocation not sent');
   if(x.invocations.size>=64)fail('WEBMCP074_LIMIT','Operation history full; retained IDs cannot be reused. Close and open a fresh watch only after reconciling prior effects.');
   const record={operationId:q.operationId,toolId:selected.toolId,frameId:selected.frameId,state:'pending',invocationId:null,startedAt:Date.now(),raw:null};x.invocations.set(q.operationId,record);x.pending++;
   try{
    dispatchAttempted=true;
    const r=await send('WebMCP.invokeTool',{frameId:selected.frameId,toolId:selected.toolId,input:q.args});
    if(typeof r.invocationId!=='string'||!r.invocationId)throw Error('Missing invocation identity');record.invocationId=r.invocationId;
    // Both IDs address this record, but capacity counts local operations only.
    applyEarlyResponse(record);
   }catch{record.state='outcome-unknown';record.error='Invocation transport/identity unavailable; do not replay';return {ok:true,result:{state:record.state,operationId:q.operationId,effectUnknown:true}};}
   finally{x.pending--;}
   return {ok:true,result:{state:record.state,operationId:q.operationId,invocationId:record.invocationId,toolId:record.toolId,frameId:record.frameId,effectUnknown:record.state==='pending',meaning:'Dispatch/return is not an independently verified application effect.'}};
  }
  if(!same(await identity(),q.source))fail('WEBMCP074_SOURCE_CHANGED','Document changed during observation');
  requireActive();
  return {ok:true,result:{state:x.nameOnly?'unsupported-protocol':x.toolLoss?'partial':'observed',available:!x.nameOnly,domainAvailable:true,protocol:x.nameOnly?'name-only-registration-observed':x.tools.size?'exact-tool-id-observed':'undetermined',exactInvocationAvailable:!x.nameOnly&&!x.toolLoss&&x.tools.size>0,
   ...(x.nameOnly?{observedNameOnlyRegistrations:x.nameOnlyCount,nameOnlyExamples:x.nameOnlyExamples,
    meaning:'Historical registration examples only; exact invocation identity unavailable. No name-based dispatch.'}:{}),tools:[...x.tools.values()].map(v=>v.tool),
   registrations:[...x.tools.values()].map(v=>[v.tool.toolId,v.revision??null]),frames:[...frames.values()],epoch:x.epoch,
   dropped:x.dropped,toolLoss:x.toolLoss,expiresAt:x.expiresAt,rootSessionOnly:true,discoveryComplete:false,
   limits:'Event snapshot after selected observation window; OOPIF child debugger sessions not followed. Chrome allocation precedes local event bounds.'}};
 }catch(e){
  const known=localErrors.has(e);
  if(q.action==='cancel'&&!dispatchAttempted&&cancelTarget)priorCancellation=cancelTarget.cancelState;
  return {ok:false,error:{code:known?e.code:'WEBMCP074_UNAVAILABLE',message:known?e.message:'WebMCP provider unavailable; cause unknown',
   effectUnknown:dispatchAttempted||pendingOriginal||(q.action==='cancel'&&(!cancelTarget||!['completed','canceled','failed'].includes(cancelTarget.state))),...(!dispatchAttempted?{dispatch:'not-attempted'}:{}),...(q.action==='cancel'?{
    phase,cancellation:dispatchAttempted?'unknown':'not-attempted',cancellationEffectUnknown:dispatchAttempted,
    originalInvocation:cancelTarget?.state??'unknown',...(priorCancellation?{priorCancellation}:{})
   }:{})}};
 }
}
