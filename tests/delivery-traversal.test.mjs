import assert from 'node:assert/strict';
import test from 'node:test';
import {setup,disposable} from './fixtures/isolated-page.mjs';

const names=['parentNode','assignedSlot','parentElement','firstChild','lastChild','previousSibling','nextSibling',
 'nextElementSibling','firstElementChild','previousElementSibling','localName','tagName','nodeType','attributes',
 'childNodes','hidden','id','action','name','method','style','classList','dataset','elements','nodeValue',
 'getAttribute','hasAttribute','getClientRects','querySelector','querySelectorAll','getBoundingClientRect','matches',
 'checkVisibility','contains','closest','getRootNode','getAttributeNames','scrollTop','scrollHeight','clientHeight','shadowRoot'];
const expected=['Číst 0','Číst 1','Číst 2'];
function fixture(collision){
 return '<form action="/save" id=f name="test"><h2>Section One</h2><ul style="max-height:24px;overflow:auto" id=list>'+
  expected.map((text,i)=>'<li role="row" aria-rowindex="'+(i+1)+'"><a href="/detail?id='+i+'">'+text+'</a></li>').join('')+
  '</ul><button id=go>Answer</button><input id=x name=user autocomplete=username>'+
  names.map((key,i)=>'<input type=hidden value="not-in-the-output" name="'+(collision?key:'test'+i)+'">').join('')+
  '</form><h3>Section Two</h3>';
}
const search={rowSelector:'li',fields:{a:{kind:'text',selector:'a'}}};
const controls={selector:'body',controlSelector:'#go',detail:'evidence',visibleOnly:false,includeAssociatedLabels:true};

test('Form controls cannot hijack native traversal, route declarations, roles or the last sibling',disposable,async t=>{
 const {client,page,set}=await setup(t);
 const call=(method,options={})=>client.developerFeature(1,{method,options});
 for(const collision of [false,true]){
  await set(fixture(collision));
  const result=await call('controlCandidates',controls);
  assert.equal(result.subtrees[0].controls[0].label,'Answer');
  const sections=await call('inspectSections',{scope:'body'});
  const selected=sections.candidates.find(item=>item.tag==='form');
  assert.equal(selected.id,'f');
  assert.equal(await page.locator(selected.selector).count(),1);
  const scope=await call('findScrollContainers078',{selector:'#list'});
  const scroller=scope.candidates.find(item=>item.axes.y&&!item.axes.page);
  assert.equal(await page.locator(scroller.selector).getAttribute('id'),'list');
  const window=await call('virtualViewSummary',{selector:'#list',rowSelector:'li',visibility:'css-visible'});
  assert.deepEqual(window.rows.map(r=>r.index),[1,2,3]);
  const {scan}=await call('auditAgentReadiness');
  assert.equal(scan.complete,true);
  const form=(await call('loginSurface')).items.find(x=>x.kind==='form');
  assert.equal(form.actionRelation,'same-origin');
  assert.equal(form.method,'get-default');
  const routes=await call('diagnoseRoutes',{includePerformance:false});
  assert.equal(routes.items.find(x=>x.kind==='form').url,new URL('/save',page.url()).href);
  const records=(await call('observeEvidence',{selector:'#f',query:'Číst'})).records;
  assert.equal(records[0].text,'Section One'+expected.join('')+'Answer');
  const reader=await client.reader(1,{scope:'body'});
  assert.equal(reader.results[0].result.text,'Section One'+expected.join('')+'AnswerSection Two');
  const rows=(await client.extract(1,search)).results[0].result.rows;
  assert.deepEqual(rows.map(x=>x.a),expected);
  assert.equal((await client.preflight(1,{selector:'#go'})).candidates[0].visible,true);
 }
});

test('Isolated CDP traversal can read the original three records through a form with named children',disposable,async t=>{
 const {client,page,set}=await setup(t);
 await set(fixture(true));
 const channel=await page.context().newCDPSession(page);
 client.cdp=async (id,method,args)=>{assert.equal(id,1);return channel.send(method,args);};
 client.pageProviderBinding092=async()=>null;
 try{
  const result=await client.developerFeature(1,{method:'extractSubtree',options:{selector:'body',...search,includeContext:true}});
  assert.equal(result.state,'available');
  assert.equal(result.subtrees[0].coverage.truncated,false);
  assert.deepEqual(result.subtrees[0].rows.map(r=>r.a),expected);
  const candidates=await client.developerFeature(1,{method:'controlCandidates',options:controls});
  assert.equal(candidates.subtrees[0].controls[0].label,'Answer');
  assert.equal((await client.inspectFrames(1)).frames[0].capability.state,'available');
 }finally{await channel.detach();}
});

test('A04 separate competing names, missing and duplicate references, and read-only state from a candidate label',disposable,async t=>{
 const {client,set,page}=await setup(t);
 const probe=()=>client.developerFeature(1,{method:'controlCandidates',options:{
  selector:'body',controlSelector:'.check',includeFormFields:true,detail:'evidence',visibleOnly:false,includeAssociatedLabels:true}});
 await set('<span id="tx:a">Kup</span><span id="tx:a">Prodej</span>'+
  '<input class=check id=a aria-labelledby="tx:a" readonly>'+
  '<button class=check id=b aria-label="Confirm">Cancel</button>'+
  '<button class=check id=c title="Next"><svg><title>Close</title></svg></button>'+
  '<button class=check id=d><img alt="Delete"><i aria-label="Terms"></i></button>'+
  '<button class=check id=e><img alt="Reject" style="display:none"></button>'+
  '<input id=f class=check aria-labelledby="z absent"><b id=z>Potvrdit</b>'+
  '<button class=check id=g aria-label=" Přijmout "> Přijmout</button>'+
  '<button class=check id=h><img alt="Delete" aria-hidden="TRUE"></button>'+
  '<input id=i class=check aria-labelledby=heading><span id=heading>Žlutá</span><div id=j></div>');
 await page.evaluate(()=>document.querySelector('#j').attachShadow({mode:'open'}).innerHTML='<b id=heading>Else</b>');
 const controls=(await probe()).subtrees.flatMap(b=>b.controls);
 const at=id=>{const c=controls.find(c=>c.idHint===id);assert.ok(c,id);return c;};
 assert.equal(at('a').label,'Kup');assert.equal(at('a').state.readOnly,true);
 assert.equal(at('a').labelPartial,true);assert.ok(at('a').ambiguity.includes('duplicate-label-reference'));
 assert.equal(at('b').label,'Confirm');assert.equal(at('b').alternateText.text,'Cancel');
 for(const id of ['b','c','d'])assert.ok(at(id).ambiguity.includes('different-name-hints'),id);
 assert.ok(at('c').visualEvidence.hints.some(x=>x.source==='svg-title'&&x.text==='Close'));
 assert.deepEqual(at('d').visualEvidence.hints.map(x=>x.text),['Delete','Terms']);
 for(const id of ['e','h']){assert.equal(at(id).label,'');assert.equal(at(id).visualEvidence?.hints,undefined);}
 assert.equal(at('f').labelPartial,true);assert.ok(at('f').ambiguity.includes('label-incomplete'));
 assert.equal(at('g').ambiguity,undefined);
 assert.equal(at('i').label,'Žlutá');assert.equal(at('i').ambiguity,undefined);
 assert.ok(!JSON.stringify(controls).includes('domView('));
});

test('A04 watch a form through an attribute mutation and a detach even if named children shadow DOM members',disposable,async t=>{
 const {client,page,set}=await setup(t);
 const session=await page.context().newCDPSession(page);
 client.cdp=async (id,method,args)=>{assert.equal(id,1);return session.send(method,args);};
 client.pageProviderBinding092=async()=>null;
 await set('<form id=f><input name=getAttribute><input name=isConnected><input name=closest><input name=value></form>');
 const {handle}=await client.openDOMWatch(1,{selector:'#f',mode:'content',acknowledgeContent:true,watchAttributes:true,attributes:['title']});
 try{
  await page.evaluate(()=>document.querySelector('#f').title='Dobrý den 🐝');
  const first=await client.readDOMWatch(handle);
  assert.equal(first.records.length,1);assert.equal(first.records[0].value,'Dobrý den 🐝');
  await page.evaluate(()=>document.querySelector('#f').remove());
  const last=await client.readDOMWatch(handle,{cursor:first.next});
  assert.equal(last.state,'partial');assert.equal(last.reason,'root_detached');assert.equal(last.coverage.lossPossible,true);
 }finally{await client.closeDOMWatch(handle);await session.detach();}
});
