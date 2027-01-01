import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,writeFile,readFile,copyFile,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {inspectFileIdentity} from '../tools/update/diagnostics.mjs';
import {inspectDirectPlaywright} from '../tools/direct-playwright.mjs';
import {browserAvailability,chromeDistribution,chromeVersion} from '../tools/update/native-inventory.mjs';
import {context,atomic} from '../tools/update/core.mjs';
import {status} from '../tools/update/cli.mjs';
import {describeDependency,hostObservation} from '../tools/update/inventory.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const json=async p=>JSON.parse(await readFile(p,'utf8'));
async function scratch(t){
 const dir=await realpath(await mkdtemp(join(tmpdir(),'devaiaye-observation-Ž-')));
 t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:3,retryDelay:120}));
 return dir;
}

test('observed path vs descriptor, never infer from the version string, file name or same inode alone',async()=>{
 const real=await inspectFileIdentity(join(root,'RELEASE.json'),'doctor-release');
 assert.equal(real.state,'consistent');
 assert.equal(real.libuv,process.versions.uv);
 for(const failure of ['none','zero','different-device','different-size','different-inode','late-change','bigint-only','wrong-type','busy','close-failed']){
  let closed=0,reads=0;
  const get=async({bigint=false}={},open=false)=>{
   const n=x=>bigint?BigInt(x):x;
   if(open&&failure==='busy')throw Object.assign(Error('no access'),{code:'EBUSY'});
   const last=++reads>=18;
   const mismatch=!open&&(failure==='different-device'||failure==='late-change'&&last||failure==='bigint-only'&&bigint);
   return {dev:n(!open&&failure==='zero'?0:mismatch?7:4),
    ino:n(failure==='different-inode'&&open?8:9),size:n(failure==='different-size'&&open?50:60),
    isFile:()=>failure!=='wrong-type'};
  };
  const path=(_,arg)=>get(arg);
  const observed=await inspectFileIdentity('private-name','input-before-read',{lstat:path,stat:path,
   open:async()=>({stat:arg=>get(arg,true),close:async()=>{closed++;if(['busy','close-failed'].includes(failure))throw Object.assign(Error(),{code:'EIO'});}})});
  assert.equal(closed,failure==='wrong-type'?0:1);
  assert.equal(JSON.stringify(observed).includes('private-name'),false);
  if(failure==='none')assert.equal(observed.state,'consistent');
  else if(failure==='zero'){assert.equal(observed.state,'path-device-zero');assert.match(observed.next,/patched Node LTS/);}
  else if(['busy','wrong-type','close-failed'].includes(failure)){
   assert.equal(observed.state,'unverified');
   if(failure==='busy')assert.equal(observed.code,'EBUSY');
   if(failure!=='wrong-type')assert.equal(observed.cleanupCode,'EIO');
  }else assert.equal(observed.state,'inconsistent',failure);
 }
});

test('server role, extension status, package vs active evidence and incomplete local installs',async t=>{
 const real=await new BrowserAccess('package-diag').doctor(undefined,{browser:false,versions:true});
 for(const name of ['cli','playwright','mcp','devaiayeMcp']){
  assert.equal(real.checks[name].state,'matched',name);
  assert.equal(real.checks[name].evidence.running,'not-checked');
 }
 assert.equal(real.checks.playwright.evidence.core,real.checks.playwright.evidence.installed);
 assert.equal(real.checks.mcp.evidence.name,'@playwright/mcp');
 assert.equal(real.checks.devaiayeMcp.evidence.name,'@modelcontextprotocol/sdk');
 assert.equal(real.checks.chromeDevtoolsMcp.evidence.running,'not-checked');
 assert.equal(real.checks.playwrightExtension.state,'not_checked');
 assert.equal(real.checks.tabWitness.state,'packaged');
 assert.equal(real.checks.contentFilter.state,'unknown');
 const folder=await scratch(t);
 const runtime=join(folder,'runtime'),modules=join(runtime,'node_modules');
 for(const name of ['package.json','package-lock.json','node_modules/@playwright/mcp/cli.js',
    'node_modules/playwright/package.json','node_modules/playwright/index.mjs',
    'node_modules/playwright/node_modules/playwright-core/package.json']){
  const file=join(runtime,name);
  await mkdir(join(file,'..'),{recursive:true});
  await copyFile(join(root,'runtime',name),file);
 }
 const ms=join(modules,'@playwright/mcp/package.json');
 const from=join(root,'runtime/node_modules/@playwright/mcp/package.json');
 const read=async()=> (await new BrowserAccess('doctor',{root:folder}).doctor()).checks;
 assert.equal((await read()).mcp.state,'missing');
 await writeFile(ms,'{"name":"@wrong/sdk","version":"0.0.88"}');
 assert.equal((await read()).mcp.state,'invalid');
 await copyFile(from,ms);
 assert.equal((await read()).mcp.state,'matched');
 await rm(join(modules,'@playwright/mcp/cli.js'));
 assert.equal((await read()).mcp.state,'invalid');
 assert.ok((await inspectDirectPlaywright(runtime)).matchesPin);
 const core=join(modules,'playwright/node_modules/playwright-core/package.json');
 const changed=await json(core);
 changed.version='1.0.0';
 await writeFile(core,JSON.stringify(changed));
 await assert.rejects(inspectDirectPlaywright(runtime),/disagree/);
 assert.equal((await read()).playwright.state,'invalid');
 // A similarly named module in a parent must not satisfy this release's check.
 await rm(core);
 const outer=join(folder,'node_modules/playwright-core');
 await mkdir(outer,{recursive:true});
 await copyFile(join(root,'runtime/node_modules/playwright/node_modules/playwright-core/package.json'),join(outer,'package.json'));
 await assert.rejects(inspectDirectPlaywright(runtime));
 await rm(join(modules,'playwright/package.json'));
 assert.equal((await read()).playwright.state,'missing');
});

test('stale running release needs a reconnect even if another local copy has already changed',async t=>{
 const dir=await scratch(t);
 const ctx={...await context(root),stateDir:dir};
 const who=(await status(ctx,{},'0.1.0')).clientObservation;
 assert.equal(who.version,'0.1.0');assert.equal(who.disk,ctx.local);
 assert.equal(who.restartRecommended,true);
 assert.equal((await status(ctx,{},ctx.local)).clientObservation.restartRecommended,false);
 assert.equal(who.node,process.versions.node);
});

const latest='144.0.3.8',installed='143.0.3.7';
const area={channel:'stable',platform:'win64',version:latest};
const now=Date.now();
const time=new Date(now-60000).toISOString();
const release=(group,fraction,version=latest)=>({name:`chrome/platforms/win64/channels/stable/versions/${version}/releases/503881`,
 version,serving:{startTime:time},fraction,fractionGroup:group});
const distribution=rows=>chromeDistribution({releases:rows},area,now);

test('Chrome rollout is scoped to an exact channel and version. Do not sum cohorts or guess from a leading version',()=>{
 assert.equal(distribution([release('1',0),release('1',1,installed)]).state,'zero-observed');
 assert.equal(distribution([release('1',1,installed)]).state,'unknown');
 assert.equal(distribution([release('1',1),release('2',1)]).state,'full-in-observed-groups');
 assert.equal(distribution([release('1',0.5),release('2',0.5)]).state,'limited');
 assert.equal(chromeDistribution({releases:[release('1',1)],nextPageToken:'other'},area,now).state,'unknown');
 for(const sample of [release('1',-1),release('1','0.5'),release('1',1.001),release('x',1),
  {...release('1',1),version:installed},{...release('1',1),serving:{startTime:time,endTime:time}},
  {...release('1',1),serving:{startTime:'2025-02-29T10:00:00Z'}},{...release('1',1),serving:{startTime:new Date(now+3600000).toISOString()}}])
  assert.throws(()=>distribution([sample]));
 assert.throws(()=>distribution([release('1',1),release('1',1)]),/Ambiguous/);
});

test('a published build is not an offer. The selected manager can report a different deployment or a rollback',async t=>{
 const dir=await scratch(t);
 const ctx={...await context(root),stateDir:dir};
 const row={name:'Google Chrome and built-in DevTools',productSource:'google-chrome',platform:'win64',channel:'stable',
  installed,latest,rollout:distribution([release('7',0)]),rolloutObservedAt:now};
 const write=async(host,extra={})=>{
  const observation=host===null?null:hostObservation({installed,present:true,latest:'144.0.0.3',available:true,channel:'stable',source:'installation-manager',...host},time,now);
  await atomic(join(dir,'cache.json'),{dependencies:{at:now,checked:now,value:[{...row,host:observation,...extra}]}});
  return status(ctx);
 };
 const direct=await write(null);
 assert.equal(direct.dependencies[0].rolloutAssessment,'zero-observed');
 assert.equal(direct.dependencies[0].publishedNewer,true);
 assert.equal(direct.notifications.length,0);
 const snapshot=await write({});
 assert.equal(snapshot.dependencies[0].managerAvailability,'reported-available');
 assert.deepEqual(snapshot.notifications.map(x=>x.version),['144.0.0.3']);
 assert.deepEqual(snapshot.notifications[0].origins.map(x=>x.channel),['host']);
 for(const host of [{available:false},{source:'web'},{channel:'dev'},{installed:'140.0.0.1'},{latest:'139.0.0.0'}])
  assert.equal((await write(host)).notifications.length,0);
 assert.equal((await write({},{rolloutObservedAt:now-8*86400000})).dependencies[0].rolloutAssessment,'unknown');
 assert.equal(browserAvailability({...row,host:snapshot.dependencies[0].host},now+86400000).managerAvailability,'unknown');
});

test('host selector moves independently of disk and loaded process without starting its loader',async t=>{
 const dir=await scratch(t);
 const base=join(dir,'devaiaye-releases','1.2.3');
 const host=join(dir,'playwright-existing-chrome');
 await mkdir(join(base,'tools','update'),{recursive:true});
 await mkdir(host);
 for(const name of ['runtime-identity083','data-boundary066','read061-diagnostic','update/core','update/diagnostics',
   'update/cli','update/decisions','update/product','update/inventory','update/portable','update/media-paths','update/devtools-package']){
   await copyFile(join(root,'tools',name+'.mjs'),join(base,'tools',name+'.mjs'));
 }
 await atomic(join(base,'RELEASE.json'),{version:'1.2.3',sessionOriginsVersion:1});
 for(const [k,v] of Object.entries({DEVAIAYE_PREVIOUS_INSTALLATION:host,DEVAIAYE_MANAGED_RELEASES_ROOT:join(dir,'devaiaye-releases')})){
  const old=process.env[k];
  process.env[k]=v;
  t.after(()=>{if(old===undefined)delete process.env[k];else process.env[k]=old;});
 }
 const api=await import(pathToFileURL(join(base,'tools','update','cli.mjs')));
 const ctx={...await context(base),stateDir:dir};
 const who=async()=> (await api.status(ctx,{})).clientObservation;
 const record=join(host,'ACTIVE_RELEASE.json');
 assert.equal((await who()).selection,'host-selection-unverified');
 assert.equal((await who()).reconnectRequired,null);
 await atomic(record,{schema:1,version:'1.2.3',originProtocol:1});
 assert.equal((await who()).selection,'using-selected-version');
 assert.equal((await who()).reconnectRequired,false);
 await atomic(record,{schema:1,version:'1.2.4',originProtocol:1});
 const stale=await who();
 assert.deepEqual([stale.version,stale.disk,stale.selected,stale.restartRecommended],['1.2.3','1.2.3','1.2.4',true]);
 assert.match(stale.next,/reconnect/);
 assert.equal((await who()).reconnectRequired,true);
 await writeFile(record,'{"schema":1,"version":"1.2.3","version":"1.2.4","originProtocol":1}');
 assert.equal((await who()).selected,null);
 assert.equal((await who()).reconnectRequired,null);
 await atomic(record,{schema:1,version:'1.2.4',originProtocol:1});
 process.env.DEVAIAYE_MANAGED_RELEASES_ROOT=dir;
 assert.equal((await who()).selected,null);
 assert.equal((await who()).reconnectRequired,null);
});

test('direct package ownership remains separate from connection, feature and profile requirements',()=>{
 for(const [name,scope,role] of [
  ['@playwright/mcp','standard','microsoft-backup-server'],
  ['@modelcontextprotocol/sdk','standard','devaiaye-mcp'],
  ['@modelcontextprotocol/server','optional','devaiaye-mcp-v2'],
  ['chrome-devtools-mcp','chrome','chrome-diagnostic-server'],
  ['Microsoft Playwright Extension','existing-profile','existing-chrome-profile'],
  ['DevAiAye Tab Witness','optional','native-tab-observation']
 ]){
  const row=describeDependency({name,required:scope!=='optional',owner:name.startsWith('@')?'project lockfile':'host'});
  assert.equal(row.required,scope!=='optional');
  assert.deepEqual(row.purpose,{scope,role,activation:'not-checked',maintenance:name.startsWith('@')?'release-owner':'installation-owner'});
 }
});
test('The selected Playwright cache and helper files are distinct from a full browser or the release media pair',async t=>{
 const {inspectBrowserHelpers,inspectPortableProvider,expectedBuild,launchBuild}=await import('../tools/portable-provider.mjs');
 const folder=join(await scratch(t),'private','firefox-1572','chromium-1180','čtení');
 const pw={chromium:{executablePath:()=>join(folder,'chromium-1259','chrome-win64','chrome.exe')}};
 const manifest={browsers:[{name:'chromium-headless-shell',revision:'1259'},{name:'ffmpeg',revision:'1013'},{name:'winldd',revision:'1007'}]};
 assert.equal(expectedBuild(pw,'chromium'),'chromium-1259');
 assert.match(launchBuild(pw,'chromium',true),/headless shell/);
 const shell=join(folder,'chromium_headless_shell-1259','chrome-headless-shell-win64');
 const helper=join(folder,'ffmpeg-1013');
 await mkdir(shell,{recursive:true});await mkdir(helper);
 await writeFile(join(helper,'ffmpeg-win64.exe'),'data',{mode:0o755});
 await mkdir(join(shell,'chrome-headless-shell.exe'));
 const read=()=>inspectBrowserHelpers(pw,manifest,undefined,'win32','x64');
 const r=await read();
 assert.equal(r.ffmpeg.state,'executable-present');
 assert.equal(r.ffmpeg.launch,'not-tested');
 assert.equal(r.chromiumHeadlessShell.state,'unavailable');
 assert.equal(r.winldd.state,'unavailable');
 assert.doesNotMatch(JSON.stringify(r),/private/);
 await rm(join(shell,'chrome-headless-shell.exe'),{recursive:true});
 await writeFile(join(shell,'chrome-headless-shell.exe'),'data',{mode:0o755});
 assert.equal((await read()).chromiumHeadlessShell.state,'executable-present');
 for(const [platform,arch,target] of [['linux','arm64','linux-arm64'],['linux','x64','linux64'],['darwin','x64','mac-x64'],['darwin','arm64','mac-arm64']]){
  const queried=[];
  const h=await inspectBrowserHelpers(pw,manifest,p=>queried.push(p),platform,arch);
  assert.equal(queried[0],join(folder,'chromium_headless_shell-1259','chrome-headless-shell-'+target,'chrome-headless-shell'));
  assert.equal(queried[1],join(helper,platform==='linux'?'ffmpeg-linux':'ffmpeg-mac'));
  assert.equal(h.winldd,undefined);
 }
 manifest.browsers[0].revision='../../1259';
 assert.equal((await read()).chromiumHeadlessShell.state,'unverified');
 const actual=await inspectPortableProvider();
 assert.equal(actual.runtime,'imported');
 assert.match(actual.helpers.ffmpeg.defaultBuild,/^ffmpeg-\d+$/);
 assert.equal(actual.helpers.chromiumHeadlessShell.launch,'not-tested');
});
