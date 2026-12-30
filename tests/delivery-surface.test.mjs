import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,disposable} from './fixtures/isolated-page.mjs';
const read=(client,options)=>client.developerFeature(1,{method:'inspectResearchSurface',options});

test('Data and obstacles, map markers, suggestions and form declarations remain distinct without dispatch',disposable,async t=>{
 const {client,set,page}=await setup(t);
 const regions={records:'.entry',suggestions:'.suggestion',login:'button',notifications:'output',mapData:'ins',
  mapWarning:'strong',category:'s',otherCategories:'aside',fields:'input',loading:'i',empty:'b',filters:'.filters'};
 await set('<h1>Overview</h1><main><form action="javascript:void(0)" method="post"><input name="elements" value="never-copy-me"><button>Log in</button></form>'+
  '<form action="/query?session=omit-me"><input name="action"><button formaction="/other">Submit</button></form>'+
  '<div class="entry"><a>x</a><a>y</a></div><div class="entry"></div><em class="suggestion">Example</em>'+
  '<strong>Map missing</strong><output>Notified</output><ins>321</ins><s>0</s><aside>152</aside><i hidden>Loading</i></main>');
 await page.evaluate(()=>{window.calls=0;document.addEventListener('submit',e=>{window.calls++;e.preventDefault();});});
 const r=await read(client,{selector:'main',regions,recheckAfterMs:50});
 assert.equal(r.observed.map,'data-and-warning');
 assert.equal(r.observed.loginAlongsideData,true);
 assert.equal(r.observed.suggestionsAlongsideRecords,true);
 assert.equal(r.regions.records.mounted,2);
 assert.equal(r.regions.notifications.visible,1);
 assert.equal(r.regions.suggestions.visible,1);
 assert.equal(r.regions.category.sampledNumbers[0],0);
 assert.equal(r.regions.otherCategories.sampledNumbers[0],152);
 assert.equal(r.observed.localCategoryOnly,true);
 assert.equal(r.regions.loading.visible,0);
 assert.deepEqual(r.forms.map(f=>[f.method,f.scheme,f.controls]),[['post','javascript',2],['get','https',2]]);
 assert.equal(r.forms[1].declaredOverrides,1);
 assert.equal(r.forms[0].submission,'unverified');
 assert.doesNotMatch(JSON.stringify(r),/never-copy-me|omit-me|void\(0\)/);
 assert.equal(await page.evaluate(()=>window.calls),0);
 await set('<main><button>Log in</button><b>No records here</b><i hidden>Loading</i></main>');
 const changed=await read(client,{regions,selector:'main',compareTo:r.snapshot});
 assert.equal(changed.observed.records,'empty-marker');
 assert.equal(changed.comparison.sameRoute,true);
 assert.equal(changed.comparison.regionChanges.includes('records'),true);
 assert.equal(changed.comparison.sameForms,false);
 assert.equal(changed.observed.loginAlongsideData,false);
});

test('HTTP observations, user verification and the intended public portion are orthogonal',disposable,async t=>{
 const {client,page}=await setup(t);
 const cases=[
  [405,'Please verify you are a human','<h1>Please verify you are a human</h1><p>item</p>','verification-text-candidate'],
  [503,'Service unavailable','<h1>Service unavailable</h1>','maintenance-candidate'],
  [200,'Guide','<article><h1>Verify you are human</h1></article><p>item</p>',null],
  [405,'Details','<p>item</p>','http-error']
 ];
 for(const [index,[status,title,body,signal]] of cases.entries()){
  const address='https://observation.invalid/check-'+index;
  await page.route(address,route=>route.fulfill({status,contentType:'text/html',body:'<!doctype html><title>'+title+'</title>'+body}));
  const nav=await page.goto(address,{waitUntil:'domcontentloaded'});
  assert.equal(nav.status(),status);
  const x=await read(client,{regions:{target:'p',records:'p'}});
  const exposed=await page.evaluate(()=>performance.getEntriesByType('navigation')[0]?.responseStatus??null);
  const family=page.context().browser().browserType().name();
  const unavailable=family==='webkit'&&[null,0].includes(exposed);
  if(!unavailable)assert.equal(exposed,status);
  assert.equal(x.access.status,unavailable?null:status);
  assert.equal(x.access.statusEvidence,unavailable?'unavailable':'navigation-timing');
  const expected=signal==='http-error'&&unavailable?null:signal;
  assert.equal(x.access.signal,expected);
  assert.equal(x.access.target,body.includes('item')?'observed-at-sample':'not-confirmed');
  assert.equal(x.access.authorization,'unverified');
  assert.equal(x.observed.observedDataDespiteSignal,!!expected&&body.includes('item'));
 }
});

test('Viewer navigation, book and PDF extents, text layers and decoded object IDs are independent',disposable,async t=>{
 const {client,set,page}=await setup(t);
 await page.route('https://observation.invalid/public/**',route=>{
  const n=route.request().url().includes('thumb')?8:25;
  return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+n+'" height="12"></svg>'});
 });
 const query={regions:{overlay:'div',textLayer:'article'},images:{selector:'img',decode:true,publicIdParameter:'id'},
  paging:{declared:'b',current:'small',linked:'a',bookPages:'p',pdfPages:'aside'}};
 const sheet=i=>'<b>206</b><a href="/page/1">1</a><a href="/page/205">205</a><a hidden href="/page/206">206</a><small>205</small>'+
  '<p>82</p><aside>91</aside><div>Use Flash</div><article hidden>Text</article><img src="/public/thumb-'+i+'.svg"><img src="/public/image-'+i+'.svg?session=private">';
 const display=async i=>{
  await set(sheet(i));
  await page.evaluate(i=>{history.replaceState(null,"","?id="+i);return Promise.all([...document.images].map(x=>x.decode()));},i);
 };
 await display(308455);
 const a=await read(client,{...query,recheckAfterMs:50});
 assert.equal(a.observed.viewer.highestVisibleLink,205);
 assert.equal(a.observed.viewer.atHighestVisibleLink,true);
 assert.equal(a.observed.viewer.declaredVsLinked,'declared-greater');
 assert.equal(a.observed.viewer.endOfWork,'unverified');
 assert.equal(a.observed.viewer.measuredExtentsDiffer,true);
 assert.equal(a.observed.overlayAlongsideImage,true);
 assert.equal(a.regions.textLayer.visible,0);
 assert.equal(a.images.items[0].rendition,'smaller-candidate');
 assert.equal(a.images.items[1].decoded,'decoded');
 assert.equal(a.images.largestCandidate,1);
 assert.equal(a.images.original,'unverified');
 assert.equal(a.comparison.sameSampledImageSources,true);
 assert.doesNotMatch(JSON.stringify(a),/session|private|thumb-/);
 await display(308456);
 const b=await read(client,{...query,compareTo:a.snapshot});
 assert.equal(b.comparison.sameSampledCounts,true);
 assert.equal(b.comparison.queryChanged,true);
 assert.equal(b.comparison.sameSampledImageSources,false);
 assert.equal(b.comparison.sameCandidateSources,false);
 assert.equal(b.comparison.samePixels,'unverified');
 const other=await read(client,{...query,images:{...query.images,publicId:'308455'}});
 assert.equal(other.images.routeIdConflict,true);
 assert.equal(other.images.largestCandidate,null);
 await page.evaluate(()=>document.querySelector('b').textContent='205');
 const c=await read(client,{...query,compareTo:b.snapshot});
 assert.equal(c.observed.viewer.declaredVsLinked,'equal');
 assert.equal(c.comparison.samePaging,false);
});

test('A later missing view does not erase the first measurement or turn partial state into present data',disposable,async t=>{
 const {client,set}=await setup(t);
 await set('<main><p>Read</p></main>');
 for(const options of [{selector:''},{images:{selector:'img',publicIdParameter:'sid'}},{recheckAfterMs:0},{recheckAfterMs:null},{regions:{row:'p'}}]){
  await assert.rejects(read(client,options));
 }
 const invoke=client.run.bind(client);
 client.run=async(...args)=>{const a=await invoke(...args);await set('<p>Other</p>');return a;};
 const r=await read(client,{selector:'main',regions:{records:'p'},recheckAfterMs:50});
 assert.equal(r.state,'recheck-unavailable');
 assert.equal(r.recheck.current,'unverified');
 assert.equal(r.recheck.first.regions.records.mounted,1);
 assert.equal(r.recheck.first.snapshot,undefined);
 assert.equal(r.recheck.second.state,'missing-region');
 assert.equal(r.action,'none');
});

test('Layout comparison, capped images and changing subject text survive unchanged counts',disposable,async t=>{
 const {client,set,page}=await setup(t);
 const group=(s,ids)=>'<section class="'+s+'">'+ids.map(i=>'<a href="?id='+i+'">March</a>').join('')+'</section>';
 const scopes={layouts:{primary:'.desktop a',alternate:'.mobile a',repeated:'.ref a'},subject:'article',
  images:{selector:'img',limit:1,publicId:'42',decode:true}};
 const pixel='<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" ';
 await set(group('desktop',[12,15,20])+group('mobile',[12,15,20])+group('ref',[12,12,12])+
  '<article>První čtení</article>'+(pixel+'data-id="7">').repeat(34)+pixel+'data-id="42">');
 await page.evaluate(()=>document.images[34].decode());
 const x=await read(client,scopes);
 assert.equal(x.layouts.observedOccurrences,9);
 assert.equal(x.layouts.observedDistinct,3);
 assert.equal(x.layouts.groups.alternate.sameTargetOrder,true);
 assert.equal(x.layouts.groups.repeated.maximumOccurrences,3);
 assert.equal(x.images.largestCandidate,34);
 assert.equal(x.images.reported,1);
 assert.equal(x.images.omittedFromReply,34);
 assert.equal(x.subject.complete,true);
 assert.doesNotMatch(JSON.stringify(x),/První čtení|textKey/);
 await page.evaluate(()=>{
  document.querySelector('article').textContent='Druhé čtení';
  const m=document.querySelector('.mobile');m.prepend(m.lastElementChild);
 });
 const y=await read(client,{...scopes,compareTo:x.snapshot});
 assert.equal(y.comparison.sameSampledCounts,true);
 assert.equal(y.comparison.sameSubjectSample,false);
 assert.equal(y.layouts.groups.alternate.sameTargets,true);
 assert.equal(y.layouts.groups.alternate.sameTargetOrder,false);
 await page.evaluate(()=>{document.querySelector('.mobile a').setAttribute('href','javascript:void(0)');});
 const z=await read(client,{...scopes,compareTo:y.snapshot});
 assert.equal(z.layouts.groups.alternate.sameTargets,null);
 assert.equal(z.comparison.sameSubjectSample,true);
 assert.equal(z.layouts.complete,false);
});

test('D73 a combined current and total label is checked against independent links without predicting a missing page',disposable,async t=>{
 const {client,set}=await setup(t);
 const query={paging:{linked:'a',positionTotal:'.pager'}};
 const sheet=(text,extra='')=>'<span class=pager hidden>999/999</span><span class=pager>'+text+'</span>'+
  '<a href="last">205</a><a href="next" hidden>206</a>'+extra;
 for(const text of ['<span>Page</span>&nbsp;205 / 206','205 of 206','Strana 205 z 206','Seite 205 von 206','Page 205 sur 206','صفحة ٢٠٥ / ٢٠٦','２０５／２０６','205/206<span hidden> #3</span>']){
  await set(sheet(text));
  const d=await read(client,query);
  assert.equal(d.paging.positionTotal.current,205,text);
  assert.equal(d.paging.positionTotal.declared,206,text);
  assert.equal(d.observed.viewer.declaredVsLinked,'declared-greater');
  assert.equal(d.observed.viewer.atHighestVisibleLink,true);
  assert.equal(d.observed.viewer.endOfWork,'unverified');
 }
 for(const text of ['205/204','0/206','205/2⁰6','20<sup>5</sup> / 206','205/２06','205/２０６','205/206/2024','2026-03-05','205/206 items','12 of 14 · 20/30','<em>205</em>','205/20<span hidden>6</span>', '1'.repeat(30)+'/206','205/206<input value="2">']){
  await set(sheet(text));
  const d=await read(client,query);
  assert.equal(d.paging.positionTotal.current,null,text);
  assert.equal(d.observed.viewer.declaredVsLinked,'unverified');
  assert.equal(d.observed.viewer.atHighestVisibleLink,null);
 }
 await set(sheet('205/206','<b>204</b><i>205</i>'));
 for(const [current,declared,source] of [['b','i','conflict'],['.none','i','conflict'],['.none','.none','unverified']]){
  const d=await read(client,{paging:{...query.paging,current,declared}});
  assert.equal(d.observed.viewer.positionEvidence,source);
  assert.equal(d.observed.viewer.atHighestVisibleLink,null);
  assert.equal(d.observed.viewer.declaredVsLinked,'unverified');
 }
 await set(sheet('205/206','<span class=pager>205/206</span>'));
 const d=await read(client,query);
 assert.equal(d.paging.positionTotal.current,null);
 assert.equal(d.observed.viewer.positionEvidence,'unverified');
});
