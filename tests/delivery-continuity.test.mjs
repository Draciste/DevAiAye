import {routineMethods} from '../tools/browser-routine.mjs';
import {map053Methods} from '../tools/browser-map053.mjs';
import {responsive051Methods} from '../tools/browser-responsive051.mjs';
import {debugDevMethods} from '../tools/browser-debug-dev.mjs';
import {selectionCode} from '../tools/file-readback.mjs';
import {reconciliationMethods} from '../tools/tab-recovery.mjs';
import {runInNewContext} from 'node:vm';
import {collectionMethods} from '../tools/browser-collection.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,disposable} from './fixtures/isolated-page.mjs';
import {commandObservation072,transportDecision} from '../tools/command-observation072.mjs';
import {errorFeedback076} from '../tools/feedback076.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';

function provider(message){
 const envelope={isError:true,error:message+'\nprivate-research-marker'};
 const commandObservation=commandObservation072({envelope,envelopeReceived:true,exitCode:1,transportReason:'command_error_reported'});
 return Object.assign(Error(envelope.error),{code:'TRANSPORT_RESULT_UNAVAILABLE',commandObservation});
}
const options=(method)=>method==='observeCollection'?{selector:'main',rows:'a',kind:'links'}:{selector:'main',regions:{records:'a'}};
const read=(client,method,delay)=>client.developerFeature(1,{method,options:{...options(method),...(delay?{recheckAfterMs:50}:{})}});

test('D64 a navigation and a closed page interrupt actual reads without dispatching the previous action again',disposable,async t=>{
 const {client,page,set}=await setup(t);
 for(const closing of [false,true]){
  const entered=closing?'enteredClose':'enteredNavigation';
  let signal;
  const pending=new Promise(done=>{signal=done;});
  await page.exposeFunction(entered,()=>signal(true));
  await set('<button>Search</button>');
  await page.evaluate(()=>{sessionStorage.calls='0';document.querySelector('button').onclick=()=>sessionStorage.calls=String(1+Number(sessionStorage.calls));});
  await page.locator('button').click();
  assert.equal(await page.evaluate(()=>sessionStorage.calls),'1');
  let starts=0;
  client.run=async()=>{
   starts++;
   try{await page.evaluate(async key=>{await window[key]();await new Promise(()=>{});},entered);}
   catch(e){throw provider(e.message);}
  };
  const error=read(client,'inspectResearchSurface').then(()=>null,e=>e);
  assert.equal(await Promise.race([pending,error]),true);
  if(closing)await page.close();else await page.reload();
  const e=await error;
  assert.equal(e.code,'READ_OPERATION_FAILED');
  const d=transportDecision(e);
  assert.equal(d.countFailure,false);
  assert.equal(d.pause,closing);
  for(const s of [d.summary,errorFeedback076(e).commandSummary,mcpErrorResult(e).commandSummary]){
   assert.equal(s.providerSignal,closing?'provider-closed':'document-replaced');
   assert.equal(s.previousAction,'not-determined-by-this-result');
   assert.equal(s.automaticReplay,false);
  }
  assert.equal(starts,1);
  if(!closing)assert.equal(await page.evaluate(()=>sessionStorage.calls),'1');
 }
});
test('D64 D67 both passive second reads preserve the evidence gap and the correct stop or recovery instruction',disposable,async t=>{
 const {client,page,set}=await setup(t),run=client.run.bind(client);
 await set('<main><a href="/detail">Saved row</a></main>');
 const lease=client.leases.get(1);
 const failures=[];
 for(const method of ['observeCollection','inspectResearchSurface']){
  for(const [text,signal,pause] of [
   ['page.evaluate: Execution context was destroyed, most likely because of a navigation.','document-replaced',false],
   ['Stale or released tab lease','claim-unavailable',true],
   ['Target page, context or browser has been closed','provider-closed',true],
   ['Connection closed','provider-disconnected',true],
   ['body text: Stale or released tab lease','other-command-error',false],
   [null,null,true]]){
   client.leases.set(1,lease);
   let starts=0;
   client.run=async(...args)=>{
    if(++starts===1){
     const result=await run(...args);
     if(!text)setTimeout(()=>client.leases.delete(1),5);
     return result;
    }
    throw provider(text);
   };
   const r=await read(client,method,true);
   const p=r.recheck;
   assert.equal(r.state,'recheck-unavailable');
   assert.equal(p.current,'unverified');
   assert.equal(p.action,'none');
   assert.equal(p.first.state,'observed');
   assert.equal(starts,text?2:1);
   assert.doesNotMatch(JSON.stringify(r),/private-research-marker|linkRef/);
   try{
    assert.equal(p.error,text?'READ_OPERATION_FAILED':'CLAIM_CHANGED');
    assert.equal(p.pauseDependentCalls,pause);
    assert.equal(p.automaticReplay,false);
    assert.equal(p.lastConfirmed,text?'command-error-received':'first-sample');
    if(text){
     assert.equal(p.providerSignal,signal);
     assert.equal(p.commandSummary.connection,'unverified');
     assert.equal(p.commandSummary.previousAction,'not-determined-by-this-result');
    }
    if(!text||signal==='claim-unavailable')assert.equal(p.reuseClaim,false);
    if(signal==='document-replaced')assert.equal(p.reuseDocument,false);
   }catch(e){failures.push([method,signal,e.message]);}
  }
 }
 assert.deepEqual(failures,[]);
 assert.equal(await page.locator('a').count(),1);
});

// A timer can wake before the requested interval. Check the dispatch clock
// independently of the reported integer and preserve a late wake as measured.
async function exerciseReadClock(t,method){
 let now=1234.125;
 const wakes=[],delays=[],starts=[];
 t.mock.method(performance,'now',()=>now);
 t.mock.method(globalThis,'setTimeout',(resolve,ms)=>{
  assert.ok(wakes.length,'unexpected timer');
  delays.push(ms);
  now+=wakes.shift();
  queueMicrotask(resolve);
 });
 const target={session:'clock',leases:new Map([[1,{owned:true,connectionDocument:'doc',claimGeneration:'a'}]]),
  async targetCode(_id,body){return body;},
  async run(_body,request){
   request.admissionGuard();
   starts.push(now);
   return {state:'observed',snapshot:'7078248f-4198-4a2a-a61c-d7b461667790',regions:{},paging:{},items:[]};
  }};
 for(const [ms,ticks,wanted]of [
  [85,[84.25,0.5,0.375],[85,1,1]],
  [50,[50],[50]],
  [50,[65.25],[50]],
  [15000,[14997.75,2.25],[15000,3]]
 ]){
  starts.length=0;delays.length=0;wakes.push(...ticks);
  const x=await collectionMethods[method].call(target,1,{...options(method),recheckAfterMs:ms});
  assert.equal(starts.length,2);
  assert.ok(starts[1]-starts[0]>=ms,method+' sampled at '+(starts[1]-starts[0])+' ms, before '+ms+' ms');
  assert.deepEqual(delays,wanted);
  assert.equal(wakes.length,0);
  assert.equal(x.recheck.action,'none');
  assert.equal(x.recheck.current,'second-sample');
  assert.equal(x.recheck.requestedDelayMs,ms);
  assert.equal(x.recheck.elapsedToRecheckMs,Math.floor(starts[1]-starts[0]));
 }
}
test('D59 collection cannot sample before its measured delay even after two early timers',t=>exerciseReadClock(t,'observeCollection'));
test('D59 research surface uses the same lower bound and reports real overshoot',t=>exerciseReadClock(t,'inspectResearchSurface'));

// Move the provider clock to specific instants. A premature wake must not
// change what we accept, sample the page early or repeat a dispatched action.
const clockSource={document:'doc',url:'https://example.test/'};
function controlledInterval(t){
 let at=0;
 const schedule=[],delays=[];
 t.mock.method(performance,'now',()=>at);
 t.mock.method(globalThis,'setTimeout',(resolve,ms)=>{
  assert.ok(schedule.length,'unexpected timer');
  delays.push(ms);
  at=schedule.shift();
  queueMicrotask(resolve);
 });
 return {now:()=>at,begin(...wakes){
  assert.equal(schedule.length,0);at=0;delays.length=0;schedule.push(...wakes);
 },check(...expected){
  assert.deepEqual(delays,expected);assert.equal(schedule.length,0);
 }};
}

test('A07 final form sampling respects the requested delay and the original budget',async t=>{
 const clock=controlledInterval(t);
 for(const [wakes,expected] of [
  [[84.25,85.32],[85,1]],[[80,84.8,85.02],[85,5,1]],[[85],[85]],[[108],[85]],[[1000],[85]],[[],[]]
 ]){
  clock.begin(...wakes);
  const actions=[],reads=[],plans=[];
  const client={
   async effectIdentity(){return {...clockSource,observation:clockSource};},
   async targetCode(){plans.push(clock.now());return 'form';},
   async effect(_id,o){
    actions.push(o.id);
    return {result:{dispatch:'field-command-completed',sourceRelation:'unchanged',valueMatch:'match',fieldOwnership:'observed'}};
   },
   async run(){
    reads.push(clock.now());
    return {state:'observed',rows:[{valueMatch:clock.now()<85?'match':'mismatch',ownership:'observed',disabled:false}]};
   }
  };
  const result=await routineMethods.fillForm.call(client,1,{id:'probe',scope:'#f',
   stages:[[{kind:'fill',target:{selector:'#a'},value:'expected'}]],
   valueVerification:'require-match',finalVerification:true,finalDelayMs:wakes.length?85:0,timeoutMs:1000});
  assert.deepEqual(actions,['probe_0']);
  const time=wakes.at(-1)??0,expires=time>=1000;
  assert.deepEqual(reads,expires?[]:[time]);
  assert.deepEqual(plans,reads);
  assert.equal(result.status,time?'uncertain':'completed');
  assert.equal(result.finalRead.state,expires?'unavailable':time?'mismatch':'match');
  if(expires)assert.equal(result.finalRead.reason,'deadline');
  else if(time)assert.equal(result.stopCode,'FORM_FINAL_VALUES_MISMATCH');
  clock.check(...expected);
 }
});

test('Settlement waits for the map observation without dispatching the control twice',async t=>{
 const c=controlledInterval(t),events=[];
 c.begin(84.5,85.25);
 const client={
  async effectIdentity(){return clockSource;},
  async map053State(){
   events.push(c.now());
   return {source:clockSource,fields:{zoom:{status:'observed',value:c.now()<85?1:2}}};
  },
  async routineAction(){events.push('click');return {};}
 };
 const x=await map053Methods.map053Action.call(client,1,{action:'zoomView',observation:{fields:{zoom:{selector:'#zoom',read:'text'}}},
  input:{kind:'click'},expectedDocument:'doc',settleMs:85});
 assert.deepEqual(events,[0,'click',85.25]);
 assert.equal(x.state,'observed-change');
 c.check(85,1);
});

test('Settlement samples a responsive profile after its delay and restores it once',async t=>{
 const c=controlledInterval(t),events=[];
 c.begin(84.25,85.25);
 const client={
  leases:new Map([[1,{owned:true}]]),async identity(){return clockSource;},
  async setDisplayProfile(){events.push('apply');return {handle:'display'};},
  async targetCode(){return 'layout';},
  async run(){events.push(c.now());return {identity:clockSource,landmarks:[],horizontalOverflow:c.now()>=85};},
  async restoreEnvironment(h){events.push(h);return {state:'reset'};}
 };
 const x=await responsive051Methods.testResponsive.call(client,1,{profiles:[{preset:'mobile-small'}],
  acknowledge:true,acknowledgeReset:true,settleMs:85});
 assert.deepEqual(events,['apply',85.25,'display']);
 assert.equal(x.assessment.layoutOverflow,'observed');
 assert.equal(x.state,'completed');
 c.check(85,1);
});

test('Settlement observes scripts through the requested interval bounded by the watch lifetime',async t=>{
 const c=controlledInterval(t);
 t.mock.method(Date,'now',()=>10000+Math.floor(c.now()));
 for(const ms of [85,125]){
  c.begin(ms-0.25,ms+0.125);
  const events=[];
  const client={session:'clock',leases:new Map([[1,{owned:true,connectionDocument:'doc',claimGeneration:'a'}]]),
   async identity(){return clockSource;},
   async watch(){events.push('watch');return {handle:'this-watch',expiresAt:10125};},
   async cdp(){events.push('enable');},async readWatch(){events.push(c.now());return {entries:[]};},
   async closeWatch(id){events.push(id);return {closed:true,reset:false};}
  };
  const x=await debugDevMethods.scriptSources.call(client,1,{ttlMs:125,observationMs:ms===85?85:250});
  assert.deepEqual(events,['watch','enable',ms+0.125,'this-watch']);
  assert.equal(x.coverage.observationWaitMs,ms);
  assert.equal(x.coverage.complete,false);
  assert.equal(x.watchCleanup.state,'closed');
  c.check(ms,1);
 }
});

test('Settlement checks file selection through the serialized provider after a late change',async t=>{
 const c=controlledInterval(t),events=[];
 c.begin(84.25,85);
 const input={async setInputFiles(){events.push('set');},async dispose(){events.push('dispose');},
  async evaluate(){events.push(c.now());return {verified:c.now()<85,selectionIntact:true};}};
 const locator={first:()=>locator,async elementHandles(){return [input];},async evaluateAll(){return events.length?true:null;}};
 const code=selectionCode({selector:'#upload',expectedDocument:'doc',settleMs:85},[{name:'a',size:1,base64:'YQ=='}]);
 const x=await runInNewContext('(async target=>{'+code+'})',{setTimeout,performance,Buffer})({
  url:()=>clockSource.url,locator:()=>locator
 });
 assert.deepEqual(events,['set',85,'dispose']);
 assert.equal(x.verified,false);
 c.check(85,1);
 // Some providers expose only the wall clock. Reject a backward or
 // stalled clock without re-sending the file or reporting a match.
 for(const wakes of [[84,85],[84,83],Array(32).fill(0)]){
  c.begin(...wakes);events.length=0;
  const execute=runInNewContext('(async target=>{'+code+'})',{setTimeout,Date:{now:c.now},Buffer});
  const effect=execute({url:()=>clockSource.url,locator:()=>locator});
  if(wakes.at(-1)===85){
   assert.equal((await effect).verified,false);
   assert.deepEqual(events,['set',85,'dispose']);
   c.check(85,1);
  }else{
   await assert.rejects(effect,/interval clock unavailable/);
   assert.deepEqual(events,['set','dispose']);
   c.check(...(wakes.length===2?[85,1]:Array(32).fill(85)));
  }
 }
});

test('Settlement checks a changed document on both serialized tab providers without an action',async t=>{
 const c=controlledInterval(t);
 for(const binding of [undefined,'doc']){
  c.begin(84.9,85.1);
  const reads=[];
  const target={url:()=>clockSource.url,isClosed:()=>false,async evaluate(){
   reads.push(c.now());
   return {route:clockSource.url,timeOrigin:43,readyState:'complete',body:true,nodes:c.now()<85?1:2};
  }};
  const context={pages:()=>[target],[Symbol.for('DevAiAye.extension-page-provider092')]:{
   binding,ids:new Map([[target,1]]),released:new Set()
  }};
  const client={session:'clock',leases:new Map([[1,{owned:true,connectionDocument:'doc',claimGeneration:'a'}]]),
   async pageProviderBinding092(){return binding;},async targetCode(_id,source){return source;},
   async run(source){
    const env={performance,clearTimeout(){},setTimeout:(fn,ms)=>ms>500?{}:setTimeout(fn,ms)};
    return binding?runInNewContext('('+source+')',env)({context:()=>context}):
     runInNewContext('(async target=>{'+source+'})',env)(target);
   }
  };
  const x=await reconciliationMethods.reconcileTab.call(client,1,{settleMs:85,budgetMs:4000});
  assert.deepEqual(reads,[0,85.1]);
  assert.equal(x.comparison,'sampled-fields-changed');
  assert.equal(x.waiting,'may-help');
  c.check(85,1);
 }
});
