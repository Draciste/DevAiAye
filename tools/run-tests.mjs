import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const args = process.argv.slice(2);
const full = args.includes('--full');
const unknown = args.find(arg => !['--serial', '--full'].includes(arg));
if (unknown) throw Error('Unknown test option ' + unknown + '. Supported options are --serial and --full.');
const tests = new URL('tests/', root);
const checkout = existsSync(tests);
if (checkout) {
  if (!readdirSync(tests, { withFileTypes: true }).some(entry => entry.isFile() && entry.name.endsWith('.test.mjs'))) {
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
  env.DEVAIAYE_TEST_DISPOSABLE_CHROME = '1';
  env.DEVAIAYE_TEST_REQUIRE_MEDIA = '1';
}
const targets = checkout ? ['tests/*.test.mjs', 'tools/package-smoke.test.mjs'] : ['tools/package-smoke.test.mjs'];
const concurrency = process.argv.includes('--serial') ? 1 : 2;
console.log(checkout ? 'DevAiAye checkout tests and package smoke checks.' :
  'DevAiAye package smoke checks. The full regression suite is available in the source checkout.');
const child = spawnSync(process.execPath, ['--test', `--test-concurrency=${concurrency}`, ...targets], {
  cwd: fileURLToPath(root), env, stdio: 'inherit', windowsHide: true,
});
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;
