import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp, rm, writeFile, readFile, copyFile, mkdir, access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runBatch,invalidateBatch,reconcileBatch} from '../tools/batch-runner047.mjs';
import {acquireBatchProfile,batchOfflineDispatch} from '../tools/browser-batch047.mjs';
import {bindWorkflow061,exportWorkflow061,compareWorkflow061} from '../tools/workflow-adoption061.mjs';
import {exportWorkflowReplay084,readWorkflowRun084} from '../tools/run-evidence084.mjs';
import {compareSiteAudits} from '../tools/browser-adoption061.mjs';

const plan={preset:'read',source:'fixture',steps:[{id:'current',kind:'read',method:'readPage',args:{selector:'#data'}}]};
const file=dir=>join(dir,'batch-checkpoint.json');
const pageSample=text=>({kind:'page-read',text,identity:{url:'https://test.invalid/',document:'doc'},coverage:{endReason:'end-of-scope'}});
test('every registered browser read rejects a substituted envelope before any dependent call',async()=>{
 const ready={kind:'content-observation084',state:'usable',task:{state:'matched-at-sample'}};
 const page=pageSample('');
 const read={index:0,kind:'read',method:'readPage',status:'completed',delivery:'available',result:page};
 const temporal={kind:'temporal084',status:'completed',steps:[read]};
 const reader={results:[{type:'reader',result:{text:''}}]};
 const controls={
  readPage:page,readFrame050:{kind:'frame-read050',state:'observed',read:{text:''}},
  readCompactBundle:{kind:'compact-bundle',items:[]},
  readProductOffer:{kind:'product-offer-evidence',fields:[],verification:{comparable:true}},
  readBatch:reader,reader,extract:{results:[{type:'extract',result:{rows:[]}}]},
  inspectCSSMedia:{kind:'css-media-candidates',items:[]},
  formSummary:{kind:'form-summary',controls:[]},semanticControls:{kind:'semantic-controls',controls:[]},
  addonInventory:{kind:'addon-inventory',items:[]},loginSurface:{kind:'login-surface046',items:[]},
  sessionAuth:{kind:'session-auth-observation046',state:'unknown',indicators:{}},
  diagnoseRoutes:{kind:'route-diagnosis',summary:{},items:[]},pageHealth:{kind:'page-health',document:'1',environment:{}},
  runSiteAdapter:{kind:'site-adapter061',state:'verified-sample',result:{results:[]}},
  pageReadiness:ready,observeContent:ready,delayedRead:{...temporal,steps:[
   {kind:'wait',index:0,requestedDelayMs:0,actualDelayMs:1},{...read,index:1}]},
  timedObservations:temporal,runTimedCommands:temporal
 };
 const methods=batchOfflineDispatch.batchMethods({}).methods.filter(s=>s.kind==='read').map(s=>s.method);
 assert.deepEqual(Object.keys(controls).sort(),[...methods].sort());
 const mismatches=[];
 for(const method of methods){
  const good=controls[method];
  const wrong={kind:good.kind??'read-batch',status:'completed',state:good.state??'observed'};
  const values=[good,{...wrong,text:'Approved',kind:'unrelated'},wrong];
  if(method==='readPage')values.push({...wrong,text:'Approved'},{...good,identity:{url:'https://test.invalid/'}});
  if(good.steps)values.push({...good,steps:[{...read,result:{kind:'unrelated',text:'Approved'}}]});
  if(good.results)values.push({...good,results:[{type:good.results[0].type,result:{}}]});
  for(const [i,value] of values.entries()){
   const calls=[];
   const batch={...plan,steps:[{id:'one',method,kind:'read'},{id:'two',method:'readPage',kind:'read',dependsOn:['one']}]};
   const result=await runBatch(batch,{adapter:{methods:{[method]:'read',readPage:'read'},resultPolicy:'browser-v1',
    execute:async s=>{calls.push(s.id);return s.id==='one'?value:page;}}});
   const expected=i===0?'completed,completed':'partial,skipped-dependency';
   if(calls.length!==(i===0?2:1)||result.steps.map(s=>s.status).join()!==expected)mismatches.push([method,i,calls,result.steps.map(s=>s.status)]);
  }
 }
 assert.deepEqual(mismatches,[]);
});
function actionProof(method,id){
 const operation={id,state:'confirmed'};
 switch(method){
  case 'actOn':return {operation,result:{verified:true,dispatch:'completed',postcondition:'observed'}};
  case 'routineAction':return {operation,result:{verified:true,dispatch:'command-completed',applicationPostcondition:'not-checked'}};
  case 'fillForm':return {kind:'form-batch',batchId:id,status:'completed',valueVerification:'require-match',finalVerification:true,
   finalRead:{state:'match',rows:[0,1,2].map(index=>({index,valueMatch:'match',ownership:'observed',disabled:false}))},
   results:[0,1,2].map((n)=>({
   stage:n===2?1:0,index:n===2?0:n,state:'completed',commandState:'completed',valueMatch:'match',operationId:id+'_'+n
  }))};
  case 'addonOperation':return {state:'confirmed',addonId:'a'.repeat(32),enabled:true,operationId:id};
  default:throw Error(method);
 }
}

test('browser action evidence must identify the actual attempt and every requested form field before registration',async t=>{
 const dir=await sandbox(t);
 const examples=[];
 for(const method of ['routineAction','actOn','fillForm','addonOperation']){
  for(const mode of ['clean','old-id','omitted',...(method==='fillForm'?['reordered','other-field','missing-field','mistaken-value','field-index',
    'no-final','omitted-final-row','duplicate-final-row','changed-final','owner-unknown','row-disabled','verification-downgrade','immediate-downgrade','final-read-disabled']:
    method==='addonOperation'?['other-addon','opposite']:['other-state','unverified'])]){
   const args=method==='fillForm'?{stages:[[{kind:'fill',target:{selector:'#a'},value:'x'},{kind:'check',target:{selector:'#b'}}],[{kind:'select',target:{selector:'#c'},value:'y'}]],valueVerification:'require-match'}:
    method==='addonOperation'?{operation:'enable',addonId:'a'.repeat(32)}:{};
   const spec={source:'test',preset:'durable',steps:[
    {id:'operation',kind:'action',method,args,postcondition:{}},
    {id:'next',dependsOn:['operation'],kind:'read',method:'readPage'}]};
   const directory=join(dir,method+'-'+mode),calls=[];
   const adapter={methods:{[method]:'action',readPage:'read'},resultPolicy:'browser-v1',check:async()=>true,
    execute:async(step,{operationId})=>{
     calls.push(step.id);
     if(step.kind==='read')return pageSample('OK');
     const v=actionProof(method,mode==='old-id'?'previous-attempt':operationId);
     if(mode==='omitted'){delete v.operation;delete v.batchId;delete v.operationId;}
     if(mode==='other-state')v.operation.state='unknown';
     if(mode==='unverified')v.result.verified=false;
     if(mode==='reordered')v.results.reverse();
     if(mode==='other-field')v.results[1].operationId='previous-attempt_1';
     if(mode==='missing-field')v.results.pop();
     if(mode==='mistaken-value')v.results[0].valueMatch='mismatch';
     if(mode==='field-index')v.results[1].index=0;
     if(mode==='no-final')delete v.finalRead;
     if(mode==='omitted-final-row')v.finalRead.rows.pop();
     if(mode==='duplicate-final-row')v.finalRead.rows[1].index=0;
     if(mode==='changed-final')v.finalRead.rows[0].valueMatch='mismatch';
     if(mode==='owner-unknown')v.finalRead.rows[1].ownership='unverified';
     if(mode==='row-disabled')v.finalRead.rows[2].disabled=true;
     if(mode==='verification-downgrade'){v.finalVerification=false;v.finalRead={state:'not-requested'};}
     if(mode==='immediate-downgrade')v.valueVerification='observe';
     if(mode==='final-read-disabled')v.finalRead.state='not-requested';
     if(mode==='other-addon')v.addonId='b'.repeat(32);
     if(mode==='opposite')v.enabled=false;
     return v;
    }};
   const first=await runBatch(spec,{directory,adapter});
   const second=await runBatch(spec,{directory,adapter,resume:true});
   const ok=mode==='clean';
   if(calls.join(',')!==(ok?'operation,next':'operation')||![first,second].every(r=>
    r.steps[1].status===(ok?'completed':'skipped-dependency')&&
    (ok?r.status==='completed':r.steps[0].status==='uncertain'&&r.steps[0].errorCode==='BATCH_RESULT_UNVERIFIED')))
     examples.push([method,mode,calls,first.steps[0].status,second.steps[0].status]);
  }
 }
 assert.deepEqual(examples,[]);
});

test('browser wait and action receipts must describe the method even with a passing postcondition',async t=>{
 const dir=await sandbox(t);
 const ready={state:'ready'};
 const controls={
  waitForState:{...ready,observed:{url:'https://test.invalid/',document:'doc'}},
  waitDelay:{...ready,requestedDelayMs:0,waitedMs:1},
  waitRetryAfter:{...ready,backoff:{state:'valid',delayMs:0,capped:false}},
  waitDownloadProgress:{...ready,observation:{state:'completed'}},
  waitJobProgress:{...ready,observation:{state:'completed'}},
  actOn:true,routineAction:true,fillForm:true,addonOperation:true
 };
 const methods=batchOfflineDispatch.batchMethods({}).methods.filter(s=>s.kind!=='read');
 assert.deepEqual(Object.keys(controls).sort(),methods.map(s=>s.method).sort());
 const mismatches=[];
 for(const {method,kind} of methods)for(const good of [true,false]){
  const directory=join(dir,method+'-'+good);
  const input={source:'test',preset:'durable',steps:[
   {id:'operation',kind,method,postcondition:{}},{id:'next',dependsOn:['operation'],kind:'read',method:'readPage'}]};
  const calls=[];
  const adapter={methods:{[method]:kind,readPage:'read'},resultPolicy:'browser-v1',check:async()=>true,
   execute:async(s,{operationId})=>{
    calls.push(s.id);
    if(s.id==='next')return pageSample('Approved');
    return good?(kind==='action'?actionProof(method,operationId):controls[method]):{kind:'other',state:'ready',effectConfirmed:true};
   }};
  const run=resume=>runBatch(input,{directory,adapter,resume});
  const initial=await run(false);
  if((good?2:1)!==calls.length||initial.steps[1].status!==(good?'completed':'skipped-dependency')){
   mismatches.push([method,good,calls,initial.status]);continue;
  }
  if(good){
   assert.equal((await run(true)).status,'completed',method);
   assert.deepEqual(calls,['operation','next']);
  }else if(kind==='action'){
   assert.equal(initial.steps[0].status,'uncertain');
   assert.equal(initial.steps[0].errorCode,'BATCH_RESULT_UNVERIFIED');
   await run(true);
   assert.deepEqual(calls,['operation']);
   await reconcileBatch(directory,{stepId:'operation',outcome:'confirmed',evidence:'independent receipt for this operation'});
   assert.equal((await run(true)).status,'completed',method);
   assert.deepEqual(calls,['operation','next']);
  }
 }
 assert.deepEqual(mismatches,[]);
});
async function sandbox(t){
 const dir=await mkdtemp(join(tmpdir(),'devaiaye-provenance-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 return dir;
}
test('result delivery binds real attempts and dependencies for inline and file storage',async t=>{
 const dir=await sandbox(t);
 const chain={...plan,steps:[...plan.steps,
  {id:'next',kind:'read',method:'readPage',dependsOn:['current']},
  {id:'last',kind:'read',method:'readPage',dependsOn:['next']},
  {id:'other',kind:'read',method:'readPage'}]};
 for(const size of [32,18200]){
  let offline=true;
  const calls=[];
  const directory=join(dir,String(size));
  const adapter={methods:{readPage:'read'},resultPolicy:'browser-v1',execute:async step=>{
   if(offline&&step.id!=='current')throw Error('offline');
   calls.push(step.id);
   return pageSample('🌊'.repeat(size));
  }};
  const run=resume=>runBatch(chain,{adapter,directory,resume});
  const first=await run(false);
  assert.equal(first.steps[0].resultStorage,size===32?'inline':'artifact');
  assert.equal(first.steps[1].status,'failed');
  offline=false;
  for(const kind of ['deleted','other','null','attempt','unbound','storage','original']){
   const state=structuredClone(first),s=state.steps[0];
   if(kind==='deleted')delete s.result;
   if(kind==='other')s.result=pageSample('other');
   if(kind==='null')s.result=null;
   if(kind==='attempt')s.attempt++;
   if(kind==='storage')delete s.resultStorage;
   if(kind==='unbound')delete s.resultProof;
   await writeFile(file(directory),JSON.stringify(state));
   calls.length=0;
   const resumed=await run(true);
   if(kind==='original'){
    assert.equal(resumed.status,'completed');
    assert.deepEqual(calls,['next','last','other']);
    await exportWorkflow061({plan:chain,checkpointDirectory:directory});
   }else{
    assert.equal(resumed.status,'partial');
    assert.equal(resumed.steps[0].delivery,'unavailable');
    assert.equal(resumed.steps[2].status,'skipped-dependency');
    assert.deepEqual(calls,['other']);
    const fake=structuredClone(state);
    fake.status='completed';
    for(const step of fake.steps.slice(1))step.status='completed';
    await writeFile(file(directory),JSON.stringify(fake));
    await assert.rejects(exportWorkflow061({plan:chain,checkpointDirectory:directory}),e=>e.stepId==='current');
   }
  }
 }
});

test('export compares local evidence from two completed runs and requires review of changed inputs',async t=>{
 const dir=await sandbox(t);
 const run=async (id,text,input=plan)=>{
  const directory=join(dir,id);
  const state=await runBatch(input,{directory,adapter:{methods:{readPage:'read'},resultPolicy:'browser-v1',
   execute:async()=>pageSample(text)}});
  assert.equal(state.status,'completed');
  return directory;
 };
 const original=await run('a','Approved'),wrong=await run('b','Rejected'),ok=await run('c','Approved');
 const expectations=[{stepId:'current',path:['text'],equals:'Approved'}];
 const recipe=await exportWorkflow061({plan,checkpointDirectory:original,expectations});
 assert.ok(!JSON.stringify(recipe).includes('Approved')&&!JSON.stringify(recipe).includes('#data'));
 await assert.rejects(exportWorkflow061({plan,checkpointDirectory:wrong,expectations}),{code:'WORKFLOW_EXPECTATION_MISMATCH'});
 const options={baselinePlan:plan,currentPlan:plan,baselineDirectory:original,currentDirectory:wrong,recipe};
 const compared=await compareWorkflow061(options);
 assert.equal(compared.state,'different');
 assert.equal(compared.baseline,recipe.test.sourceRef);
 assert.equal(compared.current,(await exportWorkflow061({plan,checkpointDirectory:wrong,expectations:recipe.test.expectations})).test.sourceRef);
 assert.notEqual(compared.baseline,compared.current);
 assert.equal((await compareWorkflow061({...options,currentDirectory:ok})).state,'matched');
 await assert.rejects(compareWorkflow061({...options,baselineDirectory:ok}),{code:'WORKFLOW_TEST_SOURCE_MISMATCH'});
 const copy=join(dir,'copy');await mkdir(copy);
 await copyFile(file(original),file(copy));
 await assert.rejects(compareWorkflow061({...options,currentDirectory:copy}),{code:'WORKFLOW_RERUN_REQUIRED'});
 const values={value1:'fixture',value2:{selector:'#other'}};
 assert.throws(()=>bindWorkflow061({recipe,values}),{code:'WORKFLOW_VALUES_REVIEW_REQUIRED'});
 const same={value1:'fixture',value2:{selector:'#data'}};
 const legacy={...recipe,version:1};delete legacy.test;
 assert.equal(bindWorkflow061({recipe:legacy,values:same}).review.changed,false);
 for(const older of [legacy,{...recipe,version:1},{...legacy,sourceDigest:undefined}]){
  assert.throws(()=>bindWorkflow061({recipe:older,values}),{code:'WORKFLOW_VALUES_REVIEW_REQUIRED'});
  assert.throws(()=>bindWorkflow061({recipe:older,values,approveChangedValues:'true'}),{code:'WORKFLOW_VALUES_REVIEW_REQUIRED'});
  const reviewed=bindWorkflow061({recipe:older,values,approveChangedValues:true});
  assert.equal(reviewed.review.changed,older.sourceDigest?true:null);
  assert.equal(reviewed.review.state,'not-run');
  assert.equal(reviewed.review.expectations,0);
  assert.match(reviewed.review.next,/template only/);
  await assert.rejects(compareWorkflow061({...options,recipe:older}),{code:'WORKFLOW_EXPECTATIONS_REQUIRED'});
 }
 assert.throws(()=>bindWorkflow061({recipe:{...legacy,sourceDigest:null},values:same}),{code:'WORKFLOW_VALUES_REVIEW_REQUIRED'});
 const bound=bindWorkflow061({recipe,values,approveChangedValues:true});
 assert.equal(bound.review.state,'not-run');
 const changed={...options,currentDirectory:await run('changed','Approved',bound.plan),currentPlan:bound.plan};
 await assert.rejects(compareWorkflow061(changed),{code:'WORKFLOW_VALUES_REVIEW_REQUIRED'});
 assert.equal((await compareWorkflow061({...changed,approveChangedValues:true})).state,'matched');
 const evidenceFile=join(dir,'proof.txt'),outputDirectory=join(dir,'archive');
 await writeFile(evidenceFile,'Approved');
 const request={directory:wrong,outputDirectory,artifacts:[{id:'receipt',kind:'text',path:evidenceFile,stepId:'current',resultPath:['text']}]};
 await assert.rejects(exportWorkflowReplay084(request),{code:'WORKFLOW_ARTIFACT_MISMATCH'});
 await assert.rejects(access(outputDirectory),{code:'ENOENT'});
 await writeFile(evidenceFile,'Rejected');
 await exportWorkflowReplay084(request);
 const before=await readWorkflowRun084({directory:wrong});
 const raw=JSON.parse(await readFile(file(wrong),'utf8'));
 raw.steps[0].result.text='Approved';
 await writeFile(file(wrong),JSON.stringify(raw));
 assert.notEqual((await readWorkflowRun084({directory:wrong})).revision,before.revision);
 await assert.rejects(compareWorkflow061(options),{code:'BATCH_RESULT_UNVERIFIED'});
});

test('audit pairs separate navigation, event deltas, redaction, page mapping and insufficient evidence',async()=>{
 const report=(base='https://old.invalid/a')=>({kind:'site-audit061',
  coverage:{requested:1,observed:1,truncated:false},
  pages:[{index:0,state:'observed',status:200,requestedURL:base,observedURL:base,
   destination:{matchesRequest:true,requestedRedacted:false,observedRedacted:false},
   title:'Page',textSha256:'c'.repeat(64),textTruncated:false,
   coverage:{eventsAtLimit:false},events:[]}]});
 const baseline=report();
 const compare=(current,pagePairs)=>compareSiteAudits({baseline,current,pagePairs});
 assert.equal((await compare(report())).partial,false);
 const moved=report();moved.pages[0].observedURL='https://old.invalid/login';
 assert.equal((await compare(moved)).pages[0].destinationChanged,true);
 assert.equal((await compare(moved)).partial,true);
 const extra=report();
 extra.pages[0].events=[{kind:'console',type:'error'},{kind:'http-error',status:404,url:'https://old.invalid/b?token=redact'}];
 const delta=(await compare(extra)).pages[0];
 assert.equal(delta.eventsChanged,true);
 assert.equal(delta.events.delta.length,2);
 assert.ok(!JSON.stringify(delta).includes('redact'));
 extra.pages[0].coverage.eventsAtLimit=true;
 assert.equal((await compare(extra)).partial,true);
 const other=report('https://staging.invalid/a');
 assert.equal((await compare(other)).partial,true);
 const pair={baselineIndex:0,currentIndex:0};
 assert.equal((await compare(other,[pair])).partial,false);
 await assert.rejects(compare(other,[pair,pair]));
 const empty={kind:'site-audit061',pages:[]};
 assert.equal((await compareSiteAudits({baseline:empty,current:empty})).partial,true);
});

test('Fresh browser output must have the right shape and a checkpoint cannot upgrade an observation to a transition',async t=>{
 const root=await sandbox(t);
 const chain={...plan,steps:[...plan.steps,{id:'next',kind:'read',method:'readPage',dependsOn:['current']}]};
 for(const value of [null,{kind:'other',text:'Approved'},{text:true},{unavailable:true},{text:''},pageSample('')]){
  const calls=[];
  const observed=await runBatch(chain,{adapter:{methods:{readPage:'read'},resultPolicy:'browser-v1',execute:async step=>{
   calls.push(step.id);
   return step.id==='current'?value:pageSample('next');
  }}});
  const valid=value?.kind==='page-read'&&value.text==='';
  assert.deepEqual(calls,valid?['current','next']:['current']);
  assert.equal(observed.status,valid?'completed':'partial');
  if(!valid)assert.equal(observed.steps[0].errorCode,'BATCH_RESULT_UNVERIFIED');
 }
 for(const changed of [true,false]){
  const calls=[],directory=join(root,changed?'missing':'control');
  const spec={...chain,preset:'guarded',steps:[
   {id:'current',kind:'action',method:'click'},
   {...chain.steps[1],requiresEvidence:{current:'transition'}}]};
  const adapter={methods:{click:'action',readPage:'read'},execute:async step=>{
   calls.push(step.id);
   if(step.kind==='action')return {actionEvidence:{stateObserved:true,transitionObserved:!changed}};
   if(calls.length===2)throw Error('interrupted');
   return {text:'read'};
  }};
  const state=await runBatch(spec,{directory,adapter});
  assert.equal(state.steps[0].status,changed?'state-observed':'effect-confirmed');
  const s=state.steps[0];
  s.status='effect-confirmed';s.actionEvidence.transitionObserved=true;
  await writeFile(file(directory),JSON.stringify(state));
  const resumed=await runBatch(spec,{directory,adapter,resume:true});
  assert.equal(resumed.status,changed?'partial':'completed');
  assert.equal(resumed.steps[0].delivery,changed?'unavailable':'available');
  assert.deepEqual(calls,changed?['current']:['current','next','next']);
 }
});

test('Moving an inline result out of a large checkpoint preserves valid evidence only',async t=>{
 const dir=await sandbox(t);
 const chain={...plan,steps:[...plan.steps,{id:'refresh',kind:'read',method:'readPage',dependsOn:['current']}]};
 for(const intact of [true,false]){
  const calls=[],directory=join(dir,String(intact));
  const adapter={methods:{readPage:'read'},resultPolicy:'browser-v1',execute:async step=>{
   calls.push(step.id);
   return pageSample(step.id==='current'?'A'.repeat(15000):'ready');
  }};
  const state=await runBatch(chain,{directory,adapter});
  const step=state.steps[0];
  assert.equal(step.resultStorage,'inline');
  if(!intact)step.result.text='B'.repeat(15000);
  // Fill the existing log to just below the write threshold. The next
  // invalidation grows its metadata enough to move the largest payload.
  state.padding='';
  state.padding='x'.repeat(7*1024*1024-Buffer.byteLength(JSON.stringify(state))-500);
  await writeFile(file(directory),JSON.stringify(state));
  const moved=await invalidateBatch(directory,{stepIds:['refresh'],reason:'y'.repeat(1600)});
  assert.equal(moved.steps[0].resultStorage,'artifact');
  calls.length=0;
  const r=await runBatch(chain,{directory,adapter,resume:true});
  assert.equal(r.steps[0].delivery,intact?'available':'unavailable');
  assert.deepEqual(calls,intact?['refresh']:[]);
  if(intact){
   const evidence=await exportWorkflow061({plan:chain,checkpointDirectory:directory,
    expectations:[{stepId:'current',path:['text'],equals:'A'.repeat(15000)}]});
   assert.equal(evidence.test.mode,'compare-local-results');
  }
 }
});

test('Accepted gaps survive export and comparison even when the expected text matches',async t=>{
 const dir=await sandbox(t);
 const base=join(dir,'a'),other=join(dir,'b');
 const run=(directory,reading)=>runBatch(plan,{directory,adapter:{methods:{readPage:'read'},resultPolicy:'browser-v1',execute:async()=>reading}});
 const value=pageSample('same');
 await run(base,value);
 const changed=await run(other,{result:value,batchIncomplete:false,partialAcceptance:'explicit acceptPartialSteps',
  resultCompleteness:{state:'partial-accepted',policy:'explicit acceptPartialSteps',unresolvedRequirements:['description']}});
 const recipe=await exportWorkflow061({plan,checkpointDirectory:other});
 const result=await exportWorkflow061({plan,checkpointDirectory:base});
 assert.equal(result.test.mode,'compare-local-results');
 assert.equal(recipe.test.mode,'compare-local-results');
 const again=join(dir,'c');
 await run(again,changed.steps[0].result);
 const compare=()=>compareWorkflow061({recipe,baselinePlan:plan,currentPlan:plan,baselineDirectory:other,currentDirectory:again});
 assert.equal((await compare()).state,'unverified');
 for(const directory of [other,again]){
  const valid=JSON.parse(await readFile(file(directory),'utf8'));
  delete valid.steps[0].resultCompleteness;
  await writeFile(file(directory),JSON.stringify(valid));
 }
 await assert.rejects(compare(),{code:'BATCH_RESULT_UNVERIFIED'});
});

test('Stored numbers cannot be rounded silently before checking a result or its attempt',async t=>{
 const directory=await sandbox(t);
 await runBatch(plan,{directory,adapter:{methods:{readPage:'read'},resultPolicy:'browser-v1',execute:async()=>({...pageSample('exact'),amount:3.25})}});
 const raw=await readFile(file(directory),'utf8');
 const read=()=>exportWorkflow061({plan,checkpointDirectory:directory,expectations:[{stepId:'current',path:['amount'],equals:3.25}]});
 for(const [a,b] of [['"amount":3.25','"amount":3.250000000000000000001'],['"attempt":1','"attempt":1.0000000000000001']]){
  assert.ok(raw.includes(a));
  await writeFile(file(directory),raw.replace(a,b));
  await assert.rejects(read(),e=>e.diagnostic?.reason==='decimal-precision-loss');
 }
 await writeFile(file(directory),raw.replace('"amount":3.25','"amount":3.250'));
 assert.equal((await read()).test.mode,'compare-local-results');
});

test('A coordinator can only release its own generation, even if a lock is rewritten in place',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'devaiaye-coordinator-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const name=join(dir,'existing-chrome-batch.lock');
 const lock=await acquireBatchProfile({directory:dir,owner:'alpha'});
 await assert.rejects(acquireBatchProfile({directory:dir,owner:'beta'}),{code:'BATCH_PROFILE_BUSY'});
 const replacement={...JSON.parse(await readFile(name,'utf8')),token:'x'.repeat(36)};
 await writeFile(name,JSON.stringify(replacement));
 await assert.rejects(lock.release(),{code:'BATCH_LOCK_CHANGED'});
 assert.deepEqual(JSON.parse(await readFile(name,'utf8')),replacement);
});

test('Queued local profile users keep one owner and a cancelled waiter never inherits a released lock',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'devaiaye-queue-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const name=join(dir,'existing-chrome-batch.lock');
 const acquire=(owner,signal)=>acquireBatchProfile({directory:dir,owner,queueTimeoutMs:5000,signal});
 const controller=new AbortController();
 const lock=await acquire('a');
 const waiting=acquire('cancelled',controller.signal);
 controller.abort();
 try{await assert.rejects(waiting,{code:'BATCH_CANCELLED'});}finally{await lock.release();}
 let active=0;
 const tokens=new Set();
 const work=async owner=>{
  const profile=await acquire(owner);
  ++active;
  try{
   assert.equal(active,1);
   const v=JSON.parse(await readFile(name,'utf8'));
   assert.equal(v.owner,owner);
   tokens.add(v.token);
  }finally{--active;await profile.release();}
 };
 const results=await Promise.allSettled(Array.from({length:5},(_,i)=>work('owned-'+i)));
 assert.deepEqual(results.filter(v=>v.status!=='fulfilled'),[]);
 assert.equal(tokens.size,5);
 await assert.rejects(access(name),{code:'ENOENT'});
});

test('Only the exclusive create is retried and only within an explicitly allowed wait',async()=>{
 const {awaitCreation}=await import('../tools/batch-coordinator.mjs');
 let now=0;
 const sleeps=[];
 const clock={platform:'win32',now:()=>now,sleep:ms=>{sleeps.push(ms);now+=ms;}};
 const failures=['EEXIST','EPERM','EACCES','EBUSY'];
 const ticket=Symbol('handle');
 let calls=0;
 const open=()=>{const code=failures[calls++];if(code)throw Object.assign(Error(code),{code});return ticket;};
 assert.equal(await awaitCreation(open,{queueTimeoutMs:2000},clock),ticket);
 assert.equal(calls,5);
 assert.equal(sleeps.length,4);
 assert.ok(now<=2000);
 const denied=Object.assign(Error('denied'),{code:'EPERM'});
 const refuse=()=>{calls++;throw denied;};
 for(const [platform,queueTimeoutMs,maxCalls] of [['win32',0,1],['win32',11,2],['win32',30000,6],['darwin',30000,1],['linux',30000,1]]){
  now=0;calls=0;
  await assert.rejects(awaitCreation(refuse,{queueTimeoutMs},{...clock,platform}),e=>e===denied);
  assert.equal(calls,maxCalls);
  assert.ok(now<=queueTimeoutMs&&now<300);
 }
 const ac=new AbortController();
 calls=0;
 await assert.rejects(awaitCreation(refuse,{queueTimeoutMs:3000,signal:ac.signal},{...clock,sleep:()=>ac.abort()}),{code:'BATCH_CANCELLED'});
 assert.equal(calls,1);
});
