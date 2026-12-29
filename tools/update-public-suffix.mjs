import { mkdir, open, lstat, unlink } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSuffixHeaders, sourceTime, createSuffixResolver, loadPublicSuffix, validatePublicSuffixSource, MAX_PSL_BYTES, PSL_GENERATION_NAME } from './public-suffix.mjs';
import { atomicReplace } from './atomic-replace.mjs';

export const PSL_URL = 'https://publicsuffix.org/list/public_suffix_list.dat';
export async function fetchSuffixGeneration(fetchImpl, clock, timeout = 30000) {
  const response = await fetchImpl(PSL_URL, { redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(timeout) });
  if (response.status !== 200 || response.redirected || response.headers.has('content-range')
      || (response.url && response.url !== PSL_URL)) {
    await response.body?.cancel().catch(()=>{});
    throw new Error(`PSL fetch failed: ${response.status}`);
  }
  const stated = Number(response.headers.get('content-length'));
  if (stated > MAX_PSL_BYTES) {
    await response.body?.cancel().catch(()=>{});
    throw new Error('Oversized PSL response');
  }
  if (!response.body) throw new Error('Missing PSL response body');
  const chunks = []; let total = 0;
  for await (const chunk of response.body) { total += chunk.length; if (total > MAX_PSL_BYTES) throw new Error('Oversized PSL response'); chunks.push(chunk); }
  if (response.headers.has('content-length') && !response.headers.get('content-encoding') && stated !== total)
    throw new Error('Incomplete PSL response');
  const bytes = Buffer.concat(chunks); const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (!text.includes('License, v. 2.0.') || !text.includes('https://mozilla.org/MPL/2.0/')) throw new Error('Missing PSL license header');
  const resolver = createSuffixResolver(text);
  if (resolver.ruleCount < 5000 || resolver.resolve('example.co.uk').registrableDomain !== 'example.co.uk' || !resolver.resolve('example.blogspot.com').private || resolver.resolve('www.ck').publicSuffix !== 'ck') throw new Error('PSL sanity validation failed');
  const source = validatePublicSuffixSource({ url: PSL_URL, downloadedAt: clock.toISOString(), sha256: createHash('sha256').update(bytes).digest('hex'), version: text.match(/^\/\/ VERSION: (.+)$/m)?.[1] ?? null, commit: text.match(/^\/\/ COMMIT: (.+)$/m)?.[1] ?? null, license: 'MPL-2.0', ruleCount: resolver.ruleCount });
  checkSuffixHeaders(text, source);
  return {source,bytes};
}

export async function updatePublicSuffix(root, { force = false, fetchImpl = globalThis.fetch, now = () => new Date() } = {}) {
  const assets = join(resolve(root), 'assets');
  const generation = join(assets, PSL_GENERATION_NAME);
  const clock = now();
  if (!(clock instanceof Date) || !Number.isFinite(clock.getTime())) throw new Error('Invalid clock');
  if (!force) {
    try {
      const previous = (await loadPublicSuffix(root)).source;
      const age = clock.getTime() - Date.parse(previous.downloadedAt);
      if (age >= 0 && age < 86400000) return { updated: false, source: previous };
    } catch { /* No valid cache; fetch deliberately. */ }
  }
  const {source, bytes} = await fetchSuffixGeneration(fetchImpl,clock);
  await mkdir(assets, { recursive: true });
  const lockPath = generation + '.lock';
  const tmp = generation + '.tmp-' + randomUUID();
  let lock;
  try { lock = await open(lockPath, 'wx', 0o600); }
  catch (error) {
    if (error.code === 'EEXIST') throw Object.assign(Error('PSL update is locked; reconcile the owner before retrying'),{code:'PSL_UPDATE_BUSY'});
    throw error;
  }
  let ownedLock, tempOwned = false;
  try {
    ownedLock = await lock.stat();
    await lock.writeFile(JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()}));
    const previous = await loadPublicSuffix(root).catch(() => null);
    if (previous) {
      const current = previous.source;
      if (Date.parse(current.downloadedAt) > clock.getTime() || sourceTime(current.version) > sourceTime(source.version)) {
        return {updated:false,source:current,reason:'newer-generation-installed'};
      }
      if (current.version === source.version && source.sha256 !== current.sha256) throw Error('Conflicting PSL data for the same version');
    }
    const file = await open(tmp, 'wx', 0o600);
    tempOwned = true;
    try {
      await file.writeFile(JSON.stringify({schema:1,source,dataBase64:bytes.toString('base64')}));
      await file.sync();
    } finally {
      await file.close();
    }
    await atomicReplace(tmp, generation);
    tempOwned = false;
  } finally {
    if (tempOwned) await unlink(tmp).catch(() => {});
    await lock.close();
    const current = await lstat(lockPath).catch(() => null);
    if (ownedLock && current?.dev === ownedLock.dev && current.ino === ownedLock.ino) await unlink(lockPath);
  }
  return { updated: true, source };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--force')) { console.error('Usage: node tools/update-public-suffix.mjs [--force]'); process.exitCode = 2; }
  else updatePublicSuffix(resolve(fileURLToPath(new URL('..', import.meta.url))), { force: args.includes('--force') }).then(result => console.log(JSON.stringify(result, null, 2))).catch(error => { console.error(error.message); process.exitCode = 1; });
}

