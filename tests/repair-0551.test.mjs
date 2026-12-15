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
 assert.equal(read('resumptionToken="next"',body).relevance.unknown,1);
 const result=read(prefix,body,'<resumptionToken completeListSize="0">next</resumptionToken>');
 assert.ok(result.continuation.sizeWarning);
 assert.equal(result.continuationDeclared,true);
});

test('Chrome checks complete text, scoped offers and detached collection history',{skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:45000},async t=>{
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
 client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext(`(async target=>{${code}})`,{URL,Buffer,setTimeout,clearTimeout,performance})(page)));
 const address='https://observation.invalid/fixture';
 await page.route(address,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><main></main>'}));
 await page.goto(address);

 const set=html=>page.locator('main').evaluate((node,html)=>node.innerHTML=html,html);
 const wait=(text,textMode)=>client.waitForState(1,{selector:'main',text,textMode,timeoutMs:400,pollMs:25});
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
 const symbols='🐉'.repeat(2049);
 await set(symbols+'<span>Z</span>');
 assert.equal((await wait(symbols+'Z','exact')).state,'ready');
 await set('<div>12&nbsp;</div><div>34</div>');
 assert.match((await client.readPage(1,{selector:'main',compactWhitespace:true,textBlocks:true})).text,/12.*\n.*34/u);
 const args={selector:'article',offerOwnerSelector:'article',priceLocale:'cs-CZ',fields:[
  {kind:'sku',selector:'b'},{kind:'current-price',selector:'.price'}],verifyOffer:{expected:{sku:'A'},currencyCode:'CZK'}};
 for(const [markup,amount] of [['32<sup class="fraction">90</sup>','32.90'],['3290','3290'],['32<sup>90</sup>',null],['32<sup role="doc-noteref">90</sup>',null]]){
  await set('<article><b>A</b><a href="#item"><span class="price">'+markup+' Kč</span></a></article>');
  const offer=await client.readProductOffer(1,args);
  assert.equal(offer.verification.comparable,amount!==null,markup);
  if(amount)assert.equal(offer.fields[1].candidates[0].amount,amount);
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
 for(const label of ['Poštovné','Původní\u200bcena','Při výkupu starého telefonu','Sleva','S Clubcard','Cena z kodem','plus VAT','za metr']){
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
 first.snapshot.records[0].versions[0].data.label='outside edit';
 await assert.rejects(collect({previous:first.snapshot}),{code:'SNAPSHOT_HISTORY_INVALID'});
 await set('<section><b>B</b><em>two</em></section>');
 const last=await collect({previousId:first.snapshotId});
 assert.equal(last.snapshot.records[0].versions[0].data.label,'one');
 assert.equal(last.coverage.completeObserved,true);
});
