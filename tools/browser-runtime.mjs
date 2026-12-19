export const tabScopedNativeMethods=Object.freeze([
 'tabs.get','tabs.update','tabs.remove','tabs.reload','tabs.duplicate','tabs.move','tabs.sendMessage',
 'tabs.executeScript','tabs.insertCSS','tabs.removeCSS','tabs.goBack','tabs.goForward','tabs.detectLanguage',
 'tabs.discard','tabs.ungroup','tabs.connect','tabs.getZoom','tabs.setZoom','tabs.getZoomSettings','tabs.setZoomSettings'
]);

export async function browserRuntime(req,tabFirst=tabScopedNativeMethods) {
  const marker = Symbol();
  const fail = (code, message, warnings) => { const e = new Error(message); e.code = code; e.warnings = warnings; e[marker] = true; throw e; };
  const warnings = [];
  const unpairedSurrogate = /[\uD800-\uDFFF]/u;
  try {
    if (!req || req.protocol !== 2 || typeof req.connectionDocument !== 'string' || !req.connectionDocument) fail('INVALID_REQUEST', 'Protocol 2 and a connection document are required.');
    const self = await chrome.tabs.getCurrent();
    const contexts = await chrome.runtime.getContexts({contextTypes: ['TAB'], documentIds: [req.connectionDocument]});
    if (!self || !contexts.some(c => c.documentId === req.connectionDocument && c.tabId === self.id)) fail('CONTEXT_MISMATCH', 'The connection document does not match this tab.');
    const status = await chrome.runtime.sendMessage({type: 'getConnectionStatus'});
    const matches = (status?.connections || []).filter(c => Array.isArray(c.connectedTabIds) && c.connectedTabIds.includes(self.id));
    const own = matches.length === 1 ? matches[0] : null;
    if (!own) fail('CONNECTION_CLOSED', 'The connection is no longer active.');
    const allowed = id => Number.isInteger(id) && id !== self.id && own.connectedTabIds.includes(id);
    const target = id => { if (!allowed(id)) fail('TARGET_DENIED', 'Target tab is not in this connection or is its connection tab.'); };
    let state = globalThis.__devaiayeV2;
    if (!state || state.connectionDocument !== req.connectionDocument) {
      if (state?.watches) for (const w of state.watches.values()) { try { w.dispose(); } catch {} }
      state = globalThis.__devaiayeV2 = {connectionDocument: req.connectionDocument, generation: crypto.randomUUID(), watches: new Map()};
    }
    const close = w => { if (!w.closed) { w.closed = true; w.dispose(); w.entries = []; w.bytes = 0; } };
    const watchTarget=req.watchClaimTabId;
    if(req.action==='watch.open'&&req.tabId!==undefined&&req.tabId!==watchTarget)
      fail('INVALID_REQUEST','Tab-scoped watch requires the same active claim.');
    if(watchTarget!==undefined){
      target(watchTarget);
      if(typeof req.claimGeneration!=='string'||!req.claimGeneration)fail('INVALID_REQUEST','Watch claim generation required.');
    }
    for (const w of state.watches.values()) {
      const original=w.claimTabId??w.tabId;
      if(!w.closed&&(Date.now()>=w.expires||original!==undefined&&(!allowed(original)||
        original===watchTarget&&w.claimGeneration!==req.claimGeneration)))close(w);
    }
    const resolve = (path, event = false) => {
      if (typeof path !== 'string' || !/^[A-Za-z_$][\w$]*\.[A-Za-z_$][\w$]*$/.test(path) || path.split('.').some(x => ['constructor','prototype','__proto__','toString','valueOf','hasOwnProperty','isPrototypeOf','propertyIsEnumerable','toLocaleString','__defineGetter__','__defineSetter__','__lookupGetter__','__lookupSetter__'].includes(x))) fail('INVALID_METHOD', 'Expected a safe two-part Chrome API name.');
      const [ns, member] = path.split('.');
      if (['runtime','debugger'].includes(ns) && ['connect','sendMessage','sendNativeMessage','connectNative','attach','detach','sendCommand'].includes(member)) fail('METHOD_RESTRICTED', 'Use the dedicated connection or CDP operation.');
      if (['addListener','removeListener','hasListener','hasListeners'].includes(member)) fail('METHOD_RESTRICTED', 'Use watch operations for events.');
      const owner = chrome[ns], value = owner?.[member];
      if (!owner || value === undefined || (event ? typeof value?.addListener !== 'function' : typeof value !== 'function')) fail('API_UNAVAILABLE', 'The requested Chrome API is unavailable in this context.');
      return {owner, value};
    };
    const impact = new Set(['runtime.reload','runtime.requestUpdateCheck','management.uninstallSelf','browsingData.remove','privacy.settings','tabs.remove','windows.remove','downloads.erase','downloads.removeFile']);
    const guardImpact = method => { if ((impact.has(method) || method.startsWith('browsingData.remove') || ['runtime.restart','runtime.restartAfterDelay','management.setEnabled','management.uninstall'].includes(method)) && req.acknowledgeImpact !== true) fail('IMPACT_ACK_REQUIRED', 'This operation can affect the browser or profile. Set acknowledgeImpact to true after reviewing the action.'); };
    const isInt = n => Number.isInteger(n) && n >= 0;
    const handle = () => {
      const h = req.handle;
      if (!h || h.connectionDocument !== req.connectionDocument || h.generation !== state.generation) return null;
      const w = state.watches.get(h.id);
      if (!w) fail('UNKNOWN_HANDLE', 'The watch handle is unknown.');
      const original=w.claimTabId??w.tabId;
      if(original!==undefined&&(original!==watchTarget||original!==h.claimTabId||
        !w.claimGeneration||w.claimGeneration!==req.claimGeneration||w.claimGeneration!==h.claimGeneration))
        fail('STALE_WATCH_HANDLE','Watch belongs to a previous or unverified tab claim.');
      return w;
    };
    state.createdTabs??=new Map();
    let result;
    if(req.action==='tab.create'||req.action==='tab.creation'||req.action==='tab.closeCreated'||req.action==='tab.verifyCreatedClosed'){
      if(typeof req.creationId!=='string'||!/^[A-Za-z0-9_-]{1,96}$/.test(req.creationId))fail('INVALID_REQUEST','Safe creation id required');
      let record=state.createdTabs.get(req.creationId);
      const verifyClosed=async()=>{
        // Only this connection's historical creation can be inspected after its
        // target leaves the debugger connection. Other tab data never leaves here.
        const checkedAt=new Date().toISOString();
        try {
          const tabs = await chrome.tabs.query({});
          if (!Array.isArray(tabs)) throw Error('Inventory unavailable');
          const present = tabs.some(tab => tab?.id === record.tabId);
          if (!present) {
            for (const tab of tabs) {
              if (!Number.isSafeInteger(tab?.id) || tab.id < 0) throw Error('Incomplete tab identity');
            }
          }
          return {state:present?'present':'absent-observed',evidenceScope:'native-tab',tabId:record.tabId,checkedAt,method:'Exact recorded tab ID compared with one provider-visible browser-session inventory; other tab metadata not returned.',meaning:'Point-in-time presence under current extension context/permissions only; inaccessible profiles/tabs, OS processes and physical windows are not independently checked.'};
        } catch {
          return {state:'unknown',tabId:record.tabId,checkedAt,meaning:'Tab inventory unavailable or missing tab identities; verification did not issue another remove.'};
        }
      };
      if(req.action==='tab.creation')result=record?{...record,reused:true}:{state:'created-identity-unknown'};
      else if(req.action==='tab.verifyCreatedClosed'){
        if(!record||record.connectionDocument!==req.connectionDocument||!Number.isInteger(record.tabId)||record.state!=='closed'&&record.closeState!=='unknown')fail('TARGET_DENIED','A recorded close attempt of this connection\'s original creation is required');
        result={creationId:req.creationId,closeRequest:record.state==='closed'?'accepted':'unknown',verification:await verifyClosed(),dispatch:'none'};
      }
      else if(req.action==='tab.closeCreated'){
        if(!record||req.tabId!==record.tabId)fail('TARGET_DENIED','No matching task-owned creation');
        if(req.verifyAbsent!==undefined&&typeof req.verifyAbsent!=='boolean')fail('INVALID_REQUEST','verifyAbsent must be boolean');
        if(record.state==='closed'){result={closed:true,reused:true,...(req.verifyAbsent?{creationId:req.creationId,closeRequest:'accepted',verification:await verifyClosed()}:{} )};}
        else{
        if(record.closeState==='pending'||record.closeState==='unknown')fail('CLOSE_RECONCILIATION_REQUIRED','Close is pending or uncertain; inspect the original creation before another remove');
        record.closeState='pending';let removeAttempted=false;
        try{const t=await chrome.tabs.get(record.tabId);
        if((record.state==='enrolled'&&t.groupId!==record.groupId)||(t.groupId>=0&&t.groupId!==record.groupId))fail('TARGET_DENIED','Created tab moved to another group; coordinate instead of closing');
        removeAttempted=true;await chrome.tabs.remove(record.tabId);record.state='closed';record.closeState='accepted';record.closeAcceptedAt=new Date().toISOString();result={closed:true,...(req.verifyAbsent?{creationId:req.creationId,closeRequest:'accepted',verification:await verifyClosed()}:{} )};
        }catch(e){if(record.state!=='closed')record.closeState=removeAttempted?'unknown':'not-dispatched';throw e;}
        }
      }else if(record)result={...record,reused:true};
      else{
        if(self.groupId<0)fail('ENROLLMENT_UNAVAILABLE','A native connection group is required before creation');
        if(state.createdTabs.size>=128)fail('CREATION_LIMIT','128 historical creations reached for this connection document; no new tab dispatched. Reconcile owned tabs, detach, then use a fresh connection document. runtime.close does not reset creation identities.');
        record={tabId:null,creationId:req.creationId,groupId:self.groupId,connectionDocument:req.connectionDocument,state:'creation-pending'};state.createdTabs.set(req.creationId,record);
        const tab=await chrome.tabs.create({url:'about:blank',windowId:self.windowId,active:req.background!==true});Object.assign(record,{tabId:tab.id,state:'created-not-enrolled'});
        try{await chrome.tabs.group({tabIds:[tab.id],groupId:self.groupId});const end=Date.now()+2000;while(Date.now()<end){const status=await chrome.runtime.sendMessage({type:'getConnectionStatus'});const own=status?.connections?.filter(c=>c.connectedTabIds?.includes(self.id));if(own?.length===1&&own[0].connectedTabIds.includes(tab.id)){record.state='enrolled';break;}await new Promise(r=>setTimeout(r,25));}}catch{}
        result={...record,reused:false};
      }
    }else if (req.action === 'native.describe') {
      let present = true; try { resolve(req.method); } catch (e) { if (e.code === 'API_UNAVAILABLE') present = false; else throw e; }
      let manifest = null, granted = null;
      try { const m = chrome.runtime.getManifest(); manifest = {permissions: m.permissions || [], optional_permissions: m.optional_permissions || [], host_permissions: m.host_permissions || [], optional_host_permissions: m.optional_host_permissions || []}; } catch {}
      try { granted = await chrome.permissions.getAll(); } catch {}
      result = {method: req.method, present, manifest, granted, caveats: ['Presence does not prove a call will succeed; Chrome enforces actual permissions and context.']};
    } else if (req.action === 'native.call') {
      const {owner, value} = resolve(req.method); guardImpact(req.method);
      const args = req.args === undefined ? [] : req.args;
      if (!Array.isArray(args)) fail('INVALID_REQUEST', 'Arguments must be an array.');
      const scan = x => { if (!x || typeof x !== 'object') return; for (const [k,v] of Object.entries(x)) { if (k === 'tabId') target(v); else if (k === 'tabIds') { for (const id of (Array.isArray(v) ? v : [v])) target(id); } else scan(v); } };
      for (const a of args) scan(a);
      if (['tabs.captureVisibleTab','tabs.highlight'].includes(req.method)) fail('METHOD_RESTRICTED', 'This profile/window operation cannot be scoped to a connected tab.');
      if (tabFirst.includes(req.method)) for (const id of (Array.isArray(args[0]) ? args[0] : [args[0]])) target(id);
      if (['tabs.getZoom','tabs.setZoom','tabs.getZoomSettings','tabs.setZoomSettings'].includes(req.method)){
        target(args[0]);
        if(req.method==='tabs.setZoomSettings'&&args[1]?.scope!=='per-tab')
          fail('METHOD_RESTRICTED','Scoped zoom settings require an explicit per-tab scope.');
        if(req.method==='tabs.setZoom'){
          const settings=await chrome.tabs.getZoomSettings(args[0]);
          if(settings?.scope!=='per-tab')fail('METHOD_RESTRICTED','Set per-tab zoom settings before changing zoom.');
          target(args[0]);
        }
      }
      const sync = new Set(['runtime.getManifest','runtime.getURL']);
      const promise = new Set(['tabs.query','tabs.get','tabs.update','tabs.remove','tabs.reload','tabs.duplicate','tabs.move','windows.get','windows.getAll','permissions.getAll','permissions.contains','storage.local.get','runtime.getContexts','tabs.getZoom','tabs.setZoom','tabs.getZoomSettings','tabs.setZoomSettings']);
      const mode = req.mode || (sync.has(req.method) ? 'sync' : promise.has(req.method) ? 'promise' : null);
      if (!['sync','promise','callback'].includes(mode)) fail('MODE_REQUIRED', 'Specify promise, callback, or sync mode for this API.');
      if (mode === 'callback') result = await new Promise((resolveCallback, reject) => { value.call(owner, ...args, (...values) => { const err = chrome.runtime.lastError; if (err) reject(err); else resolveCallback(values.length <= 1 ? values[0] : values); }); });
      else if (mode === 'promise') result = await value.call(owner, ...args);
      else result = value.call(owner, ...args);
      if (result === undefined) result = null;
    } else if (req.action === 'cdp.send') {
      target(req.tabId);
      if (typeof req.method !== 'string' || !/^[A-Za-z][\w]*\.[A-Za-z][\w]*$/.test(req.method)) fail('INVALID_METHOD', 'Expected a CDP domain and method.');
      if (req.method.startsWith('Browser.')) fail('CDP_UNAVAILABLE', 'Browser-domain commands are unavailable through this tab debugger connection.');
      if (/^(?:Target|Storage|Tracing)\./.test(req.method)||
          ['Network.getAllCookies','Network.getCookies','Network.setCookie','Network.setCookies','Network.deleteCookies',
           'Network.clearBrowserCookies','Network.clearBrowserCache','Page.setDownloadBehavior'].includes(req.method))
        fail('CDP_SCOPE_UNAVAILABLE','This command has a broader scope than the selected tab; use a dedicated diagnostic or a separately authorized browser connection.');
      if(req.childSession!==undefined)
        fail('CDP_SCOPE_UNAVAILABLE','Child debugger ownership cannot be established on this connection. Use the selected root or a separately authorized provider.');
      const maxPayloadBytes=req.maxPayloadBytes, shape=req.responseShape;
      if(maxPayloadBytes!==undefined&&(!Number.isSafeInteger(maxPayloadBytes)||maxPayloadBytes<1||maxPayloadBytes>134217728))
        fail('INVALID_REQUEST','Invalid debugger response budget.');
      if(shape!==undefined&&(shape!=='dom-summary'||req.method!=='DOMSnapshot.captureSnapshot'))
        fail('INVALID_REQUEST','Response projection does not match the command.');
      if (['Network.loadNetworkResource','Fetch.takeResponseBodyAsStream','Fetch.enable'].includes(req.method)) {
        warnings.push('HIGH OVERHEAD / INTRUSIVE: this operation can intercept or fetch traffic, hold requests or transfer large response bodies. Review scope and cost before continuing.');
        if (req.acknowledgeWarnings !== true) fail('WARNING_ACK_REQUIRED', warnings[0], warnings);
      }
      if((req.diagnosticDetail!==undefined&&typeof req.diagnosticDetail!=='boolean')||(req.acknowledgeDiagnosticDetails!==undefined&&typeof req.acknowledgeDiagnosticDetails!=='boolean'))fail('INVALID_REQUEST','Diagnostic flags must be booleans.');
      if(req.diagnosticDetail===true&&req.acknowledgeDiagnosticDetails!==true)fail('WARNING_ACK_REQUIRED','Diagnostic details require acknowledgeDiagnosticDetails:true.');
      const destination = {tabId: req.tabId};
      try{result = await chrome.debugger.sendCommand(destination, req.method, req.params || {});}catch(e){
        if(req.diagnosticDetail!==true)throw e;
        // Retain only a small classification, never the untrusted Chrome message or parameters.
        const message=typeof e?.message==='string'?e.message.slice(0,4096):'';
        const match=message.match(/(?:\bcode\s*[=:]\s*|["']code["']\s*:\s*)(-32\d{3})\b/i);
        const numeric=Number.isSafeInteger(e?.code)?e.code:match?Number(match[1]):null;
        let category=null;if(req.method==='Emulation.setTimezoneOverride'&&/\bTimezone override is only available to trusted clients\b/.test(message))category='trusted-client-required';else if(req.method==='Emulation.setTimezoneOverride'&&/\bTimezone override is already in effect\b/.test(message))category='override-already-active';else if(numeric===-32601||/\b(?:method|command) (?:not found|is not found|is unsupported)\b/i.test(message)||/wasn['\u2019]t found/i.test(message))category='method-not-found';else if(numeric===-32602||/\binvalid (?:parameters?|timezone(?: id)?)\b/i.test(message))category='invalid-parameters';
        return {ok:false,error:{code:'CHROME_ERROR',message:'Chrome rejected the operation or it failed. Inspect permissions and parameters.',diagnostic:{stage:'chrome.debugger.sendCommand',action:'cdp.send',method:req.method,protocolCode:numeric,category,meaning:'Category is a pattern classification of an untrusted error, not proof of cause; Chrome message and parameters omitted.'}}};
      }
      if(shape==='dom-summary'&&Array.isArray(result?.documents)&&Array.isArray(result?.strings)){
        result={summary:{documents:result.documents.length,strings:result.strings.length,
          nodes:result.documents.reduce((n,d)=>n+(d.nodes?.nodeName?.length||0),0),
          layoutBoxes:result.documents.reduce((n,d)=>n+(d.layout?.bounds?.length||0),0)}};
      }
      if(maxPayloadBytes!==undefined){
        // Count before constructing serialized transport. Chrome already produced the result.
        let size=0;
        const encoder=new TextEncoder();
        const add=n=>{size+=n;if(size>maxPayloadBytes)fail('CDP_RESPONSE_LIMIT','The debugger response exceeded its transport budget after Chrome produced it.');};
        const measure=value=>{
          if(typeof value==='string'){
            add(value.length);
            // A bounded chunk may count a split surrogate conservatively.
            for(let at=0;at<value.length;){
              let end=Math.min(at+8192,value.length);
              const high=value.charCodeAt(end-1),low=value.charCodeAt(end);
              if(high>=0xd800&&high<=0xdbff&&low>=0xdc00&&low<=0xdfff)end--;
              const part=value.slice(at,end);
              at=end;
              add(encoder.encode(JSON.stringify(part)).length-2-part.length);
            }
            add(2);
          }else if(value&&typeof value==='object'){
            add(2);
            const array=Array.isArray(value);
            let first=true;
            for(const key in value){
              if(!Object.hasOwn(value,key))continue;
              if(!first)add(1);
              first=false;
              if(!array){measure(key);add(1);}
              measure(value[key]);
            }
          }else add(String(value??null).length);
        };
        measure(result??null);
      }
      if (result === undefined) result = null;
    } else if (req.action === 'watch.open') {
      if (state.watches.size >= 32) { for (const [id,w] of state.watches) if (w.closed) state.watches.delete(id); }
      if (state.watches.size >= 32) fail('WATCH_LIMIT', 'At most 32 watches are allowed per connection.');
      const capacity = req.capacity ?? 128, maxBytes = req.maxBytes ?? 1048576, ttlMs = req.ttlMs ?? 900000, maxEventNodes = req.maxEventNodes === undefined ? 10000 : req.maxEventNodes, maxEventDepth = req.maxEventDepth === undefined ? 32 : req.maxEventDepth;
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000 || !Number.isInteger(maxBytes) || maxBytes < 1 || maxBytes > 8388608 || !Number.isInteger(ttlMs) || ttlMs < 1 || ttlMs > 86400000 || !Number.isInteger(maxEventNodes) || maxEventNodes < 1 || maxEventNodes > 500000 || !Number.isInteger(maxEventDepth) || maxEventDepth < 1 || maxEventDepth > 128) fail('INVALID_REQUEST','Invalid watch bounds.');
      const reserved = [...state.watches.values()].filter(w => !w.closed).reduce((n,w) => n + w.maxBytes, 0);
      if (reserved + maxBytes > 8388608) fail('WATCH_LIMIT','Watches exceed the 8 MiB connection budget.');
      const domains=req.cdpDomains??[],exclude=req.excludeEvents??[];
      if(!Array.isArray(domains)||domains.length>8||domains.some(x=>typeof x!=='string'||! /^[A-Za-z][\w]*$/.test(x))||!Array.isArray(exclude)||exclude.length>64||exclude.some(x=>typeof x!=='string'||! /^[A-Za-z][\w]*\.[A-Za-z][\w]*$/.test(x)))fail('INVALID_REQUEST','Invalid CDP event domains or exclusions.');
      const cdp = Array.isArray(req.cdpEvents) && req.cdpEvents.length > 0 || domains.length > 0;
      if (cdp === !!req.nativeEvent) fail('INVALID_REQUEST','Specify either CDP events or a native event.');
      if (req.tabId !== undefined) target(req.tabId);
      let source, listener;
      const eventBounds = {nodes:maxEventNodes,depth:maxEventDepth,bytes:maxBytes,stringEncoding:'unicode-scalars',scope:'Per-event inert copy, well-formed UTF-16 strings and UTF-8 serialized size; Chrome delivery/allocation is outside these limits.'};
      const overhead = maxEventNodes > 10000 || maxEventDepth > 32 ? 'HIGH OVERHEAD: larger event bounds may increase processing time and memory.' : null;
      const id = crypto.randomUUID(), w = {id, tabId: req.tabId, claimTabId:watchTarget, claimGeneration:req.claimGeneration, maxBytes, eventBounds, overhead, entries: [], bytes: 0, seq: 0, dropped: 0, closed: false, expires: Date.now()+ttlMs, dispose: () => { clearTimeout(w.timer); source.removeListener(listener); if (w.detach) chrome.debugger.onDetach.removeListener(w.detach); }};
      // Copy only bounded inert event data before serialization. Chrome has already
      // delivered the event; these limits cannot bound Chrome's own allocations.
      const copyEvent = value => {
        let nodes = 0, chars = 0;
        const seen = new WeakSet();
        const copy = (v, depth) => {
          if (++nodes > maxEventNodes || depth > maxEventDepth) throw Error('structure');
          if (typeof v === 'string') {
            chars += v.length;
            if (chars > maxBytes) throw Error('size');
            if (unpairedSurrogate.test(v)) throw Error('unpaired-surrogate');
            return v;
          }
          if (v === null || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) return v;
          if (typeof v !== 'object' || seen.has(v)) throw Error('unsupported');
          seen.add(v);
          const array = Array.isArray(v), proto = Object.getPrototypeOf(v);
          if (!array && proto !== Object.prototype && proto !== null) throw Error('unsupported');
          const out = array ? [] : Object.create(null);
          if (array && v.length > maxEventNodes) throw Error('structure');
          let count = 0;
          for (const key in v) {
            if (!Object.prototype.hasOwnProperty.call(v,key)) continue;
            if (++count > maxEventNodes || (chars += key.length) > maxBytes) throw Error('structure');
            if (unpairedSurrogate.test(key)) throw Error('unpaired-surrogate');
            const d = Object.getOwnPropertyDescriptor(v,key);
            if (!d || !('value' in d)) throw Error('accessor');
            if (array && !/^(0|[1-9][0-9]*)$/.test(key)) throw Error('unsupported');
            if (d.value === undefined) { if (array) Object.defineProperty(out,key,{value:null,enumerable:true,writable:true,configurable:true}); continue; }
            Object.defineProperty(out,key,{value:copy(d.value,depth+1),enumerable:true,writable:true,configurable:true});
          }
          if (array) out.length = v.length;
          seen.delete(v);
          return out;
        };
        return copy(value,0);
      };
      const push = (method, params, extra) => {
        if (w.closed) return;
        const seq = ++w.seq;
        let item, bytes;
        try { item = copyEvent({seq, at: Date.now(), method, params, ...extra}); const serialized = JSON.stringify(item); bytes = new TextEncoder().encode(serialized).length; } catch { w.dropped++; w.rejected = (w.rejected || 0) + 1; return; }
        if (bytes > maxBytes) { w.dropped++; w.rejected = (w.rejected || 0) + 1; return; }
        while (w.entries.length >= capacity || w.bytes + bytes > maxBytes) { const old = w.entries.shift(); w.bytes -= old.bytes; w.dropped++; }
        w.entries.push({item, bytes}); w.bytes += bytes;
      };
      if (cdp) {
        target(req.tabId);
        const events=req.cdpEvents??[];if (!Array.isArray(events)||events.length>256||events.some(x => typeof x !== 'string' || !/^[A-Za-z][\w]*\.[A-Za-z][\w]*$/.test(x))) fail('INVALID_REQUEST','Invalid CDP event name.');
        source = chrome.debugger.onEvent;
        listener = (from, method, params) => { if (from.tabId === req.tabId && (!req.rootOnly || from.sessionId === undefined) && (req.childSession === undefined || from.sessionId === req.childSession) && !exclude.includes(method) && (events.includes(method)||domains.some(d=>method.startsWith(d+'.')))) push(method, params, {source: {tabId: from.tabId, ...(from.sessionId ? {sessionId: from.sessionId} : {})}}); };
        w.detach = from => { if (from.tabId === req.tabId) close(w); };
        chrome.debugger.onDetach.addListener(w.detach);
      } else {
        source = resolve(req.nativeEvent, true).value;
        const mappings = {'tabs.onUpdated': 0, 'tabs.onRemoved': 0, 'tabs.onActivated': 'tabId', 'tabs.onCreated': 'id', 'tabs.onAttached': 0, 'tabs.onDetached': 0, 'tabs.onMoved': 0, 'tabs.onReplaced': 0};
        const mapping = mappings[req.nativeEvent];
        if (req.tabId === undefined && req.scope !== 'profile') fail('SCOPE_REQUIRED','Unfiltered native events require explicit profile scope.');
        if (req.tabId !== undefined && mapping === undefined) fail('SCOPE_UNAVAILABLE','This native event cannot be safely filtered to a tab.');
        listener = (...args) => { const eventTab = typeof mapping === 'number' ? args[mapping] : args[0]?.[mapping]; if (req.tabId === undefined || eventTab === req.tabId || (req.nativeEvent === 'tabs.onReplaced' && args[1] === req.tabId)) push(req.nativeEvent, args); };
      }
      try { source.addListener(listener); } catch (e) { if (w.detach) chrome.debugger.onDetach.removeListener(w.detach); throw e; } w.timer = setTimeout(() => close(w), ttlMs); state.watches.set(id, w);
      result = {handle: {id, generation: state.generation, connectionDocument: req.connectionDocument,...(watchTarget===undefined?{}:{claimTabId:watchTarget,claimGeneration:w.claimGeneration})}, expiresAt: w.expires, capacity, maxBytes, eventBounds, ...(overhead ? {warning:overhead} : {})};
    } else if (req.action === 'watch.read' || req.action === 'watch.close') {
      const w = handle();
      if (!w) result = {closed: true, reset: true, entries: [], dropped: 0};
      else if (req.action === 'watch.close') { close(w); result = {closed: true, reset: false, dropped: w.dropped}; }
      else {
        const after = req.after ?? 0, limit = req.limit ?? 128;
        if (!isInt(after) || after > w.seq || !Number.isInteger(limit) || limit < 1 || limit > 10000) fail('INVALID_REQUEST','Invalid cursor or limit for this watcher generation.');
        const checkedThrough=w.unicodeCheckedThrough??0;
        if(w.eventBounds?.stringEncoding!=='unicode-scalars'&&checkedThrough<w.seq){
          // An already-open watcher can still hold, or receive, events copied by
          // older code. Its retained data has already passed inert-copy bounds.
          const invalidString = value => typeof value==='string'?unpairedSurrogate.test(value):
            value!==null&&typeof value==='object'&&Object.keys(value).some(key=>unpairedSurrogate.test(key)||invalidString(value[key]));
          w.entries=w.entries.filter(({item,bytes})=>{
            if(item.seq<=checkedThrough||!invalidString(item))return true;
            w.bytes-=bytes;
            w.dropped++;
            w.rejected=(w.rejected||0)+1;
            return false;
          });
          w.unicodeCheckedThrough=w.seq;
        }
        const available = w.entries.filter(x => x.item.seq > after), selected = available.slice(0,limit).map(x => x.item);
        result = {entries: selected, cursor: selected.at(-1)?.seq ?? after, next: available.length > selected.length, dropped: w.dropped, rejected: w.rejected || 0, eventBounds: w.eventBounds ?? {state:'unknown',scope:'Watch created before event bounds reporting; no retroactive guard is claimed.'}, ...(w.overhead ? {warning:w.overhead} : {}), coverage: 'Events may be dropped by retention or bounded inert-data validation; Chrome-side delivery/allocation is outside these limits.', closed: w.closed, reset: false, truncated: available.length > selected.length, tabId: w.tabId};
      }
    } else if (req.action === 'runtime.close') {
      for (const w of state.watches.values()) close(w); state.watches.clear(); state.generation = crypto.randomUUID(); result = {closed: true};
    } else fail('INVALID_ACTION','Unknown browser runtime action.');
    return {ok: true, result, warnings};
  } catch (e) {
    // Classify only explicit browser wording; do not disclose raw URLs/parameters
    // or infer why a debugger became detached.
    const message=String(e?.message||'');
    const known=/debugger is not attached/i.test(message)?{code:'DEBUGGER_NOT_ATTACHED',message:'Chrome reports that the debugger is not attached to this target; cause unknown.'}:
      /no tab with (?:given )?id|target (?:was )?closed/i.test(message)?{code:'TARGET_UNAVAILABLE',message:'Chrome reports that the requested target is unavailable.'}:null;
    return {ok: false, error: e?.[marker] ? {code:e.code,message:e.message,
      ...(['CDP_SCOPE_UNAVAILABLE','METHOD_RESTRICTED','TARGET_DENIED'].includes(e.code)?{dispatch:'not-attempted',effectUnknown:false}:{}),
      ...(e.code==='CDP_RESPONSE_LIMIT'?{dispatch:'attempted-effect-unknown',effectUnknown:true}:{}),
      ...(e.warnings?{warnings:e.warnings}:{})} : known || {code:'CHROME_ERROR',message:'Chrome rejected the operation or it failed. Inspect permissions and parameters.'}};
  }
}




