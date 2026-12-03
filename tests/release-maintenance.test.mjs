import '../tools/update/maintenance-tests.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { mkdtemp, mkdir, writeFile, rm, cp, realpath } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { compareMedia } from '../tools/update/native-inventory.mjs';

test('media releases match OS, ABI, stable build flavor and a complete macOS tool pair', () => {
  const tag = 'autobuild-2026-12-01-00-00';
  const name = 'ffmpeg-n9.1-1-g123-win64-gpl-9.1.zip';
  const pin = 'https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/' + tag + '/' + name;
  const releases = [
    {
      tag_name: 'autobuild-2026-12-02-00-00',
      assets: [name, name.replace('-gpl-', '-gpl-shared-'), name.replace('win64', 'winarm64')].map((n) => ({
        name: n,
        state: 'uploaded'
      }))
    }
  ];
  assert.equal(compareMedia('win32-x64', pin, releases).newer, false);
  releases[0].assets[0].name = name.replace('1-g123', '2-g234');
  assert.equal(compareMedia('win32-x64', pin, releases).newer, true);
  assert.throws(() => compareMedia('linux-x64', pin, releases));
  const mac = 'https://ffmpeg.martin-riedl.de/download/macos/arm64/1795207104_9.1/ffmpeg.zip';
  const link = (arch, stamp, which) =>
    'href="/download/macos/' + arch + '/' + stamp + '_9.1/' + which + '.zip"';
  const one = link('arm64', '1795207105', 'ffmpeg') + ' ' + link('amd64', '1795207105', 'ffprobe');
  assert.throws(() => compareMedia('darwin-arm64', mac, one));
  assert.equal(
    compareMedia('darwin-arm64', mac, one + ' ' + link('arm64', '1795207105', 'ffprobe')).newer,
    true
  );
});

test('portable runtime diagnostics follow the single selector across an active and retained client', async (t) => {
  const home = await realpath(await mkdtemp(path.join(os.tmpdir(), 'portable identity ')));
  t.after(() => rm(home, { recursive: true, force: true }));
  const root = path.join(home, 'releases', '0.5.24');
  await mkdir(path.join(root, 'tools', 'update'), { recursive: true });
  for (const name of [
    'runtime-identity083.mjs',
    'data-boundary066.mjs',
    'read061-diagnostic.mjs',
    'update/core.mjs',
    'update/diagnostics.mjs',
    'update/product.mjs'
  ])
    await cp(new URL('../tools/' + name, import.meta.url), path.join(root, 'tools', name));
  const record = path.join(home, 'managed.json');
  const select = (active) =>
    writeFile(
      record,
      JSON.stringify({
        schema: 1,
        repository: 'Draciste/DevAiAye',
        active,
        previous: null,
        rollbackHold: false
      })
    );
  for (const v of ['0.5.24', '0.5.25']) {
    const r = path.join(home, 'releases', v);
    await mkdir(r, { recursive: true });
    await writeFile(path.join(r, 'RELEASE.json'), JSON.stringify({ version: v, sessionOriginsVersion: 1 }));
    const q = path.join(home, 'maintenance', 'qualified');
    await mkdir(q, { recursive: true });
    await writeFile(path.join(q, v + '.json'), JSON.stringify({ version: v }));
  }
  const env = { DEVAIAYE_PREVIOUS_INSTALLATION: home, DEVAIAYE_MANAGED_RELEASES_ROOT: path.dirname(root) };
  for (const [k, v] of Object.entries(env)) {
    const old = process.env[k];
    process.env[k] = v;
    t.after(() => {
      if (old === undefined) delete process.env[k];
      else process.env[k] = old;
    });
  }
  const api = await import(pathToFileURL(path.join(root, 'tools', 'runtime-identity083.mjs')));
  await select('0.5.24');
  assert.equal((await api.connectionReleaseStatus083()).selection, 'current');
  await select('0.5.25');
  assert.equal((await api.connectionReleaseStatus083()).selection, 'restart-required');
  assert.equal(api.runtimeIdentity083().running.version, '0.5.24');
  await select('0.5.26');
  assert.equal((await api.connectionReleaseStatus083()).selection, 'unverified');
});
