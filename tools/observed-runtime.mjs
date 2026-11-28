// Passive metadata observer. It never dispatches HTTP and never replays a request.
export async function observedRuntime(req){
 const marker=Symbol();const fail=(code,message)=>{const e=new Error(message);e.code=code;e[marker]=true;throw e;};
 try{
  if(req?.protocol!==2||typeof req.connectionDocument!=='string')fail('INVALID_REQUEST','Connection document required');
  const self=await chrome.tabs.getCurrent(),contexts=await chrome.runtime.getContexts({contextTypes:['TAB'],documentIds:[req.connectionDocument]});
  if(!contexts.some(c=>c.tabId===self.id&&c.documentId===req.connectionDocument))fail('CONTEXT_MISMATCH','Connection changed');
  const status=await chrome.runtime.sendMessage({type:'getConnectionStatus'}),matches=(status.connections||[]).filter(c=>c.connectedTabIds?.includes(self.id));
  if(matches.length!==1)fail('CONNECTION_CLOSED','Own connection unavailable');const allowed=id=>id!==self.id&&matches[0].connectedTabIds.includes(id);
  let state=globalThis.__devaiayeObservedV1;if(!state){state=globalThis.__devaiayeObservedV1={generation:crypto.randomUUID(),watches:new Map()};}
  const close=w=>{if(w.closed)return;w.closed=true;clearTimeout(w.timer);chrome.debugger.onEvent.removeListener(w.listener);chrome.debugger.onDetach.removeListener(w.detach);w.records.clear();w.byRequest.clear();w.bySocket?.clear();w.delivered?.clear();};
  if(req.action!=='runtime.close'&&(!allowed(req.tabId)||typeof req.claimGeneration!=='string'||!req.claimGeneration))fail('TARGET_DENIED','Active observer tab claim required');
  state.claims??=new Map();
  if(req.tabId!==undefined)state.claims.set(req.tabId,req.claimGeneration);
  for(const id of state.claims.keys())if(!allowed(id))state.claims.delete(id);
  for(const w of state.watches.values())if(!w.closed&&(!allowed(w.tabId)||Date.now()>w.expires||req.tabId===w.tabId&&w.claimGeneration!==req.claimGeneration)){w.reason='expired-or-target-lost';close(w);}
  const resolve=h=>{if(!h||h.tabId!==req.tabId||h.claimGeneration!==req.claimGeneration||h.connectionDocument!==req.connectionDocument||h.generation!==state.generation)return null;const w=state.watches.get(h.watchId);if(!w||w.tabId!==h.tabId||w.claimGeneration!==req.claimGeneration)return null;return w;};
  const publicURL=value=>{try{if(typeof value!=='string'||value.length>8192)return '<unknown>';const u=new URL(value);u.username='';u.password='';u.search='';u.hash='';return u.protocol==='data:'?'data:<omitted>':u.href;}catch{return '<unknown>';}};
  const originURL=value=>{try{const u=new URL(value);return ['http:','https:','ws:','wss:'].includes(u.protocol)?u.origin:'<unknown>';}catch{return '<unknown>';}};
  const safe=w=>({handle:{watchId:w.id,tabId:w.tabId,generation:state.generation,connectionDocument:req.connectionDocument,claimGeneration:w.claimGeneration},expiresAt:w.expires});
  let result;
  if(req.action==='observed.open'){
   if(!allowed(req.tabId))fail('TARGET_DENIED','Target outside own connection');
   for(const [id,w]of state.watches)if(w.closed)state.watches.delete(id);if(state.watches.size>=4)fail('WATCH_LIMIT','At most four observed-response watches');
   const maxRequests=req.maxRequests??128,ttlMs=req.ttlMs??900000;if(!Number.isSafeInteger(maxRequests)||maxRequests<1||maxRequests>1000||!Number.isSafeInteger(ttlMs)||ttlMs<100||ttlMs>3600000)fail('INVALID_BUDGET','Invalid observer budget');
   if(req.url!==undefined){try{const u=new URL(req.url);if(u.username||u.password||!(['http:','https:'].includes(u.protocol)||(req.includeWebSockets===true&&['ws:','wss:'].includes(u.protocol))))throw 0;}catch{fail('INVALID_URL','Explicit HTTP(S) URL required');}}
   if(req.method!==undefined&&!/^[A-Z]{1,16}$/.test(req.method))fail('INVALID_METHOD','Uppercase HTTP method required');
   if(req.urlPrefix!==undefined){try{if(typeof req.urlPrefix!=='string'||req.urlPrefix.length>8192)throw 0;const u=new URL(req.urlPrefix);if(u.username||u.password||u.hash||!(['http:','https:'].includes(u.protocol)||(req.includeWebSockets===true&&['ws:','wss:'].includes(u.protocol))))throw 0;}catch{fail('INVALID_URL','Explicit HTTP(S) URL prefix required');}}
   if(req.resourceTypes!==undefined&&(!Array.isArray(req.resourceTypes)||req.resourceTypes.length<1||req.resourceTypes.length>32||req.resourceTypes.some(x=>typeof x!=='string'||! /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(x))))fail('INVALID_RESOURCE_TYPES','Invalid resource types');
   if(req.includeWebSockets!==undefined&&typeof req.includeWebSockets!=='boolean')fail('INVALID_FILTER','includeWebSockets must be boolean');
   if(req.urlDetail!==undefined&&!['full','origin'].includes(req.urlDetail))fail('INVALID_FILTER','urlDetail must be full or origin');
   if(req.networkOnly!==undefined&&typeof req.networkOnly!=='boolean')fail('INVALID_FILTER','networkOnly must be boolean');
   if(req.includeSubframes!==undefined&&typeof req.includeSubframes!=='boolean')fail('INVALID_FILTER','includeSubframes must be boolean');
   const generation=state.generation;
   const tree=await chrome.debugger.sendCommand({tabId:req.tabId},'Page.getFrameTree',{}),root=tree.frameTree?.frame;if(!root)fail('TARGET_UNAVAILABLE','Main document unavailable');
   if(generation!==state.generation||!allowed(req.tabId)||state.claims.get(req.tabId)!==req.claimGeneration)fail('TARGET_UNAVAILABLE','Observer target or generation changed during setup');
   if(state.watches.size>=4)fail('WATCH_LIMIT','At most four observed-response watches');
   const w={id:crypto.randomUUID(),tabId:req.tabId,frameId:root.id,loaderId:root.loaderId,maxRequests,networkOnly:req.networkOnly===true,ignoredNonNetwork:0,urlDetail:req.urlDetail??'full',acknowledgedTotal:0,includeSubframes:req.includeSubframes===true,includeWebSockets:req.includeWebSockets===true,filters:{url:req.url?publicURL(req.url):null,urlPrefix:req.urlPrefix?publicURL(req.urlPrefix):null,method:req.method??null,resourceTypes:req.resourceTypes?[...req.resourceTypes]:null},started:Date.now(),expires:Date.now()+ttlMs,records:new Map(),byRequest:new Map(),bySocket:new Map(),delivered:new Map(),seq:0,dropped:0,closed:false,reason:null};
   w.claimGeneration=req.claimGeneration;
   const bump=r=>r.sequence=++w.seq;
   const enumValue=(v,allowed)=>allowed.includes(v)?v:null;
   const timestamp=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
   const ip=v=>{if(typeof v!=='string'||v.length>64||!/^[0-9a-fA-F:.]+$/.test(v))return null;if(v.includes(':')){try{new URL('http://['+v+']/');return v;}catch{return null;}}const parts=v.split('.');return parts.length===4&&parts.every(x=>/^\d{1,3}$/.test(x)&&Number(x)<=255)?v:null;};
   const response=(r,x)=>{if(!x||typeof x!=='object')return;r.responseSeen=true;r.status=typeof x.status==='number'&&Number.isFinite(x.status)&&x.status>=0&&x.status<=999?x.status:null;r.mimeType=typeof x.mimeType==='string'&&x.mimeType.length<=128&&/^[A-Za-z0-9!#$&^_.+*/-]+$/.test(x.mimeType)?x.mimeType:null;r.remoteIPAddress=ip(x.remoteIPAddress);r.protocol=typeof x.protocol==='string'&&x.protocol.length<=32&&/^[A-Za-z0-9._/+-]+$/.test(x.protocol)?x.protocol:null;for(const k of ['fromDiskCache','fromServiceWorker','fromPrefetchCache'])r[k]=typeof x[k]==='boolean'?x[k]:null;};
   const endTime=(r,v)=>{r.endTimestamp=timestamp(v);r.durationSeconds=r.startTimestamp!==null&&r.endTimestamp!==null&&r.endTimestamp>=r.startTimestamp?r.endTimestamp-r.startTimestamp:null;};
   w.listener=(from,method,p)=>{
    if(w.closed||from.tabId!==w.tabId||from.sessionId)return;
    if(!p || typeof p !== 'object') { w.dropped++; return; }
    if((method==='Network.requestWillBeSent'||method==='Network.responseReceived'||method==='Network.requestServedFromCache'||method==='Network.loadingFinished'||method==='Network.loadingFailed'||method.startsWith('Network.webSocket')) && (typeof p.requestId !== 'string' || p.requestId.length < 1 || p.requestId.length > 256)) { w.dropped++; return; }
    if(method==='Page.frameNavigated'&&p.frame?.id===w.frameId&&p.frame.loaderId!==w.loaderId){w.reason='document-changed';close(w);return;}
    if(method==='Network.webSocketCreated'){
     if(!w.includeWebSockets)return;
     const url=p.url;if(typeof url!=='string'||url.length>8192){w.dropped++;return;}
     if((req.url&&url!==req.url)||(req.method&&req.method!=='GET')||(req.urlPrefix&&!url.startsWith(req.urlPrefix))||(req.resourceTypes&&!req.resourceTypes.includes('WebSocket')))return;
     if(w.records.size>=w.maxRequests){w.dropped++;return;}
     const old=w.bySocket.get(p.requestId);if(old){old.state='websocket-failed';old.errorText='websocket-replaced';bump(old);}
     const r={id:crypto.randomUUID(),networkKind:'websocket',requestId:p.requestId,frameId:null,loaderId:null,redirectHop:0,url:w.urlDetail==='origin'?originURL(url):url,method:'GET',type:'WebSocket',state:'websocket-created',status:null,mimeType:null,responseSeen:false,completed:false,servedFromCache:false,startTimestamp:null,endTimestamp:null,durationSeconds:null,initiatorType:enumValue(p.initiator?.type,['parser','script','preload','SignedExchange','preflight','other'])};
     bump(r);w.records.set(r.id,r);w.bySocket.set(p.requestId,r);return;
    }
    if(method.startsWith('Network.webSocket')){
     const r=w.bySocket.get(p?.requestId);if(!r)return;
     if(method==='Network.webSocketWillSendHandshakeRequest'){r.startTimestamp=timestamp(p.timestamp);bump(r);}
     else if(method==='Network.webSocketHandshakeResponseReceived'){response(r,p.response);r.state='websocket-response';bump(r);}
     else if(method==='Network.webSocketClosed'){r.state='websocket-closed';r.completed=true;endTime(r,p.timestamp);bump(r);w.bySocket.delete(p.requestId);}
     else if(method==='Network.webSocketFrameError'){r.state='websocket-failed';r.errorText='websocket-frame-error';endTime(r,p.timestamp);bump(r);w.bySocket.delete(p.requestId);}
     return;
    }
    if(method==='Network.requestWillBeSent'){
     const previous=w.byRequest.get(p.requestId);if(previous){previous.redirected=!!p.redirectResponse;previous.state=previous.redirected?'redirected':'replaced';if(previous.redirected){response(previous,p.redirectResponse);previous.redirectURL=w.urlDetail==='origin'?originURL(p.request?.url):publicURL(p.request?.url);endTime(previous,p.timestamp);}bump(previous);}
     w.byRequest.delete(p.requestId);
     if(w.networkOnly&&!/^https?:\/\//i.test(String(p.request?.url||''))){w.ignoredNonNetwork++;return;}
     if((req.url&&p.request?.url!==req.url)||(req.method&&p.request?.method!==req.method)||(req.urlPrefix&&!String(p.request?.url||'').startsWith(req.urlPrefix))||(req.resourceTypes&&!req.resourceTypes.includes(p.type))||(!w.includeSubframes&&p.frameId!==w.frameId)||!p.frameId)return;if(String(p.request?.url||'').length>8192){w.dropped++;return;}
     if(w.records.size>=w.maxRequests){w.dropped++;return;}
     if ((p.frameId != null && (typeof p.frameId !== 'string' || p.frameId.length > 256)) || (p.loaderId != null && (typeof p.loaderId !== 'string' || p.loaderId.length > 256)) || (p.request?.method != null && (typeof p.request.method !== 'string' || p.request.method.length > 64)) || (p.type != null && (typeof p.type !== 'string' || p.type.length > 64))) { w.dropped++; return; }
     const r={id:crypto.randomUUID(),networkKind:'http',requestId:p.requestId,frameId:p.frameId,loaderId:p.loaderId,redirectHop:previous?previous.redirectHop+1:0,url:w.urlDetail==='origin'?originURL(p.request?.url):p.request?.url,method:p.request?.method,type:p.type,state:'pending',status:null,mimeType:null,responseSeen:false,completed:false,servedFromCache:false,startTimestamp:timestamp(p.timestamp),endTimestamp:null,durationSeconds:null,initiatorType:enumValue(p.initiator?.type,['parser','script','preload','SignedExchange','preflight','other'])};
     bump(r);w.records.set(r.id,r);w.byRequest.set(p.requestId,r);
    }else{
     const r=w.byRequest.get(p?.requestId);if(!r)return;
     if(method==='Network.requestServedFromCache'){r.servedFromCache=true;bump(r);}
     else if(method==='Network.responseReceived'){response(r,p.response);r.state='response';bump(r);}
     else if(method==='Network.loadingFinished'){r.state='completed';r.completed=true;r.encodedDataLength=typeof p.encodedDataLength==='number'&&Number.isFinite(p.encodedDataLength)&&p.encodedDataLength>=0?p.encodedDataLength:undefined;endTime(r,p.timestamp);bump(r);}
     else if(method==='Network.loadingFailed'){r.state='failed';r.errorText=typeof p.errorText==='string'&&/^net::ERR_[A-Z0-9_]{1,80}$/.test(p.errorText)?p.errorText:null;r.canceled=typeof p.canceled==='boolean'?p.canceled:null;r.blockedReason=enumValue(p.blockedReason,['other','csp','mixed-content','origin','inspector','subresource-filter','content-type','coep-frame-resource-needs-coep-header','coop-sandboxed-iframe-cannot-navigate-to-coop-page','corp-not-same-origin','corp-not-same-origin-after-defaulted-to-same-origin-by-coep','corp-not-same-site','sri-message-signature-mismatch','integrity','conversion-request','attribution-reporting','shared-storage','fenced-frame','subresource-webbundle','webtransport','scheme']);r.corsErrorStatus=enumValue(p.corsErrorStatus?.corsError,['DisallowedByMode','InvalidResponse','WildcardOriginNotAllowed','MissingAllowOriginHeader','MultipleAllowOriginValues','InvalidAllowOriginValue','AllowOriginMismatch','InvalidAllowCredentials','CorsDisabledScheme','PreflightInvalidStatus','PreflightDisallowedRedirect','PreflightWildcardOriginNotAllowed','PreflightMissingAllowOriginHeader','PreflightMultipleAllowOriginValues','PreflightInvalidAllowOriginValue','PreflightAllowOriginMismatch','PreflightInvalidAllowCredentials','PreflightMissingAllowExternal','PreflightInvalidAllowExternal','PreflightMissingAllowPrivateNetwork','PreflightInvalidAllowPrivateNetwork','InvalidAllowMethodsPreflightResponse','InvalidAllowHeadersPreflightResponse','MethodDisallowedByPreflightResponse','HeaderDisallowedByPreflightResponse','RedirectContainsCredentials','InsecurePrivateNetwork','InvalidPrivateNetworkAccess','UnexpectedPrivateNetworkAccess','NoCorsRedirectModeNotFollow']);r.reason=r.blockedReason||'network-failed';endTime(r,p.timestamp);bump(r);}
    }
   };
   w.detach=from=>{if(from.tabId===w.tabId){w.reason='debugger-detached';close(w);}};
   chrome.debugger.onEvent.addListener(w.listener);chrome.debugger.onDetach.addListener(w.detach);w.timer=setTimeout(()=>{w.reason='expired';close(w);},ttlMs);state.watches.set(w.id,w);
   for(const method of ['Page.enable','Network.enable']){try{await chrome.debugger.sendCommand({tabId:w.tabId},method,{});}catch{close(w);fail('ENABLE_FAILED','Observer enable failed');}if(w.closed||Date.now()>=w.expires){if(!w.closed){w.reason='expired';close(w);}fail('WATCH_UNAVAILABLE','Observer closed or expired during setup');}}result=safe(w);
  }else if(req.action==='observed.read'||req.action==='observed.close'||req.action==='observed.body'){
   const h=req.handle,w=resolve(h);
   if(!w||w.closed)result={state:'unavailable',reason:w?.reason||'stale-handle',records:[],dispatch:'none'};
   else if(req.action==='observed.close'){close(w);result={closed:true,dispatch:'none'};}
   else{
    const tree=await chrome.debugger.sendCommand({tabId:w.tabId},'Page.getFrameTree',{});if(w.closed)return {ok:true,result:{state:'unavailable',reason:w.reason||'watch-closed',records:[],dispatch:'none'}};if(tree.frameTree?.frame?.id!==w.frameId||tree.frameTree?.frame?.loaderId!==w.loaderId){w.reason='document-changed';close(w);result={state:'unavailable',reason:w.reason,records:[],dispatch:'none'};}
    else if(req.action==='observed.read'){
     if(req.hostOnly!==undefined&&typeof req.hostOnly!=='boolean')fail('INVALID_FILTER','hostOnly must be boolean');
     w.delivered||=new Map();const after=req.after??0,limit=req.limit??100;if(!Number.isSafeInteger(after)||after<0||after>w.seq||!Number.isSafeInteger(limit)||limit<1||limit>1000)fail('INVALID_CURSOR','Invalid observer cursor');
     const ack=req.ack??[];if(!Array.isArray(ack)||ack.length>1000||ack.some(a=>!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!['id','sequence'].includes(k))||typeof a.id!=='string'||!Number.isSafeInteger(a.sequence)||a.sequence<1)||new Set(ack.map(a=>a.id)).size!==ack.length)fail('INVALID_ACK','Invalid observer acknowledgement');
     if(ack.some(a=>w.delivered.get(a.id)!==a.sequence))fail('INVALID_ACK','Acknowledgement must name a delivered sequence');
     let acknowledged=0,deferred=0;for(const a of ack){const r=w.records.get(a.id);if(!r||r.sequence!==a.sequence||!['completed','failed','redirected','replaced','websocket-closed','websocket-failed'].includes(r.state)){deferred++;continue;}w.records.delete(r.id);if(w.byRequest.get(r.requestId)===r)w.byRequest.delete(r.requestId);if(w.bySocket?.get(r.requestId)===r)w.bySocket.delete(r.requestId);w.delivered.delete(r.id);acknowledged++;}w.acknowledgedTotal=(w.acknowledgedTotal??0)+acknowledged;
     const all=[...w.records.values()].filter(r=>r.sequence>after).sort((a,b)=>a.sequence-b.sequence),page=all.slice(0,limit),records=page.map(r=>({handle:{...safe(w).handle,id:r.id,frameId:r.frameId,loaderId:r.loaderId,requestId:r.requestId,redirectHop:r.redirectHop},networkKind:r.networkKind??'http',method:r.method,url:req.hostOnly?originURL(r.url):publicURL(r.url),type:r.type,status:r.status,mimeType:r.mimeType,state:r.state,sequence:r.sequence,encodedDataLength:r.encodedDataLength,responseSeen:r.responseSeen,completed:r.completed,servedFromCache:r.servedFromCache===true,remoteIPAddress:r.remoteIPAddress??null,protocol:r.protocol??null,fromDiskCache:r.fromDiskCache??null,fromServiceWorker:r.fromServiceWorker??null,fromPrefetchCache:r.fromPrefetchCache??null,startTimestamp:r.startTimestamp,endTimestamp:r.endTimestamp,durationSeconds:r.durationSeconds,initiatorType:r.initiatorType,redirectURL:r.redirectURL?(req.hostOnly?originURL(r.redirectURL):r.redirectURL):null,errorText:r.errorText??null,canceled:r.canceled??null,blockedReason:r.blockedReason??null,corsErrorStatus:r.corsErrorStatus??null}));
     for(const r of page)w.delivered.set(r.id,r.sequence);
     result={state:'observing',window:{startedAt:w.started,endedAt:Date.now(),expiresAt:w.expires,capacity:w.maxRequests,retainedRecords:w.records.size,acknowledgedTotal:w.acknowledgedTotal,urlDetail:w.urlDetail??'full',networkOnly:w.networkOnly===true,ignoredNonNetwork:w.ignoredNonNetwork??0,includeSubframes:w.includeSubframes,includeWebSockets:w.includeWebSockets===true,filters:(req.hostOnly||w.urlDetail==='origin')?{...w.filters,url:w.filters?.url?originURL(w.filters.url):null,urlPrefix:w.filters?.urlPrefix?originURL(w.filters.urlPrefix):null}:w.filters},records,cursor:records.at(-1)?.sequence??after,next:all.length>records.length,dropped:w.dropped,acknowledged,deferred,dispatch:'none',coverage:w.includeSubframes?'Events observed after subscription in the current attached CDP target, including subframes; no historical request recovery or OOPIF sessions. Cache flags and remote IP do not prove a wire connection. URL retention is bounded by capacity and the 8192-character per-URL limit; origin mode reduces retained detail. WebSocket endpoints, when enabled, are target-wide and cannot be assigned to a frame; frames and payloads are not retained. Acknowledged terminal records and their body handles are discarded.':'Events observed after subscription in the current main-document session; subframes excluded; no historical request recovery or OOPIF completeness. Cache flags and remote IP do not prove a wire connection. URL retention is bounded by capacity and the 8192-character per-URL limit; origin mode reduces retained detail. WebSocket endpoints, when enabled, are target-wide and cannot be assigned to a frame; frames and payloads are not retained. Acknowledged terminal records and their body handles are discarded.'};
    }else{
     const r=w.records.get(h.id);if(!r||r.requestId!==h.requestId||r.frameId!==h.frameId||r.loaderId!==h.loaderId||r.redirectHop!==h.redirectHop)fail('HANDLE_MISMATCH','Original observed response handle required');
     if(r.networkKind==='websocket'||r.state!=='completed'||r.redirected)result={state:'body-unavailable',reason:r.networkKind==='websocket'?'websocket-not-http-body':r.state,dispatch:'none'};
     else{const maxBytes=req.maxBytes??33554432;if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>67108864)fail('INVALID_BUDGET','Invalid body budget');let body;try{body=await chrome.debugger.sendCommand({tabId:w.tabId},'Network.getResponseBody',{requestId:r.requestId});}catch{body=null;}
      if(!body||typeof body.body!=='string')result={state:'body-unavailable',reason:'not-retained-or-unsupported',dispatch:'none'};
      else{const afterTree=await chrome.debugger.sendCommand({tabId:w.tabId},'Page.getFrameTree',{});if(w.closed)return {ok:true,result:{state:'body-unavailable',reason:w.reason||'watch-closed',dispatch:'none'}};if(afterTree.frameTree?.frame?.loaderId!==w.loaderId){w.reason='document-changed';close(w);return {ok:true,result:{state:'body-unavailable',reason:w.reason,dispatch:'none'}};}if(w.records.get(r.id)!==r||w.byRequest.get(r.requestId)!==r||r.state!=='completed'||r.redirected)return {ok:true,result:{state:'body-unavailable',reason:'record-no-longer-retained',dispatch:'none'}};if(!body.base64Encoded && body.body.length>maxBytes)return {ok:true,result:{state:'body-too-large',bytes:null,atLeastBytes:body.body.length,maxBytes,dispatch:'none'}};const bytes=body.base64Encoded?Math.floor(body.body.length*3/4)-(body.body.endsWith('==')?2:body.body.endsWith('=')?1:0):new TextEncoder().encode(body.body).length;
       result=bytes>maxBytes?{state:'body-too-large',bytes,maxBytes,dispatch:'none'}:{state:'available',body:body.body,base64Encoded:!!body.base64Encoded,bytes,status:r.status,mimeType:r.mimeType,dispatch:'none'};}
     }
    }
   }
  }else if(req.action==='runtime.close'){for(const w of state.watches.values())close(w);state.watches.clear();state.claims.clear();state.generation=crypto.randomUUID();result={closed:true};}
  else fail('INVALID_ACTION','Unknown observed-response operation');
  return {ok:true,result};
 }catch(e){return {ok:false,error:{code:e[marker]?e.code:'CHROME_ERROR',message:e[marker]?e.message:'Observed-response operation rejected; no request replayed.'}};}
}
