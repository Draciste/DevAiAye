import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,disposable} from './fixtures/isolated-page.mjs';

const observe=(c,options)=>c.developerFeature(1,{method:'observeCollection',options});
const cards={selector:'main',rows:'a',kind:'links',context:true};
const list=n=>Array.from({length:n},(_,i)=>'<a href="/detail?id='+i+'&nonce=withheld" data-row="R'+i+'">'+
 ' '.repeat(350)+'Příliš   žluťoučký 🦫 '+i+' </a>').join('');

test('Column cutoffs describe a mounted scan, reply windows and site paging independently',disposable,async t=>{
 const {client,set}=await setup(t);
 await set('<main>'+list(24)+'</main><button>Další</button>');
 const input={...cards,limit:10,publicIdParameters:['id'],indicators:{nextPage:'button'}};
 const a=await observe(client,input);
 assert.equal(a.state,'observed');
 const b=await observe(client,a.next),c=await observe(client,b.next);
 assert.deepEqual([a,b,c].map(x=>[x.window.before,x.window.returned,x.window.remaining]),[[0,10,14],[10,10,4],[20,4,0]]);
 assert.equal(c.next,undefined);
 const all=[a,b,c].flatMap(x=>x.items);
 assert.equal(all.length,24);
 all.forEach((v,i)=>{
  assert.equal(v.label,'Příliš žluťoučký 🦫 '+i);
  assert.equal(v.index,i);
  assert.equal(v.destination.publicIds.id,String(i));
  assert.equal(v.labelCut,false);
 });
 assert.doesNotMatch(JSON.stringify(all),/withheld/);
 assert.equal(c.window.siteNext,'visible');
 assert.equal(a.window.wholeCaptureInReply,false);
 assert.equal(a.window.scanComplete,true);
 const short=await observe(client,{...input,maxRows:8});
 assert.equal(short.window.matched,24);
 assert.equal(short.window.captured,8);
 assert.equal(short.window.scanComplete,false);
 assert.equal(short.next,undefined);
 await set('<main><a href="?id=113&id=115">'+' '.repeat(9000)+'late</a><a href="?id=redacted">'+'a'.repeat(191)+'🐉</a></main>');
 const cut=await observe(client,input);
 assert.equal(cut.items[0].labelLimit,'raw-limit');
 assert.equal(cut.items[0].destination.publicIds.id,undefined);
 assert.equal(cut.items[1].label.length,191);
 assert.equal(cut.items[1].labelLimit,'text-limit');
 assert.equal(cut.items[1].destination.publicIds.id,undefined);
});

test('Read-only recheck preserves a busy zero, later rows and failed follow-up without resubmitting',disposable,async t=>{
 const {client,set,page}=await setup(t);
 await set('<select><option>500</option></select><i>loading</i><main aria-busy="true"></main>');
 const read=client.run.bind(client);
 let first=true;
 client.run=async(...args)=>{
  const result=await read(...args);
  if(first){first=false;await set('<select><option>500</option></select><main>'+list(500)+'</main>');}
  return result;
 };
 const query={...cards,context:false,recheckAfterMs:55,budgetMs:1500,indicators:{pageSize:'select',empty:'b',loading:'i',error:'small'}};
 const step=await observe(client,query);
 assert.equal(step.recheck.first.disposition.state,'zero-unresolved');
 assert.equal(step.recheck.current,'second-sample');
 assert.equal(step.window.captured,500);
 assert.equal(step.disposition.sizeComparison,'equal');
 assert.equal(step.recheck.action,'none');
 assert.equal(step.recheck.sameMountedSample,false);
 client.run=read;
 await set('<select><option>100</option></select><main>'+list(50)+'</main>');
 const partial=await observe(client,query);
 assert.equal(partial.disposition.sizeComparison,'fewer');
 assert.equal(partial.disposition.state,'data-observed');
 await set('<main></main><b>Nic</b>');
 assert.equal((await observe(client,query)).disposition.state,'explicit-empty-marker');
 await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<small>Unavailable</small>'));
 assert.equal((await observe(client,query)).disposition.state,'zero-unresolved');
 await set('<main>'+list(3)+'</main>');
 client.run=async(...args)=>{const result=await read(...args);await set('<p>changed</p>');return result;};
 const fail=await observe(client,query);
 assert.equal(fail.state,'recheck-unavailable');
 assert.equal(fail.recheck.second.state,'missing-region');
 assert.equal(fail.recheck.first.items.length,3);
 assert.equal(fail.recheck.first.items[0].destination.linkRef,undefined);
 assert.equal(fail.items.length,0);
 assert.equal(fail.snapshot,undefined);
});

test('Table rows, alternative layouts and exact identifiers retain their positions and punctuation',disposable,async t=>{
 const {client,set}=await setup(t);
 const layout='<tr><th>Title</th><th>ID</th></tr><tr><td>ERAF.1</td><td><a href="?id=12">file</a></td></tr>'+
  '<tr><td>ERAF1</td><td><a href="?id=13">file</a></td></tr>';
 await set('<main><table>'+layout+'</table><table hidden>'+layout+'</table><table>'+layout.replace('id=12','id=14')+'</table></main>');
 const table={columns:[0,1],exact:{column:0,text:'ERAF.1'}};
 const sample=await observe(client,{...cards,rows:'tr',table});
 assert.equal(sample.tableSummary.dataRows,6);
 assert.equal(sample.tableSummary.headingRows,3);
 assert.equal(sample.tableSummary.exact.matched,3);
 assert.equal(sample.tableSummary.exact.different,3);
 assert.equal(sample.items[2].position.cells[0].value,'ERAF1');
 assert.equal(sample.items[1].position.column,1);
 assert.equal(sample.items[1].position.exact,'match');
 assert.equal(sample.tableSummary.tables[1].sameSampledTargetOrderAs,0);
 assert.equal(sample.tableSummary.tables[1].visible,0);
 assert.equal(sample.tableSummary.tables[2].sameSampledTargetOrderAs,null);
 const replay=await observe(client,{...cards,rows:'tr',compareTo:sample.snapshot,table:{exact:{text:'ERAF.1',column:0},columns:[0,1]}});
 assert.equal(replay.comparison.sameSampledRows,true);
});

test('Repeated labels retain branch, route and position independently of a later view change',disposable,async t=>{
 const {client,set,page}=await setup(t);
 const group=x=>'<section><h2>'+x+'</h2><a href="/fixture">Register</a></section>';
 await set('<main>'+group('Komora I')+group('Komora II')+'<a href="#page" target="_blank">Register</a></main>');
 const a=await observe(client,cards);
 assert.equal(a.items[1].near.value,'Komora II');
 assert.equal(a.items[0].near.value,'Komora I');
 assert.equal(a.items[0].destination.route,'current-address');
 assert.equal(a.items[0].destination.linkRef,undefined);
 assert.equal(a.items[2].destination.route,'fragment-only');
 assert.equal(a.items[2].targetHint,'new-context-requested');
 assert.equal(a.counts.distinctExactTargets,2);
 await page.evaluate(()=>{location.hash='page';});
 const b=await observe(client,{...cards,compareTo:a.snapshot});
 assert.equal(b.comparison.fragmentChanged,true);
 assert.equal(b.comparison.sameSampledRows,true);
 await page.evaluate(()=>{document.querySelector('h2').textContent='Změna';});
 const c=await observe(client,{...cards,compareTo:b.snapshot});
 assert.equal(c.comparison.sameRoute,true);
 assert.equal(c.comparison.sameSampledRows,false);
 assert.equal(c.comparison.newContext,'not-observed-by-this-read');
 for(const bad of [{recheckAfterMs:0},{recheckAfterMs:null},{compareTo:a.snapshot,recheckAfterMs:100},{publicIdParameters:['sid']},{table:{exact:{column:-1,text:'x'}}}]){
  await assert.rejects(observe(client,{...cards,...bad}));
 }
});

test('D72 an identical public ID and path do not erase other route differences or imply a click',disposable,async t=>{
 const {client,set,page}=await setup(t);
 await set('<main><a href="?id=5&amp;view=withheld" onclick="window.clicked=123">Same label</a>'+
  '<a href="?id=005">Sibling</a><a href="?id=5&amp;id=5">Duplicate</a><a href="/leaf?id=5">Other</a>'+
  '<a href="https://else.invalid/fixture?id=5">Other site</a><a href="#current">Here</a></main>');
 await page.evaluate(()=>history.replaceState(null,"","?id=5"));
 const records=await observe(client,{...cards,publicIdParameters:['id']});
 const x=records.items.map(j=>j.destination);
 assert.deepEqual(Array.from(x,d=>d.route),['different-address','different-address','different-address','different-address','different-address','fragment-only']);
 assert.deepEqual(Array.from(x,d=>d.samePath),[true,true,true,false,false,true]);
 assert.deepEqual(Array.from(x,d=>d.publicIdRelation.id),['same','different','unverified','unverified','unverified','same']);
 assert.equal(x[0].queryChanged,true);
 assert.equal(x[5].queryChanged,false);
 assert.equal(records.items[0].inlineClickDeclared,true);
 assert.equal(records.items[1].inlineClickDeclared,false);
 assert.match(x[0].next,/href/);
 assert.equal(x[2].publicIds.id,undefined);
 assert.equal(await page.evaluate(()=>window.clicked),undefined);
 assert.doesNotMatch(JSON.stringify(records),/withheld|window\.clicked/);
 const plain=await observe(client,cards);
 assert.equal(plain.items[0].destination.publicIdRelation,undefined);
 assert.equal(plain.items[0].destination.publicIds,undefined);
 await page.evaluate(()=>history.replaceState(null,"","?id=5&id=5"));
 const noisy=await observe(client,{...cards,publicIdParameters:['id']});
 assert.equal(noisy.items[0].destination.publicIdRelation.id,'unverified');
});

test('A visible table heading or a neighboring link cannot witness a visible data row',disposable,async t=>{
 const {client,set,page}=await setup(t);
 const opt={...cards,rows:'tr, .stray',table:{columns:[0],exact:{column:0,text:'S.2'}}};
 await set('<main><a class="stray" href="?ad=1">outside</a><table><thead><tr><th>Title</th></tr></thead>'+
  '<tbody hidden><tr><td>S.2</td></tr></tbody></table></main>');
 const a=await observe(client,opt);
 assert.equal(a.disposition.state,'hidden-data-only');
 assert.equal(a.disposition.data,1);
 assert.equal(a.tableSummary.visibleDataRows,0);
 assert.equal(a.tableSummary.outsideTables,1);
 assert.equal(a.tableSummary.exact.matched,1);
 assert.equal(a.tableSummary.exact.visibleMatched,0);
 assert.equal(a.counts.visibleRows,2);
 await page.evaluate(()=>document.querySelector('tbody').hidden=false);
 const b=await observe(client,opt);
 assert.equal(b.disposition.state,'data-observed');
 assert.equal(b.tableSummary.visibleDataRows,1);
 assert.equal(b.tableSummary.exact.visibleMatched,1);
 await set('<main><table><tr><td hidden>S.2</td><td>Other</td></tr></table></main>');
 const c=await observe(client,opt);
 assert.equal(c.tableSummary.exact.matched,1);
 assert.equal(c.tableSummary.exact.visibleMatched,0);
 assert.equal(c.tableSummary.visibleDataRows,1);
 await set('<main><table><tr><th scope="row">S.2</th></tr><tr><td><span hidden>S.2</span></td></tr>'+
  '<tr><td><table><tr><td>S.2</td></tr></table></td></tr></table></main>');
 const d=await observe(client,opt);
 assert.equal(d.tableSummary.exact.unverified,1);
 assert.equal(d.tableSummary.exact.matched,3);
 assert.equal(d.tableSummary.exact.visibleMatched,2);
 assert.equal(d.tableSummary.dataRows,4);
 assert.equal(d.disposition.visibleData,4);
});

test('Nested records retain their own DOM table and header scope even inside outer headings',disposable,async t=>{
 const {client,set}=await setup(t);
 const opt={...cards,rows:'tr',table:{columns:[0,1],exact:{column:0,text:'S.2'}}};
 await set('<main><table><thead><tr><th>Book</th><th><table><tbody><tr><td>S.2</td></tr>'+
  '<tr><td><a href="?id=4">S.3</a></td></tr></tbody></table></th></tr></thead><tbody><tr><td>S.4</td></tr></tbody></table></main>');
 const a=await observe(client,opt);
 assert.equal(a.items.length,4);
 assert.deepEqual(Array.from(a.items,el=>[el.position.table,el.position.row,el.position.heading,el.position.column]),
   [[0,0,true,null],[1,0,false,null],[1,1,false,0],[0,1,false,null]]);
 assert.equal(a.tableSummary.dataRows,3);
 assert.equal(a.tableSummary.headingRows,1);
 assert.equal(a.tableSummary.exact.matched,1);
 assert.equal(a.tableSummary.exact.different,2);
 assert.equal(a.tableSummary.tables[0].occurrences,0);
 assert.equal(a.tableSummary.tables[1].occurrences,1);
 assert.equal(a.items[0].destination,undefined);
 assert.ok(a.items[2].destination);
});
