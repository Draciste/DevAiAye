import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import inventory from '../docs/guide-index.json' with { type: 'json' };
import release from '../RELEASE.json' with { type: 'json' };
import { openLocalRegularFile, sameLocalFileVersion } from './read061-diagnostic.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const requireRuntime = createRequire(new URL('../runtime/package.json', import.meta.url));
const maxGuideBytes = 1024 * 1024;
const maxArchiveBytes = 32 * 1024 * 1024;
const packHeader = Buffer.from('DevAiAye guide pack 1\n');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const indexBytes = Buffer.from(JSON.stringify(inventory, null, 2) + '\n');
const paths = new Map(), aliases = new Map();
const fail = (code, message) => Object.assign(new Error(message), { code, effectUnknown: false });

function alias(key, ref) {
  if (!aliases.has(key)) aliases.set(key, ref);
  else if (aliases.get(key) !== ref) aliases.set(key, null);
}
for (const [guide, file] of Object.entries(inventory.files)) {
  const ref = { guide, file };
  paths.set(guide, ref);
  const base = path.posix.basename(guide, '.md');
  alias(base, ref);
  alias(base + '.md', ref);
  for (const section of file.sections ?? []) {
    const ref = { guide, file, section };
    paths.set(guide + '#' + section.anchor, ref);
    const historic = section.id.startsWith('RELEASE_');
    for (const key of [section.id, section.id + '.md',
      (historic ? 'docs/releases/' : 'docs/') + section.id + '.md']) alias(key, ref);
    if (historic) {
      const version = section.id.slice('RELEASE_'.length);
      alias(version, ref);
      alias('v' + version, ref);
    }
  }
}

function lookup(key) {
  return paths.get(key) ?? aliases.get(key);
}

export function guideFields(reference) {
  const ref = lookup(reference);
  if (ref?.section) return { guide: ref.guide, guideAnchor: ref.section.anchor, guideId: ref.section.id };
  return { guide: reference };
}

function verify(bytes, record) {
  if (bytes.length !== record.bytes || digest(bytes) !== record.sha256)
    throw fail('GUIDE_INTEGRITY', 'Guide content differs from its index. Check the installed version or regenerate the index after editing the source.');
  return bytes;
}

async function range(handle, position, size) {
  const data = Buffer.alloc(size);
  let used = 0;
  while (used < size) {
    const { bytesRead } = await handle.read(data, used, size - used, position + used);
    if (!bytesRead) throw fail('GUIDE_INTEGRITY', 'Guide source ended before the indexed range.');
    used += bytesRead;
  }
  return data;
}

async function localBody(ref, section) {
  const { handle, stat } = await openLocalRegularFile(path.join(root, ref.guide), maxGuideBytes * 2);
  try {
    let bytes;
    if (stat.size === ref.file.bytes) {
      bytes = await range(handle, section?.start ?? 0, (section ?? ref.file).bytes);
    } else {
      // Older Windows checkouts can still have physical CRLF despite eol=lf.
      const raw = await range(handle, 0, stat.size);
      const canonical = Buffer.from(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw).replaceAll('\r\n', '\n'));
      verify(canonical, ref.file);
      bytes = section ? canonical.subarray(section.start, section.start + section.bytes) : canonical;
    }
    if (!sameLocalFileVersion(stat, await handle.stat()))
      throw fail('GUIDE_CHANGED', 'Guide changed while reading. Retry against a stable installation.');
    return verify(bytes, section ?? ref.file);
  } finally { await handle.close(); }
}

// Cache bounded directory reads of the last archive. Each call owns and closes
// its own descriptor. A replaced file cannot reuse the previous directory.
let directoryCache;
async function archiveBody(archive, ref, section) {
  if (!path.isAbsolute(archive)) throw fail('GUIDE_ARCHIVE_PATH', 'Choose an absolute local path to a guide pack or release ZIP.');
  const { Reader, ZipReader } = requireRuntime('@zip.js/zip.js');
  const { handle, stat } = await openLocalRegularFile(archive, maxArchiveBytes);
  let reader;
  try {
    if (directoryCache?.path !== archive || !sameLocalFileVersion(directoryCache.stat, stat))
      directoryCache = { path: archive, stat, blocks: new Map(), bytes: 0 };
    const cache = directoryCache;
    let readingDirectory = true;
    class ArchiveRanges extends Reader {
      constructor() { super(handle); this.size = stat.size; }
      async readUint8Array(offset, length) {
        if (!Number.isSafeInteger(offset) || offset < 0 || offset > stat.size ||
            !Number.isSafeInteger(length) || length < 0 || length > maxArchiveBytes)
          throw fail('GUIDE_ARCHIVE_INVALID', 'Invalid byte range in guide archive.');
        const key = offset + '/' + length;
        if (readingDirectory && cache.blocks.has(key)) return Buffer.from(cache.blocks.get(key));
        const bytes = await range(handle, offset, Math.min(length, stat.size - offset));
        if (readingDirectory && !cache.blocks.has(key) && cache.bytes + bytes.length <= 512 * 1024) {
          cache.blocks.set(key, Buffer.from(bytes));
          cache.bytes += bytes.length;
        }
        return bytes;
      }
    }
    reader = new ZipReader(new ArchiveRanges(), { strictness: 'strict', checkOverlappingEntry: true, useWebWorkers: false });
    const entries = new Map();
    for await (const entry of reader.getEntriesGenerator()) {
      if (entries.has(entry.filename) || entries.size >= 4096)
        throw fail('GUIDE_ARCHIVE_INVALID', 'Duplicate archive entry or too many entries.');
      entries.set(entry.filename, entry);
    }
    readingDirectory = false;
    async function entryBytes(name, expected) {
      const entry = entries.get(name);
      if (entry && entry.uncompressedSize !== expected)
        throw fail('GUIDE_ARCHIVE_INVALID', 'Incorrect guide size for ' + name + '. Expected ' + expected +
          ' bytes, received ' + entry.uncompressedSize + '. Check the release and any line-ending conversion.');
      if (!entry || entry.directory || entry.encrypted || expected > maxGuideBytes)
        throw fail('GUIDE_ARCHIVE_INVALID', 'Missing, encrypted or incorrectly sized guide archive entry: ' + name);
      const output = Buffer.alloc(expected);
      let offset = 0;
      await entry.getData(new WritableStream({ write(chunk) {
        if (chunk.length > expected - offset) throw fail('GUIDE_ARCHIVE_INVALID', 'Expanded guide exceeds declared size.');
        output.set(chunk, offset);
        offset += chunk.length;
      } }), { checkSignature: true });
      if (offset !== expected) throw fail('GUIDE_ARCHIVE_INVALID', 'Incomplete guide archive entry.');
      return output;
    }
    if (!cache.indexVerified) {
      const index = entries.get('docs/guide-index.json');
      if (index?.uncompressedSize !== indexBytes.length || !(await entryBytes('docs/guide-index.json', indexBytes.length)).equals(indexBytes))
        throw fail('GUIDE_VERSION_MISMATCH', 'The archive and running installation have different guide indexes. Select the matching archive or use installed guides.');
      cache.indexVerified = true;
    }
    const compact = entries.has('GUIDE-PACK');
    if (compact && !(await entryBytes('GUIDE-PACK', packHeader.length)).equals(packHeader))
      throw fail('GUIDE_ARCHIVE_INVALID', 'Unrecognized guide pack format.');
    let bytes;
    if (compact && ref.file.sections) {
      const prefix = 'parts/' + ref.guide + '/';
      if (section) bytes = await entryBytes(prefix + section.anchor, section.bytes);
      else {
        const marker = s => Buffer.from('<a name="' + s.anchor + '"></a>\n<!-- guide: ' + s.id + ' -->\n\n');
        const first = ref.file.sections[0];
        const chunks = [await entryBytes(prefix + '_head', first.start - marker(first).length)];
        for (const item of ref.file.sections)
          chunks.push(marker(item), verify(await entryBytes(prefix + item.anchor, item.bytes), item));
        bytes = Buffer.concat(chunks);
      }
    } else {
      const whole = verify(await entryBytes(ref.guide, ref.file.bytes), ref.file);
      bytes = section ? whole.subarray(section.start, section.start + section.bytes) : whole;
    }
    if (!sameLocalFileVersion(stat, await handle.stat())) throw fail('GUIDE_CHANGED', 'Guide archive changed during the read.');
    return { bytes: verify(bytes, section ?? ref.file), source: compact ? 'guide-pack' : 'source-zip' };
  } catch (error) {
    if (error.code?.startsWith('GUIDE_')) throw error;
    throw fail('GUIDE_ARCHIVE_INVALID', 'Unable to read the selected ZIP as a guide source. Check archive integrity and version.');
  } finally {
    try { await reader?.close(); } finally { await handle.close(); }
  }
}

export const readGuideSchema = {
  type: 'object', additionalProperties: false, required: ['id'],
  properties: {
    id: { type: 'string', minLength: 1, maxLength: 256, description: 'Guide ID, known package-relative guide path, indexed section anchor, release version, or exact qualified catalogue method.' },
    full: { type: 'boolean', description: 'Read the entire containing document, including the other sections.' },
    archive: { type: 'string', minLength: 1, maxLength: 4096, description: 'Optional absolute path to a matching local release ZIP or compact guide pack.' }
  }
};

export async function readGuide(options = {}) {
  if (!options || typeof options !== 'object' || Array.isArray(options) ||
      Object.keys(options).some(k => !Object.hasOwn(readGuideSchema.properties, k)) ||
      typeof options.id !== 'string' || !options.id.trim() || options.id.length > 256 ||
      options.full !== undefined && typeof options.full !== 'boolean' ||
      options.archive !== undefined && (typeof options.archive !== 'string' || !options.archive || options.archive.length > 4096))
    throw fail('GUIDE_INPUT', 'Choose one guide ID, optional full boolean and optional local archive.');
  if (inventory.format !== 1 || inventory.version !== release.version)
    throw fail('GUIDE_VERSION_MISMATCH', 'Installed guide index and release version differ.');
  const { id, full, archive } = options;
  let ref = lookup(id);
  if (!ref && /^(?:browser|local|cli|mcp)\./.test(id)) {
    const { describeCatalogue } = await import('./function-catalogue.mjs');
    try {
      const { item } = describeCatalogue({ id, minimal: true });
      if (item.id === id) ref = lookup(item.guideAnchor ? item.guide + '#' + item.guideAnchor : item.guide);
    } catch (error) {
      if (error.message !== 'Unknown catalogue ID') throw error;
    }
  }
  if (!ref) throw fail('GUIDE_UNKNOWN', 'Unknown or ambiguous guide. Use a package-relative Markdown path, a published guide ID, or an exact catalogue method.');
  const section = full ? undefined : ref.section;
  const result = archive ? await archiveBody(archive, ref, section) : { bytes: await localBody(ref, section), source: 'package' };
  const record = section ?? ref.file;
  return { kind: 'guide-content', requestedId: id, version: release.version, source: result.source,
    guide: ref.guide, ...(ref.section ? { guideId: ref.section.id, guideAnchor: ref.section.anchor } : {}),
    scope: section ? 'section' : 'document', bytes: record.bytes, sha256: record.sha256,
    text: result.bytes.toString('utf8') };
}
