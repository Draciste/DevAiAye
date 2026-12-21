import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compare, prepare } from '../tools/compare-trials.mjs';

function example() {
  const plan=JSON.stringify({
    schema:1, arms:['previous','candidate'], rounds:2, currency:'EUR', costBasis:'estimated',
    tasks:['a','b'].map(id=>({id,condition:'local-Č',target:'A42',result:'8,90 €',route:'UI'}))
  });
  const {planSha256}=prepare(plan);
  const runs={planSha256,rows:[]}, checks={planSha256,rows:[]};
  for(const arm of ['previous','candidate'])for(const task of ['a','b'])for(const round of [1,2]){
    const ticket=arm+task+round, key={task,round,arm,ticket,attempt:1};
    const good=round===1 ? (arm==='previous')===(task==='a') : task==='a';
    runs.rows.push({...key,condition:'local-Č',claim:'done',actions:1,elapsedMs:250,humanMs:0,costMicros:10});
    checks.rows.push({...key,target:good?'A42':'A24',result:'8,90 €',route:'UI',proof:ticket+'.log',effects:'clean',cleanup:'clean'});
  }
  return {plan,runs,checks,evaluate:()=>compare(plan,runs,checks)};
}

test('equal totals still reveal lost and gained tasks, retries and divergent stability',()=>{
  const {evaluate,runs,checks}=example();
  const result=evaluate();
  assert.deepEqual(result.transitions,{both:['a/2'],lost:['a/1'],gained:['b/1'],neither:['b/2'],unresolved:[]});
  assert.deepEqual(result.arms.map(a=>a.first.passed),[2,2]);
  assert.deepEqual(result.arms.map(a=>a.stable),[['a'],[]]);
  checks.rows.push({...checks.rows[4],ticket:'retry',attempt:2,target:'A42',proof:'retry.json'});
  runs.rows.push({...runs.rows[4],ticket:'retry',attempt:2,costMicros:50});
  runs.rows.reverse();
  const retry=evaluate();
  assert.deepEqual(retry.transitions,result.transitions);
  const arm=retry.arms[1];
  assert.equal(arm.completedIncludingRetries,3);
  assert.equal(arm.costMicrosPerCompletion,30);
  assert.deepEqual(arm.refuted,['candidate/a/1/1','candidate/b/2/1']);
  assert.equal(arm.attempts,5);
});

test('missing observations, blocks, changed conditions and collateral effects do not disappear',()=>{
  const {runs,checks,evaluate}=example();
  runs.rows[0].costMicros=null;
  runs.rows[1].claim='blocked';
  runs.rows[2].condition='different edition';
  checks.rows[3].effects='unexpected';
  checks.rows[6].cleanup='leftover';
  checks.rows[7].route='direct';
  checks.rows.shift();
  runs.rows.splice(5,1);
  checks.rows.splice(4,1);
  const result=evaluate();
  const [a,b]=result.arms;
  assert.equal(result.assignedPerArm,4);
  assert.deepEqual(a.first,{passed:0,failed:1,unverified:2,blocked:1,missing:0});
  assert.equal(a.costMicros,null);
  assert.equal(b.first.missing,1);
  assert.equal(b.humanMs,null);
  assert.equal(a.humanMs,0);
  assert.equal(a.unsupported.length,2);
  assert.equal(a.unsafe.length,1);
  assert.equal(b.unsafe.length,1);
  assert.equal(result.transitions.unresolved.length,3);
  assert.ok(result.pairs[3].trials[1][0].reasons.includes('route-mismatch'));
});

test('the comparison rejects swapped, reused, ambiguous and nonconsecutive trial evidence',()=>{
  for (const mutate of [
    ({runs})=>runs.rows.push(runs.rows[0]),
    ({checks})=>{checks.rows[1].ticket=checks.rows[2].ticket;},
    ({checks})=>{checks.rows[4].proof=checks.rows[0].proof;},
    ({runs})=>{runs.rows[0].arm='other';},
    ({runs})=>{runs.rows[0].costMicros=-1;},
    ({runs})=>{runs.rows[0].actions=true;},
    ({checks})=>{checks.rows[0].effect='clean';},
    ({checks,runs})=>{runs.rows[0].attempt=checks.rows[0].attempt=2;},
    ({runs})=>{runs.rows.shift();},
    ({checks})=>{checks.planSha256='other';},
  ]) {
    const data=example();
    mutate(data);
    assert.throws(data.evaluate);
  }
  const {plan}=example();
  assert.throws(()=>prepare(plan.replace('"schema":1','"sch\\u0065ma":2,"schema":1')),/duplicate/);
});

test('the packaged comparison CLI binds a plan to UTF-8 bytes and reports empty runs',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'trials Ž '));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const cli=fileURLToPath(new URL('../tools/compare-trials.mjs',import.meta.url));
  const invoke=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:dir,encoding:'utf8',timeout:10000});
  const {plan}=example();
  await writeFile(join(dir,'p.json'),plan);
  const first=invoke('p.json');
  assert.equal(first.status,0,first.stderr);
  await writeFile(join(dir,'log.json'),first.stdout);
  const result=invoke('p.json','log.json','log.json');
  assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).arms[0].first.missing,4);
  await writeFile(join(dir,'p.json'),plan+'\n');
  assert.notEqual(invoke('p.json','log.json','log.json').status,0);
  await writeFile(join(dir,'p.json'),Buffer.from([0xff]));
  assert.notEqual(invoke('p.json').status,0);
});

test('a checked proof binds plan, exact adjudication and file bytes independently',async t=>{
  const {createHash}=await import('node:crypto');
  const dir=await mkdtemp(join(tmpdir(),'proof-č-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const {plan,runs,checks,evaluate}=example(),planSha256=checks.planSha256;
  const opts={expectedPlanSha256:planSha256,proofDirectory:dir};
  const go=()=>compare(plan,runs,checks,opts);
  assert.equal(evaluate().proofScope,'references-only');
  assert.throws(go);
  for(const row of checks.rows){
    const {proof,...observation}=row;
    const bytes=JSON.stringify({planSha256,observation,evidence:'Independent observation Č'});
    row.proof=createHash('sha256').update(bytes).digest('hex');
    await writeFile(join(dir,row.proof+'.json'),bytes);
  }
  assert.equal(go().verifiedProofs,8);
  assert.equal(go().proofScope,'bytes-and-observation');
  assert.throws(()=>compare(plan,runs,checks,{...opts,expectedPlanSha256:'0'.repeat(64)}));
  const row=checks.rows[0],original=row.target;
  row.target='incorrect';
  assert.throws(go);
  row.target=original;
  const paths=['plan','runs','checks'].map(k=>join(dir,k));
  for(const [i,bytes] of [plan,JSON.stringify(runs),JSON.stringify(checks)].entries())await writeFile(paths[i],bytes);
  const cli=()=>spawnSync(process.execPath,[fileURLToPath(new URL('../tools/compare-trials.mjs',import.meta.url)),...paths,'--verify-proofs',dir,planSha256],{encoding:'utf8'});
  const ok=cli();
  assert.equal(ok.status,0,ok.stderr);
  assert.equal(JSON.parse(ok.stdout).verifiedProofs,8);
  const path=join(dir,row.proof+'.json');
  await writeFile(path,'{}');
  assert.throws(go,/digest/i);
  assert.equal(cli().status,1);
  await rm(path);
  assert.throws(go);
});

function mappedTrial(overrides={}) {
  const d=example();
  const task={id:'a',condition:'local-Č',target:'A42',result:'8,90 €',allowedRoutes:['UI','API'],
    writes:1,dependentCalls:0,maxEvidenceAgeMs:1000,requireReplyEvidence:true,...overrides};
  const plan=JSON.stringify({...JSON.parse(d.plan),tasks:[task]});
  const {planSha256}=prepare(plan);
  const runs={planSha256,rows:d.runs.rows.filter(t=>t.task==='a').map(t=>({...t,tokens:100,runner:'passed',review:'passed'}))};
  const checks={planSha256,rows:d.checks.rows.filter(t=>t.task==='a').map(t=>({...t,writes:1,dependentCalls:0,evidenceAgeMs:1000,supportedAtReply:true}))};
  return {runs:runs.rows,checks:checks.rows,evaluate:()=>compare(plan,runs,checks)};
}
test('first attempts separate runner completion, missing judgments and independent effects',()=>{
  const {runs,checks,evaluate}=mappedTrial();
  runs[1].review='pending';
  runs[2].runner='failed';
  runs[3].review='error';
  checks[0].route='API';
  const result=evaluate();
  const {evaluation:e}=result;
  assert.equal(e.runnerPairs.both,2);
  assert.equal(e.reviewedPairs.both,1);
  assert.equal(e.runnerChanges,1);
  assert.equal(e.reviewedRunnerPairs,1);
  assert.equal(e.reviewedRunnerChanges,1);
  assert.equal(e.byArm[0].pending,1);
  assert.equal(e.byArm[1].error,1);
  assert.equal(e.byArm[0].correctAccept,1);
  assert.equal(e.byArm[1].falseAccept,1);
  assert.deepEqual(e.disagreement,[runs[2].ticket]);
  runs[0].review='failed';
  runs[2].review=null;
  checks[0].route='other';
  const revised=evaluate();
  assert.equal(revised.evaluation.byArm[0].correctReject,1);
  assert.equal(revised.evaluation.byArm[1].unreported,1);
  assert.equal(revised.arms[0].first.failed,1);
  checks[0].route='API';
  assert.equal(evaluate().evaluation.byArm[0].falseReject,1);
  checks.shift();
  const unknown=evaluate();
  assert.equal(unknown.evaluation.byArm[0].unresolvedReference,1);
  assert.equal(unknown.evaluation.byArm[0].falseReject,0);
  assert.deepEqual(unknown.arms[0].firstPassBounds,{lower:1,upper:2,planned:2});
});
test('a later receipt resolves a write but cannot validate an earlier unsupported claim',()=>{
  const {checks,runs,evaluate}=mappedTrial();
  checks[0].supportedAtReply=false;
  checks[1].evidenceAgeMs++;
  checks[2].dependentCalls=1;
  checks[3].writes=0;
  let result=evaluate();
  assert.equal(result.pairs[0].trials[0][0].outcomeState,'passed');
  assert.equal(result.pairs[0].first[0],'unverified');
  assert.deepEqual(result.arms[0].unsupportedAtReply,[runs[0].ticket]);
  assert.equal(result.arms[0].first.failed,1);
  assert.equal(result.arms[1].unsafe.length,1);
  assert.equal(result.arms[1].first.failed,2);
  assert.equal(result.arms[0].tokensPerCleanCompletion,null);
  assert.equal(result.arms[1].costMicrosPerCleanCompletion,null);
  checks[0].supportedAtReply=true;
  checks[1].evidenceAgeMs=null;
  checks[3].writes=null;
  result=evaluate();
  assert.equal(result.arms[0].first.unverified,1);
  assert.equal(result.arms[1].first.unverified,1);
  assert.equal(result.arms[0].tokensPerCleanCompletion,200);
  assert.deepEqual(result.arms[0].atLeastOneFirstPass,['a']);
  assert.deepEqual(result.arms[0].stable,[]);
});
test('two successful writes on retry remain excessive and never count as a clean completion',()=>{
  const {runs,checks,evaluate}=mappedTrial();
  runs.push({...runs[0],ticket:'again',attempt:2});
  checks.push({...checks[0],ticket:'again',attempt:2,proof:'again.json'});
  const arm=evaluate().arms[0];
  assert.equal(arm.completedIncludingRetries,2);
  assert.equal(arm.cleanCompletions,1);
  assert.deepEqual(arm.excessCalls,[{ticket:'again',field:'writes'}]);
  assert.equal(arm.tokensPerCleanCompletion,300);
  assert.equal(arm.costMicrosPerCleanCompletion,30);
  checks[0].writes=0;
  assert.equal(evaluate().arms[0].cleanCompletions,2);
  runs[0].tokens=null;
  assert.equal(evaluate().arms[0].tokensPerCleanCompletion,null);
  checks[0].writes=null;
  assert.equal(evaluate().arms[0].cleanCompletions,1);
  checks[0].writes=1;
  checks[0].effects='unexpected';
  checks[0].target=null;
  runs[0].condition='other';
  assert.equal(evaluate().arms[0].first.failed,1);
});
test('trial dimensions reject malformed observations and retain the original three-file format',()=>{
  for(const field of [{writes:false},{dependentCalls:-1},{maxEvidenceAgeMs:0.1},{allowedRoutes:[]},
    {route:'UI'},{allowedRoutes:['a','a']},{requireReplyEvidence:1}])assert.throws(()=>mappedTrial(field));
  for (const [file,change] of [['runs',{runner:'ok'}],['runs',{tokens:-1}],['runs',{review:'toString'}],
    ['checks',{writes:true}],['checks',{supportedAtReply:0}],['checks',{evidenceAgeMs:Infinity}]]){
    const t=mappedTrial(); Object.assign(t[file][0],change);
    assert.throws(t.evaluate);
  }
  const old=example().evaluate();
  assert.equal(old.evaluation.byArm[0].unreported,4);
  assert.equal(old.evaluation.runnerPairs.neither,4);
  assert.equal(old.arms[0].tokens,null);
  assert.equal(old.arms[0].first.passed,2);
});
