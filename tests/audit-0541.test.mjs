import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { describeCatalogue } from '../tools/function-catalogue.mjs';
import { indexResponseStructure073 } from '../tools/opencli-data073.mjs';
import { compareViews, planSearch } from '../tools/evidence-expansion062.mjs';
import { exportEvidenceBundle, normalizeSpatialTask, queryEvidenceBundle } from '../tools/media-expansion062.mjs';
import { inspectValueContext066 } from '../tools/value-context066.mjs';
import { validateReadinessOptions084 } from '../tools/readiness-signals084.mjs';
import { analyzeOffline071, offlineSnapshotRuntime071 } from '../tools/browser-offline071.mjs';
import { openResponse072 } from '../tools/open-response072.mjs';
import { makeNavigationReceipt072, projectNavigationReceipt072 } from '../tools/navigation-receipt072.mjs';
import { BrowserAccess } from '../tools/browser-access.mjs';
import { EventEmitter } from 'node:events';
import { prefixUTF16 } from '../tools/utf16-slice.mjs';

const require = createRequire(new URL('../runtime/package.json',import.meta.url));

test('continuation accepts the exact end and refuses an impossible interval', () => {
 const value={data:[1,2]};
 const first=indexResponseStructure073({value,maxNodes:2});
 const binding={value,sourceDigest:first.sha256,traversalDigest:first.traversalDigest};
 assert.equal(indexResponseStructure073({...binding,continuation:first.coverage.continuation}).coverage.pageStart,2);
 const end=indexResponseStructure073({...binding,continuation:4});
 assert.equal(end.coverage.pageEndExclusive,4);
 assert.equal(end.coverage.traversalExhausted,true);
 assert.throws(()=>indexResponseStructure073({...binding,continuation:5}),{code:'STRUCTURE_CONTINUATION_OUT_OF_RANGE'});
});

test('nanosecond time handoff preserves equivalent UTC offsets and distinct instants', () => {
 const {instant}=inspectValueContext066({raw:'2026-10-25T02:30:00.123456789+01:00'});
 const common={sourceRef:'fixture',representation:'source',context:'UTC',scope:'selected item',status:'observed',value:42};
 const compare=other=>compareViews({fact:'row',views:[
  {...common,id:'a',observedAt:instant},{...common,id:'b',observedAt:other}
 ]}).pairs[0];
 assert.equal(compare('2026-10-25T02:30:00.1234567890+01:00').relation,'matching-values');
 assert.deepEqual(compare('2026-10-25T01:30:00.123456788Z').reasons,['time-differs']);
 assert.throws(()=>compare('2026-02-31T01:30:00.123456789Z'),/Invalid view/);
});

test('foreign history entries are visible while matching entries still inform search', () => {
 const plan=planSearch({entity:'sound',variants:[],sources:[{id:'current',scope:'fixture',supported:'text',provenance:'fixture'}],history:[
  {variantId:'original',sourceId:'current',outcome:'no-results',reason:'previous run'},
  {variantId:'original',sourceId:'obsolete',outcome:'no-results',reason:'previous sources'}
 ]});
 assert.equal(plan.candidates[0].state,'previously-no-results');
 assert.deepEqual(plan.historyCoverage,{matched:1,unmatched:[{index:1,missing:['source'],variantId:'original',sourceId:'obsolete'}]});
});

test('bundle query includes .htm and only declares truncation for a further match', async t => {
 const temporary=await mkdtemp(join(tmpdir(),'devaiaye-audit-'));
 t.after(()=>rm(temporary,{recursive:true,force:true}));
 const directory=join(temporary,'bundle'),one=join(temporary,'one.htm'),two=join(temporary,'two.html');
 await writeFile(one,'<h1>Příliš žluťoučký kůň</h1>');
 await writeFile(two,'<h1>Příliš žluťoučký kůň</h1>');
 await exportEvidenceBundle({directory,artifacts:[{id:'one',path:one,kind:'html'},{id:'two',path:two,kind:'html'}]});
 const query='žluťoučký';
 const exact=await queryEvidenceBundle({directory,query,maxResults:2});
 assert.deepEqual(exact.hits.map(hit=>hit.id),['one','two']);
 assert.equal(exact.truncated,false);
 const limited=await queryEvidenceBundle({directory,query,maxResults:1});
 assert.equal(limited.truncated,true);
 assert.deepEqual(limited.hits,exact.hits.slice(0,1));
});

test('validation identifies unreadable view calculations and the exact bad readiness field', () => {
 assert.throws(()=>normalizeSpatialTask({viewport:{cssWidth:1e15,cssHeight:20,dpr:16,pointCss:[1e15,0]}}),
  {code:'SPATIAL_POINT_RANGE',effectUnknown:false});
 assert.deepEqual(normalizeSpatialTask({viewport:{cssWidth:1200,cssHeight:800,dpr:1.75,pointCss:[310,250]}}).viewport.devicePoint,[542.5,437.5]);
 assert.throws(()=>validateReadinessOptions084({budgetMs:501}),error=>
  error.code==='READINESS_INVALID'&&error.validationErrors[0].instancePath==='/budgetMs');
 assert.equal(validateReadinessOptions084({budgetMs:500}).budgetMs,500);
});

test('caller-observed requeue separates the past completion from the current attempt', () => {
 const observations=['queued','replay-started','replay-succeeded','removed','queued'].map(event=>({item:1,event}));
 const {items:[item]}=analyzeOffline071({observations});
 assert.equal(item.queueGeneration,2);
 assert.equal(item.replayState,'unknown');
 assert.deepEqual(item.previousReplay,{generation:1,state:'reported-success'});
});

test('failed navigation retains correlated PDF evidence without forwarding raw headers', async () => {
 const page=new EventEmitter(),url='https://fixture.invalid/receipt';
 const frame={};
 page.mainFrame=()=>frame;
 const response=(contentType)=>({status:()=>200,url:()=>url,fromServiceWorker:()=>false,headers:()=>({
  'content-type':contentType,'authorization':'fixture private value',
 }),request:()=>({isNavigationRequest:()=>true,frame:()=>frame,method:()=>'GET',redirectedFrom:()=>null,url:()=>url})});
 page.goto=async()=>{page.emit('response',response('application/pdf; charset=binary'));throw Error('Viewer did not expose a Page');};
 const observation=await openResponse072(page,url,{});
 assert.equal(observation.navigated,false);
 const receipt=makeNavigationReceipt072({session:'audit',lease:{creationId:'original',tabId:1},requestedUrl:url,
  startedAtUTC:'2026-12-06T00:00:00.000Z',result:observation,error:{commandObservation:{commandErrorObserved:true}}});
 assert.equal(projectNavigationReceipt072(receipt).response.contentType,'application/pdf');
 assert.doesNotMatch(JSON.stringify(receipt),/fixture private value/);
 page.goto=async()=>{page.emit('response',response('text/html'));throw Error('ordinary timeout');};
 await assert.rejects(openResponse072(page,url,{}),/ordinary timeout/);
});

test('discovery returns an actual route for PDF, download hash, cache and JSON continuation', () => {
 const cases=[
  ['read PDF viewer text','local.inspectBrowserArtifact'],
  ['verify SHA-256 downloaded file','browser.verifyDownloadArtifact'],
  ['stav offline mezipameti','browser.offlineSnapshot071'],
  ['resume JSON structure pagination','local.indexResponseStructure073'],
 ];
 for(const [query,id] of cases)assert.ok(describeCatalogue({query}).items.some(item=>item.id===id),query);
});

test('actual Chrome guards a reused record, inert controls and an altered cache inventory',{
 skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:30000,
},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-browser-audit-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:true});
 t.after(()=>browser.close());
 const page=await browser.newPage();
 const address='https://fixture.invalid/audit';
 await page.route(address,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:
  '<main><div id="record" data-sku="A"><button id="action">Save</button></div><div inert><button id="inert">Inactive</button></div><output id="result">none</output></main><script>document.querySelector("#action").onclick=()=>document.querySelector("#result").textContent=document.querySelector("#record").dataset.sku;</script>'}));
 await page.goto(address);
 const client=new BrowserAccess('record-audit',{env:{...process.env,DEVAIAYE_STATE_DIR:directory}});
 await client.ensureSessionOrigin();
 client.leases.set(1,{owned:true,tabId:1,creationId:'original',claimGeneration:'generation',connectionDocument:'source'});
 client.info=async()=>({extensionVersion:'0.0.0',connectionDocument:'source'});
 client.pageProviderBinding092=async()=> 'source';
 client.identity=()=>page.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
 client.targetCode=async(_tab,body)=>body;
 client.run=async(source)=>JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+source+'})',
  {readTrustedTarget:()=>client.identity(),setTimeout,clearTimeout})(page)));
 client.effect=async(_tab,{code},_a,_b,{checkActionResult})=>{
  const action=await runInNewContext('('+code+')',{performance})(page);
  checkActionResult(action);
  return action;
 };
 const {controls}=await client.semanticControls(1,{selector:'main'});
 const {reference}=controls.find(control=>control.name==='Save');
 assert.equal(controls.find(control=>control.name==='Inactive').inert,true);
 await assert.rejects(client.actOn(1,{kind:'click',selector:'#inert',postcondition:{selector:'#result',text:'changed'}}),
  {code:'ACTION_PREFLIGHT_INERT',dispatch:'not-attempted'});
 const click=value=>client.semanticAction(1,{reference,kind:'click',recordBinding:{ancestor:'#record',attribute:'data-sku',value}});
 await page.locator('#record').evaluate(row=>row.dataset.sku='B');
 await assert.rejects(click('A'),{code:'SEMANTIC_RECORD_BINDING_UNCONFIRMED',dispatch:'not-attempted'});
 assert.equal(await page.locator('#result').textContent(),'none');
 assert.equal((await click('B')).targetIntegrity.recordPrecondition,'matched-after-actionability-trial');
 assert.equal(await page.locator('#result').textContent(),'B');
 await page.evaluate(async()=>{await caches.open('a');await caches.open('b');});
 const snapshot=p=>page.evaluate(async ({source,prefix,p})=>(0,eval)('('+source+')')(p,(0,eval)('('+prefix+')')),
  {source:offlineSnapshotRuntime071.toString(),prefix:prefixUTF16.toString(),p});
 const opts={limit:1,registrationOffset:0,cacheOffset:0,includeCacheNames:true,includeWorkerURLs:false};
 const before=await snapshot(opts);
 await page.evaluate(async()=>{await caches.delete('a');await caches.open('c');});
 const after=await snapshot(opts);
 assert.equal(before.caches.count,after.caches.count);
 assert.match(before.caches.inventoryDigest,/^[a-f0-9]{64}$/);
 assert.notEqual(before.caches.inventoryDigest,after.caches.inventoryDigest);
 await assert.rejects(client.offlineSnapshot071(1,{
  limit:1,cacheOffset:1,includeCacheNames:true,acknowledgeSensitiveNames:true,expectedCacheInventory:before.caches.inventoryDigest,
 }),{code:'OFFLINE_CACHE_INVENTORY_CHANGED'});
 const fresh=await client.offlineSnapshot071(1,{
  limit:1,cacheOffset:1,includeCacheNames:true,acknowledgeSensitiveNames:true,expectedCacheInventory:after.caches.inventoryDigest,
 });
 assert.equal(fresh.caches.entries[0].value,'c');
 await page.evaluate(()=>{
  for(const [id,text] of [['first','Left'],['second','Right']]){
   const frame=document.createElement('iframe');
   frame.id=id;
   frame.srcdoc='<article>'+text+'</article>';
   document.body.append(frame);
  }
 });
 await page.frameLocator('#second').locator('article').waitFor();
 const initial=await client.frameSummary(1,{includeReadTargets:true});
 const right=initial.playwright?.frames?.[2]?.readTarget??initial.frames?.[2]?.readTarget;
 assert.ok(right,'issued target for the right frame');
 await page.locator('#first').evaluate(frame=>frame.remove());
 await client.frameSummary(1,{includeReadTargets:true});
 const again=await client.readFrame050(1,{target:right,selector:'article'});
 assert.equal(again.read?.text,'Right',JSON.stringify(again));
 assert.equal(again.framePosition?.state,'changed-before-read');
 // Prepare each document's layout before measuring the default probe. Deadline
 // behavior during a read is covered separately with a controlled browser clock.
 const layout=()=>page.evaluate(async()=>{
  document.body.getBoundingClientRect();
  await document.fonts.ready;
 });
 await page.setContent('<title>Probíhá ověření přístupu</title><main><h1>Probíhá ověření přístupu…</h1><p>Ověřujeme, že jste člověk. Může to několik sekund trvat.</p></main>');
 await layout();
 const gate=await client.pageReadiness(1,{detail:'compact'});
 assert.equal(gate.verification.state,'verification-candidate',JSON.stringify(gate));
 assert.equal(gate.assessmentScope.budgetMs,50);
 assert.equal(gate.assessment.coverage.reason,'end-of-document',JSON.stringify(gate));
 await page.setContent('<title>A guide</title><main><h1>Guide</h1><blockquote>Ověřujeme, že jste člověk.</blockquote><p id="entry">This is the result</p></main>');
 await layout();
 const guide=await client.pageReadiness(1,{detail:'compact',goal:{selector:'#entry',text:'This is the result'}});
 assert.equal(guide.verification.state,'not-observed',JSON.stringify(guide));
 assert.equal(guide.task.state,'matched-at-sample',JSON.stringify(guide));
 assert.equal(guide.assessmentScope.budgetMs,50);
 assert.equal(guide.assessment.coverage.reason,'end-of-document',JSON.stringify(guide));
});
