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
