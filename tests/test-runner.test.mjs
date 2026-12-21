import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, readFile, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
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
  const smoke = "import test from 'node:test'; import assert from 'node:assert/strict'; test('packaged fixture', () => assert.ok(process.version));";
  await writeFile(path.join(tools, 'package-smoke.test.mjs'), smoke);
  const env = { ...process.env };
  const runtime = new URL('../runtime/', import.meta.url);
  env.NODE_PATH = [fileURLToPath(new URL('node_modules/', runtime)), env.NODE_PATH].filter(Boolean).join(path.delimiter);
  // The fixture starts a top-level test runner in a separate process.
  delete env.NODE_TEST_CONTEXT;
  delete env.QUALIFICATION_PLAN;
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
  const nestedSource = "import test from 'node:test'; import assert from 'node:assert/strict'; test('nested checkout case', () => assert.ok(process.version));";
  const plan=JSON.stringify({schema:1,files:{
    'tools/package-smoke.test.mjs':['0 packaged fixture'],
    'tests/fixture.test.mjs':['0 critical archive assertion'],[nested]:['0 nested checkout case']
  }});
  await writeFile(path.join(dir,'tests','qualification.json'),plan);
  const readme = 'Příliš 🐉\n';
  const files = {};
  for (const [name, text] of Object.entries({
    'tests/qualification.json': plan, 'tools/package-smoke.test.mjs': smoke,
    'tests/fixture.test.mjs': original, [nested]: nestedSource, 'README.md': readme
  })) {
    await archive.add(name, new TextReader(text));
    files[name] = createHash('sha256').update(text).digest('hex');
  }
  const receipt = JSON.stringify({schema:1,repository:'Draciste/DevAiAye',files});
  await archive.add('RELEASE-BUILD.json', new TextReader(receipt));
  await writeFile(path.join(dir, 'RELEASE-BUILD.json'), receipt);
  const doc = path.join(dir,'README.md');
  await writeFile(doc, readme);
  await writeFile(path.join(dir, env.DEVAIAYE_TEST_RELEASE_ZIP), await archive.close());
  const omitted = invoke('--full');
  assert.notEqual(omitted.status, 0);
  assert.match(omitted.output, /Missing locally: \["tests\/nested\/second\.test\.mjs"\]/);
  await mkdir(path.join(dir, 'tests/nested'));
  await writeFile(path.join(dir, nested), nestedSource);
  for (const text of ['Příliš 🐉\r\n', 'Updated\r\n', readme.trimEnd()]) {
    await writeFile(doc, text);
    const drift = invoke('--full');
    assert.notEqual(drift.status, 0);
    assert.match(drift.output, /Changed bytes: \["README\.md"\]/);
    assert.equal(drift.output.includes('Equivalent after CRLF'), text === 'Příliš 🐉\r\n');
  }
  await writeFile(doc, readme);
  const target = 'coverage žluťoučký.json';
  assert.notEqual(invoke('--evidence='+target).status, 0);
  const complete = invoke('--full', '--serial', '--evidence='+target);
  assert.equal(complete.status, 0, complete.output);
  assert.match(complete.output, /nested checkout case/);
  const recorded=JSON.parse(await readFile(path.join(dir,target),'utf8'));
  assert.equal(recorded.outcome,'complete');
  assert.equal(recorded.planSha256,files['tests/qualification.json']);
  assert.deepEqual(recorded.tests.map(row=>row.file).sort(),Object.keys(JSON.parse(plan).files).sort());
  assert.ok(recorded.tests.every(row=>row.state==='passed'));
  assert.notEqual(invoke('--full','--evidence='+target).status,0);
  assert.deepEqual(JSON.parse(await readFile(path.join(dir,target),'utf8')),recorded);
  env.NODE_OPTIONS = '--test-name-pattern=never_in_fixture';
  env.FIXTURE_FAIL = '1';
  const filtered = invoke('--full', '--serial');
  assert.notEqual(filtered.status, 0);
  assert.match(filtered.output, /decisive assertion executed/);
  delete env.FIXTURE_FAIL;
  assert.equal(invoke('--full', '--serial').status, 0);
  delete env.NODE_OPTIONS;
  env.FIXTURE_SKIP = '1';
  const skipped = invoke('--full', '--serial', '--evidence=skipped.json');
  assert.notEqual(skipped.status, 0);
  const partial=JSON.parse(await readFile(path.join(dir,'skipped.json'),'utf8'));
  assert.equal(partial.outcome,'incomplete');
  assert.equal(partial.tests.find(row=>row.file==='tests/fixture.test.mjs').state,'unexpected-skip');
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

test('full reporter requires exact, unique completed cases and excludes file summaries', async t=>{
  const {default:qualify,checkRegistrations,readPlan}=await import('../tools/test-qualification.mjs');
  const {parse}=createRequire(new URL('../runtime/package.json',import.meta.url))('acorn');
  const dir=await mkdtemp(path.join(tmpdir(),'qualification plan '));
  const filename=path.join(dir,'inventory.json');
  const file='tests/fixture.test.mjs';
  const save=cases=>writeFile(filename,JSON.stringify({schema:1,files:{[file]:cases}}));
  const old=process.env.QUALIFICATION_PLAN,exit=process.exitCode;
  t.after(async()=>{
    if(old===undefined)delete process.env.QUALIFICATION_PLAN;
    else process.env.QUALIFICATION_PLAN=old;
    process.exitCode=exit;
    await rm(dir,{recursive:true,force:true});
  });
  await save(['0 same','0 same']);
  assert.throws(()=>readPlan(filename),/duplicate/);
  await save(['0 parent','1 child']);
  process.env.QUALIFICATION_PLAN=filename;
  const parent={name:'parent',line:1,nesting:0,file};
  const child={...parent,name:'child',nesting:1};
  const check=async (rows,failAt=-1)=>{
    process.exitCode=0;
    const out=[];
    for await(const s of qualify(rows.map((data,i)=>({type:i===failAt?'test:fail':'test:pass',data}))))out.push(s);
    assert.equal(process.exitCode,out.length?1:0);
    return out.join('');
  };
  assert.equal(await check([child,parent]),'');
  for(const extra of [{name:'setup'}, {...parent,line:0}, {...parent,details:{type:'suite'}}]) {
    assert.match(await check([child,parent,extra],2),/Unattributed failure/);
  }
  assert.match(await check([child,parent],0),/Not passed: .*1 child failed/);
  assert.match(await check([child,parent],1),/Not passed: .*0 parent failed/);
  assert.match(await check([{...child,skip:'expected by fixture'},parent]),/unexpected-skip/);
  assert.match(await check([{...child,todo:true},parent]),/1 child todo/);
  assert.match(await check([{...child,name:'setup'},parent]),/missing 1/);
  for(const rows of [[],[parent],[{...parent,name:file}],[parent,child,child],[parent,child,{...child,skip:true}],
    ...[{skip:true},{todo:true},{nesting:0},{details:{type:'suite'}},{file:'another.mjs'},{name:'other'}]
      .map(change=>[parent,{...child,...change}])])
    assert.match(await check(rows),/Qualification lacks/);
  for(const fake of ["test('name')","test('name',{})","t.test('child',async()=>{})","test('name',()=>assert(true))",
    "test('name',()=>new Set())","test('name',()=>{if(2>1)return;assert.fail()})","test('name',()=>(()=>{})())",
    "test('name',()=>assert.equal(x,x))","test('name',()=>console.log('done'))"])
    assert.throws(()=>checkRegistrations(file,fake,parse),/Missing test body/);
  checkRegistrations(file,"test('one',()=>assert.ok(run()))",parse);
  checkRegistrations(file,"function real(){verify()} const alias=real; test('one',alias)",parse);
  checkRegistrations(file,"const probe={test(){}};probe.test();test('live',()=>other())",parse);
  checkRegistrations(file,"test('one',()=>{prepare();assert.equal(row.value,row.value)})",parse);
  for(const sample of ["test('one',async()=>{const result=await run();assert.equal(result,result,'expensive')})",
    "test('one',()=>{prepare();assert.ok(x===x)})","test('one',()=>{prepare();assert.deepStrictEqual(x,x)})",
    "test('one',()=>false?assert.fail():null)","test('one',()=>false&&assert.fail())",
    "test('one',()=>{for(;false;)assert.fail()})","test('one',()=>{for(const r of [])assert.fail()})",
    "test('one',()=>{try{assert.fail()}catch{}})","test('one',()=>false)","test('one',()=>assert.fail)","test('one',()=>assert.equal(1,1))",
    "test('one',()=>{if(false)assert.fail()})","test('one',()=>{const x=42;return;assert.fail()})",
    "test('one',()=>{if(true)return;assert.fail()})","test('one',async()=>{return Promise.resolve()})",
    "import * as T from 'node:test'; T['test']('one',undefined)","function cb(){run()} {const cb=undefined;test('one',cb)}",
    "test('one',async ctx=>ctx.test('child'))","function cb(ctx){ctx['test']('child',()=>{})}test('one',cb)"])
    assert.throws(()=>checkRegistrations(file,sample,parse),/Missing test body/,sample);
  for(const sample of ["test('one',undefined)","const run=test;run('alias')",
    "import {test as check} from 'node:test';check('alias',void 0)","test('one',()=>{return;assert.fail()})"])
    assert.throws(()=>checkRegistrations(file,sample,parse),/Missing test body/);
  for(const key of ['files','offers']){
    await writeFile(filename,'{"schema":1,"'+key+'":{"live":[], "liv\\u0065":[]}}');
    assert.throws(()=>readPlan(filename),/duplicate plan key/);
  }
  await save(['0 parent','1 child','0 second','1 sibling']);
  const second={...parent,name:'second'},sibling={...child,name:'sibling'};
  assert.equal(await check([sibling,second,child,parent]),'');
  assert.match(await check([child,second,sibling,parent]),/Wrong parent/);
  const native='tests/native-extension-lifecycle.test.mjs';
  const skip=async (name,reason)=>{
    await writeFile(filename,JSON.stringify({schema:1,files:{[native]:['0 '+name]}}));
    return check([{...parent,name,file:native,skip:reason}]);
  };
  const enabled=process.env.DEVAIAYE_TEST_NATIVE_EXTENSION;
  try {
    process.env.DEVAIAYE_TEST_NATIVE_EXTENSION='0';
    assert.match(await skip('new critical case',true),/Not passed/);
    const known='real companion distinguishes Page loss from actual tab removal without closing survivors';
    assert.match(await skip(known,'unrelated skip'),/Not passed/);
    assert.equal(await skip(known,true),'');
    const discarded='real companion inventories a discarded tab without waking it and preserves the other PDF';
    assert.equal(await skip(discarded,true),'');
    assert.match(await skip(discarded,'other'),/Not passed/);
    process.env.DEVAIAYE_TEST_NATIVE_EXTENSION='1';
    assert.match(await skip(known,true),/Not passed/);
    assert.match(await skip(discarded,true),/Not passed/);
  } finally {
    if(enabled===undefined)delete process.env.DEVAIAYE_TEST_NATIVE_EXTENSION;
    else process.env.DEVAIAYE_TEST_NATIVE_EXTENSION=enabled;
  }
});
