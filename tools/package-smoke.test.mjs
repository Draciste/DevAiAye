import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { readGuide } from './guide-resources.mjs';

const root = new URL('../', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));

test('distributed manifests agree and referenced release files exist', () => {
  const release = read('RELEASE.json');
  const packageInfo = read('package.json');
  const lock = read('runtime/package-lock.json');
  for (const manifest of [packageInfo, read('tools/tab-witness/manifest.json'), read('runtime/package.json'), lock, lock.packages['']]) {
    assert.equal(manifest.version, release.version);
  }
  for (const path of [release.entry, release.library, release.vendorPins, release.verification,
    release.changes, 'tools/tab-witness/witness.js', ...Object.values(packageInfo.bin)]) {
    assert.equal(statSync(new URL(path, root)).isFile(), true, path);
  }
});

test('the distributed CLI starts and reports its release without attaching', () => {
  const entry = fileURLToPath(new URL('bin/devaiaye.mjs', root));
  const result = spawnSync(process.execPath, [entry, 'version'], {
    cwd: fileURLToPath(root), encoding: 'utf8', windowsHide: true, timeout: 10000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).version, read('RELEASE.json').version);
});

test('packaged release notes and stable guide IDs resolve before runtime setup', async () => {
  const release = read('RELEASE.json');
  const notes = await readGuide({ id: release.version });
  assert.equal(notes.version, release.version);
  assert.equal(notes.guide, release.changes);
  assert.equal(notes.guideAnchor, release.changesAnchor);
  assert.match(notes.text, new RegExp(release.version.replaceAll('.', '\\.')));
  const section = await readGuide({ id: 'PRINT059' });
  assert.equal(section.scope, 'section');
  assert.match(section.text, /comparePrintMedia/);
});
