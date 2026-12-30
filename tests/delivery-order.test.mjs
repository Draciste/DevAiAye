import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, disposable } from './fixtures/isolated-page.mjs';
import { workflowMethods } from '../tools/browser-workflow.mjs';
import { mcpErrorResult } from '../tools/mcp-result.mjs';

const order={selector:'#board header',before:['A','B'],after:['B','A']};
const path={kind:'drag',points:[{x:54,y:34},{x:171,y:34}],hitSelector:'#a',steps:5,
 postcondition:{selector:'#a header',text:'B',textMode:'rendered-equals'}};
const board='<style>body{margin:0}#board{display:flex}section{width:117px;height:80px}</style>'+
 '<div id="board"><section id="a"><header>A</header></section><section id="b"><header>B</header></section></div>';

async function prepare(page,set,mode){
 await set(board);
 await page.evaluate(mode=>{
  const a=document.querySelector('#a header'), b=document.querySelector('#b header');
  globalThis.received=[0,0];
  document.onmousedown=()=>{globalThis.received[0]++;};
  document.onmousemove=event=>{
   if(event.clientX>110)return;
   if(mode==='hover')b.textContent='wrong';
   if(mode==='covered')document.querySelector('#a').style.pointerEvents='none';
  };
  document.onmouseup=()=>{
   globalThis.received[1]++;
   a.textContent='B';b.textContent='A';
   if(mode==='missing')b.remove();
   if(mode==='duplicate')b.textContent='B';
   if(mode==='extra')b.after(document.createElement('header'));
   if(mode==='invisible')b.style.opacity='0';
   if(mode==='stale')history.pushState(null,'','#next');
   if(mode==='negated')a.textContent='Not B';
  };
 },mode);
}
test('B03 ordered drag requires a real permutation of distinct labels and reports its extra reads in the plan',async()=>{
 const plan=options=>workflowMethods.pointerGesture.call({},1,{...path,planOnly:true,...options});
 const old=await plan({}), next=await plan({orderCheck:order});
 assert.equal(next.rpcEstimate.orderCheck.total,3);
 assert.equal(next.rpcEstimate.totalMinimum,old.rpcEstimate.totalMinimum+6);
 assert.deepEqual(next.rpcEstimate.locatorHit,{count:2,evaluate:2,total:4});
 assert.equal(next.rpcEstimate.identityAndGeometry.beforeButtonDown,1);
 const noHit=await plan({orderCheck:order,hitSelector:undefined});
 assert.equal(noHit.rpcEstimate.totalMinimum,next.rpcEstimate.totalMinimum-4);
 assert.deepEqual(next.dispatchEstimate,old.dispatchEstimate);
 const request=(before,after)=>({selector:'header',before,after});
 await plan({orderCheck:request(['Žluť','字','🦄'],['🦄','Žluť','字'])});
 for (const invalid of [null,false,{},[],{...order,unknown:true},{...order,selector:' '},
  request(['A'],['B']),request(['A','B'],['B','B']),request(['A','B'],['B','C']),request(['A','B'],['B','A','C']),
  request(['A','B'],['A','B']),request(['A',' '],[' ','A']),request(['A',1],[1,'A']),request(['A','\u200B'],['\u200B','A']),
  request(['A','\uD800'],['\uD800','A']),request(['a',,'b'],['b',,'a']),request(['a','A','a'],['a','a','A'])])
  await assert.rejects(plan({orderCheck:invalid}),{code:'INVALID_ARGUMENT',dispatch:'not-attempted'});
 await assert.rejects(plan({orderCheck:order,kind:'move'}),{code:'INVALID_ARGUMENT',dispatch:'not-attempted'});
});

test('B03 a passing first column alone cannot approve a missing, repeated, invisible or extra destination',disposable,async t=>{
 const {page,client,set}=await setup(t);
 // Use BrowserAccess.effect and the operation journal with the serialized transport.
 delete client.effect;
 for(const mode of ['legacy','ok','only','missing','duplicate','extra','invisible','negated','stale','second-condition']){
  await prepare(page,set,mode);
  const options={...path,...(mode==='legacy'?{}:{orderCheck:order})};
  if(mode==='only')delete options.postcondition;
  if(mode==='second-condition')options.postcondition={...path.postcondition,text:'Never'};
  const r=client.developerFeature(1,{method:'pointerGesture',options});
  if(['legacy','ok','only'].includes(mode)){
   const z=(await r).result;
   assert.equal(z.verified,true);
   assert.equal(z.orderVerification,mode==='legacy'?'not-checked':'observed');
   assert.equal(z.applicationPostcondition,'observed');
   if(mode!=='legacy')assert.equal(z.pointerProgress.orderCheck.after.matched,true);
   assert.deepEqual(await page.locator('#board header').allInnerTexts(),['B','A']);
  }else{
   const e=await r.then(()=>null,e=>e);
   assert.equal(e?.code,'ACTION_POSTCONDITION_NOT_OBSERVED',mode);
   for(const failure of [e,mcpErrorResult(e)]){
    assert.equal(failure.dispatch,'completed',mode);
    const p=failure.pointerProgress;
    assert.equal(p.completed.down,1);assert.equal(p.completed.up,1);
    assert.equal(p.orderCheck.initial.matched,true);
    assert.equal(p.orderCheck.beforePress.matched,true);
    if(mode==='second-condition'){
     assert.equal(p.orderCheck.after.matched,true);
     assert.equal(p.orderCheck.after.count,2);
     continue;
    }
    assert.notEqual(p.orderCheck.after.matched,true);
    assert.equal(p.orderCheck.after.reason,mode==='stale'?'source-changed':
     ['extra','missing'].includes(mode)?'count-mismatch':'item-mismatch');
   }
   if(mode==='missing')assert.deepEqual(await page.locator('#board header').allInnerTexts(),['B']);
  }
  assert.deepEqual(await page.evaluate(()=>globalThis.received),[1,1]);
 }
});

test('B03 preflight, the first move and the release are different input boundaries',disposable,async t=>{
 const {page,client,set}=await setup(t);
 // Use BrowserAccess.effect and the operation journal with the serialized transport.
 delete client.effect;
 for(const mode of ['start','invalid','hover','covered']){
  await prepare(page,set,mode);
  if(mode==='start')await page.locator('#b header').evaluate(e=>e.remove());
  const moved=mode==='hover'||mode==='covered';
  if(moved)await page.mouse.move(800,180);
  if(moved)assert.equal(await page.evaluate(()=>document.elementFromPoint(54,34)?.closest('#a')?.id),'a');
  const options={...path,orderCheck:mode==='invalid'?{...order,selector:'header['}:order};
  const e=await client.developerFeature(1,{method:'pointerGesture',options}).then(()=>null,e=>e);
  assert.equal(e?.code,mode==='covered'?'POINTER_HIT_CHANGED':'POINTER_ORDER_PRECONDITION_FAILED',mode);
  assert.equal(e.dispatch,moved?'partial':'not-attempted');
  assert.equal(e.pointerProgress.attempted.down,0);
  assert.equal(e.pointerProgress.completed.move,moved?1:0);
  assert.deepEqual(await page.evaluate(()=>globalThis.received),[0,0]);
 }
});

test('B04 a row limit in nested open roots is not absence and a focused read recovers the inner button',disposable,async t=>{
 const {page,client,set}=await setup(t);
 await set('<div id="top"><button>First</button><button>Second</button></div><article id="outer"></article>');
 await page.evaluate(()=>{
  const a=document.querySelector('article').attachShadow({mode:'open'});
  a.innerHTML='<section id="inner"></section>';
  a.querySelector('section').attachShadow({mode:'open'}).innerHTML='<button>Další 🦄</button>';
 });
 const read=opts=>client.developerFeature(1,{method:'controlCandidates',options:{selector:'body',detail:'evidence',includeOpenShadow:true,...opts}});
 const first=await read({maxRows:1});
 assert.equal(first.coverage.endReason,'maxRows');
 assert.equal(first.coverage.completeWithinSelectedSource,false);
 const last=await read({selector:'#outer',maxRows:24});
 const actual=last.subtrees.flatMap(x=>x.controls);
 assert.equal(actual.length,1);
 assert.equal(actual[0].selectorPath.length,3);
 assert.equal(actual[0].tag,'button');
 assert.equal(await page.evaluate(path=>path.reduce((r,p)=>r.shadowRoot?.querySelector(p)??r.querySelector(p),document).innerText,actual[0].selectorPath),'Další 🦄');
});
