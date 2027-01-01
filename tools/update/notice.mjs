import { mediaEnvironment } from './media-paths.mjs';
import path from 'node:path';
import { claim, confirm, release, notificationStatus } from './decisions.mjs';
import { watchFile, unwatchFile } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { context, digest } from './core.mjs';
import { product } from './product.mjs';
import { announcement, cacheOf, passiveDisabled, status } from './cli.mjs';

export async function cachedStatus(root, managed, loadedVersion) {
  return status(await context(root, managed, { allowUnselected: true }), undefined, loadedVersion);
}
// Receipts describe transport handoff, never user consent. Do not mark a suppressed
// log, failed write or uninitialized MCP connection as a delivered update.
// A reservation protects transport, not an earlier eligibility decision.
// Revalidate the exact offer and its decision token at the last handoff.
async function currentRows(ctx, rows, now) {
  const offered = rows.filter(r => r.kind !== 'diagnostic');
  if (!offered.length) return rows;
  const fresh = await notificationStatus(ctx, offered, null, now);
  const keys = new Set(fresh.notificationDiagnostic ? [] :
    fresh.notifications.filter(r => r.state === 'ready').map(r => r.key));
  return rows.filter(r => r.kind === 'diagnostic' || keys.has(r.key));
}
export async function publish(ctx, state, deliver, previousDiagnostic = null, clock = Date.now) {
  const diagnostic = announcement(state, []);
  const rows = state.notifications.filter(row => row.state === 'ready');
  if (diagnostic && diagnostic !== previousDiagnostic)
    rows.push({kind:'diagnostic', key:digest('diagnostic:' + diagnostic)});
  const owned = await claim(ctx, rows);
  if (!owned.length) return diagnostic;
  try {
    const current = await currentRows(ctx, owned, clock());
    if (!current.length) return previousDiagnostic;
    const note = announcement(state, current, current.some(row => row.kind === 'diagnostic'));
    const sent = (await deliver(note)) !== false;
    if (sent) await confirm(ctx, current);
    return sent ? diagnostic : previousDiagnostic;
  } finally {
    await release(owned);
  }
}

// Re-read decisions on changes and at expiry even if upstream metadata is still fresh.
export async function monitor(deliver, initial = null) {
  if (passiveDisabled()) return () => {};
  const ctx = await context();
  let stopped = false, timer, last = initial?.diagnostic ?? null;
  if (initial?.rows?.length) await confirm(ctx, initial.rows).catch(() => {});
  let observing = false, again = false;
  const observe = async () => {
    if (observing) { again = true; return; }
    observing = true;
    try {
      do {
        again = false;
        clearTimeout(timer);
        const state = await status(ctx);
        if (stopped || !state.passiveChecksEnabled) continue;
        const until = Math.min(...state.notifications.filter(row => row.state === 'snoozed').map(row => row.until));
        if (Number.isFinite(until)) {
          timer = setTimeout(observe, Math.max(1, Math.min(2147483647, until - Date.now())));
          timer.unref();
        }
        last = await publish(ctx, state, deliver, last);
      } while (again && !stopped);
    } catch {
      // Maintenance cannot block the host. Explicit status retains diagnostics.
    } finally { observing = false; }
  };
  const files = ['cache.json','settings.json','notifications.json'].map(name => path.join(ctx.stateDir, name));
  for (const file of files) watchFile(file, { persistent: false, interval: 2500 }, observe);
  await observe();
  const hourly = setInterval(async () => {
    await startup({ protocol: true }).catch(() => {});
    await observe();
  }, 3600000);
  hourly.unref();
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    clearInterval(hourly);
    for (const file of files) unwatchFile(file, observe);
  };
  stop.refresh = observe;
  return stop;
}
export const workerEnvironment = (source=process.env) => ({
  ...mediaEnvironment(source),
  ...Object.fromEntries(
    Object.entries(source).filter(([k]) =>
      /^(?:PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|HOME|USERPROFILE|LOCALAPPDATA|APPDATA|ProgramW6432|ProgramFiles(?:\(x86\))?|TEMP|TMP|TMPDIR|LANG|LC_ALL|HTTP_PROXY|HTTPS_PROXY|NO_PROXY|SSL_CERT_FILE|NODE_EXTRA_CA_CERTS|XDG_(?:CACHE|STATE)_HOME|DEVAIAYE_(?:PSL_MODE|MCP_SDK|MEDIA_PAIR|UPDATE_DIR|VERIFIER_NODE|UPDATE_CHROME(?:_CHANNEL)?)|LEGATUS_(?:UPDATE_DIR|VERIFIER_NODE|UPDATE_PYTHON)|CODEX_HOME|CHROME_DEVTOOLS_MCP_PACKAGE_DIR)$/i.test(
        k
      )
    )
  )
});

export async function startup({ root, managed, protocol = false, cachedOnly = false } = {}) {
  if (passiveDisabled()) return null;
  try {
    const ctx = await context(root, managed);
    const cache = await cacheOf(ctx);
    const state = await status(ctx, cache),
      note = announcement(state);
    if (state.effectiveMode === 'manual' && !state.settingsDiagnostic) return null;
    if (!cachedOnly && state.passiveRefreshEligible) {
      // The worker serializes check/apply and rechecks freshness after acquiring the lock.
      const env = workerEnvironment();
      const child = spawn(
        process.execPath,
        [fileURLToPath(new URL('cli.mjs', import.meta.url)), '--background', ctx.root, ctx.managed ?? ''],
        { env, stdio: 'ignore', windowsHide: true, detached: true }
      );
      child.on('error', () => {});
      child.unref();
    }
    if (!note) return null;
    if (protocol) {
      const rows = await currentRows(ctx, state.notifications.filter(row => row.state === 'ready'), Date.now());
      const message = announcement(state, rows);
      return message ? {note:message, diagnostic:announcement(state, []), rows} : null;
    }
    await publish(ctx, state, message => new Promise((resolve, reject) => {
      process.stderr.write(JSON.stringify({notice: message, product: product.name}) + '\n',
        error => error ? reject(error) : resolve());
    }));
    return note;
  } catch {
    return null;
  } // An unavailable maintenance directory must not block ordinary work.
}
