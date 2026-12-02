import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const checkout = existsSync(new URL('tests/', root));
const targets = checkout ? ['tests/*.test.mjs', 'tools/package-smoke.test.mjs'] : ['tools/package-smoke.test.mjs'];
const concurrency = process.argv.includes('--serial') ? 1 : 2;
console.log(checkout ? 'DevAiAye checkout tests and package smoke checks.' :
  'DevAiAye package smoke checks. The full regression suite is available in the source checkout.');
const child = spawnSync(process.execPath, ['--test', `--test-concurrency=${concurrency}`, ...targets], {
  cwd: fileURLToPath(root), stdio: 'inherit', windowsHide: true,
});
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;
