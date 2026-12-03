import { spawnSync } from 'node:child_process';
import { existsSync, openAsBlob, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const args = process.argv.slice(2);
const full = args.includes('--full');
const unknown = args.find(arg => !['--serial', '--full'].includes(arg));
if (unknown) throw Error('Unknown test option ' + unknown + '. Supported options are --serial and --full.');
const tests = new URL('tests/', root);
const checkout = existsSync(tests);
const suites = checkout ? readdirSync(tests, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name.endsWith('.test.mjs'))
  .map(entry => relative(fileURLToPath(root), resolve(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort() : [];
if (checkout) {
  if (!suites.length) {
    throw Error('The checkout test directory contains no regression suites.');
  }
} else if (full || existsSync(new URL('.github/workflows/portability.yml', root))) {
  throw Error('Missing checkout test directory. Full coverage requires the source checkout or release ZIP.');
}
const env = { ...process.env };
if (full) {
  for (const key of ['DEVAIAYE_TEST_RELEASE_ZIP', 'DEVAIAYE_TEST_GUIDE_PACK']) {
    if (!env[key] || !statSync(env[key], { throwIfNoEntry: false })?.isFile()) {
      throw Error('Full qualification requires an existing archive at ' + key);
    }
    env[key] = resolve(env[key]);
  }
  const require = createRequire(new URL('../runtime/package.json', import.meta.url));
  const { BlobReader, ZipReader } = require('@zip.js/zip.js');
  const reader = new ZipReader(new BlobReader(await openAsBlob(env.DEVAIAYE_TEST_RELEASE_ZIP)));
  const archived = new Set();
  try {
    for await (const entry of reader.getEntriesGenerator()) {
      if (entry.directory || !entry.filename.startsWith('tests/') || !entry.filename.endsWith('.test.mjs')) continue;
      if (archived.has(entry.filename)) throw Error('Duplicate test suite in release ZIP: ' + entry.filename);
      archived.add(entry.filename);
    }
  } finally { await reader.close(); }
  const local = new Set(suites);
  const missing = [...archived].filter(name => !local.has(name));
  const extra = suites.filter(name => !archived.has(name));
  if (missing.length || extra.length) {
    throw Error('Test suites differ from the release ZIP. Missing locally: ' + JSON.stringify(missing)
      + '. Only local: ' + JSON.stringify(extra));
  }
  env.DEVAIAYE_TEST_DISPOSABLE_CHROME = '1';
  env.DEVAIAYE_TEST_REQUIRE_MEDIA = '1';
}
const targets = [...suites, 'tools/package-smoke.test.mjs'];
const concurrency = process.argv.includes('--serial') ? 1 : 2;
console.log(checkout ? 'DevAiAye checkout tests and package smoke checks.' :
  'DevAiAye package smoke checks. The full regression suite is available in the source checkout.');
const child = spawnSync(process.execPath, ['--test', `--test-concurrency=${concurrency}`, ...targets], {
  cwd: fileURLToPath(root), env, stdio: 'inherit', windowsHide: true,
});
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;
