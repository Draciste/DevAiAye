import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { BrowserAccess } from '../tools/browser-access.mjs';
import { makeNavigationReceipt072 } from '../tools/navigation-receipt072.mjs';

const require = createRequire(new URL('../runtime/package.json', import.meta.url));
const skipped = process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME !== '1';

test('Battleground controls separate provider result, document, target, and effect', { skip: skipped }, async t => {
  const pages = new Map([
    ['/ready', '<h1 id="goal">Ready on this page</h1>'],
    ['/warning', '<main><h1>Certifikát nelze ověřit</h1><button>Zpátky do bezpečí</button></main>'],
    ['/denied', '<h1>Access denied</h1>'],
    ['/challenge', '<h1>Access denied</h1>'],
    ['/rate', '<h1>Too many requests</h1>'],
    ['/frames', '<!DOCTYPE html><frameset cols="50%,50%"><frame src="/child"></frame><frame src="/child"></frame></frameset>'],
    ['/child', '<p>Frame content</p>'],
    ['/changed', '<p>Changed frame</p>'],
    ['/ui', `<style>#scroll,#sticky {height:90px;overflow:auto;position:relative} #keep {position:sticky;top:0}</style>
      <div id="scroll"><div data-key="first" style="height:200px">first</div><div data-key="second" style="height:200px">second</div></div>
      <div id="sticky"><div id="keep" data-key="same">same</div><div style="height:350px"></div></div>
      <button id="same" hidden>Duplicate</button><button id="other">Duplicate</button>
      <button role="switch" aria-checked="true" id="switch">Switch</button>
      <div role="grid" aria-rowcount="300"><div role="row" aria-rowindex="9"><span role="gridcell">Apple</span><span role="gridcell">Fruit</span></div></div>
      <div contenteditable="true" aria-label="Editable test surface">Sample</div>
      <dialog open><button>Povolit jenom nezbytné</button><button>Povolit všechny</button></dialog>
      <a href="/ready" target="_blank" id="popup">Open fixture</a>
      <button id="alert" onclick="alert('fixture')">Open alert</button>`],
  ]);
  const server = createServer((request, response) => {
    const route = request.url;
    const status = ['/challenge','/denied'].includes(route) ? 403 : route === '/rate' ? 429 : 200;
    response.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8',
      ...(route === '/challenge' ? { 'cf-mitigated': 'challenge' } : {}),
      ...(route === '/rate' ? { 'Retry-After': '17' } : {}) });
    const body = pages.get(route) ?? '';
    response.end(route === '/frames' ? body : '<!doctype html>' + body);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await require('playwright-core').chromium.launch({ channel: 'chrome', headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage(), binding = 'fixture-page-provider';
  const client = new BrowserAccess('battleground-regression');
  client.leases.set(7, { connectionDocument: binding, owned: true, creationId: 'fixture-nav' });
  client.pageProviderBinding092 = async () => binding;
  client.targetCode = async (_tab, body) => body;
  client.bridgeCall = async () => assert.fail('Scoped tests may not request native transport');
  // A disposable Chrome drives the real DOM and Playwright; the command sandbox
  // deliberately supplies neither performance nor timers, like the scoped CLI.
  const execute = async source => JSON.parse(JSON.stringify(await runInNewContext(source)(page)));
  client.run = code => execute('(async target=>{' + code + '})');
  client.effect = async (_tab, spec, _guard, _source, { checkActionResult } = {}) => {
    const result = await execute('(' + spec.code + ')');
    checkActionResult?.(result);
    return { result };
  };

  const open = async route => {
    const response = await page.goto(base + route);
    const headers = response.headers();
    return makeNavigationReceipt072({ session: client.session, lease: { ...client.leases.get(7), tabId: 7 }, requestedUrl: response.url(), startedAtUTC: new Date().toISOString(), result: {
      navigationSnapshot: await client.identity(7), mainResponse: { status: response.status(), url: response.url(), retryAfter: headers['retry-after'], challengeHeader: headers['cf-mitigated'] ?? 'absent' },
    } });
  };

  let receipt = await open('/ready');
  assert.equal((await client.navigationStatus072(7, { receipt, goalSelector: '#goal' })).taskPostcondition.state, 'observed');
  assert.equal((await client.pageReadiness(7, { goal: { selector: '#goal' } })).state, 'usable');
  const targeted = await client.waitAndRead068(7, { selector: '#goal', text: 'Ready on this page' });
  assert.equal(targeted.state, 'matched');
  assert.equal(targeted.commandClock, 'nondecreasing-wall-clock');
  await page.evaluate(() => { document.querySelector('#goal').remove(); setTimeout(() => {
    const goal = document.createElement('p'); goal.id = 'goal'; goal.textContent = 'Delayed goal'; document.body.append(goal);
  }, 180); });
  assert.equal((await client.observeContent(7, { goal: { selector: '#goal' }, policy: 'until-goal', pollMs: 30 })).state, 'usable');

  receipt = await open('/warning');
  const warning = await client.navigationStatus072(7, { receipt, goalSelector: '#goal' });
  assert.equal(warning.navigationOutcome.transport.status, 200);
  assert.equal(warning.contentGate.state, 'client-warning-candidate');
  assert.equal(warning.taskPostcondition.state, 'not-observed');
  for (const [route, header, state] of [['/challenge', 'challenge', 'http-forbidden'], ['/denied', 'absent', 'http-forbidden'], ['/rate', 'absent', 'http-rate-limited']]) {
    receipt = await open(route);
    const observation = await client.navigationStatus072(7, { receipt, includePage: true });
    assert.equal(observation.navigationOutcome.attempt.challengeHeader.state, header);
    assert.equal(observation.contentGate.state, state);
    if (route === '/rate') assert.equal(observation.navigationOutcome.attempt.retryAfter.deltaSeconds, 17);
  }
  await open('/ready');
  assert.equal((await client.navigationStatus072(7, { receipt, includePage: true })).navigationOutcome.attempt.state, 'document-mismatch');

  await open('/frames');
  const frames = (await client.frameSummary(7, { includeReadTargets: true })).frames;
  assert.equal(frames.length, 3);
  assert.notDeepEqual(frames[1].readTarget.path, frames[2].readTarget.path);
  assert.match((await client.readFrame050(7, { target: frames[2].readTarget })).read.text, /Frame content/);
  await page.frames()[2].goto(base + '/changed');
  assert.equal((await client.readFrame050(7, { target: frames[2].readTarget })).state, 'source-changed');
  assert.equal((await client.readFrame050(7, { target: frames[1].readTarget })).state, 'observed');

  await open('/ui');
  const pf = await client.preflight(7, { selector: '#same' });
  assert.equal(pf.candidates[0].inViewport, null);
  assert.equal(pf.candidates[0].hitTest.state, 'no-layout-box');
  assert.equal((await client.preflight(7, { selector: '#switch' })).candidates[0].inputCapabilities.supportsToggle, true);
  const read = await client.readPage(7, { gridStructure: true });
  assert.deepEqual(read.grid.rows[0].cells.map(cell => cell.text), ['Apple', 'Fruit']);
  assert.equal(read.grid.owners[0].declaredRows, 300);
  assert.ok(read.items.some(item => item.contentEditable));
  const access = await client.inspectAccessSurface081(7, { includeHeuristics: true });
  assert.ok(access.candidates.some(item => item.suggestedIntent === 'necessary-only-candidate'));
  assert.ok(access.candidates.some(item => item.suggestedIntent === 'opt-in-candidate'));
  await assert.rejects(client.scrollPage(7, { selector: '#absent', deltaY: 20 }), { code: 'SCROLL_PRECONDITION_FAILED', dispatch: 'not-attempted' });
  await assert.rejects(client.scrollPage(7, { selector: '#same,#other', deltaY: 20 }), { code: 'SCROLL_PRECONDITION_FAILED', dispatch: 'not-attempted' });
  const rowWitness = { selector: '[data-key]', keyAttribute: 'data-key' };
  const moved = (await client.scrollPage(7, { selector: '#scroll', deltaY: 250, timeoutMs: 800, rowWitness })).result;
  assert.equal(moved.geometry.moved, true);
  assert.equal(moved.rowProgress.state, 'keys-changed');
  const unchanged = (await client.scrollPage(7, { selector: '#sticky', deltaY: 150, timeoutMs: 600, rowWitness })).result;
  assert.equal(unchanged.geometry.moved, true);
  assert.equal(unchanged.rowProgress.state, 'keys-unchanged-at-sample');
  const dialog = (await client.routineAction(7, { kind: 'click', target: { selector: '#alert' }, dialog: { action: 'dismiss' } })).result;
  assert.equal(dialog.dialogs[0].state, 'resolved');
  const popup = (await client.routineAction(7, { kind: 'click', target: { selector: '#popup' }, observePopupMs: 500 })).result;
  assert.equal(popup.popupObservation.state, 'observed');
  assert.equal(page.context().pages().length, 2);
});
