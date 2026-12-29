import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {acquireSessionFlight} from '../tools/session-flight.mjs';
import {applicationObservation,readOperation} from '../tools/operation-journal.mjs';
import {excludedSelectorFunction} from '../tools/browser-subtrees.mjs';
import {fixture,disposable} from './retro-browser-fixture.mjs';
import {workflowMethods,pollPostcondition} from '../tools/browser-workflow.mjs';

// Keep timing independent from VM speed and from the renderer tests below.
// The command itself still runs. Delay only the provider's final identity.
test('A matching sample one millisecond before, on and after a wait deadline keeps its actual timing',async()=>{
 for(const budget of [190,220,310,320,400,550,650,800,1500,1600,2000,2500,3000,4000]){
  for(const delta of [-1,0,1]){
   let clock=0,identities=0,matched=0;
   const target={
    evaluate:async()=>{
     if(++identities===2)clock=budget+delta;
     return {document:'doc-one',url:'https://test.invalid/'};
    },
    locator:sel=>{assert.equal(sel,'#status');return {
     count:async()=>1,evaluate:async()=>{matched++;return {matched:true,incomplete:false};}
    };}
   };
   const run=body=>runInNewContext('(async target=>{'+body+'})',{performance:{now:()=>clock}})(target);
   const result=await workflowMethods.waitForState.call({targetCode:async(_,body)=>body,run},1,
    {selector:'#status',text:'Approved',textMode:'rendered-equals',timeoutMs:budget,pollMs:25});
   assert.equal(identities,2);
   assert.equal(matched,1);
   assert.equal(result.state,delta<0?'ready':'timeout');
   if(delta<0)assert.equal(result.observed.selected,true);
   else {
    assert.equal(result.reason,'observation-after-deadline');
    assert.equal(result.observed,null);
    assert.equal(result.lateObservation.selected,true);
    assert.equal(result.observationTiming.stage,'final-identity');
    assert.equal(result.observationTiming.elapsedMs,budget+delta);
   }
   clock=0;
   const receipt=await pollPostcondition(async()=>{clock=budget+delta;return {matched:true};},
    ()=>clock,budget,()=>assert.fail('polling again would hide a late response'));
   assert.equal(!!receipt.matched,delta<0);
   assert.deepEqual(receipt.sample,{matched:true});
   if(delta>=0)assert.equal(receipt.reason,'observation-after-deadline');
  }
 }
 // A visible change needs a full stable interval. A late timer or a late
 // second observation must not convert it into verified success.
 for(const elapsed of [154,155,156,429,430,431]){
  for(const delayed of ['timer','observation']){
   let clock=0,reads=0;
   const requested=[];
   const result=await pollPostcondition(async()=>{
    reads++;
    if(delayed==='observation'&&reads===2)clock=elapsed;
    return {matched:true};
   },()=>clock,430,ms=>{
    requested.push(ms);
    assert.ok(ms>0&&ms<=100);
    clock=delayed==='timer'&&requested.length===1?elapsed:clock+ms;
   },155);
   assert.deepEqual(requested,elapsed===154?[100,1]:[100]);
   assert.equal(reads,elapsed===154?3:delayed==='timer'&&elapsed>=430?1:2);
   assert.equal(clock,Math.max(155,elapsed));
   // The final sample stays available for diagnosis even on a missed deadline.
   assert.deepEqual(result,elapsed<430?{matched:true,sample:{matched:true}}:
    {reason:delayed==='timer'?'stability-window-incomplete':'observation-after-deadline',sample:{matched:true}});
  }
 }
});

test('Observation versions cover native selections, toggles, mixed states and declared signals in both directions',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 const query={query:'invoices',selector:'article',ready:'#ready',bindings:{filter:'#filter'}};
 for(const [html,fn] of [
  ['<input id=filter type=checkbox value="fixed">',n=>n.checked=!n.checked],
  ['<input id=filter type=checkbox value="fixed">',n=>n.indeterminate=!n.indeterminate],
  ['<input id=filter type=radio value="fixed">',n=>n.checked=!n.checked],
  ['<select multiple id=filter><option selected>Praha</option><option>Brno</option></select>',n=>n.options[1].selected=!n.options[1].selected],
  ['<select id=filter><option value=fixed>1</option><option value=fixed>2</option></select>',n=>n.selectedIndex=1-n.selectedIndex],
  ['<button role=checkbox aria-checked=false id=filter>Paid</button>',n=>n.setAttribute('aria-checked',n.getAttribute('aria-checked')==='true'?'false':'true')]
 ]){
  await set('<b id=ready>Done</b><article>東京</article>'+html);
  const a=await c.observeEvidence(1,query);
  await page.locator('#filter').evaluate(fn);
  const b=await c.observeEvidence(1,{...query,previous:a});
  await page.locator('#filter').evaluate(fn);
  const d=await c.observeEvidence(1,{...query,previous:b});
  for(const obs of [b,d])assert.deepEqual(obs.freshness.changed,['binding:filter'],html);
  assert.equal(d.dependencyVersions['binding:filter'],a.dependencyVersions['binding:filter']);
  assert.equal((await c.observeEvidence(1,{...query,previous:d})).freshness.state,'valid_for_supplied_dependencies');
 }
 await set('<unknown-filter id=filter></unknown-filter>');
 assert.equal((await c.observeEvidence(1,query)).dependencyVersions['binding:filter'],null);
});

test('Readiness and loading distinguish attachment, visible content, clipping and uncertainty',disposable,async t=>{
 const {c,set}=await fixture(t);
 const read=opts=>c.observeEvidence(1,{query:'visible invoices',selector:'article',ready:'#ready',loading:'#wait',...opts});
 for(const [style,visible] of [['display:contents',true],['opacity:0',false],['clip-path:inset(100%)',false],['overflow:hidden;width:0;height:0',false]]){
  await set('<div style="'+style+'"><b id=ready>Ready</b></div>');
  assert.equal((await read()).coverage.state==='not_found_in_scope',visible,style);
  assert.equal((await read({markerMode:'attached'})).coverage.state,'not_found_in_scope');
  await set('<b id=ready>Ready</b><div style="'+style+'"><b id=wait>Loading</b></div>');
  assert.equal((await read()).coverage.state==='not_ready',visible,style);
 }
 await set('<div id=ready style="display:contents">Ready</div>');
 assert.equal((await read()).coverage.state,'not_found_in_scope');
 for(const child of ['','\u200B\u2060','<span hidden>Ready</span>','<img width=20 height=10 alt=Done>']){
  const box=id=>'<div style="width:60px;height:24px" id="'+id+'">'+child+'</div>';
  await set(box('ready'));
  const ready=await read();
  assert.equal(ready.markers.ready.state,null,child);
  assert.notEqual(ready.coverage.state,'not_found_in_scope',child);
  assert.equal((await read({markerMode:'attached'})).coverage.state,'not_found_in_scope');
  await set('<b id=ready>Done</b>'+box('wait'));
  const busy=await read();
  assert.equal(busy.markers.loading.state,null,child);
  assert.notEqual(busy.coverage.state,'not_found_in_scope',child);
  assert.equal((await read({markerMode:'attached'})).coverage.state,'not_ready');
 }
 await set('<div id=ready></div><div hidden id=wait style="width:60px;height:24px"></div>');
 await c.run('return target.evaluate(()=>document.querySelector("#ready").attachShadow({mode:"open"}).innerHTML="<span>Načteno</span>");');
 assert.equal((await read()).coverage.state,'not_found_in_scope');
 await set('<b id=ready>Ready</b>'+'<b id=wait hidden>busy</b>'.repeat(66));
 const unknown=await read();
 assert.equal(unknown.markers.loading.state,null);
 assert.notEqual(unknown.coverage.state,'not_found_in_scope');
});

test('Readiness checks the deadline inside the last element without certifying a partial goal or an empty result',disposable,async t=>{
 const {c,page}=await fixture(t);
 for(const kind of ['goal','ready','empty','footer','status','guide']){
  for(const delta of [-1,0,1]){
   for(const detail of ['compact','full']){
    const budgetMs=kind==='status'||kind==='guide'?50:300;
    const at=budgetMs+delta;
    await page.evaluate(({kind,at})=>{
     document.title=kind==='status'?'Verifying your browser':'Oh noes!';
     const last=kind==='footer'?'<main><p>Access Denied: error code 1234abcd</p></main><footer><p id="last">Protected by Anubis from Techaro.</p></footer>':
      kind==='status'?'<h1 id="last">Verifying your browser</h1>':'<p id="last">Ready</p>';
     document.body.innerHTML='<span id="first">Available</span>'+last;
     if(kind==='guide'){
      document.title='A guide';
      document.body.innerHTML='<main><h1>Guide</h1><blockquote>Ověřujeme, že jste člověk.</blockquote><p id="entry">This is the result</p></main>';
     }
     const el=document.getElementById(kind==='guide'?'entry':'last'),rect=el.getBoundingClientRect;
     let time=0;
     if(kind==='guide'){
      const createRange=document.createRange.bind(document);
      document.createRange=()=>{
       const range=createRange(),rects=range.getClientRects.bind(range);
       range.getClientRects=()=>{
        if(el.contains(range.commonAncestorContainer))time=at;
        return rects();
       };
       return range;
      };
     }else el.getBoundingClientRect=function(){time=at;return rect.call(this);};
     Object.defineProperty(performance,'now',{configurable:true,value:()=>time});
    },{kind,at});
    try{
     const options=kind==='ready'||kind==='empty'?{markers:{[kind]:'#last'}}:{goal:{selector:kind==='goal'?'#last':'#first'}};
     if(kind==='guide')options.goal={selector:'#entry',text:'This is the result'};
     const result=await c.pageReadiness(1,{...options,detail,watch:false,...(kind==='guide'?{}:{budgetMs})});
     const scope=result.assessmentScope,coverage=result.assessment.coverage,label=JSON.stringify({kind,delta,detail,result});
     assert.equal(scope.budgetMs,budgetMs,label);
     if(kind==='guide'){
      assert.equal(result.verification.state,'not-observed',label);
      assert.equal(result.assessment.goal.firstMatchObserved,true,label);
     }
     assert.equal(coverage.elapsedMs,at,label);
     assert.equal(scope.probeLimit,delta<0?'end-of-document':'budgetMs',label);
     assert.equal(coverage.truncated,delta>=0,label);
     if(delta>=0){
      assert.equal(coverage.hintsMayBeOmitted,true,label);
      assert.equal(result.task.state,'unknown',label);
      assert.equal(result.state,'observation-unavailable',label);
      assert.equal(result.stopReason,'incomplete-probe',label);
      if(options.goal)assert.equal(result.assessment.goal.incomplete,true,label);
     }else{
      assert.equal(result.task.state,kind==='empty'?'observed-empty':'matched-at-sample',label);
      if(kind==='footer')assert.equal(result.verification.candidateEvidence?.provider,'anubis',label);
      if(kind==='status')assert.equal(result.verification.candidateObserved,true,label);
     }
    }finally{
     await page.evaluate(()=>{delete performance.now;delete document.createRange;});
    }
   }
  }
 }
});

test('Strict confirmation accounts for generated markers, child labels, pending state and ordinary bullets after one click',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 for(const [html,ok] of [
  ['<li class=neg>Saved</li>',false],['<li style="list-style-type:&quot;Not &quot;">Saved</li>',false],
  ['<i role=img aria-label="Not Saved" style="display:contents">Saved</i>',false],
  ['<i aria-busy=true>Saved</i>',false],['<li>Saved</li>',true],['<span>Saved</span>',true]
 ])for(const textMode of ['equals','rendered-equals']){
  await set('<style>.neg::marker{content:"Not "}</style><button>Apply</button><div id=target>Idle</div>');
  await page.evaluate(h=>{window.calls=0;document.querySelector('button').onclick=()=>{window.calls++;document.querySelector('#target').innerHTML=h;};},html);
  const postcondition={selector:'#target',text:'Saved',textMode};
  const action=c.actOn(1,{selector:'button',kind:'click',postcondition,postconditionMode:'transition',requireUnsatisfiedBaseline:true,timeoutMs:2000,postconditionTimeoutMs:430,stabilityMs:155});
  if(ok)assert.equal((await action).result.verified,true);
  else await assert.rejects(action,e=>e.applicationVerification==='not-observed'||e.postconditionCheck?.reason!=null);
  assert.equal((await c.waitForState(1,{...postcondition,timeoutMs:220,pollMs:25})).state==='ready',ok,html);
  assert.equal(await page.evaluate(()=>window.calls),1);
 }
});

test('Subtree selector function restrictions apply outside literals and escaped identifiers',disposable,async t=>{
 const {c,set}=await fixture(t);
 await set('<section data-tip=":has-text(test)"><button>Praha 🐿</button></section><section><button>Brno</button></section>');
 const found=await c.controlCandidates(1,{selector:'section[data-tip=":has-text(test)"]'});
 assert.deepEqual(found.subtrees[0].controls.map(x=>x.label),['Praha 🐿']);
 assert.equal(excludedSelectorFunction('#a\\:has\\(x\\)/*:has(a)*/'),false);
 for(const selector of ['section:has(button)','section:has-text("demo")','section:\\68 as(button)']){
  await assert.rejects(c.controlCandidates(1,{selector}),{code:'UNSUPPORTED_SELECTOR'});
 }
});

test('The guide returns the real semantic envelope and a lock cannot upgrade missing or contrary status evidence',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 const guide=await readFile(new URL('../docs/FIELD100.md',import.meta.url),'utf8');
 const fn=guide.match(/async function saveDraft\([^]*?\n\}/)?.[0];
 assert.ok(fn);
 const save=runInNewContext('('+fn+')');
 const run=c.run.bind(c),act=c.semanticAction.bind(c),folder=join(c.dir,'operations');
 for(const [name,value,state] of [['yes','Saved','observed'],['no','Not Saved','not-observed'],['unchanged','Draft','not-observed'],['missing',null,'unverified']]){
  for(const locked of [false,true]){
   const id=name+'-'+locked;
   await set('<article data-id=A><button>Save</button><output id=status>Draft</output></article>');
   await page.evaluate(value=>{window.count=0;document.querySelector('button').onclick=()=>{
    window.count++;const o=document.querySelector('output');if(value===null)o.remove();else o.textContent=value;
   };},value);
   const ref=(await c.semanticControls(1)).controls[0].reference;
   let lock;
   c.semanticAction=(tab,args)=>act(tab,{...args,id});
   c.run=async(...args)=>{
    const result=await run(...args);
    if(locked&&result?.applicationPostcondition!==undefined)lock=await acquireSessionFlight(folder,'operation',id);
    return result;
   };
   try{
    if(!locked)assert.equal(await save(c,1,ref),state==='unverified'?state:'text-transition-'+state);
    else await assert.rejects(save(c,1,ref),e=>{
     assert.equal(e.code,'OPERATION_JOURNAL_COMMIT_UNCONFIRMED');
     assert.equal(e.applicationVerification,state);
     assert.equal(e.operationVerification.applicationVerification,state);
     assert.equal(mcpErrorResult(e).operationVerification.applicationVerification,state);
     return true;
    });
   }finally{await lock?.release();}
   assert.equal((await readOperation(folder,id)).state,locked?'dispatched':'confirmed');
   assert.deepEqual(await page.evaluate(()=>[window.count,document.querySelector('#status')?.innerText??null]),[1,value]);
  }
 }
 assert.equal(applicationObservation({verified:true}),'not-checked');
 assert.equal(applicationObservation({applicationVerification:'observed',applicationPostcondition:'text-transition-not-observed'}),'not-observed');
 assert.equal(applicationObservation({applicationPostcondition:'unknown'}),'unverified');
});

test('A restored key or row after dispatch cannot certify the affected record',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 for(const scenario of ['stable','change','return','move','clone','pre']){
  await set('<article data-id="A"><button>Save</button></article>');
  await page.evaluate(s=>{
   const a=document.querySelector('article'),b=document.querySelector('button');
   window.clicked=[];
   b.onpointerdown=()=>{if(s==='change'||s==='return')a.dataset.id='B';};
   b.onclick=()=>{
    window.clicked.push(a.dataset.id);
    if(s==='return')a.dataset.id='A';
    if(s==='move'){a.remove();document.body.appendChild(a);}
   };
  },scenario);
  const ref=(await c.semanticControls(1)).controls[0].reference;
  if(scenario==='clone')await page.evaluate(()=>{const a=document.querySelector('article');a.replaceWith(a.cloneNode(true));});
  if(scenario==='pre')await page.evaluate(()=>document.querySelector('article').dataset.id='C');
  const op=c.semanticAction(1,{kind:'click',reference:ref,recordBinding:{ancestor:'article',attribute:'data-id',value:'A'}});
  if(scenario==='stable')assert.equal((await op).result.targetIntegrity.businessRecordBinding,'unverified');
  else if(['pre','clone'].includes(scenario))await assert.rejects(op,{dispatch:'not-attempted'});
  else await assert.rejects(op,{code:'SEMANTIC_ACTION_UNCONFIRMED',effectUnknown:true});
  assert.deepEqual(await page.evaluate(()=>window.clicked),['pre','clone'].includes(scenario)?[]:['change','return'].includes(scenario)?['B']:['A']);
 }
});

test('Rich editor guards bind actual endpoints, offsets, direction and node identity before any text event',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 for(const mode of ['insertText','type'])for(const kind of ['moved','cloned','backward','stable']){
  await set('<div id=ed contenteditable><span>řřř</span><span>řřř</span></div>');
  await page.evaluate(k=>{
   const el=document.querySelector('#ed'),a=el.firstChild.firstChild;
   el.focus();window.records=[];
   for(const e of ['input','beforeinput'])el.addEventListener(e,()=>window.records.push(e));
   getSelection().setBaseAndExtent(a,1,a,k==='backward'?2:1);
  },kind);
  const r=await c.editorText(1,{selector:'#ed'});
  await page.evaluate(k=>{
   const el=document.querySelector('#ed');let a=el.firstChild.firstChild;
   if(k==='moved')a=el.lastChild.firstChild;
   if(k==='cloned'){a.replaceWith(a.cloneNode());a=el.firstChild.firstChild;}
   getSelection().setBaseAndExtent(a,k==='backward'?2:1,a,1);
  },kind);
  const action=c.editorText(1,{mode,selector:'#ed',acknowledge:true,expectedDocument:r.document,expectedSelection:r.selection,expectedBefore:r.text,expectedAfter:r.text+'ř',text:'ř'});
  if(kind==='stable')assert.equal((await action).result.verified,true);
  else await assert.rejects(action,{code:'EDITOR_PRECONDITION_MISMATCH',dispatch:'not-attempted'});
  assert.deepEqual(await page.evaluate(()=>[...Array.from(document.querySelectorAll('span'),el=>el.textContent),window.records.length]),kind==='stable'?['řřřř','řřř',2]:['řřř','řřř',0]);
 }
});
