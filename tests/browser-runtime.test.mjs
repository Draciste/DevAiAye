import test from 'node:test';
import assert from 'node:assert/strict';
import { browserRuntime } from '../tools/browser-runtime.mjs';
import { welcomeLifecycleRuntime } from '../tools/welcome-lifecycle.mjs';
import { createContext, runInContext } from 'node:vm';


const event = () => { const listeners = new Set(); return {addListener: f => listeners.add(f), removeListener: f => listeners.delete(f), emit: (...a) => { for (const f of [...listeners]) f(...a); }, get size() { return listeners.size; }}; };
function setup() {
  delete globalThis.__devaiayeV2;
  const onEvent = event(), onDetach = event(), onUpdated = event();
  const calls = [];
  globalThis.chrome = {
    tabs: {getCurrent: async () => ({id: 1}), onUpdated, get: async id => ({id}), query: async () => [], update: async (id, options) => ({id, ...options})},
    runtime: {getContexts: async () => [{documentId:'doc',tabId:1}], sendMessage: async () => ({connections:[{connectedTabIds:[1,2]}]}), getManifest: () => ({permissions:['tabs']}), lastError: null},
    permissions: {getAll: async () => ({permissions:['tabs']})},
    debugger: {onEvent, onDetach, sendCommand: async (...args) => { calls.push(args); return {sent:true}; }},
    sample: {once: (...args) => { calls.push(args); args.at(-1)('done'); }, promise: async (...args) => { calls.push(args); return 'done'; }}
  };
  const run = params => browserRuntime({protocol:2,connectionDocument:'doc',...params});
  return {run,onEvent,onDetach,onUpdated,calls};
}

test('context, connection target, safe resolution, availability', async () => {
  const {run} = setup();
  assert.equal((await browserRuntime({protocol:2,connectionDocument:'wrong',action:'runtime.close'})).error.code,'CONTEXT_MISMATCH');
  assert.equal((await run({action:'cdp.send',tabId:3,method:'Page.enable'})).error.code,'TARGET_DENIED');
  assert.equal((await run({action:'cdp.send',tabId:1,method:'Page.enable'})).error.code,'TARGET_DENIED');
  assert.equal((await run({action:'native.call',method:'tabs.__proto__',args:[]})).error.code,'INVALID_METHOD');
  assert.equal((await run({action:'native.call',method:'tabs.notHere',args:[]})).error.code,'API_UNAVAILABLE');
  const d = await run({action:'native.describe',method:'tabs.notHere'}); assert.equal(d.result.present,false); assert.deepEqual(d.result.granted.permissions,['tabs']);
});

test('warning guard occurs before dispatch and callback/promise each run once', async () => {
  const {run,calls} = setup();
  const denied = await run({action:'cdp.send',tabId:2,method:'Fetch.enable'});
  assert.equal(denied.error.code,'WARNING_ACK_REQUIRED'); assert.equal(calls.length,0);
  const accepted = await run({action:'cdp.send',tabId:2,method:'Fetch.enable',acknowledgeWarnings:true});
  assert.equal(accepted.ok,true); assert.equal(accepted.warnings.length,1); assert.equal(calls.length,1);
  assert.equal((await run({action:'native.call',method:'sample.once',mode:'callback',args:[9]})).result,'done');
  assert.equal((await run({action:'native.call',method:'sample.promise',mode:'promise',args:[9]})).result,'done');
  assert.equal(calls.length,3);
  assert.equal((await run({action:'native.call',method:'sample.promise',args:[]})).error.code,'MODE_REQUIRED'); assert.equal(calls.length,3);
});

test('narrow native scope is checked before invoking the provider', async () => {
  const {run,calls}=setup();
  let scope='per-origin';
  chrome.tabs.getZoomSettings=async()=>({scope});
  chrome.tabs.setZoom=async (...args)=>{calls.push(args);};
  const zoom=(...args)=>run({action:'native.call',method:'tabs.setZoom',args});
  assert.equal((await zoom(2,1.25)).error.code,'METHOD_RESTRICTED');
  assert.equal((await zoom(1.25)).error.code,'TARGET_DENIED');
  const trace=await run({action:'cdp.send',tabId:2,method:'Tracing.getCategories'});
  assert.equal(trace.error.code,'CDP_SCOPE_UNAVAILABLE');
  assert.equal(trace.error.dispatch,'not-attempted');
  assert.deepEqual(calls,[]);
  scope='per-tab';
  assert.equal((await zoom(2,1.25)).ok,true);
  assert.equal((await run({action:'cdp.send',tabId:2,method:'Page.getFrameTree'})).ok,true);
  assert.equal(calls.length,2);
});

test('Chrome response quotas apply before transport and compact DOM omits raw data',async()=>{
  const {run}=setup();
  const data={documents:[{nodes:{nodeName:[1,2]}}],strings:['x'.repeat(8191)+'🐎']};
  chrome.debugger.sendCommand=async()=>data;
  const read=options=>run({action:'cdp.send',tabId:2,method:'DOMSnapshot.captureSnapshot',...options});
  const limit=Buffer.byteLength(JSON.stringify(data));
  assert.deepEqual((await read({maxPayloadBytes:limit})).result,data);
  assert.equal((await read({maxPayloadBytes:limit-1})).error.code,'CDP_RESPONSE_LIMIT');
  assert.deepEqual((await read({responseShape:'dom-summary',maxPayloadBytes:256})).result,
   {summary:{documents:1,strings:1,nodes:2,layoutBoxes:0}});
});

test('ring loss, cursor, detach, stale generation and cleanup', async () => {
  const {run,onEvent,onDetach,onUpdated} = setup();
  const claim={watchClaimTabId:2,claimGeneration:'fixture'};
  const opened = await run({action:'watch.open',tabId:2,...claim,cdpEvents:['Page.downloadProgress'],capacity:2,ttlMs:10000});
  const handle = opened.result.handle;
  onEvent.emit({tabId:3},'Page.downloadProgress',{n:0});
  for (let n=1;n<=3;n++) onEvent.emit({tabId:2},'Page.downloadProgress',{n});
  const read = await run({action:'watch.read',handle,...claim,limit:1});
  assert.equal(read.result.tabId,2); assert.equal(read.result.dropped,1); assert.equal(read.result.entries[0].seq,2); assert.equal(read.result.next,true);
  onDetach.emit({tabId:2}); assert.equal(globalThis.__devaiayeV2.watches.get(handle.id).bytes,0); assert.equal(globalThis.__devaiayeV2.watches.get(handle.id).entries.length,0); assert.equal(onEvent.size,0); assert.equal((await run({action:'watch.read',handle,...claim})).result.closed,true);
  assert.equal((await run({action:'watch.open',nativeEvent:'tabs.onUpdated'})).error.code,'SCOPE_REQUIRED');
  const native = await run({action:'watch.open',nativeEvent:'tabs.onUpdated',tabId:2,...claim});
  onUpdated.emit(3,{status:'x'}); onUpdated.emit(2,{status:'y'});
  assert.equal((await run({action:'watch.read',handle:native.result.handle,...claim})).result.entries.length,1);
  await run({action:'runtime.close'}); assert.equal(onUpdated.size,0);
  assert.equal((await run({action:'watch.read',handle})).result.reset,true);
});

test('claim rotation retires CDP and claim-scoped profile watches; independent profile watch survives',async()=>{
 const {run,onEvent,onUpdated}=setup();
 const original={watchClaimTabId:2,claimGeneration:'first'}, current={...original,claimGeneration:'second'};
 const arm=async request=>(await run({action:'watch.open',...request,ttlMs:2000})).result.handle;
 const old=await arm({...original,tabId:2,cdpEvents:['Page.loadEventFired']});
 const scoped=await arm({...original,scope:'profile',nativeEvent:'tabs.onUpdated'});
 const profile=await arm({scope:'profile',nativeEvent:'tabs.onUpdated'});
 try{
  onEvent.emit({tabId:2},'Page.loadEventFired',{timestamp:1});
  assert.equal((await run({action:'watch.read',...original,handle:old})).result.entries.length,1);
  const newWatch=await arm({...current,tabId:2,cdpEvents:['Page.loadEventFired']});
  for(const handle of [old,scoped]){
   const copied={...handle,claimGeneration:current.claimGeneration};
   assert.equal((await run({action:'watch.read',...current,handle:copied})).error.code,'STALE_WATCH_HANDLE');
   assert.equal((await run({action:'watch.close',handle})).error.code,'STALE_WATCH_HANDLE');
  }
  assert.equal(onEvent.size,1);assert.equal(onUpdated.size,1);
  onEvent.emit({tabId:2},'Page.loadEventFired',{timestamp:2});
  onUpdated.emit(2,{status:'complete'});
  assert.equal((await run({action:'watch.read',...current,handle:newWatch})).result.entries.length,1);
  assert.equal((await run({action:'watch.read',handle:profile})).result.entries.length,1);
 }finally{await run({action:'runtime.close'});}
});

test('Chrome error text is redacted even when error has a string code', async () => {
  const {run} = setup(); chrome.sample.promise = async () => { const e = new Error('sensitive value'); e.code = 'SENSITIVE'; throw e; };
  const out = await run({action:'native.call',method:'sample.promise',mode:'promise'});
  assert.equal(out.error.code,'CHROME_ERROR'); assert.equal(JSON.stringify(out).includes('sensitive value'),false);
});

test('curly apostrophe is valid UTF8 and classifies missing command without exposing text',async()=>{
 const {run}=setup();chrome.debugger.sendCommand=async()=>{throw Error('Command wasn’t found')};
 const r=await run({action:'cdp.send',tabId:2,method:'Example.test',diagnosticDetail:true,acknowledgeDiagnosticDetails:true});assert.equal(r.error.diagnostic.category,'method-not-found');
 const {readFile}=await import('node:fs/promises');
 const bytes=await readFile(new URL('../tools/browser-runtime.mjs',import.meta.url));new TextDecoder('utf-8',{fatal:true}).decode(bytes);
});

test('historical creation cap is explicit and cleanup never resurrects old creation IDs',async()=>{
 const {run}=setup();let next=2,ids=[1];const tabs=new Map([[1,{id:1,groupId:7,windowId:1}]]);
 Object.assign(chrome.tabs,{getCurrent:async()=>tabs.get(1),get:async id=>tabs.get(id),create:async()=>{const t={id:next++,groupId:-1};tabs.set(t.id,t);return t;},group:async({tabIds})=>{for(const id of tabIds){tabs.get(id).groupId=7;ids.push(id);}},remove:async id=>{tabs.delete(id);ids=ids.filter(x=>x!==id);}});
 chrome.runtime.sendMessage=async()=>({connections:[{connectedTabIds:ids}]});
 for(let i=0;i<128;i++){const created=await run({action:'tab.create',creationId:'c'+i});assert.equal(created.ok,true);assert.equal((await run({action:'tab.closeCreated',creationId:'c'+i,tabId:created.result.tabId})).ok,true);}
 assert.equal(tabs.size,1);await run({action:'runtime.close'});
 const extra=await run({action:'tab.create',creationId:'extra'});assert.equal(extra.error.code,'CREATION_LIMIT');assert.match(extra.error.message,/no new tab dispatched/);
 const old=await run({action:'tab.create',creationId:'c0'});assert.equal(old.result.reused,true);assert.equal(old.result.state,'closed');assert.equal(tabs.size,1);
});

test('native close reconciles the recorded ID against an unfiltered inventory without replaying removal', async () => {
  const { run } = setup();
  const owned = { id: 2, groupId: 7 };
  let inventory = [owned];
  const removals = [], queries = [];
  Object.assign(chrome.tabs, {
    getCurrent: async () => ({ id: 1, groupId: 7, windowId: 4 }),
    create: async () => owned, group: async () => 7, get: async () => owned,
    remove: async id => { removals.push(id); },
    query: async filter => {
      queries.push(filter);
      if (inventory instanceof Error) throw inventory;
      return inventory;
    },
  });
  const request = { creationId: 'native-fixture', tabId: owned.id };
  assert.equal((await run({ action: 'tab.create', ...request })).result.state, 'enrolled');
  const close = await run({ action: 'tab.closeCreated', ...request, verifyAbsent: true });
  assert.equal(close.result.closeRequest, 'accepted');
  assert.equal(close.result.verification.state, 'present');
  for (const [rows, expected] of [
    [new Error('unavailable'), 'unknown'], [null, 'unknown'], [[{ id: 8 }, {}], 'unknown'],
    [[{}, { id: owned.id }], 'present'], [[{ id: 8 }], 'absent-observed'], [[], 'absent-observed'],
  ]) {
    inventory = rows;
    const { result } = await run({ action: 'tab.verifyCreatedClosed', ...request });
    assert.equal(result.verification.state, expected);
    assert.equal(result.verification.tabId, owned.id);
    assert.equal(result.dispatch, 'none');
  }
  assert.deepEqual(removals, [owned.id]);
  assert.deepEqual(queries, Array.from({ length: 7 }, () => ({})));
});

test('welcome cleanup waits for disconnection and preserves tabs with incomplete ownership evidence', async () => {
  for (const scenario of ['disconnected', 'other-session', 'unknown-membership', 'unknown-tab-id', 'unknown-status', 'unknown-response', 'document-changed', 'document-changed-during-status', 'owner-changed', 'expired']) {
    const timers = [], removed = [];
    let documentId = 'original', now = 0, connections = [{ connectedTabIds: [11] }];
    let changeDuringStatus = false;
    const context = createContext({
      performance: { now: () => now }, setTimeout: fn => timers.push(fn),
      chrome: {
        tabs: { getCurrent: async () => ({ id: 11 }), remove: async id => { removed.push(id); } },
        runtime: {
          getContexts: async () => [{ documentId }],
          sendMessage: async () => {
            if (changeDuringStatus) documentId = 'replacement';
            if (connections instanceof Error) throw connections;
            return { connections };
          },
        },
      },
    });
    const invoke = runInContext('(' + welcomeLifecycleRuntime.toString() + ')', context);
    const record = { kind: 'welcome-owner', session: 'own', nonce: 'one', tabId: 11, connectionDocument: 'original' };
    await invoke({ action: 'enroll', record });
    await assert.rejects(invoke({ action: 'schedule', record: { ...record, nonce: 'other' } }), /owner/);
    const receipt = await invoke({ action: 'schedule', record });
    assert.equal(receipt.verifiedClosed, false);
    await timers.shift()();
    assert.deepEqual(removed, [], scenario);
    connections = [];
    if (scenario === 'other-session') connections = [{ connectedTabIds: [9] }];
    if (scenario === 'unknown-membership') connections = [{ connectedTabIds: [9] }, {}];
    if (scenario === 'unknown-tab-id') connections = [{ connectedTabIds: [null] }];
    if (scenario === 'unknown-status') connections = undefined;
    if (scenario === 'unknown-response') connections = Error('not ready');
    if (scenario === 'document-changed') documentId = 'replacement';
    if (scenario === 'document-changed-during-status') changeDuringStatus = true;
    if (scenario === 'owner-changed') {
      runInContext('delete globalThis.__devaiayeWelcomeOwnership045', context);
      await assert.rejects(invoke({ action: 'inspect', record }), /owner/);
    }
    if (scenario === 'expired') now = receipt.maxWaitMs;
    await timers.shift()();
    assert.deepEqual(removed, ['disconnected','other-session'].includes(scenario) ? [11] : [], scenario);
    if (scenario.startsWith('unknown-')) {
      connections = [];
      await timers.shift()();
      assert.deepEqual(removed, [11], 'complete status after ' + scenario);
    }
  }
});

