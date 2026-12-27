import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {batchOfflineDispatch} from '../tools/browser-batch047.mjs';
import {makeNavigationReceipt072} from '../tools/navigation-receipt072.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {createResultDelivery} from '../tools/result-delivery049.mjs';
import {readWorkflowRun084} from '../tools/run-evidence084.mjs';
import {workflowFixtureEnv} from './fixtures/workflow-state.mjs';

const tabId=1;
const identity={url:'https://example.test/offer',document:'top-document'};
const compactOptions={reads:[{id:'body',kind:'text',selector:'body'}]};
const unavailable=()=>Object.assign(Error('Error: Stale or released tab lease'),{
 code:'TRANSPORT_RESULT_UNAVAILABLE',effectUnknown:true,dispatch:'attempted-effect-unknown'
});
const baseRead={kind:'page-read',identity,coverage:{endReason:'end-of-scope'},text:'Observed'};

async function fixture(t){
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-workflow-recovery-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const client=new BrowserAccess('recovery-test',{env:workflowFixtureEnv(t,directory)});
 await client.ensureSessionOrigin();
 const lease={owned:true,tabId,creationId:'original',claimGeneration:'generation',connectionDocument:'connection'};
 client.leases.set(tabId,lease);
 client.info=async()=>({extensionVersion:'0.0.0',connectionDocument:'connection'});
 client.targetCode=async(_tab,body)=>body;
 client.identity=async()=>identity;
 return {client,lease};
}

function workflow(client,runId,method,args={},options={}){
 const kind=method==='actOn'?'action':'read';
 return client.runWorkflow(tabId,{
  runId,persist:true,full:true,plan:{preset:kind==='action'?'guarded':'read',steps:[
   {id:'operation',kind,method,args},
   {id:'dependent',kind:'read',method:'readPage',args:{selector:'#dependent'},dependsOn:['operation']}
  ]},...options
 });
}

async function checkCopies(result,key,expected){
 const directory=dirname(result.checkpoint);
 const offline=await batchOfflineDispatch.batchStatus({directory});
 const full=await batchOfflineDispatch.batchStatus({directory,full:true});
 const delivery=createResultDelivery();
 try{
  const retained=delivery.deliver(result,{maxInlineBytes:1});
  const {receipt}=JSON.parse(retained.content[0].text);
  for(const copy of [result.steps[0],result.full.steps[0],offline.steps[0],full.steps[0],receipt.steps[0]])
   assert.deepEqual(copy[key],expected);
 }finally{delivery.clear();}
}

test('passive semantic and compact reads distinguish lost acquisition from readable output',async t=>{
 const {client,lease}=await fixture(t);
 const receipt=makeNavigationReceipt072({session:client.session,lease,requestedUrl:'https://example.test/?private=hidden',
  startedAtUTC:new Date().toISOString(),error:{commandObservation:{
   kind:'command-observation072',commandErrorObserved:true,navigationOperation:'goto',navigationErrorCode:'ERR_EMPTY_RESPONSE'
  }}});
 await writeFile(join(client.dir,'navigation-1.json'),JSON.stringify(receipt));
 client.run=async()=>{throw unavailable();};
 for(const read of [()=>client.semanticControls(tabId),()=>client.readCompactBundle(tabId,compactOptions)]){
  await assert.rejects(read(),error=>{
   const output=mcpErrorResult(error);
   assert.equal(output.code,'READ_OPERATION_FAILED');
   assert.equal(output.effectUnknown,false);
   assert.equal(output.dispatch,'attempted-result-unusable');
   assert.equal(output.readFailure.category,'claim-unavailable');
   assert.equal(output.readFailure.next.method,'browser.navigationStatus072');
   assert.deepEqual(output.readFailure.navigationAttempt,{
    attemptId:'original',tabId,commandOutcome:'reported-error',navigationErrorCode:'ERR_EMPTY_RESPONSE'
   });
   assert.doesNotMatch(JSON.stringify(output),/private=hidden/);
   return true;
  });
 }
 client.identity=async()=>{throw unavailable();};
 await assert.rejects(client.readCompactBundle(tabId,compactOptions),error=>
  mcpErrorResult(error).readFailure?.stage==='pre-read-identity');
 client.identity=async()=>identity;
 client.run=async()=>({kind:'semantic-controls',controls:[{name:'Try again'}],identity});
 assert.equal((await client.semanticControls(tabId)).controls[0].name,'Try again');
 client.run=async()=>({identity,items:[{id:'body',value:'Readable HTTP error'}],coverage:{truncated:false}});
 assert.equal((await client.readCompactBundle(tabId,compactOptions)).items[0].value,'Readable HTTP error');
});

test('workflow and timed acquisition retain the bounded original navigation reference', async t=>{
 const {client,lease}=await fixture(t);
 const receipt=makeNavigationReceipt072({session:client.session,lease,requestedUrl:identity.url,
  startedAtUTC:new Date().toISOString(),error:{commandObservation:{
   kind:'command-observation072',commandErrorObserved:true,navigationOperation:'goto',navigationErrorCode:'ERR_EMPTY_RESPONSE'
  }}});
 await writeFile(join(client.dir,'navigation-1.json'),JSON.stringify(receipt));
 client.run=async()=>{throw unavailable();};
 const expected={attemptId:'original',tabId,commandOutcome:'reported-error',navigationErrorCode:'ERR_EMPTY_RESPONSE'};
 const direct=await workflow(client,'direct','readPage');
 assert.deepEqual(direct.steps.map(row=>row.status),['failed','skipped-dependency']);
 assert.deepEqual(direct.steps[0].readFailure.navigationAttempt,expected);
 await checkCopies(direct,'readFailure',direct.steps[0].readFailure);
 const timed=await client.delayedRead(tabId,{delayMs:0});
 assert.deepEqual(timed.steps[1].readFailure.navigationAttempt,expected);
 const composed=await workflow(client,'timed','delayedRead',{delayMs:0});
 assert.deepEqual(composed.steps.map(row=>row.status),['partial','skipped-dependency']);
 assert.deepEqual(composed.steps[0].timedFailure.readFailure.navigationAttempt,expected);
 assert.deepEqual(composed.full.steps[0].result.result.steps[1].readFailure.navigationAttempt,expected);
 await checkCopies(composed,'timedFailure',composed.steps[0].timedFailure);
});

test('a provider-reported pointer interception stays uncertain after checkpoint reopening',async t=>{
 const {client}=await fixture(t);
 let calls=0;
 client.actOn=async()=>{
  calls++;
  throw Object.assign(Error('fixture timeout'),{code:'ACTION_COMMAND_TIMEOUT',effectUnknown:true,
   diagnostic:{kind:'action-command',phase:'browser-command',reason:'pointer-interception-reported',
    preflightCenterHit:false,arbitraryProviderText:'omit-me'}
  });
 };
 client.readPage=async()=>{throw Error('Dependent read should not execute');};
 const first=await workflow(client,'overlay','actOn');
 assert.deepEqual(first.steps.map(row=>row.status),['uncertain','skipped-dependency']);
 assert.equal(first.steps[0].dispatch,'attempted-effect-unknown');
 const diagnostic=first.steps[0].actionFailure;
 assert.equal(diagnostic.reason,'pointer-interception-reported');
 assert.equal(diagnostic.preflightCenterHit,false);
 assert.equal(diagnostic.next.tabId,tabId);
 assert.equal(diagnostic.next.operation,'read-only');
 assert.doesNotMatch(JSON.stringify(diagnostic),/omit-me/);
 await checkCopies(first,'actionFailure',diagnostic);
 const resumed=await workflow(client,'overlay','actOn',{}, {resume:true});
 assert.deepEqual(resumed.steps.map(row=>row.status),['uncertain','skipped-dependency']);
 assert.deepEqual(resumed.steps[0].actionFailure,diagnostic);
 assert.equal(calls,1);
});

test('control inventory recovery binds the original scope even when the result is in an artifact',async t=>{
 const {client}=await fixture(t);
 const coverage={truncated:true,endReason:'maxItems',representations:{dom:{complete:false,reasons:['control-item-limit']}}};
 const frameTarget={tabId,frameRef:4,path:[0,1],document:'child-document',topDocument:identity.document};
 let calls=0;
 client.readPage=async()=>{calls++;return {...baseRead,coverage,text:'x'.repeat(17000)};};
 client.readFrame050=async()=>{calls++;return {kind:'frame-read050',state:'observed',read:{coverage},target:frameTarget};};
 for(const method of ['readPage','readFrame050']){
  const result=await workflow(client,method,method,method==='readFrame050'?{target:frameTarget,selector:'#offer'}:{selector:'#offer'});
  assert.deepEqual(result.steps.map(row=>row.status),['partial','skipped-dependency']);
  const hint=result.steps[0].readRecovery;
  assert.equal(hint.reason,'control-item-limit');
  assert.equal(hint.next.method,'browser.'+method);
  assert.equal(hint.tabId,tabId);
  assert.equal(hint.document,identity.document);
  assert.equal(hint.next.reuseScope,true);
  assert.deepEqual(hint.next.optionsPatch,{collectControls:false});
  assert.deepEqual(hint.frameTarget,method==='readFrame050'?frameTarget:undefined);
  if(method==='readPage')assert.equal(result.full.steps[0].resultStorage,'artifact');
  await checkCopies(result,'readRecovery',hint);
 }
 assert.equal(calls,2);
});

test('explicit acceptance lets a dependency run while marking unresolved requirements',async t=>{
 const {client}=await fixture(t);
 client.readPage=async(_tab,{selector}={})=>selector==='#dependent'?baseRead:{...baseRead,coverage:{
  required:{'active-option':{state:'unresolved',reason:'active-option-reference-unresolved'},widget:{state:'resolved'}}
 }};
 const denied=await workflow(client,'required-default','readPage',{requireResolved:['active-option','widget']});
 assert.deepEqual(denied.steps.map(row=>row.status),['partial','skipped-dependency']);
 assert.equal(denied.steps[0].resultCompleteness,undefined);
 const allowed=await workflow(client,'required-opt-in','readPage',{requireResolved:['active-option','widget']},
  {acceptPartialSteps:['operation']});
 assert.deepEqual(allowed.steps.map(row=>row.status),['completed','completed']);
 await checkCopies(allowed,'resultCompleteness',{
  state:'partial-accepted',policy:'explicit acceptPartialSteps',unresolvedRequirements:['active-option']
 });
});

test('control budget and required-option diagnostics coexist in compact output',async t=>{
 const {client}=await fixture(t);
 client.readPage=async()=>({...baseRead,coverage:{
  truncated:true,endReason:'maxItems',representations:{dom:{complete:false,reasons:['control-item-limit']}},
  required:{'active-option':{state:'unresolved',reason:'active-option-reference-unresolved'}}
 }});
 const sample=await workflow(client,'combined-diagnostics','readPage',{requireResolved:['active-option']});
 assert.equal(sample.steps[0].status,'partial');
 assert.deepEqual(sample.steps[0].readRecovery.next.optionsPatch,{collectControls:false});
 assert.equal(sample.steps[0].readRecovery.activeOption.reason,'active-option-reference-unresolved');
 const reopened=await batchOfflineDispatch.batchStatus({directory:dirname(sample.checkpoint)});
 assert.deepEqual(reopened.steps[0].readRecovery,sample.steps[0].readRecovery);
});

test('explicit partial acceptance does not turn a wholly failed read into a dependency',async t=>{
 const {client}=await fixture(t);
 client.readBatch=async()=>({identity:identity.document,results:[{type:'reader',result:{error:'scope_not_found'}}],
  itemStatuses:[{index:0,status:'error',resultIndex:0}],coverage:{truncated:false}});
 let reads=0;
 client.readPage=async()=>{reads++;return baseRead;};
 const result=await workflow(client,'no-usable-read','readBatch',{items:[{type:'reader',options:{scope:'#missing'}}]},
  {acceptPartialSteps:['operation']});
 assert.equal(reads,0);
 assert.equal(result.steps[1].status,'skipped-dependency');
 assert.notEqual(result.steps[0].resultCompleteness?.state,'partial-accepted');
});

test('same-origin dependencies retain readiness through waits and allow an explicit fresh sample',async t=>{
 const {client}=await fixture(t);
 const newDocument={url:'https://example.test/other-offer',document:'next-document'};
 const pin={id:'pin',kind:'read',method:'pageReadiness',args:{}};
 const wait=(id,dependsOn)=>({id,kind:'wait',method:'waitDelay',args:{delayMs:1},dependsOn});
 const action=(id,dependsOn=[])=>({id,kind:'action',method:'actOn',args:{},dependsOn});
 const run=(runId,steps)=>client.runWorkflow(tabId,{
  runId,persist:true,full:true,sourcePolicy:'same-origin',plan:{preset:'guarded',steps},
 });
 for(const route of ['direct-wait','transitive-wait','fresh-sample']){
  let source=identity,effects=0;
  client.identity=async()=>source;
  client.pageReadiness=async()=>({kind:'content-observation084',state:'usable',task:{state:'matched-at-sample'},
   source:{identityState:'current-coherent-sample',identity:source}});
  client.actOn=async(_tab,{id})=>{
   effects++;
   source=newDocument;
   return {operation:{id,state:'confirmed'},result:{verified:true,dispatch:'completed',postcondition:'observed',observedTransition:true}};
  };
  const flow=route==='direct-wait'?[pin,action('move'),wait('target',['pin'])]
   :route==='transitive-wait'?[pin,wait('bridge',['pin']),action('move'),action('target',['bridge'])]
   :[pin,wait('bridge',['pin']),action('move'),{...pin,id:'fresh',args:{allowNavigation:true},dependsOn:['bridge','move']},
     action('target',['fresh'])];
  const result=await run(route,flow);
  const target=result.full.steps.at(-1);
  if(route==='fresh-sample'){
   assert.equal(target.status,'effect-confirmed');
   assert.equal(effects,2);
  }else{
   assert.equal(target.errorCode,'BATCH_READINESS_INVALIDATION_REQUIRED');
   assert.equal(effects,1);
  }
 }
});

test('dependent wait admission checks the observed document even for a same-origin replacement',async t=>{
 const {client}=await fixture(t);
 const replacement={url:identity.url,document:'replacement'};
 for(const [runId,observed,status] of [['wait-replacement',replacement,'failed'],['wait-original',identity,'completed']]){
  let checks=0,dependentReads=0;
  client.pageReadiness=async()=>({kind:'content-observation084',state:'usable',task:{state:'matched-at-sample'},
   source:{identityState:'current-coherent-sample',identity}});
  client.waitForState=async(_tab,_options,{expectedSource})=>{
   checks++;
   assert.deepEqual(expectedSource,identity);
   return {state:'ready',observed};
  };
  client.readPage=async()=>{dependentReads++;return baseRead;};
  const result=await client.runWorkflow(tabId,{
   runId,persist:true,full:true,sourcePolicy:'same-origin',plan:{preset:'read',steps:[
    {id:'pin',kind:'read',method:'pageReadiness',args:{}},
    {id:'wait',kind:'wait',method:'waitForState',args:{selector:'#ready'},dependsOn:['pin']},
    {id:'read',kind:'read',method:'readPage',args:{selector:'#ready'},dependsOn:['wait']},
   ]}
  });
  assert.equal(checks,1);
  assert.equal(result.steps[1].status,status);
  if(status==='failed')assert.equal(result.steps[1].errorCode,'BATCH_WAIT_SOURCE_CHANGED');
  assert.equal(dependentReads,status==='completed'?1:0);
 }
});

test('offer batches and generic readiness keep unverified evidence from admitting a dependency',async t=>{
 const {client}=await fixture(t);
 const args={selector:'#offer',fields:[{kind:'current-price',selector:'.price'}]};
 let reads=0;
 client.readPage=async()=>{reads++;return baseRead;};
 client.pageReadiness=async()=>({kind:'content-observation084',state:'usable-provisional',
  stopReason:'access-surface-candidate',task:{state:'unknown'},accessRoute:{kind:'sign-in'},
  source:{identityState:'current-coherent-sample',identity}});
 const gate=await workflow(client,'login-candidate','pageReadiness',{}, {acceptPartialSteps:['operation']});
 assert.equal(reads,0);
 assert.equal(gate.steps[0].stepDiagnostic.accessCandidate,'sign-in');
 assert.equal(gate.steps[1].status,'skipped-dependency');
 for(const comparable of [false,true]){
  client.readProductOffer=async()=>({kind:'product-offer-evidence',state:comparable?'observed':'partial',
   verification:{comparable,blockers:comparable?[]:['seller-conflict']},fields:[]});
  const result=await workflow(client,`offer-${comparable}`,'readProductOffer',args,{acceptPartialSteps:['operation'],persist:true});
  assert.deepEqual(result.steps.map(step=>step.status),comparable?['completed','completed']:['partial','skipped-dependency']);
  const expected={phase:'offer',state:comparable?'qualified':'needs-evidence',blockers:comparable?[]:['seller-conflict']};
  assert.deepEqual(result.steps[0].stepDiagnostic,expected);
  const reopened=await readWorkflowRun084({directory:dirname(result.checkpoint)});
  assert.deepEqual(reopened.steps[0].stepDiagnostic,expected);
 }
 assert.equal(reads,1);
});

test('an oversized retained-result response reports the original as retained until release',()=>{
 const delivery=createResultDelivery();
 try{
  const original=JSON.parse(delivery.retain({payload:'x'.repeat(2000)}).content[0].text);
  const response=delivery.deliver({handle:original.handle,payload:'x'.repeat(2000)},{maxInlineBytes:30},{retainedRequest:true});
  const info=JSON.parse(response.content[0].text);
  assert.equal(info.deliveryComplete,false);
  assert.equal(info.retained,true);
  assert.equal(delivery.read({handle:original.handle,offset:0}).state,'result-part');
 }finally{delivery.clear();}
});
