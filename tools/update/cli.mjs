import { reconcileMedia } from './portable.mjs';
import { choices, choose, notificationStatus, productOffer, validateChoice } from './decisions.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  api,
  atomic,
  compare,
  context,
  day,
  json,
  lock,
  withUpdateLease,
  marker,
  modes,
  readRelease,
  request,
  settings,
  source,
  updateLockOwner,
  recoveryHint,
  recoverLock,
  validVersion
} from './core.mjs';
import { product } from './product.mjs';
import { randomUUID } from 'node:crypto';
import { copyFile, realpath } from 'node:fs/promises';
import { at, diagnostic, fault } from './diagnostics.mjs';
import { dependencies, inventoryBasis, reconcileInventory, describeDependency, hostObservation, hostTimestamp, versionRelation, versionText } from './inventory.mjs';
import { configuredDevtools, devtoolsHelp } from './devtools-package.mjs';
const productTTL = day,
  dependencyTTL = 7 * day;
const cacheFile = (c) => path.join(c.stateDir, 'cache.json');
export const passiveDisabled = () =>
  process.env[product.name.toUpperCase() + '_UPDATE_MODE'] === 'manual' ||
  !!process.env.CI ||
  !!process.env.NODE_TEST_CONTEXT;
function due(row, ttl, now) {
  return (
    !row ||
    (!(row.retryAt > now) && (!row.at || now - row.at >= ttl || row.at > now + 300000 || Boolean(row.error)))
  );
}
export function needsRefresh(cache, now = Date.now()) {
  return due(cache.release, productTTL, now) || due(cache.dependencies, dependencyTTL, now);
}
const isRecord = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const sectionNames = ['release', 'dependencies'];
const validRelease = release => isRecord(release) && validVersion(release.version) &&
  release.tag === 'v' + release.version && Number.isSafeInteger(release.id) && release.id > 0 &&
  release.url === 'https://github.com/' + product.repo + '/releases/tag/' + release.tag &&
  typeof release.immutable === 'boolean' &&
  (release.manifestSha256 === null || /^[a-f0-9]{64}$/.test(release.manifestSha256 ?? ''));
const mediaVersion = value => typeof value === 'string' &&
  (/^\d{10}_\d+(?:\.\d+){1,2}$/.test(value) ||
    /^ffmpeg-n[\d.a-z-]+-(?:win|linux)(?:64|arm64)-gpl-\d+(?:\.\d+){0,2}\.(?:zip|tar\.xz)$/.test(value));
const mediaRow = row => ['ffmpeg', 'ffprobe'].includes(row.name) && row.owner === 'release media toolchain';
const mediaUpdate = row => mediaRow(row) && row.newer === true && mediaVersion(row.latest) &&
  mediaVersion(row.installedBuild) && row.latest !== row.installedBuild;
const validDependency = row => isRecord(row) && typeof row.name === 'string' &&
  row.name.trim().length > 0 && !/[\x00-\x1f\x7f]/.test(row.name) &&
  (row.latest == null || versionText(row.latest) || mediaRow(row) && mediaVersion(row.latest));

async function restoreObservations(section, issues, root) {
  const prior=section.value;
  const rows=prior.filter(validDependency);
  if (rows.length!==prior.length) {
    if (!rows.length) return false;
    issues.add('dependencies');
    section.at=0;
  }
  for(const row of rows) {
    if (row.host!=null) {
      const h=row.host;
      if (!isRecord(h)) {
        issues.add('dependencies');
        section.at=0;
        delete row.host;
      } else {
        const restored=hostObservation(h,h.observedAt);
        row.host=restored;
        if (typeof h.diagnostic==='string' && !/[\x00-\x1f\x7f]/.test(h.diagnostic))
          restored.diagnostic=h.diagnostic.slice(0,200);
      }
    }
    if(row.name==='Google Chrome and built-in DevTools'&&row.productSource==='google-chrome'&&row.channel){
      const {browserAvailability}=await import(product.nativeInventory);
      browserAvailability(row);
    }
    describeDependency(row);
    if (row.name==='chrome-devtools-mcp' && (row.binding || row.presence)) {
      // A host can replace its entry between checks. Do not retain a notice
      // for an unrelated direct copy while waiting for the background refresh.
      const current=await configuredDevtools(process.env,root);
      delete row.privacyFlags;
      if(current?.privacyFlags)row.privacyFlags=current.privacyFlags;
      if (current ? (current.binding!==row.binding || current.source!==row.source ||
          current.installed!==row.installed && Boolean(row.source)) :
          ['codex-config','package-directory'].includes(row.binding)) {
        for(const key of ['source','latest','newer','relativeToLatest','lastKnownAt',
          'lastKnownLatest','upstreamObservedAt','diagnostic','availability']) delete row[key];
        Object.assign(row,{installed:null, latest:null, binding:'unresolved',
          presence:'host-managed / unknown', owner:'configured MCP host or npm installation',
          availability:devtoolsHelp},current);
        if (row.installed) delete row.availability;
        row.diagnostic='DevTools MCP selection changed. Refresh dependencies.';
        section.at=0;
      }
    }
  }
  section.value=rows;
  return true;
}

export async function cacheOf(ctx) {
  try {
    const cache = await json(cacheFile(ctx), {});
    if (isRecord(cache)) {
      const issues = new Set(Array.isArray(cache.cacheIssues) ? cache.cacheIssues.filter(key => sectionNames.includes(key)) : []);
      for (const key of sectionNames) {
        if (!Object.hasOwn(cache, key)) continue;
        const row = cache[key];
        const damaged = !isRecord(row) || (!Object.hasOwn(row, 'value') && typeof row.error !== 'string') ||
          (Object.hasOwn(row, 'value') && (key === 'release' ? !validRelease(row.value)
            : !Array.isArray(row.value) || !await restoreObservations(row,issues,ctx.root))) ||
          (key === 'dependencies' && Object.hasOwn(row, 'sources') && !isRecord(row.sources));
        if (damaged) {
          issues.add(key);
          delete cache[key];
        }
      }
      if (ctx.root) {
        await reconcileMedia(cache.dependencies,ctx.root);
        reconcileInventory(cache.dependencies,ctx);
      }
      if (issues.size) {
        cache.cacheIssues = [...issues];
        cache.cacheDiagnostic = 'Invalid cache observations (' + cache.cacheIssues.join(', ') +
          '). Run update check --fresh to rebuild.';
      }
      return cache;
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  return { cacheDiagnostic: 'Unreadable update observations. Run update check --fresh to rebuild the cache.' };
}
async function policy(ctx) {
  try { return { config: await settings(ctx) }; }
  catch (error) {
    if (!(error instanceof SyntaxError) && error.code !== 'INVALID_UPDATE_SETTINGS') throw error;
    return { config: { mode: 'manual', pin: null },
      settingsDiagnostic: 'Update settings are invalid. Use update configure --mode manual (or notify) to rebuild the policy.' };
  }
}
function newerCached(latest, installed) {
  return versionRelation(installed,latest).startsWith('older-');
}
async function workerStatus(ctx) {
  try { return await json(path.join(ctx.stateDir, 'last-worker-error.json'), null); }
  catch (error) { return { state: 'unreadable', diagnostic: diagnostic(error) }; }
}
export async function refresh(
  ctx,
  { scope = 'all', force = false, fetchRelease = request, inventory = dependencies, now = Date.now() } = {}
) {
  const cache = await cacheOf(ctx);
  async function check(key, ttl, read) {
    const old = cache[key] ?? {};
    if (!force && !due(old, ttl, now)) return;
    if (old.retryAt > now && old.rateLimited) return;
    try {
      const fields = await read(old);
      cache[key] = { ...fields, at: now, checked: now };
      if (!fields.error && cache.cacheIssues) cache.cacheIssues = cache.cacheIssues.filter(issue => issue !== key);
    } catch (e) {
      const rateLimited = [403, 429].includes(e.status);
      const retry = Number.isFinite(e.retryAt) ? Math.min(e.retryAt, now + 7 * day) : 0;
      cache[key] = {
        ...old,
        checked: now,
        error: e.message,
        rateLimited,
        retryAt: Math.max(now + (rateLimited ? 3600000 : 900000), retry)
      };
    }
  }
  if (scope !== 'dependencies')
    await check('release', productTTL, async (old) => {
      const url = api('releases/latest'),
        etag = typeof old.etag === 'string' && validRelease(old.value) ? old.etag : undefined;
      let r = await fetchRelease(url, { etag });
      if (r.status === 304) {
        if (etag) return { value: old.value, etag };
        r = await fetchRelease(url, {});
      }
      if (r.status !== 200) throw Error('Missing complete release metadata');
      return { value: readRelease(JSON.parse(r.bytes)), etag: r.etag ?? null };
    });
  if (scope !== 'product')
    await check('dependencies', dependencyTTL, async (old) => {
      const sources = {};
      const rows = await inventory(ctx, {now, force, prior: old.sources ?? {}, sources});
      for (const row of rows) {
        if (row.latest) {
          row.upstreamObservedAt ??= now;
          continue;
        }
        const prior = old.value?.find(
          (r) => r.name === row.name && r.source === row.source && r.installed === row.installed
        );
        const knownVersion = value => validVersion(value) || /^\d{1,8}(?:\.\d{1,8}){1,3}(?:(?:a|b|rc|\.post|\.dev)\d+)?$/.test(value ?? '');
        if (row.diagnostic && knownVersion(prior?.latest)) {
          row.lastKnownLatest = prior.latest;
          row.lastKnownAt = prior.upstreamObservedAt ?? old.at;
        } else if (row.diagnostic && knownVersion(prior?.lastKnownLatest)) {
          row.lastKnownLatest = prior.lastKnownLatest;
          row.lastKnownAt = prior.lastKnownAt;
        }
      }
      const failed = rows.filter(row => row.diagnostic && !row.latest);
      return { value: rows, sources, ...(inventory===dependencies?{basis:inventoryBasis(ctx)}:{}), ...(failed.length ? {
        error: 'Incomplete dependency observations: ' + failed.map(row => row.name).join(', '),
        retryAt: now + 3600000
      } : {}) };
    });
  if (cache.cacheIssues?.length) {
    cache.cacheDiagnostic = 'Invalid cache observations (' + cache.cacheIssues.join(', ') +
      '). Run update check --fresh to rebuild.';
  } else if ([cache.release, cache.dependencies].some(row => row?.at === now && !row.error)) {
    delete cache.cacheIssues;
    delete cache.cacheDiagnostic;
  }
  await atomic(cacheFile(ctx), cache);
  return cache;
}
// The bootstrap recovery copy has no data tools. Always keep recovery usable.
async function psl(ctx,refresh=false) {
  try {
    const {suffixStatus} = await import('../public-suffix-cache.mjs');
    return await suffixStatus(ctx.root,{refresh});
  } catch {
    return {state:'unavailable',next:'Check the installed release and its public suffix generation.'};
  }
}
// A host with versioned release roots can change the next launch without
// touching a single byte under the running process. Reuse the read-only
// selector parser, never import a host path or interpret a selection as a launch.
async function processObservation(ctx,loadedVersion,current) {
  const who={pid:process.pid,version:loadedVersion,node:process.versions.node,
    libuv:process.versions.uv,disk:ctx.local,root:ctx.root};
  let selected=current?current.active:ctx.local;
  let selection=!current?'outside-managed-installation'
    :!selected?'no-active-release':loadedVersion===selected?'using-selected-version':'using-other-version';
  let basis=current?'managed launcher and this process':'local root and this process only. An external host can select another root.';
  if(!current&&ctx.ownership==='external'&&process.env.DEVAIAYE_PREVIOUS_INSTALLATION){
    selection='host-selection-unverified';
    selected=null;
    basis='A host selection was indicated but could not be verified for this release root.';
    try{
      const releases=process.env.DEVAIAYE_MANAGED_RELEASES_ROOT;
      const {runtimeIdentity083}=await import('../runtime-identity083.mjs');
      const observed=runtimeIdentity083();
      if(releases&&path.isAbsolute(releases)&&path.relative(releases,ctx.root)===loadedVersion&&
        path.relative(ctx.root,observed.running.sourceRoot)===''&&observed.running.version===loadedVersion&&
        observed.selection.state==='observed'&&observed.selection.record==='ACTIVE_RELEASE.json'&&
        validVersion(observed.selection.version)){
        selected=observed.selection.version;
        selection=loadedVersion===selected?'using-selected-version':'using-other-version';
        basis='Host release selector only. Verify a fresh launch before replacing a live session.';
      }
    }catch{ /* Partial installations and recovery bootstrap may lack the parser. */ }
  }
  const restartRecommended=Boolean(loadedVersion&&(loadedVersion!==ctx.local||selected&&selected!==loadedVersion));
  // A known mismatch calls for a fresh process. Lack of a trusted selection
  // is not confirmation that the selected and loaded builds agree.
  const reconnectRequired=restartRecommended?true:selection==='using-selected-version'?false:null;
  return {...who,selected,selection,basis,restartRecommended,reconnectRequired,
    ...(restartRecommended?{next:'Preserve results, finish or reconcile the original session, then reconnect and compare the loaded version. A reinstall alone cannot refresh this process.'}:{})};
}

export async function status(ctx, cache, loadedVersion = ctx.local, insideWriter = false) {
  const { config: cfg, settingsDiagnostic } = await policy(ctx);
  cache ??= await cacheOf(ctx);
  const release = cache.release?.value,
    latest = release?.version;
  const order = validVersion(latest) ? compare(latest, ctx.local) : null;
  const current = ctx.managed ? await marker(ctx.managed) : null;
  const specified = cfg.pin ?? null;
  let identity = 'version-only';
  if (current && order === 0 && release.manifestSha256) {
    const receipt = await json(path.join(ctx.stateDir, 'receipts', ctx.local + '.json'));
    identity =
      receipt.manifestSha256 === release.manifestSha256 && receipt.releaseId === release.id
        ? 'matching-receipt'
        : 'identity-conflict';
  }
  const missing = Symbol('missing lock');
  const held = await json(path.join(ctx.stateDir, 'update.lock'), missing).catch(() => null);
  // A file containing null, false or invalid JSON still blocks exclusive open.
  // A matching PID alone does not mean this call holds the writer lock.
  const maintenanceLock = held === missing || (insideWriter && held?.pid === process.pid)
    ? null : isRecord(held) ? held : { owner: 'unknown', detail: 'Unreadable lock metadata.' };
  const maintenanceOwner = maintenanceLock && updateLockOwner(maintenanceLock);
  const lockRecovery = maintenanceOwner?.state === 'pid-absent' ? await recoveryHint(ctx, maintenanceLock) : null;
  const enabled = cfg.mode !== 'manual' && !passiveDisabled();
  const now = Date.now();
  const last = cache.release?.at;
  const result = {
    product: product.name,
    installed: ctx.local,
    ownership: ctx.ownership,
    publicSuffix: await psl(ctx),
    clientObservation: await processObservation(ctx,loadedVersion,current),
    mode: cfg.mode,
    configuredMode: settingsDiagnostic ? null : cfg.mode,
    settingsDiagnostic: settingsDiagnostic ?? null,
    effectiveMode: process.env[product.name.toUpperCase() + '_UPDATE_MODE'] === 'manual' ? 'manual' : cfg.mode,
    passiveChecksEnabled: enabled,
    passiveRefreshEligible: enabled && !maintenanceLock && needsRefresh(cache, now),
    releaseAgeMs: Number.isSafeInteger(last) && last > 0 && last <= now ? now - last : null,
    passiveCheckReason: settingsDiagnostic ? 'invalid-settings' : process.env[product.name.toUpperCase() + '_UPDATE_MODE'] === 'manual' ? 'environment-manual'
      : cfg.mode === 'manual' ? 'configured-manual' : process.env.CI ? 'ci' : process.env.NODE_TEST_CONTEXT ? 'node-test' : 'enabled',
    pin: specified,
    active: current?.active ?? null,
    previous: current?.previous ?? null,
    rollbackHold: !!current?.rollbackHold,
    identity,
    maintenanceLock,
    ...(maintenanceLock ? { maintenanceOwner, lockRecovery, passiveCheckBlock: 'maintenance-lock' } : {}),
    lastInstallation: current
      ? await json(path.join(ctx.stateDir, 'last-installation.json'), null).catch((e) => ({
          state: 'unreadable',
          diagnostic: diagnostic(e)
        }))
      : null,
    available:
      identity === 'identity-conflict'
        ? identity
        : order === null
          ? 'unknown'
          : order > 0
            ? 'newer'
            : order < 0
              ? 'local-ahead'
              : 'current',
    latest: latest ?? null,
    url: release?.url ?? null,
    checkedAt: cache.release?.checked ?? null,
    lastSuccess: cache.release?.at ?? null,
    releaseError: cache.release?.error ?? null,
    retryAt: cache.release?.retryAt ?? null,
    dependencies: cache.dependencies?.value ?? null,
    dependenciesCheckedAt: cache.dependencies?.checked ?? null,
    dependenciesError: cache.dependencies?.error ?? null,
    dependenciesRetryAt: cache.dependencies?.retryAt ?? null,
    dependenciesSources: Object.entries(cache.dependencies?.sources ?? {})
      .filter(([, row]) => row?.value?.diagnostic && row.until)
      .map(([source, row]) => ({ source, retryAt: row.until, rateLimited: row.value.rateLimited === true })),
    cacheDiagnostic: cache.cacheDiagnostic ?? null,
    lastWorkerError: await workerStatus(ctx),
    guidance: ctx.managed
      ? 'Use update verify for a fresh test of both entry points. Compare clientObservation from the actual host after reconnecting.'
      : ctx.ownership === 'git'
        ? 'This checkout follows its Git remote, branch and local changes. Use update install --to for a separate managed installation.'
        : 'Update this copy through its original installer, or use update install --to for an independent managed installation.'
  };
  return Object.assign(result, await notificationStatus(ctx, offers(result,now), specified ?? latest, now));
}

function offers(s, now=Date.now()) {
  const offers=new Map();
  function add(row, origin, installed, version, timestamp) {
    const key=JSON.stringify([row.name,version]);
    const entry=offers.get(key) ?? {kind:'dependency',name:row.name,version,origins:[]};
    const observed=Number.isSafeInteger(timestamp) && Math.abs(timestamp)<=8640000000000000;
    entry.origins.push({channel:origin,installed,owner:origin==='host'?'host inventory':row.owner??null,
      observedAt:observed?new Date(timestamp).toISOString():null,ageMs:observed?Math.max(0,now-timestamp):null});
    offers.set(key,entry);
  }
  for (const row of s.dependencies ?? []) {
    if(row.name==='Google Chrome and built-in DevTools'){
      if(row.managerAvailability==='reported-available'&&row.host?.source==='installation-manager'&&
         row.host?.available===true&&row.host?.present===true&&hostTimestamp(row.host.observedAt,now)!==null&&
         now-Date.parse(row.host.observedAt)<=86400000&&row.host.installed===row.installed&&
         row.channel&&row.channel===row.host.channel&&newerCached(row.host.latest,row.host.installed))
        add(row,'host',row.host.installed,row.host.latest,hostTimestamp(row.host.observedAt,now));
      continue;
    }
    if (newerCached(row.latest,row.installed) || mediaUpdate(row))
      add(row,'direct',mediaUpdate(row)?row.installedBuild:row.installed,row.latest,
        row.upstreamObservedAt ?? s.dependenciesCheckedAt);
    const h=row.host;
    if (h?.present===true && newerCached(h.latest,h.installed) && hostTimestamp(h.observedAt,now)!==null)
      add(row,'host',h.installed,h.latest,hostTimestamp(h.observedAt,now));
  }
  // Keep the executable observations distinct. Only a single matching managed
  // build is installed as a unit. A host offer or a partial pair stands alone.
  const managedOrigin = entry => entry?.origins.length === 1 && entry.origins[0].channel === 'direct' &&
    entry.origins[0].owner === 'release media toolchain' && mediaVersion(entry.origins[0].installed) &&
    mediaVersion(entry.version) ? entry.origins[0] : null;
  for (const offer of offers.values()) {
    if (offer.name !== 'ffmpeg') continue;
    const origin = managedOrigin(offer);
    const probe = JSON.stringify(['ffprobe',offer.version]);
    if (origin && managedOrigin(offers.get(probe))?.installed === origin.installed) {
      offer.components = ['ffmpeg','ffprobe'];
      offers.delete(probe);
    }
  }
  const dependencies = [...offers.values()].sort((a,b) => a.name < b.name ? -1 : a.name > b.name ? 1 :
    a.version < b.version ? -1 : a.version > b.version ? 1 : 0);
  const current = s.active ?? s.installed;
  if (s.available !== 'identity-conflict' && validVersion(s.latest) && validVersion(current) &&
      compare(s.latest, current) > 0) dependencies.unshift(productOffer(s.latest));
  return dependencies;
}

export function announcement(s, rows = s.notifications?.filter(row => row.state === 'ready') ?? offers(s),
                             diagnostics = true) {
  const notes = [];
  if (diagnostics) {
    if (s.notificationDiagnostic) notes.push(s.notificationDiagnostic);
    if (s.cacheDiagnostic) notes.push(s.cacheDiagnostic);
    if (s.settingsDiagnostic) notes.push(s.settingsDiagnostic);
    if(s.maintenanceOwner?.state==='pid-absent')
      notes.push('Update refresh is blocked by a maintenance lock whose local PID is absent. Inspect update status and interrupted maintenance before recovering the lock.');
    if(s.maintenanceOwner?.state==='unverified')
      notes.push('Update refresh is blocked by an unreadable or unverifiable maintenance lock. Inspect update status and its owner before any change.');
    if (s.lastInstallation?.state === 'switch-pending' || s.lastInstallation?.state === 'preparing') {
      if (!s.maintenanceLock)
        notes.push('Installation has no final receipt. Use update verify for fresh evidence.');
    } else if (s.lastInstallation?.state === 'failed') {
      notes.push('The last installation attempt failed. Use update status for the phase and recovery outcome.');
    }
    if (s.active && s.active !== s.installed)
      notes.push(
        'This process uses ' + s.installed + '. The launcher selects ' + s.active + ' for new clients.'
      );
    if (s.available === 'identity-conflict')
      notes.push('The published release identity differs at the same version. Review the installation.');
  }
  if (rows.some(row => row.kind === 'product'))
    notes.push(product.name + ' ' + s.latest + ' is available (installed ' + (s.active ?? s.installed) + ').');
  const changed = rows.filter(row => row.kind === 'dependency').map(row => (row.components?.join(' + ') ?? row.name) + ' ' + row.version +
    (row.origins?.some(o=>o.channel==='host') ? ' (' + row.origins.map(o=>o.channel).join(' + ') + ')' : ''));
  if (changed.length) notes.push('Newer dependency versions: ' + changed.join(', ') + '.');
  if (!notes.length) return null;
  if (rows.some(row => row.kind === 'product' || row.kind === 'dependency'))
    notes.push('Tell the user. To skip or snooze only this version, see update help.');
  return notes.join(' ') + (s.maintenanceLock ? '' : ' Use update plan for the installation route.');
}
const commands = {
  status: [],
  psl: [],
  'recover-lock': ['observed'],
  skip: ['version', 'dependency'],
  snooze: ['version', 'dependency', 'hours'],
  remind: ['version', 'dependency'],
  verify: ['to', 'expect'],
  check: ['only', 'fresh'],
  plan: ['fresh'],
  configure: ['mode', 'pin', 'unpin', 'inventory'],
  install: ['to', 'version'],
  apply: ['version', 'to'],
  rollback: [],
  tick: [],
  schedule: [],
  help: []
};
export function parse(argv) {
  if (argv.length === 1 && argv[0] === '--help') argv = ['help'];
  const [cmd = 'help', ...rest] = argv;
  if (!Object.hasOwn(commands, cmd)) throw Error('Unknown update operation. Use update help.');
  const opts = {};
  for (let i = 0; i < rest.length; i++) {
    const name = rest[i].startsWith('--') ? rest[i].slice(2) : '';
    if (name === 'json') continue;
    if (!commands[cmd].includes(name) || Object.hasOwn(opts, name))
      throw Error('Unknown or repeated option: ' + rest[i]);
    if (['fresh', 'unpin'].includes(name)) opts[name] = true;
    else {
      const v = rest[++i];
      if (!v || v.startsWith('--')) throw Error('Missing --' + name + ' value');
      opts[name] = v;
    }
  }
  if (cmd === 'recover-lock' && !/^[a-f0-9]{64}$/.test(opts.observed??''))
    throw Error('Use recover-lock --observed TOKEN after inspecting update status');
  if (opts.only && !['all', 'product', 'dependencies'].includes(opts.only))
    throw Error('Choose --only product, dependencies or all');
  if (opts.mode && !modes.includes(opts.mode)) throw Error('Choose --mode notify, manual or auto');
  if (
    (opts.pin && !validVersion(opts.pin)) ||
    (opts.version && !(choices.includes(cmd) && opts.dependency) && !validVersion(opts.version)) ||
    (opts.expect && !validVersion(opts.expect)) ||
    (opts.unpin && opts.pin)
  )
    throw Error('Invalid or conflicting stable version');
  if (choices.includes(cmd)) validateChoice(cmd, opts);
  return { cmd, opts };
}
export async function execute(argv, root = source, managed = null) {
  const { cmd, opts } = parse(argv);
  if (cmd === 'help')
    return {
      default: 'notify',
      commands,
      notes:
        'status is cached. psl checks the official suffix data within its daily allowance. recover-lock --observed TOKEN archives an inspected stale local lock outside managed installations. skip, snooze --hours 1..8760 and remind require --version and accept --dependency NAME for an exact cached offer. Decisions follow this installation across CLI and MCP. Use update configure --mode manual to stop all passive checks. verify [--to ABSOLUTE_MANAGED_HOME] [--expect X.Y.Z] starts a fresh local CLI and MCP without network. check/plan refresh public metadata. install --to uses a new directory. apply and rollback require a managed installation. Use apply --to ABSOLUTE_MANAGED_HOME from a trusted copy to recover an older updater.'
    };
  if (cmd === 'install') return (await import('./managed.mjs')).bootstrap(opts.to, opts.version);
  if (cmd === 'verify' && (opts.to || managed)) {
    const home = opts.to ?? managed;
    if (!path.isAbsolute(home)) throw Error('Use an absolute managed installation directory');
    return (await import('./managed.mjs')).verifySelection(
      await at('locate-managed-installation', () => realpath(home)),
      opts.expect
    );
  }
  if (cmd === 'apply' && opts.to) {
    if (!path.isAbsolute(opts.to)) throw Error('Use an absolute managed installation directory');
    managed = await at('locate-managed-installation', () => realpath(opts.to));
    const { active } = await at('read-selection', () => marker(managed));
    if (!active) throw fault('NO_ACTIVE_RELEASE', 'Finish the initial managed install before applying an update.');
    root = path.join(managed, 'releases', active);
  }
  const ctx = await context(root, managed);
  if (cmd === 'psl') return psl(ctx,'explicit');
  if (cmd === 'verify') {
    if (ctx.managed) return (await import('./managed.mjs')).verifySelection(ctx.managed, opts.expect);
    const health = await (await import('./process.mjs')).probeEntries(ctx.root, opts.expect ?? ctx.local);
    return {
      ...health,
      state: health.ok ? 'verified' : 'entry-verification-failed',
      root: ctx.root,
      scope: 'Fresh processes in this source copy. Use --to to verify a managed installation.'
    };
  }
  if (cmd === 'status') return status(ctx);
  if (cmd === 'recover-lock') return recoverLock(ctx, opts.observed);
  if (cmd === 'schedule') return (await import('./schedule.mjs')).schedule(ctx);
  return withUpdateLease(ctx.stateDir, async () => {
    if(cmd!=='tick')return lock(ctx.stateDir, run, cmd);
    // Respect locks from older clients and interrupted installations.
    if((await status(ctx)).maintenanceLock)
      throw fault('UPDATE_LOCKED','Inspect update status before refreshing.');
    return run();
  });
  async function run() {
    const { config: cfg, settingsDiagnostic } = await policy(ctx),
      state = ctx.managed ? await marker(ctx.managed) : null;
    if (choices.includes(cmd))
      return choose(ctx, cmd, opts, await status(ctx, undefined, ctx.local, true));
    if (cmd === 'configure') {
      if (!Object.keys(opts).length) throw Error('Specify a mode or pin to change');
      if (settingsDiagnostic && !opts.mode) throw Error(settingsDiagnostic);
      if (opts.mode === 'auto' && !ctx.managed)
        throw Error('Automatic installation is available in a managed directory only');
      if (opts.inventory && opts.inventory !== 'none' && !path.isAbsolute(opts.inventory))
        throw Error('Use an absolute host inventory path, or none');
      const next = { ...cfg, mode: opts.mode ?? cfg.mode, pin: opts.unpin ? null : (opts.pin ?? cfg.pin) };
      if (opts.inventory) next.inventory = opts.inventory === 'none' ? null : opts.inventory;
      const file = path.join(ctx.stateDir, 'settings.json');
      const backup = settingsDiagnostic ? path.join(ctx.stateDir, 'invalid-settings-' + randomUUID() + '.json') : null;
      if (backup) await at('preserve-invalid-policy', () => copyFile(file, backup));
      const changed = Boolean(backup) || Object.keys(next).some((key) => next[key] !== cfg[key]);
      if (changed) await at('write-update-policy', () => atomic(file, next));
      if (opts.unpin && state?.rollbackHold) {
        try {
          await at('release-rollback-hold', () =>
            atomic(path.join(ctx.managed, 'managed.json'), { ...state, rollbackHold: false })
          );
        } catch (e) {
          if (changed) {
            try {
              if (backup) await copyFile(backup, file);
              else await atomic(file, cfg);
              e.recovery = { state: 'previous-policy-restored' };
            } catch (other) {
              e.recovery = { state: 'policy-recovery-failed', diagnostic: diagnostic(other) };
            }
          }
          throw e;
        }
      }
      return backup ? { ...next, previousInvalidSettings: backup } : next;
    }
    if (settingsDiagnostic && !['check', 'plan', 'rollback'].includes(cmd)) throw Error(settingsDiagnostic);
    if (['apply', 'rollback'].includes(cmd) && (!state || state.active !== ctx.local))
      throw Error('Use the active managed installation. This copy is owned by another installer.');
    if (cmd === 'rollback') return (await import('./managed.mjs')).rollback(ctx.managed);
    if (
      cmd === 'tick' &&
      (cfg.mode === 'manual' || process.env[product.name.toUpperCase() + '_UPDATE_MODE'] === 'manual')
    )
      return { state: 'manual' };
    // Keep public data maintenance independent of GitHub or npm availability.
    const suffixCheck = (cmd==='tick'||cmd==='check') && opts.only!=='product' ? psl(ctx,true) : null;
    const cache = await refresh(ctx, {
      scope: cmd === 'apply' ? 'product' : (opts.only ?? 'all'),
      force: !!opts.fresh || cmd === 'apply'
    });
    const data = await suffixCheck;
    const s = await status(ctx, cache, ctx.local, cmd!=='tick');
    if(data)s.publicSuffix=data;
    if(cmd==='tick'&&s.maintenanceLock)throw fault('UPDATE_LOCKED','Inspect update status before activation.');
    if (cmd === 'check') return s;
    if (cmd === 'plan') {
      const { autoEligible } = await import('./managed.mjs');
      const target = cfg.pin ?? s.latest;
      const forward =
        validVersion(target) &&
        validVersion(s.latest) &&
        compare(target, ctx.local) > 0 &&
        compare(target, s.latest) <= 0;
      const action = settingsDiagnostic ? 'repair-update-settings' : !state
        ? 'use-installation-owner'
        : s.available === 'identity-conflict'
          ? 'inspect-release-identity'
          : s.releaseError
            ? 'await-fresh-metadata'
            : state.rollbackHold
              ? 'held-after-rollback'
              : forward
                ? 'verified-side-by-side-install'
                : cfg.pin
                  ? 'held-by-pin'
                  : 'no-forward-update';
      return {
        ...s,
        action,
        target,
        automaticSeries: !s.automaticHold && forward && autoEligible(ctx.local, target),
        verification:
          'signed release, exact inventory, candidate checks and fresh CLI/MCP verification through the selected launcher'
      };
    }
    if (
      cmd === 'tick' &&
      (cfg.mode !== 'auto' ||
        s.available !== 'newer' ||
        s.automaticHold ||
        !state ||
        state.active !== ctx.local ||
        state.rollbackHold)
    )
      return s;
    if (s.available === 'identity-conflict')
      throw Error('Release identity differs at the same version; inspect the installation');
    if (s.releaseError || !s.latest) throw Error(s.releaseError ?? 'No fresh release metadata');
    const chosen = opts.version ?? cfg.pin ?? s.latest;
    if (cfg.pin && chosen !== cfg.pin) throw Error('Selected version conflicts with the configured pin');
    if (compare(chosen, s.latest) > 0)
      throw Error('Requested version is newer than the latest stable release');
    if (cmd === 'tick' && compare(chosen, ctx.local) <= 0) return s;
    const activate=async()=> (await import('./managed.mjs')).activate(ctx.managed, chosen, { auto: cmd === 'tick' });
    // The mutating phase still needs the durable receipt and installation lock.
    return cmd==='tick' ? lock(ctx.stateDir,activate,'apply') : activate();
  }
}
export async function cli(argv, root, managed) {
  try {
    const result = await execute(argv, root, managed);
    console.log(JSON.stringify(result, null, 2));
    const { cmd, opts } = parse(argv);
    if (cmd === 'verify' && !result.ok) process.exitCode = 1;
    if (
      (cmd === 'check' || cmd === 'plan') &&
      ((opts.only !== 'dependencies' && result.releaseError) ||
        (opts.only !== 'product' && result.dependenciesError))
    )
      process.exitCode = 1;
    if (cmd === 'psl' && !['updated','confirmed','within-day'].includes(result.maintenance?.state)) process.exitCode = 1;
    if (['incompatible-contract', 'review-required'].includes(result.state) && cmd !== 'tick')
      process.exitCode = 1;
  } catch (e) {
    console.error(JSON.stringify({ ok: false, ...diagnostic(e) }));
    process.exitCode = 1;
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Background checks get the exact originating install, including legacy ZIPs.
  if (process.argv[2] === '--background') {
    try {
      await execute(['tick'], process.argv[3], process.argv[4] || null);
    } catch (e) {
      if (e.code !== 'UPDATE_LOCKED') {
        // Keep operational failures visible for the next client. Activation is transactional.
        const ctx = await context(process.argv[3], process.argv[4] || null);
        await atomic(path.join(ctx.stateDir, 'last-worker-error.json'), { at: Date.now(), ...diagnostic(e) });
      }
    }
  } else await cli(process.argv.slice(2));
}
