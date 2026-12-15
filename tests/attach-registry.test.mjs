import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, symlink, writeFile, rm, readFile, readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {inspectRegistryCompatibility, upstreamRegistryScope, withAttachCollisionGuard} from '../tools/attach-collision.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const cliPath='runtime/node_modules/@playwright/cli';
const cliReq=createRequire(path.join(root,cliPath,'playwright-cli.js'));
const registrySource=cliReq.resolve('playwright-core/lib/tools/cli-client/program');
const registry=path.join(path.dirname(registrySource),'registry.js');
async function sandbox(t){
 const temp=await mkdtemp(path.join(tmpdir(),'devaiaye-registry-'));
 t.after(()=>rm(temp,{recursive:true,force:true}));
 const env={PLAYWRIGHT_MCP_EXTENSION_TOKEN:'dummy',PWTEST_DAEMON_SESSION_DIR:path.join(temp,'daemon'),LOCALAPPDATA:temp};
 return {temp,env,stateRoot:path.join(temp,'state')};
}
test('real release attach reaches the transport and does not touch Chrome',async t=>{
 const {stateRoot,env}=await sandbox(t);
 const session='probe'+process.pid, calls=[];
 const client=new BrowserAccess(session,{root,env,stateRoot,command:async(id,args)=>{
  calls.push([id,args[0]]);throw Error('offline test stop');
 }});
 const report=await client.doctor(undefined,{browser:false});
 assert.equal(report.checks.attachRegistry.state,'compatible');
 assert.equal(report.checks.attachRegistry.evidence.cli,report.checks.cli.evidence.installed);
 await assert.rejects(client.attach(),e=>e.connectionDiagnostic?.phase==='attach-command');
 assert.deepEqual(calls,[[session,'attach']]);
});
test('workspace identity and collisions agree with the installed Playwright registry',async t=>{
 const {temp,env}=await sandbox(t);
 const cwd=path.join(temp,'žluťoučký 日本語');
 await mkdir(cwd);
 for(const marked of [false,true]){
  if(marked)await mkdir(path.join(cwd,'.playwright'));
  const opts={root,cwd,session:'fixture',env};
  const scope=await upstreamRegistryScope(opts);
  const upstream=()=>{
   const p=spawnSync(process.execPath,['-e',[
    "const reg=require(process.argv[1]), c=reg.createClientInfo();",
    "reg.Registry.load().then(r=>console.log(JSON.stringify([reg.baseDaemonDir(),reg.clientKey(c),c.workspaceDirHash,!!r.entry(c,'fixture')])));"
   ].join(''),registry],{cwd,env:{...env,SystemRoot:process.env.SystemRoot??''},encoding:'utf8',timeout:15000});
   assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout);
  };
  const expected=[scope.base,scope.workspaceKey,scope.workspaceHash];
  assert.deepEqual(upstream(),[...expected,false]);
  const folder=path.join(scope.base,marked?'different':scope.workspaceHash);
  await mkdir(folder,{recursive:true});
  const file=path.join(folder,'fixture.session');
  const data=marked?{workspaceDir:scope.workspaceKey}:{};
  await writeFile(file,JSON.stringify({...data,name:'unrelated'}));
  assert.equal(await withAttachCollisionGuard(opts,async()=>true),true);
  await writeFile(file,JSON.stringify(data));
  assert.deepEqual(upstream(),[...expected,true]);
  const alias={...opts,session:'FIXTURE'};
  const sameFile=await readFile(path.join(folder,'FIXTURE.session')).then(()=>true,e=>{if(e.code!=='ENOENT')throw e;return false;});
  if(sameFile)await assert.rejects(withAttachCollisionGuard(alias,async()=>true),{code:'ATTACH_SESSION_COLLISION'});
  else assert.equal(await withAttachCollisionGuard(alias,async()=>true),true);
  if(process.platform==='win32'){
   const clone={...env,Pwtest_Daemon_Session_Dir:scope.base};
   delete clone.PWTEST_DAEMON_SESSION_DIR;
   assert.equal((await upstreamRegistryScope({...opts,env:clone})).base,scope.base);
  }
  await assert.rejects(withAttachCollisionGuard(opts,async()=>true),{code:'ATTACH_SESSION_COLLISION'});
  await writeFile(file,'{');
  await assert.rejects(withAttachCollisionGuard(opts,async()=>true),{code:'ATTACH_REGISTRY_UNKNOWN'});
  await rm(file);
 }
});
test('registry follows the child cwd across aliases and missing provider directories',async t=>{
 const {temp,env}=await sandbox(t);
 const physical=path.join(temp,'real'),alias=path.join(temp,'alias');
 await mkdir(physical);
 await mkdir(path.join(physical,'.playwright'));
 await symlink(physical,alias,process.platform==='win32'?'junction':'dir');
 const cwd=path.join(alias,'state','provider');
 const opts={root,cwd,session:'alias',env:{...env,PWTEST_DAEMON_SESSION_DIR:'../daemon'}};
 const staged=await upstreamRegistryScope(opts);
 await mkdir(cwd,{recursive:true});
 if(process.platform!=='win32')await symlink('missing',path.join(cwd,'.playwright'));
 const observed=spawnSync(process.execPath,['-e',[
  "const reg=require(process.argv[1]), c=reg.createClientInfo();",
  "console.log(JSON.stringify({base:require('node:path').resolve(reg.baseDaemonDir()),workspaceKey:reg.clientKey(c),workspaceHash:c.workspaceDirHash}));"
 ].join(''),registry],{cwd,env:{...opts.env,SystemRoot:process.env.SystemRoot??''},encoding:'utf8',timeout:15000});
 assert.equal(observed.status,0,observed.stderr);
 const actual=JSON.parse(observed.stdout);
 assert.deepEqual(staged,actual);
 assert.deepEqual(await upstreamRegistryScope(opts),actual);
 const redirected={...opts,env:{...env,PWTEST_DAEMON_SESSION_DIR:path.join(alias,'linked-registry')}};
 await assert.rejects(withAttachCollisionGuard(redirected,async()=>assert.fail('dispatch')),{code:'ATTACH_REGISTRY_UNKNOWN'});
 await assert.rejects(readdir(path.join(physical,'linked-registry')),{code:'ENOENT'});
 // Exercise a physical registry separately from the child cwd alias.
 const folder=path.join(env.PWTEST_DAEMON_SESSION_DIR,actual.workspaceHash);
 await mkdir(folder,{recursive:true});
 await writeFile(path.join(folder,'alias.session'),JSON.stringify({workspaceDir:actual.workspaceKey}));
 await assert.rejects(withAttachCollisionGuard({...opts,env},async()=>assert.fail('dispatch')),{code:'ATTACH_SESSION_COLLISION'});
});
test('adjacent CLI and core versions follow the registry contract including hoisting and wrong implementations',async t=>{
 const {temp,env,stateRoot}=await sandbox(t);
 const code=await readFile(registry);
 for(const [index,ver] of ['1.65.0-alpha-2026-10-30','1.66.0','1.67.2','1.68.0-alpha-2027-01-01'].entries()){
  const folder=path.join(temp,'install'+index), cli=path.join(folder,cliPath);
  const core=path.join(index%2?folder+'/runtime':cli,'node_modules/playwright-core');
  const tools=path.join(core,'lib/tools/cli-client');
  await mkdir(tools,{recursive:true});await mkdir(cli,{recursive:true});
  const manifest={name:'@playwright/cli',version:'0.1.'+(24+index*2),dependencies:{'playwright-core':ver}};
  await writeFile(path.join(cli,'package.json'),JSON.stringify(manifest));
  await writeFile(path.join(cli,'playwright-cli.js'),'');
  await writeFile(path.join(core,'package.json'),JSON.stringify({name:'playwright-core',version:ver}));
  await writeFile(path.join(tools,'program.js'),'');
  const f=path.join(tools,'registry.js');
  await writeFile(f,code);
  assert.equal((await inspectRegistryCompatibility(folder)).state,'compatible');
  await writeFile(f,'// release metadata 日本語\r\n'+code.toString().replace(/\r?\n/g,'\r\n'));
  assert.equal((await inspectRegistryCompatibility(folder)).state,'compatible');
  await writeFile(f,code.toString()+'\nexports.clientKey = () => "different";');
  const client=new BrowserAccess('notreserved'+index,{root:folder,env,stateRoot,command:async()=>assert.fail('dispatch')});
  await assert.rejects(client.attach(),e=>e.code==='ATTACH_REGISTRY_UNSUPPORTED'&&e.dispatch==='not-attempted'&&
   e.connectionDiagnostic?.next.includes('doctor.attachRegistry'));
  await assert.rejects(readdir(client.dir),{code:'ENOENT'});
  await writeFile(f,code);
  await writeFile(path.join(core,'package.json'),JSON.stringify({name:'playwright-core',version:'1.44.0'}));
  assert.equal((await inspectRegistryCompatibility(folder)).state,'unsupported');
 }
});
