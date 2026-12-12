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
