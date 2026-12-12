import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { accessibilityOptions, axeAccessibilitySchema } from '../tools/axe-accessibility.mjs';
import { parityBrowserMethods } from '../tools/browser-parity-artifacts.mjs';
import { describeCatalogue } from '../tools/function-catalogue.mjs';
import { doctorMethods } from '../tools/browser-doctor.mjs';
import { auditAccessibilityPage } from '../tools/parity-artifacts.mjs';
import { closeHttpFixture } from './fixtures/close-http-server.mjs';

const require = createRequire(new URL('../runtime/package.json', import.meta.url));
const root = fileURLToPath(new URL('../', import.meta.url));
const browserOnly = { skip: process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME !== '1', timeout: 90000 };
const buttonNames = result => result.violations.find(rule => rule.id === 'button-name');

function auditAfterRootSample(page, change, options={}) {
  const nativeFrame = page.mainFrame();
  const observedFrame = {
    url: () => nativeFrame.url(), evaluate: (...args) => nativeFrame.evaluate(...args),
    async evaluateHandle(code) {
      const handle = await nativeFrame.evaluateHandle(code);
      return {
        async evaluate(...args) {
          const value = await handle.evaluate(...args);
          if (!this.changed) { this.changed=true; await change(); }
          return value;
        },
        evaluateHandle: (...args) => handle.evaluateHandle(...args),
        dispose: () => handle.dispose(),
      };
    },
  };
  return auditAccessibilityPage({ page: {
    mainFrame: () => observedFrame,
    frames: () => page.frames().map(frame => frame === nativeFrame ? observedFrame : frame),
  }, acknowledgeCost: true, ...options });
}

test('axe is lazy and its catalogue requires the high-cost acknowledgment', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'devaiaye-axe-startup-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const hook = path.join(dir, 'missing-axe.cjs');
  await writeFile(hook, `
    const Module = require('node:module');
    const resolve = Module._resolveFilename;
    Module._resolveFilename = function (request, ...rest) {
      if (request === 'axe-core' || request.startsWith('axe-core/')) {
        throw Object.assign(new Error('Synthetic missing axe-core'), {code:'MODULE_NOT_FOUND'});
      }
      return resolve.call(this, request, ...rest);
    };
  `);
  const result = spawnSync(process.execPath, ['-r', hook, 'tools/devaiaye.mjs', 'catalog', '--method', 'auditParityAccessibility'],
    { cwd: root, timeout: 15000, windowsHide: true, encoding: 'utf8', env: { ...process.env, DEVAIAYE_UPDATE_MODE: 'manual' } });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).result.item.name, 'auditParityAccessibility');
  const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
  const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');
  const mcp = new Client({ name: 'axe-isolation-test', version: '1.0.0' });
  t.after(() => mcp.close());
  await mcp.connect(new StdioClientTransport({
    command: process.execPath, args: ['-r', hook, 'tools/devaiaye-mcp.mjs'], cwd: root,
    env: { ...process.env, DEVAIAYE_UPDATE_MODE: 'manual' },
  }));
  assert.ok((await mcp.listTools()).tools.some(tool => tool.name === 'devaiaye_catalog'));
  const probe = spawnSync(process.execPath, ['-r', hook, '--input-type=module', '-e',
    "import {auditAccessibilityPage} from './tools/parity-artifacts.mjs';const page={mainFrame(){throw Error('must not dispatch')},frames(){throw Error('must not dispatch')}};console.log(JSON.stringify(await auditAccessibilityPage({page,acknowledgeCost:true})));"],
  { cwd: root, timeout: 15000, windowsHide: true, encoding: 'utf8' });
  assert.ifError(probe.error);
  assert.equal(probe.status, 0, probe.stderr);
  assert.equal(JSON.parse(probe.stdout).code, 'AXE_DEPENDENCY_UNAVAILABLE');
  const catalogue = describeCatalogue({ id: 'auditParityAccessibility' });
  assert.deepEqual(catalogue.item.inputSchema, axeAccessibilitySchema);
  assert.deepEqual(catalogue.item.invoke.request.options, { acknowledgeCost: true });
  assert.equal(catalogue.item.guide, 'docs/PARITY045_WORKFLOWS.md');
  assert.equal(catalogue.item.guideAnchor, 'accessibility-audit');
  assert.equal(catalogue.item.guideId, 'ACCESSIBILITY_AUDIT');
  assert.match(catalogue.warning, /HIGH COST/);
  assert.deepEqual(accessibilityOptions({ include: [] }).include, []);
  assert.throws(() => accessibilityOptions({ include: [''] }), /invalid/i);
  assert.throws(() => accessibilityOptions({ include: new Array(1) }), /invalid/i);
  assert.throws(() => accessibilityOptions({ profile: 'wcag-3.0-aa' }), /invalid/i);
  assert.throws(() => accessibilityOptions({ maxFrames: 0 }), /invalid/i);
  const runtime = path.join(dir,'runtime');
  const axe = path.join(runtime,'node_modules','axe-core');
  await mkdir(axe,{recursive:true});
  await writeFile(path.join(runtime,'package.json'),JSON.stringify({dependencies:{'axe-core':'4.14.1'}}));
  await writeFile(path.join(runtime,'package-lock.json'),JSON.stringify({packages:{'node_modules/axe-core':{version:'4.14.1'}}}));
  const checkDoctor = () => doctorMethods.doctor.call({root:dir},undefined,{browser:false});
  assert.equal((await checkDoctor()).checks.axeCore.state,'unavailable');
  await writeFile(path.join(axe,'package.json'), JSON.stringify({name:'axe-core',version:'4.14.1'}));
  assert.equal((await checkDoctor()).checks.axeCore.evidence.browserBundle,'missing-or-invalid');
  await writeFile(path.join(axe,'axe.min.js'), 'fixture for file presence only');
  assert.equal((await checkDoctor()).checks.axeCore.state,'matched');
});

test('axe audit joins actual frame coverage and retains scope and rule evidence', browserOnly, async t => {
  const child = createServer((request, response) => {
    response.setHeader('Content-Security-Policy', "script-src 'none'");
    response.setHeader('Content-Type', 'text/html');
    response.end('<!doctype html><html lang="en"><title>Child</title><button id="cross"></button>');
  });
  child.listen(0, '127.0.0.1');
  await once(child, 'listening');
  t.after(() => closeHttpFixture(child));
  const outer = createServer((request, response) => {
    response.setHeader('Content-Security-Policy', "script-src 'none'");
    response.setHeader('Content-Type', 'text/html');
    response.end(`<!doctype html><html lang="en"><title>Audit</title>
      <main id="scope"><button id="outer"></button>
      <iframe title="Cross" src="http://127.0.0.1:${child.address().port}/frame"></iframe>
      <iframe aria-label="Inline" srcdoc="<button id='inside'></button><iframe title='Deep' srcdoc='<button id=deep></button>'></iframe>"></iframe>
      </main><button id="outside"></button>`);
  });
  outer.listen(0, '127.0.0.1');
  await once(outer, 'listening');
  t.after(() => closeHttpFixture(outer));
  const dir = await mkdtemp(path.join(tmpdir(), 'devaiaye-axe-output-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const { chromium } = require('playwright-core');
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + outer.address().port + '/');
  const client = {
    leases: new Map([[1, {}]]), warn() {},
    identity: () => page.evaluate(() => ({ document: String(performance.timeOrigin), url: location.href })),
    targetCode: async (id, body) => body,
    run: code => Function('target', 'return (async()=>{' + code + '})()')(page),
  };
  const audit = input => parityBrowserMethods.auditParityAccessibility.call(client, 1, { acknowledgeCost: true, ...input });
  const all = await audit({ profile: 'wcag-2.2-aa' });
  assert.equal(all.state, 'completed', JSON.stringify(all.coverage));
  assert.equal(buttonNames(all).nodeCount, 5);
  assert.ok(buttonNames(all).tags.includes('wcag2a'));
  assert.deepEqual(all.coverage.frames.map(frame => frame.path), [[], [0], [1], [1, 0]]);
  assert.match(all.coverage.frames[1].url, /\/frame$/);
  assert.ok(all.coverage.frames.every(frame => typeof frame.document === 'string' && frame.document.length));
  assert.equal(page.context().pages().length, 1);
  assert.ok((await Promise.all(page.frames().map(frame => frame.evaluate(() => 'axe' in window)))).every(value => !value));
  const scoped = await audit({ include: ['#scope', '#missing'] });
  assert.equal(scoped.state, 'partial');
  assert.equal(buttonNames(scoped).nodeCount, 4);
  assert.deepEqual(scoped.coverage.selectors.map(selector => [selector.state, selector.count]), [['matched', 1], ['missing', 0]]);
  const refused = await audit({ include: ['#scope', '#missing'], requireAllIncludes: true });
  assert.equal(refused.reason, 'scope-incomplete');
  assert.equal(refused.state, 'unavailable');
  const invalid = await audit({ include: ['#scope', '#invalid['] });
  assert.equal(invalid.reason, 'invalid-selector');
  const bounded = await audit({ maxFrames: 2 });
  assert.equal(bounded.state, 'partial');
  assert.equal(buttonNames(bounded).nodeCount, 3);
  assert.ok(bounded.manualChecks.some(rule => rule.id === 'frame-tested' && rule.samples.length));
  assert.equal(bounded.coverage.frames.at(-1).reason, 'frame-budget');
  const output = path.join(dir, 'axe.json');
  const over = await audit({ output, maxBytes: 1 });
  assert.equal(over.code, 'AXE_OUTPUT_BUDGET');
  await assert.rejects(readFile(output), { code: 'ENOENT' });
  const collected = await audit({ maxCollectionBytes: 1 });
  assert.equal(collected.reason, 'collection-byte-budget');
  const written = await audit({ output, include: ['#scope'] });
  assert.equal(written.state, 'completed');
  const artifact = JSON.parse(await readFile(output, 'utf8'));
  assert.deepEqual(artifact.devaiaye.coverage, written.coverage);
  assert.equal(artifact.violations.find(rule => rule.id === 'button-name').nodes.length, 4);
  await assert.rejects(audit({ output }), { code: 'EEXIST' });
});

test('axe observations keep upstream caveats separate and preserve page-owned engines', browserOnly, async t => {
  const { chromium } = require('playwright-core');
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html lang="en"><title>Boundaries</title>
    <a href="#missing">Skip to content</a><input name="missing">
    <a href="#here">Working</a><main id="here">Text</main>
    <a href="#legacy">Legacy anchor</a><a name="legacy"></a>
    <iframe tabindex="-1" aria-label="Authors" srcdoc="<a href='#1'>Inside</a>"></iframe>
    <iframe title="Authors" srcdoc="<p>Different content</p>"></iframe>
    <dialog aria-label="Dialog"><button>Dismiss</button></dialog>
    <div role="grid" aria-label="Grid"><div role="row"><span role="columnheader">Header</span></div></div>`);
  await page.locator('dialog').evaluate(dialog => dialog.showModal());
  const audit = options => auditAccessibilityPage({ page, acknowledgeCost: true, ...options });
  const result = await audit({});
  const signals = Object.fromEntries(result.review.automatedSignals.map(signal => [signal.id, signal]));
  assert.deepEqual(signals['unresolved-fragment-target'].candidates.map(link => link.fragment), ['#missing']);
  assert.ok(signals['active-native-modal']);
  assert.deepEqual(signals['shared-frame-name'].candidates.map(frame => frame.name), ['Authors']);
  assert.ok(signals['aria-grid-header-review']);
  assert.ok(result.violations.some(rule => rule.id === 'frame-focusable-content'), 'keep the upstream result alongside its advisory');
  await page.locator('dialog').evaluate(dialog => dialog.close());
  const nested = page.frames()[1];
  await nested.evaluate(() => { window.axe = window.originalAxe = { custom: 1 }; });
  const collision = await audit({});
  assert.equal(collision.state, 'partial');
  assert.equal(collision.coverage.frames[1].reason, 'page-axe-present');
  assert.ok(await nested.evaluate(() => window.axe === window.originalAxe && window.axe.custom === 1));
  await page.evaluate(() => { window.axe = window.originalAxe = { custom: 2 }; });
  assert.equal((await audit({ include: [] })).reason, 'page-axe-present');
  assert.ok(await page.evaluate(() => window.axe === window.originalAxe && window.axe.custom === 2));
  await page.goto('about:blank');
  await page.setContent('<iframe title="One" srcdoc="<button id=one></button>"></iframe><iframe title="Two" srcdoc="<button id=two></button>"></iframe>');
  const reordered = await auditAfterRootSample(page, () => page.evaluate(() => {
    document.body.moveBefore(document.body.lastElementChild, document.body.firstElementChild);
  }));
  assert.equal(reordered.state,'partial');
  assert.equal(reordered.coverage.observedPlaywrightFrames,3);
  assert.deepEqual(reordered.coverage.frames.slice(1).map(frame => frame.reason),['frame-target-unavailable','frame-target-unavailable']);
  assert.equal(buttonNames(reordered),undefined,'do not attribute findings to swapped child frame locators');
  await page.goto('data:text/html,<button>A</button>');
  const changed = await auditAfterRootSample(page, () => page.goto('data:text/html,<button>B</button>'));
  assert.equal(changed.code, 'AXE_SOURCE_CHANGED');
  assert.equal(changed.violations, undefined);
  await page.goto('about:blank');
  await page.setContent('<main id=axe><button>Named</button></main><main hidden id=hidden><button></button></main>');
  const namedElement=await audit({include:['#axe'],profile:'wcag-2.2-aa'});
  assert.equal(namedElement.state,'completed',JSON.stringify(namedElement.coverage));
  assert.equal(await page.evaluate(()=>window.axe===document.getElementById('axe')),true);
  assert.equal((await audit({include:['#hidden'],requireAllIncludes:true})).reason,'scope-inactive');
  assert.equal((await audit({include:['main:has(button)']})).reason,'selector-unsupported-by-axe');
  const bounded=await audit({include:['#axe'],profile:'wcag-2.2-aa',maxBytes:6000});
  assert.equal(bounded.state,'completed');
  assert.ok(bounded.resourceBudget.rawAssemblyBytes>6000);
  assert.ok(Buffer.byteLength(JSON.stringify(bounded))<=6000);
  const mutation=await auditAfterRootSample(page,()=>page.locator('button').first().evaluate(button=>{button.textContent='';}),
    {include:['#axe'],requireStableContent:true});
  assert.equal(mutation.reason,'content-changed-or-unverified');
  await page.setContent('<main><div id=host></div><a hidden href="#hidden-target">Hidden</a></main>');
  await page.locator('#host').evaluate(node=>{
    node.attachShadow({mode:'open'}).innerHTML='<section id=scope><button></button><a href="#missing">Link</a></section>';
  });
  const shadow=await audit({includeShadowPaths:[['#host','#scope']],requireAllIncludes:true});
  assert.equal(shadow.state,'completed',JSON.stringify(shadow.coverage));
  assert.ok(buttonNames(shadow));
  assert.deepEqual(shadow.review.automatedSignals.find(x=>x.id==='unresolved-fragment-target')?.candidates.map(x=>x.fragment),['#missing']);
});
