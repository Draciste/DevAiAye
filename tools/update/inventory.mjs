import path from 'node:path';
import {portableRows,includesPortable} from './portable.mjs';
import {configuredDevtools, inspectDevtoolsPackage, devtoolsHelp} from './devtools-package.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { access, realpath } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { product } from './product.mjs';
import { compare, digest, json, remoteJson, settings, validVersion } from './core.mjs';
const exec = promisify(execFile);
const packageURL = (name) => 'https://registry.npmjs.org/' + encodeURIComponent(name) + '/latest';

async function upstream(url, field, valid) {
  try {
    const latest = field(await remoteJson(url));
    if (!valid(latest)) return { latest: null, diagnostic: 'Source did not provide a usable version for this component' };
    return { latest };
  } catch (e) {
    return { latest: null, diagnostic: e.message, ...([403,429].includes(e.status) ? {rateLimited:true, retryAt:e.retryAt} : {}) };
  }
}
async function npmRows(directory, available) {
  const manifest = await json(path.join(directory, 'package.json'));
  const out = [],
    optional = manifest.optionalDependencies ?? {},
    entries = Object.entries({ ...manifest.dependencies, ...optional });
  for (let i = 0; i < entries.length; i += 4) {
    out.push(
      ...(await Promise.all(
        entries.slice(i, i + 4).map(async ([name, wanted]) => {
          const file = path.join(directory, 'node_modules', name, 'package.json');
          let installed;
          try {
            const info=await json(file,null);
            installed=info?.version??null;
            if(info && (info.name!==name||!versionText(installed)))throw Error('Installed package identity does not match the direct dependency');
          } catch (e) {
            return {
              name,
              owner: 'project lockfile',
              source: file,
              required: !Object.hasOwn(optional, name),
              installed: null,
              wanted,
              latest: null,
              diagnostic: e.message
            };
          }
          const upstream = installed ? await available(packageURL(name), (x) => x.version) : { latest: null };
          return {
            name,
            owner: 'project lockfile',
            source: file,
            required: !Object.hasOwn(optional, name),
            installed,
            wanted,
            ...upstream
          };
        })
      ))
    );
  }
  return out;
}
async function binary(name) {
  for (const dir of (process.env.PATH ?? '').split(path.delimiter).filter(path.isAbsolute)) {
    const file = path.join(dir, process.platform === 'win32' ? name + '.exe' : name);
    try {
      await access(file);
      return await realpath(file);
    } catch {
      /* try next directory */
    }
  }
  return null;
}
async function output(file, args, probeEnv = {}) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([k]) =>
      /^(PATH|SystemRoot|WINDIR|HOME|USERPROFILE|TMP|TEMP|LANG|LOCALAPPDATA)$/i.test(k)
    )
  );
  const result = await exec(file, args, {
    timeout: 8000,
    maxBuffer: 16384,
    windowsHide: true,
    env: { ...env, ...probeEnv, OPENAI_CLI_NO_UPDATE_CHECK: '1', OPENAI_CLI_NO_AUTO_UPDATE: '1' }
  });
  return result.stdout.trim();
}
function semver(text) {
  return text?.match(/(?:^|[^0-9])v?(\d+\.\d+\.\d+)(?:$|[^.0-9])/i)?.[1] ?? null;
}
export function versionText(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9.+_:-]{0,95}$/.test(value) ? value : null;
}
// JavaScript's Date.parse silently normalizes e.g. 29 February in a non-leap year.
export function hostTimestamp(value, now=Date.now()) {
  const match=typeof value==='string' && /^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.exec(value);
  if (!match || /[+-]14:(?!00)/.test(value)) return null;
  const stamp=Date.parse(value);
  if (!Number.isFinite(stamp) || stamp>now+300000 ||
      new Date(match[1]+'T00:00:00Z').toISOString().slice(0,10)!==match[1]) return null;
  return stamp;
}

export function hostObservation(entry, observedAt, now=Date.now()) {
  const present = entry.present;
  if (typeof present !== 'boolean') return {present:null, observedAt:null, installed:null, latest:null,
    diagnostic:'Expected a host presence boolean'};
  if (hostTimestamp(observedAt,now)===null) return {present:null, observedAt:null, installed:null, latest:null,
    diagnostic:'Host observation needs a valid, dated ISO timestamp with time zone'};
  const installed=present ? versionText(entry.installed) : null;
  const latest=present ? versionText(entry.latest) : null;
  const result={present, observedAt, installed, latest};
  if(entry.source==='installation-manager'&&typeof entry.available==='boolean'&&
     ['stable','extended','beta','dev','canary'].includes(entry.channel))
    Object.assign(result,{source:entry.source,available:entry.available,channel:entry.channel});
  if (present && ((entry.installed!=null && !installed) || (entry.latest!=null && !latest)))
    result.diagnostic='Unsupported host version field';
  if (installed && latest) {
    const relation=versionRelation(installed,latest);
    result.relativeToLatest=relation;
    result.newer=relation==='unknown' ? null : relation.startsWith('older-');
  }
  return result;
}
// Version distance is context for choosing a check. It cannot grant capabilities,
// change a lock, or turn the absence of an optional component into a failure.
export function versionRelation(actual, reference) {
  const numeric = /^(?:0|[1-9]\d{0,7})(?:\.(?:0|[1-9]\d{0,7})){1,3}$/;
  if (typeof actual !== 'string' || typeof reference !== 'string' ||
      !numeric.test(actual) || !numeric.test(reference)) return 'unknown';
  const a = actual.split('.').map(Number), b = reference.split('.').map(Number);
  const i = [0,1,2,3].find(k => (a[k] ?? 0) !== (b[k] ?? 0));
  return i === undefined ? 'same' : ((a[i] ?? 0) > (b[i] ?? 0) ? 'newer-' : 'older-') +
    ['major','minor','patch','build'][i];
}
// Installation requirements and the work that uses a component are distinct.
// Inventory is read-only. Ownership never grants permission to replace a package.
const roles = new Map([
  ['@modelcontextprotocol/sdk', 'devaiaye-mcp'],
  ['@modelcontextprotocol/server', 'devaiaye-mcp-v2'],
  ['@modelcontextprotocol/core', 'devaiaye-mcp-v2'],
  ['@playwright/mcp', 'microsoft-backup-server'],
  ['@playwright/cli', 'microsoft-bridge'],
  ['playwright', 'direct-browser-library'],
  ['playwright-core', 'core-library'],
  ['Microsoft Playwright Extension', 'existing-chrome-profile'],
  ['chrome-devtools-mcp', 'chrome-diagnostic-server'],
  ['Google Chrome and built-in DevTools', 'chrome-including-devtools'],
  ['DevAiAye Tab Witness', 'native-tab-observation'],
  ['uBlock', 'profile-filter'],
  ['ffmpeg', 'media-transform'],
  ['ffprobe', 'media-inspection'],
  ['@ffmpeg/core','portable-media-probe-decode-transform'],
  ['ffmpeg.wasm engine','embedded-ffmpeg-patch-line'],
  ['mediabunny','independent-media-reader'],
  ['lighthouse', 'browser-audit'],
  ['axe-core', 'accessibility'],
  ['@axe-core/playwright', 'accessibility-bridge'],
  ['tesseract.js', 'local-ocr'],
  ['@mozilla/readability', 'article-extraction'],
  ['Node.js', 'execution'],
  ['npm', 'installation']
]);
export function describeDependency(row) {
  if(product.name!=='DevAiAye')return row;
  const role=roles.get(row.name)??'library';
  const scope=row.optionalGroup||row.required===false?'optional'
    :role==='existing-chrome-profile'?'existing-profile'
    :role.startsWith('chrome-')?'chrome':'standard';
  row.purpose={role,scope,activation:'not-checked',
    maintenance:row.owner==='project lockfile'||row.owner==='shared media pack'||row.owner==='release media toolchain'
      ?'release-owner':'installation-owner'};
  return row;
}
export function annotateVersions(row) {
  if (row.wanted) {
    row.matchesPin = row.wanted === row.installed;
    row.relativeToPin = versionRelation(row.installed, row.wanted);
    if (row.powerShell) row.powerShell.relativeToPin = versionRelation(row.powerShell.installed, row.wanted);
  }
  if (row.latest) row.relativeToLatest = versionRelation(row.installed, row.latest);
  if (row.host?.latest) row.host.relativeToLatest = versionRelation(row.host.installed, row.host.latest);
  return row;
}
async function npmTool(name, bin, extra = []) {
  const dirs = (process.env.PATH ?? '').split(path.delimiter).filter(path.isAbsolute);
  const candidates = [...extra];
  for (const dir of dirs) {
    const wrapper = path.join(dir, bin + (process.platform === 'win32' ? '.cmd' : ''));
    try {
      await access(wrapper);
    } catch {
      continue;
    }
    candidates.push(path.join(dir, 'node_modules', name), path.join(dir, '../lib/node_modules', name));
  }
  for (const dir of candidates.filter((d) => d && path.isAbsolute(d))) {
    if (name === 'chrome-devtools-mcp') {
      const match = await inspectDevtoolsPackage(dir, null, extra.includes(dir) ? 'runtime' : 'PATH');
      if (match) return match;
      continue;
    }
    const pkg = await json(path.join(dir, 'package.json'), null);
    if (pkg?.name === name)
      return {
        source: dir,
        installed: pkg.version,
        presence: 'installed',
        owner: 'selected npm installation'
      };
  }
  return null;
}
const host = (name, owner, required) => ({
  name,
  owner,
  required,
  presence: 'host-managed / unknown',
  installed: null,
  latest: null
});
// A shared maintenance directory can outlive a release or a user's
// explicit selections. Bind observations to their inputs, not to the cache
// file. Do not copy paths, credentials or other environment values into keys.
const targetKey=(...values)=>digest(JSON.stringify(values));
export function inventoryBasis(ctx) {
  const env=process.env;
  const key=(...keys)=>targetKey(...keys.map(k=>env[k]));
  return {
    release:targetKey(product.name,ctx.local,process.platform,process.arch),
    runtime:targetKey(process.version,process.execPath),
    search:key('PATH','PATHEXT','LOCALAPPDATA','HOME','USERPROFILE'),
    media:key('DEVAIAYE_MEDIA_PAIR'),
    browser:key('DEVAIAYE_UPDATE_CHROME','DEVAIAYE_UPDATE_CHROME_CHANNEL','ProgramFiles','ProgramW6432','ProgramFiles(x86)'),
    devtools:key('CHROME_DEVTOOLS_MCP_PACKAGE_DIR','CODEX_HOME')
  };
}
export function reconcileInventory(section,ctx) {
  if(!Array.isArray(section?.value))return;
  const old=section.basis;
  // A full pre-binding inventory is not evidence for the active version.
  if(!old && !section.value.some(row=>row.name==='Node.js'&&row.owner==='runtime installation channel'))return;
  const key=inventoryBasis(ctx);
  const release=old?.release!==key.release;
  const runtime=old?.runtime!==key.runtime;
  const search=old?.search!==key.search;
  section.value=section.value.map(row=>{
    const name=row.name;
    const stale=release || (runtime && ['Node.js','npm'].includes(name)) ||
      (old?.media!==key.media && ['ffmpeg','ffprobe'].includes(name)) ||
      ((old?.browser!==key.browser || search) && name==='Google Chrome and built-in DevTools') ||
      ((old?.devtools!==key.devtools || search) && name==='chrome-devtools-mcp') ||
      (search && name==='npm');
    if(!stale)return row;
    section.at=0;
    // A configured host's timestamped report has its own freshness rules.
    return {name,owner:'pending selection check',required:row.required,scope:row.scope,
      ...(row.host?{host:row.host}:{}),
      installed:null,latest:null,observation:'unverified',selectionChanged:true,
      diagnostic:'Dependency selection changed. Refresh dependencies.'};
  });
  if(includesPortable(ctx.local)&&!section.value.some(row=>row.owner==='shared media pack')){
    section.at=0;
    for(const name of ['@ffmpeg/core','mediabunny','ffmpeg.wasm engine']){
      if(!section.value.some(row=>row.name===name))
        section.value.push({name,owner:'shared media pack',required:true,installed:null,latest:null,
          observation:'unverified',verification:'unverified',selectionChanged:true,
          diagnostic:'Shared media selection changed. Refresh dependencies.'});
    }
  }
}

export async function dependencies(ctx, {now = Date.now(), force = false, prior = {}, sources = {}} = {}) {
  async function observe(key, read, valid = () => true) {
    const cached = prior[key];
    if (cached?.until > now && (cached.value?.diagnostic || valid(cached.value?.latest)) && (!force || cached.value?.rateLimited)) {
      sources[key] = cached;
      return cached.value;
    }
    const value = await read();
    if (value.latest) value.upstreamObservedAt = now;
    sources[key] = {value, until: value.diagnostic ? Math.max(now + 3600000, Math.min(now + 7 * 86400000, value.retryAt || 0)) : now + 7 * 86400000};
    return value;
  }
  const available = (url, field, valid = validVersion) => observe(url, () => upstream(url, field, valid), valid);
  const runtime = path.join(ctx.root, product.runtime),
    rows = await npmRows(runtime, available);
  rows.push(...await portableRows(ctx.root, available));
  if(product.name==='DevAiAye'){
    for(const name of ['readers','mcp-v2']){
      const dir=path.join(runtime,name);
      if(!await json(path.join(dir,'package.json'),null))continue;
      for(const row of await npmRows(dir,available)){
        rows.push({...row,required:false,optionalGroup:name,owner:'project lockfile',
          presence:row.installed?'installed':'not installed',activation:'not checked'});
      }
    }
  }
  const versions = await available(
    'https://nodejs.org/dist/index.json',
    (data) =>
      data
        .find((x) => x.version.startsWith('v' + process.versions.node.split('.')[0] + '.'))
        ?.version.slice(1) ?? null
  );
  rows.push({
    name: 'Node.js',
    installed: process.versions.node,
    minimum: product.minimum,
    source: process.execPath,
    owner: 'runtime installation channel',
    ...versions
  });
  if (product.name === 'Legatus') {
    for (const [name, repo, req] of [
      ['openai', 'openai/openai-cli', true],
      ['codex-security', 'openai/codex-security', false]
    ]) {
      const file = await binary(name);
      const row = {
        name: name === 'openai' ? 'OpenAI CLI' : name,
        owner: 'selected executable on PATH',
        required: req,
        source: file,
        installed: null,
        latest: null
      };
      if (file) {
        try {
          const banner = await output(file, ['--version']);
          if (name !== 'openai' || /^openai version /i.test(banner)) row.installed = semver(banner);
          else row.diagnostic = 'Another executable named openai; official CLI version unconfirmed';
        } catch (e) {
          row.diagnostic = 'Version unavailable: ' + (e.code ?? 'unknown');
        }
        if (row.installed)
          Object.assign(
            row,
            await available('https://api.github.com/repos/' + repo + '/releases/latest', (r) =>
              semver(r.tag_name)
            )
          );
      } else {
        const pkg = name === 'codex-security' ? await npmTool('@openai/codex-security', name) : null;
        if (pkg)
          Object.assign(row, pkg, await available(packageURL('@openai/codex-security'), (p) => p.version));
        else row.presence = 'not found on PATH; other client or WSL routes may exist';
      }
      rows.push(row);
    }
    const interpreter =
      process.env.LEGATUS_UPDATE_PYTHON ||
      (await binary(process.platform === 'win32' ? 'python' : 'python3'));
    const py = {
      name: 'tiktoken',
      owner: 'selected Python environment',
      required: false,
      source: interpreter,
      installed: null,
      latest: null
    };
    if (interpreter && path.isAbsolute(interpreter) && !/\\Microsoft\\WindowsApps\\/i.test(interpreter)) {
      try {
        py.installed =
          (await output(interpreter, [
            '-I',
            '-c',
            "import importlib.metadata as m; print(next((d.version for d in m.distributions(name='tiktoken')), ''))"
          ])) || null;
        if (py.installed)
          Object.assign(py, await available('https://pypi.org/pypi/tiktoken/json', (v) => v.info.version, value => /^\d{1,8}(?:\.\d{1,8}){1,3}(?:(?:a|b|rc|\.post|\.dev)\d+)?$/.test(value ?? '')));
        else py.presence = 'absent in selected environment';
      } catch {
        py.presence = 'interpreter unavailable';
      }
    } else py.presence = 'no selected interpreter';
    rows.push(
      py,
      host('OpenAI Developers / OpenAI Platform', 'Codex plugin manager', true),
      host('OpenAI Plugin Eval', 'Codex plugin manager', false)
    );
  } else {
    const { chromeVersion, mediaUpstream } = await import(product.nativeInventory);
    const { resolveMediaTool, configuredMediaPair, installedMediaDirectory, mediaPlatform, mediaBuild } = await import(
      pathToFileURL(path.join(ctx.root, 'tools/media-toolchain.mjs'))
    );
    let feed,selection;
    if (configuredMediaPair) selection = await configuredMediaPair().catch(() => false);
    for (const name of ['ffmpeg', 'ffprobe']) {
      const row = { name, required: true, owner: 'release media toolchain', installed: null, latest: null };
      try {
        if (selection === false) {
          row.owner = 'configured external installation';
          throw Object.assign(Error('Requalify media pair'), {code:'MEDIA_PAIR_CHANGED'});
        }
        row.source = await resolveMediaTool(null, name, runtime, {pair:selection});
        if (selection) row.qualification = {owner:selection.owner,build:selection.build,
          checkedAt:selection.checkedAt,sha256:selection.tools[name].sha256};
        if (path.dirname(row.source) !== installedMediaDirectory(runtime))
          row.owner = 'configured external installation';
        row.installed = (await output(row.source, ['-version'])).split(/\r?\n/)[0].slice(0, 200);
        if (row.owner === 'release media toolchain') {
          feed ??= observe('media/' + mediaPlatform + '/' + mediaBuild.archives.map(a => a.sha256).join('-'), () => mediaUpstream(mediaPlatform, mediaBuild).catch(e => ({diagnostic:e.message, rateLimited:[403,429].includes(e.status), retryAt:e.retryAt})));
          Object.assign(row, await feed);
        } else row.availability = 'Compare through the owner of the configured external executable.';
      } catch (e) {
        row.diagnostic = e.code ?? 'version unknown';
      }
      rows.push(row);
    }
    rows.push(
      await chromeVersion(output, available),
      host('Microsoft Playwright Extension', 'selected Chrome profile', true),
      host('uBlock', 'selected browser profile', false),
      host('DevAiAye Tab Witness','selected Chrome profile',false)
    );
    const native = host('chrome-devtools-mcp', 'configured MCP host or npm installation', true);
    const detected = await configuredDevtools(process.env,ctx.root) ??
      await npmTool(native.name, native.name, [path.join(runtime, 'node_modules', native.name)]);
    Object.assign(native, detected ?? {binding:'unresolved', availability:devtoolsHelp});
    if (native.installed)
      Object.assign(native, await available(packageURL(native.name), (v) => v.version));
    rows.push(native);
  }
  const npmNames = [
    path.join(path.dirname(process.execPath), 'node_modules/npm/package.json'),
    path.join(path.dirname(process.execPath), '../lib/node_modules/npm/package.json'),
    path.join(path.dirname(process.execPath), '../share/nodejs/npm/package.json')
  ];
  const npmRow = host('npm', 'Node.js installation channel', true);
  for (const name of npmNames) {
    const pkg = await json(name, null);
    if (pkg?.name === 'npm') {
      Object.assign(
        npmRow,
        { installed: pkg.version, source: name, presence: 'installed' },
        await available(packageURL('npm'), (p) => p.version)
      );
      break;
    }
  }
  rows.push(npmRow);
  if (product.name === 'Legatus') {
    const shell = await binary('pwsh');
    const row = {
      name: 'PowerShell',
      source: shell,
      installed: null,
      latest: null,
      required: false,
      owner: 'OS package manager'
    };
    if (shell) {
      try {
        row.installed = semver(await output(shell, ['--version']));
      } catch {
        row.diagnostic = 'Cannot read PowerShell version';
      }
      Object.assign(
        row,
        await available('https://api.github.com/repos/PowerShell/PowerShell/releases/latest', (r) =>
          semver(r.tag_name)
        )
      );
    } else row.presence = 'absent on PATH';
    rows.push(row);
  }
  const supplied = (await settings(ctx)).inventory;
  if (supplied) {
    const snapshot = await json(supplied);
    if (!Array.isArray(snapshot?.components) || snapshot.components.length > 128)
      throw Error('Invalid host inventory. Expected at most 128 components.');
    const seen = new Set();
    for (const entry of snapshot.components) {
      if (!entry || typeof entry.name !== 'string') continue;
      const row = rows.find((r) => r.name === entry.name);
      if (!row || row.owner === 'project lockfile' || row.owner === 'shared media pack' || row.name === 'Node.js') continue;
      // Preserve direct observations, including a different installation or profile.
      row.host = seen.has(entry.name) ?
        {present:null, observedAt:null, installed:null, latest:null, diagnostic:'Duplicate host observation'} :
        hostObservation(entry, snapshot.observedAt, now);
      seen.add(entry.name);
    }
  }
  for (const row of rows) {
    if (validVersion(row.latest) && validVersion(row.installed))
      row.newer = compare(row.latest, row.installed) > 0;
    annotateVersions(describeDependency(row));
    if(row.name==='Google Chrome and built-in DevTools'&&row.productSource==='google-chrome'&&row.channel){
      const {browserAvailability}=await import(product.nativeInventory);
      browserAvailability(row,now);
    }
  }
  return rows;
}
