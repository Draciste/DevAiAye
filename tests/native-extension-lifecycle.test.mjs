import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { welcomeLifecycleRuntime } from '../tools/welcome-lifecycle.mjs';

test('native extension cleanup waits for disconnect and removes only its owned document',
  { skip: process.env.DEVAIAYE_TEST_NATIVE_EXTENSION !== '1', timeout: 35000 }, async t => {
    const root = await mkdtemp(path.join(tmpdir(), 'devaiaye native extension '));
    const extension = path.join(root, 'extension');
    let browser;
    t.after(async () => {
      try { await browser?.close(); }
      finally { await rm(root, { force: true, recursive: true }); }
    });
    await mkdir(extension);
    await writeFile(path.join(extension, 'manifest.json'), JSON.stringify({
      manifest_version: 3, name: 'DevAiAye isolated lifecycle fixture', version: '1.0.0',
      background: { service_worker: 'worker.js' }, permissions: ['tabs', 'storage', 'tabGroups'],
    }));
    await writeFile(path.join(extension, 'worker.js'), `
      chrome.runtime.onMessage.addListener((message, sender, reply) => {
        if (message.type !== 'getConnectionStatus') return;
        chrome.storage.session.get(['connections', 'polls']).then(async data => {
          await chrome.storage.session.set({
            polls: (data.polls ?? 0) + 1,
            sawMalformed: data.connections?.some(connection => connection.connectedTabIds === null) ?? false,
          });
          reply({connections: data.connections});
        });
        return true;
      });
    `);
    await writeFile(path.join(extension, 'test.html'), '<!doctype html><title>Local extension lifecycle fixture</title>');

    const require = createRequire(new URL('../runtime/package.json', import.meta.url));
    const { chromium } = require('playwright-core');
    // Playwright's own Chromium supports the extension flags. A compatible
    // executable can also be supplied explicitly for an offline lab.
    const executablePath = process.env.DEVAIAYE_TEST_NATIVE_CHROMIUM || chromium.executablePath();
    browser = await chromium.launchPersistentContext(path.join(root, 'profile'), {
      executablePath, headless: true, ignoreDefaultArgs: ['--disable-extensions'],
      args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
    });
    const worker = browser.serviceWorkers()[0] ??
      await browser.waitForEvent('serviceworker', { timeout: 10000 });
    const url = new URL('test.html', worker.url()).href;
    const witness = await browser.newPage();
    const welcome = await browser.newPage();
    await Promise.all([witness.goto(url), welcome.goto(url)]);
    const pin = await welcome.evaluate(async () => {
      const { id } = await chrome.tabs.getCurrent();
      const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB'], tabIds: [id] });
      return { tabId: id, connectionDocument: contexts[0].documentId, session: 'native-fixture', nonce: 'owned-marker' };
    });
    const otherId = await witness.evaluate(async tabId => {
      const other = await chrome.tabs.getCurrent();
      await chrome.tabs.group({ tabIds: [tabId, other.id] });
      await chrome.storage.session.set({ connections: [{ connectedTabIds: [tabId] }], polls: 0 });
      return other.id;
    }, pin.tabId);

    await assert.rejects(witness.evaluate(welcomeLifecycleRuntime, { action: 'enroll', record: pin }),
      /Welcome document identity mismatch/);
    assert.equal((await welcome.evaluate(welcomeLifecycleRuntime, { action: 'enroll', record: pin })).state, 'owned');
    const scheduled = await welcome.evaluate(welcomeLifecycleRuntime, { action: 'schedule', record: pin });
    assert.equal(scheduled.verifiedClosed, false);
    await witness.waitForFunction(async () => (await chrome.storage.session.get('polls')).polls >= 1);
    assert.equal(welcome.isClosed(), false);
    // An uncertain or malformed connection state must preserve the same tab.
    await witness.evaluate(async () => chrome.storage.session.set({ connections: [{ connectedTabIds: null }] }));
    await witness.waitForFunction(async () => (await chrome.storage.session.get('sawMalformed')).sawMalformed);
    assert.equal(welcome.isClosed(), false);
    const closed = welcome.waitForEvent('close', { timeout: 12000 });
    await witness.evaluate(async () => chrome.storage.session.set({ connections: [] }));
    await closed;
    const tabs = await witness.evaluate(async () => (await chrome.tabs.query({})).map(tab => tab.id));
    assert.ok(tabs.includes(otherId));
    assert.ok(!tabs.includes(pin.tabId));
  });

import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {extensionPageProvider092 as provider} from '../tools/extension-page-provider092.mjs';
import {closureEvidence070} from '../tools/owned-lifecycle070.mjs';

test('real companion distinguishes Page loss from actual tab removal without closing survivors',
 {skip:process.env.DEVAIAYE_TEST_NATIVE_EXTENSION!=='1',timeout:45000},async t=>{
 const dirs=fileURLToPath(new URL('../tools/tab-witness',import.meta.url));
 const {chromium}=createRequire(new URL('../runtime/package.json',import.meta.url))('playwright-core');
 const ctx=await chromium.launchPersistentContext('',{headless:true,
  executablePath:process.env.DEVAIAYE_TEST_NATIVE_CHROMIUM||chromium.executablePath(),
  ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dirs,'--load-extension='+dirs]});
 t.after(()=>ctx.close());
 const worker=ctx.serviceWorkers()[0]??await ctx.waitForEvent('serviceworker',{timeout:8500});
 const extension=new URL(worker.url()).hostname,control=ctx.pages()[0],binding='a'.repeat(64);
 const op=(action,o={})=>provider(control,{action,binding,witness:{extension,challenge:randomUUID().replaceAll('-',''),marker:randomUUID()},...o});
 assert.ok((await op('bind')).ok);
 for(const lost of [false,true]){
  const creationId=randomUUID();
  const {tabId,tabWitness}=(await op('tab.create',{creationId})).result;
  assert.equal(tabWitness.state,'paired');
  const owned=ctx.pages().at(-1),id=tabWitness.nativeTabId;
  assert.equal(owned.url(),'about:blank');
  // A distinct, unowned native tab has the same URL. Keep its exact ID.
  const twin=await worker.evaluate(async()=> (await chrome.tabs.create({url:'about:blank',active:false})).id);
  assert.notEqual(twin,id);
  const present=()=>worker.evaluate(async id=>!!await chrome.tabs.get(id).catch(()=>null),id);
  assert.ok(await present());
  // Simulate only the provider handoff. The tab, extension and readback are real.
  if(lost)ctx[Symbol.for('DevAiAye.extension-page-provider092')].creations.get(creationId).page={isClosed:()=>true};
  const r=(await op('tab.closeCreated',{tabId,creationId,verifyAbsent:lost})).result;
  const outcome=closureEvidence070(r,{pairedNativeTabId:id});
  assert.equal(outcome.nativeTabState,lost?'present-observed':'absent-observed');
  assert.equal(outcome.nativeReconciliationRequired,lost);
  assert.equal(outcome.groupState,'unverified');
  assert.equal(await present(),lost);
  if(lost){assert.equal(outcome.closeDispatch,'skipped');await owned.close();}
  assert.equal(await worker.evaluate(async id=>(await chrome.tabs.get(id)).id,twin),twin);
  await worker.evaluate(async id=>chrome.tabs.remove(id),twin);
  const deadline=Date.now()+3000;
  while(ctx.pages().length>1&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,25));
  assert.deepEqual(ctx.pages(),[control]);
 }
});

test('real companion inventories a discarded tab without waking it and preserves the other PDF',
 {skip:process.env.DEVAIAYE_TEST_NATIVE_EXTENSION!=='1',timeout:45000},async t=>{
 const {createServer}=await import('node:http');
 const dirs=fileURLToPath(new URL('../tools/tab-witness',import.meta.url));
 const {chromium}=createRequire(new URL('../runtime/package.json',import.meta.url))('playwright-core');
 const ctx=await chromium.launchPersistentContext('',{headless:true,
  executablePath:process.env.DEVAIAYE_TEST_NATIVE_CHROMIUM||chromium.executablePath(),
  ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dirs,'--load-extension='+dirs]});
 let hits=0,pdf;
 const server=createServer((request,response)=>{
  const paper=request.url==='/twins.pdf';
  if(request.url==='/sleep')hits++;
  response.setHeader('content-type',paper?'application/pdf':'text/html');
  response.setHeader('cache-control','no-store');
  response.end(paper?pdf:'<title>original</title>document');
 });
 t.after(async()=>{try{await ctx.close();}finally{server.close();server.closeAllConnections();}});
 await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
 const origin='http://127.0.0.1:'+server.address().port;
 const worker=ctx.serviceWorkers()[0]??await ctx.waitForEvent('serviceworker',{timeout:8500});
 const extension=new URL(worker.url()).hostname,control=ctx.pages()[0],binding='b'.repeat(64);
 const op=(action,o={})=>provider(control,{action,binding,witness:{extension,challenge:randomUUID().replaceAll('-',''),marker:randomUUID()},...o});
 const tabs=()=>worker.evaluate(async()=> (await chrome.tabs.query({})).map(({id,discarded,status})=>({id,discarded,status})));
 const until=async predicate=>{
  const deadline=Date.now()+5000;
  do{const result=await predicate();if(result)return result;await new Promise(r=>setTimeout(r,40));}while(Date.now()<deadline);
  assert.fail('Timed out waiting for the native tab state');
 };
 assert.ok((await op('bind')).ok);
 const start=await tabs();
 const extra=async()=> (await tabs()).filter(x=>!start.some(t=>t.id===x.id));
 const sleeper=await ctx.newPage();
 await sleeper.goto(origin+'/sleep');
 await control.bringToFront();
 const [item]=await extra();
 assert.equal(hits,1);
 await worker.evaluate(async id=>{await chrome.tabs.discard(id);},item.id);
 // A discard can replace the native ID. This isolated profile has just one
 // non-control tab. Do not select or revive it by matching a URL.
 const asleep=await until(async()=>{const rows=await extra();return rows.length===1&&rows[0].discarded&&rows[0];});
 const inventory=await op('tabs');
 assert.equal(inventory.result.tabCoverage.nativeAbsence,'unverified');
 assert.equal((await extra()).find(x=>x.id===asleep.id)?.discarded,true);
 assert.equal(hits,1);
 await worker.evaluate(async id=>{await chrome.tabs.update(id,{active:true});},asleep.id);
 await until(()=>hits>1);
 await until(async()=> (await extra()).some(x=>!x.discarded&&x.status==='complete'));
 assert.equal(hits,2);
 const current=await extra();
 assert.equal(current.length,1);
 await worker.evaluate(id=>chrome.tabs.remove(id),current[0].id);
 await until(()=>ctx.pages().length===1);

 pdf=await control.pdf();
 assert.ok(pdf.length>100);
 const creationId=randomUUID();
 const {tabId,tabWitness}= (await op('tab.create',{creationId})).result;
 assert.equal(tabWitness.state,'paired');
 const own=ctx.pages().find(p=>p!==control),url=origin+'/twins.pdf',id=tabWitness.nativeTabId;
 const twin=await worker.evaluate(async url=>(await chrome.tabs.create({url,active:false})).id,url);
 const response=await own.goto(url,{waitUntil:'commit'});
 assert.equal(response.status(),200);
 assert.equal(response.headers()['content-type'],'application/pdf');
 await until(async()=>{const list=await extra();return [id,twin].every(k=>list.some(x=>x.id===k&&x.status==='complete'));});
 const closed=await op('tab.closeCreated',{tabId,creationId,verifyAbsent:true});
 assert.equal(closureEvidence070(closed.result,{pairedNativeTabId:id}).nativeTabState,'absent-observed');
 const left=await extra();
 assert.deepEqual(left.map(x=>x.id),[twin]);
 await worker.evaluate(id=>chrome.tabs.remove(id),twin);
});
