import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, openAsBlob, realpathSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const args = process.argv.slice(2);
const full = args.includes('--full');
const noBrowser = args.includes('--no-browser');
if (full && noBrowser) throw Error('Full qualification requires browser tests.');
const outputs = args.filter(arg=>arg.startsWith('--evidence=')).map(arg=>arg.slice('--evidence='.length));
if (outputs.length && (!full || outputs.length!==1 || !outputs[0].trim())) {
  throw Error('Provide exactly one --evidence=NEW_FILE with --full.');
}
const evidence = outputs.length ? resolve(outputs[0]) : null;
if (evidence && existsSync(evidence)) throw Error('Evidence output must be a new file.');
const unknown = args.find(arg => !arg.startsWith('--evidence=') && !['--serial', '--full', '--no-browser'].includes(arg));
if (unknown) throw Error('Unknown test option ' + unknown + '. Supported options are --serial, --no-browser, --full and --evidence=NEW_FILE.');
const tests = new URL('tests/', root);
const checkout = existsSync(tests);
const allTests = checkout ? readdirSync(tests, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile()) : [];
const suites = allTests
  .filter(entry => entry.isFile() && entry.name.endsWith('.test.mjs'))
  .map(entry => relative(fileURLToPath(root), resolve(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();
if (checkout) {
  if (!suites.length) {
    throw Error('The checkout test directory contains no regression suites.');
  }
} else if (full || existsSync(new URL('.github/workflows/portability.yml', root))) {
  throw Error('Missing checkout test directory. Full coverage requires the source checkout or release ZIP.');
}
const env = { ...process.env };
if (noBrowser) {
  env.DEVAIAYE_TEST_DISPOSABLE_CHROME='0';
  env.DEVAIAYE_TEST_NATIVE_EXTENSION='0';
}
delete env.QUALIFICATION_PLAN;
delete env.QUALIFICATION_EVIDENCE;
delete env.QUALIFICATION_BUILD;
const targets = [...suites, 'tools/package-smoke.test.mjs'];
// The adapter imports these cases. Attribute their test events to the source
// without executing them twice, and compare the imported bytes with the ZIP.
const maintenance = 'tools/update/maintenance-tests.mjs';
const imported = targets.includes('tests/release-maintenance.test.mjs') ? [maintenance] : [];
if (full && !imported.length && existsSync(new URL(maintenance, root))) {
  throw Error('Missing release-maintenance test adapter.');
}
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
  const local = new Set([...allTests.map(entry=>relative(fileURLToPath(root),
    resolve(entry.parentPath,entry.name)).split(sep).join('/')), ...imported, 'tools/package-smoke.test.mjs']);
  for (const file of local) {
    if (/[?*\[\]{}]/.test(file) || (/\.test\.[cm]?[jt]sx?$/i.test(file) && !file.endsWith('.test.mjs')))
      throw Error('Unsupported or ambiguous test filename: '+file);
  }
  const changed = [];
  const lineEndings = [];
  const missing = [];
  const hashes = new Map();
  const base = realpathSync(fileURLToPath(root));
  const gitSource = existsSync(resolve(base, '.git'));
  let receipt;
  try {
    for await (const entry of reader.getEntriesGenerator()) {
      if (entry.directory) continue;
      const name = entry.filename;
      if (hashes.has(name) || /[\\:\0]/.test(name) ||
          name.split('/').some(part => !part || part === '.' || part === '..' || part.toLowerCase() === '.git'))
        throw Error('Duplicate or invalid release ZIP path: ' + name);
      if (name === maintenance || name === 'tools/package-smoke.test.mjs' || name.startsWith('tests/'))
        archived.add(name);
      const archive = Buffer.from(await entry.getData(new Uint8ArrayWriter(), { checkSignature: true }));
      hashes.set(name, createHash('sha256').update(archive).digest('hex'));
      const path = resolve(base, name);
      if (name === 'RELEASE-BUILD.json') {
        receipt = JSON.parse(archive.toString('utf8'));
        if (gitSource && !existsSync(path)) continue;
      }
      if (!existsSync(path)) { missing.push(name); continue; }
      if (relative(path, realpathSync(path)) || !statSync(path).isFile())
        throw Error('Indirect or non-regular release path: ' + name);
      const bytes = readFileSync(path);
      if (bytes.equals(archive)) continue;
      if (gitSource && name === 'RELEASE-REVISION' && bytes.equals(Buffer.from('$Format:%H$\n'))) {
        const head = spawnSync('git', ['rev-parse', '--verify', 'HEAD'], { cwd: base, timeout: 10000 });
        if (head.status === 0 && archive.equals(Buffer.from(head.stdout.toString().trim() + '\n'))) continue;
      }
      changed.push(name);
      const source = bytes.toString('utf8');
      if (!bytes.includes(0) && !archive.includes(13) && Buffer.from(source).equals(bytes) &&
          Buffer.from(source.replace(/\r\n/g, '\n')).equals(archive)) lineEndings.push(name);
    }
  } finally { await reader.close(); }
  hashes.delete('RELEASE-BUILD.json');
  if (receipt?.schema !== 1 || receipt.repository !== 'Draciste/DevAiAye' ||
      !receipt.files || Object.keys(receipt.files).length !== hashes.size ||
      [...hashes].some(([name, hash]) => receipt.files[name] !== hash))
    throw Error('Release ZIP inventory missing or inconsistent.');
  const extra = [...local].filter(name => !archived.has(name));
  if (missing.length || extra.length || changed.length) {
    throw Error('Source files differ from the release ZIP. Missing locally: ' + JSON.stringify(missing)
      + '. Only local: ' + JSON.stringify(extra) + '. Changed bytes: ' + JSON.stringify(changed)
      + (lineEndings.length ? '. Equivalent after CRLF-to-LF normalization: ' + JSON.stringify(lineEndings)
        + '. Check git ls-files --eol before retrying. Run full qualification from the extracted release ZIP to use exact bytes.' : ''));
  }
  const { readPlan, checkRegistrations } = await import('./test-qualification.mjs');
  env.QUALIFICATION_PLAN = fileURLToPath(new URL('tests/qualification.json',root));
  const plan=readPlan(env.QUALIFICATION_PLAN);
  if(evidence){
    env.QUALIFICATION_EVIDENCE=evidence;
    env.QUALIFICATION_BUILD=JSON.stringify({
      version:receipt.version??null,commit:receipt.commit??null,planSha256:hashes.get('tests/qualification.json')
    });
  }
  const expectedFiles=[...targets,...imported];
  const mismatch=[...expectedFiles.filter(file=>!plan.has(file)),...[...plan.keys()].filter(file=>!expectedFiles.includes(file))];
  if(mismatch.length)throw Error('Required test inventory differs: '+JSON.stringify(mismatch));
  const {parse}=require('acorn');
  for(const name of plan.keys())checkRegistrations(name,readFileSync(new URL(name,root),'utf8'),parse);
  console.log(`Matched ${local.size} test and fixture files to the release ZIP. Verified all ${hashes.size} source files.`);
  if(plan.has('tests/offer-workflow.test.mjs')){
    // An actual launch also detects a broken Chrome installation. Do it once
    // before scheduling the dependent suites, with no user profile attached.
    const {chromium}=require('playwright-core');
    const browser=await chromium.launch({channel:'chrome',headless:true,timeout:30000})
      .catch(cause=>{throw Error('Full qualification requires a launchable Google Chrome. Use --no-browser only for partial local checks.',{cause});});
    try { console.log('Disposable Chrome preflight '+browser.version()); }
    finally { await browser.close(); }
  }
  env.DEVAIAYE_TEST_DISPOSABLE_CHROME = '1';
  env.DEVAIAYE_TEST_REQUIRE_MEDIA = '1';
}
const reporters = [];
if (full) {
  for (const key of Object.keys(env)) {
    if (/^(NODE_OPTIONS|NODE_TEST_CONTEXT)$/i.test(key)) delete env[key];
  }
  const optional = 'tests/native-extension-lifecycle.test.mjs';
  const required = [...(env.DEVAIAYE_TEST_NATIVE_EXTENSION === '1' ? targets : targets.filter(file => file !== optional)), ...imported];
  if (targets.includes(optional) && !required.includes(optional)) console.log('Optional native extension lifecycle test is disabled.');
  env.QUALIFICATION_TEST_FILES = JSON.stringify(required);
  delete env.QUALIFICATION_TEST_NAMES;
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
