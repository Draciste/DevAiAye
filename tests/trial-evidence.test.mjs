import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {prepare,compare} from '../tools/compare-trials.mjs';
import {downloadMethods} from '../tools/browser-downloads.mjs';

function example(options={},extra={}) {
 const arms=['base','candidate'];
 const raw=JSON.stringify({schema:1,arms,rounds:1,currency:'EUR',costBasis:'estimated',
  tasks:['one','two','three','four'].map((id,i)=>({id,target:'A',condition:'ctx',result:'saved',
   family:i<2?'shop':'list',...options})),...extra});
 const {planSha256,plan}=prepare(raw);
 const runs={planSha256,rows:[]},checks={planSha256,rows:[]};
 for(const arm of arms)for(const [i,t] of plan.tasks.entries()){
  const key={arm,task:t.id,round:1,attempt:1,ticket:arm+'-'+t.id};
  const pass=arm==='base'?i<3:i>=2;
  runs.rows.push({...key,condition:t.condition,claim:'done',actions:1,elapsedMs:1,humanMs:0,costMicros:10,
    runner:pass?'passed':'failed',review:pass?'passed':'failed',bytesRead:32});
  checks.rows.push({...key,proof:key.ticket+'.txt',target:t.target,result:pass?t.result:'not saved',route:null,effects:'clean',cleanup:'clean'});
 }
 return {r:runs.rows,c:checks.rows,go:opts=>compare(raw,runs,checks,opts),planSha256};
}

test('a later reversal or inconclusive observation cannot be billed as a clean completion',()=>{
 const {r,c,go}=example();
 r.push({...r[0],ticket:'again',attempt:2});
 c.push({...c[0],ticket:'again',attempt:2,proof:'last',result:'not saved'});
 for(const last of ['not saved',null]){
  c.at(-1).result=last;
  const arm=go().arms[0];
  assert.equal(arm.completedIncludingRetries,3);
  assert.equal(arm.cleanCompletions,2);
  assert.equal(arm.costMicrosPerCleanCompletion,25);
  assert.deepEqual(arm.unconfirmedAfterPass,['again']);
 }
 c.at(-1).result='saved';
 assert.equal(go().arms[0].cleanCompletions,3);
 assert.equal(go().arms[0].bytesRead,160);
 r[0].bytesRead=null;
 assert.equal(go().arms[0].bytesRead,null);
});

test('withheld judgments reverse apparent ranking without changing first outcomes or the plan',()=>{
 const {r,go}=example();
 for(const i of [4,5])r[i].review='pending';
 const x=go();
 assert.deepEqual(x.arms.map(a=>a.first.passed),[3,2]);
 assert.deepEqual(x.sensitivity.commonReview.runnerPasses,[1,2]);
 assert.deepEqual(x.sensitivity.commonReview.runnerRates,[0.5,1]);
 assert.equal(x.sensitivity.commonReview.size,2);
 assert.deepEqual(x.sensitivity.excludingFamily.find(f=>f.family==='shop').firstPasses,[1,2]);
 assert.deepEqual(x.sensitivity.excludingFamily.find(f=>f.family==='list').firstPasses,[2,0]);
 assert.deepEqual(x.sensitivity.excludedReviewPairs,['one/1','two/1']);
 assert.equal(x.sensitivity.directionReversed,true);
 for(const row of r)row.review='pending';
 assert.deepEqual(go().sensitivity.commonReview.runnerRates,[null,null]);
 assert.equal(go().sensitivity.directionReversed,null);
 r[0].review=r[4].review='passed'; r[0].condition='moved';
 assert.deepEqual(go().sensitivity.commonReview.runnerRates,[null,null]);
});

test('matching reviewers can share an error and a missing run is distinct from pending',()=>{
 const {r,c,go}=example();
 c[2].result=c[6].result='not saved';
 r[0].review='pending';r.splice(1,1);c.splice(1,1);
 const x=go();
 assert.deepEqual(x.sensitivity.sharedFalseAccept,['three/1']);
 assert.equal(x.arms[0].first.missing,1);
 assert.equal(x.evaluation.byArm[0].pending,1);
 assert.equal(x.sensitivity.allRunners.size,3);
 assert.equal(x.arms[0].bytesRead,null);
});

test('independent typed facts distinguish object, confirmation, delivery and missing proof',()=>{
 const facts={draft:'návrh-東京',persisted:true,receipts:1,muted:false};
 const {c,go}=example({facts});
 for(const row of c)row.facts={...facts};
 assert.equal(go().arms[0].first.passed,3);
 for(const [key,value] of [['persisted',false],['draft','B'],['receipts',2],['muted',0]]){
  c[0].facts={...facts,[key]:value};
  const out=go().pairs[0].trials[0][0];
  assert.equal(out.state,'failed');
  assert.deepEqual(out.reasons,['fact-'+key+'-mismatch']);
  assert.ok(!JSON.stringify(out).includes(facts.draft));
 }
 c[0].facts={...facts,persisted:null}; delete c[0].facts.draft;
 assert.equal(go().arms[0].first.unverified,1);
 c[0].facts.receipts=0;
 assert.equal(go().arms[0].first.failed,2);
 for(const bad of [{},{counter:null},{foo:[]},{'bad key':true},{k:1.2},{v:' '},{w:Number.MAX_SAFE_INTEGER+1}])
  assert.throws(()=>example({facts:bad}));
 for(const bad of [{...facts,fake:0},{...facts,muted:[]},null]){
  c[0].facts=bad;assert.throws(go);
 }
});

test('local proof verification binds typed facts even if field order differs',async t=>{
 const facts={record:'č.1',selected:true};
 const {c,go,planSha256}=example({facts});
 const proofDirectory=await mkdtemp(join(tmpdir(),'receipt-'));
 t.after(()=>rm(proofDirectory,{force:true,recursive:true}));
 for(const row of c){
  const {proof,...fields}=row;
  const bytes=JSON.stringify({planSha256,evidence:'fixture',observation:{...fields,facts}});
  row.facts={selected:true,record:'č.1'};
  row.proof=createHash('sha256').update(bytes).digest('hex');
  await writeFile(join(proofDirectory,row.proof+'.json'),bytes);
 }
 const opts={proofDirectory,expectedPlanSha256:planSha256};
 assert.equal(go(opts).verifiedProofs,c.length);
 c[1].facts.selected=false;
 assert.throws(()=>go(opts),/Proof does not match/);
});

test('targeted reads separate recovered and spoiled pairs from missed and unknown follow-ups',()=>{
 const {r,go}=example({},{followUp:{arm:'candidate',triggers:['gap','conflict']}});
 for(const [i,n] of [4,5,6,7].entries()){
  r[n].trigger=i===1?'none':'gap';
  r[n].followedUp=i!==1;
 }
 const s=go().followUp;
 assert.deepEqual(s.rescued,['four/1']);
 assert.deepEqual(s.spoiled,['one/1']);
 assert.deepEqual(s.missed,['two/1']);
 assert.deepEqual(s.unchanged,['three/1']);
 r[7].followedUp=false;
 assert.deepEqual(go().followUp.deviations,['four/1']);
 r[7].trigger='invented';
 assert.throws(go);
 assert.throws(()=>example({},{followUp:{arm:'base',triggers:['none']}}));
});

const url='https://example.test/download';
const start=(guid='a',suffix='')=>({method:'Page.downloadWillBegin',params:{guid,url:url+suffix,suggestedFilename:'same.pdf'}});
const progress=(state='completed',guid='a',receivedBytes=3)=>({method:'Page.downloadProgress',params:{guid,state,receivedBytes,totalBytes:3}});
async function observer(...pages){
 let cursor=0;
 const client={...downloadMethods,watch:async()=>({handle:{connectionDocument:'doc'},expiresAt:Date.now()+60000}),
  cdp:async()=>{},readWatch:async()=>{
   const page=pages.shift()??{entries:[]};
   return {tabId:1,...page,entries:page.entries.map(e=>({...e,seq:++cursor})),cursor};
  }};
 const handle=await client.prepareDownload(1,{url});
 handle.activeOperation={id:'op',baseline:0,knownGuids:[],candidateGuids:[]};
 return {handle,client,read:()=>client.downloadStatus(handle)};
}
test('duplicate download notices, two GUIDs and a resumed transfer are counted separately',async()=>{
 const {read}=await observer({entries:[start(),start(),progress('inProgress','a',2),progress('inProgress','a',1),
  progress(),progress(),start('b'),progress('completed','b'),start('foreign','/other')]});
 const r=await read();
 assert.equal(r.state,'completed');
 assert.equal(r.operationObservation.candidates.length,2);
 assert.equal(r.items[0].beginEvents,2);
 assert.equal(r.items[0].terminalEvents,2);
 assert.equal(r.items[1].beginEvents,1);
 assert.equal(r.operationObservation.state,'ambiguous');
 assert.equal(r.observation.distinctGuids,2);
 assert.equal(r.observation.fileDelivery,'unverified');
});
test('contradictory terminal events and invalid progress make uncertainty sticky across waits',async()=>{
 for(const next of [progress('canceled'),progress('inProgress'),progress('completed','a',2),progress('bogus'),
  progress('completed','a',-1),start('a','/different')]){
  const {read,client,handle}=await observer({entries:[start(),progress()]},{entries:[next]});
  assert.equal((await read()).state,'completed');
  const r=await client.waitDownload(handle,{timeoutMs:0});
  assert.equal(r.state,'unknown');
  assert.equal(r.items[0].state,'unknown');
  assert.equal(r.operationObservation.candidateState,'unknown');
  assert.equal((await read()).state,'unknown');
 }
});
test('rejected download observations preclude completion even with an apparently valid candidate',async()=>{
 const {read}=await observer({entries:[start(),progress()],rejected:1});
 const r=await read();
 assert.equal(r.state,'unknown');
 assert.equal(r.operationObservation.candidateState,'unknown');
 assert.equal(r.observation.lost,true);
});

import {localArtifactDispatch} from '../tools/local-dispatch.mjs';
const select=localArtifactDispatch.selectEventWindow;
const windowFor=(until,events)=>select({until,elapsedMs:3600000,events});
test('elapsed event windows separate start, overlap, endpoint and repeated play identities',()=>{
 const time=clock=>'2026-03-28T'+clock+':00+01:00';
 const events=[['a','09:05','09:09'],['b','09:04','09:07'],['c','09:07','09:08'],['d','10:07','10:10'],
  ['e','09:01'],['f','10:06'],['g','10:06'],['c','09:07','09:08']].map(([id,a,b])=>({id,start:time(a),end:b?time(b):null}));
 const r=windowFor(time('10:07'),events);
 assert.deepEqual(r.started,['c','f','g']);
 assert.deepEqual(r.overlapping,['a','c','f','g']);
 assert.deepEqual(r.outside,['b','d']);
 assert.deepEqual(r.uncertainOverlap,['e']);
 assert.equal(r.duplicateRows,1);
 assert.equal(r.overlapComplete,false);
 assert.equal(r.startedComplete,true);
});

test('both clock transitions use elapsed time and preserve conflicts across equivalent offsets',()=>{
 const spring=windowFor('2026-03-29T03:07:00+02:00',[{id:'one',start:'2026-03-29T01:08:00+01:00'}]);
 assert.equal(spring.fromInclusive,'2026-03-29T00:07:00.000Z');
 assert.deepEqual(spring.started,['one']);
 const fall=windowFor('2026-10-25T02:07:00+01:00',[
  {id:'A',start:'2026-10-25T02:10:00+02:00'},{id:'A',start:'2026-10-25T00:10:00Z'},
  {id:'B',start:'2026-10-25T02:10:00+01:00'},{id:'B',start:'2026-10-25T02:10:00+02:00'}]);
 assert.deepEqual(fall.started,['A']);
 assert.equal(fall.duplicateRows,1);
 assert.deepEqual(fall.conflictingIds,['B']);
 assert.equal(fall.startedComplete,false);
 const variants=['00:00','00:01','00:01'].map(s=>({id:'repeat',start:'2026-01-01T'+s+':00Z'}));
 const conflict=windowFor('2026-01-01T00:02:00Z',variants);
 assert.equal(conflict.duplicateRows,1);
 assert.deepEqual(conflict,windowFor('2026-01-01T00:02:00Z',variants.toReversed()));
 for(const bad of ['2026-02-29T10:00:00Z','2026-10-25T02:00:00','2026-10-25T02:00:00-00:00',
  '2026-10-25T02:00:00.1234Z','2026-10-25T24:00:00Z','2026-10-25T02:00:00+29:30'])
  assert.throws(()=>windowFor(bad,[]));
 const instant='2026-10-25T02:00:00Z';
 assert.throws(()=>windowFor(instant,[{id:'x',start:instant,end:instant}]));
 assert.throws(()=>windowFor(instant,[{id:' ',start:instant}]));
 assert.throws(()=>select({until:instant,elapsedMs:0,events:[]}));
});

test('a late clean receipt cannot restore a lost download observation or validate file size',async t=>{
 const {client,handle}=await observer({entries:[start(),progress()],dropped:1},{entries:[progress()]});
 const {export053Methods}=await import('../tools/browser-export053.mjs');
 const dir=await mkdtemp(join(tmpdir(),'transfer-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const path=join(dir,'a.txt');
 await writeFile(path,'abc');
 const expectedSha256=createHash('sha256').update('abc').digest('hex');
 await client.downloadStatus(handle);
 const result=await export053Methods.verifyDownloadArtifact.call(client,handle,{path,guid:'a',expectedSha256});
 assert.equal(result.sizeVerification,'unverified');
 assert.equal(result.contentVerification,'matches-expected-sha256');
 assert.equal(result.downloadAttribution,'not-established');
});

import {describeCatalogue} from '../tools/function-catalogue.mjs';
test('catalogue retrieves offer bindings, download counters and time windows by field and by task',()=>{
 for(const [id,queries] of [
  ['browser.readProductOffer',['priceReference','generationReference','stock-seller','stock record','vyzvednutí na prodejně']],
  ['browser.downloadStatus',['beginEvents','distinctGuids','duplicitní stažení']],
  ['local.selectEventWindow',['time window','časové okno','uncertainOverlap']]
 ]){
  for(const query of queries)assert.equal(describeCatalogue({query,limit:1}).items[0]?.id,id,query);
  const item=describeCatalogue({id,minimal:true}).item;
  assert.equal(item.schemaAvailable,true,id);
  assert.ok(item.invoke.mcp,id);
 }
});

test('filtered GUID conflicts survive batch boundaries and contradictory counts never certify completion',async()=>{
 for(const [a,b] of [[start(),start('a','/b')],[start('a','/b'),start()]]){
  const o=await observer({entries:[a]},{entries:[b,progress()]});
  await o.read();
  const r=await o.client.downloadStatus(JSON.parse(JSON.stringify(o.handle)));
  assert.equal(r.state,'unknown');assert.equal(r.operationObservation.candidateState,'unknown');
  assert.equal(r.items[0].reason,'conflicting-download-url');
 }
 for(const [n,total,ok] of [[2,3,false],[4,3,false],[1.5,3,false],[3,3,true],[3,0,true],[0,0,true],[3,3.5,false]]){
  const event=progress('completed','a',n);event.params.totalBytes=total;
  const o=await observer({entries:[start('b','/other'),start(),event]});
  assert.equal((await o.read()).state,ok?'completed':'unknown');
 }
});
