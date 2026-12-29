import test from 'node:test';
import assert from 'node:assert/strict';
import {cp, mkdtemp, mkdir, writeFile, rm, realpath, readFile, stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {atomic,context} from '../tools/update/core.mjs';
import {status,announcement} from '../tools/update/cli.mjs';
import {workerEnvironment} from '../tools/update/notice.mjs';
import {configuredDevtools} from '../tools/update/devtools-package.mjs';
import {bootstrap} from '../tools/update/managed.mjs';
import {dependencies,hostObservation,hostTimestamp} from '../tools/update/inventory.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const mcp='chrome-devtools-mcp';
const entry=path.join(root,'bin','devaiaye.mjs');
async function sandbox(t){
  const dir=await mkdtemp(path.join(tmpdir(),'devaiaye-Č 副 '));
  const saved={...process.env};
  for(const key of ['CHROME_DEVTOOLS_MCP_PACKAGE_DIR','DEVAIAYE_UPDATE_DIR','CODEX_HOME','PATH']){
    t.after(()=>{if(saved[key]==null)delete process.env[key];else process.env[key]=saved[key];});
  }
  t.after(()=>rm(dir,{recursive:true,force:true}));
  delete process.env.CHROME_DEVTOOLS_MCP_PACKAGE_DIR;
  process.env.CODEX_HOME=dir;
  process.env.DEVAIAYE_UPDATE_DIR=dir;
  const ctx=await context(root);
  assert.ok(ctx.stateDir.startsWith(dir));
  await mkdir(ctx.stateDir,{recursive:true});
  const run=(...args)=>JSON.parse(execFileSync(process.execPath,[entry,'update',...args],{cwd:dir,
    encoding:'utf-8',windowsHide:true,env:{...process.env,DEVAIAYE_UPDATE_MODE:'manual'}}));
  return {dir,ctx,run,write:async rows=>atomic(path.join(ctx.stateDir,'cache.json'),{
    dependencies:{at:Date.now(),checked:Date.now(),value:rows}})};
}

test('the installed fallback launcher can inspect DevTools on a legacy release without loading a parent package', async t=>{
  const {dir}=await sandbox(t);
  const home=path.join(await realpath(dir),'Local 仮'),version='0.5.23';
  const legacy=path.join(home,'releases',version),marker=path.join(home,'managed.json');
  const selected=path.join(dir,'host',mcp),executable=path.join(selected,'main.js');
  const binding=path.join(legacy,'runtime','node_modules','smol-toml');
  const sentinel=path.join(dir,'parent-was-used');
  const cache=path.join(home,'maintenance','cache.json');
  const state={schema:1,repository:'Draciste/DevAiAye',active:null,previous:null,rollbackHold:false};
  await mkdir(legacy,{recursive:true});
  await atomic(marker,state);
  // An incomplete candidate lets the real installer lay down its launcher
  // but must stop before any release download, selection or activation.
  await assert.rejects(bootstrap(home,version),e=>e.phase==='check-prepared-inventory');
  assert.deepEqual(JSON.parse(await readFile(marker,'utf8')),state);
  await atomic(path.join(legacy,'RELEASE.json'),{version});
  await atomic(marker,{...state,active:version});
  await mkdir(selected,{recursive:true});
  await writeFile(path.join(selected,'package.json'),JSON.stringify({name:mcp,version:'3.4.0',bin:'main.js'}));
  await writeFile(executable,'throw Error("must not start the configured command")');
  await writeFile(path.join(dir,'config.toml'),"[mcp_servers.chrome-devtools]\ncommand='node'\nargs=["+JSON.stringify(executable)+"]\n");
  await atomic(cache,{dependencies:{at:Date.now(),checked:Date.now(),value:[
    {name:mcp,installed:'1.0.0',binding:'PATH',source:path.join(dir,'other'),latest:'1.2.0'}]}});
  // From home/bootstrap, resolving ../../runtime or searching ancestors
  // would visit this unrelated package outside the managed installation.
  const foreign=path.join(dir,'runtime','node_modules','smol-toml');
  await mkdir(foreign,{recursive:true});
  await writeFile(path.join(foreign,'index.js'),
    "require('node:fs').writeFileSync("+JSON.stringify(sentinel)+",'read')");
  const observe=(options={})=>{
    const r=JSON.parse(execFileSync(process.execPath,[path.join(home,'launch.mjs'),'update','status'],{
      cwd:dir,windowsHide:true,encoding:'utf8',env:{...process.env,DEVAIAYE_UPDATE_MODE:'manual',...options}
    }));
    assert.equal(r.installed,version);
    assert.deepEqual(r.notifications,[]);
    assert.equal(r.dependencies.length,1);
    return r.dependencies[0];
  };
  const unknown=observe();
  assert.equal(unknown.installed,null);
  assert.equal(unknown.binding,'codex-config');
  assert.match(unknown.availability,/CHROME_DEVTOOLS_MCP_PACKAGE_DIR/);
  await assert.rejects(stat(sentinel),{code:'ENOENT'});
  const explicit=observe({CHROME_DEVTOOLS_MCP_PACKAGE_DIR:selected});
  assert.equal(explicit.binding,'package-directory');
  assert.equal(explicit.installed,'3.4.0');
  assert.equal(explicit.source,await realpath(selected));
  await cp(path.join(root,'runtime','node_modules','smol-toml'),binding,{recursive:true});
  assert.equal(observe().installed,null);
  await cp(path.join(root,'runtime','package.json'),path.join(legacy,'runtime','package.json'));
  const known=observe();
  assert.equal(known.binding,'codex-config');
  assert.equal(known.source,await realpath(selected));
  assert.equal(known.installed,'3.4.0');
  await assert.rejects(stat(sentinel),{code:'ENOENT'});
});

test('DevTools package follows the selected host entry across workers and restarts, without executing it',async t=>{
  const {dir,ctx,run,write}=await sandbox(t);
  assert.equal(await configuredDevtools(),null);
  const pkg=async (base,version)=>{
    const dest=path.join(base,'node_modules',mcp);
    await mkdir(dest,{recursive:true});
    await writeFile(path.join(dest,'package.json'),JSON.stringify({name:mcp,version,bin:{[mcp]:'main.js'}}));
    const file=path.join(dest,'main.js');
    await writeFile(file,"throw Error('must never run')");
    return file;
  };
  const old=await pkg(dir,'1.2.0'),selected=await pkg(path.join(dir,'host'),'2.2.0');
  await writeFile(path.join(dir,mcp+(process.platform==='win32'?'.cmd':'')),'invalid');
  process.env.PATH=dir+path.delimiter+process.env.PATH;
  const point=pathName=>writeFile(path.join(dir,'config.toml'),
    "[mcp_servers.chrome-devtools]\ncommand='node'\nargs=["+JSON.stringify(pathName)+",'--local']\n");
  await point(selected);
  const env=workerEnvironment({...process.env,UNRELATED_SECRET:'do-not-copy'});
  assert.equal(env.CODEX_HOME,dir);
  assert.equal(env.UNRELATED_SECRET,undefined);
  const resolved=await configuredDevtools(env);
  assert.ok(resolved,'the configured MCP package must remain visible to the worker');
  assert.equal(resolved.installed,'2.2.0');
  assert.deepEqual(resolved.privacyFlags,{usageStatistics:'unspecified',performanceCrux:'unspecified'});
  const flags=async (...rest)=>{
    const args=[selected,'--no-usage-statistics','--no-performance-crux','--profile=do-not-disclose',...rest];
    await writeFile(path.join(dir,'config.toml'),
      "[mcp_servers.chrome-devtools]\ncommand='node'\nargs="+JSON.stringify(args)+"\n");
    const result=await configuredDevtools(env);
    assert.doesNotMatch(JSON.stringify(result),/do-not-disclose/);
    return result.privacyFlags;
  };
  assert.deepEqual(await flags(),{usageStatistics:'disabled-by-flag',performanceCrux:'disabled-by-flag'});
  assert.equal((await flags('--usageStatistics=true')).usageStatistics,'unverified');
  assert.equal((await flags('--performance-crux')).performanceCrux,'unverified');
  await point(selected);
  const prior=new Proxy({}, {get(){return {until:Date.now()+10000,value:{diagnostic:'no upstream in test'}};}});
  const current=(await dependencies(ctx,{prior})).find(x=>x.name===mcp);
  assert.equal(current.installed,'2.2.0');
  assert.equal(current.source,await realpath(path.dirname(selected)));
  await write([{...current,latest:'2.3.0'}]);
  assert.equal(run('status').notifications[0].version,'2.3.0');
  await point(old);
  const changed=run('status');
  assert.equal(changed.dependencies[0].installed,'1.2.0');
  assert.equal(changed.notifications.length,0);
  assert.match(changed.dependencies[0].diagnostic,/selection changed/);
  const notBin=path.join(path.dirname(selected),'other.js');
  await writeFile(notBin,'');
  await point(notBin);
  const unknown=await configuredDevtools();
  assert.equal(unknown.installed,null);
  assert.match(unknown.availability,/CHROME_DEVTOOLS_MCP_PACKAGE_DIR/);
  assert.equal((await configuredDevtools({...env,CHROME_DEVTOOLS_MCP_PACKAGE_DIR:path.dirname(selected)})).installed,'2.2.0');
});

test('host observations survive separate CLI processes with version labels, broken neighbours and distinct offers',async t=>{
  const {ctx,run,write}=await sandbox(t);
  const observedAt=new Date(Date.now()-40_000).toISOString();
  const host=latest=>hostObservation({present:true,installed:'2.0.0',latest},observedAt);
  const observed=Date.now()-3_000;
  const fork={name:mcp,owner:'package',installed:'2.0.0',latest:'2.0.1',upstreamObservedAt:observed};
  const rows=[{name:'other',host:host('1.2.4+local')},{name:'third',host:host('3.0.0-beta.2')},
    {name:'invalid',host:host('bad value')},{name:'uBlock',host:host('2.5.0')}];
  await write([...rows,{...fork,host:host('2.1.0')}]);
  const first=await status(ctx),next=run('status');
  assert.deepEqual(next.dependencies,first.dependencies);
  assert.equal(next.cacheDiagnostic,null);
 assert.deepEqual(next.dependencies.slice(0,2).map(row=>[row.host.installed,row.host.latest]),
  [['2.0.0','1.2.4+local'],['2.0.0','3.0.0-beta.2']]);
  assert.equal(next.dependencies[1].host.newer,null);
  assert.equal(next.dependencies[2].host.latest,null);
  assert.ok(next.dependencies[2].host.diagnostic);
  assert.equal(next.notifications.length,3);
  assert.deepEqual(next.notifications.filter(x=>x.name===mcp).map(x=>x.version),['2.0.1','2.1.0']);
  await write([{...fork,host:host('2.0.1')}]);
  const both=run('status').notifications;
  assert.equal(both.length,1);
  assert.deepEqual(both[0].origins.map(o=>[o.channel,o.observedAt]),[['direct',new Date(observed).toISOString()],['host',observedAt]]);
  assert.ok(both[0].origins[1].ageMs>=40000);
  run('skip','--version','2.0.1','--dependency',mcp);
  await write([null,{...fork,host:host('2.2.0')}]);
  const restarted=run('status');
  assert.match(restarted.cacheDiagnostic,/dependencies/);
  assert.deepEqual(restarted.notifications.map(o=>[o.version,o.state]),[['2.0.1','skipped'],['2.2.0','ready']]);
  assert.match(announcement(restarted),/2\.2\.0 \(host\)/);
  await write([{...fork,latest:'2.3.0',host:host('2.0.1')}]);
  assert.deepEqual(run('status').notifications.map(o=>[o.version,o.state]),[['2.0.1','skipped'],['2.3.0','ready']]);
});

test('Installed versions and latest versions keep independent labels across a restart',async t=>{
 const {ctx,run,write}=await sandbox(t);
 const observedAt=new Date(Date.now()-40_000).toISOString();
 const pairs=[
  ['1.2.3+local','1.2.4','unknown',null],
  ['2.0.0-beta.2','2.0.0-beta.11','unknown',null],
  ['1.0.0.9','1.0.0.10','older-build',true],
  ['2.0.0','2.0.0+build.2','unknown',null],
  ['3.10','3.9','newer-minor',false],
  ['1.2.0','1.2','same',false]
 ];
 const rows=pairs.map(([installed,latest],i)=>({name:'host-'+i,
  host:hostObservation({present:true,installed,latest},observedAt)}));
 await write(rows);
 for(const result of [await status(ctx),run('status')]){
  assert.equal(result.cacheDiagnostic,null);
  assert.deepEqual(result.dependencies.map(({host})=>[host.installed,host.latest,host.relativeToLatest,host.newer]),pairs);
  assert.deepEqual(result.notifications.map(n=>[n.name,n.version]),[['host-2','1.0.0.10']]);
 }
});

test('inventory timestamps reject normalized dates, missing zones, future skew and ambiguous versions',()=>{
  const leap='2024-02-29T04:05:06+01:00';
  assert.equal(hostTimestamp(leap),Date.parse('2024-02-29T03:05:06Z'));
  for(const invalid of ['2026-02-29T04:05:06Z','2025-01-01T04:05:06','2024-02-29T04:05:06+14:30',null])
    assert.equal(hostTimestamp(invalid),null);
  assert.equal(hostTimestamp(leap,Date.parse(leap)-300001),null);
  assert.equal(hostTimestamp(leap,Date.parse(leap)-300000),Date.parse(leap));
  const obs=hostObservation({present:true,installed:'2.0',latest:'02.1'},leap);
  assert.equal(obs.newer,null);
});
