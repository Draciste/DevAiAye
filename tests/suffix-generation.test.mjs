import assert from 'node:assert/strict';
import {test} from 'node:test';
import {copyFile, mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadPublicSuffix, inspectSuffixAge, sourceTime, PSL_GENERATION_NAME} from '../tools/public-suffix.mjs';
import {inspectSuffixRelease} from '../tools/check-public-suffix.mjs';
import {updatePublicSuffix} from '../tools/update-public-suffix.mjs';
import {summarizeNetwork} from '../tools/network-scope.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const file = (dir,name=PSL_GENERATION_NAME) => join(dir,'assets',name);
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(),'devaiaye-psl-'));
  t.after(() => rm(dir,{recursive:true,force:true}));
  await mkdir(join(dir,'assets'));
  for (const name of [PSL_GENERATION_NAME,'public-suffix-source.json','public-suffix-list.dat']) await copyFile(file(root,name),file(dir,name));
  return dir;
}

test('published suffix scope is verified in actual grouping with Unicode, wildcard, exception and private controls',async () => {
  const resolver = await loadPublicSuffix(root);
  const {source,changes} = await inspectSuffixRelease(root);
  assert.equal(source.commit,resolver.source.commit);
  if (source.commit === 'fb7b2f6c14cfb03225337305b59adbc9a0fadc1e') {
    assert.deepEqual([changes.added.length,changes.removed.length,changes.changedRelations],[141,13,153]);
    assert.equal(changes.added.find(x => x.rule.endsWith(' 1sol.pk')).before.relation,'same-registrable-domain');
    assert.equal(changes.added.find(x => x.rule.endsWith(' 1sol.pk')).after.relation,'other-registrable-domain');
  }
  for (const [site,url,relation] of [
    ['a.bücher.de','c.xn--bcher-kva.de','same-registrable-domain'],
    ['a.www.ck','b.www.ck','same-registrable-domain'],
    ['a.test.ck','b.test.ck','other-registrable-domain'],
    ['a.github.io','b.github.io','other-registrable-domain'],
    ['a.example.invalid','b.example.invalid','unknown']
  ]) {
    const result = summarizeNetwork([{url:'https://' + url}],{pageURL:'https://' + site,resolver});
    assert.equal(result.groups[0].relation,relation,site);
  }
  assert.equal(resolver.resolve('x.github.io').private,true);
  assert.equal(resolver.resolve('[::1]').type,'ip');
});

test('the time of receipt cannot make old source data current', () => {
  const downloadedAt = '2026-03-29T01:00:00.000Z';
  const day = 86400000;
  const source = {downloadedAt, version:'2026-03-01_01-00-00_UTC'};
  assert.equal(inspectSuffixAge(source,7,Date.parse(downloadedAt)+7*day).freshness,'within-advisory-age');
  assert.equal(inspectSuffixAge(source,7,Date.parse(downloadedAt)+7*day).sourceFreshness,'stale');
  assert.equal(inspectSuffixAge(source,7,Date.parse(downloadedAt)-1).freshness,'future');
  assert.equal(sourceTime('2026-02-29_01-00-00_UTC'),null);
  assert.equal(sourceTime('2028-02-29_01-00-00_UTC'),Date.parse('2028-02-29T01:00:00Z'));
});

test('a later download cannot roll back a newer generation. Rejection, busy writer and outage retain original bytes',async t => {
  const dir = await fixture(t);
  const bytes = await readFile(file(dir));
  const {source,dataBase64} = JSON.parse(bytes);
  const legacy = await readFile(file(dir,'public-suffix-list.dat'));
  let fetched = 0;
  let data = legacy;
  const fetchImpl = async () => {fetched++; return new Response(data)};
  const now = () => new Date(Date.parse(source.downloadedAt)+86400000);
  await updatePublicSuffix(dir,{fetchImpl,now:()=>new Date(now().getTime()-1)});
  assert.equal(fetched,0);
  assert.equal((await updatePublicSuffix(dir,{fetchImpl,now})).reason,'newer-generation-installed');
  data = Buffer.from(dataBase64,'base64').toString('utf8')+'\n// changed\n';
  await assert.rejects(updatePublicSuffix(dir,{fetchImpl,now}),/Conflicting/);
  data = data.replace('// ===END PRIVATE DOMAINS===','');
  await assert.rejects(updatePublicSuffix(dir,{fetchImpl,now}),/Incomplete/);
  data = Uint8Array.of(0xff);
  await assert.rejects(updatePublicSuffix(dir,{fetchImpl,now}),/encoded data/i);
  await assert.rejects(updatePublicSuffix(dir,{now,fetchImpl:async()=>new Response(null,{status:503})}),/503/);
  data = Buffer.from(dataBase64,'base64');
  await writeFile(file(dir)+'.lock','writer');
  await assert.rejects(updatePublicSuffix(dir,{fetchImpl,now}),{code:'PSL_UPDATE_BUSY'});
  assert.deepEqual(await readFile(file(dir)),bytes);
  await rm(file(dir)+'.lock');
  assert.equal((await updatePublicSuffix(dir,{fetchImpl,now})).updated,true);
  assert.equal((await loadPublicSuffix(dir)).source.downloadedAt,now().toISOString());
});

test('wrong headers cannot borrow the generation hash. Legacy data is not a release substitute',async t => {
  const dir = await fixture(t);
  const row = JSON.parse(await readFile(file(dir)));
  const text = Buffer.from(row.dataBase64,'base64').toString('utf8').replace(row.source.commit,'0'.repeat(40));
  row.dataBase64 = Buffer.from(text).toString('base64');
  row.source.sha256 = createHash('sha256').update(text).digest('hex');
  await writeFile(file(dir),JSON.stringify(row));
  await assert.rejects(loadPublicSuffix(dir),/COMMIT/);
  await rm(file(dir));
  assert.equal((await loadPublicSuffix(dir)).storage,'legacy');
  await assert.rejects(inspectSuffixRelease(dir),/requires/);
});

import {activeSuffix} from '../tools/public-suffix-cache.mjs';
import {networkScopeMethods} from '../tools/browser-network-scope.mjs';
import {execute} from '../tools/update/cli.mjs';

test('daily cache coordinates consumers across midnight, rejects a downgrade and preserves the last good selection', async t => {
  const dir=await fixture(t), base=join(dir,'private');
  const original=await readFile(file(dir));
  const {source,dataBase64}=JSON.parse(original);
  const bytes=Buffer.from(dataBase64,'base64').toString('utf8');
  const delta=86400000;
  const initial=Math.ceil(Date.parse(source.downloadedAt)/delta)*delta+delta-200;
  const version=ms=>new Date(ms).toISOString().slice(0,19).replace('T','_').replaceAll(':','-')+'_UTC';
  const create=(at,key)=>bytes.replace(source.version,version(at)).replace(source.commit,'7'.repeat(40))
    .replace('// ===END PRIVATE DOMAINS===',key+'\n// ===END PRIVATE DOMAINS===');
  const sample=create(initial,'u-test-suffix.invalid');
  let calls=0, response=sample;
  const get=(now,options={})=>activeSuffix(dir,{base,now,mode:'auto',refresh:'explicit',fetchImpl:async(url,params)=>{
    calls++;
    assert.equal(url,'https://publicsuffix.org/list/public_suffix_list.dat');
    assert.equal(params.redirect,'error');
    assert.equal(params.credentials,'omit');
    assert.equal(params.referrerPolicy,'no-referrer');
    assert.equal(params.headers,undefined);
    assert.equal(params.body,undefined);
    return new Response(response);
  },...options});
  const first=await Promise.all(Array.from({length:6},()=>get(initial)));
  assert.equal(first.filter(x=>x.maintenance.state==='updated').length,1);
  assert.equal(calls,1);
  const next=await get(initial+400);
  assert.equal(next.storage,'user-cache');
  assert.equal(next.resolve('tenant.u-test-suffix.invalid').private,true);
  assert.equal((await get(initial+delta-1)).source.sha256,next.source.sha256);
  assert.equal(calls,1);
  response=bytes;
  assert.equal((await get(initial+delta)).maintenance.state,'older-response');
  assert.equal((await get(initial+delta+400)).maintenance.state,'daily-limit');
  response='<html></html>';
  const down=await get(initial+2*delta);
  assert.equal(down.maintenance.state,'download-or-validation-failed');
  assert.equal(down.source.sha256,next.source.sha256);
  response=create(initial+3*delta,'another.invalid');
  assert.equal((await get(initial+3*delta)).source.version,version(initial+3*delta));
  assert.equal((await get(initial+4*delta,{mode:'bundled'})).storage,'generation');
  await writeFile(file(join(base,'public-suffix-v1','slot-1')),'{"schema":1}');
  const fallback=await get(initial+4*delta,{refresh:false});
  assert.equal(fallback.source.sha256,next.source.sha256);
  assert.equal(fallback.maintenance.rejectedSlots,1);
  assert.equal(calls,4);
  assert.deepEqual(await readFile(file(dir)),original);
});

test('same data drives the real network consumer and cached CLI. Manual mode, changed page and empty response cannot cause refresh or misattribution', async t=>{
  const dir=await fixture(t);
  const prior=process.env.DEVAIAYE_UPDATE_DIR,mode=process.env.DEVAIAYE_PSL_MODE;
  process.env.DEVAIAYE_UPDATE_DIR=dir;
  process.env.DEVAIAYE_PSL_MODE='manual';
  t.after(()=>{
    if(prior===undefined)delete process.env.DEVAIAYE_UPDATE_DIR;else process.env.DEVAIAYE_UPDATE_DIR=prior;
    if(mode===undefined)delete process.env.DEVAIAYE_PSL_MODE;else process.env.DEVAIAYE_PSL_MODE=mode;
  });
  const result=await execute(['status'],root);
  const fake={root,leases:new Map([[7,{}]]),identity:async()=>({url:'https://user-a.github.io',document:'1'}),
    readResponses:async()=>({state:'observing',records:[{url:'https://user-b.github.io/dont-log?secret=1'}]})};
  const read=()=>networkScopeMethods.networkSummary.call(fake,{tabId:7},{maxBytes:4096});
  const q=await read();
  assert.equal(q.suffixSource.sha256,result.publicSuffix.source.sha256);
  assert.equal(q.groups[0].relation,'other-registrable-domain');
  assert.equal(q.suffixStatus.maintenance.state,'local-only');
  assert.doesNotMatch(JSON.stringify(q),/secret|dont-log/);
  let count=0;fake.identity=async()=>({url:'https://example.test',document:String(count++)});
  await assert.rejects(read(),/changed/);
  fake.readResponses=async()=>({state:'unavailable'});
  assert.equal((await read()).counts,null);
});

import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {workerEnvironment} from '../tools/update/notice.mjs';

test('ordinary separate Node consumers refresh once per day by default, including after a failed transfer',async t=>{
  const dir=await fixture(t);
  await copyFile(join(root,'RELEASE.json'),join(dir,'RELEASE.json'));
  const {source}=JSON.parse(await readFile(file(dir)));
  const start=Date.parse(source.downloadedAt)+86400001;
  const code=`
    import {activeSuffix} from './tools/public-suffix-cache.mjs';
    import {readFileSync} from 'node:fs';
    import {join} from 'node:path';
    const [root,stamp,reject]=process.argv.slice(1);
    let attempts=0;
    globalThis.fetch=async (url)=>{
      if(url!=='https://publicsuffix.org/list/public_suffix_list.dat')throw Error('wrong destination');
      attempts++;
      return reject==='1'?new Response(null,{status:503}):
        new Response(Buffer.from(JSON.parse(readFileSync(join(root,'assets','public-suffix-generation.json'))).dataBase64,'base64'));
    };
    const {maintenance,source}=await activeSuffix(root,{refresh:true,now:Number(stamp)});
    console.log(JSON.stringify({maintenance,source,attempts}));
  `;
  const run=async (stamp,fail,mode={})=>{
    const env=workerEnvironment({...process.env,DEVAIAYE_UPDATE_DIR:join(dir,'state'),DEVAIAYE_PSL_MODE:'auto'});
    const {stdout}=await promisify(execFile)(process.execPath,['--input-type=module','-e',code,dir,String(stamp),fail?'1':'0'],
      {env:{...env,...mode},cwd:root,windowsHide:true,timeout:30000});
    return JSON.parse(stdout);
  };
  for (const mode of [{CI:'1'},{DEVAIAYE_PSL_MODE:'manual'},{DEVAIAYE_UPDATE_MODE:'manual'}]) {
    assert.equal((await run(start,false,mode)).attempts,0);
  }
  const group = await Promise.all([0,1,2,3].map(i=>run(start+i,true)));
  assert.equal(group.reduce((sum,row)=>sum+row.attempts,0),1);
  const retry=await run(start+9000);
  assert.equal(retry.attempts,0);
  assert.equal(retry.maintenance.attemptUnconfirmed,true);
  const next=await run(start+86400008);
  assert.equal(next.maintenance.state,'confirmed');
  assert.equal(next.attempts,1);
  assert.equal(next.maintenance.attemptUnconfirmed,false);
  assert.equal((await run(start+86400009)).source.downloadedAt,next.source.downloadedAt);
});

test('the first ordinary network summary switches tenant grouping and the CLI sees the very same data',async t=>{
  const dir=await fixture(t);
  await copyFile(join(root,'RELEASE.json'),join(dir,'RELEASE.json'));
  const original=await readFile(file(dir));
  const env=workerEnvironment({...process.env,DEVAIAYE_UPDATE_DIR:join(dir,'state'),DEVAIAYE_PSL_MODE:'auto'});
  const code=`
    import {networkScopeMethods} from './tools/browser-network-scope.mjs';
    import {execute} from './tools/update/cli.mjs';
    import {readFileSync} from 'node:fs';
    import {join} from 'node:path';
    const root=process.argv[1];
    const {source,dataBase64}=JSON.parse(readFileSync(join(root,'assets','public-suffix-generation.json')));
    const day=86400000;
    let now=Date.parse(source.downloadedAt)+day-1;
    Date.now=()=>now;
    let requests=[];
    const data=Buffer.from(dataBase64,'base64').toString('utf8')
      .replace(source.commit,'1'.repeat(40))
      .replace(source.version,new Date(now-300000).toISOString().slice(0,19).replace('T','_').replaceAll(':','-')+'_UTC')
      .replace('// ===END PRIVATE DOMAINS===','test-psl.example.com\\n// ===END PRIVATE DOMAINS===');
    globalThis.fetch=async (url,options)=>{
      requests.push([url,Object.keys(options).sort(),options.credentials,options.redirect,options.referrerPolicy]);
      if(requests.length>1)throw Error('offline');
      return new Response(data);
    };
    const f={root,leases:new Map([[1,{}]]),identity:async()=>({url:'https://tenant-a.test-psl.example.com/',document:'9'}),
      readResponses:async()=>({state:'observing',records:[{url:'https://tenant-b.test-psl.example.com/file?private=test'}]})};
    const read=()=>networkScopeMethods.networkSummary.call(f,{tabId:1},{maxBytes:4096});
    const old=await read();now++;
    const fresh=await read(),report=await execute(['psl'],root);
    now+=day;
    const offline=await read(),again=await read();
    console.log(JSON.stringify({old,fresh,report,offline,again,requests}));
  `;
  const {stdout}=await promisify(execFile)(process.execPath,['--input-type=module','-e',code,dir],
    {env,cwd:root,windowsHide:true,timeout:30000});
  const {old,fresh,report,offline,again,requests}=JSON.parse(stdout);
  assert.equal(old.groups[0].relation,'same-registrable-domain');
  assert.equal(old.suffixStatus.maintenance.state,'within-day');
  assert.equal(fresh.groups[0].relation,'other-registrable-domain');
  assert.equal(fresh.groups[0].privateSuffix,true);
  assert.notEqual(fresh.suffixSource.sha256,old.suffixSource.sha256);
  assert.equal(fresh.suffixStatus.maintenance.state,'updated');
  assert.deepEqual(report.source,fresh.suffixSource);
  assert.equal(report.maintenance.state,'within-day');
  assert.equal(offline.suffixStatus.maintenance.state,'download-or-validation-failed');
  assert.equal(again.suffixStatus.maintenance.state,'daily-limit');
  for(const entry of [offline,again]){
    assert.deepEqual(entry.groups,fresh.groups);
    assert.deepEqual(entry.suffixSource,fresh.suffixSource);
    assert.equal(entry.suffixStatus.maintenance.attemptUnconfirmed,true);
  }
  assert.equal(requests.length,2);
  for(const request of requests)assert.deepEqual(request,['https://publicsuffix.org/list/public_suffix_list.dat',['credentials','redirect','referrerPolicy','signal'],'omit','error','no-referrer']);
  assert.doesNotMatch(stdout,/private=test/);
  assert.deepEqual(await readFile(file(dir)),original);
});

test('partial transfer statuses cannot promote even plausible data or evict the previous distinct list on reconfirmation',async t=>{
  const dir=await fixture(t),base=join(dir,'cache');
  const {source,dataBase64}=JSON.parse(await readFile(file(dir)));
  let now=Date.parse(source.downloadedAt),day=86400000;
  const body=(n)=>Buffer.from(dataBase64,'base64').toString('utf8')
    .replace(source.version,new Date(now-100000).toISOString().slice(0,19).replace('T','_').replaceAll(':','-')+'_UTC')
    .replace(source.commit,String(n).repeat(40));
  const check=(data,status=200)=>activeSuffix(dir,{base,now,refresh:'explicit',mode:'auto',
    fetchImpl:async()=>new Response(data,{status})});
  now+=day;
  for (const headers of [{'content-range':'bytes 0-19/500'},{'content-length':'5'}]) {
    const bad=await activeSuffix(dir,{base,now,refresh:'explicit',mode:'auto',
      fetchImpl:async()=>new Response(body(4),{headers})});
    assert.equal(bad.maintenance.state,'download-or-validation-failed');
    assert.equal(bad.source.sha256,source.sha256);
    now+=day;
  }
  const original=await check(body(1));
  assert.equal(original.maintenance.state,'updated');
  now+=day;
  const next=body(2),current=await check(next);
  assert.notEqual(current.source.sha256,original.source.sha256);
  now+=day;
  const confirmed=await check(next);
  assert.equal(confirmed.maintenance.state,'confirmed');
  now+=day;
  const partial=await check(body(3),206);
  assert.equal(partial.maintenance.state,'download-or-validation-failed');
  assert.equal(partial.source.sha256,current.source.sha256);
  await writeFile(file(join(base,'public-suffix-v1','slot-'+confirmed.slot)),'{}');
  const backup=await activeSuffix(dir,{base,now,mode:'auto'});
  assert.equal(backup.maintenance.rejectedSlots,1);
  assert.equal(backup.source.sha256,original.source.sha256);
});
