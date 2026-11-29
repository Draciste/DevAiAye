import assert from 'node:assert/strict';
import {access, mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {runInThisContext} from 'node:vm';
import {nativeCommand} from '../tools/browser-access.mjs';
import {stringifyData066} from '../tools/data-boundary066.mjs';
import {scriptValue} from '../tools/script-data.mjs';

test('script values preserve text, special data keys, and explicit absence', () => {
  const label = 'Result <em title="Résumé">café</em>\\\n\u2028\u2029';
  const data = Object.fromEntries([['label', label], ['__proto__', {label: 'metadata'}]]);
  const source = scriptValue([data, null, false, 42]);
  assert.doesNotMatch(source, /[<>\u2028\u2029]/u);
  assert.deepEqual(runInThisContext(source), [data, null, false, 42]);
  assert.equal(runInThisContext(scriptValue(label)), label);
  assert.equal(runInThisContext(scriptValue(undefined)), undefined);
});

test('script encoding preserves the caller’s inert-data validation and limits', () => {
  const limited = value => stringifyData066(value, {maxBytes: 12});
  assert.deepEqual(runInThisContext(scriptValue({text: 'a'}, limited)), {text: 'a'});
  assert.throws(() => scriptValue({text: 'long text'}, limited), {code: 'DATA_LIMIT_EXCEEDED'});
});

test('short Playwright scripts are handed off in a file and that file is cleaned up', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'devaiaye-script-transport-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  const cli = path.join(root, 'runtime', 'node_modules', '@playwright', 'cli');
  await mkdir(cli, {recursive: true});
  await writeFile(path.join(cli, 'playwright-cli.js'), `
    const {readFileSync} = require('node:fs');
    const args = process.argv.slice(2);
    const file = args.find(arg => arg.startsWith('--filename='))?.slice('--filename='.length);
    process.stdout.write(JSON.stringify({result:{args,file,source:file && readFileSync(file, 'utf8')}}));
  `);
  const source = 'async () => "short browser command"';
  const result = await nativeCommand('script-data-test', ['run-code', source], {root});
  assert.equal(result.source, source);
  assert.deepEqual(result.args, ['-s=script-data-test', 'run-code', '--filename=' + result.file, '--json']);
  await assert.rejects(access(result.file), {code: 'ENOENT'});
});
