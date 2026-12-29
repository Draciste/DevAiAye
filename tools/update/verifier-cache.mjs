// Installer-private npm caches. A successful npm exit can omit optional packages.
import path from 'node:path';
import {constants} from 'node:fs';
import { createHash } from 'node:crypto';
import { lstat, open, readdir, readFile, copyFile, mkdir, rename, mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { digest } from './core.mjs';
import { at, fault, withCleanup } from './diagnostics.mjs';

const index = JSON.parse(await readFile(new URL('verifier-files.json', import.meta.url), 'utf8'));
const miss = message => fault('VERIFIER_INCOMPLETE', message);
const check = (ok, message) => { if (!ok) throw miss(message); };
const absent = error => ['ENOENT', 'ENOTDIR', 'VERIFIER_INCOMPLETE'].includes(error.code);

async function info(file) {
  const stat = await lstat(file, {bigint: true});
  if (stat.isSymbolicLink() || !(stat.isFile() || stat.isDirectory())) {
    throw fault('VERIFIER_UNSAFE_PATH', 'Unexpected link or special file in verifier cache', { path: file });
  }
  return stat;
}
async function folder(dir) {
  check((await info(dir)).isDirectory(), 'Expected directory: ' + dir);
}
const identityFields = ['dev','ino','size','mtimeNs','ctimeNs','mode'];
const differences = (a,b) => identityFields.filter(k => a[k] !== b[k]);

async function checkedRead(file, st, remaining, hash) {
  // A fresh Windows executable can receive a metadata-only change after launch.
  // Never reuse a raced read. Reopen, rehash and require one complete stable observation.
  for (let attempt = 0;; attempt++) {
    try { return await readOnce(file,st,remaining,hash); }
    catch (e) {
      if (process.platform !== 'win32' || attempt >= 2 || e.code !== 'VERIFIER_READ_CHANGED' ||
          e.fields.length !== 1 || e.fields[0] !== 'ctimeNs') throw e;
      await delay(50 * (attempt+1));
      const next = await info(file);
      if (differences(st,next).some(k => k !== 'ctimeNs')) throw e;
      st = next;
    }
  }
}

async function readOnce(file, st, remaining, hash) {
  check(st.isFile() && st.size <= remaining, 'Unexpected verifier file: ' + file);
  const same = other => other.isFile() && differences(st,other).length === 0;
  const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  return withCleanup(async () => {
    const opened = await handle.stat({bigint: true});
    if (opened.dev !== st.dev && st.dev === 0n && process.platform === 'win32')
      throw fault('RUNTIME_FILE_IDENTITY','Windows reported inconsistent device IDs. Retry with a compatible Node build on this volume.');
    if (!same(opened)) throw fault('VERIFIER_READ_CHANGED', 'Verifier file changed before opening', {fields:differences(st,opened)});
    const size = Number(st.size);
    const bytes = Buffer.alloc(hash ? Math.min(size, 512 * 1024) : size);
    const sum = hash && createHash('sha256');
    let offset = 0;
    while (offset < size) {
      const {bytesRead} = await handle.read(bytes, hash ? 0 : offset, Math.min(bytes.length, size - offset), offset);
      check(bytesRead > 0, 'Incomplete verifier read');
      if (sum) sum.update(bytes.subarray(0,bytesRead));
      offset += bytesRead;
    }
    const afterDescriptor = await handle.stat({bigint:true}), afterPath = await info(file);
    if (!same(afterDescriptor) || !same(afterPath)) {
      const fields = identityFields.filter(k =>
        st[k] !== afterDescriptor[k] || st[k] !== afterPath[k]);
      throw fault('VERIFIER_READ_CHANGED', 'Verifier file changed during inspection: '+fields.join(', '), {fields});
    }
    return sum ? sum.digest('hex') : bytes;
  }, () => handle.close(), 'close-verifier-file');
}
async function small(file, max = 1024 * 1024) {
  return checkedRead(file, await info(file), max, false);
}

async function verifyPackage(dir, pin, binary) {
  let total = 0, directories = 0;
  const rows = new Map();
  async function walk(base) {
    check(++directories <= pin.files + 32, 'Unexpected directory count');
    await folder(path.join(dir, base));
    const entries = binary ? (base ? [binary] : ['bin', 'package.json']) : await readdir(path.join(dir, base));
    for (const name of entries) {
      const file = base ? base + '/' + name : name;
      const stat = await info(path.join(dir, file));
      if (stat.isDirectory()) {
        check((!binary || file === 'bin') && file.split('/').length <= 32, 'Unexpected verifier directory');
        await walk(file);
      } else {
        check(rows.size < pin.files, 'Excess files in verifier package');
        check(!/[\r\n\\]/.test(name), 'Unexpected package file name');
        if (binary && base && process.platform !== 'win32') check((stat.mode & 73n) !== 0n, 'Portable Node lacks execute permission');
        rows.set(file, await checkedRead(path.join(dir, file), stat, pin.size - total, true));
        total += Number(stat.size);
      }
    }
  }
  await walk('');
  const tree = [...rows.keys()].sort().map(key => rows.get(key) + '  ' + key + '\n').join('');
  check(total === pin.size && rows.size === pin.files && digest(tree) === pin.sha256,
    'Wrong verifier contents: ' + path.basename(dir));
}

async function manifest(root, hash, pins) {
  await folder(root);
  check(pins.lock === hash && digest(await small(path.join(root, 'package-lock.json'))) === hash &&
    digest(await small(path.join(root, 'package.json'))) === pins.manifest, 'Verifier manifest or lock mismatch');
}

export async function inspect(root, hash, { portable, ready = true } = {}) {
  const pins = portable ? index.node : index.libraries;
  await manifest(root, hash, pins);
  if (ready) check((await small(path.join(root, '.ready'), 64)).toString() === hash, 'Invalid verifier completion marker');
  const modules = path.join(root, 'node_modules');
  await folder(modules);
  if (portable) {
    const pin = Object.hasOwn(pins.packages, portable) && pins.packages[portable];
    if (!pin) throw fault('VERIFIER_PLATFORM', 'No portable verifier for ' + portable + '. Set DEVAIAYE_VERIFIER_NODE.');
    await verifyPackage(path.join(modules, portable), pin, process.platform === 'win32' ? 'node.exe' : 'node');
    return;
  }
  const names = Object.keys(pins.packages);
  // Exclude shadow modules at both the root and a scope. npm's generated lock is not code.
  for (const scope of ['', ...new Set(names.filter(n => n.startsWith('@')).map(n => n.split('/')[0]))]) {
    const place = path.join(modules, scope);
    await folder(place);
    for (const entry of await readdir(place)) {
      if (!scope && entry === '.package-lock.json') {
        check((await info(path.join(place,entry))).isFile(), 'Unexpected npm metadata');
        continue;
      }
      const name = scope ? scope + '/' + entry : entry;
      check(names.some(n => n === name || n.startsWith(name + '/')), 'Unexpected verifier module: ' + name);
    }
  }
  for (const name of names)
    await verifyPackage(path.join(modules, name), pins.packages[name]);
}
export async function checkStagedLibraries(dir) {
  await inspect(dir, index.libraries.lock);
}

const loadProbe = `
  const dep = require('node:module').createRequire(require('node:path').join(process.cwd(),'package.json'));
  const check = (value) => { if(typeof value !== 'function') throw Error('Verifier export missing') };
  check(dep('@sigstore/bundle').bundleFromJSON);
  const verify = dep('@sigstore/verify');
  [verify.Verifier, verify.toSignedEntity, verify.toTrustMaterial, dep('@sigstore/tuf').getTrustedRoot,
    dep('yauzl').open, dep('yauzl').fromBufferPromise].forEach(check);
  process.stdout.write('ready');
`;
async function move(from, to) {
  for (let attempt = 0; ; attempt++) {
    try { return await rename(from, to); }
    catch (error) {
      if (attempt === 4 || !['EPERM','EBUSY','EACCES'].includes(error.code)) throw error;
      await delay(50 * (2 ** attempt));
    }
  }
}

// Called under the managed installation lock. Never repair by deleting an existing selection.
export async function ensurePackage({ from, hash, dest, portable, node, ci, run }) {
  const cache = path.dirname(dest);
  const pins = portable ? index.node : index.libraries;
  await manifest(from, hash, pins);
  if (portable && !Object.hasOwn(pins.packages, portable))
    throw fault('VERIFIER_PLATFORM', 'No portable verifier for ' + portable + '. Set DEVAIAYE_VERIFIER_NODE.');
  await mkdir(cache, { recursive: true, mode: 0o700 });
  await folder(cache);
  let exists = false;
  try {
    await folder(dest);
    exists = true;
    await inspect(dest, hash, { portable });
  } catch (error) {
    if (!absent(error)) throw error;
    if (!exists && error.code !== 'ENOENT') throw error;
    if (exists && (await readdir(cache)).filter(n => n.startsWith('.incomplete-')).length >= 4)
      throw fault('VERIFIER_QUARANTINE_LIMIT','Repeated incomplete caches. Inspect the preserved .incomplete- directories before repairing again.', {path:cache});
    const tmp = await mkdtemp(path.join(cache, '.npm-'));
    await withCleanup(async () => {
      for (const name of ['package.json', 'package-lock.json'])
        await copyFile(path.join(from, name), path.join(tmp, name));
      await manifest(tmp, hash, pins);
      await ci(tmp, { node, optional: Boolean(portable) });
      try { await inspect(tmp, hash, { portable, ready: false }); }
      catch (e) {
        if (absent(e)) throw miss('npm did not install the complete verifier ' + (portable || 'libraries') + ': ' + e.message);
        throw e;
      }
      const previous = exists ? path.join(await mkdtemp(path.join(cache, '.incomplete-')), 'previous') : null;
      if (previous) {
        try { await move(dest, previous); }
        catch (e) {
          await rmdir(path.dirname(previous)).catch(err => { e.cleanup = [{code: err.code}]; });
          throw e;
        }
      }
      let published = false;
      try {
        await move(tmp, dest);
        published = true;
        await inspect(dest, hash, { portable, ready: false });
        await probe();
        await writeFile(path.join(dest, '.ready'), hash, { flag: 'wx', mode: 0o600 });
        await inspect(dest, hash, { portable });
      } catch (e) {
        try {
          if (published) await move(dest, tmp);
          if (previous) await move(previous, dest);
        } catch (restore) {
          throw fault('VERIFIER_RESTORE_FAILED', e.message + '. Restore failed: ' + restore.message,
            { path: previous || dest, cause: e });
        }
        if (previous) await rmdir(path.dirname(previous)).catch(err => { (e.cleanup ??= []).push({code: err.code}); });
        throw e;
      }
    }, () => rm(tmp, { recursive: true, force: true, maxRetries: 4 }), 'remove-verifier-staging');
    return dest;
  }
  await probe();
  return dest;

  async function probe() {
    await at('probe-verifier-' + (portable || 'libraries'), async () => {
      if (portable) {
        const exe = path.join(dest, 'node_modules', portable, 'bin', process.platform === 'win32' ? 'node.exe' : 'node');
        const version = JSON.parse(await small(path.join(dest, 'package.json'))).optionalDependencies[portable];
        check((await run(exe, ['-p', 'process.versions.node'], { cwd: dest, timeout: 30000 })).trim() === version,
          'Portable Node did not report its pinned version');
      } else {
        check(await run(node, ['-e', loadProbe], { cwd: dest, timeout: 30000 }) === 'ready', 'Verifier load probe failed');
      }
    });
  }
}
