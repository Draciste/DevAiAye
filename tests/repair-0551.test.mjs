import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';
import {audit078Schemas} from '../tools/audit078.mjs';
import {developerRegistry} from '../tools/developer-features.mjs';
import {pollPostcondition} from '../tools/browser-workflow.mjs';
import {analyzeVirtualWindows,compareNumericValues} from '../tools/browser-rich-apps.mjs';
import {priceCandidates,currencyCode} from '../tools/offer-money.mjs';
import {inspectOaiPmh} from '../tools/oai-pmh-evidence.mjs';
const require=createRequire(new URL('../runtime/package.json',import.meta.url));

test('late evidence cannot confirm a transition and catalogue entry points agree',async()=>{
 let time=0,calls=0;
 const late=await pollPostcondition(async()=>{calls++;time=10;return {matched:true};},()=>time,10,()=>assert.fail());
 for(const [samples,expected] of [[[true,true,true],true],[[true,false,true],false],[[false,true,true],false]]){
  time=0;
  const result=await pollPostcondition(async()=>({matched:samples.shift()}),()=>time,250,async ms=>{time+=ms;},200);
  assert.equal(!!result.matched,expected);
 }
 assert.equal(late.reason,'observation-after-deadline');
 assert.equal(calls,1);
 for(const [query,id] of [['wait for text','browser.waitForState'],['porovnat ceny','browser.readProductOffer'],
    ['compare prices','browser.readProductOffer'],['browser.watch','browser.watch'],['browser.work','browser.work']])
  assert.equal(describeCatalogue({query}).items[0]?.id,id,query);
 assert.deepEqual(developerRegistry.actOn.inputSchema?.allOf??developerRegistry.actOn.schema?.allOf,audit078Schemas.actOn.allOf);
});

test('price boundaries do not become point estimates and ambiguous rupees retain no country',()=>{
 const parse=text=>priceCandidates({state:'observed',text},'de-DE');
 for(const word of ['bis','to','až','–']){
  const result=parse('1234,56 '+word+' 2234,56 €');
  assert.equal(result.ranges.length,1,word);
  assert.ok(result.unresolved);
 }
 for(const v of ['€ 1,2M','€ 1,2k','€ 1,2 million','1234,56 a 2234,56 €','€ 8 or 15','1\n234,56 €'])assert.equal(parse(v).unresolved,true,v);
 for(const v of ['1 ks 234,56 €','€ 1\u202f234,56'])assert.equal(parse(v).candidates.length,1,v);
 assert.equal(parse('Rs. 500').candidates[0].amount,'500');
 assert.equal(currencyCode('Rs.'),null);
 assert.equal(parse('R\u00a0500').candidates[0].amount,'500');
 assert.equal(currencyCode('R'),null);
 assert.equal(parse('R2D2').candidates.length,0);
 assert.equal(currencyCode('ج.م.'),'EGP');
 assert.equal(currencyCode('د.ب'),'BHD');
});

test('overlap, window capacity and decimal tolerance distinguish boundary evidence',()=>{
 const window=(id,revision='a')=>({revision,start:1,end:1,rows:[{id}]});
 assert.ok(analyzeVirtualWindows([window('A'),window('B')]).issues.some(x=>x.reason.includes('id changed')));
 assert.ok(!analyzeVirtualWindows([window('A'),window('B','b')]).issues.some(x=>x.reason.includes('id changed')));
 assert.ok(analyzeVirtualWindows([window(1,' ')]).issues.length);
 const span=(start,end,revision='a')=>({start,end,revision,rows:Array.from({length:end-start+1},(_,i)=>({id:start+i}))});
 const gaps=windows=>analyzeVirtualWindows(windows).issues.filter(x=>x.reason==='index gap').map(x=>[x.start,x.end]);
 assert.deepEqual(gaps([span(1,5),span(2,2),span(6,6)]),[]);
 assert.deepEqual(gaps([span(6,6),span(1,2),span(3,5,'b')]),[[3,5]]);
 assert.ok(analyzeVirtualWindows([window('A'),{...window('A'),start:2,end:2}]).issues.some(x=>x.reason==='stable id moved'));
 assert.equal(compareNumericValues(.4,.3,{absolute:.1}).equal,true);
 assert.equal(compareNumericValues(.4000000000000001,.3,{absolute:.1}).equal,false);
 assert.equal(compareNumericValues(5e-324,0,{relative:.9}).equal,false);
 assert.equal(compareNumericValues(5e-324,0,{relative:1}).equal,true);
});

test('harvest filters, ordered headers and continuation estimates remain distinct',()=>{
 const read=(filter,body,more='')=>inspectOaiPmh('<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/"><responseDate>2026-03-01T10:00:00Z</responseDate>'+
  '<request verb="ListIdentifiers" '+filter+'>https://example.test/</request><ListIdentifiers><header>'+body+'</header>'+more+'</ListIdentifiers></OAI-PMH>');
 const prefix='metadataPrefix="mods" ',id='<identifier>record-A</identifier>',date='<datestamp>2026-02-28T23:59:59Z</datestamp>';
 const body=id+date+'<setSpec>alpha:beta</setSpec>';
 for(const filter of ['until="2026-02-28"','set="alpha"','from="2026-02-28T23:59:59Z"'])assert.equal(read(prefix+filter,body).recordEvidence.usableActive,1,filter);
 for(const filter of ['until="2026-02-27"','set="alpha:b"','from="2026-03-01"'])assert.equal(read(prefix+filter,body).relevance.mismatch,1,filter);
 assert.equal(read(prefix,date+id).recordEvidence.usableActive,0);
 for(const malformed of [body.replace('alpha:beta','alpha beta'),body+'stray text'])
  assert.equal(read(prefix,malformed).recordEvidence.usableActive,0);
 assert.equal(read('resumptionToken="next"',body).relevance.unknown,1);
 const result=read(prefix,body,'<resumptionToken completeListSize="0">next</resumptionToken>');
 assert.ok(result.continuation.sizeWarning);
 assert.equal(result.continuationDeclared,true);
});

test('Chrome checks complete text, scoped offers and detached collection history',{skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:120000},async t=>{
 const path=await mkdtemp(join(tmpdir(),'devaiaye-observation-'));
 let browser;
 t.after(async()=>{try{await browser?.close();}finally{await rm(path,{recursive:true,force:true});}});
 browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage();
 const client=new BrowserAccess('observation-contrast',{env:{...process.env,DEVAIAYE_STATE_DIR:path,LOCALAPPDATA:path,XDG_STATE_HOME:path}});
 await client.ensureSessionOrigin();
 client.leases.set(1,{owned:true,tabId:1,creationId:'original',claimGeneration:'generation',connectionDocument:'source'});
 client.info=async()=>({extensionVersion:'0.0.0',connectionDocument:'source',mode:'playwright-extension-pages'});
 client.pageProviderBinding092=async()=> 'source';
 client.identity=()=>page.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
 client.targetCode=async(_tab,body)=>body;
 client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext(`(async target=>{${code}})`,{readTrustedTarget:()=>client.identity(),URL,Buffer,setTimeout,clearTimeout,performance})(page)));
 client.effect=async(_tab,{code},_a,_b,{checkActionResult})=>{const out=await runInNewContext('('+code+')',{readTrustedTarget:()=>client.identity(),performance,setTimeout,clearTimeout})(page);checkActionResult(out);return out};
 const address='https://observation.invalid/fixture';
 await page.route(address,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><main></main>'}));
 await page.goto(address);

 const set=html=>page.locator('main').evaluate((node,html)=>node.innerHTML=html,html);
 // These examples test the observed text, not the speed of a cross-process
 // selector read. A timeout without a sample is not a valid negative.
 const observed=async(selector,text,textMode)=>{
  const reply=await client.waitForState(1,{selector,text,textMode,timeoutMs:2000,pollMs:25});
  assert.equal(reply.observed?.selectedCount,1,JSON.stringify(reply));
  return reply;
 };
 const wait=(text,textMode)=>observed('main',text,textMode);
 await set('<span style="color:rgb(0,0,0);text-transform:uppercase">Saved</span>');
 assert.equal((await wait('SAVED','rendered-equals')).state,'ready');
 for(const css of ['color:transparent','clip-path:inset(5% 0 96%)','text-decoration:line-through']){
  await set('<span style="'+css+'">Saved</span>');
  assert.notEqual((await wait('Saved','equals')).state,'ready',css);
 }
 await page.addStyleTag({content:'.negative::before{content:"Not "}.decimal::before{content:","}'});
 await set('<span id="ok" aria-label="Not Saved">Saved</span>');
 const status=text=>observed('#ok',text,'equals');
 assert.notEqual((await status('Saved')).state,'ready');
 await set('<span id="ok" aria-label="Saved">Saved</span>');
 assert.equal((await status('Saved')).state,'ready');
 const action={kind:'click',selector:'button',postcondition:{selector:'#result',text:'Saved',textMode:'equals'},
  postconditionMode:'transition',requireUnsatisfiedBaseline:true,timeoutMs:4000,postconditionTimeoutMs:2000,stabilityMs:250};
 for(const scenario of ['negative','transient','permanent']){
  await set('<button>Start</button><span id="result">Idle</span>');
  await page.evaluate(mode=>{
   const button=document.querySelector('button'),out=document.querySelector('#result');
   button.onclick=()=>{
    button.textContent+='!';
    if(mode==='negative')out.className='negative';
    out.textContent='Saved';
    if(mode==='transient')setTimeout(()=>out.textContent='Failed',70);
   };
  },scenario);
  if(scenario==='permanent')assert.equal((await client.actOn(1,action)).sampledStabilityMs,250);
  else await assert.rejects(client.actOn(1,action),{code:'ACTION_POSTCONDITION_NOT_OBSERVED'});
  assert.equal(await page.locator('button').innerText(),'Start!');
 }
 await set('Not <span>Saved</span>');
 assert.equal((await wait('Saved','exact')).state,'ready');
 assert.notEqual((await wait('Saved','equals')).state,'ready');
 await set('Sa<i hidden>not</i>ved');
 assert.equal((await wait('Saved','equals')).state,'ready');
 for(const style of ['opacity:0','clip-path:inset(50%)','width:0;overflow:hidden']){
  await set('<div style="'+style+'">Saved</div>');
  assert.notEqual((await wait('Saved','equals')).state,'ready',style);
  for(const visibility of ['css-visible','dom']){
   const content=await client.readPage(1,{selector:'main',collectControls:false,visibility});
   assert.equal(content.text.includes('Saved'),visibility==='dom',style);
  }
 }
 for(const keyAttribute of ['data-record-id','data-tenant-key']){
  await set('<table><tr '+keyAttribute+'="one"><td>Shared</td></tr><tr><td>More</td></tr></table>');
  const read=cursor=>client.readPage(1,{selector:'table',gridPage:{rows:1,guardContinuation:true,
    ...(keyAttribute==='data-record-id'?{}:{keyAttribute}),...(cursor?{cursor}:{})}});
  const firstPage=await read();
  assert.ok(firstPage.gridPage.cursorCoverage.attributes.includes(keyAttribute));
  const cursor=firstPage.gridPage.nextCursor;
  assert.equal((await read(cursor)).gridPage.returned,1);
  await page.locator('tr').first().evaluate((node,key)=>node.setAttribute(key,'two'),keyAttribute);
  await assert.rejects(read(cursor),{code:'READ_PAGE_GRID_CONTINUATION_CHANGED'});
 }
 await set('<select><option>One</option><option value="2" selected>Two</option></select>');
 const option=await client.readPage(1,{selector:'option:checked'});
 assert.match(option.coverage.optionText,/semanticOptions/);
 assert.equal(option.coverage.absenceUnverified,true);
 const symbols='🐉'.repeat(2049);
 await set(symbols+'<span>Z</span>');
 assert.equal((await wait(symbols+'Z','exact')).state,'ready');
 await set('<div>12&nbsp;</div><div>34</div>');
 assert.match((await client.readPage(1,{selector:'main',compactWhitespace:true,textBlocks:true})).text,/12.*\n.*34/u);
 const args={selector:'article',offerOwnerSelector:'article',priceLocale:'cs-CZ',fields:[
  {kind:'sku',selector:'b'},{kind:'current-price',selector:'.price'}],verifyOffer:{expected:{sku:'A'},currencyCode:'CZK'}};
 for(const [markup,amount] of [['32<sup class="fraction">90</sup>','32.90'],['-35',null],['0','0'],['3290','3290'],['32<small>90</small>',null],['32<span class="decimal">90</span>',null],['32<span>90</span>',null],['32<sup>90</sup>',null],['32<sup role="doc-noteref">90</sup>',null]]){
  await set('<article><b>A</b><a href="#item"><span class="price">'+markup+' Kč</span></a></article>');
  const offer=await client.readProductOffer(1,args);
  assert.equal(offer.verification.comparable,amount!==null,markup);
  if(amount)assert.equal(offer.fields[1].candidates[0].amount,amount);
 }
 for(const [origin,ok] of [['https://observation.invalid',true],['https://other.invalid',false]]){
  await set('<article><b>A</b><span class="price">35 Kč</span></article>');
  const offer=await client.readProductOffer(1,{...args,verifyOffer:{...args.verifyOffer,expectedOrigin:origin}});
  assert.equal(offer.verification.comparable,ok);
  assert.equal(offer.fields[1].candidates[0].amount,'35');
 }
 const branch={...args,stockRecordSelector:'.row',fields:[...args.fields,{kind:'variant',selector:'input',source:'checked-radio'},
  {kind:'branch',selector:'i'},{kind:'stock-source',selector:'u'},{kind:'branch-stock',selector:'.qty'},{kind:'stock-variant',selector:'.size'}],
  verifyOffer:{...args.verifyOffer,expected:{sku:'A',variant:'16GB',branch:'Praha','stock-source':'Prodejna'},minimumStock:{kind:'branch-stock',units:4}}};
 for(const [note,ok] of [['0 rezervováno',true],['10 rezervováno',false],['１２０ rezervováno',false],['Není skladem',false],['Skladem',true]]){
  await set('<article><b>A</b><span class="price">35 Kč</span><input type="radio" checked value="16GB"><div class="row"><i>Praha</i> <u>Prodejna</u> <span class="size">16GB</span> <span class="qty" title="'+note+'">4 ks</span></div></article>');
  const offer=await client.readProductOffer(1,branch);
  assert.equal(offer.verification.comparable,ok,note+' '+JSON.stringify(offer.verification.blockers));
 }
 for(const label of ['bez kuponu','no deposit','sleva již započtena','zdarma doprava','bez akontace']){
  await set('<article><b>A</b><span role="img" aria-label="35 Kč '+label+'" class="price">35 Kč '+label+'</span></article>');
  for(const source of ['rendered-text','native-aria']){
   const request={...args,fields:[args.fields[0],{...args.fields[1],source}]};
   assert.equal((await client.readProductOffer(1,request)).verification.comparable,true,label+' '+source);
  }
 }
 await set('<article><b>A</b><span class="price"><i>35</i><sup role="doc-noteref">90</sup><u>Kč</u></span></article>');
 const parts={...args,fields:[args.fields[0],{...args.fields[1],source:'price-parts',parts:{major:'i',minor:'sup',currency:'u'}}]};
 assert.equal((await client.readProductOffer(1,parts)).verification.comparable,false);
 for(const label of ['se slevovým kódem','Poštovné','Původní\u200bcena','Při výkupu starého telefonu','Sleva','S Clubcard','Cena z kodem','plus VAT','za metr']){
  await set('<article><b>A</b><span class="price">35 Kč</span><em>'+label+'</em></article>');
  assert.equal((await client.readProductOffer(1,args)).verification.comparable,false,label);
 }
 const recipe={schemaVersion:1,id:'book',revision:1,host:'observation.invalid',expiresAt:'2099-01-01T00:00:00Z',
  strategy:{kind:'records',options:{rowSelector:'section',fields:{rid:{selector:'b'},label:{selector:'em'}},stableKey:'rid'}},assertions:[{path:[],exists:true}]};
 const adapter={version:1,id:'index',revision:1,sourceOrigin:new URL(address).origin,recipe,fields:{rid:'string',label:'string'},dataScope:'records',recordKey:'rid',pagination:{kind:'explicit'},auth:{kind:'public'}};
 const context={query:'tokens',sort:'ascending',source:adapter.sourceOrigin,adapterId:adapter.id,adapterRevision:1,dataScope:adapter.dataScope};
 let serial=0;
 const collect=extra=>client.collectRecords062(1,{context,keyField:'rid',declaredCount:2,complete:true,full:true,
  queue:{queueId:'q'+(++serial),items:[{id:'one',adapter}],minIntervalMs:0,directory:path},...extra});
 await set('<section><b>A</b><em>one</em></section>');
 const first=await collect({frontier:['next'],complete:false});
 const pair=structuredClone(first.snapshot);
 pair.records.push(structuredClone(pair.records[0]));
 await assert.rejects(collect({previous:pair}),{code:'SNAPSHOT_HISTORY_INVALID'});
 const manual={kind:'declared-count-mismatch',note:'review'};
 const changedAdapter=structuredClone(adapter);
 changedAdapter.recipe.strategy.options.fields.label.selector='b';
 await assert.rejects(collect({previous:first.snapshot,queue:{queueId:'changed',items:[{id:'one',adapter:changedAdapter}],minIntervalMs:0,directory:path}}),
  {code:'SNAPSHOT_ADAPTER_CHANGED'});
 const flagged=await collect({gaps:[manual]});
 await set('<section><b>A</b><em>updated</em></section>');
 const changed=await collect({previous:flagged.snapshot,declaredCount:undefined});
 assert.equal(changed.coverage.declaredCount,2);
 assert.ok(changed.gaps.some(g=>g.note==='review'));
 assert.equal(changed.snapshot.records[0].versions.length,2);
 for(const mutate of [v=>v.reverse(),v=>v.pop(),v=>v.push(v[1]),v=>v[0].observedAt='2026-02-31T00:00:00.000Z']){
  const previous=structuredClone(changed.snapshot);
  mutate(previous.records[0].versions);
  await assert.rejects(collect({previous}),{code:'SNAPSHOT_HISTORY_INVALID'});
 }
 await set('<section><b>\u200b\u2060</b><em>missing</em></section>');
 const missing=await collect({declaredCount:1});
 assert.equal(missing.coverage.provisional,1);
 assert.equal(missing.coverage.completeObserved,false);
 first.snapshot.records[0].versions[0].data.label='outside edit';
 await assert.rejects(collect({previous:first.snapshot}),{code:'SNAPSHOT_HISTORY_INVALID'});
 await set('<section><b>B</b><em>two</em></section>');
 const last=await collect({previousId:first.snapshotId});
 assert.equal(last.snapshot.records[0].versions[0].data.label,'one');
 assert.equal(last.coverage.completeObserved,true);
});
