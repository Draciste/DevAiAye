import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import {
  mkdtemp,
  mkdir,
  writeFile,
  rm,
  readdir,
  realpath,
  readFile,
  copyFile,
  symlink,
  chmod
} from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { schedule } from './schedule.mjs';
import { product } from './product.mjs';
import { activate, autoEligible, contract, rollback, verifySelection } from './managed.mjs';
import { codeDir, probeEntries, qualify, run } from './process.mjs';
import { pathToFileURL } from 'node:url';
import { windowsReplacementEvidence, withCleanup } from './diagnostics.mjs';
import { announcement, execute, needsRefresh, parse, refresh, status } from './cli.mjs';
import { cachedStatus, publish } from './notice.mjs';
import { claim, notificationStatus, productOffer } from './decisions.mjs';
import {
  atomic,
  compare,
  context,
  day,
  digest,
  isCurrentVerifier,
  json,
  lock,
  marker,
  readRelease,
  settings,
  source
} from './core.mjs';
import { archivePath, boundStatement, extract } from './verify.mjs';

async function temp(t) {
  const dir = await realpath(await mkdtemp(path.join(os.tmpdir(), 'release maintenance ü ')));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
test('passive update status identifies an absent local lock owner without removing its lock',async t=>{
  const home=await temp(t);
  const probe=spawnSync(process.execPath,['-p','process.pid'],{encoding:'utf8',windowsHide:true,timeout:10000});
  assert.ifError(probe.error);
  assert.equal(probe.status,0,probe.stderr);
  const owner={pid:Number(probe.stdout.trim()),host:os.hostname(),since:new Date(0).toISOString()};
  const file=path.join(home,'update.lock');
  await writeFile(file,JSON.stringify(owner));
  const ctx=await context(source);
  const observed=await status({...ctx,stateDir:home});
  assert.equal(observed.maintenanceOwner?.state,'pid-absent');
  assert.equal(observed.passiveCheckBlock,'maintenance-lock');
  assert.match(announcement(observed),/local PID is absent/);
  await assert.rejects(lock(home,()=>assert.fail('stale lock admitted a writer')),{code:'UPDATE_LOCKED'});
  const foreign={...owner,host:'remote-host.fixture'};
  await writeFile(file,JSON.stringify(foreign));
  assert.equal((await status({...ctx,stateDir:home})).maintenanceOwner?.state,'unverified');
  assert.deepEqual(JSON.parse(await readFile(file,'utf8')),foreign);
});
test('an unresolved lock cannot be hidden by a cached success, null or PID reuse', async t => {
  const dir = await temp(t);
  const ctx = { stateDir: dir, root: dir, local: '0.3.9', managed: null, ownership: 'git' };
  const file = path.join(dir, 'update.lock');
  const observed = Date.now() - 3 * day;
  const cache = { release: { value: { version: ctx.local }, at: observed } };
  for (const [body, state] of [
    ['null', 'unverified'], ['false', 'unverified'], ['{', 'unverified'],
    [JSON.stringify({ host: 'elsewhere.invalid', pid: process.pid, since: new Date().toISOString() }), 'unverified'],
    [JSON.stringify({ host: os.hostname(), pid: process.pid, since: new Date().toISOString() }), 'pid-present']
  ]) {
    await writeFile(file, body);
    const result = await status(ctx, cache);
    assert.equal(result.maintenanceOwner.state, state);
    assert.equal(result.available, 'current');
    assert.equal(result.passiveCheckBlock, 'maintenance-lock');
    assert.equal(result.passiveRefreshEligible, false);
    assert(result.releaseAgeMs >= 3 * day);
    assert.equal(await readFile(file, 'utf8'), body);
  }
  await rm(file);
  assert.equal((await status(ctx, cache)).maintenanceLock, null);
  if (process.platform === 'win32' && /^[A-Za-z0-9._-]+$/.test(os.hostname())) {
    const owner = { host: os.hostname().toUpperCase(), pid: process.pid, since: new Date().toISOString() };
    await writeFile(file, JSON.stringify(owner));
    assert.equal((await status(ctx, cache)).maintenanceOwner.state, 'pid-present');
    await assert.rejects(lock(dir, () => assert.fail('same PID bypassed the writer')),
      e => e.code === 'UPDATE_LOCKED' && e.ownerObservation.state === 'pid-present');
  }
});
const reported = (version) => ({
  tag_name: 'v' + version,
  id: 42,
  draft: false,
  prerelease: false,
  immutable: true,
  html_url: 'https://github.com/' + product.repo + '/releases/tag/v' + version
});
test('default notify, checkout status is offline and refresh only changes its private cache', async (t) => {
  const dir = await temp(t),
    ctx = { stateDir: dir, root: dir, local: '0.3.9', managed: null, ownership: 'git' };
  assert.equal((await settings(ctx)).mode, 'notify');
  assert.equal((await status(ctx)).available, 'unknown');
  assert.deepEqual(await readdir(dir), []);
  let calls = 0,
    packages = 0;
  const opts = {
    now: day,
    fetchRelease: async (_url, { etag }) => {
      calls++;
      return etag ? { status: 304 } : { status: 200, etag: '"a"', bytes: JSON.stringify(reported('0.3.10')) };
    },
    inventory: async () => {
      packages++;
      return [];
    }
  };
  let c = await refresh(ctx, opts);
  assert.match(announcement(await status(ctx, c)), /0\.3\.10 is available/);
  assert.equal(needsRefresh(c, day + 10), false);
  c = await refresh(ctx, { ...opts, now: 2 * day + 1 });
  assert.equal(calls, 2);
  assert.equal(packages, 1);
  assert.equal(c.release.value.version, '0.3.10');
  c = await refresh(ctx, {
    ...opts,
    scope: 'product',
    force: true,
    now: 3 * day,
    fetchRelease: async () => {
      throw Object.assign(Error('limited'), { status: 429, retryAt: 4 * day });
    }
  });
  assert.equal(c.release.value.version, '0.3.10');
  assert.equal(c.release.error, 'limited');
  c = await refresh(ctx, { ...opts, scope: 'product', force: true, now: 3 * day + 1 });
  assert.equal(calls, 2);
  assert.deepEqual(await readdir(dir), ['cache.json']);
});
test('an unbacked 304 is retried and bad status never becomes current', async (t) => {
  const dir = await temp(t);
  const ctx = { stateDir: dir };
  let calls = 0;
  const cache = await refresh(ctx, {
    scope: 'product',
    fetchRelease: async () =>
      ++calls === 1 ? { status: 304 } : { status: 200, bytes: JSON.stringify(reported('1.0.0')) }
  });
  assert.equal(calls, 2);
  assert.equal(cache.release.value.version, '1.0.0');
  assert.throws(() => readRelease({ ...reported('1.0.0'), prerelease: true }));
  assert.throws(() => readRelease({ ...reported('1.0.0'), html_url: 'https://example.com/' }));
});
test('strict versions, compatibility and update options', () => {
  assert(compare('0.3.100', '0.3.20') > 0);
  assert(autoEligible('0.3.20', '0.3.100'));
  assert(!autoEligible('0.3.20', '0.4.0'));
  assert(!autoEligible('1.4.4', '2.0.0'));
  assert(autoEligible('1.4.4', '1.5.0'));
  for (const a of [
    ['apply', '--version', '01.1.0'],
    ['rollback', '--fresh'],
    ['configure', '--mode', 'always'],
    ['configure', '--unpin', '--pin', '1.0.0']
  ])
    assert.throws(() => parse(a));
  assert.equal(isCurrentVerifier('22.0.0'), false);
  assert.equal(isCurrentVerifier('22.22.2'), true);
  assert.equal(isCurrentVerifier('23.0.0'), false);
});
test('scheduler templates carry the selected installation through native quoting', () => {
  const ctx = { root: path.join(os.tmpdir(), 'x & $A %i'), managed: null };
  const win = schedule(ctx, 'win32'),
    mac = schedule(ctx, 'darwin'),
    linux = schedule(ctx, 'linux');
  assert.match(win.actionArguments, /^".*" tick$/);
  assert.equal(win.arguments.at(-1), 'tick');
  assert.match(Object.values(mac.files)[0], /x &amp; \$A %i/);
  assert.match(Object.values(linux.files)[0], /x & \$\$A %%i/);
  assert.throws(() => schedule({ root: 'broken\npath' }, 'linux'));
});
test('a retained client distinguishes a selected newer release from an outstanding update', () => {
  const state = { available: 'newer', installed: '1.0.0', active: '1.0.1', latest: '1.0.1' };
  assert.match(announcement(state), /launcher selects 1\.0\.1/);
  assert.doesNotMatch(announcement(state), /is available/);
  assert.match(announcement({ ...state, latest: '1.0.2' }), /1\.0\.2 is available \(installed 1\.0\.1\)/);
});
test('one writer, thrown errors release its lock', async (t) => {
  const dir = await temp(t);
  await assert.rejects(
    lock(dir, async () => {
      await assert.rejects(
        lock(dir, async () => {}),
        { code: 'UPDATE_LOCKED' }
      );
      throw Error('interrupted');
    }),
    /interrupted/
  );
  assert.equal(await lock(dir, async () => 17), 17);
});
test('signed identity includes exact repository, tag object, release and named asset', () => {
  const r = { tag: 'v1.0.0', id: 42 },
    pkg = 'pkg:github/' + product.repo + '@v1.0.0',
    sha = 'a'.repeat(40),
    file = 'b'.repeat(64);
  const statement = {
    _type: 'https://in-toto.io/Statement/v1',
    predicateType: 'https://in-toto.io/attestation/release/v0.2',
    predicate: { repository: product.repo, repositoryId: product.id, databaseId: 42, tag: r.tag, purl: pkg },
    subject: [
      { uri: pkg, digest: { sha1: sha } },
      { name: 'archive', digest: { sha256: file } }
    ]
  };
  boundStatement(statement, r, sha, { archive: file });
  for (const bad of [{ repository: 'other' }, { databaseId: 43 }, { repositoryId: 2 }, { tag: 'v1.0.1' }])
    assert.throws(() =>
      boundStatement({ ...statement, predicate: { ...statement.predicate, ...bad } }, r, sha, {
        archive: file
      })
    );
  assert.throws(() => boundStatement(statement, r, sha, { archive: 'c'.repeat(64) }));
  assert.throws(() =>
    boundStatement({ ...statement, subject: [...statement.subject, statement.subject[1]] }, r, sha, {
      archive: file
    })
  );
});
test('the shipped verifier trust root retains its pinned bytes', async () => {
  assert.equal(
    digest(await readFile(path.join(codeDir, 'github-root.json'))),
    '98cba97be9075bc98b2322de3de85fbd1b70ec7392991dfd2f53d215bede1a8d'
  );
});
test('ZIP inventory enforces completeness, byte digest, directory aliases, bounds and platform paths', async (t) => {
  const dir = await temp(t);
  for (const n of ['../foo', 'a\\b', 'con.txt', 'a.', './b', 'X:/a', 'file:stream', 'a//b'])
    assert.throws(() => archivePath(n));
  const mb = Buffer.from(JSON.stringify({ files: { 'doc/guide': digest('text') } }));
  const row = (name, data) => ({
    fileName: name,
    bytes: Buffer.from(data),
    uncompressedSize: Buffer.byteLength(data),
    externalFileAttributes: 0,
    isEncrypted: () => false
  });
  const m = row('RELEASE-BUILD.json', mb),
    good = row('doc/guide', 'text');
  const lib = (entries) => ({
    fromBufferPromise: async () => ({
      entryCount: entries.length,
      eachEntry: () => entries,
      close() {},
      openReadStreamPromise: async (entry) => [entry.bytes]
    })
  });
  const run = async (entries, b = mb) =>
    extract(Buffer.alloc(0), b, await mkdtemp(path.join(dir, 'zip-')), lib(entries));
  await run([good, m]);
  await assert.rejects(run([m]), /Incomplete/);
  await assert.rejects(run([good, good, m]), /Duplicate/);
  await assert.rejects(run([row('doc/guide', 'Text'), m]), /mismatch/);
  await assert.rejects(run([{ ...good, externalFileAttributes: 0xa000 << 16 }, m]), /unsupported/);
  await assert.rejects(run([{ ...good, uncompressedSize: 34 * 1024 * 1024 }, m]), /oversized/);
  await assert.rejects(
    run([], Buffer.from(JSON.stringify({ files: { 'Doc/a': digest('1'), 'doc/b': digest('2') } }))),
    /collision/
  );
});
async function fixtureHome(t) {
  const home = await temp(t);
  await mkdir(path.join(home, 'releases'));
  const boot = path.join(home, 'bootstrap');
  await mkdir(boot);
  for (const f of ['core.mjs', 'product.mjs', 'diagnostics.mjs', 'portable.mjs', 'media-paths.mjs'])
    await copyFile(path.join(codeDir, f), path.join(boot, f));
  await copyFile(path.join(codeDir, 'launch.mjs'), path.join(home, 'launch.mjs'));
  await atomic(path.join(home, 'managed.json'), {
    schema: 1,
    repository: product.repo,
    active: null,
    previous: null
  });
  return home;
}
function fixtureStage(failure, failingVersion='0.3.2', schemas = {}) {
  return async (v, d) => {
    const broken = v === failingVersion ? failure : null;
    const files = {
        [product.meta]: JSON.stringify({ name: product.name, version: v, sessionOriginsVersion: 1 }),
        [product.updater + '/cli.mjs']: '// Candidate has a maintenance manager.\n',
        [product.cli]:
          'const reply=process.argv[2]==="catalog"?{ok:true,result:{kind:"function-index",coverage:{total:1}}}:process.argv[2]==="doctor"?'+JSON.stringify({ok:true,result:{checks:{
            release:{evidence:{version:broken==='doctor'?'0.1.0':v}},cliEntry:{state:'available'},cli:{state:'matched',evidence:{installed:'0.1.26'}},
            attachRegistry:{state:broken==='runtime'?'unsupported':'compatible',evidence:{protocol:1,cli:'0.1.26',core:'1.66.0'}}}}})+
          ':'+
          JSON.stringify({ name: product.name, version: broken === 'cli' ? '0.1.0' : v }) +
          ';console.log(JSON.stringify(reply));',
        [product.mcp]: [
          "import { createInterface } from 'node:readline';",
          "import { writeFileSync } from 'node:fs';",
          "import { fileURLToPath } from 'node:url';",
          'const fail = process.env.MANAGED_ENTRY_PROBE ? ' + JSON.stringify(broken ?? null) + ' : null;',
          'const name = ' + JSON.stringify(product.mcpName) + ', version = ' + JSON.stringify(v) + ';',
          'const reply = (id, result) => console.log(JSON.stringify({jsonrpc:"2.0", id, result}));',
          'let ready = false;',
          'for await (const line of createInterface({input:process.stdin})) {',
          '  const {id, method, params} = JSON.parse(line);',
          '  if (fail === "hang") { writeFileSync(fileURLToPath(import.meta.url) + ".pid", String(process.pid)); setInterval(() => {}, 60000); continue; }',
          '  if (method === "initialize") reply(id, {protocolVersion:"2025-11-25", capabilities:{tools:{}}, serverInfo:{name, version: fail === "mcp" ? "0.1.0" : version}});',
          '  if (method === "notifications/initialized") ready = true;',
          '  const names = ' + JSON.stringify([...product.baselineTools, product.updateTool]) + ';',
          '  if (fail === "substitute") names[0] = "local_test";',
          '  if (fail === "duplicate") names[0] = names[1];',
          '  const schemas = ' + JSON.stringify(schemas) + ';',
          '  if (method === "tools/list") reply(id, {tools: ready && fail !== "tools" ? names.map(name => ({name, inputSchema: fail === "schema" ? [] : fail === "nested-schema" ? {type:"object",properties:{label:{type:"string",minLength:-1}}} : schemas[name] ?? {type:"object"}})) : []});',
          '  if (method === "tools/call") {',
          '    if (Object.keys(schemas).length) writeFileSync(fileURLToPath(import.meta.url) + ".call", JSON.stringify(params));',
          '    reply(id, {isError: fail === "call", content: [], structuredContent: {product:' + JSON.stringify(product.name) + ',installed:version,clientObservation:{version}}});',
          '  }',
          '}'
        ].join('\n'),
        [product.updater + '/contract.json']: JSON.stringify({ ...contract, state: v === '0.3.4' ? 999 : 1 })
      },
      hashes = {};
    for (const [n, b] of Object.entries(files)) {
      const f = path.join(d, n);
      await mkdir(path.dirname(f), { recursive: true });
      await writeFile(f, b);
      hashes[n] = digest(b);
    }
    // The test MCP is synthetic. Schema compilation uses the pinned Ajv at the
    // candidate path, just as a real freshly staged runtime does.
    const modules = path.join(d, product.runtime, 'node_modules');
    await mkdir(modules, { recursive: true });
    if (broken !== 'missing-validator') {
      await symlink(path.join(source, product.runtime, 'node_modules', 'ajv'), path.join(modules, 'ajv'),
        process.platform === 'win32' ? 'junction' : 'dir');
    }
    const commit = 'a'.repeat(40),
      text = JSON.stringify({
        schema: 1,
        repository: product.repo,
        version: v,
        tag: 'v' + v,
        commit,
        files: hashes
      });
    await writeFile(path.join(d, 'RELEASE-BUILD.json'), text);
    return { version: v, commit, manifestSha256: digest(text) };
  };
}
const goodSmoke = async () => {};
test('qualified selection, failed candidate, compatibility, dirty files and rollback hold', async (t) => {
  const home = await fixtureHome(t),
    base = path.join(home, 'releases'),
    stage = fixtureStage();
  let installedAgain;
  const smoke = async (_dir, v, opts) => {
    installedAgain = opts?.install;
    if (v === '0.3.3') throw Error('MCP qualification failed');
  };
  await activate(home, '0.3.1', { initial: true, stage, smoke });
  assert.equal((await activate(home, '0.3.2', { auto: true, stage, smoke })).previous, '0.3.1');
  await assert.rejects(activate(home, '0.3.3', { stage, smoke }), /qualification/);
  assert.equal((await activate(home, '0.3.4', { auto: true, stage, smoke })).state, 'incompatible-contract');
  assert.equal((await marker(home)).active, '0.3.2');
  await rollback(home, { smoke });
  assert.equal((await marker(home)).active, '0.3.1');
  assert.equal((await activate(home, '0.3.2', { auto: true, stage, smoke })).state, 'review-required');
  await activate(home, '0.3.2', { stage, smoke });
  assert.equal(installedAgain, false);
  await writeFile(path.join(base, '0.3.2', product.meta), 'local changes');
  await assert.rejects(activate(home, '0.3.3', { stage, smoke }), /Local change/);
  assert.equal(await readFile(path.join(base, '0.3.2', product.meta), 'utf8'), 'local changes');
});
const journalAt = (home) => path.join(home, 'maintenance', 'last-installation.json');
const seed = (home, stage) => activate(home, '0.3.1', { stage, smoke: goodSmoke, initial: true });

test('candidate status is readable before an initial selection and reports the actual selection afterward', async (t) => {
  const home = await fixtureHome(t);
  const version = product.updateToolsSince;
  const dir = path.join(home, 'releases', version);
  await mkdir(dir);
  await fixtureStage()(version, dir);
  await assert.rejects(context(dir), /Managed path mismatch/);
  const pending = await cachedStatus(dir, undefined, version);
  assert.equal(pending.installed, version);
  assert.equal(pending.clientObservation.version, version);
  assert.equal(pending.clientObservation.selection, 'no-active-release');
  assert.equal(pending.active, null);
  assert.equal((await marker(home)).active, null);
  await assert.rejects(cachedStatus(dir, path.join(home, 'bootstrap'), version));
  await seed(home, fixtureStage());
  const unselected = await cachedStatus(dir, undefined, version);
  assert.equal(unselected.clientObservation.selection, 'using-other-version');
  assert.equal(unselected.active, '0.3.1');
});

test('MCP probes use the selected validator even when the installer runtime is absent or misleading', async (t) => {
  const box = await temp(t);
  const updater = path.join(box, 'fresh unpack', product.updater);
  await mkdir(updater, { recursive: true });
  for (const name of ['process.mjs','core.mjs','product.mjs','diagnostics.mjs','portable.mjs', 'media-paths.mjs']) {
    await copyFile(path.join(codeDir, name), path.join(updater, name));
  }
  const empty = await import(pathToFileURL(path.join(updater, 'process.mjs')).href);
  const home = await fixtureHome(t);
  const stage = fixtureStage();
  const version = product.updateToolsSince;
  await seed(home, stage);
  const dir = path.join(home, 'releases', version);
  const candidate = await activate(home, version, {
    stage, smoke: (folder, v) => empty.qualify(folder, v), probe: empty.probeEntries
  });
  assert.equal(candidate.health.mcp.statusCall, 'verified');
  assert.equal(candidate.health.selected, version);
  assert.equal((await empty.probeEntries(dir, version)).mcp.statusCall, 'verified');
  await assert.rejects(readdir(path.join(box, 'fresh unpack', product.runtime)), {code:'ENOENT'});
  // The inverse. The current implementation has Ajv, but the selected
  // installation lacks it. Neither this manager nor a parent may supply it.
  const broken = path.join(box, 'no validator');
  await fixtureStage('missing-validator', version)(version, broken);
  for (const probe of [probeEntries, empty.probeEntries]) {
    const proof = await probe(broken, version);
    assert.equal(proof.ok, false);
    assert.equal(proof.cli.state, 'verified');
    assert.equal(proof.runtime.state, 'verified');
    assert.equal(proof.mcp.state, 'failed');
    assert.equal(proof.mcp.code, 'MODULE_NOT_FOUND');
    assert.ok(proof.mcp.error.includes(path.join(broken, product.runtime, 'node_modules', 'ajv')));
    await assert.rejects(readFile(path.join(broken, product.mcp + '.call')), {code:'ENOENT'});
  }
  assert.equal((await marker(home)).active, version);
});
test('the legacy bootstrap can qualify an update with the release-local schema validator', async (t) => {
  const home = await fixtureHome(t);
  const version = product.updateToolsSince;
  const bootstrap = path.join(home, 'bootstrap', 'process.mjs');
  await copyFile(path.join(codeDir, 'process.mjs'), bootstrap);
  const legacy = await import(pathToFileURL(bootstrap).href);
  const stage = fixtureStage();
  await seed(home, stage);
  const change = await activate(home, version, {
    stage, smoke: (dir, v) => legacy.qualify(dir, v), probe: legacy.probeEntries
  });
  assert.equal(change.previous, '0.3.1');
  assert.equal(change.health.mcp.statusCall, 'verified');
  const restored = await rollback(home, { smoke: legacy.qualify, probe: legacy.probeEntries });
  assert.equal(restored.version, '0.3.1');
  assert.equal(restored.health.mcp.statusCall, 'unavailable-in-this-release');
});

test('external apply requires an absolute managed home with an active release', async (t) => {
  const home = await fixtureHome(t);
  await assert.rejects(execute(['apply', '--to', 'relative-home']), /absolute managed installation/);
  await assert.rejects(execute(['apply', '--to', home]), { code: 'NO_ACTIVE_RELEASE' });
  assert.equal((await marker(home)).active, null);
});

test('candidate qualification rejects a bad MCP schema before calling the tool or selecting the release', async (t) => {
  const version = product.updateToolsSince;
  for (const [label, schemas, tool, code] of [
    ['required argument', {
      [product.updateTool]: { type: 'object', properties: { flag: { type: 'boolean' } }, required: ['flag'] }
    }, product.updateTool, 'MCP_TOOL_INPUT_INCOMPATIBLE'],
    ['missing definition in a baseline tool', {
      [product.baselineTools[0]]: { type: 'object', properties: { label: { $ref: '#/$defs/missing' } } }
    }, product.baselineTools[0], 'MCP_TOOLS_UNAVAILABLE'],
    ['reference to a different tool', {
      [product.baselineTools[0]]: { type: 'object', $id: 'https://example.invalid/baseline' },
      [product.updateTool]: { type: 'object', $ref: 'https://example.invalid/baseline' }
    }, product.updateTool, 'MCP_TOOLS_UNAVAILABLE']
  ]) {
    await t.test(label, async (t) => {
      const home = await fixtureHome(t);
      await seed(home, fixtureStage());
      const stage = fixtureStage(null, version, schemas);
      await assert.rejects(activate(home, version, { stage, smoke: (dir, v) => qualify(dir, v) }), (e) => {
        assert.equal(e.code, 'CANDIDATE_ENTRY_FAILED');
        assert.equal(e.health.cli.state, 'verified');
        assert.equal(e.health.mcp.code, code);
        assert.ok(e.health.mcp.error.includes(tool));
        return true;
      });
      assert.equal((await marker(home)).active, '0.3.1');
      await assert.rejects(readFile(path.join(home, 'releases', version, product.mcp + '.call')), { code: 'ENOENT' });
    });
  }
});

test('MCP qualification sends the same arguments that a compatible schema accepts', async (t) => {
  const version = product.updateToolsSince;
  for (const dialect of [undefined, 'http://json-schema.org/draft-07/schema#',
    'https://json-schema.org/draft/2019-09/schema', 'https://json-schema.org/draft/2020-12/schema#']) {
    await t.test(dialect ?? 'default dialect', async (t) => {
      const dir = await temp(t);
      const sharedId = 'https://example.invalid/tool';
      const stage = fixtureStage(null, version, {
        [product.baselineTools[0]]: { type: 'object', $schema: dialect, $id: sharedId },
        [product.updateTool]: {
          type: 'object', $schema: dialect, $id: sharedId,
          definitions: { empty: { type: 'object', additionalProperties: false } },
          allOf: [{ $ref: '#/definitions/empty' }]
        }
      });
      await stage(version, dir);
      const health = await probeEntries(dir, version);
      assert.equal(health.mcp.statusCall, 'verified', JSON.stringify(health));
      assert.deepEqual(await json(path.join(dir, product.mcp + '.call')), {
        name: product.updateTool, arguments: {}
      });
    });
  }
});

test('new launcher clients distinguish broken CLI, stale MCP and missing advertised tools; restoration is tested', async (t) => {
  for (const [failure, component, code] of [
    ['doctor', 'runtime', 'ENTRY_IDENTITY_MISMATCH'],
    ['cli', 'cli', 'ENTRY_IDENTITY_MISMATCH'],
    ['mcp', 'mcp', 'ENTRY_IDENTITY_MISMATCH'],
    ['tools', 'mcp', 'MCP_TOOLS_UNAVAILABLE'],
    ['substitute', 'mcp', 'MCP_TOOLS_UNAVAILABLE'],
    ['duplicate', 'mcp', 'MCP_TOOLS_UNAVAILABLE'],
    ['schema', 'mcp', 'MCP_TOOLS_UNAVAILABLE'],
    ['nested-schema', 'mcp', 'MCP_TOOLS_UNAVAILABLE'],
    ['call', 'mcp', 'MCP_STATUS_CALL_FAILED']
  ]) {
    const home = await fixtureHome(t),
      stage = fixtureStage(failure,product.updateToolsSince);
    await seed(home, stage);
    await assert.rejects(activate(home, product.updateToolsSince, { stage, smoke: goodSmoke }), (e) => {
      assert.equal(e.code, 'ACTIVE_ENTRY_FAILED');
      assert.equal(e.health[component].code, code);
      assert.equal(e.health[component === 'cli' ? 'mcp' : 'cli'].state, 'verified');
      assert.equal(e.recovery.state, 'previous-verified');
      assert.equal(e.selection.active, '0.3.1');
      return true;
    });
    const journal = await json(journalAt(home));
    assert.equal(journal.state, 'failed');
    assert.equal(journal.failure.recovery.health.mcp.toolCount, product.baselineTools.length + 1);
    const check = await execute(['verify', '--to', home, '--expect', product.updateToolsSince]);
    assert.equal(check.ok, false);
    assert.equal(check.selected, '0.3.1');
    assert.equal(check.cli.observed.version, '0.3.1');
    assert.equal(check.mcp.observed.version, '0.3.1');
    assert.deepEqual(await json(journalAt(home)), journal);
  }
});
test('an unsuccessful first activation can be retried; a read-only staged source can still run', async (t) => {
  const home = await fixtureHome(t);
  const stage = fixtureStage('mcp');
  await assert.rejects(
    activate(home, '0.3.2', { initial: true, stage, smoke: goodSmoke }),
    (e) => e.recovery?.state === 'initial-selection-cleared' && e.selection.active === null
  );
  assert.equal((await execute(['verify', '--to', home])).state, 'no-active-release');
  const file = path.join(home, 'releases', '0.3.2', product.cli);
  await chmod(file, 0o444);
  try {
    await seed(home, stage);
    assert.equal((await verifySelection(home, '0.3.1')).ok, true);
    const direct = await probeEntries(path.join(home, 'releases', '0.3.2'), '0.3.2');
    assert(direct.ok);
  } finally {
    await chmod(file, 0o644);
  }
});
test('read-only selection preserves the old version and evidence, then retries cleanly', async (t) => {
  const home = await fixtureHome(t),
    stage = fixtureStage(),
    file = path.join(home, 'managed.json');
  await seed(home, stage);
  await chmod(file, 0o444);
  try {
    await assert.rejects(activate(home, '0.3.2', { stage, smoke: goodSmoke }), (e) => {
      assert.equal(e.phase, 'select-release');
      assert.equal(e.code, 'READ_ONLY_COMPONENT');
      assert.equal(e.path, file);
      assert.equal(e.selection.active, '0.3.1');
      return true;
    });
    assert.equal((await execute(['verify', '--to', home])).ok, true);
  } finally {
    await chmod(file, 0o644);
  }
  assert.equal((await activate(home, '0.3.2', { stage, smoke: goodSmoke })).health.ok, true);
});
test('a blocked hold change restores the prior policy as well as the release selection', async (t) => {
  const home = await fixtureHome(t),
    stage = fixtureStage(),
    file = path.join(home, 'managed.json');
  await seed(home, stage);
  await activate(home, '0.3.2', { stage, smoke: goodSmoke });
  await rollback(home, { smoke: goodSmoke });
  const root = path.join(home, 'releases', '0.3.1');
  await execute(['configure', '--pin', '0.3.1'], root, home);
  await chmod(file, 0o444);
  try {
    await assert.rejects(
      execute(['configure', '--unpin', '--mode', 'auto'], root, home),
      (e) => e.phase === 'release-rollback-hold' && e.recovery?.state === 'previous-policy-restored'
    );
    const actual = await execute(['status'], root, home);
    assert.equal(actual.mode, 'notify');
    assert.equal(actual.pin, '0.3.1');
    assert.equal(actual.rollbackHold, true);
  } finally {
    await chmod(file, 0o644);
  }
});
test('a verification failure with a blocked rollback reports the actual selected version', async (t) => {
  const home = await fixtureHome(t),
    stage = fixtureStage('mcp'),
    file = path.join(home, 'managed.json');
  await seed(home, stage);
  const blockRestoration = async (...args) => {
    const result = await probeEntries(...args);
    await chmod(file, 0o444);
    return result;
  };
  try {
    await assert.rejects(
      activate(home, '0.3.2', { stage, smoke: goodSmoke, probe: blockRestoration }),
      (e) => {
        assert.equal(e.recovery.state, 'recovery-unverified');
        assert.equal(e.recovery.diagnostic.phase, 'restore-selection');
        assert.equal(e.selection.active, '0.3.2');
        return true;
      }
    );
    assert.equal((await verifySelection(home, '0.3.2')).ok, false);
  } finally {
    await chmod(file, 0o644);
  }
  assert.equal((await rollback(home, { smoke: goodSmoke })).health.ok, true);
});
test('a writer exiting between selection and verification leaves a pending receipt and usable offline diagnostics', async (t) => {
  const home = await fixtureHome(t),
    stage = fixtureStage();
  await seed(home, stage);
  await activate(home, '0.3.2', { stage, smoke: goodSmoke });
  await rollback(home, { smoke: goodSmoke });
  const sub = [
    'const [home, managed, core, lockDir] = process.argv.slice(1);',
    'const {activate} = await import(managed); const {lock} = await import(core);',
    'await lock(lockDir, () => activate(home, "0.3.2", {smoke:async()=>{}, probe:async()=>process.exit(37)}));'
  ].join('\n');
  await assert.rejects(
    run(process.execPath, [
      '--input-type=module',
      '-e',
      sub,
      home,
      pathToFileURL(path.join(codeDir, 'managed.mjs')).href,
      pathToFileURL(path.join(codeDir, 'core.mjs')).href,
      path.join(home, 'maintenance')
    ]),
    (e) => e.exitCode === 37
  );
  const ctx = {
    local: '0.3.1',
    root: path.join(home, 'releases', '0.3.1'),
    managed: home,
    stateDir: path.join(home, 'maintenance'),
    ownership: 'managed'
  };
  const receipt = await status(ctx);
  assert.equal(receipt.lastInstallation.state, 'switch-pending');
  assert.equal(receipt.clientObservation.selection, 'using-other-version');
  assert(receipt.maintenanceLock.pid > 0);
  assert.equal((await execute(['verify', '--to', home, '--expect', '0.3.2'])).ok, true);
  assert.equal((await json(journalAt(home))).state, 'switch-pending');
});
test('a missing common launcher and a same-version broken selection do not pass as current', async (t) => {
  const home = await fixtureHome(t),
    stage = fixtureStage();
  await seed(home, stage);
  await rm(path.join(home, 'launch.mjs'));
  const result = await execute(['verify', '--to', home, '--expect', '0.3.1']);
  assert.equal(result.cli.state, 'failed');
  assert.equal(result.mcp.state, 'failed');
  await assert.rejects(
    activate(home, '0.3.1'),
    (e) => e.code === 'ACTIVE_ENTRY_FAILED' && !e.health.ok && e.selection.active === '0.3.1'
  );
});
test('a concurrent selection change is reported and never overwritten by failure recovery', async (t) => {
  const home = await fixtureHome(t),
    stage = fixtureStage();
  await seed(home, stage);
  const change = async (...args) => {
    const result = await probeEntries(...args);
    await atomic(path.join(home, 'managed.json'), {
      ...(await marker(home)),
      active: '0.3.1',
      selectionId: 'other-writer'
    });
    return result;
  };
  await assert.rejects(
    activate(home, '0.3.2', { stage, smoke: goodSmoke, probe: change }),
    (e) => e.health.state === 'selection-changed' && e.recovery.state === 'selection-changed'
  );
  assert.equal((await marker(home)).selectionId, 'other-writer');
});
test('MCP probe timeout bounds the call and terminates its owned server', async (t) => {
  const home = await fixtureHome(t),
    stage = fixtureStage('hang');
  await seed(home, stage);
  // Only the deliberately hung release gets the short test deadline.
  // Recovery launches fresh, healthy clients under their normal deadlines.
  const bounded = (dir, version, opts) =>
    probeEntries(dir, version, version === '0.3.2' ? { ...opts, timeout: 2400 } : opts);
  await assert.rejects(
    activate(home, '0.3.2', { stage, smoke: goodSmoke, probe: bounded }),
    e => {
      assert.equal(e.code, 'ACTIVE_ENTRY_FAILED');
      assert.equal(e.health.expected, '0.3.2');
      assert.equal(e.health.mcp.code, 'UPDATE_TIMEOUT');
      assert.equal(e.recovery.state, 'previous-verified', JSON.stringify(e.recovery));
      assert.equal(e.recovery.health.expected, '0.3.1');
      assert.equal(e.recovery.health.ok, true);
      return true;
    }
  );
  const pid = Number(await readFile(path.join(home, 'releases', '0.3.2', product.mcp + '.pid'), 'utf8'));
  assert(pid > 0);
  assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
});
test('cleanup fails independently of the primary operation and retains the completed action', async () => {
  const primary = Object.assign(Error('no space'), { code: 'ENOSPC' });
  const busy = () => {
    throw Object.assign(Error('busy'), { code: 'EBUSY' });
  };
  await assert.rejects(
    withCleanup(
      async () => {
        throw primary;
      },
      busy,
      'remove-staging'
    ),
    (e) => e === primary && e.cleanup[0].code === 'EBUSY' && e.cleanup[0].phase === 'remove-staging'
  );
  await assert.rejects(
    withCleanup(async () => ({ state: 'activated', version: '0.3.2' }), busy, 'release-maintenance-lock'),
    (e) => e.code === 'EBUSY' && e.completed.version === '0.3.2'
  );
});

async function windowsGuard(file, script, work) {
  const child = spawn(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      "$ErrorActionPreference='Stop'; $p=$env:INSTALL_TEST_PATH; " + script
    ],
    {
      env: { ...process.env, INSTALL_TEST_PATH: file },
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe']
    }
  );
  let errors = '';
  child.stderr.on('data', (b) => {
    errors += b;
  });
  child.stdin.on('error', () => {});
  const closed = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code) => (code === 0 ? resolve() : reject(Error('Fixture guard: ' + errors))));
  });
  // The actual guard has its own finally to release the handle or restore the exact ACL.
  let timer;
  try {
    await Promise.race([
      new Promise((resolve) =>
        child.stdout.once('data', (b) => {
          if (b.toString().trim() === 'ready') resolve();
        })
      ),
      closed.then(() => {
        throw Error('Guard exited before becoming ready');
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Guard readiness timed out')), 15000);
      })
    ]);
    await work();
  } finally {
    clearTimeout(timer);
    child.stdin.end('\n');
    await closed;
  }
}
const ready = '[Console]::WriteLine("ready"); [Console]::Out.Flush(); [void][Console]::ReadLine()';
test(
  'Windows exclusive handles on individual installed components produce separate native evidence',
  { skip: process.platform !== 'win32' },
  async (t) => {
    const home = await fixtureHome(t);
    await seed(home, fixtureStage());
    for (const component of ['cli', 'mcp']) {
      const file = path.join(home, 'releases', '0.3.1', product[component]);
      await windowsGuard(
        file,
        '$h=[IO.File]::Open($p,"Open","Read","None"); try { ' + ready + ' } finally { $h.Dispose() }',
        async () => {
          const health = await verifySelection(home, '0.3.1');
          assert.equal(health.ok, false);
          assert.equal(health[component].state, 'failed');
          assert.equal(health[component].entryReadError.path, file);
          assert(['EBUSY', 'EPERM', 'EACCES'].includes(health[component].entryReadError.code));
          assert.equal(health[component === 'cli' ? 'mcp' : 'cli'].state, 'verified');
        }
      );
    }
    assert((await verifySelection(home, '0.3.1')).ok);
  }
);
test(
  'Windows native share lock blocks pointer publication and a subsequent retry succeeds',
  { skip: process.platform !== 'win32' },
  async (t) => {
    const home = await fixtureHome(t),
      stage = fixtureStage(),
      file = path.join(home, 'managed.json');
    await seed(home, stage);
    await windowsGuard(
      file,
      '$h=[IO.File]::Open($p,"Open","Read","Read"); try { ' + ready + ' } finally { $h.Dispose() }',
      async () => {
        await assert.rejects(
          activate(home, '0.3.2', { stage, smoke: goodSmoke }),
          (e) =>
            e.phase === 'select-release' &&
            ['EPERM', 'EACCES', 'EBUSY'].includes(e.code) &&
            e.replacementAccess?.state === 'sharing-violation' &&
            e.replacementAccess.hresult === '80070020' &&
            e.selection.active === '0.3.1' &&
            e.dest === file
        );
        assert((await verifySelection(home, '0.3.1')).ok);
      }
    );
    assert.equal((await windowsReplacementEvidence(file)).state, 'access-available-on-recheck');
    assert((await activate(home, '0.3.2', { stage, smoke: goodSmoke })).health.ok);
  }
);
test(
  'a real directory write denial leaves the selected release usable',
  { skip: process.platform !== 'win32' && process.getuid?.() === 0 },
  async (t) => {
    const home = await fixtureHome(t),
      stage = fixtureStage();
    await seed(home, stage);
    const dest = path.join(home, 'maintenance', 'receipts');
    const denied = async () => {
      await assert.rejects(
        activate(home, '0.3.2', { stage, smoke: goodSmoke }),
        (e) =>
          e.phase === 'record-release-inventory' &&
          ['EACCES', 'EPERM', 'EROFS'].includes(e.code) &&
          e.selection.active === '0.3.1'
      );
      assert((await verifySelection(home, '0.3.1')).ok);
    };
    if (process.platform === 'win32') {
      const guard =
        '$acl=[IO.Directory]::GetAccessControl($p); $original=$acl.GetSecurityDescriptorSddlForm("Access"); $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User;' +
        '$rule=[Security.AccessControl.FileSystemAccessRule]::new($sid,"CreateFiles","Deny"); $acl.AddAccessRule($rule);' +
        'try { [IO.Directory]::SetAccessControl($p,$acl); ' +
        ready +
        ' } finally { $acl.SetSecurityDescriptorSddlForm($original,"Access"); [IO.Directory]::SetAccessControl($p,$acl) }';
      await windowsGuard(dest, guard, denied);
    } else {
      await chmod(dest, 0o555);
      try {
        await denied();
      } finally {
        await chmod(dest, 0o755);
      }
    }
    assert((await activate(home, '0.3.2', { stage, smoke: goodSmoke })).health.ok);
  }
);
async function offerFixture(t) {
  const modeKey=product.name.toUpperCase()+'_UPDATE_MODE', inherited=process.env[modeKey];
  delete process.env[modeKey];
  t.after(()=>{if(inherited===undefined)delete process.env[modeKey];else process.env[modeKey]=inherited;});
  const home = await fixtureHome(t), local = '1.2.3', root = path.join(home, 'releases', local);
  await atomic(path.join(root, product.meta), {version:local});
  await atomic(path.join(home, 'managed.json'), {schema:1,repository:product.repo,active:local,previous:null});
  const ctx = await context(root, home);
  const run = (...args) => execute(args, root, home);
  async function put(version='1.2.4', value=[]) {
    const at = Date.now();
    await atomic(path.join(ctx.stateDir, 'cache.json'), {
      release: {at, checked:at, value:readRelease(reported(version))},
      dependencies: {at, checked:at, value}
    });
  }
  await put();
  return {ctx, run, put};
}
test('skip targets only one release and component, even across a pin, refresh or restart', async t => {
  const {ctx, run, put} = await offerFixture(t);
  const components = ['@vendor/část', 'name with spaces'].map(name=>({name,installed:'1.2.3',latest:'1.2.4'}));
  await put('1.2.4', components);
  await run('skip','--version','1.2.4');
  await run('skip','--version','1.2.4','--dependency',components[0].name);
  const info = await run('status');
  assert.equal(info.available,'newer');
  assert.equal(info.mode,'notify');
  assert.equal(info.pin,null);
  assert.equal(info.notifications.filter(x=>x.state==='skipped').length,2);
  assert.match(announcement(info),/name with spaces/);
  assert.doesNotMatch(announcement(info),/is available|část/);
  await run('configure','--mode','auto','--pin','1.2.4');
  await put('1.2.5', components.map(r=>({...r, latest:'1.2.5'})));
  const newer = await run('status');
  assert.match(announcement(newer),/1\.2\.5 is available/);
  assert.match(announcement(newer),/část 1\.2\.5/);
  assert.equal(newer.notifications.length,3);
  assert.equal(newer.automaticHold,'skipped');
  assert.equal((await run('tick')).automaticHold,'skipped');
  await assert.rejects(run('skip','--version','1.2.4'), /matching offer/);
  await run('remind','--version','1.2.4');
  assert.equal((await run('status')).automaticHold,null);
  await run('configure','--unpin');
  await run('skip','--version','1.2.5');
  assert.equal((await run('plan')).automaticSeries,false);
  assert.equal((await run('tick')).automaticHold,'skipped');
  assert.equal((await marker(ctx.managed)).active,'1.2.3');
});
test('snooze expires at the precise UTC millisecond, rearms a shown notice and never hides another version', async t => {
  const {ctx, run, put} = await offerFixture(t);
  const item = productOffer('1.2.4');
  const sent = [];
  await publish(ctx,await run('status'),message=>sent.push(message));
  assert.equal((await run('status')).notifications[0].state,'announced');
  await run('configure','--mode','auto');
  const before = Date.now();
  const result = await run('snooze','--hours','24','--version','1.2.4');
  assert(result.until >= before+day && result.until <= Date.now()+day);
  assert.equal((await run('tick')).automaticHold,'snoozed');
  const view = now => notificationStatus(ctx,[item],'1.2.4',now);
  assert.equal((await view(result.until-1)).notifications[0].state,'snoozed');
  const atExpiry = await view(result.until);
  assert.equal(atExpiry.notifications[0].state,'ready');
  assert.equal(atExpiry.automaticHold,null);
  const state = {...await run('status'),...atExpiry};
  await publish(ctx,state,message=>sent.push(message),null,()=>result.until);
  await publish(ctx,state,message=>sent.push(message),null,()=>result.until);
  assert.equal(sent.length,2);
  await put('1.2.5');
  assert.match(announcement(await run('status')),/1\.2\.5 is available/);
  await put();
  await run('remind','--version','1.2.4');
  assert.equal((await run('status')).notifications[0].state,'ready');
});
test('transport filtering, delivery failure, competing clients and unrelated dependency changes', async t => {
  const {ctx, run, put} = await offerFixture(t);
  const state = await run('status');
  // A crash between reserving a channel and handing off to it leaves no permanent receipt.
  assert.equal((await claim(ctx,state.notifications,Date.now()-180000)).length,1);
  assert.equal((await run('status')).notifications[0].state,'ready');
  await publish(ctx,state,()=>false);
  await assert.rejects(publish(ctx,state,()=>{throw Error('delivery failed')}), /delivery failed/);
  assert.equal((await run('status')).notifications[0].state,'ready');
  const sent = [];
  await Promise.all([1,2,3].map(()=>publish(ctx,state,message=>sent.push(message))));
  assert.equal(sent.length,1);
  await put('1.2.4',[{name:'first',installed:'1.0.0',latest:'1.0.1'}]);
  await publish(ctx,await run('status'),message=>sent.push(message));
  assert.match(sent[1],/first 1\.0\.1/);
  assert.doesNotMatch(sent[1],/is available/);
  await put('1.2.4',[{name:'second',installed:'1.0.0',latest:'1.0.1'},{name:'first',installed:'1.0.0',latest:'1.0.1'}]);
  const changed=announcement(await run('status'));
  assert.match(changed,/second/);
  assert.doesNotMatch(changed,/is available|first/);
  await run('skip','--version','1.2.4');
  assert.match(announcement({...await run('status'),lastInstallation:{state:'failed'}}),/last installation attempt failed/);
});
test('reject ambiguous choices, stale targets and corrupt policy without changing settings or auto-installing', async t => {
  const {ctx, run, put} = await offerFixture(t);
  for (const hours of [undefined,'0','-1','1.5','1e2','8761','NaN','１','1h']) {
    await assert.rejects(run('snooze','--version','1.2.4','--hours',hours));
  }
  for(const args of [['skip'],['skip','--version','01.2.4'],['skip','--version','1.2.4','--version','1.2.5'],
      ['remind','--version','1.2.9'],['skip','--version','1.2.4','--dependency','unknown'],
      ['skip','--version','1.2.4','--hours','4']]) await assert.rejects(run(...args));
  assert.equal((await run('status')).notifications[0].state,'ready');
  assert.equal((await run('--help')).default,'notify');
  for(const name of ['skip','snooze','remind']) {
    assert.ok((await run('help')).commands[name].includes('version'));
    assert.ok((await run('help')).commands[name].includes('dependency'));
  }
  const artifact='ffmpeg-n9.1-34-abc-win64-gpl-9.1.zip';
  await put('1.2.4',[{name:'ffmpeg',owner:'release media toolchain',newer:true,
    latest:artifact,installedBuild:'ffmpeg-n9.1-33-abc-win64-gpl-9.1.zip'}]);
  await run('skip','--dependency','ffmpeg','--version',artifact);
  assert.doesNotMatch(announcement(await run('status')),/ffmpeg/);
  await run('configure','--mode','auto');
  const file=path.join(ctx.stateDir,'notifications.json');
  await writeFile(file,'{"entries":');
  assert.equal((await run('tick')).automaticHold,'invalid-notifications');
  assert.match(announcement(await run('status')),/notifications\.json/);
  await assert.rejects(run('skip','--version','1.2.4'));
  assert.equal(await readFile(file,'utf8'),'{"entries":');
  assert.equal((await run('status')).mode,'auto');
});
test('normal CLI shows cached notice once; a running MCP receives a later version', async (t) => {
  const dir = await temp(t),
    key = product.name.toUpperCase() + '_UPDATE_DIR',
    orig = process.env[key];
  process.env[key] = dir;
  t.after(() => {
    if (orig === undefined) delete process.env[key];
    else process.env[key] = orig;
  });
  const ctx = await context(),
    file = path.join(ctx.stateDir, 'cache.json'),
    now = Date.now();
  const cached = (v) => ({
    release: { at: now, checked: now, value: readRelease(reported(v)) },
    dependencies: { at: now, checked: now, value: [] }
  });
  await atomic(file, cached('60.0.0'));
  const childEnv = { ...process.env };
  for (const k of ['CI', 'NODE_TEST_CONTEXT', product.name.toUpperCase() + '_UPDATE_MODE'])
    delete childEnv[k];
  const normal = async () =>
    new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [path.join(source, product.cli), 'catalog'], {
        env: childEnv,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true
      });
      let err = '';
      child.stdout.resume();
      child.stderr.on('data', (s) => (err += s));
      child.once('error', reject);
      child.once('close', (code) => (code === 0 ? resolve(err) : reject(Error(err))));
    });
  const first = await normal();
  assert.match(first, /60\.0\.0 is available/);
  assert.match(first, /skip or snooze only this version/);
  assert.doesNotMatch(await normal(), /60\.0\.0 is available/);
  await execute(['skip','--version','60.0.0']);
  assert.equal((await status(ctx)).notifications[0].state, 'skipped');
  const c = spawn(process.execPath, [path.join(source, product.mcp)], {
    env: childEnv,
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true
  });
  t.after(() => c.kill());
  c.stdout.setEncoding('utf8');
  c.stderr.resume();
  const send = (m) => c.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('MCP did not deliver the changed release notice')), 15000);
    let buffered = '',
      initialized = false;
    const finish = (e) => {
      clearTimeout(timer);
      e ? reject(e) : resolve();
    };
    c.once('error', finish);
    c.once('exit', () => finish(Error('MCP exited early')));
    c.stdout.on('data', (chunk) => {
      buffered += chunk;
      for (let end; (end = buffered.indexOf('\n')) >= 0; ) {
        const line = buffered.slice(0, end);
        buffered = buffered.slice(end + 1);
        try {
          const r = JSON.parse(line);
          if (r.id === 1) {
            assert.doesNotMatch(r.result.instructions ?? '', /60\.0\.0/);
            assert(r.result.capabilities.logging);
            send({ method: 'notifications/initialized' });
            send({
              id: 2,
              method: 'tools/call',
              params: {
                name: product.name === 'Legatus' ? 'update_status' : 'devaiaye_update_status',
                arguments: {}
              }
            });
          } else if (r.id === 2) {
            assert(!r.result.isError);
            assert.match(JSON.stringify(r.result.content), /60\.0\.0/);
            assert.match(JSON.stringify(r.result.content), /skipped/);
            initialized = true;
            atomic(file, cached('60.0.1')).catch(finish);
          } else if (
            r.method === 'notifications/message' &&
            initialized &&
            String(r.params.data).includes('60.0.1')
          )
            finish();
        } catch (e) {
          finish(e);
        }
      }
    });
    send({
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-11-25',
        clientInfo: { name: 'notice-test', version: '1' },
        capabilities: {}
      }
    });
  });
  c.stdin.end();
  await new Promise((resolve) => {
    if (c.exitCode !== null) resolve();
    else c.once('exit', resolve);
  });
  assert.equal((await settings(ctx)).mode, 'notify');
  assert.doesNotMatch(await normal(), /60\.0\.1 is available/);
  await atomic(file, cached('60.0.2'));
  assert.match(await normal(), /60\.0\.2 is available/);
  // Import the real server, wait for registration, then change the policy
  // before the client requests its initialization message.
  for(const [version,skip] of [['60.0.3',true],['60.0.4',false]]){
    await atomic(file,cached(version));
    const child=spawn(process.execPath,['--input-type=module','-e',
      "await import(process.argv[1]);console.log('server-ready')",
      pathToFileURL(path.join(source,product.mcp)).href],
      {env:childEnv,stdio:['pipe','pipe','pipe'],windowsHide:true,timeout:15000});
    child.stderr.resume();
    child.stdin.on('error',()=>{});
    try{
      const answer=await new Promise((resolve,reject)=>{
        let buffered='';
        child.once('error',reject);
        child.once('exit',(code,signal)=>reject(Error('MCP initialization ended early '+code+' '+signal)));
        child.stdout.setEncoding('utf8');
        child.stdout.on('data',chunk=>{
          buffered+=chunk;
          for(let end;(end=buffered.indexOf('\n'))>=0;){
            const line=buffered.slice(0,end).trim();
            buffered=buffered.slice(end+1);
            if(line==='server-ready'){
              const change=skip?execute(['skip','--version',version]):Promise.resolve();
              change.then(()=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',
                params:{protocolVersion:'2025-11-25',clientInfo:{name:'late-client',version:'1'},capabilities:{}}})+'\n')).catch(reject);
            }else{
              try{resolve(JSON.parse(line));}catch(e){reject(e);}
            }
          }
        });
      });
      assert.equal(answer.id,1);
      assert.equal(answer.result.serverInfo.name,product.mcpName);
      assert.equal((answer.result.instructions??'').includes(version),!skip);
    }finally{
      if(child.exitCode===null&&child.signalCode===null)
        await new Promise(done=>{child.once('exit',done);child.kill();});
    }
  }
});
test('unmanaged copies cannot enable auto, alter shipped files or roll back', async (t) => {
  const root = await temp(t);
  await atomic(path.join(root, product.meta), { version: '1.0.0' });
  const name = product.name.toUpperCase() + '_UPDATE_DIR',
    orig = process.env[name];
  process.env[name] = path.join(root, 'state');
  t.after(() => {
    if (orig === undefined) delete process.env[name];
    else process.env[name] = orig;
  });
  await assert.rejects(execute(['configure', '--mode', 'auto'], root), /managed/);
  await assert.rejects(execute(['apply'], root), /managed/);
  await assert.rejects(execute(['rollback'], root), /managed/);
  assert.equal((await json(path.join(root, product.meta))).version, '1.0.0');
});

test('partial dependency observation is retried and process-level mode is visible', async t => {
  const dir = await temp(t);
  const ctx = {stateDir: dir, root: dir, local: '0.3.9', managed: null, ownership: 'git'};
  const key = product.name.toUpperCase() + '_UPDATE_MODE';
  const original = process.env[key];
  try {
    process.env[key] = 'manual';
    let calls = 0;
    const inventory = async () => [{name: 'fixture', installed: '1.0', source: 'fixture',
      ...(calls++ ? {latest: '2.0'} : {latest: null, diagnostic: 'temporary outage'})}];
    const check = now => refresh(ctx, {now, scope:'dependencies', inventory});
    const first = await status(ctx, await check(day));
    assert.match(first.dependenciesError, /fixture/);
    assert.equal(first.dependenciesRetryAt, day + 3600000);
    assert.equal(first.configuredMode, 'notify');
    assert.equal(first.effectiveMode, 'manual');
    assert.equal(first.passiveChecksEnabled, false);
    await check(day + 100);
    assert.equal(calls, 1);
    const recovered = await status(ctx, await check(2 * day));
    assert.equal(recovered.dependenciesError, null);
    assert.equal(recovered.dependencies[0].latest, '2.0');
    assert.equal(calls, 2);
  } finally {
    if (original === undefined) delete process.env[key]; else process.env[key] = original;
  }
});

test('damaged observations report the cause and rebuild through an explicit refresh', async t => {
  const root = await temp(t);
  const ctx = {stateDir: root, root, local: '0.3.9', managed: null, ownership: 'git'};
  await writeFile(path.join(root, 'cache.json'), '{"release":');
  assert.match((await status(ctx)).cacheDiagnostic, /cache/);
  const checked = await refresh(ctx, {scope: 'product', force: true,
    fetchRelease: async () => ({status: 200, bytes: JSON.stringify(reported('0.3.9'))})});
  assert.equal(checked.cacheDiagnostic, undefined);
  assert.equal((await status(ctx)).latest, '0.3.9');
});

test('malformed nested dependency cache preserves a valid release observation', async t => {
  const root = await temp(t);
  const ctx = {stateDir: root, root, local: '0.3.9', managed: null, ownership: 'git'};
  const now = Date.now();
  await refresh(ctx, {scope: 'product', now,
    fetchRelease: async () => ({status: 200, bytes: JSON.stringify(reported('0.3.9'))})});
  const file = path.join(root, 'cache.json');
  const data = JSON.parse(await readFile(file, 'utf8'));
  await writeFile(file, JSON.stringify({...data, dependencies: {at: now, value: [null]}}));
  const recovered = await status(ctx);
  assert.equal(recovered.latest, '0.3.9');
  assert.equal(recovered.dependencies, null);
  assert.match(recovered.cacheDiagnostic, /dependencies/);
  const rebuilt = await refresh(ctx, {scope: 'dependencies', now, inventory: async () => []});
  assert.equal(rebuilt.cacheDiagnostic, undefined);
  assert.deepEqual((await status(ctx)).dependencies, []);
});

test('notification handoff rechecks a pending skip, delay or reminder independently per offer', async t=>{
  const {ctx,run,put}=await offerFixture(t);
  const sent=[];
  for(const action of ['skip','snooze','remind']){
    const ready=await run('status');
    await run(action,'--version','1.2.4',...(action==='snooze'?['--hours','1']:[]));
    await publish(ctx,ready,n=>sent.push(n));
    assert.deepEqual(sent,[]);
    await run('remind','--version','1.2.4');
  }
  await put('1.2.4',[{name:'other',installed:'1.0.0',latest:'2.0.0'}]);
  const stale=await run('status');
  await run('skip','--version','1.2.4');
  await publish(ctx,stale,n=>sent.push(n));
  assert.equal(sent.length,1);
  assert.match(sent[0],/other 2/);
  assert.doesNotMatch(sent[0],/1\.2\.4/);
  await put('1.2.5');
  await publish(ctx,await run('status'),n=>sent.push(n));
  assert.match(sent[1],/1\.2\.5/);
});

test('dependency comparisons distinguish versions on either side without trusting optional tools', async () => {
  const { annotateVersions, versionRelation } = await import('./inventory.mjs');
  for (const [actual, result] of [['1.1.0','older-minor'],['1.3.0','newer-minor'],['1.2.9','newer-patch'],
      ['1.2.0','older-patch'],['1.2.1','same'],['2.0.0','newer-major'],['1.2.1.5','newer-build'],
      [null,'unknown'],['1.2.1-rc','unknown'],['１.2.0','unknown']]) {
    assert.equal(versionRelation(actual,'1.2.1'),result);
    const row=annotateVersions({required:false,installed:actual,wanted:'1.2.1',host:{installed:actual,latest:'1.2.1'}});
    assert.equal(row.relativeToPin,result);
    assert.equal(row.host.relativeToLatest,result);
    assert.equal(row.matchesPin,actual==='1.2.1');
    assert.equal(row.required,false);
  }
});
test('fresh launcher refuses a broken runtime despite matching CLI and MCP identities', async t => {
  const home=await fixtureHome(t);
  const stage=fixtureStage('runtime');
  await seed(home,stage);
  const candidate=await temp(t);
  await stage('0.3.2',candidate);
  const health=await probeEntries(candidate,'0.3.2');
  assert.equal(health.cli.state,'verified');
  assert.equal(health.mcp.state,'verified');
  assert.equal(health.runtime.state,'failed');
  assert.equal(health.ok,false);
  await assert.rejects(activate(home,'0.3.2',{stage,smoke:goodSmoke}));
  assert.equal((await marker(home)).active,'0.3.1');
});

test('only a reviewed local lock generation can be archived once without replaying work', async t=>{
  const dir=await temp(t);
  const ctx={stateDir:dir,root:dir,local:'0.3.9',managed:null,ownership:'external'};
  const {recoverLock}=await import('./core.mjs');
  const file=path.join(dir,'update.lock');
  const writer=spawnSync(process.execPath,['-p','process.pid'],{encoding:'utf8',timeout:10000,windowsHide:true});
  assert.equal(writer.status,0);
  const original=JSON.stringify({pid:Number(writer.stdout),host:os.hostname(),since:new Date(1).toISOString()});
  await writeFile(file,original);
  const first=(await status(ctx)).lockRecovery.token;
  assert.match(first,/^[0-9a-f]{64}$/);
  assert.throws(()=>parse(['recover-lock']));
  assert.throws(()=>parse(['recover-lock','--observed','../bad']));
  assert.equal(parse(['recover-lock','--observed',first]).opts.observed,first);
  await assert.rejects(recoverLock({...ctx,managed:dir},first),{code:'LOCK_NOT_RECOVERABLE'});
  for(const body of ['null','{',original.slice(0,-1)+',"host":"other"}',
    JSON.stringify({...JSON.parse(original),pid:process.pid}),
    JSON.stringify({...JSON.parse(original),since:new Date(Date.now()+86400000).toISOString()}),
    JSON.stringify({...JSON.parse(original),host:'foreign.invalid'})]){
    await writeFile(file,body);
    assert.equal((await status(ctx)).lockRecovery,null);
    await assert.rejects(recoverLock(ctx,first),{code:'LOCK_NOT_RECOVERABLE'});
    assert.equal(await readFile(file,'utf8'),body);
  }
  await writeFile(file,JSON.stringify({...JSON.parse(original),since:new Date(2).toISOString()}));
  await assert.rejects(recoverLock(ctx,first),{code:'LOCK_NOT_RECOVERABLE'});
  const next=(await status(ctx)).lockRecovery.token;
  const reservation=path.join(dir,'interrupted-'+next);
  await mkdir(reservation);
  const results=await Promise.allSettled([recoverLock(ctx,next),recoverLock(ctx,next)]);
  const successes=results.filter(x=>x.status==='fulfilled');
  assert.equal(successes.length,1);
  assert.equal(successes[0].value.state,'lock-archived');
  assert.deepEqual(await json(successes[0].value.backup),{...JSON.parse(original),since:new Date(2).toISOString()});
  assert.equal((await status(ctx)).maintenanceLock,null);
  await lock(dir,async()=>{
    assert.equal((await json(file)).operation,'check');
    await assert.rejects(recoverLock(ctx,next),{code:'LOCK_NOT_RECOVERABLE'});
  },'check');
  assert.deepEqual(await readdir(reservation),[]);
  assert.notEqual(path.dirname(successes[0].value.backup),reservation);
  assert.deepEqual((await readdir(dir)).sort(),['interrupted-'+next,path.basename(path.dirname(successes[0].value.backup)),'refresh.sqlite']);
});

test('release of a writer never removes a substituted lock and reports uncertain cleanup',async t=>{
  const dir=await temp(t),file=path.join(dir,'update.lock');
  const replacement=JSON.stringify({pid:process.pid,host:os.hostname(),since:new Date().toISOString()});
  await assert.rejects(lock(dir,async()=>{
    await writeFile(file,replacement);
    return {state:'completed'};
  },'tick'),e=>e.code==='LOCK_CHANGED'&&e.completed.state==='completed');
  assert.equal(await readFile(file,'utf8'),replacement);
});

test('passive lease excludes peers and releases after abrupt exit without a stale receipt',async t=>{
  const dir=await temp(t);
  const {withUpdateLease}=await import('./core.mjs');
  const src=new URL('./core.mjs',import.meta.url).href;
  const child=spawnSync(process.execPath,['--input-type=module','-e',
   'import {withUpdateLease} from '+JSON.stringify(src)+'; await withUpdateLease(process.argv[1],()=>process.exit(19));',dir],
   {encoding:'utf8',timeout:15000,windowsHide:true});
  assert.equal(child.status,19,child.stderr);
  await withUpdateLease(dir,async()=>{
    await assert.rejects(withUpdateLease(dir,()=>assert.fail()),{code:'UPDATE_LOCKED'});
  });
  assert.deepEqual(await readdir(dir),['refresh.sqlite']);
  const lease=path.join(dir,'refresh.sqlite');
  await writeFile(lease,'foreign');
  await assert.rejects(withUpdateLease(dir,()=>assert.fail()),{code:'UNEXPECTED_FILE_TYPE'});
  assert.equal(await readFile(lease,'utf8'),'foreign');
});

test('one release media build offers both tools once but distinguishes other owners and different builds', async t => {
  const {run, put} = await offerFixture(t);
  const old = 'ffmpeg-n9.1-33-abc-win64-gpl-9.1.zip';
  const build = 'ffmpeg-n9.1-34-abc-win64-gpl-9.1.zip';
  const next = 'ffmpeg-n9.1-35-abc-win64-gpl-9.1.zip';
  const row = (name,latest=build) => ({name, installedBuild:old, latest, newer:true, owner:'release media toolchain'});
  const dependencies = s => s.notifications.filter(o=>o.kind==='dependency');
  await put('1.2.4',[row('ffprobe'),row('ffmpeg')]);
  const first = await run('status');
  assert.equal(first.dependencies.length,2);
  assert.equal(dependencies(first).length,1);
  assert.deepEqual(dependencies(first)[0].components,['ffmpeg','ffprobe']);
  assert.match(announcement(first),/ffmpeg \+ ffprobe/);
  assert.equal(announcement(first).split(build).length,2);
  await run('skip','--dependency','ffprobe','--version',build);
  assert.equal(dependencies(await run('status'))[0].state,'skipped');
  await put('1.2.4',[row('ffmpeg',next),row('ffprobe',next)]);
  assert.equal(dependencies(await run('status'))[0].state,'ready');
  await put('1.2.4',[row('ffmpeg',next),row('ffprobe')]);
  assert.equal(dependencies(await run('status')).length,2);
  await put('1.2.4',[row('ffmpeg',next),{...row('ffprobe',next),installedBuild:build}]);
  assert.equal(dependencies(await run('status')).length,2);
  await put('1.2.4',[row('ffmpeg',next),{name:'ffprobe',owner:'external',installed:'1.0.0',latest:'1.1.0'}]);
  assert.equal(dependencies(await run('status')).length,2);
  await put('1.2.4',['ffmpeg','ffprobe'].map(name=>({...row(name,'1700000000_9.1'),installedBuild:'1699900000_9.1'})));
  assert.equal(dependencies(await run('status')).length,1);
});
