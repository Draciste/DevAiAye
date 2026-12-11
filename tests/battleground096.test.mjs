import assert from 'node:assert/strict';
import {closeHttpFixture} from './fixtures/close-http-server.mjs';
import { EventEmitter, once } from 'node:events';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { BrowserAccess } from '../tools/browser-access.mjs';
import { mcpErrorResult } from '../tools/mcp-result.mjs';
import { makeNavigationReceipt072, projectNavigationReceipt072 } from '../tools/navigation-receipt072.mjs';
import { extensionPageProvider092 } from '../tools/extension-page-provider092.mjs';
import { describeCatalogue } from '../tools/function-catalogue.mjs';
import { createReadiness084Coordinator } from '../tools/browser-readiness084.mjs';
import { openResponse072 } from '../tools/open-response072.mjs';
import { pdfHandoff072, projectNavigationSourceChange072, receiptAssessment } from '../tools/navigation-assessment072.mjs';
import { observePostcondition075 } from '../tools/browser-workflow.mjs';
import { commandObservation072 } from '../tools/command-observation072.mjs';
import { closureEvidence070 } from '../tools/owned-lifecycle070.mjs';

const require = createRequire(new URL('../runtime/package.json', import.meta.url));
const skipped = process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME !== '1';

test('explicit origin-path postconditions ignore tracking but keep origin and item identity',async()=>{
 const origin='https://shop.example.test',url=origin+'/offer/42';
 for(const [observed,mode,matched] of [
  [url+'?tracking=abc',undefined,false],
  [url+'?tracking=abc','origin-path',true],
  [origin+'/offer/420','origin-path',false],
  ['https://different.example.test/offer/42','origin-path',false],
 ]){
  const target={evaluate:async()=>({url:observed,document:'same'})};
  assert.equal((await observePostcondition075(target,{url,urlMatch:mode})).matched,matched);
 }
});

test('PDF handoff follows the recorded representation, with no byte or native closure claim',()=>{
 const receipt=makeNavigationReceipt072({
  session:'s',lease:{creationId:'original',tabId:7,connectionDocument:'c'},
  requestedUrl:'https://example.test/record.html',startedAtUTC:'2026-01-01T00:00:00.000Z',
  result:{mainResponse:{url:'https://example.test/document.html',status:200,contentType:'application/pdf'}}
 });
 const handoff=pdfHandoff072(receipt,projectNavigationReceipt072(receipt));
 assert.equal(handoff?.method,'local.inspectBrowserArtifact');
 assert.equal(handoff.bytes,'unverified');
 assert.notEqual(handoff.requestUrlHash,handoff.responseUrlHash);
 assert.equal(pdfHandoff072({...receipt,source:'caller-supplied'},receipt),null);
 assert.equal(pdfHandoff072(receipt,{...receipt,response:{...receipt.response,status:403}}),null);
 assert.equal(pdfHandoff072(receipt,{...receipt,response:{...receipt.response,contentType:'text/html'}}),null);
});

test('scoped close reports a pending dialog and can reconcile native closure without replay', async () => {
  const binding='e'.repeat(64),context={pages:()=>[page]},page=new EventEmitter();
  let closed=false,calls=0;
  Object.assign(page,{context:()=>context,url:()=> 'https://test.invalid/',isClosed:()=>closed,
    waitForTimeout:async()=>{},close:()=>{calls++;page.emit('dialog',{type:()=> 'beforeunload'});return new Promise(()=>{});}});
  await extensionPageProvider092(page,{action:'bind',binding});
  const state=context[Symbol.for('DevAiAye.extension-page-provider092')];
  state.ids.set(page,8);
  state.creations.set('owned',{state:'enrolled',page,tabId:8});
  const close=()=>extensionPageProvider092(page,{action:'tab.closeCreated',binding,creationId:'owned',tabId:8,verifyAbsent:true});
  const status=()=>extensionPageProvider092(page,{action:'tab.verifyCreatedClosed',binding,creationId:'owned'});
  const first=(await close()).result;
  assert.equal(first.closed,false);
  assert.equal(first.closePhase,'awaiting-dialog');
  assert.equal(first.verification.state,'present');
  assert.equal((await close()).error.code,'CLOSE_RECONCILIATION_REQUIRED');
  assert.equal((await status()).result.dialog.type,'beforeunload');
  closed=true;
  assert.equal((await status()).result.verification.state,'page-closure-observed');
  assert.equal(calls,1);
});

test('a late owned beforeunload can be cancelled by its exact reference while close reply remains pending', async()=>{
 const binding='f'.repeat(64),ref='a56a9d8b-43f3-4ad0-9caf-326f60e55ee1';
 const page=new EventEmitter(),context={pages:()=>[page]};
 let closed=false,closes=0,decisions=0;
 Object.assign(page,{context:()=>context,url:()=> 'https://test.invalid/',isClosed:()=>closed,waitForTimeout:()=>new Promise(resolve=>setImmediate(resolve)),
  close:()=>{closes++;if(closes===1)return new Promise(()=>{});closed=true;page.emit('close');}});
 const call=(action,args={})=>extensionPageProvider092(page,{action,binding,creationId:'original',tabId:8,dialogRef:ref,...args});
 await call('bind');
 const state=context[Symbol.for('DevAiAye.extension-page-provider092')];
 state.ids.set(page,8);state.creations.set('original',{state:'enrolled',page,tabId:8});
 assert.equal((await call('tab.closeCreated')).result.closePhase,'awaiting-observation');
 const dialog={type:()=> 'beforeunload',dismiss:async()=>{decisions++;page.emit('dialogclosed',dialog);}};
 page.emit('dialog',dialog);
 const observed=(await call('tab.verifyCreatedClosed')).result;
 assert.equal(observed.dialog.ref,ref);
 assert.equal((await call('tab.closeCreated',{tabId:9,closeDialog:{ref,decision:'keep'}})).error.code,'TARGET_DENIED');
 assert.equal((await call('tab.closeCreated',{closeDialog:{ref:'wrong',decision:'keep'}})).error.code,'CLOSE_DIALOG_NOT_CURRENT');
 assert.equal(decisions,0);
 const kept=(await call('tab.closeCreated',{closeDialog:{ref,decision:'keep'}})).result;
 assert.equal(kept.closePhase,'kept-open');
 assert.equal(kept.dialogDecision.priorCloseReply,'pending');
 assert.equal(kept.dialogDecision.dialogClosed,'observed');
 assert.equal((await call('tab.verifyCreatedClosed')).result.closePhase,'kept-open');
 assert.equal((await call('tab.closeCreated',{closeDialog:{ref,decision:'keep'}})).error.code,'CLOSE_DIALOG_NOT_CURRENT');
 assert.equal(decisions,1);
 assert.equal(closes,1);
 assert.equal((await call('tab.closeCreated')).result.closed,true);
 assert.equal(closes,2);
});

test('transport reports provider modal type without exposing page message or targeting a different tab',()=>{
 const secret='fixture secret with injected modal text';
 const error=`run-code is blocked by an open "prompt" dialog with message "${secret}"; run dialog-accept or dialog-dismiss first.`;
 const project=(text,command='run-code',reported=true)=>commandObservation072({command,envelopeReceived:true,exitCode:1,
  envelope:{isError:reported,error:text}});
 const observed=project(error);
 assert.equal(observed.modal.type,'prompt');
 assert.match(observed.modal.scope,/current Page/);
 assert.equal(project(error,'snapshot').modal,undefined);
 assert.equal(project(error,'run-code',false).modal,undefined);
 assert.equal(project('Error: '+error).modal,undefined);
 assert.equal(project('Protocol timeout while awaiting Chrome').modal,undefined);
 assert.equal(project('run-code is blocked by an open "debugging-consent" dialog with message ""').modal,undefined);
 assert.equal(project('run-code is blocked by an open File chooser; run upload first.').modal.kind,'file-chooser');
 const response=mcpErrorResult(Object.assign(Error('Provider reported a page dialog'),{commandObservation:observed}));
 assert.equal(response.diagnostic.kind,'browser-modal');
 assert.equal(response.diagnostic.reason,'prompt');
 assert.ok(!JSON.stringify(response).includes(secret));
 assert.ok(describeCatalogue({query:'beforeunload',surface:'mcp'}).items.some(item=>item.id==='browser.closeOwned'));
});

test('external dialog closure re-arms only a responsive original Page and never runs close again',async()=>{
 for(const variant of ['same-document','replacement','probe-unavailable','wrong-dialog','page-closed']){
  const binding='d'.repeat(64),frame={},page=new EventEmitter(),context={pages:()=>[page]};
  let closed=false,closes=0;
  const dialog={type:()=> 'beforeunload'};
  Object.assign(page,{context:()=>context,url:()=> 'https://test.invalid/',isClosed:()=>closed,
   mainFrame:()=>frame,evaluate:async()=>variant!=='probe-unavailable',waitForTimeout:()=>new Promise(resolve=>setImmediate(resolve)),
   close:async()=>{closes++;page.emit('dialog',dialog);}});
  const invoke=(action,options={})=>extensionPageProvider092(page,{action,binding,creationId:'original',tabId:8,dialogRef:'first',...options});
  await invoke('bind');
  const state=context[Symbol.for('DevAiAye.extension-page-provider092')];
  state.ids.set(page,8);state.creations.set('original',{state:'enrolled',page,tabId:8});
  assert.equal((await invoke('tab.closeCreated')).result.closePhase,'awaiting-dialog');
  if(variant==='replacement')page.emit('framenavigated',frame);
  if(variant==='page-closed'){closed=true;page.emit('close');}
  page.emit('dialogclosed',variant==='wrong-dialog'?{}:dialog);
  const observed=(await invoke('tab.verifyCreatedClosed')).result;
  if(variant==='same-document'){
   assert.equal(observed.closePhase,'present-after-external-dialog');
   assert.equal(observed.dialogDecision.decision,'unknown');
   assert.equal(observed.retryAllowed,true);
   assert.equal((await invoke('tab.closeCreated',{closeDialog:{ref:'first',decision:'keep'}})).error.code,'CLOSE_DIALOG_NOT_CURRENT');
  }else if(variant==='page-closed')assert.equal(observed.verification.state,'page-closure-observed');
  else assert.notEqual(observed.retryAllowed,true);
  assert.equal(closes,1,variant);
 }
});

test('historic closure observes an enrolled creation that disappeared outside DevAiAye',async()=>{
 const binding='1'.repeat(64),control=new EventEmitter(),frame={},original={isClosed:()=>true};
 const context={pages:()=>[control]};
 Object.assign(control,{context:()=>context,url:()=> 'about:blank',isClosed:()=>false,mainFrame:()=>frame});
 await extensionPageProvider092(control,{action:'bind',binding});
 const state=context[Symbol.for('DevAiAye.extension-page-provider092')];
 state.creations.set('original',{state:'enrolled',page:original,tabId:8});
 const verify=creationId=>extensionPageProvider092(control,{action:'tab.verifyCreatedClosed',binding,creationId});
 assert.equal((await verify('original')).result.verification.state,'page-closure-observed');
 assert.equal((await verify('wrong')).error.code,'TARGET_DENIED');
 const close=await extensionPageProvider092(control,{action:'tab.closeCreated',binding,creationId:'original',tabId:8,verifyAbsent:true});
 const evidence=closureEvidence070(close.result,{tabId:8,creationId:'original',scoped:true}).closureEvidence;
 assert.equal(evidence.providerCloseDispatch,'not-dispatched-page-already-closed');
 assert.equal(evidence.nativeTab,'unverified');
});

test('historical detach retains bounded native follow-up without dispatch',async t=>{
 const stateRoot=await mkdtemp(join(tmpdir(),'devaiaye-detached-'));
 t.after(()=>rm(stateRoot,{recursive:true,force:true}));
 const client=new BrowserAccess('history-check',{stateRoot,command:async()=>assert.fail('historical detach dispatched')});
 await mkdir(client.dir,{recursive:true});
 const creations=Array.from({length:16},(_,i)=>({tabId:i+1,creationId:'original-'+i,
  providerCloseDispatch:'not-dispatched-page-already-closed'}));
 const nativeCleanup={state:'unverified',creations};
 const file=join(client.dir,'attachment.json');
 const receipt={session:client.session,registration:'c'.repeat(64),phase:'transport-detach',
  state:'disconnected',detachment:{complete:true,nativeCleanup}};
 await writeFile(file,JSON.stringify(receipt));
 const result=await client.detach({historicalOnly:true});
 assert.equal(result.historical,true);
 assert.deepEqual(result.nativeCleanup,nativeCleanup);
 await writeFile(file,JSON.stringify({...receipt,state:'ready'}));
 assert.equal((await client.detach({historicalOnly:true})).reason,'historical-detachment-unavailable');
});

test('disposable Chrome recovers the original document after independent beforeunload cancellation',{skip:skipped,timeout:20000},async t=>{
 const browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:true});
 t.after(()=>browser.close());
 const context=await browser.newContext(),control=await context.newPage();
 const binding='2'.repeat(64),ref='a56a9d8b-43f3-4ad0-9caf-326f60e55ee1';
 const call=(action,args={})=>extensionPageProvider092(control,{action,binding,creationId:'original',dialogRef:ref,...args});
 await call('bind');
 const created=(await call('tab.create')).result;
 const page=context.pages().find(candidate=>candidate!==control);
 const cdp=await context.newCDPSession(page);
 await cdp.send('Page.enable');
 await page.setContent('<button id="edit">Edit</button><output></output><script>edit.onclick=()=>{document.querySelector("output").textContent="edited";window.onbeforeunload=e=>{e.preventDefault();e.returnValue=true;}};</script>');
 await page.locator('#edit').click();
 const first=(await call('tab.closeCreated',{tabId:created.tabId})).result;
 assert.equal(first.dialog.ref,ref);
 const external=once(cdp,'Page.javascriptDialogClosed');
 await cdp.send('Page.handleJavaScriptDialog',{accept:false});
 assert.equal((await external)[0].result,false);
 const observed=(await call('tab.verifyCreatedClosed')).result;
 assert.equal(observed.closePhase,'present-after-external-dialog');
 assert.equal(observed.dialogDecision.decision,'unknown');
 assert.equal(await page.locator('output').textContent(),'edited');
 await page.evaluate(()=>{window.onbeforeunload=null;});
 assert.equal((await call('tab.closeCreated',{tabId:created.tabId})).result.closed,true);
});

test('explicit control tab selection preserves the owned target and verifies rather than replaying',async()=>{
 const client=new BrowserAccess('recovery-control-test');
 const creationId='created',connection='original';
 client.leases.set(8,{tabId:8,owned:true,connectionDocument:connection,claimGeneration:'generation',creationId,closeReconciliationPending:true});
 client.pageProviderBinding092=async()=>connection;
 const calls=[];
 client.call=async(args,options)=>{options.admissionGuard();calls.push(args);};
 client.bridgeCall=async(action,request)=>{
  calls.push([action,request.creationId,request.expectedConnectionDocument]);
  return {creationId,closePhase:'present-after-external-dialog',retryAllowed:true,
    verification:{tabId:8,state:'present',scope:'Playwright Page only'}};
 };
 client.persistLeases=async()=>{};
 await assert.rejects(client.closeOwned(8,{controlTabIndex:-1}),{code:'INVALID_CLOSE_CONTROL_TAB'});
 assert.deepEqual(calls,[]);
 const result=await client.closeOwned(8,{verifyAbsent:true,controlTabIndex:2});
 assert.equal(result.closePhase,'present-after-external-dialog');
 assert.deepEqual(calls,[['tab-select','2'],['tab.verifyCreatedClosed',creationId,connection]]);
 assert.equal(client.leases.get(8).closeReconciliationPending,undefined);
});

test('window capture rejects a scoped Page provider before opening a sharing helper',async()=>{
 const c=new BrowserAccess('window-unsupported-test');
 c.leases.set(8,{owned:true,connectionDocument:'scoped',claimGeneration:'current'});
 c.pageProviderBinding092=async()=> 'scoped';
 c.identity=async()=>assert.fail('provider rejection must precede browser calls');
 c.open=async()=>assert.fail('provider rejection must precede a helper tab');
 await assert.rejects(c.captureBrowserWindow(8,{output:'fixture-not-created.png'}),error=>{
  assert.equal(error.code,'PROVIDER_CAPABILITY_UNAVAILABLE');
  assert.equal(mcpErrorResult(error).diagnostic.reason,'window-identity-unavailable');
  assert.equal(error.dispatch,'not-attempted');
  return true;
 });
});

test('Battleground controls separate provider result, document, target, and effect', { skip: skipped }, async t => {
  const pages = new Map([
    ['/ready', '<h1 id="goal">Ready on this page</h1>'],
    ['/refresh-base', '<base href="/destination/"><meta http-equiv="refresh" content="30; url=landing"><p id="status" style="white-space:pre-line">READY <span>  NOW</span>\nNEXT</p>'],
    ['/diagnostic-views', '<p id="layer">Map<span hidden>Original</span></p><div id="empty-map" style="width:200px;height:100px"></div><video id="one"></video><video></video>'],
    ['/geometry', '<div id="shown" style="width:15px;height:10px"></div><div id="zero" style="width:0;height:0"></div><div id="host"></div><script>document.getElementById("host").attachShadow({mode:"open"}).innerHTML="<button id=shadow-goal>Go</button>"</script>'],
    ['/warning', '<main><h1>Certifikát nelze ověřit</h1><button>Zpátky do bezpečí</button></main>'],
    ['/warning-with-goal', '<main><h1>Certificate guide</h1><button>Back to safety</button><p id="goal">Requested reference</p></main>'],
    ['/late-goal', '<i></i>'.repeat(1700) + '<main id="goal">Late in the tree</main>'],
    ['/late-second', '<p class="same">Early</p>' + '<i></i>'.repeat(1700) + '<p class="same">Late</p>'],
    ['/denied', '<h1>Access denied</h1>'],
    ['/challenge', '<h1>Access denied</h1>'],
    ['/challenge-heading', '<title>Un momento</title><main><h1>Verifica que eres humano</h1></main>'],
    ['/article-heading', '<title>Security article</title><main><h1>Verifica que eres humano</h1></main>'],
    ['/public-scope', '<main><header>Account state</header><nav>Orders</nav><table id="product"><tr><th>Offer</th></tr><tr><td>Verified product</td></tr></table><article><h2>Offer name</h2><a href="/detail?tracking=1" style="display:inline-block;width:25px;height:20px"><img alt="Card photo" style="width:16px;height:16px" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"></a></article></main>'],
    ['/rate', '<h1>Too many requests</h1>'],
    ['/frames', '<!DOCTYPE html><frameset cols="50%,50%"><frame src="/child"></frame><frame src="/child"></frame></frameset>'],
    ['/child', '<p>Frame content</p><table id="frame-grid"><tr><td id="frame-cell">Alpha</td><td>Other</td></tr></table>'],
    ['/grid-scope', '<main id="pane"><button title="Control attributes consume a separate character budget">B</button><table id="table"><tr><td id="cell">Alpha <em id="part">Share</em></td><td>Other</td></tr></table></main>'],
    ['/changed', '<p>Changed frame</p>'],
    ['/ui', `<style>#scroll,#sticky {height:90px;overflow:auto;position:relative} #keep {position:sticky;top:0}</style>
      <div id="scroll"><div data-key="first" style="height:200px">first</div><div data-key="second" style="height:200px">second</div></div>
      <div id="sticky"><div id="keep" data-key="same">same</div><div style="height:350px"></div></div>
      <button id="same" hidden>Duplicate</button><button id="other">Duplicate</button>
      <button role="switch" aria-checked="true" id="switch">Switch</button>
      <input aria-activedescendant="outside"><span id="outside">Unrelated</span>
      <div id="grid" role="grid" aria-rowcount="300" aria-activedescendant="inside"><div role="row" aria-rowindex="9"><span role="gridcell">Apple</span><span id="inside" role="gridcell">Fruit</span></div></div>
      <div contenteditable="true" aria-label="Editable test surface">Sample</div>
      <dialog open><button>Povolit jenom nezbytné</button><button>Povolit všechny</button></dialog>
      <a href="/ready" target="_blank" id="popup">Open fixture</a>
      <button id="alert" onclick="alert('fixture')">Open alert</button>`],
    ['/clipped', `<div style="height:15px;overflow:hidden"><div id="scroll" style="height:150px;overflow:auto">
      <div style="height:45px"></div><div style="height:150px" data-key="clipped-one">One</div>
      <div style="height:70px"></div><div style="height:150px" data-key="clipped-two">Two</div></div></div>
      <div id="many" style="height:150px;overflow:auto">${Array.from({length:30},(_,i)=>`<div data-key="r${i}" style="height:4px">${i}</div>`).join('')}<div style="height:100px"></div></div>`],
  ]);
  const server = createServer((request, response) => {
    const route = request.url;
    const status = ['/challenge','/denied','/challenge-heading'].includes(route) ? 403 : route === '/rate' ? 429 : 200;
    response.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8',
      ...(route === '/challenge' ? { 'cf-mitigated': 'challenge' } : {}),
      ...(route === '/rate' ? { 'Retry-After': '17' } : {}) });
    const body = pages.get(route) ?? '';
    response.end(route === '/frames' ? body : '<!doctype html>' + body);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => closeHttpFixture(server));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await require('playwright-core').chromium.launch({ channel: 'chrome', headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage(), binding = 'b'.repeat(64);
  const client = new BrowserAccess('battleground-regression');
  client.leases.set(7, { connectionDocument: binding, owned: true, creationId: 'fixture-nav',claimGeneration:'fixture-lease' });
  await extensionPageProvider092(page,{action:'bind',binding});
  page.context()[Symbol.for('DevAiAye.extension-page-provider092')].ids.set(page,7);
  client.pageProviderCall092=async (action,binding,options)=>{
    const value=await extensionPageProvider092(page,{...options,action,binding});
    if(!value.ok)throw Object.assign(Error(value.error.message),{code:value.error.code});
    return value.result;
  };
  client.info=()=>client.pageProviderCall092('info',binding);
  client.persistLeases=async()=>{};
  client.pageProviderBinding092 = async () => binding;
  client.targetCode = async (_tab, body) => body;
  client.bridgeCall = async () => assert.fail('Scoped tests may not request native transport');
  // A disposable Chrome drives the real DOM and Playwright. The command VM
  // has host timers for frame sampling, without the page's performance clock.
  const execute = async source => JSON.parse(JSON.stringify(await runInNewContext(source,{setTimeout,clearTimeout})(page)));
  client.run = code => execute('(async target=>{' + code + '})');
  client.effect = async (_tab, spec, _guard, _source, { checkActionResult } = {}) => {
    const result = await execute('(' + spec.code + ')');
    checkActionResult?.(result);
    return { result };
  };

  const open = async route => {
    await page.bringToFront();
    const response = await page.goto(base + route);
    // The following assertions cover stable fixture pages. Force the first
    // layout before starting any deliberately short in-page sampling budget.
    await page.waitForFunction(() => document.visibilityState === 'visible' &&
      document.documentElement.getBoundingClientRect().width > 0, null, {timeout: 5000});
    const headers = response.headers();
    return makeNavigationReceipt072({ session: client.session, lease: { ...client.leases.get(7), tabId: 7 }, requestedUrl: response.url(), startedAtUTC: new Date().toISOString(), result: {
      navigationSnapshot: await client.identity(7), mainResponse: { status: response.status(), url: response.url(), retryAfter: headers['retry-after'], challengeHeader: headers['cf-mitigated'] ?? 'absent' },
    } });
  };
  await t.test('CSS errors and unsupported widgets remain scoped read failures',async()=>{
    await open('/ui');
    await page.evaluate(()=>{
      document.querySelector('#other').setAttribute('aria-pressed','false');
      document.querySelector('#other').setAttribute('aria-current','page');
      document.querySelector('input').setAttribute('role','combobox');
    });
    for(const [op,code] of [
      [()=>client.semanticControls(7,{selector:'#other:visible'}),'SEMANTIC_SELECTOR_INVALID'],
      [()=>client.findScrollContainers078(7,{selector:'#scroll >> nth=0'}),'INVALID_ARGUMENT'],
      [()=>client.semanticOptions(7,{selector:'input[role=combobox]'}),'SEMANTIC_OPTIONS_UNSUPPORTED'],
    ])await assert.rejects(op,error=>error.code===code&&error.effectUnknown===false&&error.dispatch==='not-attempted');
    const controls=await client.semanticControls(7,{selector:'#other'});
    assert.equal(controls.controls[0].pressed,'false');
    assert.equal(controls.controls[0].current,'page');
    const scroll=await client.findScrollContainers078(7,{selector:'#scroll'});
    assert.ok(scroll.candidates.length);
  });
  await t.test('localized heading needs corroboration and public reads keep their selected scope',async()=>{
    await open('/challenge-heading');
    const access=await client.readPage(7,{selector:'main',readinessHint:true});
    assert.ok(access.readinessHint.hints.some(hint=>hint.kind==='checking-interstitial-candidate'));
    assert.equal(access.readinessHint.http.status,403);
    assert.equal(access.readinessHint.task.state,'not-checked');
    await open('/article-heading');
    const article=await client.readPage(7,{selector:'main',readinessHint:true});
    assert.equal(article.readinessHint.hints.some(hint=>hint.kind==='checking-interstitial-candidate'),false);
    await open('/public-scope');
    await assert.rejects(client.readPage(7,{publicResearch:true}),{code:'READ_PUBLIC_SCOPE_REQUIRED'});
    const publicContent=await client.readPage(7,{selector:'main',publicResearch:true,tableInventory:true,textBlocks:true});
    assert.match(publicContent.text,/Verified product/);
    assert.doesNotMatch(publicContent.text,/Account state|Orders/);
    assert.equal(publicContent.publicResearch.personalizedContent,'possible');
    const links=await client.readPage(7,{selector:'main',visibility:'css-visible',urlMode:'path',linkContext:true});
    const listing=links.items.find(item=>item.href?.endsWith('/detail'));
    assert.equal(listing?.imageAltHint,'Card photo');
    assert.equal(listing?.enclosingHeadingHint,'Offer name');
    assert.ok(!listing.href.includes('tracking'));
    assert.equal(publicContent.tableInventory.tables[0].selectorHint,'#product');
    assert.deepEqual(publicContent.tableInventory.tables[0].headers,['Offer']);
  });

  // These fixture cases test CSS goal semantics on a stable document. A
  // budget receipt permits another read of the same page, never a reload.
  const readNavigationGoal = async options => {
    const identity = () => page.evaluate(() => [location.href, performance.timeOrigin]);
    const original = await identity();
    const samples = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      const result = await client.navigationStatus072(7, options);
      assert.deepEqual(await identity(), original, 'Navigation goal fixture changed during its read');
      const goal = result.taskPostcondition;
      if (goal.state !== 'incomplete' || goal.reason !== 'goal-query-budget') return result;
      samples.push(goal);
      t.diagnostic('Navigation goal reached its sampling budget: ' + JSON.stringify(goal));
    }
    assert.fail('Navigation goal still incomplete on the original document: ' + JSON.stringify(samples));
  };

  let receipt = await open('/ready');
  const observed=await client.observe(7,{source:'aria',selector:'text=Ready on this page'});
  assert.equal(observed.coverage.sourceComplete,true);
  assert.match(observed.items.join('\n'),/Ready on this page/);
  const markup=await client.observe(7,{source:'dom',selector:'#goal'});
  assert.match(markup.items[0],/Ready on this page/);
  await t.test('a navigation goal reports an expired sampling budget and supports a same-document reread', async () => {
    await page.evaluate(() => {
      const nativeQuery = document.querySelectorAll, nativeNow = performance.now.bind(performance);
      let offset = 0;
      window.testLateGoalQueries = 2;
      Object.defineProperty(performance, 'now', {configurable:true, value: () => nativeNow() + offset});
      document.querySelectorAll = function (selector) {
        const result = nativeQuery.call(this, selector);
        if (selector === '#goal' && window.testLateGoalQueries > 0) {
          window.testLateGoalQueries--;
          offset += 1000;
        }
        return result;
      };
    });
    try {
      const options = {receipt, goalSelector:'#goal'};
      const first = await client.navigationStatus072(7, options);
      assert.deepEqual(first.taskPostcondition, {state:'incomplete',count:1,reason:'goal-query-budget',countComplete:true});
      assert.deepEqual((await readNavigationGoal(options)).taskPostcondition, {state:'observed',count:1});
      assert.equal(await page.evaluate(() => window.testLateGoalQueries), 0);
      await page.evaluate(() => { window.testLateGoalQueries = 3; });
      await assert.rejects(readNavigationGoal(options), /still incomplete on the original document/);
      assert.equal(await page.evaluate(() => window.testLateGoalQueries), 0);
    } finally {
      await page.evaluate(() => { delete performance.now; delete document.querySelectorAll; delete window.testLateGoalQueries; });
    }
  });
  receipt = await open('/ready');
  assert.deepEqual((await readNavigationGoal({ receipt, goalSelector: '#goal' })).taskPostcondition, {state:'observed',count:1});
  // Give these semantic checks the supported DOM sampling budget. The
  // coordinator's low-budget outcomes have separate deterministic controls.
  const readyGoal = { goal: { selector: '#goal' }, budgetMs: 500 };
  const assertUsable = result => {
    const evidence = {reason: result.stopReason, failure: result.failure,
      probe: result.assessment?.coverage, task: result.task, budget: result.budget};
    assert.equal(result.state, 'usable', JSON.stringify(evidence));
    assert.equal(result.task.state, 'matched-at-sample');
  };
  assertUsable(await client.pageReadiness(7, readyGoal));
  const targeted = await client.waitAndRead068(7, { selector: '#goal', text: 'Ready on this page' });
  assert.equal(targeted.state, 'matched');
  assert.equal(targeted.commandClock, 'nondecreasing-wall-clock');
  for(const goalSelector of ['html',':scope']){
    assert.deepEqual((await readNavigationGoal({receipt,goalSelector})).taskPostcondition,{state:'observed',count:1});
  }
  await page.evaluate(() => { document.querySelector('#goal').remove(); setTimeout(() => {
    const goal = document.createElement('p'); goal.id = 'goal'; goal.textContent = 'Delayed goal'; document.body.append(goal);
  }, 180); });
  assertUsable(await client.observeContent(7, { ...readyGoal, policy: 'until-goal', pollMs: 30 }));
  await open('/geometry');
  const zero=await readNavigationGoal({goalSelector:'#zero'});
  assert.deepEqual(zero.taskPostcondition,{state:'not-observed',count:1});
  assert.equal((await client.preflight(7,{selector:'#zero'})).candidates[0].visible,false);
  assert.deepEqual((await readNavigationGoal({goalSelector:'#shown'})).taskPostcondition,{state:'observed',count:1});
  const main=await readNavigationGoal({goalSelector:'#shadow-goal'});
  assert.equal(main.taskPostcondition.count,0);
  assert.equal(main.coverage.goal.scope,'main-document-light-dom');
  const shadow=await readNavigationGoal({goalSelector:'#shadow-goal',goalShadowPath:['#host']});
  assert.equal(shadow.taskPostcondition.state,'observed');
  assert.equal(shadow.coverage.goal.scope,'selected-open-shadow-root');
  assert.equal((await readNavigationGoal({goalSelector:'#shadow-goal',goalShadowPath:['#absent']})).taskPostcondition.state,'context-unavailable');

  receipt = await open('/warning');
  const warning = await readNavigationGoal({ receipt, goalSelector: '#goal' });
  assert.equal(warning.navigationOutcome.transport.status, 200);
  assert.equal(warning.contentGate.state, 'client-warning-candidate');
  assert.equal(warning.taskPostcondition.state, 'not-observed');
  receipt=await open('/warning-with-goal');
  assert.equal((await readNavigationGoal({receipt,goalSelector:'#goal'})).contentGate.goalConflict,'target-observed-alongside-a-page-warning-candidate');
  receipt=await open('/late-goal');
  const late=await readNavigationGoal({receipt,goalSelector:'#goal'});
  assert.deepEqual(late.taskPostcondition,{state:'observed',count:1});
  assert.equal(late.coverage.pageSample,'partial');
  receipt=await open('/late-second');
  assert.deepEqual((await readNavigationGoal({receipt,goalSelector:'.same'})).taskPostcondition,{state:'ambiguous',count:2});
  for (const [route, header, state] of [['/challenge', 'challenge', 'http-forbidden'], ['/denied', 'absent', 'http-forbidden'], ['/rate', 'absent', 'http-rate-limited']]) {
    receipt = await open(route);
    const observation = await client.navigationStatus072(7, { receipt, includePage: true });
    assert.equal(observation.navigationOutcome.attempt.challengeHeader.state, header);
    assert.equal(observation.contentGate.state, state);
    assert.equal(observation.contentGate.originalAttemptAccess.state,header==='challenge'?'challenge-observed':'challenge-header-absent');
    if (route === '/rate') assert.equal(observation.navigationOutcome.attempt.retryAfter.deltaSeconds, 17);
    if (route === '/rate') assert.equal(observation.navigationOutcome.originalTransport?.scope,'original-attempt');
  }
  await open('/ready');
  assert.equal((await client.navigationStatus072(7, { receipt, includePage: true })).navigationOutcome.attempt.state, 'document-mismatch');

  await open('/frames');
  for(const options of [{},{selector:'body'}])await assert.rejects(client.readPage(7,options),error=>
    error.code==='READ_PAGE_SCOPE_NOT_FOUND'&&error.diagnostic.nextStep?.method==='browser.frameSummary');
  const frames = (await client.frameSummary(7, { includeReadTargets: true })).frames;
  assert.equal(frames.length, 3);
  assert.notDeepEqual(frames[1].readTarget.path, frames[2].readTarget.path);
  assert.match((await client.readFrame050(7, { target: frames[2].readTarget })).read.text, /Frame content/);
  const frameGrid=await client.readFrame050(7,{target:frames[2].readTarget,selector:'#frame-cell',gridStructure:true});
  assert.equal(frameGrid.read.grid.rows[0].cells[0].text,'Alpha');
  assert.equal(frameGrid.read.grid.rows[0].contextOnly,true);
  await page.frames()[2].goto(base + '/changed');
  assert.equal((await client.readFrame050(7, { target: frames[2].readTarget })).state, 'source-changed');
  assert.equal((await client.readFrame050(7, { target: frames[1].readTarget })).state, 'observed');

  await open('/frames');
  const twins=(await client.frameSummary(7,{includeReadTargets:true})).frames;
  const intact=twins[2].readTarget, removed=twins[1].readTarget;
  const firstOwner=await page.frames()[1].frameElement();
  await firstOwner.evaluate(element=>element.remove());
  await firstOwner.dispose();
  const reordered=await client.readFrame050(7,{target:intact});
  assert.equal(reordered.state,'observed');
  assert.equal(reordered.framePosition.state,'changed-before-read');
  assert.match(reordered.read.text,/Frame content/);
  assert.equal((await client.readFrame050(7,{target:removed})).state,'source-changed');
  assert.equal((await client.readFrame050(7,{target:{...intact,path:[2]}})).state,'source-changed');

  await open('/refresh-base');
  const preLineGoal={selector:'#status',text:'READY NOW'};
  const ready=await client.pageReadiness(7,{watch:false,budgetMs:500,goal:preLineGoal});
  assert.equal(ready.state,'pending');
  assert.equal(ready.task.contentPredicate,'matched');
  assert.match(JSON.stringify(ready),/\/destination\/landing/u);
  assert.equal((await client.pageReadiness(7,{watch:false,budgetMs:500,goal:{...preLineGoal,textMode:'exact'}})).task.contentPredicate,'not-matched');
  await open('/diagnostic-views');
  const mapRequest={fields:{layer:{selector:'#layer',read:'text'}},tiles:{viewport:'#empty-map',selector:'img'}};
  const initialMap=await client.map053State(7,mapRequest);
  assert.equal(initialMap.fields.layer.value,'Map');
  assert.equal(initialMap.tiles.viewportState,'empty-selection');
  assert.equal(initialMap.tiles.selectionScanComplete,true);
  await page.locator('#layer span').evaluate(e=>e.textContent='Other');
  assert.equal((await client.map053State(7,mapRequest)).fields.layer.value,'Map');
  assert.equal((await client.map053State(7,{fields:{layer:{selector:'#layer',read:'dom-text'}}})).fields.layer.value,'MapOther');
  for(const [selector,code] of [['video','AMBIGUOUS_SELECTOR'],['video >> nth=0','INVALID_SELECTOR'],['#absent','NO_MATCH'],['#layer','NOT_MEDIA']]){
    for(const method of ['mediaInfo','startMediaObserver','sampleMedia'])await assert.rejects(client[method](7,{selector}),{
      code:'MEDIA_SELECTION_'+code,effectUnknown:false,
    });
  }
  assert.equal((await client.mediaInfo(7,{selector:'#one'})).state.paused,true);

  await open('/grid-scope');
  for(const [selector,text] of [['#cell','Alpha Share'],['#part','Share']]){
   const selected=await client.readPage(7,{selector,gridStructure:true});
   assert.equal(selected.grid.rows[0].contextOnly,true);
   assert.equal(selected.grid.rows[0].cells.length,1);
   assert.equal(selected.grid.rows[0].cells[0].text,text);
   assert.equal(selected.grid.rows[0].cells[0].textScope,selector==='#part'?'selected-subtree':undefined);
   assert.equal(selected.coverage.representations.grid.complete,true);
  }
  const controlCap=await client.readPage(7,{selector:'#pane',gridStructure:true,maxChars:23,independentBudgets:true});
  assert.deepEqual(controlCap.coverage.representations,{dom:{complete:false,reason:'control-char-limit'},grid:{complete:true,reasons:[]}});
  assert.equal(controlCap.grid.rows[0].cells[1].text,'Other');
  const textCap=await client.readPage(7,{selector:'#pane',gridStructure:true,maxChars:6,collectControls:false,independentBudgets:true});
  assert.deepEqual(textCap.coverage.representations.grid,{complete:false,reasons:['grid-text-limit']});

  await open('/ui');
  const pf = await client.preflight(7, { selector: '#same' });
  assert.equal(pf.candidates[0].inViewport, null);
  assert.equal(pf.candidates[0].hitTest.state, 'no-layout-box');
  assert.equal((await client.preflight(7, { selector: '#switch' })).candidates[0].inputCapabilities.supportsToggle, true);
  const read = await client.readPage(7, { gridStructure: true });
  assert.deepEqual(read.grid.rows[0].cells.map(cell => cell.text), ['Apple', 'Fruit']);
  assert.equal(read.grid.owners[0].declaredRows, 300);
  assert.equal(read.grid.activeDescendant,'inside');
  assert.deepEqual(read.grid.activeItems.map(item=>[item.sourceId,item.targetId,item.relation]),[['grid','inside','grid-owner']]);
  const partialGrid=await client.readPage(7,{selector:'#grid',gridStructure:true,maxItems:1});
  assert.equal(partialGrid.coverage.truncated,true);
  assert.equal(partialGrid.coverage.representations.dom.complete,true);
  assert.deepEqual(partialGrid.coverage.representations.grid.reasons,['grid-items-limit']);
  assert.ok(read.items.some(item => item.contentEditable));
  const access = await client.inspectAccessSurface081(7, { includeHeuristics: true });
  assert.ok(access.candidates.some(item => item.suggestedIntent === 'necessary-only-candidate'));
  assert.ok(access.candidates.some(item => item.suggestedIntent === 'opt-in-candidate'));
  await assert.rejects(client.scrollPage(7, { selector: '#absent', deltaY: 20 }), { code: 'SCROLL_PRECONDITION_FAILED', dispatch: 'not-attempted' });
  await assert.rejects(client.scrollPage(7, { selector: '#same,#other', deltaY: 20 }), { code: 'SCROLL_PRECONDITION_FAILED', dispatch: 'not-attempted' });
  const rowWitness = { selector: '[data-key]', keyAttribute: 'data-key' };
  // This case exercises a rendered foreground list. Check the starting
  // condition independently before issuing the single scroll action.
  await page.bringToFront();
  const firstRow = await page.locator('#scroll [data-key="first"]').evaluate(row => new Promise(resolve => {
    const finish = visible => {
      observer.disconnect();
      clearTimeout(timer);
      resolve({ visible, visibility: document.visibilityState, scrollTop: row.parentElement.scrollTop });
    };
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting && entry.intersectionRect.height > 0)) finish(true);
    });
    const timer = setTimeout(() => finish(false), 5000);
    observer.observe(row);
  }));
  assert.deepEqual(firstRow, { visible: true, visibility: 'visible', scrollTop: 0 });
  const evidence = result => JSON.stringify({
    platform: process.platform, chrome: browser.version(), geometry: result.geometry, rows: result.rowProgress,
  });
  const moved = (await client.scrollPage(7, { selector: '#scroll', deltaY: 250, rowWitness })).result;
  assert.equal(moved.geometry.moved, true, evidence(moved));
  assert.equal(moved.rowProgress.state, 'keys-changed', evidence(moved));
  assert.deepEqual(moved.rowProgress.before, ['first']);
  assert.deepEqual(moved.rowProgress.after, ['second']);
  const unchanged = (await client.scrollPage(7, { selector: '#sticky', deltaY: 150, timeoutMs: 2000, rowWitness })).result;
  assert.equal(unchanged.geometry.moved, true, evidence(unchanged));
  assert.equal(unchanged.rowProgress.state, 'keys-unchanged-at-sample', evidence(unchanged));
  assert.deepEqual(unchanged.rowProgress.before, ['same']);
  assert.deepEqual(unchanged.rowProgress.after, ['same']);
  const dialog = (await client.routineAction(7, { kind: 'click', target: { selector: '#alert' }, dialog: { action: 'dismiss' } })).result;
  assert.equal(dialog.dialogs[0].state, 'resolved');
  const openPopup = () => Promise.all([
    page.waitForEvent('popup', { timeout: 5000 }),
    client.routineAction(7, { kind: 'click', target: { selector: '#popup' }, observePopupMs: 1500 }),
  ]);
  const [firstPage, {result: popup}] = await openPopup();
  assert.equal(popup.popupObservation.state, 'observed');
  assert.equal(popup.popupObservation.pageInventory.before,1);
  assert.equal(popup.popupObservation.pageInventory.after,2);
  assert.equal(page.context().pages().length, 2);
  const [secondPage, {result: secondPopup}] = await openPopup();
  assert.equal(secondPopup.popupObservation.state,'observed');
  const firstRef=popup.popupObservation.references[0].ref,secondRef=secondPopup.popupObservation.references[0].ref;
  const [unclaimedPage, {result: thirdPopup}] = await openPopup();
  const closeRef=thirdPopup.popupObservation.references[0].ref;
  await assert.rejects(client.closeScopedPopup(7,{ref:closeRef}),{code:'INVALID_REQUEST'});
  const close=await client.closeScopedPopup(7,{ref:closeRef,acknowledgeClose:true});
  assert.equal(close.closed,true);
  assert.equal(close.providerPageClosure,'observed');
  assert.equal(close.nativeTabClosure,'unverified');
  assert.equal(unclaimedPage.isClosed(),true);
  assert.equal(firstPage.isClosed(),false);
  assert.equal(secondPage.isClosed(),false);
  await assert.rejects(client.closeScopedPopup(7,{ref:closeRef,acknowledgeClose:true}),{code:'POPUP_NOT_CURRENT'});
  const handoffA=await client.claimScopedPopup(7,{ref:firstRef});
  const handoffB=await client.claimScopedPopup(7,{ref:secondRef});
  assert.notEqual(handoffA.lease.tabId,handoffB.lease.tabId);
  assert.equal(handoffA.lease.owned,false);
  await assert.rejects(client.closeScopedPopup(7,{ref:firstRef,acknowledgeClose:true}),{code:'POPUP_ALREADY_CLAIMED'});
  const borrowedClose=await client.closeScopedPopup(7,{ref:firstRef,acknowledgeClose:true,closeBorrowed:true});
  assert.equal(borrowedClose.borrowedClaim,'removed');
  assert.equal(firstPage.isClosed(),true);
  assert.equal(secondPage.isClosed(),false);
  assert.equal(client.leases.has(handoffA.lease.tabId),false);
  await assert.rejects(client.claimScopedPopup(7,{ref:firstRef}),{code:'POPUP_NOT_CURRENT'});
  await assert.rejects(client.claimScopedPopup(handoffB.lease.tabId,{ref:secondRef}),{code:'POPUP_NOT_CURRENT'});
  await secondPage.close();
  assert.equal(page.context().pages().length, 1);
  assert.equal(page.context().pages()[0], page);
  const {result:noPopup}=await client.routineAction(7,{kind:'click',target:{selector:'#alert'},
   dialog:{action:'dismiss'},observePopupMs:50});
  assert.equal(noPopup.popupObservation.state,'not-observed');
  assert.equal(noPopup.popupObservation.referenceCoverage,'none-observed');
  assert.equal(noPopup.popupObservation.pageInventory.after,1);
  await open('/clipped');
  const clipped=(await client.scrollPage(7,{selector:'#scroll',deltaY:220,timeoutMs:1800,rowWitness})).result;
  assert.equal(clipped.geometry.after.y,220);
  assert.deepEqual(clipped.rowProgress.before,[],evidence(clipped));
  assert.deepEqual(clipped.rowProgress.after,[],evidence(clipped));
  assert.equal(clipped.rowProgress.state,'unverified',evidence(clipped));
  await open('/ui');
  await page.evaluate(()=>{
   let samples=0;
   window.IntersectionObserver=class {
    constructor(callback){this.callback=++samples<=2?callback:null;}
    observe(target){queueMicrotask(()=>this.callback?.([{target,isIntersecting:true,intersectionRect:{width:1,height:1}}]));}
    disconnect(){this.callback=null;}
   };
  });
  const lateProbe=(await client.scrollPage(7,{selector:'#sticky',deltaY:150,timeoutMs:1800,rowWitness})).result;
  assert.deepEqual(lateProbe.rowProgress.before,['same']);
  assert.deepEqual(lateProbe.rowProgress.after,['same']);
  assert.equal(lateProbe.rowProgress.state,'keys-unchanged-at-sample');
  assert.equal(lateProbe.rowProgress.coverage.afterStopReason,'later-intersection-timeout');
  await open('/clipped');
  const capped=(await client.scrollPage(7,{selector:'#many',deltaY:2,timeoutMs:600,rowWitness})).result;
  assert.equal(capped.rowProgress.coverage.before.reason,'row-key-cap');
  assert.equal(capped.rowProgress.coverage.complete,false);

  for (const [phase, missed] of [['baseline', [1]], ['after scroll', [2]], ['unavailable baseline', [1,2]],
                                 ['unavailable after scroll', [2,3]]]) {
    await t.test('row evidence with a missing observer callback at ' + phase, async () => {
      await open('/ui');
      await page.evaluate(missed => {
        const Observer = IntersectionObserver, scrollBy = Element.prototype.scrollBy;
        let observations = 0;
        window.testScrollCalls = 0;
        Element.prototype.scrollBy = function (...args) {
          window.testScrollCalls++;
          return scrollBy.apply(this, args);
        };
        window.IntersectionObserver = class extends Observer {
          constructor(callback, options) {
            const omit = missed.includes(++observations);
            super(omit ? () => {} : callback, options);
          }
        };
      }, missed);
      const {result} = await client.scrollPage(7, { selector: '#scroll', deltaY: 250, timeoutMs: 2400, rowWitness });
      assert.equal(await page.evaluate(() => window.testScrollCalls), 1);
      const rows = result.rowProgress;
      if (phase.startsWith('unavailable')) {
        assert.equal(rows.state, 'unverified', evidence(result));
        assert.equal(rows.after, null, evidence(result));
        assert.deepEqual(rows.before, phase === 'unavailable baseline' ? null : ['first'], evidence(result));
        const gap = phase === 'unavailable baseline' ? rows.coverage.before : rows.coverage.after;
        assert.equal(gap.reason, 'intersection-timeout', evidence(result));
      } else {
        assert.equal(rows.state, 'keys-changed', evidence(result));
        assert.deepEqual(rows.before, ['first']);
        assert.deepEqual(rows.after, ['second']);
      }
      assert.equal(rows.coverage[phase.includes('baseline') ? 'beforeIntersectionRetries' : 'afterIntersectionRetries'], 1);
    });
  }
  await t.test('a navigation during an unanswered baseline prevents scroll dispatch', async () => {
    await open('/ui');
    await page.evaluate(() => {
      window.testScrollCalls = 0;
      Element.prototype.scrollBy = () => { window.testScrollCalls++; };
      window.IntersectionObserver = class {
        observe() { history.replaceState(null, '', '/changed-during-baseline'); }
        disconnect() {}
      };
    });
    await assert.rejects(client.scrollPage(7, {selector:'#scroll', deltaY:250, timeoutMs:1800, rowWitness}), error => {
      assert.equal(error.code, 'SCROLL_PRECONDITION_FAILED');
      assert.equal(error.dispatch, 'not-attempted');
      assert.equal(error.targetDiagnostic?.reason, 'source-changed');
      assert.deepEqual(mcpErrorResult(error).targetDiagnostic, { stage:'target-before-action', reason:'source-changed' });
      return true;
    });
    assert.equal(await page.evaluate(() => window.testScrollCalls), 0);
  });
  await t.test('both observation sources enforce their code-unit limit', async () => {
    await open('/ready');
    await page.locator('#goal').evaluate(el => {
      const largeText = document.createElement('span');
      largeText.hidden = true;
      largeText.textContent = 'a'.repeat(1050000);
      el.append(largeText);
    });
    for (const source of ['dom', 'aria']) {
      await assert.rejects(client.observe(7, {source, selector:'#goal'}), error => {
        assert.equal(error.code, 'OBSERVATION_SOURCE_LIMIT', source);
        assert.equal(error.diagnostic.reason, 'code-units', source);
        return true;
      });
    }
  });
});

test('readiness suggests increasing only the exhausted DOM probe limit', async () => {
  const identity = {url:'https://example.test/', document:'fixture'};
  const client = {session:'fixture', leases:new Map([[7,{connectionDocument:'fixture'}]]), pageProviderBinding092:async () => 'fixture'};
  for (const [reason, options, expected] of [
    ['budgetMs', {}, {budgetMs:100}], ['maxNodes', {}, {maxNodes:6000}],
    ['budgetMs', {budgetMs:500}, null], ['maxNodes', {maxNodes:20000}, null],
    ['selector-or-sample-error', {}, null],
  ]) {
    const coordinator = createReadiness084Coordinator({sensors:{
      async probe() {
        return {before:identity, after:identity, readyState:'complete', goal:{matched:true},
          markers:{}, refresh:[], hints:[], coverage:{truncated:true, reason}};
      },
    }}).methods;
    const result = await coordinator.pageReadiness.call(client, 7, {goal:{selector:'p'}, ...options});
    assert.equal(result.state, 'observation-unavailable');
    assert.equal(result.stopReason, 'incomplete-probe');
    assert.equal(result.assessment.coverage.reason, reason);
    const retry = result.suggestions.find(s => s.method === 'pageReadiness');
    assert.deepEqual(retry?.options ?? null, expected, JSON.stringify({reason,options}));
    assert.ok(result.suggestions.some(s => s.method === 'extractSubtree'));
  }
});

test('an expensive optional capture cannot block an affordable readiness probe on the same handle',async()=>{
  let time=0,ready=false;
  const id={url:'https://example.test/',document:'fixture'};
  const c={session:'fixture',leases:new Map([[7,{connectionDocument:'fixture'}]]),pageProviderBinding092:async()=> 'fixture'};
  const coordinator=createReadiness084Coordinator({now:()=>time,sleep:async ms=>{time+=ms;},sensors:{
    async probe(_c,_s,ctx){
      return ctx.command('fixture-probe',async()=>{
        time+=1000;
        return {before:id,after:id,readyState:'complete',goal:{matched:ready},markers:{},refresh:[],hints:[],coverage:{truncated:false}};
      });
    },
    async identity(){return id;},
    async capture(){time+=2500;return {identity:id,coverage:{truncated:false},text:'fixture'};}
  }}).methods;
  const first=await coordinator.observeContent.call(c,7,{goal:{selector:'p'},capture:true,watch:false,callBudgetMs:5500,totalBudgetMs:18000});
  assert.equal(first.content.state,'captured');
  const handle=first.continuation.handle;
  ready=true;
  const next=await coordinator.continueContent.call(c,handle,{callBudgetMs:2200});
  assert.equal(next.task.state,'matched-at-sample');
  assert.equal(next.stopReason,'insufficient-capture-budget');
  assert.ok(next.coverage.samplesThisCall>0);
  assert.deepEqual(next.continuation.recovery.probeOnly,{capture:false});
  const short=await coordinator.continueContent.call(c,handle,{callBudgetMs:500});
  assert.equal(short.coverage.samplesThisCall,0);
  assert.ok(short.continuation.recovery.probeOnly.callBudgetMs>1000);
  const suggested=await coordinator.continueContent.call(c,handle,{callBudgetMs:500,...short.continuation.recovery.probeOnly});
  assert.equal(suggested.coverage.samplesThisCall,1);
  assert.equal(suggested.state,'usable');
  assert.equal(suggested.continuation,null);
});

test('scoped recipes compose ordinary navigation and explicit borrowed popup handoff',()=>{
  const provider='playwright-extension-pages';
  const observe=describeCatalogue({provider,recipe:'delayed-content'});
  assert.deepEqual(observe.steps.slice(0,2).map(step=>step.method),['browser.open','browser.observeContent']);
  const popup=describeCatalogue({provider,recipe:'popup-continuation'});
  assert.deepEqual(popup.steps.map(step=>step.method),['browser.routineAction','browser.claimScopedPopup','browser.readPage','browser.closeScopedPopup','browser.release']);
  assert.ok([...popup.steps,...observe.steps].every(step=>step.availableInCatalogue&&step.providerFit?.state==='scoped-page-route'));
  assert.equal(popup.steps[4].invoke.mcp.action,'release');
  assert.equal(popup.steps[4].tabIdFrom,'/lease/tabId');
  assert.equal(describeCatalogue({provider,id:'browser.claimScopedPopup'}).item.guide,'docs/EXTENSION092.md');
  for(const id of ['browser.prepareDownload','browser.prepareFieldDownload069','browser.extractSubtree'])
    assert.equal(describeCatalogue({provider,id}).item.providerFit.state,'native-route-unavailable');
  assert.ok(describeCatalogue({query:'ověř odpověď OAI-PMH ListRecords'}).relatedRecipes.items.some(row=>row.id==='verify-public-document'));
  assert.ok(describeCatalogue({query:'ověř opravu článku podle DOI Crossref'}).relatedRecipes.items.some(row=>row.id==='verify-publication-relation'));
  for(const query of ['wycofanie artykułu','Widerruf Publikation'])
   assert.ok(describeCatalogue({query}).relatedRecipes.items.some(row=>row.id==='verify-publication-relation'),query);
  for(const [query,id] of [
   ['verify game currency ISK versus real money price','browser.readProductOffer'],
   ['read a virtualized table on scroll','browser.findScrollContainers078'],
   ['potvrď že se karta zavřela','browser.verifyOwnedTabClosure070'],
  ])assert.ok(describeCatalogue({query}).items.some(row=>row.id===id),query);
  assert.equal(describeCatalogue({provider,recipe:'understand-control'}).steps.find(s=>s.method==='browser.frameAccessibility073').providerFit.state,'native-route-unavailable');
  assert.equal(describeCatalogue({recipe:'delayed-content'}).steps[0].method,'browser.openProgressive');
});

test('a failed open retains a single direct main-frame error response, without replay',async()=>{
  const target=new EventEmitter(),frame={},url='https://example.test/missing';
  target.mainFrame=()=>frame;
  const makeResponse=(responseFrame,method='GET')=>({
    status:()=>403,url:()=>url,headers:()=>({'cf-mitigated':'challenge'}),fromServiceWorker:()=>false,
    request:()=>({isNavigationRequest:()=>true,frame:()=>responseFrame,method:()=>method,url:()=>url,redirectedFrom:()=>null})
  });
  const failure=Error('page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE');
  let requests=0;
  target.goto=async()=>{
    requests++;
    target.emit('response',makeResponse({}));
    target.emit('response',makeResponse(frame,'POST'));
    target.emit('response',makeResponse(frame));
    throw failure;
  };
  const observed=await openResponse072(target,url,{});
  assert.equal(requests,1);
  assert.equal(target.listenerCount('response'),0);
  const context={session:'s',connectionDocument:'c',tabId:7,attemptId:'a'};
  const commandObservation={kind:'command-observation072',resultEnvelopeReceived:true,commandErrorObserved:true,navigationErrorCode:observed.navigationErrorCode,cancellationUnknown:true};
  const receipt=makeNavigationReceipt072({session:'s',lease:{creationId:'a',connectionDocument:'c',tabId:7},
    requestedUrl:url,startedAtUTC:new Date().toISOString(),error:{commandObservation},result:observed});
  for(const record of [receipt,projectNavigationReceipt072(receipt)]){
    const attempt=receiptAssessment(record,context,null,null,url,'local-navigation-receipt');
    assert.equal(attempt.state,'attempt-only');
    assert.equal(attempt.recordedAttemptStatus,403);
    assert.equal(attempt.challengeHeader.source,'same-page-navigation-event');
    const changed=projectNavigationSourceChange072({state:'source-changed',stage:'final-identity',attempt});
    assert.equal(changed.attempt.recordedResponseSource,'same-page-navigation-event');
    assert.deepEqual(changed.attempt.challengeHeader,{state:'challenge',source:'same-page-navigation-event',scope:'original-attempt'});
  }
  target.goto=async()=>{requests++;target.emit('response',makeResponse(frame));target.emit('response',makeResponse(frame));throw failure;};
  await assert.rejects(openResponse072(target,url,{}),failure);
  assert.equal(requests,2);
  assert.equal(target.listenerCount('response'),0);

  const original=makeResponse(frame).request();
  const finalUrl='https://example.test/terminal';
  const terminal={...makeResponse(frame),url:()=>finalUrl,
    request:()=>({...original,url:()=>finalUrl,redirectedFrom:()=>original})};
  target.goto=async()=>{requests++;target.emit('response',terminal);throw failure;};
  const redirected=await openResponse072(target,url,{});
  assert.equal(redirected.mainResponse.redirectCount,1);
  const redirectedReceipt=projectNavigationReceipt072(makeNavigationReceipt072({session:'s',
    lease:{creationId:'a',connectionDocument:'c',tabId:7},requestedUrl:url,
    startedAtUTC:new Date().toISOString(),error:{commandObservation},result:redirected}));
  assert.equal(redirectedReceipt.response.redirectCount,1);
  assert.equal(receiptAssessment(redirectedReceipt,context,null,null,url,'local-navigation-receipt').recordedRedirectCount,1);
  const unrelated={...original,url:()=>url+'/unrelated'};
  target.goto=async()=>{requests++;target.emit('response',{...terminal,request:()=>({...terminal.request(),redirectedFrom:()=>unrelated})});throw failure;};
  await assert.rejects(openResponse072(target,url,{}),failure);
  assert.equal(requests,4);
  assert.equal(target.listenerCount('response'),0);
});

test('routine input diagnostics preserve uncertainty and report the sampled source',async()=>{
 const client=new BrowserAccess('routine-input-fixture'),tabId=7;
 client.leases.set(tabId,{owned:false,connectionDocument:'fixture'});
 const source={document:'exact-document',url:'https://example.test/'};
 client.preflight=async()=>({source,count:1,candidates:[{visible:true,inViewport:true,hitTest:{state:'observed-other'},
  interactionHints:{document:{visibility:'hidden',hasFocus:false}}}]});
 let dispatched=0;
 client.effect=async(_tab,_input,_guard,seen)=>{
  dispatched++;
  assert.deepEqual(seen,{effectDocument:source.document,url:source.url});
  throw Object.assign(Error('Test transport response missing'),{code:'TRANSPORT_RESULT_UNAVAILABLE',effectUnknown:true});
 };
 await assert.rejects(client.routineAction(tabId,{kind:'click',target:{selector:'#button'},diagnoseInput:true}),error=>{
  const reply=mcpErrorResult(error);
  assert.equal(reply.effectUnknown,true);
  assert.equal(reply.diagnostic.visibility,'hidden');
  assert.equal(reply.diagnostic.hasFocus,false);
  assert.equal(reply.diagnostic.hitState,'observed-other');
  assert.equal(reply.diagnostic.stability,'not-observed');
  return true;
 });
 assert.equal(dispatched,1);
});
