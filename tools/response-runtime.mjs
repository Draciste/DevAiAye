export async function responseRuntime(req) {
  const marker = Symbol();
  const fail = (code, message) => { const e = new Error(message); e.code = code; e[marker] = true; throw e; };
  try {
    if (!req || req.protocol !== 2 || typeof req.connectionDocument !== 'string' || !req.connectionDocument) fail('INVALID_REQUEST','Protocol 2 and a connection document are required.');
    const self = await chrome.tabs.getCurrent();
    const contexts = await chrome.runtime.getContexts({contextTypes:['TAB'],documentIds:[req.connectionDocument]});
    if (!self || !contexts.some(c => c.documentId === req.connectionDocument && c.tabId === self.id)) fail('CONTEXT_MISMATCH','The connection document does not match this tab.');
    const status = await chrome.runtime.sendMessage({type:'getConnectionStatus'});
    const matches = (status?.connections || []).filter(c => Array.isArray(c.connectedTabIds) && c.connectedTabIds.includes(self.id));
    const own = matches.length === 1 ? matches[0] : null;
    if (!own) fail('CONNECTION_CLOSED','The connection is no longer active.');
    const allowed = id => Number.isInteger(id) && id !== self.id && own.connectedTabIds.includes(id);
    let state = globalThis.__devaiayeResponseV2;
    if (!state || state.connectionDocument !== req.connectionDocument) {
      if (state?.watches) for (const w of state.watches.values()) try { w.dispose(); } catch {}
      state = globalThis.__devaiayeResponseV2 = {connectionDocument:req.connectionDocument,generation:crypto.randomUUID(),watches:new Map()};
    }
    const stop = w => { if (!w.closed) { w.closed = true; w.dispose(); w.entries = []; w.bytes = 0; w.pending = []; w.pendingBytes = 0; } };
    for (const w of state.watches.values()) if (!w.closed && (Date.now() >= w.expires || !allowed(w.tabId))) { w.failure ||= 'WATCH_CLOSED'; stop(w); }
    let result; const warnings = [];
    if (req.action === 'response.open') {
      const mode = req.mode ?? 'stream';
      if (!['stream','buffered'].includes(mode)) fail('INVALID_REQUEST','Response mode must be stream or buffered.');
      warnings.push(mode === 'buffered' ? 'HIGH MEMORY: Chrome may buffer the entire response before the configured queue limit can be enforced; review the URL and expected response size.' : 'HIGH OVERHEAD: response streaming can transfer and retain large amounts of network data; review the exact URL and buffer limit.');
      if (req.acknowledgeWarnings !== true) fail('WARNING_ACK_REQUIRED',warnings[0]);
      if(req.diagnosticDetail!==undefined&&typeof req.diagnosticDetail!=='boolean')fail('INVALID_REQUEST','Diagnostic detail must be boolean.');
      if (typeof req.correlationId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.correlationId)) fail('INVALID_REQUEST','A UUID correlation ID is required.');
      if (!allowed(req.tabId)) fail('TARGET_DENIED','Target tab is not in this connection or is its connection tab.');
      if (state.watches.size >= 4) for (const [id,w] of state.watches) if (w.closed) state.watches.delete(id);
      if (state.watches.size >= 4) fail('WATCH_LIMIT','At most four response watches are allowed.');
      const maxBytes = req.maxBytes ?? 4194304, ttlMs = req.ttlMs ?? 900000;
      if (!Number.isInteger(maxBytes) || maxBytes < 1 || maxBytes > 16777216 || !Number.isInteger(ttlMs) || ttlMs < 1 || ttlMs > 86400000) fail('INVALID_REQUEST','Invalid response bounds.');
      let expected;
      try { expected = new URL(req.url); } catch { fail('INVALID_REQUEST','An absolute response URL is required.'); }
      if (!['http:','https:'].includes(expected.protocol) || expected.username || expected.password || expected.hash) fail('INVALID_REQUEST','The response URL must be an HTTP(S) URL without credentials or fragment.');
      if ([...state.watches.values()].some(w => !w.closed && w.tabId === req.tabId && w.url === expected.href)) fail('DUPLICATE_WATCH','An active watch already targets this tab and URL.');
      const tab = await chrome.tabs.get(req.tabId);
      let origin; try { origin = new URL(tab.url).origin; } catch { fail('TARGET_UNAVAILABLE','The tab URL is unavailable.'); }
      if (expected.origin !== origin) fail('ORIGIN_DENIED','The URL must have the same origin as the connected tab.');
      const generation=state.generation;
      const frame = await chrome.debugger.sendCommand({tabId:req.tabId},'Page.getFrameTree',{});
      if(globalThis.__devaiayeResponseV2!==state||state.generation!==generation||!allowed(req.tabId))fail('TARGET_UNAVAILABLE','Response target or generation changed during setup.');
      if(state.watches.size>=4)for(const [key,w] of state.watches)if(w.closed)state.watches.delete(key);
      if(state.watches.size>=4)fail('WATCH_LIMIT','At most four response watches are allowed.');
      const rootFrame = frame?.frameTree?.frame?.id;
      if (!rootFrame) fail('TARGET_UNAVAILABLE','The root frame could not be identified.');
      if ([...state.watches.values()].some(w => !w.closed && w.tabId === req.tabId && w.url === expected.href)) fail('DUPLICATE_WATCH','An active watch already targets this tab and URL.');
      const id = crypto.randomUUID();
      const w = {id,tabId:req.tabId,url:expected.href,mode,representation:mode === 'stream' ? {type:'cdp-stream',conversion:'base64 decoded',wireBytes:false} : null,maxBytes,expires:Date.now()+ttlMs,entries:[],bytes:0,seq:0,ack:0,requestId:null,enableResolved:false,finished:false,closed:false,failure:null,pending:[],pendingBytes:0,dispose:() => {clearTimeout(w.timer); chrome.debugger.onEvent.removeListener(listener); chrome.debugger.onDetach.removeListener(detach);}};
      const failWatch = (code,cause) => { if(req.diagnosticDetail&&cause){const raw=typeof cause.message==='string'?cause.message:'Native command failed';let end=Math.min(raw.length,1000);if(end>0&&end<raw.length&&raw.charCodeAt(end-1)>=0xd800&&raw.charCodeAt(end-1)<=0xdbff&&raw.charCodeAt(end)>=0xdc00&&raw.charCodeAt(end)<=0xdfff)end--;const prefix=raw.slice(0,end),message=prefix.toWellFormed();w.nativeFailure={message,sanitized:prefix!==message,truncated:raw.length>end,...(typeof cause.code==='number'&&Number.isFinite(cause.code)?{code:cause.code}:{})};}w.failure = code; stop(w); };
      const bytesOf = data => { if (typeof data !== 'string') return -1; if (data.length > Math.ceil(w.maxBytes / 3) * 4) return w.maxBytes + 1; try { return atob(data).length; } catch { return -1; } };
      const maxChunks = 10000;
      const add = data => { if (w.entries.length + w.pending.length >= maxChunks) return failWatch('CHUNK_LIMIT'); const bytes = bytesOf(data); if (bytes < 0) return failWatch('INVALID_STREAM_DATA'); if (!bytes) return; if (w.bytes + w.pendingBytes + bytes > w.maxBytes) return failWatch('BUFFER_OVERFLOW'); w.entries.push({seq:++w.seq,data,bytes}); w.bytes += bytes; };
      const listener = (source, method, params) => {
        if (w.closed || source.tabId !== req.tabId || source.sessionId) return;
        if (method === 'Network.requestWillBeSent') {
          if (params?.requestId === w.requestId && params?.redirectResponse) return failWatch('AMBIGUOUS_RESPONSE');
          if (params?.frameId !== rootFrame || params?.request?.url !== expected.href || params?.request?.method !== 'GET') return;
          let header, headerCount = 0; const headers = params?.request?.headers || {}; for (const name in headers) { if (!Object.prototype.hasOwnProperty.call(headers,name)) continue; if (++headerCount > 256) return failWatch('HEADER_LIMIT'); if (name.toLowerCase() === 'x-devaiaye-request-id') { const d = Object.getOwnPropertyDescriptor(headers,name); if (!d || !('value' in d)) return failWatch('INVALID_HEADERS'); header = d.value; break; } }
          if (header !== req.correlationId) return;
          if (typeof params.requestId !== 'string' || !params.requestId) return failWatch('INVALID_REQUEST_ID');
          if (w.requestId !== null) return failWatch('AMBIGUOUS_RESPONSE');
          w.requestId = params.requestId;
        } else if (method === 'Network.responseReceived' && params?.requestId === w.requestId && w.requestId !== null) {
          if (params?.frameId !== rootFrame || params?.response?.url !== expected.href || w.responseSeen) return failWatch('AMBIGUOUS_RESPONSE');
          w.responseSeen = true;
          if (w.mode === 'buffered') return;
          let promise;
          try { promise = chrome.debugger.sendCommand({tabId:req.tabId},'Network.streamResourceContent',{requestId:w.requestId}); } catch(e) { return failWatch('STREAM_FAILED',e); }
          Promise.resolve(promise).then(stream => {
            if (w.closed) return;
            const prefix = stream?.bufferedData || '';
            const pending = w.pending; w.pending = []; w.pendingBytes = 0;
            add(prefix);
            for (const data of pending) { if (w.closed) break; add(data); }
            if (!w.closed) w.enableResolved = true;
          }, e => { if (!w.closed) failWatch('STREAM_FAILED',e); });
        } else if (params?.requestId === w.requestId && w.requestId !== null) {
          if (method === 'Network.dataReceived' && params.data !== undefined) {
            if (w.mode === 'buffered') return;
            if (w.enableResolved) add(params.data);
            else { if (w.entries.length + w.pending.length >= maxChunks) return failWatch('CHUNK_LIMIT'); const bytes = bytesOf(params.data); if (bytes < 0) return failWatch('INVALID_STREAM_DATA'); if (w.bytes + w.pendingBytes + bytes > w.maxBytes) return failWatch('BUFFER_OVERFLOW'); if (!bytes) return; w.pending.push(params.data); w.pendingBytes += bytes; }
          } else if (method === 'Network.loadingFinished') {
            w.finished = true;
            if (w.mode === 'buffered') {
              if (!w.responseSeen || w.bodyRequested) return failWatch('BODY_UNAVAILABLE');
              w.bodyRequested = true;
              let bodyPromise;
              try { bodyPromise = chrome.debugger.sendCommand({tabId:req.tabId},'Network.getResponseBody',{requestId:w.requestId}); } catch { return failWatch('BODY_FETCH_FAILED'); }
              Promise.resolve(bodyPromise).then(body => {
                if (w.closed) return;
                if (typeof body?.body !== 'string' || typeof body.base64Encoded !== 'boolean') return failWatch('INVALID_BODY_DATA');
                w.representation = body.base64Encoded ? {type:'cdp-base64-body',conversion:'base64 decoded',wireBytes:false} : {type:'cdp-text-body',conversion:'UTF-8 re-encoded',wireBytes:false};
                let data = body.body;
                if (!body.base64Encoded) {
                  if (data.length > w.maxBytes) return failWatch('BUFFER_OVERFLOW');
                  const bytes = new TextEncoder().encode(data);
                  if (bytes.length > w.maxBytes) return failWatch('BUFFER_OVERFLOW');
                  let binary = '';
                  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i,i+32768));
                  data = btoa(binary);
                }
                add(data);
                if (!w.closed) w.enableResolved = true;
              }, () => { if (!w.closed) failWatch('BODY_FETCH_FAILED'); });
            }
          }
          else if (method === 'Network.loadingFailed') failWatch('LOADING_FAILED');
        }
      };
      const detach = source => { if (!w.closed && source.tabId === req.tabId) failWatch('DEBUGGER_DETACHED'); };
      chrome.debugger.onEvent.addListener(listener);
      try { chrome.debugger.onDetach.addListener(detach); } catch (e) { chrome.debugger.onEvent.removeListener(listener); throw e; }
      w.timer = setTimeout(() => { w.failure ||= 'WATCH_EXPIRED'; stop(w); },ttlMs);
      state.watches.set(id,w);
      try { await chrome.debugger.sendCommand({tabId:req.tabId},'Network.enable',{}); } catch { failWatch('NETWORK_ENABLE_FAILED'); fail('NETWORK_ENABLE_FAILED','Chrome could not enable network events.'); }
      // Enabling the domain is asynchronous: detach/expiry may already have disposed this watch.
      if (!w.closed && Date.now() >= w.expires) failWatch('WATCH_EXPIRED');
      if (w.closed || w.failure) fail(w.failure || 'WATCH_CLOSED','Response observation ended before it became ready; no fetch was dispatched.');
      result = {handle:{id,generation:state.generation,connectionDocument:req.connectionDocument,tabId:req.tabId},expiresAt:w.expires,maxBytes,mode};
    } else if (req.action === 'response.read' || req.action === 'response.check' || req.action === 'response.close') {
      const h = req.handle;
      if (!h || h.connectionDocument !== req.connectionDocument || h.generation !== state.generation) result = {closed:true,reset:true};
      else {
        const w = state.watches.get(h.id);
        if (!w) fail('UNKNOWN_HANDLE','The response handle is unknown.');
        if (req.action === 'response.check') {
          if (w.closed || w.failure) fail(w.failure || 'WATCH_CLOSED','Response observation is no longer ready; no fetch should be dispatched.');
          result = {ready:true,expiresAt:w.expires};
        } else if (req.action === 'response.close') { stop(w); result = {closed:true,reset:false,failure:w.failure}; }
        else {
          const after = req.after ?? w.ack, ack = req.ack ?? w.ack, limit = req.limit ?? 128;
          if (!Number.isInteger(after) || after < 0 || !Number.isInteger(ack) || ack < w.ack || ack > w.seq || !Number.isInteger(limit) || limit < 1 || limit > 10000) fail('INVALID_CURSOR','Invalid response cursor or acknowledgement.');
          w.ack = ack;
          while (w.entries.length && w.entries[0].seq <= ack) w.bytes -= w.entries.shift().bytes;
          const available = w.entries.filter(e => e.seq > after), entries = available.slice(0,limit).map(({seq,data}) => ({seq,data}));
          result = {representation:w.representation,entries,cursor:entries.at(-1)?.seq ?? after,next:available.length > entries.length,ack:w.ack,bufferedBytes:w.bytes,chunkLimit:10000,complete:!w.failure && w.enableResolved && w.finished,closed:w.closed,reset:false,failure:w.failure,stage:w.failure === 'STREAM_FAILED' ? 'stream-enable' : null,loadingFinishedObserved:w.finished,...(req.diagnosticDetail||w.nativeFailure?{nativeFailure:w.nativeFailure??null}:{})};
        }
      }
    } else if (req.action === 'runtime.close') {
      for (const w of state.watches.values()) stop(w); state.watches.clear(); state.generation = crypto.randomUUID(); result = {closed:true};
    } else fail('INVALID_ACTION','Unknown response runtime action.');
    return {ok:true,result,warnings};
  } catch (e) { return {ok:false,error:{code:e?.[marker] ? e.code : 'CHROME_ERROR',message:e?.[marker] ? e.message : 'Chrome rejected the operation or it failed. Inspect permissions and parameters.'}}; }
}


