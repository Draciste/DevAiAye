import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

test('test runner distinguishes package smoke, incomplete source and required full coverage', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'devaiaye test layout '));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const tools = path.join(dir, 'tools');
  await mkdir(tools);
  const entry = path.join(tools, 'run-tests.mjs');
  await copyFile(new URL('../tools/run-tests.mjs', import.meta.url), entry);
  await copyFile(new URL('../tools/test-qualification.mjs', import.meta.url), path.join(tools, 'test-qualification.mjs'));
  const smoke = "import test from 'node:test'; test('packaged fixture', () => {});";
  await writeFile(path.join(tools, 'package-smoke.test.mjs'), smoke);
  const env = { ...process.env };
  const runtime = new URL('../runtime/', import.meta.url);
  env.NODE_PATH = [fileURLToPath(new URL('node_modules/', runtime)), env.NODE_PATH].filter(Boolean).join(path.delimiter);
  // The fixture starts a top-level test runner in a separate process.
  delete env.NODE_TEST_CONTEXT;
  for (const key of Object.keys(env)) if (key.startsWith('DEVAIAYE_TEST_')) delete env[key];
  const invoke = (...flags) => {
    const child = spawnSync(process.execPath, [entry, ...flags], { cwd: dir, env, encoding: 'utf8', timeout: 10000 });
    assert.ifError(child.error);
    return { status: child.status, output: child.stdout + child.stderr };
  };
  const packaged = invoke();
  assert.equal(packaged.status, 0, packaged.output);
  assert.match(packaged.output, /packaged fixture/);
  const missing = invoke('--full');
  assert.notEqual(missing.status, 0);
  assert.match(missing.output, /Missing checkout test directory/);
  await mkdir(path.join(dir, '.github/workflows'), { recursive: true });
  await writeFile(path.join(dir, '.github/workflows/portability.yml'), '');
  assert.notEqual(invoke().status, 0);
  await mkdir(path.join(dir, 'tests'));
  assert.match(invoke().output, /no regression suites/);
  const suite = path.join(dir, 'tests', 'fixture.test.mjs');
  await writeFile(suite, "throw Error('checkout fixture failed');");
  const broken = invoke('--serial');
  assert.notEqual(broken.status, 0);
  assert.match(broken.output, /checkout fixture failed/);
  for (const key of ['DEVAIAYE_TEST_RELEASE_ZIP', 'DEVAIAYE_TEST_GUIDE_PACK']) {
    const partial = invoke('--full');
    assert.notEqual(partial.status, 0);
    assert.ok(partial.output.includes(key));
    env[key] = key + '.zip';
    await writeFile(path.join(dir, env[key]), 'fixture');
  }
  const original = `import test from 'node:test';
    import assert from 'node:assert/strict';
    import { isAbsolute } from 'node:path';
    test('critical archive assertion', { skip: process.env.FIXTURE_SKIP === '1' }, () => {
    assert.equal(process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME, '1');
    assert.equal(process.env.DEVAIAYE_TEST_REQUIRE_MEDIA, '1');
    assert.ok(isAbsolute(process.env.DEVAIAYE_TEST_GUIDE_PACK));
    assert.notEqual(process.env.FIXTURE_FAIL, '1', 'decisive assertion executed');
    });`;
  await writeFile(suite, original);
  const { ZipWriter, Uint8ArrayWriter, TextReader } = createRequire(new URL('package.json', runtime))('@zip.js/zip.js');
  const archive = new ZipWriter(new Uint8ArrayWriter(), { useWebWorkers: false });
  const nested = 'tests/nested/second.test.mjs';
  const nestedSource = "import test from 'node:test'; test('nested checkout case', () => {});";
  await archive.add('tools/package-smoke.test.mjs', new TextReader(smoke));
  await archive.add('tests/fixture.test.mjs', new TextReader(original));
  await archive.add(nested, new TextReader(nestedSource));
  await writeFile(path.join(dir, env.DEVAIAYE_TEST_RELEASE_ZIP), await archive.close());
  const omitted = invoke('--full');
  assert.notEqual(omitted.status, 0);
  assert.match(omitted.output, /Missing locally: \["tests\/nested\/second\.test\.mjs"\]/);
  await mkdir(path.join(dir, 'tests/nested'));
  await writeFile(path.join(dir, nested), nestedSource);
  const complete = invoke('--full', '--serial');
  assert.equal(complete.status, 0, complete.output);
  assert.match(complete.output, /nested checkout case/);
  env.NODE_OPTIONS = '--test-name-pattern=never_in_fixture';
  env.FIXTURE_FAIL = '1';
  const filtered = invoke('--full', '--serial');
  assert.notEqual(filtered.status, 0);
  assert.match(filtered.output, /decisive assertion executed/);
  delete env.FIXTURE_FAIL;
  assert.equal(invoke('--full', '--serial').status, 0);
  delete env.NODE_OPTIONS;
  env.FIXTURE_SKIP = '1';
  const skipped = invoke('--full', '--serial');
  assert.notEqual(skipped.status, 0);
  assert.match(skipped.output, /Qualification lacks an executed passing test.*fixture\.test\.mjs/);
  const reporter = pathToFileURL(path.join(tools,'test-qualification.mjs')).href;
  const mixed = path.join(dir,'tests','mixed.test.mjs');
  const alias = path.join(dir,'test-alias');
  await symlink(path.dirname(mixed),alias,process.platform==='win32'?'junction':'dir');
  const aliased = path.join(alias,path.basename(mixed));
  await writeFile(mixed,"import test from 'node:test'; test('critical',{skip:true},()=>{}); test('sibling',()=>{});");
  const explicit = spawnSync(process.execPath,['--test','--test-reporter='+reporter,mixed],{
   cwd:dir,encoding:'utf8',timeout:10000,env:{...env,QUALIFICATION_TEST_FILES:JSON.stringify([aliased]),
    QUALIFICATION_TEST_NAMES:JSON.stringify({[aliased]:'critical'})},
  });
  assert.ifError(explicit.error);
  assert.notEqual(explicit.status,0);
  assert.match(explicit.stdout+explicit.stderr,/Qualification lacks an executed passing test/);
  await writeFile(mixed,"import test from 'node:test'; test('critical',()=>{}); test('sibling',{skip:true},()=>{});");
  const required = spawnSync(process.execPath,['--test','--test-reporter='+reporter,mixed],{
   cwd:dir,encoding:'utf8',timeout:10000,env:{...env,QUALIFICATION_TEST_FILES:JSON.stringify([aliased]),
    QUALIFICATION_TEST_NAMES:JSON.stringify({[aliased]:'critical'})},
  });
  assert.ifError(required.error);
  assert.equal(required.status,0,required.stdout+required.stderr);
  const requireBoth = () => spawnSync(process.execPath,['--test','--test-reporter='+reporter,mixed],{
   cwd:dir,encoding:'utf8',timeout:10000,env:{...env,QUALIFICATION_TEST_FILES:JSON.stringify([aliased]),
    QUALIFICATION_TEST_NAMES:JSON.stringify({[aliased]:['critical','sibling']})},
  });
  const incompletePair = requireBoth();
  assert.ifError(incompletePair.error);
  assert.notEqual(incompletePair.status,0);
  assert.match(incompletePair.stdout+incompletePair.stderr,/sibling/);
  await writeFile(mixed,"import test from 'node:test'; test('critical',()=>{}); test('sibling',()=>{});");
  const completePair = requireBoth();
  assert.ifError(completePair.error);
  assert.equal(completePair.status,0,completePair.stdout+completePair.stderr);
  await rm(mixed);
  delete env.FIXTURE_SKIP;
  await writeFile(suite, original.replace("'1'", "'0'"));
  const changed = invoke('--full');
  assert.notEqual(changed.status, 0);
  assert.match(changed.output, /Changed bytes: \["tests\/fixture\.test\.mjs"\]/);
  await writeFile(suite, original.replace(/\n/g, '\r\n'));
  const normalized = invoke('--full');
  assert.notEqual(normalized.status, 0);
  assert.match(normalized.output, /Equivalent after CRLF-to-LF normalization: \["tests\/fixture\.test\.mjs"\]/);
  await writeFile(suite, original);
  await writeFile(path.join(dir, 'tests/extra.test.mjs'), '');
  const wrongZip = invoke('--full');
  assert.notEqual(wrongZip.status, 0);
  assert.match(wrongZip.output, /Only local: \["tests\/extra\.test\.mjs"\]/);
  assert.notEqual(invoke('--ful').status, 0);
});
