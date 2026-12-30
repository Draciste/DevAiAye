import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {fixture,disposable} from './retro-browser-fixture.mjs';
import {readOperation} from '../tools/operation-journal.mjs';
import {cleanCliError,projectRecovery075} from '../tools/cli-output.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {pollPostcondition,validateWaitForState,workflowMethods} from '../tools/browser-workflow.mjs';

// The final sample may straddle a deadline. Test the actual predicate on
// either path, then test both clock branches independently.
function assertPredicate(check,expected){
 assert.equal(check.sampleReason,expected);
 if(check.reason==='observation-after-deadline')assert.equal(check.late,true);
 else assert.equal(check.reason,expected);
 assert.ok(Number.isSafeInteger(check.observedAfterMs));
}
test('D29 D51 timing separates a sample completed in time, an exact deadline and late success',async()=>{
 for(const stamp of [9,10,11]){
  let now=0;
  const sample={matched:true};
  const res=await pollPostcondition(async()=>{now=stamp;return sample;},()=>now,10,async()=>assert.fail());
  assert.equal(res.matched===true,stamp<10);
  assert.equal(res.reason,stamp<10?undefined:'observation-after-deadline');
  assert.equal(res.sample,sample);
 }
});
// A provider can run out of time before returning its first full sample.
// Exercise the same wait command and keep a late match out of observed.
async function checkLateProperty(value){
 const stages=['initial-identity','selector-count','selector-sample','final-identity'];
 for(const [late,stage] of stages.entries()){
  let clock=0,step=0;
  const deliver=result=>{
   if(step++===late)clock=400;
   return result;
  };
  const target={
   evaluate:async()=>deliver({url:'https://state.invalid/',document:'one'}),
   locator:selector=>{
    assert.equal(selector,value.selector);
    return {count:async()=>deliver(1),evaluate:async()=>deliver({matched:true,propertyMatched:true,incomplete:false})};
   }
  };
  const run=body=>runInNewContext('(async target=>{'+body+'})',{performance:{now:()=>clock}})(target);
  const state=await workflowMethods.waitForState.call({targetCode:async(_,code)=>code,run},1,{...value,timeoutMs:400});
  assert.equal(step,late+1);
  assert.equal(state.state,'timeout');
  assert.equal(state.reason,'observation-after-deadline');
  assert.equal(state.observationTiming.stage,stage);
  assert.equal(state.observed,null);
  if(stage==='final-identity')assert.equal(state.lateObservation.predicate.propertyMatched,true);
  else assert.equal(state.lateObservation,undefined);
 }
}
test('D34 hidden selection, visible substitute, unchanged value and explicit property-only checks',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 const setup=()=>set('<select style="opacity:0" id=where><option value=x>1</option><option value=ZZZ>2</option></select>'+
  '<button role="combobox">Praha</button><button id=change onclick="document.querySelector(\'select\').value=\'ZZZ\'">Vyhledat</button>');
 await setup();
 const postcondition={selector:'#where',value:'ZZZ'};
 const args={id:'hidden',kind:'click',selector:'#change',postcondition,postconditionTimeoutMs:320};
 await assert.rejects(c.actOn(1,args),asyncError=>{
  assert.equal(asyncError.code,'ACTION_POSTCONDITION_NOT_OBSERVED');
  for(const item of [asyncError,mcpErrorResult(asyncError),projectRecovery075(asyncError)]){
   assert.equal(item.postconditionCheck.propertyMatched,true);
   assert.equal(item.postconditionCheck.visible,false);
   assert.equal(item.postconditionCheck.possibleReplacement,true);
   assertPredicate(item.postconditionCheck,'not-visible');
   assert.doesNotMatch(JSON.stringify(item.postconditionCheck),/ZZZ|where/);
  }
  return true;
 });
 const saved=await readOperation(join(c.dir,'operations'),'hidden');
 assert.equal(saved.postconditionCheck.propertyMatched,true);
 assert.equal(await page.locator('#where').inputValue(),'ZZZ');
 assert.equal(await page.locator('[role=combobox]').innerText(),'Praha');
 const value={...postcondition,valueMode:'dom-property'};
 assert.throws(()=>validateWaitForState({...value,text:'Praha'}));
 assert.equal((await c.waitForState(1,{...value,timeoutMs:1000})).state,'ready');
 const wrong=await c.waitForState(1,{...value,value:'bad',timeoutMs:400});
 const detail=['D34 property read',wrong.state,wrong.reason,wrong.observationTiming?.stage].filter(Boolean).join(' / ');
 assert.equal(wrong.state,'timeout',detail);
 assert.ok(wrong.observed?.predicate,'No complete selector sample. '+detail);
 assert.equal(wrong.observed.predicate.complete,true,detail);
 assert.equal(wrong.observed.predicate.propertyMatched,false);
 await checkLateProperty(value);
 await setup();
 const confirmed=await c.actOn(1,{...args,id:'property',postcondition:value,postconditionMode:'transition'});
 const result=confirmed.result??confirmed;
 assert.equal(result.verified,true);
 assert.equal(result.verificationScope.renderedState,'unverified');
 assert.equal(result.verificationScope.propertyMatched,true);
 assert.equal(result.outcomeEvidence.ui,'unverified');
});

test('D56 an incomplete predicate stays inconclusive through provider, CLI, journal and MCP',disposable,async t=>{
 const {c,set,page}=await fixture(t);
 await set('<button>Hledat</button><main aria-busy="true"><a>České památky</a></main>');
 const args={id:'busy',kind:'click',selector:'button',postcondition:{selector:'main',text:'České památky'},postconditionTimeoutMs:300};
 const inspect=check=>{
  assertPredicate(check,'busy-indicator');
  assert.equal(check.complete,false);
  assert.equal(check.matched,null);
 };
 await assert.rejects(c.actOn(1,args),e=>{
  inspect(e.postconditionCheck);
  inspect(projectRecovery075(e).postconditionCheck);
  inspect(mcpErrorResult(e).postconditionCheck);
  return true;
 });
 inspect((await readOperation(join(c.dir,'operations'),'busy')).postconditionCheck);
 const narrow=await c.waitForState(1,{selector:'main a',text:'České památky',textMode:'equals',timeoutMs:1000});
 assert.equal(narrow.state,'ready');
 await page.evaluate(()=>document.querySelector('main').removeAttribute('aria-busy'));
 await assert.rejects(c.actOn(1,{...args,id:'wrong',postcondition:{...args.postcondition,text:'Elsewhere'}}),e=>{
  assertPredicate(e.postconditionCheck,'text-not-matched');
  assert.equal(e.postconditionCheck.matched,false);
  assert.equal(e.postconditionCheck.complete,true);
  return true;
 });
});

test('D24 D44 valid schema failure taxonomy in the direct client, CLI and MCP projections',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 await set('<button onclick="this.dataset.sent=1">Vyhledat</button>');
 const valid={kind:'click',target:{role:'button',name:'Vyhledat'},postcondition:{selector:'#confirmation'}};
 for(const [request,path,field] of [
  [{...valid,excat:'should-not-echo'},'','excat'],
  [{...valid,target:{...valid.target,exact:'should-not-echo'}},'/target','exact'],
  [{...valid,postcondition:{...valid.postcondition,unknown:'should-not-echo'}},'/postcondition','unknown']
 ]){
  await assert.rejects(c.actOn(1,request),e=>{
   for(const projected of [e,cleanCliError(e),mcpErrorResult(e)]){
    assert.equal(projected.code,'INVALID_ARGUMENT');
    assert.equal(projected.dispatch,'not-attempted');
    const invalid=projected.validationErrors.find(row=>row.field===field);
    assert.equal(invalid.instancePath,path);
    assert.ok(invalid.allowedFields.includes(path==='/target'?'role':'selector'));
    assert.doesNotMatch(JSON.stringify(projected),/should-not-echo/);
   }
   return true;
  });
 }
 await assert.rejects(c.actOn(1,{kind:'click',selector:'button'}),{code:'INVALID_ARGUMENT',dispatch:'not-attempted'});
 assert.equal(await page.locator('button').getAttribute('data-sent'),null);
});

test('D05 D27 D32 D36 D46 sampled ambiguity and occlusion, including two live forms, a hidden template and SVG label',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 const control='<input id=q placeholder="Položka" value="sensitive-id">';
 await set('<form>'+control+'</form><form>'+control+'</form><div hidden>'+control+'</div>');
 const submit=selector=>c.actOn(1,{kind:'click',selector,postcondition:{selector:'form'}});
 const get=async selector=>{
  let failure;
  await assert.rejects(submit(selector),e=>{failure=mcpErrorResult(e);return e.code==='ACTION_PREFLIGHT_FAILED'});
  assert.equal(failure.dispatch,'not-attempted');
  assert.doesNotMatch(JSON.stringify(failure),/sensitive-id|Položka/);
  return failure.preflight;
 };
 const empty=await get('input[type="text"]');
 assert.equal(empty.targetEvidence.matches.total,0);
 const ambiguous=await get('#q');
 assert.equal(ambiguous.targetEvidence.matches.visibleAndEnabled,2);
 assert.equal(ambiguous.targetEvidence.matches.allSampled,true);
 assert.equal(ambiguous.targetEvidence.matches.total,3);
 assert.deepEqual(ambiguous.candidates.slice(0,2).map(c=>c.context.formIndex),[0,1]);
 assert.equal(ambiguous.candidates[0].context.defaultTextInput,true);
 const icon='<svg width="100" height="50"><rect x="0" y="0" width="100" height="50"/></svg>';
 await set('<button id=action style="position:fixed;left:0;top:0;width:100px;height:50px">'+icon+'</button>'+
   '<button hidden id=action></button><button hidden id=action></button>'+
   '<div id=shield role=dialog style="position:fixed;left:0;top:0;width:30px;height:28px;"></div>');
 const result=await get('#action');
 assert.equal(result.targetEvidence.matches.visible,1);
 assert.equal(result.targetEvidence.matches.centerIntercepted,0);
 assert.equal(result.targetEvidence.matches.otherSamplesIntercepted,1);
 assert.equal(result.candidates[0].context.centerRelation,'descendant');
 await page.locator('#shield').evaluate(n=>n.style.width='100px');
 assert.equal((await get('#action')).targetEvidence.matches.centerIntercepted,1);
 await page.locator('#shield').evaluate(n=>n.style.pointerEvents='none');
 assert.equal((await get('#action')).targetEvidence.matches.otherSamplesIntercepted,0);
 assert.equal((await c.preflight(1,{target:{role:'button'}})).count,1);
 await set('<label style="position:relative;"><input type=checkbox id=x style="width:60px;height:40px"><span style="position:absolute;inset:-70px">'+icon+'</span></label>');
 const label=(await c.preflight(1,{selector:'#x'})).candidates[0];
 assert.equal(label.context.associatedLabel,true);
 assert.equal(label.context.centerRelation,'associated-label');
 assert.equal(await page.locator('#x').isChecked(),false);
 await set('<button>One</button>'.repeat(14));
 const partial=await get('button');
 assert.equal(partial.targetEvidence.matches.total,14);
 assert.equal(partial.targetEvidence.matches.allSampled,false);
 assert.equal(partial.targetEvidence.matches.sampled,8);
});
