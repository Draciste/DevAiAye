import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('test runner distinguishes package smoke, incomplete source and required full coverage', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'devaiaye test layout '));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const tools = path.join(dir, 'tools');
  await mkdir(tools);
  const entry = path.join(tools, 'run-tests.mjs');
  await copyFile(new URL('../tools/run-tests.mjs', import.meta.url), entry);
  await writeFile(path.join(tools, 'package-smoke.test.mjs'), "import test from 'node:test'; test('packaged fixture', () => {});");
  const env = { ...process.env };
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
  await writeFile(suite, `import assert from 'node:assert/strict';
    import { isAbsolute } from 'node:path';
    assert.equal(process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME, '1');
    assert.equal(process.env.DEVAIAYE_TEST_REQUIRE_MEDIA, '1');
    assert.ok(isAbsolute(process.env.DEVAIAYE_TEST_GUIDE_PACK));`);
  const complete = invoke('--full', '--serial');
  assert.equal(complete.status, 0, complete.output);
  assert.notEqual(invoke('--ful').status, 0);
});
