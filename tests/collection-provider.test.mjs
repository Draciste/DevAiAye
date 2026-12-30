import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,disposable} from './retro-browser-fixture.mjs';
import {cleanCliError} from '../tools/cli-output.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {describeDeveloperMethod} from '../tools/developer-features.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';
import {randomUUID} from 'node:crypto';

const links={selector:'main',rows:'a',kind:'links',context:true};
const origin='https://observation.invalid';
const approve=(linkRef,id)=>({id,linkRef,expectedOrigin:origin,confirmPublicNavigation:true,
 goal:{selector:'h1',text:'1876'},timeoutMs:1000});
const dev=(c,method,options)=>c.developerFeature(1,{method,options});

test('collection schemas are discoverable as dev operations, with intentionally different read and navigation surfaces',()=>{
 for(const method of ['observeCollection','followCollectionLink']){
  const contract=describeDeveloperMethod(method);
  assert.equal(contract.kind,'tab');
  assert.equal(contract.inputSchema.additionalProperties,false);
  const entry=describeCatalogue({id:'browser.'+method});
  assert.match(JSON.stringify(entry),/docs\/COLLECTIONS\.md/);
 }
});

test('D16 D45 D48 D54 Q1 Q7 complete link inventories survive independent text cutoffs and grouping collisions',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 const samples=[[21,21,1],[80,80,2],[44,38,2],[5,4,2],[300,300,300]];
 for(const [count,unique,paths] of samples){
  await set('<main><section><h2>Výtisky 1872</h2>'+('<p>Introduction</p>'.repeat(200))+
   Array.from({length:count},(_,i)=>'<p>Obálka <a href="/detail/'+(i%unique%paths)+'?r=secret'+(i%unique)+'&amp;odd=priv">'+(i%7===0?'-':i===1?'':'Listiny')+'</a></p>').join('')+'</section></main>');
  const short=await c.readPage(1,{selector:'main',maxChars:48,urlMode:'path'});
  assert.doesNotMatch(short.text,/Listiny/);
  const result=await dev(c,'observeCollection',{...links,budgetMs:1200,limit:17});
  assert.equal(result.coverage.complete,true);
  assert.equal(result.counts.linkOccurrences,count);
  assert.equal(result.counts.distinctExactTargets,unique);
  assert.equal(result.counts.distinctDisplayPaths,paths);
  assert.equal(result.counts.hiddenDifferences,unique-paths);
  assert.equal(result.counts.distinctSampledLabels,2);
  assert.equal(result.items[0].labelState,'punctuation-or-symbol');
  assert.equal(result.items[1].labelState,'empty');
  assert.equal(result.items[0].heading.value,'Výtisky 1872');
  assert.match(result.items[0].container.value,/Obálka/);
  assert.equal(result.items[0].destination.parameterCount,2);
  assert.deepEqual(result.items[0].destination.publicNames,['r']);
  assert.doesNotMatch(JSON.stringify(result),/odd|priv|secret\d/);
  assert.equal(result.families[0].omitted,Math.max(0,count-17));
  let seen=result.items.map(i=>i.destination.targetOrdinal),part=result;
  while(part.next){
   part=await c.observeCollection(1,part.next);
   assert.equal(part.snapshot,result.snapshot);
   assert.equal(part.coverage.offset,seen.length);
   seen.push(...part.items.map(i=>i.destination.targetOrdinal));
  }
  assert.equal(seen.length,count);
  assert.equal(new Set(seen).size,unique);
  if(count===300){
   const limited=await c.observeCollection(1,{...links,maxRows:12,limit:12});
   assert.equal(limited.coverage.complete,false);
   assert.equal(limited.coverage.end,'maxRows');
   assert.equal(limited.coverage.totalMatches,300);
   assert.equal(limited.next,undefined);
   await page.locator('a').last().evaluate(n=>n.href='/other');
   assert.equal((await c.observeCollection(1,result.next)).state,'collection-changed');
  }
 }
});

test('D51 D54 full private query is used only for the selected public destination. Reject swapped, hidden, forged and rebound links',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 let hits=[];
 await page.route(origin+'/reader**',r=>{
  const url=new URL(r.request().url());hits.push(url.search);
  return r.fulfill({contentType:'text/html; charset=utf-8',body:'<main><h1>'+url.searchParams.get('r')+'</h1></main>'});
 });
 const display='<main><a href="/reader?r=1876&amp;lang=cz">1872</a><a href="/reader?r=1877">1872</a>'+
  '<details><summary>More</summary><a href="/reader?r=1878">Hidden</a></details>'+
  '<a href="/reader?sid=secret">Session</a><a href="/reader?sid=other">Second</a>'+
  '<a href="javascript:void(0)">Script</a></main>';
 await set(display);
 const get=()=>c.observeCollection(1,links);
 const r=await get();
 assert.equal(r.counts.rows,6);assert.equal(r.counts.visibleRows,5);
 assert.equal(r.counts.withoutCommonSessionKeys,4);
 assert.equal(r.counts.visibleLinkOccurrences,4);assert.equal(r.counts.distinctVisibleTargets,4);
 assert.equal(r.counts.distinctVisiblePaths,1);
 assert.equal(r.items[2].collapsed,true);
 for(const i of [2,3,4,5])assert.equal(r.items[i].destination?.linkRef,undefined);
 const href=r.items[0].destination.linkRef;
 const follow=(linkRef,id)=>c.followCollectionLink(1,approve(linkRef,id));
 await assert.rejects(follow(r.snapshot+'.'+randomUUID(),'forged'),{dispatch:'not-attempted'});
 await assert.rejects(c.followCollectionLink(1,{...approve(href,'origin'),expectedOrigin:'https://another.invalid'}),{dispatch:'not-attempted'});
 await page.locator('a').first().evaluate(n=>n.href='/reader?r=1878');
 await assert.rejects(follow(href,'swapped'),{dispatch:'not-attempted'});
 await page.reload();await set(display);
 await assert.rejects(follow(href,'replaced'),{dispatch:'not-attempted'});
 const current=await get();
 const token=current.items[0].destination.linkRef;
 assert.equal(hits.length,0);
 const result=await dev(c,'followCollectionLink',approve(token,'selected'));
 assert.equal(result.result.verified,true);
 assert.equal(result.result.destination.exact,true);
 assert.deepEqual(hits,['?r=1876&lang=cz']);
 assert.doesNotMatch(JSON.stringify(result),/1876|lang=cz|sid=secret/);
 assert.equal(await page.locator('h1').innerText(),'1876');
 await assert.rejects(follow(token,'stale'),{dispatch:'not-attempted'});
 await page.goto(origin+'/fixture');await set(display);
 const wrong=(await get()).items[1].destination.linkRef;
 await assert.rejects(follow(wrong,'wrong'),e=>{
  assert.equal(e.dispatch,'completed');assert.equal(e.code,'ACTION_POSTCONDITION_NOT_OBSERVED');
  assert.doesNotMatch(JSON.stringify(mcpErrorResult(e)),/\?r=1877/);
  return true;
 });
 assert.deepEqual(hits,['?r=1876&lang=cz','?r=1877']);
});

test('D25 D31 D35 D38 D43 Q1 Q2 reflow 40 to 80, duplicates, partial, recovery, different page and detail under same address',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 const range=(from,n)=>Array.from({length:n},(_,i)=>i+from);
 const setup=async(ids,tag='A')=>set('<main><h1>Books</h1><p class=total>1466</p><p class=total>1466</p><aside>'+tag+'</aside>'+
  ids.map(i=>'<article '+(i?'data-id="'+i+'"':'')+'><a class=work href="/book/'+i+'">Work</a><a href="/author">Author</a><a href="/preview.pdf">Preview</a></article>').join('')+'</main>');
 const options={selector:'main',rows:'article',keyAttribute:'data-id',linkSelector:'a.work',kind:'records',
  indicators:{total:'.total',detail:'aside',heading:'h1'}};
 const sample=compareTo=>c.observeCollection(1,{...options,...(compareTo?{compareTo}:{})});
 await setup(range(1,40));
 const a=await sample();
 assert.equal(a.counts.rows,40);
 assert.equal(a.counts.distinctExactTargets,40);
 assert.equal(a.metrics.total.count,2);
 assert.equal((await c.observeCollection(1,links)).counts.linkOccurrences,120);
 await setup(range(1,80));
 const b=await sample(a.snapshot);
 assert.equal(b.comparison.added.count,40);
 assert.equal(b.comparison.removed.count,0);
 await setup([...range(1,20),...range(41,40),...range(21,20)]);
 const shuffled=await sample(b.snapshot);
 assert.equal(shuffled.comparison.added.count,0);
 assert.equal(shuffled.comparison.moved.count,60);
 assert.equal(shuffled.comparison.sameOrderedKeys,false);
 assert.equal((await c.observeCollection(1,{...options,rows:'section',compareTo:b.snapshot})).state,'scope-changed');
 await setup(range(1,40),'B');
 const restore=await sample(a.snapshot);
 assert.equal(restore.comparison.sameSampledOrderAndContent,true);
 assert.deepEqual(restore.comparison.metricChanges,['detail']);
 assert.equal(restore.comparison.sameRoute,true);
 await setup([0,2,2,5]);
 const off=await sample(a.snapshot);
 assert.equal(off.counts.keys.missing,1);
 assert.equal(off.counts.keys.duplicates,1);
 assert.equal(off.comparison.duplicateAfter.count,1);
 assert.equal(off.comparison.sameOrderedKeys,null);
 assert.equal(off.comparison.quality,'limited');
 await page.locator('main').evaluate(el=>el.setAttribute('aria-busy','true'));
 assert.equal((await sample()).coverage.complete,false);
 await setup([]);
 assert.equal((await sample()).counts.rows,0);
 await set('<header>Search</header>');
 assert.equal((await sample()).state,'missing-region');
});

test('D26 D49 D52 Q4 input, suggestions and selected location remain different observations even after a timeout',disposable,async t=>{
 const {c,set,page}=await fixture(t);
 const setup=async()=>{
  await set('<input id=q aria-controls=hits role=combobox><ul id=hits role=listbox></ul><div id=record></div>');
  await page.evaluate(()=>{
   const input=document.querySelector('input'),hits=document.querySelector('ul');
   input.addEventListener('keyup',()=>{
    if(input.value!=='Ji')return;
    setTimeout(()=>{
     hits.innerHTML='<li id=a role=option><a href="/a">Jilemnice A</a></li><li id=b role=option><a href="/b">Jilemnice B</a></li>';
     input.setAttribute('aria-activedescendant','a');input.setAttribute('aria-expanded','true');
    },80);
   });
  });
 };
 const observeResults={selector:'#hits',rows:'li, li > a',keyAttribute:'id',kind:'suggestions',input:'#q',
  indicators:{detail:'#record'},waitForChangeMs:540};
 const req={kind:'fill',selector:'#q',value:'Ji',postcondition:{selector:'#q',value:'Ji'},observeResults};
 await setup();
 const field=await c.actOn(1,req);
 assert.equal(field.result.fieldState.valueRetained,true);
 assert.equal(field.resultsObservation.summary.change,'unchanged-sample');
 assert.equal(field.resultsObservation.after.counts.visibleRows,0);
 await setup();
 const typed=await c.actOn(1,{...req,keyDelayMs:30});
 const {after,summary}=typed.resultsObservation;
 assert.equal(summary.change,'change-observed');
 assert.equal(after.related,true);
 assert.equal(after.coverage.skippedNested,2);
 assert.equal(after.counts.rows,2);
 assert.equal(after.counts.active,1);
 assert.equal(after.counts.selected,0);
 assert.equal(after.items[0].active,true);
 assert.equal(after.metrics.detail.items[0].label,'');
 assert.equal(await page.inputValue('#q'),'Ji');
 await setup();
 await assert.rejects(c.actOn(1,{...req,keyDelayMs:20,postcondition:{selector:'#record',text:'Jilemnice'},postconditionTimeoutMs:400}),e=>{
  const projected=mcpErrorResult(e);
  assert.equal(projected.resultsObservation.after.visibleRows,2);
  assert.equal(projected.resultsObservation.change,'change-observed');
  assert.equal(projected.resultsObservation.automaticReplay,false);
  assert.doesNotMatch(JSON.stringify(projected.resultsObservation),/Jilemnice/);
  return true;
 });
});

test('only an interrupted navigation is uncertain. A failed marker read preserves successful dispatch without replay',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 let hits=0;
 await page.route(origin+'/book**',r=>{
  hits++;
  return r.fulfill({contentType:'text/html',body:'<main><h1>1876</h1></main>'});
 });
 const request=async id=>{
  await set('<main><a href="/book?year=1876">Review</a></main>');
  const {items}=await c.observeCollection(1,links);
  return approve(items[0].destination.linkRef,id);
 };
 const locate=page.locator.bind(page), navigate=page.goto.bind(page);
 const first=await request('after');
 page.locator=sel=>sel==='h1'?{count:async()=>1,evaluate:async()=>{throw Error('interrupted marker ?session=hidden');}}:locate(sel);
 await assert.rejects(c.followCollectionLink(1,first),e=>{
  assert.equal(e.dispatch,'completed');
  assert.equal(e.effectUnknown,false);
  assert.equal(e.code,'ACTION_POSTCONDITION_NOT_OBSERVED');
  assert.equal(e.postconditionCheck.reason,'observation-failed');
  assert.equal(e.postconditionCheck.complete,false);
  assert.equal(e.postconditionCheck.matched,null);
  assert.doesNotMatch(JSON.stringify(e),/session=hidden/);
  return true;
 });
 page.locator=locate;
 assert.equal(hits,1);assert.equal(await page.locator('h1').innerText(),'1876');
 await page.goto(origin+'/fixture');
 const second=await request('during');
 page.goto=async()=>{throw Error('navigation interrupted');};
 await assert.rejects(c.followCollectionLink(1,second),e=>{
  assert.equal(e.dispatch,'attempted-effect-unknown');
  assert.equal(e.effectUnknown,true);
  return true;
 });
 page.goto=navigate;
 assert.equal(hits,1);
});

test('visible text near the link stays separate from the clicked label and from hidden fragments',disposable,async t=>{
 const {c,set}=await fixture(t);
 await set('<main><h2>Series</h2><p>Volume <a href="/edition?r=1876">A 187<span hidden>5</span></a><u>2</u><br>'+
  'XYZ<a href="/edition?r=1910">—</a>ABC<br><a href="/edition?r=1920">1920</a></p></main>');
 const o=await c.observeCollection(1,{...links,context:true});
 const [first,second,third]=o.items;
 assert.equal(first.readableLabel.value,'A 187');
 assert.equal(first.adjacent.before.value,'Volume');
 assert.equal(first.adjacent.after.value,'2');
 assert.equal(first.destination.linkRef.length,73);
 assert.equal(second.labelState,'punctuation-or-symbol');
 assert.equal(second.adjacent.before.value,'XYZ');assert.equal(second.adjacent.after.value,'ABC');
 assert.equal(third.adjacent.before.value,'');
 assert.equal(third.adjacent.after.value,'');
 assert.doesNotMatch(JSON.stringify(o),/\?r=1876/);
});
test('D38 Q2 one timed out click changes a list. Reconcile only the explicitly requested region and preserve uncertainty',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 await set('<button id=resize>100</button><main></main><p id=status>20</p><p id=done>Not ready</p>');
 await page.evaluate(()=>{
  const rows=n=>document.querySelector('main').innerHTML=Array.from({length:n},(_,i)=>
   '<article data-id="row-'+i+'"><a href="/detail/'+i+'">Copy '+i+'</a></article>').join('');
  rows(20);
  document.body.dataset.presses='0';
  document.querySelector('#resize').onclick=()=>{
   document.body.dataset.presses++;
   rows(100);document.querySelector('#status').textContent='100';
  };
 });
 let injections=0;
 const original=page.locator.bind(page);
 page.locator=(selector,...rest)=>{
  const loc=original(selector,...rest);
  if(selector==='#resize'){
   // Interrupt at actual dispatch. A failed locator interception would
   // exercise the postcondition timeout instead of a lost acknowledgement.
   const first=loc.first.bind(loc);
   loc.first=()=>{
    const chosen=first();
    const handles=chosen.elementHandles.bind(chosen);
    chosen.elementHandles=async()=>{const result=await handles();
     for(const handle of result){
      const click=handle.click.bind(handle);
      handle.click=async opts=>{
       await click(opts);
       injections++;
       throw Object.assign(Error('lost command acknowledgement'),{name:'TimeoutError'});
      };
     }
     return result;
    };
    return chosen;
   };
  }
  return loc;
 };
 const observeResults={selector:'main',rows:'article',keyAttribute:'data-id',indicators:{pageSize:'#status'}};
 const args={id:'resizePage',selector:'#resize',kind:'click',postcondition:{selector:'#done',text:'Shown'},observeResults};
 let anchor;
 await assert.rejects(c.actOn(1,args),e=>{
  for(const entry of [e,cleanCliError(e),mcpErrorResult(e)]){
   assert.equal(entry.code,'ACTION_COMMAND_TIMEOUT');assert.equal(entry.effectUnknown,true);
   assert.equal(entry.dispatch,'attempted-effect-unknown');
   const summary=entry.resultsObservation;
   assert.equal(summary?.change,'change-observed');
   assert.equal(summary.before.rows,20);assert.equal(summary.after.rows,100);
   assert.equal(summary.comparison.added,80);assert.deepEqual(summary.comparison.metricChanges,['pageSize']);
   assert.equal(summary.automaticReplay,false);
   assert.doesNotMatch(JSON.stringify(summary),/Copy |row-|\?q/);
   assert.equal(summary.before.snapshot,anchor??=summary.before.snapshot);
   assert.match(anchor,/^[a-f0-9-]{36}$/);
  }
  return true;
 });
 assert.equal(injections,1);
 const again=await c.observeCollection(1,{...observeResults,compareTo:anchor});
 assert.equal(again.comparison.added.count,80);
 assert.equal(await page.locator('body').getAttribute('data-presses'),'1');
});

test('D49 D52 Q4 compare selection, expanded state, actual works and duplicate place names independently',disposable,async t=>{
 const {c,set,page}=await fixture(t);
 await set('<input id=q aria-controls=hits role=combobox aria-expanded=false><ul id=hits role=listbox>'+
  ['Texas','Praha','Praha','Jilemnice','Praha'].map((name,i)=>'<li id="o'+i+'" data-id="'+(i===2?1:i)+'" role=option>'+
   '<a id="link'+i+'" href="/item/'+i+'">'+name+'</a></li>').join('')+'</ul>'+
  '<button id=toggle>Toggle</button><main id=works>'+('<article>Result</article>'.repeat(31))+'</main>'+
  '<div id=record></div><div id=count>31</div>');
 await page.evaluate(()=>{
  const el=document.querySelector('input');
  document.querySelector('#toggle').onclick=()=>el.setAttribute('aria-expanded','true');
 });
 const q={selector:'#hits',rows:'li, li > a',keyAttribute:'data-id',kind:'suggestions',input:'#q',indicators:{detail:'#record',total:'#count'}};
 const initial=await c.observeCollection(1,q);
 assert.equal(initial.counts.rows,5);
 assert.equal(initial.counts.keys.distinct,4);
 assert.equal(initial.counts.distinctSampledLabels,3);
 const action=await c.actOn(1,{id:'expand',kind:'click',selector:'#toggle',postcondition:{selector:'#q',attribute:{name:'aria-expanded',value:'true'}},observeResults:q});
 assert.equal(action.resultsObservation.summary.change,'change-observed');
 assert.deepEqual(action.resultsObservation.summary.comparison.controlChanges,['expanded']);
 assert.equal(action.resultsObservation.summary.after.distinctKeys,4);
 await page.evaluate(()=>{
  document.querySelector('input').setAttribute('aria-activedescendant','link3');
  document.querySelector('#o0').setAttribute('aria-selected','true');
  document.querySelector('#record').textContent='160780, Praha, Texas';
 });
 const after=await c.observeCollection(1,{...q,indicators:{total:'#count',detail:'#record'},compareTo:initial.snapshot});
 assert.equal(after.state,'observed');
 assert.equal(after.counts.active,1);assert.equal(after.counts.selected,1);
 assert.equal(after.items[3].active,true);assert.equal(after.items[0].selected,true);
 assert.equal(after.items[3].selected,false);
 assert.equal(after.metrics.detail.items[0].label,'160780, Praha, Texas');
 assert.equal(after.metrics.total.items[0].label,'31');
 assert.equal((await c.observeCollection(1,{selector:'#works',rows:'article'})).counts.rows,31);
 await page.evaluate(()=>document.querySelector('#link2').id='link3');
 assert.equal((await c.observeCollection(1,q)).counts.active,0);
});

test('D25 D31 Q1 41 complete pages and a partial last page. Do not equate repeated locations with a single record',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 const seen=new Set(),places=new Set(),visited=[],uris=new Set();
 const walk=async (offset,previous)=>{
  const body=Array.from({length:Math.min(24,992-offset)},(_,j)=>{
   const id=offset+j;
   return '<article data-key="unit-'+id+'"><a href="/location?unit='+id+'">Place '+(id%677)+'</a></article>';
  });
  await set('<header id=total>992</header><main>'+body.join('')+'</main><p id=p>'+String(offset/24+1)+'</p>');
  const r=await c.observeCollection(1,{selector:'main',rows:'article',keyAttribute:'data-key',indicators:{total:'#total',page:'#p'},...(previous?{compareTo:previous}:{})});
  assert.equal(r.coverage.complete,true);assert.equal(r.metrics.total.items[0].label,'992');
  assert.equal(r.metrics.page.items[0].label,String(visited.length+1));
  assert.equal(r.items.length,body.length);assert.equal(r.counts.distinctDisplayPaths,1);
  assert.equal(r.counts.distinctExactTargets,body.length);
  if(previous){
   assert.equal(r.comparison.sameRoute,true);assert.equal(r.comparison.added.count,body.length);
   assert.equal(r.comparison.removed.count,24);assert.equal(r.comparison.sameOrderedKeys,false);
   assert.deepEqual(r.comparison.metricChanges,['page']);
  }
  visited.push(body.length);uris.add(page.url());
  for(const [j,item]of r.items.entries()){
   assert.equal(item.key,'unit-'+(offset+j));
   seen.add(item.key);places.add(item.label);
  }
  return r.snapshot;
 };
 let snapshot;
 for(let offset=0;offset<992;offset+=24)snapshot=await walk(offset,snapshot);
 assert.equal(seen.size,992);assert.equal(uris.size,1);assert.equal(places.size,677);
 assert.deepEqual(visited,[...Array(41).fill(24),8]);
});

test('result readback stays in the source origin even if no list existed initially. Lost transport adds no read',disposable,async t=>{
 const {beginCollectionObservation}=await import('../tools/browser-collection.mjs');
 const {c,page,set}=await fixture(t);
 const query={selector:'#suggestions',rows:'li',input:'#q',kind:'suggestions'};
 await set('<input id=q>');
 const guard={check(){}};
 const after=await beginCollectionObservation(c,1,query,guard,page.url());
 const other='https://second.invalid/changed';
 await page.route(other,r=>r.fulfill({contentType:'text/html',body:'<ul id=suggestions><li>Private entry</li></ul>'}));
 await page.goto(other);
 const result=await after();
 assert.equal(result.before.state,'missing-region');assert.equal(result.after.state,'scope-changed');
 assert.equal(result.summary.change,'unverified');
 assert.doesNotMatch(JSON.stringify(result),/Private entry/);
 const sample=await beginCollectionObservation(c,1,query,guard,page.url());
 let calls=0;
 c.run=async()=>{calls++;throw Error('No automatic command');};
 const lost=await sample({unconfirmed:true});
 assert.equal(calls,0);assert.equal(lost.summary.after.state,'unavailable');
 assert.equal(lost.summary.change,'unverified');
 assert.equal(lost.summary.before.snapshot,lost.before.snapshot);
 assert.doesNotMatch(JSON.stringify(lost.summary),/Private entry/);
});
