import {inspectData066,stringifyData066} from './data-boundary066.mjs';
import { createHash } from 'node:crypto';
import {withArtifact, writeAll} from './browser-exports.mjs';

// Stable JSON representation for ordinary JSON values; unsupported values are rejected.
export function stableStringify(value) {
  inspectData066(value, { phase: 'output' });
  const visit = (v) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (Array.isArray(v)) { for(let i=0;i<v.length;i++) if(!Object.hasOwn(v,i)) throw new TypeError('Snapshot values must be JSON values'); return v.map(visit); }
    if (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype)
      return Object.fromEntries(Object.keys(v).sort().map(k => [k, visit(v[k])]));
    throw new TypeError('Snapshot values must be JSON values');
  };
  return JSON.stringify(visit(value));
}
export function stableHash(value) {
  return createHash('sha256').update(stableStringify(value)).digest('hex');
}

// documentKey must identify a specific document lifetime, not merely a URL or tab.
// sourceComplete is the collector's assertion; this module cannot establish it.
export function createSnapshot({ documentKey, items, selector = null, source, sourceComplete = false,
  mode = 'compact', previous = null, maxItems } = {}) {
  if (typeof documentKey !== 'string' || !documentKey || typeof source !== 'string' || !source || !Array.isArray(items))
    throw new TypeError('documentKey, source and items are required');
  if (selector !== null && typeof selector !== 'string') throw new TypeError('selector must be a string or null');
  if (!['compact', 'full', 'diff'].includes(mode)) throw new TypeError('Invalid mode');
  const limit = maxItems ?? (mode === 'compact' ? 100 : items.length);
  if (!Number.isSafeInteger(limit) || limit < 0) throw new RangeError('maxItems must be a non-negative safe integer');
  // Copy through the canonical representation to avoid mutable references and reject non-JSON data.
  const all = JSON.parse(stableStringify(items));
  const shown = all.slice(0, limit);
  const truncated = shown.length < all.length;
  const coverage = { selector, source, sourceComplete: sourceComplete === true, truncated,
    returned: shown.length, available: all.length,
    complete: sourceComplete === true && selector === null && !truncated && mode !== 'diff' };
  const base = { version: 1, mode, documentKey, documentHash: stableHash(documentKey),
    contentHash: stableHash(all), coverage };
  if (mode !== 'diff') return { ...base, items: shown };
  if (!previous || previous.documentKey !== documentKey) throw new Error('Cannot compare different or missing document');
  if (!Array.isArray(previous.items) || previous.coverage?.truncated || truncated ||
      previous.coverage?.source !== source || previous.coverage?.selector !== selector ||
      previous.coverage?.sourceComplete !== true || sourceComplete !== true)
    throw new Error('Diff requires matching, untruncated and source-complete snapshots');
  const serializedPrevious = stableStringify(previous.items);
  const previousHash = createHash('sha256').update(serializedPrevious).digest('hex');
  if (previous.contentHash !== previousHash) throw new Error('Previous snapshot content hash mismatch');
  const priorItems = JSON.parse(serializedPrevious);
  const changes = [];
  for (let i = 0; i < Math.max(priorItems.length, all.length); i++) {
    if (i >= priorItems.length) changes.push({ index: i, kind: 'added', value: all[i] });
    else if (i >= all.length) changes.push({ index: i, kind: 'removed', previous: priorItems[i] });
    else if (stableStringify(priorItems[i]) !== stableStringify(all[i]))
      changes.push({ index: i, kind: 'changed', previous: priorItems[i], value: all[i] });
  }
  return { ...base, previousContentHash: previousHash, changes };
}
export function renderSnapshot(snapshot) { return stringifyData066(snapshot,{phase:'output'}); }
// Explicit caller-selected path; wx prevents overwriting an existing file or symlink.
export async function writeSnapshotArtifact(snapshot, path) {
  const data = Buffer.from(renderSnapshot(snapshot) + '\n', 'utf8');
  const {output, ...receipt} = await withArtifact(path, async file => {
    await writeAll(file, data);
    return { bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
  });
  return { path: output, ...receipt };
}

