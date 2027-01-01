import path from 'node:path';
import {mediaEnvironment} from './media-paths.mjs';
import {includesPortable,checkPortableReports,bindPortable,mediaSetup,mediaFailure} from './portable.mjs';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { lstat, open, realpath, readFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { product } from './product.mjs';
import { compare, digest, isCurrentVerifier, marker } from './core.mjs';
import { at, diagnostic, fault, inspectFileIdentity, fileIdentityAdvice } from './diagnostics.mjs';
export const codeDir = fileURLToPath(new URL('.', import.meta.url));
export function cleanEnv() {
  return {
    ...mediaEnvironment(),
    ...Object.fromEntries(
      Object.entries(process.env).filter(([k]) =>
        /^(?:PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|HOME|USERPROFILE|LOCALAPPDATA|APPDATA|TEMP|TMP|TMPDIR|LANG|LC_ALL|HTTP_PROXY|HTTPS_PROXY|NO_PROXY|SSL_CERT_FILE|NODE_EXTRA_CA_CERTS|XDG_CACHE_HOME)$/i.test(
          k
        )
      )
    ),
    CI: '1',
    DEVAIAYE_UPDATE_MODE: 'manual',
    LEGATUS_UPDATE_MODE: 'manual'
  };
}
export function run(
  exe,
  args,
  { cwd, input = '', timeout = 120000, env = cleanEnv(), max = 1024 * 1024, onLine, launcher = false, probeReport } = {}
) {
  return new Promise((resolve, reject) => {
    const child = spawn(exe, args, {
      cwd,
      env: launcher ? { ...env, MANAGED_ENTRY_PROBE: '1' } : env,
      stdio: launcher ? ['pipe', 'pipe', 'pipe', 'ipc'] : ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      shell: false
    });
    let stdout = '',
      stderr = '',
      buffer = '',
      size = 0,
      failure,
      killTimer;
    const stop = (error) => {
      if (failure) return;
      failure = error;
      child.stdin.destroy();
      if (launcher && child.connected) child.disconnect();
      else child.kill('SIGKILL');
      killTimer = setTimeout(() => {
        child.kill('SIGKILL');
        child.stdout.destroy();
        child.stderr.destroy();
        clearTimeout(timer);
        reject(failure);
      }, 500);
    };
    const timer = setTimeout(
      () => stop(fault('UPDATE_TIMEOUT', 'Timed out: ' + path.basename(exe))),
      timeout
    );
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (s) => {
      if (failure) return;
      size += Buffer.byteLength(s);
      if (size > max) return stop(fault('OUTPUT_LIMIT', 'Subprocess output too large'));
      if (!onLine) {
        stdout += s;
        return;
      }
      buffer += s;
      try {
        for (let end; (end = buffer.indexOf('\n')) >= 0; ) {
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 1);
          onLine(JSON.parse(line), child.stdin);
        }
      } catch (e) {
        stop(e);
      }
    });
    child.stderr.on('data', (s) => {
      stderr = (stderr + s).slice(-4096);
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      clearTimeout(killTimer);
      reject(e);
    });
    child.stdin.on('error', () => {});
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      clearTimeout(killTimer);
      if (failure) return reject(failure);
      if (code !== 0) {
        const media = mediaFailure(probeReport, stdout);
        const reason = media?.detail ?? stderr.trim().slice(-800);
        return reject(fault('SUBPROCESS_FAILED',
          path.basename(exe) + ' exited ' + (signal ?? code) + (reason ? ': ' + reason : ''),
          { exitCode: code, ...(media && { observed: media.observed }) }));
      }
      if (onLine && buffer.trim()) reject(fault('MCP_PROTOCOL_ERROR', 'Incomplete MCP output line'));
      else resolve(stdout);
    });
    if (onLine) child.stdin.write(input);
    else child.stdin.end(input);
  });
}
async function npmScript() {
  const dirs = [
    path.dirname(process.execPath),
    ...(process.env.PATH ?? '').split(path.delimiter).filter(path.isAbsolute)
  ];
  for (const dir of dirs) {
    const paths = [
      path.join(dir, 'node_modules/npm/bin/npm-cli.js'),
      path.join(dir, '../lib/node_modules/npm/bin/npm-cli.js'),
      path.join(dir, '../share/nodejs/npm/bin/npm-cli.js')
    ];
    if (process.platform !== 'win32') paths.push(path.join(dir, 'npm'));
    for (const file of paths) {
      try {
        const p = await realpath(file);
        if (path.basename(p) === 'npm-cli.js') return p;
      } catch {
        /* another location */
      }
    }
  }
  throw Error(
    'Cannot locate npm-cli.js for the installed Node.js. Install npm using the same runtime channel.'
  );
}
export async function ci(dir, { node = process.execPath, optional = false, scripts = false } = {}) {
  const args = [
    await npmScript(),
    'ci',
    optional ? '--include=optional' : '--omit=optional',
    '--prefer-offline',
    '--no-fund',
    '--no-audit',
    '--no-progress',
    '--registry=https://registry.npmjs.org'
  ];
  if (!scripts) args.push('--ignore-scripts');
  return run(node, args, {
    cwd: dir,
    timeout: 600000,
    env: { ...cleanEnv(), PATH: path.dirname(node) + path.delimiter + (process.env.PATH ?? '') },
    max: 4 * 1024 * 1024
  });
}
async function privatePackage(from, cache, opts) {
  const {ensurePackage} = await import('./verifier-cache.mjs');
  const hash = digest(await readFile(path.join(from, 'package-lock.json')));
  const dest = path.join(cache, hash.slice(0, 32) + '-' + process.platform + '-' + process.arch);
  return ensurePackage({from, hash, dest, ci, run, ...opts});
}
export async function verifier(state) {
  const cache = path.join(state, 'libraries');
  let node = process.execPath;
  if (!isCurrentVerifier(process.versions.node)) {
    const override = process.env[product.name.toUpperCase() + '_VERIFIER_NODE'];
    if (override) {
      if (!path.isAbsolute(override)) throw Error('Verifier Node must be an absolute path');
      node = override;
    } else {
      const pkg =
        process.platform === 'darwin' && process.arch === 'arm64'
          ? 'node-bin-darwin-arm64'
          : 'node-' + (process.platform === 'win32' ? 'win' : process.platform) + '-' + process.arch;
      const dir = await privatePackage(path.join(codeDir, 'portable-node'), cache, { portable: pkg });
      node = path.join(dir, 'node_modules', pkg, 'bin', process.platform === 'win32' ? 'node.exe' : 'node');
    }
    const ver = (await run(node, ['-p', 'process.versions.node'])).trim();
    if (!isCurrentVerifier(ver))
      throw Error(
        'A compatible verifier Node is required. Set ' +
          product.name.toUpperCase() +
          '_VERIFIER_NODE to its absolute path.'
      );
  }
  return { node, libs: await privatePackage(codeDir, cache, { node }) };
}
export function initializeMessages() {
  return (
    JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-11-25',
        clientInfo: { name: 'release-check', version: '1' },
        capabilities: {}
      }
    }) + '\n'
  );
}
function identity(name, version, expectedName, expectedVersion, component) {
  const observed = {
    name: typeof name === 'string' ? name.slice(0, 100) : null,
    version: typeof version === 'string' ? version.slice(0, 100) : null
  };
  if (name !== expectedName || version !== expectedVersion)
    throw fault('ENTRY_IDENTITY_MISMATCH', 'The entry point returned a different product or version.', {
      component,
      observed
    });
  return observed;
}
function compileToolSchema(schema, compilers, runtime) {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema) || schema.type !== 'object') return null;
  const dialect = schema.$schema;
  if (dialect !== undefined && typeof dialect !== 'string') return null;
  const parsed = dialect?.match(/^https?:\/\/json-schema\.org\/(draft-07|draft\/2019-09|draft\/2020-12)\/schema#?$/);
  if (dialect !== undefined && !parsed) return null;
  const name = parsed?.[1] === 'draft-07'
    ? '07' : parsed?.[1] === 'draft/2019-09' ? '2019' : '2020';
  if (!compilers.has(name)) {
    const requireRuntime = createRequire(path.join(runtime, 'package.json'));
    const module = name === '07' ? 'ajv' : 'ajv/dist/' + name;
    const Ajv = requireRuntime(path.join(runtime, 'node_modules', module)).default;
    // The advertised tools have independent schemas. Reuse dialect setup without
    // registering tool IDs or resolving references over the network.
    compilers.set(name, new Ajv({ strict: false, addUsedSchema: false, logger: false }));
  }
  const meta = name === '07' ? 'http://json-schema.org/draft-07/schema#'
    : 'https://json-schema.org/draft/' + (name === '2019' ? '2019-09' : '2020-12') + '/schema';
  try { return compilers.get(name).compile(dialect === undefined ? schema : { ...schema, $schema: meta }); }
  catch { return null; }
}
function statusWitness(result, version, generation) {
  if (result?.isError === true) return false;
  let value = result?.structuredContent;
  if (!value) {
    const content = result?.content?.find?.(entry => entry?.type === 'text');
    try { value = JSON.parse(content?.text); } catch { return false; }
  }
  if (generation !== undefined && (value?.serverRuntime?.sdkGeneration !== generation ||
      value.serverRuntime.version !== version || value.serverRuntime.protocolFamily !== 'legacy' ||
      value.serverRuntime.node !== process.versions.node))
    throw fault('MCP_SDK_UNVERIFIED', 'The running server did not confirm the requested SDK and runtime.');
  return value?.product === product.name && value.installed === version &&
    value.clientObservation?.version === version;
}
async function checkMcp(entry, args, version, options, runtime, generation) {
  let observed, toolCount, functional = false;
  const checkStatus = compare(version, product.updateToolsSince) >= 0;
  const statusParameters = { name: product.updateTool, arguments: {} };
  const send = (stream, msg) => stream.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');
  await run(process.execPath, [entry, ...args], {
    ...options,
    input: initializeMessages(),
    onLine(reply, stdin) {
      if (reply.jsonrpc !== '2.0' || reply.error)
        throw fault('MCP_PROTOCOL_ERROR', 'MCP returned an invalid or error response');
      if (reply.id === 1 && !observed) {
        const info = reply.result?.serverInfo;
        observed = identity(info?.name, info?.version, product.mcpName, version, 'mcp');
        if (reply.result.protocolVersion !== '2025-11-25' || !reply.result.capabilities?.tools)
          throw fault(
            'MCP_PROTOCOL_ERROR',
            'MCP did not negotiate the requested protocol and tool capability'
          );
        send(stdin, { method: 'notifications/initialized' });
        send(stdin, { id: 2, method: 'tools/list', params: {} });
      } else if (reply.id === 2 && observed && toolCount === undefined) {
        const tools = reply.result?.tools;
        if (
          !Array.isArray(tools) ||
          !tools.length ||
          !tools.every((t) => typeof t?.name === 'string' && t.name.length)
        )
          throw fault('MCP_TOOLS_UNAVAILABLE', 'MCP initialized but did not return a usable tool list');
        const names = new Set(tools.map((tool) => tool.name));
        const required = [...product.baselineTools];
        if (checkStatus) required.push(product.updateTool);
        const missing = required.filter((name) => !names.has(name));
        if (names.size !== tools.length || missing.length)
          throw fault('MCP_TOOLS_UNAVAILABLE', 'Duplicate MCP names or missing required tools: ' + missing.join(', '));
        const compilers = new Map();
        let validateStatus;
        for (const tool of tools) {
          const validate = compileToolSchema(tool.inputSchema, compilers, runtime);
          if (!validate)
            throw fault('MCP_TOOLS_UNAVAILABLE', 'MCP advertised an invalid input schema for ' + tool.name.slice(0, 100));
          if (tool.name === statusParameters.name) validateStatus = validate;
        }
        if (checkStatus) {
          let compatible;
          try { compatible = validateStatus(statusParameters.arguments); }
          catch {
            throw fault('MCP_TOOLS_UNAVAILABLE', 'MCP input schema could not evaluate the qualification call for ' + statusParameters.name);
          }
          if (!compatible)
            throw fault('MCP_TOOL_INPUT_INCOMPATIBLE', 'MCP advertised a schema incompatible with the qualification call for ' + statusParameters.name);
        }
        toolCount = names.size;
        if (checkStatus) send(stdin, { id: 3, method: 'tools/call', params: statusParameters });
        else stdin.end();
      } else if (reply.id === 3 && toolCount && checkStatus && !functional) {
        if (!statusWitness(reply.result, version, generation))
          throw fault('MCP_STATUS_CALL_FAILED', 'The read-only status call did not identify this running version.');
        functional = true;
        stdin.end();
      } else if (reply.id !== undefined || typeof reply.method !== 'string')
        throw fault('MCP_PROTOCOL_ERROR', 'Unexpected MCP response during verification');
    }
  });
  if (!toolCount || checkStatus && !functional)
    throw fault('MCP_HANDSHAKE_INCOMPLETE', 'MCP exited before completing initialization and tool discovery');
  return { ...observed, toolCount, ...(generation ? { sdkGeneration:generation } : {}), statusCall: functional ? 'verified' : 'unavailable-in-this-release' };
}
// Legacy installers predate the doctor field. Check the original release's
// own guard rather than inferring compatibility from its version number.
async function checkRegistry(version, report, root, timeout) {
  const checks = report?.result?.checks;
  if (checks?.release?.evidence?.version && checks.release.evidence.version !== version)
    throw fault('ENTRY_IDENTITY_MISMATCH', 'Doctor reported a different release version.');
  if (report?.ok !== true || checks?.release?.evidence?.version !== version ||
      checks.cliEntry?.state !== 'available' || !checks.cli?.evidence?.installed)
    throw fault('CLI_RUNTIME_UNAVAILABLE', 'Doctor could not establish the installed Playwright CLI.');
  const registry = checks.attachRegistry;
  if (registry === undefined && compare(version, '0.5.48') <= 0) {
    await run(process.execPath, ['--input-type=module', '-e',
      "import {upstreamRegistryScope} from './tools/attach-collision.mjs'; await upstreamRegistryScope({root:process.cwd()})"
    ], {cwd:root, timeout});
    return { registry: 'legacy-preflight', cli: checks.cli.evidence.installed };
  }
  if (registry?.evidence?.code==='ATTACH_FILE_IDENTITY'||checks.fileIdentity && checks.fileIdentity.state!=='consistent'){
    const observed=registry?.evidence?.fileIdentity??checks.fileIdentity?.evidence;
    throw fault('RUNTIME_FILE_IDENTITY', 'Doctor could not establish consistent local file identity. Review doctor.fileIdentity and doctor.attachRegistry.', {observed});
  }
  if (registry?.state !== 'compatible' || !registry.evidence?.core ||
      registry.evidence.cli !== checks.cli.evidence.installed || registry.evidence.protocol !== 1)
    throw fault('ATTACH_REGISTRY_UNVERIFIED', 'The selected Playwright CLI cannot establish registry compatibility. Inspect doctor.attachRegistry.', {observed:registry?.evidence});
  if(checks.playwright!==undefined){
    const missing=['mcp','playwright','devaiayeMcp'].filter(key=>!['matched','mismatch'].includes(checks[key]?.state)||
      checks[key].evidence?.entry!=='present'||!checks[key].evidence?.installed);
    if(checks.playwright.evidence?.resolution!=='local'&&!missing.includes('playwright'))missing.push('playwright');
    if(missing.length)throw fault('BROWSER_COMPONENT_UNAVAILABLE','Missing or displaced direct browser dependencies. Inspect doctor.',{observed:{missing}});
  }
  return { registry: 'compatible', cli: registry.evidence.cli, core: registry.evidence.core, pin: checks.cli.state };
}

// Exercise the two entry points independently so one broken route cannot hide the other.
export async function probeEntries(dir, version, { launcher = false, timeout = 20000 } = {}) {
  const entry = (component) => path.join(dir, launcher ? 'launch.mjs' : product[component]);
  // Real clients can start from outside the installation.
  const options = { timeout, launcher, env:probeEnvironment() };
  async function observe(component, probe) {
    const phase = (launcher ? 'launcher-' : 'candidate-') + component;
    try {
      return { state: 'verified', ...(await at(phase, probe)) };
    } catch (e) {
      const failure = { state: 'failed', ...diagnostic(e) };
      if (e.code === 'SUBPROCESS_FAILED') {
        // A child can report only an exit code. Record a separate OS observation
        // if its current on-disk entry cannot be opened, without guessing who owns a handle.
        try {
          let root = dir;
          if (launcher) {
            const current = await marker(dir);
            if (!current.active) return failure;
            root = path.join(dir, 'releases', current.active);
          }
          const file = path.join(root, product[component]);
          if ((await lstat(file)).isFile()) {
            const h = await open(file, constants.O_RDONLY | constants.O_NONBLOCK);
            await h.close();
          }
        } catch (osError) {
          failure.entryReadError = diagnostic(osError);
        }
      }
      return failure;
    }
  }
  const fileIdentity=await observe('file-identity',async()=>{
    const root=launcher?path.join(dir,'releases',(await marker(dir)).active??version):dir;
    const observed=await inspectFileIdentity(path.join(root,product.meta),'verify-release');
    if(observed.state!=='consistent')throw fault('RUNTIME_FILE_IDENTITY',fileIdentityAdvice(observed),{observed});
    return {observed};
  });
  const cli = await observe('cli', async () => {
    const data = JSON.parse(
      await run(process.execPath, [entry('cli'), ...(launcher ? ['cli'] : []), 'version'], options)
    );
    return identity(data.name, data.version, product.name, version, 'cli');
  });
  const mcp = await observe('mcp', async () => {
    // Resolve the schema validator against the same candidate as the MCP.
    // A clean checkout can bootstrap a release before its own runtime exists.
    // An already working installer must not mask a missing candidate module.
    const root = launcher ? path.join(dir, 'releases', (await marker(dir)).active ?? version) : dir;
    const runtime=path.join(root,product.runtime);
    const selection=options.env.DEVAIAYE_MCP_SDK;
    const generation = product.name==='DevAiAye' && (selection==='2' || compare(version,'0.5.66')>=0 ||
      await optionalPath(path.join(runtime,'mcp-v2'))) ? Number(selection??1) : undefined;
    return checkMcp(entry('mcp'), launcher ? ['mcp'] : [], version, options, runtime, generation);
  });
  const runtime = await observe('runtime', async () => {
    const invoke = async command => JSON.parse(await run(process.execPath,
      [entry('cli'), ...(launcher ? ['cli'] : []), command], { ...options, probeReport:command }));
    const doctor = await invoke('doctor');
    const root = launcher ? path.join(dir,'releases',(await marker(dir)).active ?? version) : dir;
    const registry=await checkRegistry(version, doctor, root, timeout);
    if(includesPortable(version)){
      const sample=JSON.parse(await run(process.execPath,[mediaSetup(root),'check'],{timeout,probeReport:'media-check'}));
      registry.portableMedia=checkPortableReports(doctor?.result?.checks?.portableMedia?.evidence,sample);
      await bindPortable(root,registry.portableMedia);
    }
    return registry;
  });
  return {
    runtime, fileIdentity,
    ok: fileIdentity.state === 'verified' && cli.state === 'verified' && mcp.state === 'verified' && runtime.state === 'verified',
    expected: version,
    via: launcher ? 'managed-launcher' : 'direct-entries',
    cli,
    mcp
  };
}
function probeEnvironment(){
  const env=cleanEnv();
  if(product.name==='DevAiAye'){
    for(const key of ['DEVAIAYE_MCP_SDK','DEVAIAYE_MEDIA_PAIR','DEVAIAYE_UPDATE_DIR']){
      if(process.env[key]!==undefined)env[key]=process.env[key];
    }
  }
  return env;
}
async function optionalPath(dir){
  const stat=await lstat(dir).catch(e=>{if(e.code!=='ENOENT')throw e});
  if(!stat)return false;
  if(!stat.isDirectory()||stat.isSymbolicLink()||await realpath(dir)!==dir)
    throw fault('OPTIONAL_PATH_INVALID','Check the physical optional runtime directory before activation.');
  return true;
}
const optionalGroups={
  readers:{'@mozilla/readability':'Readability','tesseract.js':'createWorker'},
  'mcp-v2':{'@modelcontextprotocol/server':'Server','@modelcontextprotocol/core':'JSONRPCMessageSchema'}
};
// Select the feature, never copy installed modules between releases or platforms.
// Read imports in a disposable process rooted at the candidate. A cached import
// from this maintainer would conceal a broken release-local installation.
async function optionalCheck(dependencies) {
  const {createRequire}=await import('node:module');
  const {readFile,realpath}=await import('node:fs/promises');
  const {join,relative,isAbsolute,sep}=await import('node:path');
  const {pathToFileURL}=await import('node:url');
  const dir=process.cwd();
  const resolve=createRequire(join(dir,'package.json')).resolve;
  const read=async p=>JSON.parse(await readFile(p,'utf8'));
  const [pkg,lock]=await Promise.all(['package.json','package-lock.json'].map(read));
  for(const [name,key] of Object.entries(dependencies)){
    const module=join(dir,'node_modules',name);
    const record=await read(join(module,'package.json'));
    if(!record.version||record.name!==name||record.version!==pkg.dependencies[name]||
       record.version!==lock.packages[''].dependencies[name]||record.version!==lock.packages['node_modules/'+name].version||
       await realpath(module)!==module)throw Error('Optional package mismatch');
    const entry=await realpath(resolve(name));
    const distance=relative(module,entry);
    if(isAbsolute(distance)||distance.split(sep)[0]==='..')throw Error('Displaced optional entry');
    const api=await import(pathToFileURL(entry).href);
    const value=api[key]??api.default?.[key];
    if(key==='JSONRPCMessageSchema'?typeof value?.parse!=='function':typeof value!=='function')
      throw Error('Optional API not available');
  }
}
export async function qualifyOptions(dir, {previous,install=false}={}){
  const kept=[];
  if(product.name!=='DevAiAye')return kept;
  for(const [group,modules] of Object.entries(optionalGroups)){
    const relative=path.join(product.runtime,group);
    const candidate=path.join(dir,relative);
    const required=group==='mcp-v2'&&process.env.DEVAIAYE_MCP_SDK==='2';
    const requested=required||!!previous&&await optionalPath(path.join(previous,relative,'node_modules'));
    const available=await optionalPath(candidate);
    const present=available&&await optionalPath(path.join(candidate,'node_modules'));
    if(!requested&&!present)continue;
    if(!available||!install&&!present)
      throw fault('OPTIONAL_GROUP_MISSING','Restore the requested '+group+' installation before switching.');
    if(install)await at('install-'+group,()=>ci(candidate,{optional:true}));
    await at('import-'+group,()=>run(process.execPath,['--input-type=module','-e',
      'await ('+optionalCheck.toString()+')('+JSON.stringify(modules)+')'],{cwd:candidate,timeout:30000}));
    kept.push(group);
  }
  return kept;
}
export async function qualify(dir, version, { install = false, previous } = {}) {
  if (install) {
    await at('install-private-runtime', () =>
      ci(path.join(dir, product.runtime), {
        optional: product.name === 'DevAiAye',
        scripts: product.name === 'DevAiAye'
      })
    );
    if (product.name === 'DevAiAye')
      await at('prepare-media', () =>
        run(process.execPath, [path.join(dir, 'tools/setup-media-tools.mjs')], {
          cwd: dir, env:probeEnvironment(),
          timeout: 600000
        })
      );
  }
  const invoke = (entry, args, opts = {}) =>
    run(process.execPath, [path.join(dir, entry), ...args], { cwd: dir, ...opts });
  const groups=await at('qualify-optional-runtime',()=>qualifyOptions(dir,{previous,install}));
  const health = await probeEntries(dir, version);
  if (!health.ok)
    throw fault('CANDIDATE_ENTRY_FAILED', 'Candidate CLI, MCP or runtime qualification failed.', { health });
  if(groups.includes('mcp-v2')){
    const other=health.mcp.sdkGeneration===2?1:2;
    await at('qualify-alternate-server',()=>checkMcp(path.join(dir,product.mcp),[],version,
      {cwd:dir,timeout:30000,env:{...probeEnvironment(),DEVAIAYE_MCP_SDK:String(other)}},
      path.join(dir,product.runtime),other));
  }
  if(groups.length)health.optionalGroups=groups;
  await at('qualify-product-runtime', async () => {
    const catalog = JSON.parse(await invoke(product.cli, ['catalog']));
    if (catalog?.ok !== true || !catalog.result?.coverage?.total || catalog.result.kind !== 'function-index')
      throw Error('Candidate catalogue unavailable');
  });
  return health;
}
