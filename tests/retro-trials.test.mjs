import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compare,prepare,parseTrialJSON} from '../tools/compare-trials.mjs';
import {createFaultLab} from '../tools/ai-fault-lab.mjs';
import {compareLighthouseResults064} from '../tools/lighthouse/results.mjs';
import {disposable,setup} from './fixtures/isolated-page.mjs';

async function temp(t){
 const dir=await mkdtemp(join(tmpdir(),'devaiaye-samples-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));return dir;
}
test('Trial plan, attempts, judgments and independently hashed observations keep precise inputs',async t=>{
 const proofDirectory=await temp(t);
 const plan=JSON.stringify({schema:1,arms:['A','B'],rounds:1,currency:'EUR',costBasis:'estimated',
  tasks:[{id:'p',condition:'Prague',target:'SKU',result:'8,90 €',facts:{stock:1}}]});
 const {planSha256}=prepare(plan);
 const runs={planSha256,rows:[]}, checks={planSha256,rows:[]};
 const prove=async(row,raw)=>{
  const proof=createHash('sha256').update(raw).digest('hex');
  await writeFile(join(proofDirectory,proof+'.json'),raw);
  return {...row,proof};
 };
 for(const arm of ['A','B']){
  const common={arm,task:'p',round:1,attempt:1,ticket:'order-'+arm};
  runs.rows.push({...common,claim:'done',runner:'passed',review:'passed',costMicros:1,condition:'Prague',actions:1,elapsedMs:1,humanMs:0});
  const observation={...common,target:'SKU',result:'8,90 €',route:'UI',effects:'clean',cleanup:'clean',facts:{stock:1}};
  checks.rows.push(await prove(observation,JSON.stringify({planSha256,observation,evidence:'real 1'})));
 }
 const verify=()=>compare(plan,runs,checks,{proofDirectory,expectedPlanSha256:planSha256});
 assert.equal(verify().verifiedProofs,2);
 for(const [doc,key] of [[JSON.stringify(runs),'attempt'],[JSON.stringify(checks),'stock'],[plan,'stock']]){
  const raw=x=>doc.replace('"'+key+'":1','"'+key+'":'+x);
  assert.throws(()=>parseTrialJSON(raw('1.00000000000000001')),/decimal-precision-loss/);
  assert.throws(()=>parseTrialJSON(raw('1e-400')),/number-underflow/);
  assert.deepEqual(parseTrialJSON(raw('1.00')),JSON.parse(doc));
 }
 const {proof,...observation}=checks.rows[1];
 checks.rows[1]=await prove(observation,JSON.stringify({planSha256,observation,evidence:'real 1'}).replace('"stock":1','"stock":1.00000000000000001'));
 assert.throws(verify,/decimal-precision-loss/);
 checks.rows[1]={...observation,proof};
 Object.assign(runs.rows[1],{runner:'failed',condition:'Brno'});
 const changed=verify().evaluation;
 assert.equal(changed.runnerChanges,1);assert.equal(changed.comparable.runnerChanges,0);
 assert.deepEqual(changed.comparable.exclusions,[{key:'p/1',reason:'condition-drift'}]);
 assert.equal(changed.comparable.reviewedRunnerPairs,0);
 runs.rows[1].condition='Prague';
 assert.equal(verify().evaluation.comparable.runnerChanges,1);
});

test('Local UI fault controls distinguish recycling, lost reply and duplicate delivery',disposable,async t=>{
 const {page}=await setup(t);
 await page.unrouteAll();
 for(const scenario of ['normal','recycled','lost-reply','duplicate-delivery','false-success']){
  const lab=await createFaultLab({scenario});
  try{
   await page.goto(lab.url);
   const one=await page.locator('.row').elementHandle();
   assert.equal(await one.getAttribute('data-record-id'),'a');
   await page.click('#recycle');
   assert.equal(await one.evaluate(n=>n===document.querySelector('.row')),true);
   assert.equal(await one.getAttribute('data-record-id'),scenario==='recycled'?'b':'a');
   await page.click('#save');
   await page.waitForFunction(()=>document.querySelector('#toast').textContent!=='');
   assert.equal(await page.locator('#toast').textContent(),scenario==='lost-reply'?'Unknown':'Saved');
   const actual=lab.oracle(),n=scenario==='duplicate-delivery'?2:1;
   assert.equal(actual.requests,n);
   assert.equal(actual.writes,scenario==='false-success'?0:n);
   assert.deepEqual(actual.deliveries.map(x=>x.attempt),Array(n).fill(1));
   assert.equal(actual.exactlyOneDeliveryAndWrite,!['duplicate-delivery','false-success'].includes(scenario));
   await page.evaluate(()=>fetch('/state').then(r=>r.json()));
   assert.deepEqual(lab.oracle(),actual);
  }finally{await lab.close();}
 }
});

test('Lighthouse variability is by capture and step, including replays, copies and equal-valued runs',async t=>{
 const dir=await temp(t);
 const report=async(name,id,value,extra={})=>{
  const file=join(dir,name);
  const x={lighthouseVersion:'13',requestedUrl:'https://example.test/',finalDisplayedUrl:'https://example.test/',
   gatherMode:'navigation',configSettings:{emulatedFormFactor:'mobile'},environment:{hostUserAgent:'x',networkUserAgent:'y'},
   audits:{metric:{scoreDisplayMode:'numeric',numericValue:value,numericUnit:'ms'}},devaiaye:{captureId:id,...extra}};
  await writeFile(file,JSON.stringify(x));return file;
 };
 const first=await report('a','1',100),second=await report('b','2',200);
 const replay=await report('again','1',100,{replayOnly:true}),equal=await report('equal','3',100);
 const run=(...files)=>compareLighthouseResults064({files,metrics:['metric'],acknowledgeCost:true});
 const weighted=await run(replay,second,first);
 assert.equal(weighted.acquisitions.files,3);
 assert.equal(weighted.acquisitions.captures,2);
 assert.equal(weighted.acquisitions.replays,1);
 assert.equal(weighted.metrics[0].stats.median,150);
 assert.equal(weighted.metrics[0].values[0].file,first);
 assert.equal((await run(equal,first)).metrics[0].stats.spread,0);
 for(const other of [first,replay,await report('unknown',undefined,50),await report('wrong','2',100,{captureStepIndex:1})]){
  const r=await run(first,other);assert.equal(r.comparable,false);assert.equal(r.metrics[0].stats,null);
 }
 assert.equal((await run(first,second,await report('mismatch','1',150))).comparable,false);
});
