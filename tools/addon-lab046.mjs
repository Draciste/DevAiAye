import path from 'node:path';
import { open } from 'node:fs/promises';
import { jsonSnapshot086 } from './json-equality086.mjs';
import { chromium } from '../runtime/node_modules/playwright/index.mjs';

const validId = id => typeof id === 'string' && /^[a-p]{32}$/.test(id);
const keysOK = keys => Array.isArray(keys) && keys.length > 0 && keys.length <= 64 && keys.every(k => typeof k === 'string' && k.length > 0 && Buffer.byteLength(k, 'utf8') <= 256) && new Set(keys).size === keys.length;
const maxStorageBytes = 65536;
const areas = new Set(['local', 'session', 'sync', 'managed']);

// Internal seam also permits deterministic protocol tests; never attach it to a user's browser.
export function createLabProtocolForTests(session, closeBrowser, storageSend = (method, params) => session.send(method, params), onInstall = () => {}, onUninstall = () => {}) {
  const owned = new Set();
  const ownedPaths = new Map();
  let closed = false;
  let closing;
  let installing = false;
  const check = id => { if (closed || closing) throw new Error('lab is closed'); if (!validId(id) || !owned.has(id)) throw new Error('extension is not owned by this lab'); };
  const storage = (id, storageArea, keys, write = false) => {
    check(id);
    if (!areas.has(storageArea) || (write && storageArea === 'managed')) throw new TypeError('invalid or read-only storage area');
    if (!keysOK(keys)) throw new TypeError('explicit, nonempty, unique keys required');
  };
  return Object.freeze({
    async install(extensionPath) {
      if (closed || closing) throw new Error('lab is closed');
      if (typeof extensionPath !== 'string' || !path.isAbsolute(extensionPath)) throw new TypeError('absolute extension path required');
      const resolved = path.resolve(extensionPath);
      if (installing) throw new Error('another installation is in progress');
      const pathKey = p => process.platform === 'win32' ? p.toLowerCase() : p;
      if ([...ownedPaths.values()].some(p => pathKey(p) === pathKey(resolved))) throw new Error('extension path already installed in this lab');
      installing = true;
      try {
        const before = await session.send('Extensions.getExtensions');
        if (closed || closing || before.extensions.some(ext => !owned.has(ext.id))) throw new Error('foreign unpacked extension present; installation refused before dispatch');
        const { id } = await session.send('Extensions.loadUnpacked', { path: resolved });
        if (!validId(id) || before.extensions.some(ext => ext.id === id)) throw new Error(`installation effect uncertain; ownership collision or invalid id: ${validId(id) ? id : '[invalid]'}`);
        owned.add(id);
        ownedPaths.set(id, resolved);
        onInstall(id, resolved);
        return { id };
      } finally { installing = false; }
    },
    async list() {
      if (closed) throw new Error('lab is closed');
      const { extensions } = await session.send('Extensions.getExtensions');
      return extensions.filter(ext => owned.has(ext.id));
    },
    async uninstall(id) { check(id); await session.send('Extensions.uninstall', { id }); owned.delete(id); ownedPaths.delete(id); onUninstall(id); },
    async getStorage(id, storageArea, keys, { includeValues = false } = {}) {
      storage(id, storageArea, keys);
      if (typeof includeValues !== 'boolean') throw new TypeError('includeValues must be boolean');
      const { data } = await storageSend('Extensions.getStorageItems', { id, storageArea, keys });
      const selected = Object.fromEntries(keys.filter(k => Object.hasOwn(data, k)).map(k => [k, data[k]]));
      if (includeValues && Buffer.byteLength(JSON.stringify(selected), 'utf8') > maxStorageBytes) throw new Error('selected storage result exceeds 65536 bytes');
      return includeValues ? { data: selected } : { presentKeys: Object.keys(selected) };
    },
    async setStorage(id, storageArea, values) {
      if (!values || typeof values !== 'object' || Array.isArray(values)) throw new TypeError('values object required');
      let snapshot;
      try { snapshot=jsonSnapshot086(values,{maxBytes:maxStorageBytes,maxDepth:24,maxNodes:4096}); }
      catch (cause) { throw Object.assign(new TypeError('values must be bounded JSON serializable data',{cause}),{code:cause.code}); }
      const keys = Object.keys(snapshot); storage(id, storageArea, keys, true);
      await storageSend('Extensions.setStorageItems', { id, storageArea, values: snapshot });
      return { status: 'command-accepted', keys };
    },
    async removeStorage(id, storageArea, keys) { storage(id, storageArea, keys, true); await storageSend('Extensions.removeStorageItems', { id, storageArea, keys }); return { status: 'command-accepted', keys }; },
    async close() {
      if (closed) return;
      if (!closing) closing = (async () => {
        try { await closeBrowser(); closed = true; owned.clear(); ownedPaths.clear(); }
        catch (error) { error.effectUnknown = true; throw error; }
        finally { closing = undefined; }
      })();
      return closing;
    }
  });
}

export async function createAddonLab({ executablePath, disposable, acknowledgeUnsafeExtensionDebugging, headless = false } = {}) {
  if (disposable !== true || acknowledgeUnsafeExtensionDebugging !== true) throw new Error('explicit disposable and acknowledgeUnsafeExtensionDebugging flags required');
  if (typeof executablePath !== 'string' || !path.isAbsolute(executablePath)) throw new TypeError('absolute Chrome executablePath required');
  if (typeof headless !== 'boolean') throw new TypeError('headless must be boolean');
  let context;
  try {
    // Empty userDataDir makes Playwright create and clean up a fresh temporary profile.
    context = await chromium.launchPersistentContext('', { executablePath, headless, ignoreDefaultArgs: ['--disable-extensions'], args: ['--enable-unsafe-extension-debugging'] });
    const session = await context.browser().newBrowserCDPSession();
    const paths = new Map();
    const storageSend = async (method, params) => {
      const file = await open(path.join(paths.get(params.id), 'manifest.json'), 'r');
      let bytes;
      try { const buffer = Buffer.alloc(1048577); let count = 0; while (count < buffer.length) { const result = await file.read(buffer, count, buffer.length - count, count); if (!result.bytesRead) break; count += result.bytesRead; } if (count > 1048576) throw new Error('manifest exceeds 1 MiB'); bytes = buffer.subarray(0, count); } finally { await file.close(); }
      const manifest = JSON.parse(bytes.toString('utf8'));
      const optionsPath = manifest.options_ui?.page ?? manifest.options_page;
      if (typeof optionsPath !== 'string' || !optionsPath || optionsPath.startsWith('/') || optionsPath.includes('\\') || optionsPath.includes('?') || optionsPath.includes('#')) throw new Error('storage requires an extension-owned options page declared in the manifest');
      const url = new URL(optionsPath, `chrome-extension://${params.id}/`);
      if (url.protocol !== 'chrome-extension:' || url.hostname !== params.id) throw new Error('invalid extension options page');
      const page = await context.newPage();
      try {
        await page.goto(url.href);
        if (page.url() !== url.href) throw new Error('extension options page redirected');
        const target = await context.newCDPSession(page);
        try { return await target.send(method, params); }
        finally { await target.detach(); }
      } finally { await page.close(); }
    };
    return createLabProtocolForTests(session, () => context.close(), storageSend, (id, p) => paths.set(id, p), id => paths.delete(id));
  } catch (error) { if (context) await context.close(); throw error; }
}
