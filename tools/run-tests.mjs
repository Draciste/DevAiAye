import { spawnSync } from 'node:child_process';
import { existsSync, openAsBlob, readFileSync, readdirSync, statSync } from 'node:fs';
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
const targets = [...suites, 'tools/package-smoke.test.mjs'];
if (full) {
  for (const key of ['DEVAIAYE_TEST_RELEASE_ZIP', 'DEVAIAYE_TEST_GUIDE_PACK']) {
    if (!env[key] || !statSync(env[key], { throwIfNoEntry: false })?.isFile()) {
      throw Error('Full qualification requires an existing archive at ' + key);
    }
    env[key] = resolve(env[key]);
  }
  const require = createRequire(new URL('../runtime/package.json', import.meta.url));
  const { BlobReader, Uint8ArrayWriter, ZipReader } = require('@zip.js/zip.js');
  const reader = new ZipReader(new BlobReader(await openAsBlob(env.DEVAIAYE_TEST_RELEASE_ZIP)));
  const archived = new Set();
  const local = new Set(targets);
  const changed = [];
  const lineEndings = [];
  try {
    for await (const entry of reader.getEntriesGenerator()) {
      if (entry.directory || !(entry.filename === 'tools/package-smoke.test.mjs' ||
          entry.filename.startsWith('tests/') && entry.filename.endsWith('.test.mjs'))) continue;
      if (archived.has(entry.filename)) throw Error('Duplicate test suite in release ZIP: ' + entry.filename);
      archived.add(entry.filename);
      if (!local.has(entry.filename)) continue;
      const source = new URL(entry.filename.split('/').map(encodeURIComponent).join('/'), root);
      const bytes = readFileSync(source);
      const archive = Buffer.from(await entry.getData(new Uint8ArrayWriter(), { checkSignature: true }));
      if (!bytes.equals(archive)) {
        changed.push(entry.filename);
        const source = bytes.toString('utf8');
        if (Buffer.from(source).equals(bytes) && Buffer.from(source.replace(/\r\n/g, '\n')).equals(archive)) lineEndings.push(entry.filename);
      }
    }
  } finally { await reader.close(); }
  const missing = [...archived].filter(name => !local.has(name));
  const extra = targets.filter(name => !archived.has(name));
  if (missing.length || extra.length || changed.length) {
    throw Error('Test suites differ from the release ZIP. Missing locally: ' + JSON.stringify(missing)
      + '. Only local: ' + JSON.stringify(extra) + '. Changed bytes: ' + JSON.stringify(changed)
      + (lineEndings.length ? '. Equivalent after CRLF-to-LF normalization: ' + JSON.stringify(lineEndings)
        + '. Run full qualification from the extracted release ZIP to use exact bytes.' : ''));
  }
  console.log(`Matched ${targets.length} test files to the release ZIP. Use release-status --verify-files to inspect the whole installation.`);
  env.DEVAIAYE_TEST_DISPOSABLE_CHROME = '1';
  env.DEVAIAYE_TEST_REQUIRE_MEDIA = '1';
}
const reporters = [];
if (full) {
  for (const key of Object.keys(env)) {
    if (/^(NODE_OPTIONS|NODE_TEST_CONTEXT)$/i.test(key)) delete env[key];
  }
  const optional = 'tests/native-extension-lifecycle.test.mjs';
  const required = env.DEVAIAYE_TEST_NATIVE_EXTENSION === '1' ? targets : targets.filter(file => file !== optional);
  if (required.length !== targets.length) console.log('Optional native extension lifecycle test is disabled.');
  env.QUALIFICATION_TEST_FILES = JSON.stringify(required);
  env.QUALIFICATION_TEST_NAMES = JSON.stringify(Object.fromEntries([
    ['tests/repair-0547.test.mjs', [
      'Chrome consumers distinguish composed order, closed text, retained control meaning and changed rows',
      'numeric CLI requires operands and refuses lossy decimals before comparison',
      'catalogue finds human wording and identifies indirect native requirements']],
    ['tests/product-offer.test.mjs', 'localized offer terms and conflicting tax bases block the actual dependent read'],
    ['tests/offer-workflow.test.mjs', 'only the product price can authorize the dependent read'],
    ['tests/axe-accessibility.test.mjs', ['axe audit joins actual frame coverage and retains scope and rule evidence',
      'axe observations keep upstream caveats separate and preserve page-owned engines']],
    ['tests/battleground096.test.mjs', ['scoped close reports a pending dialog and can reconcile native closure without replay',
      'external dialog closure re-arms only a responsive original Page and never runs close again',
      'historic closure observes an enrolled creation that disappeared outside DevAiAye',
      'disposable Chrome recovers the original document after independent beforeunload cancellation',
      'explicit control tab selection preserves the owned target and verifies rather than replaying',
      'Battleground controls separate provider result, document, target, and effect']],
    [optional, 'native extension cleanup waits for disconnect and removes only its owned document'],
  ].filter(([file])=>required.includes(file))));
  reporters.push('--test-reporter=spec', '--test-reporter-destination=stdout',
    '--test-reporter=' + new URL('test-qualification.mjs', import.meta.url).href,
    '--test-reporter-destination=stderr');
}
const concurrency = process.argv.includes('--serial') ? 1 : 2;
console.log(checkout ? 'DevAiAye checkout tests and package smoke checks.' :
  'DevAiAye package smoke checks. The full regression suite is available in the source checkout.');
console.log(`Selected ${targets.length} test files. Browser suite coverage distinguishes disposable Chrome and substituted extension transports.`);
const child = spawnSync(process.execPath, ['--test', `--test-concurrency=${concurrency}`, ...reporters, ...targets], {
  cwd: fileURLToPath(root), env, stdio: 'inherit', windowsHide: true,
});
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;
