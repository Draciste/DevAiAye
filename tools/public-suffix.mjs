import { domainToASCII } from 'node:url';
import { isIP } from 'node:net';
import { open, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve as resolvePath } from 'node:path';

export const MAX_PSL_BYTES = 2 * 1024 * 1024;
export const PSL_GENERATION_NAME = 'public-suffix-generation.json';
export const MAX_PSL_RULES = 30000;
const cache = new Map();

function hostnameOf(value) {
  if (typeof value !== 'string' || !value || value !== value.trim() || /[\s/@?#\\%]/u.test(value)) throw new TypeError('Expected a hostname, not a URL');
  let host = value.toLowerCase();
  if (host.startsWith('[') && host.endsWith(']')) { host = host.slice(1, -1); if (isIP(host) !== 6) throw new TypeError('Invalid bracketed IP'); }
  if (isIP(host)) return host;
  if (host.includes(':') || host.includes('[') || host.includes(']')) throw new TypeError('Invalid hostname');
  if (host.endsWith('.')) host = host.slice(0, -1);
  const ascii = domainToASCII(host);
  if (isIP(ascii)) throw new TypeError('Non-canonical IP address');
  if (!ascii || ascii.length > 253 || !ascii.split('.').every(x => x.length > 0 && x.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(x))) throw new TypeError('Invalid hostname');
  return ascii.toLowerCase();
}

export function createSuffixResolver(text) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > MAX_PSL_BYTES) throw new TypeError('Invalid or oversized PSL');
  const rules = new Map(); let section = null; let count = 0;
  const seen = new Set();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^\/\/ ===BEGIN (ICANN|PRIVATE) DOMAINS===$/.test(line)) {
      const name = line.includes('ICANN') ? 'ICANN' : 'PRIVATE';
      if (section || seen.has(name)) throw new Error('Invalid PSL section');
      section = name; seen.add(name); continue;
    }
    if (/^\/\/ ===END (ICANN|PRIVATE) DOMAINS===$/.test(line)) {
      const name = line.includes('ICANN') ? 'ICANN' : 'PRIVATE';
      if (section !== name) throw new Error('Invalid PSL section end');
      section = null; continue;
    }
    if (!line || line.startsWith('//')) continue;
    if (!section || /\s/.test(line)) throw new Error('Invalid PSL rule');
    let kind = 'exact', body = line;
    if (line.startsWith('!')) { kind = 'exception'; body = line.slice(1); }
    else if (line.startsWith('*.')) { kind = 'wildcard'; body = line.slice(2); }
    if (!body || body.endsWith('.') || /[!*]/.test(body)) throw new Error('Invalid PSL rule');
    const normalized = hostnameOf(body);
    if (isIP(normalized) || normalized !== normalized.replace(/\.$/, '')) throw new Error('Invalid PSL rule');
    const key = `${kind}:${normalized}`;
    if (rules.has(key)) throw new Error('Duplicate PSL rule');
    rules.set(key, { kind, body: normalized, private: section === 'PRIVATE' });
    if (++count > MAX_PSL_RULES) throw new Error('Too many PSL rules');
  }
  if (section || !seen.has('ICANN') || !seen.has('PRIVATE') || !count) throw new Error('Incomplete PSL sections');
  function resolve(input) {
    const hostname = hostnameOf(input);
    if (isIP(hostname)) return { hostname, registrableDomain: null, publicSuffix: null, rule: null, known: false, private: false, type: 'ip', confidence: 'not-applicable' };
    const labels = hostname.split('.');
    let match = null, matchLength = 0;
    for (let i = 0; i < labels.length; i++) {
      const suffix = labels.slice(i).join('.');
      for (const kind of ['exception', 'exact', 'wildcard']) {
        const candidate = rules.get(`${kind}:${suffix}`);
        const length = labels.length - i + (kind === 'wildcard' ? 1 : 0);
        if (!candidate || (kind === 'wildcard' && i === 0)) continue;
        if (kind === 'exception' || length > matchLength) { match = candidate; matchLength = length; }
        if (kind === 'exception') break;
      }
      if (match?.kind === 'exception') break;
    }
    const suffixLength = match ? matchLength - (match.kind === 'exception' ? 1 : 0) : 1;
    const publicSuffix = labels.slice(-suffixLength).join('.');
    return { hostname, registrableDomain: labels.length > suffixLength ? labels.slice(-(suffixLength + 1)).join('.') : null,
      publicSuffix, rule: match ? `${match.kind === 'exception' ? '!' : match.kind === 'wildcard' ? '*.' : ''}${match.body}` : '*',
      known: Boolean(match), private: match?.private ?? false, type: labels.length === 1 ? 'single-label' : 'domain', confidence: match ? 'known' : 'limited' };
  }
  return { resolve, ruleCount: count };
}

const MAX_METADATA_BYTES = 16 * 1024;
const SOURCE_URL = 'https://publicsuffix.org/list/public_suffix_list.dat';
export function sourceTime(version) {
  const match = /^(\d{4}-\d\d-\d\d)_(\d\d)-(\d\d)-(\d\d)_UTC$/.exec(version);
  if (!match) return null;
  const iso = `${match[1]}T${match[2]}:${match[3]}:${match[4]}.000Z`;
  const time = Date.parse(iso);
  return Number.isFinite(time) && new Date(time).toISOString() === iso ? time : null;
}

export function inspectSuffixAge(source, maximumAgeDays = 7, now = Date.now()) {
  const published = sourceTime(source.version);
  const downloaded = Date.parse(source.downloadedAt);
  const day = 86400000;
  const classify = when => when === null || !Number.isFinite(when) ? 'unknown'
    : now < when ? 'future' : now - when > maximumAgeDays * day ? 'stale' : 'within-advisory-age';
  const days = when => when === null || !Number.isFinite(when) || now < when ? null : Math.round((now - when) / day * 100) / 100;
  const freshness = classify(downloaded);
  const sourceFreshness = classify(published);
  return {freshness, ageDays: days(downloaded), maximumAgeDays, sourceFreshness,
    sourceAgeDays: days(published), reviewRecommended: [freshness, sourceFreshness].some(v => v !== 'within-advisory-age')};
}

export function checkSuffixHeaders(text, source) {
  const one = (name, value) => {
    const found = text.split(/\r?\n/).filter(s => s.startsWith('// ' + name + ':'));
    if (found.length !== 1 || found[0] !== '// ' + name + ': ' + value) throw Error('PSL ' + name + ' mismatch');
  };
  one('VERSION', source.version);
  one('COMMIT', source.commit);
  if (!source.commit || sourceTime(source.version) === null ||
      sourceTime(source.version) > Date.parse(source.downloadedAt) + 300000 ||
      !text.includes('License, v. 2.0.') || !text.includes('https://mozilla.org/MPL/2.0/')) {
    throw Error('Invalid PSL provenance or clock');
  }
}

function signature(s) { return `${s.dev}:${s.ino}:${s.size}:${s.mtimeMs}:${s.ctimeMs}`; }

// Limit allocations and reads even when a file grows after the initial stat.
export async function readBounded(path, limit) {
  const handle = await open(path, 'r');
  try {
    const before = await handle.stat();
    if (!before.isFile() || before.size > limit) throw new Error('Invalid or oversized file');
    const buffer = Buffer.alloc(limit + 1); let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset > limit) throw new Error('Invalid or oversized file');
    const after = await handle.stat();
    if (signature(before) !== signature(after) || offset !== after.size) throw new Error('File changed while reading');
    return { bytes: buffer.subarray(0, offset), signature: signature(after) };
  } finally { await handle.close(); }
}

export function validatePublicSuffixSource(source) {
  const optionalString = value => value === null || (typeof value === 'string' && value.length > 0 && value.length <= 128 && /^[a-zA-Z0-9_.:-]+$/.test(value));
  if (!source || typeof source !== 'object' || Array.isArray(source) || source.url !== SOURCE_URL ||
      typeof source.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(source.sha256) ||
      typeof source.downloadedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(source.downloadedAt) ||
      !Number.isFinite(Date.parse(source.downloadedAt)) || new Date(source.downloadedAt).toISOString() !== source.downloadedAt || !optionalString(source.version) ||
      !(source.commit === null || (typeof source.commit === 'string' && /^[a-f0-9]{40}$/.test(source.commit))) ||
      source.license !== 'MPL-2.0' || !Number.isSafeInteger(source.ruleCount) || source.ruleCount < 1 || source.ruleCount > MAX_PSL_RULES) throw new Error('Invalid PSL source metadata');
  const { url, downloadedAt, sha256, version, commit, license, ruleCount } = source;
  return Object.freeze({ url, downloadedAt, sha256, version, commit, license, ruleCount });
}

export async function loadPublicSuffix(root) {
  const base = resolvePath(root), assets = join(base,'assets');
  const generation = join(assets, PSL_GENERATION_NAME);
  let installed;
  try { installed = await stat(generation); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  let bytes, source, signatures;
  if (installed) {
    signatures = 'generation:' + signature(installed);
    const cached = cache.get(base);
    if (cached?.signatures === signatures) return cached.result;
    const record = await readBounded(generation, Math.ceil(MAX_PSL_BYTES / 3) * 4 + MAX_METADATA_BYTES);
    const decoded = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(record.bytes));
    if (decoded?.schema !== 1 || typeof decoded.dataBase64 !== 'string' ||
        decoded.dataBase64.length > Math.ceil(MAX_PSL_BYTES / 3) * 4) throw new Error('Invalid PSL generation');
    bytes = Buffer.from(decoded.dataBase64, 'base64');
    if (bytes.length > MAX_PSL_BYTES || bytes.toString('base64') !== decoded.dataBase64) throw new Error('Invalid or oversized PSL generation data');
    source = validatePublicSuffixSource(decoded.source);
    signatures = 'generation:' + record.signature;
  } else {
    const dat = join(assets,'public-suffix-list.dat'), meta = join(assets,'public-suffix-source.json');
    const [datStat, metaStat] = await Promise.all([stat(dat), stat(meta)]);
    signatures = `legacy:${signature(datStat)}|${signature(metaStat)}`;
    const cached = cache.get(base);
    if (cached?.signatures === signatures) return cached.result;
    const [data, metadata] = await Promise.all([readBounded(dat, MAX_PSL_BYTES), readBounded(meta, MAX_METADATA_BYTES)]);
    const [datAfter, metaAfter] = await Promise.all([stat(dat), stat(meta)]);
    if (data.signature !== signature(datAfter) || metadata.signature !== signature(metaAfter)) throw new Error('PSL files changed while reading');
    source = validatePublicSuffixSource(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(metadata.bytes)));
    bytes = data.bytes;
    signatures = `legacy:${data.signature}|${metadata.signature}`;
  }
  if (source.sha256 !== createHash('sha256').update(bytes).digest('hex')) throw new Error('PSL source hash mismatch');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (installed || source.commit || source.version) checkSuffixHeaders(text, source);
  const resolver = createSuffixResolver(text);
  if (resolver.ruleCount !== source.ruleCount) throw new Error('PSL source rule count mismatch');
  const result = Object.freeze({ ...resolver, source, storage: installed ? 'generation' : 'legacy' });
  cache.delete(base);
  cache.set(base, { signatures, result });
  if (cache.size > 4) cache.delete(cache.keys().next().value);
  return result;
}
