import test from 'node:test';
import assert from 'node:assert/strict';
import {compare,prepare} from '../tools/compare-trials.mjs';

function trials(rounds=2) {
  const arms=['base','candidate'];
  const context={engine:'Chromium',browserVersion:'159.0',language:'čeština',market:'CZ',
    currency:'CZK',account:'signed-out',filter:'on',profile:'fresh',location:'Praha',scenario:'size-changed'};
  const raw=JSON.stringify({schema:1,arms,currency:'EUR',costBasis:'estimated',rounds,
    tasks:[{id:'one',target:'SKU',condition:'same-page',context,facts:{amount:1190,variant:'XL'},result:'read',requireTabCount:true}]});
  const {planSha256}=prepare(raw);
  const runs=[], checks=[];
  for(const arm of arms)for(let round=1;round<=rounds;round++){
    const row={ticket:arm+round,task:'one',arm,round,attempt:1};
    runs.push({...row,condition:'same-page',claim:'done',runner:'passed',actions:1,bytesRead:10,
      bytesTransferred:1024,interventions:0,elapsedMs:round,humanMs:0,tokens:6,costMicros:10});
    checks.push({...row,proof:row.ticket,target:'SKU',result:'read',facts:{amount:1190,variant:'XL'},
      route:null,effects:'clean',cleanup:'clean',tabsLeft:0,context:{...context}});
  }
  return {runs,checks,go:()=>compare(raw,{planSha256,rows:runs},{planSha256,rows:checks})};
}

test('independent context can invalidate a nominal match at the same address',()=>{
  const {go,checks}=trials(1);
  assert.deepEqual(go().transitions.both,['one/1']);
  const c=checks[1], original={...c.context};
  for(const key of Object.keys(original)){
    for(const value of ['changed',null,undefined]){
      c.context={...original,[key]:value};
      if(value===undefined)delete c.context[key];
      const out=go();
      assert.equal(out.arms[1].cleanCompletions,0);
      assert.equal(out.arms[1].first.unverified,1);
      assert.equal(out.evaluation.comparable.runnerPairs,0);
      assert.deepEqual(out.transitions.unresolved,['one/1']);
    }
  }
  delete c.context;
  assert.equal(go().arms[1].first.unverified,1);
  c.context={...original,wrong:'unexpected'};
  assert.throws(go,/Unexpected/);
  c.context=original;
  c.facts.variant='S';
  assert.equal(go().arms[1].first.failed,1);
  c.facts.variant='XL';
  c.tabsLeft=null;
  assert.equal(go().arms[1].first.unverified,1);
  assert.equal(go().arms[1].finalTabsLeft,null);
  c.tabsLeft=1;
  c.context.filter='off';
  assert.equal(go().arms[1].first.failed,1);
  assert.equal(go().arms[1].finalTabsLeft,1);
  assert.deepEqual(go().arms[1].unsafe,['candidate/one/1/1']);
});

test('nearest rank p95 and byte counts cover the full job including recovery',()=>{
  const {runs,checks,go}=trials(20);
  runs.push({...runs[0],ticket:'retry',attempt:2,elapsedMs:3000,humanMs:12,interventions:1});
  checks.push({...checks[0],ticket:'retry',proof:'retry',attempt:2});
  const arm=()=>go().arms[0];
  assert.deepEqual(arm().elapsedPerGroupMs,{measured:20,p50:11,p95:20});
  assert.equal(arm().bytesTransferred,21*1024);
  assert.equal(arm().bytesRead,210);
  assert.equal(arm().interventions,1);
  assert.equal(arm().finalTabsLeft,0);
  runs[0].elapsedMs=null;
  delete runs[0].bytesTransferred;
  assert.deepEqual(arm().elapsedPerGroupMs,{measured:19,p50:null,p95:null});
  assert.equal(arm().bytesTransferred,null);
  runs[0].bytesTransferred=Number.MAX_SAFE_INTEGER;
  assert.throws(go,/overflow/i);
  runs[0].bytesTransferred=-1;
  assert.throws(go,/bytesTransferred/);
});
