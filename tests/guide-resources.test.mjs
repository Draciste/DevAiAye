import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Worker } from 'node:worker_threads';
import index from '../docs/guide-index.json' with { type: 'json' };
import { readGuide } from '../tools/guide-resources.mjs';
import { describeCatalogue } from '../tools/function-catalogue.mjs';
import { describeParityContract } from '../tools/parity-contract.mjs';

const root = new URL('../', import.meta.url);
const digest = value => createHash('sha256').update(value).digest('hex');
const require = createRequire(new URL('runtime/package.json', root));
const canonical = async name => Buffer.from((await readFile(new URL(name, root), 'utf8')).replaceAll('\r\n', '\n'));
const methods = {
  CAPTURE058: ['browser.inspectCaptureConstraints'],
  PRINT059: ['browser.comparePrintMedia', 'browser.releasePrintMedia'],
  OBSERVATION059: ['browser.inspectPageState', 'browser.observePageTransition', 'browser.prepareCapture'],
  OBSERVATION082: ['browser.observeAria', 'browser.observeRetained082', 'browser.readObservation082'],
  EVIDENCE059: ['local.assessBrowserEvidence'],
  MEDIA040_NOTES: ['browser.captureMediaFrames', 'browser.closeMediaObserver', 'browser.downloadMediaAsset',
    'browser.mediaInfo', 'browser.readMediaObserver', 'browser.sampleMedia', 'browser.startMediaObserver'],
  MEDIA083: ['local.writeArtifact'],
};

test('every indexed local guide and historical alias returns its own canonical bytes', async () => {
  for (const [guide, file] of Object.entries(index.files)) {
    const bytes = await canonical(guide);
    const whole = await readGuide({ id: guide });
    assert.equal(whole.sha256, digest(bytes), guide);
    assert.equal(whole.text, bytes.toString('utf8'), guide);
    for (const section of file.sections ?? []) {
      const expected = bytes.subarray(section.start, section.start + section.bytes);
      const historic = section.id.startsWith('RELEASE_');
      const aliases = [section.id, section.id + '.md', guide + '#' + section.anchor,
        (historic ? 'docs/releases/' : 'docs/') + section.id + '.md'];
      if (historic) aliases.push(section.id.slice(8), 'v' + section.id.slice(8));
      for (const id of aliases) {
        const content = await readGuide({ id });
        assert.equal(content.scope, 'section', id);
        assert.equal(content.guideAnchor, section.anchor, id);
        assert.equal(content.sha256, digest(expected), id);
        assert.equal(content.text, expected.toString('utf8'), id);
      }
      assert.equal((await readGuide({ id: section.id, full: true })).text, whole.text);
    }
  }
});

test('methods select the right section when adjacent sections also exist', async () => {
  for (const [guideId, ids] of Object.entries(methods)) {
    for (const id of ids) {
      const { item } = describeCatalogue({ id, minimal: true });
      assert.equal(item.guideId, guideId, id);
      assert.equal((await readGuide({ id })).sha256, (await readGuide({ id: guideId })).sha256, id);
      if (item.schemaId) {
        const schema = describeParityContract(item.schemaId);
        if (schema.guide) assert.equal(schema.guideAnchor, item.guideAnchor, id);
      }
    }
  }
  for (const id of ['../README.md', '__proto__', 'browser.missingGuide', 'docs/guides/capture-and-print.md#typo'])
    await assert.rejects(readGuide({ id }), { code: 'GUIDE_UNKNOWN' });
  await assert.rejects(readGuide({ id: 'PRINT059', full: 'true' }), { code: 'GUIDE_INPUT' });
  await assert.rejects(readGuide({ id: 'PRINT059', archive: 'relative.zip' }), { code: 'GUIDE_ARCHIVE_PATH' });
});

test('release ZIP verifies guide bytes and index after replacing an open process’s last archive', async t => {
  const { ZipWriter, Uint8ArrayWriter, Uint8ArrayReader } = require('@zip.js/zip.js');
  const dir = await mkdtemp(path.join(tmpdir(), 'devaiaye-guide-zip-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const archive = path.join(dir, 'docs.zip');
  const guide = 'docs/guides/capture-and-print.md';
  const original = await canonical(guide);
  const originalIndex = await canonical('docs/guide-index.json');
  async function writeZip(items) {
    const writer = new ZipWriter(new Uint8ArrayWriter(), { useWebWorkers: false });
    for (const [name, data] of items) await writer.add(name, new Uint8ArrayReader(data));
    const bytes = await writer.close();
    await rm(archive, { force: true });
    await writeFile(archive, bytes, { flag: 'wx' });
  }
  await writeZip([['docs/guide-index.json', originalIndex], [guide, original]]);
  for (const result of await Promise.all(['CAPTURE058','PRINT059'].map(id => readGuide({ id, archive })))) {
    assert.equal(result.source, 'source-zip');
    assert.equal(result.sha256, (await readGuide({ id: result.requestedId })).sha256);
  }
  await writeZip([['docs/guide-index.json', originalIndex], [guide, Buffer.concat([original,Buffer.from('\r')])]]);
  await assert.rejects(readGuide({id:'PRINT059',archive}),error=>
    error.code==='GUIDE_ARCHIVE_INVALID'&&error.message.includes('Expected '+original.length+' bytes, received '+(original.length+1)));
  const changed = Buffer.from(original);
  changed[0] ^= 1;
  await writeZip([['docs/guide-index.json', originalIndex], [guide, changed]]);
  await assert.rejects(readGuide({ id: 'PRINT059', archive }), { code: 'GUIDE_INTEGRITY' });
  await writeZip([['docs/guide-index.json', Buffer.from('{}\n')], [guide, original]]);
  await assert.rejects(readGuide({ id: 'PRINT059', archive }), { code: 'GUIDE_VERSION_MISMATCH' });
  await writeZip([['docs/guide-index.json', originalIndex], ['GUIDE-PACK', Buffer.from('DevAiAye guide pack 1\n')]]);
  await assert.rejects(readGuide({ id: 'PRINT059', archive }), { code: 'GUIDE_ARCHIVE_INVALID' });
});

for (const [key, source] of [['DEVAIAYE_TEST_GUIDE_PACK','guide-pack'], ['DEVAIAYE_TEST_RELEASE_ZIP','source-zip']]) {
  test('reads every guide and section from the generated ' + source, { skip: !process.env[key] }, async () => {
    const archive = process.env[key];
    for (const [guide, file] of Object.entries(index.files)) {
      const ids = [guide, ...(file.sections ?? []).map(section => section.id)];
      for (const id of ids) {
        const local = await readGuide({ id });
        const packed = await readGuide({ id, archive });
        assert.equal(packed.source, source, id);
        assert.equal(packed.sha256, local.sha256, id);
        assert.equal(packed.text, local.text, id);
      }
    }
  });
}

test('Lighthouse compatibility exports and relocated worker load the installed provider', async t => {
  const old = await import('../tools/lighthouse-plan064.mjs');
  const current = await import('../tools/lighthouse/plan.mjs');
  assert.equal(old.planLighthouseAudit064, current.planLighthouseAudit064);
  assert.equal((await old.planLighthouseAudit064()).provider.available, true);
  const dir = await mkdtemp(path.join(tmpdir(), 'devaiaye-lighthouse-worker-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'ordinary.json');
  await writeFile(file, '{}');
  const worker = new Worker(new URL('../tools/lighthouse/worker.mjs', import.meta.url), {
    workerData: { operation: 'replay', options: { file, maxBytes: 1024 }, outputFiles: [] },
  });
  t.after(() => worker.terminate());
  const finished = once(worker, 'exit');
  const [message] = await once(worker, 'message');
  assert.equal(message.error?.code, 'CAPTURE_INCOMPATIBLE', JSON.stringify(message));
  assert.equal((await finished)[0], 0);
});
