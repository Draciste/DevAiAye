import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { BrowserAccess } from '../tools/browser-access.mjs';
import { inspectBrowserArtifact } from '../tools/artifact-inspect059.mjs';
import { mcpErrorResult } from '../tools/mcp-result.mjs';
import { routineValidate } from '../tools/browser-routine.mjs';
import { describeCatalogue } from '../tools/function-catalogue.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));

test('live renderer separates textual, price, stock and verification evidence',{skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:45000},async t=>{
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

 await page.locator('main').evaluate(main=>main.innerHTML='<span>🛠 Sklad</span><span>4 ks</span><span>東京</span>');
 const raw=await client.readPage(1,{selector:'main',collectControls:false});
 const segmented=await client.readPage(1,{selector:'main',collectControls:false,textSegments:3});
 assert.equal(segmented.text,raw.text);
 assert.deepEqual(segmented.textSegments.spans.map(({start,end})=>segmented.text.slice(start,end)),['🛠 Sklad','4 ks','東京']);
 assert.equal(segmented.textSegments.complete,true);
 assert.equal((await client.readPage(1,{selector:'main',textSegments:2})).textSegments.complete,false);
 await page.locator('main').evaluate(main=>main.textContent='\u200b\u2060');
 const placeholder=await client.readPage(1,{selector:'main',collectControls:false});
 assert.equal(placeholder.text,'\u200b\u2060');
 assert.equal(placeholder.textSignal,'whitespace-or-default-ignorable-only');

 const stock='<div class="stock"><span class="branch">Praha</span> <span class="source">Prodejna</span> <span class="stockSize">L</span> <span class="count">4 ks</span></div>';
 await page.locator('main').evaluate((main,stock)=>main.innerHTML=`<article><span class="sku">A42</span> <label><input class="variant" type="radio" checked value="L">Large</label> <span class="price">8,90 EUR</span>${stock}</article>`,stock);
 const offer={selector:'article',offerOwnerSelector:'article',stockRecordSelector:'.stock',priceLocale:'cs-CZ',
  fields:[{kind:'sku',selector:'.sku'},{kind:'variant',selector:'.variant',source:'checked-radio'},
   {kind:'current-price',selector:'.price'},{kind:'branch',selector:'.branch'},{kind:'branch-stock',selector:'.count'},
   {kind:'stock-source',selector:'.source'},{kind:'stock-variant',selector:'.stockSize'}],verifyOffer:{currencyCode:'EUR',
   expected:{sku:'A42',variant:'L',branch:'Praha','stock-source':'Prodejna'},minimumStock:{kind:'branch-stock',units:3}}};
 const read=()=>client.readProductOffer(1,offer);
 assert.equal((await read()).verification.state,'matched-requested-evidence');
 assert.equal((await read()).decisionScope.localAvailability,'unverified');
 await page.locator('.branch').evaluate(n=>n.textContent='Praha / Brno');
 assert.equal((await read()).decisionScope.price,'unverified');
 await page.locator('.branch').evaluate(n=>n.textContent='Praha');
 assert.equal((await read()).decisionScope.price,'comparable-within-checked-fields');
 for(const hint of [' '.repeat(121)+'supplier','centrální sklad','externí sklad','vyprodáno','3 rezervovány','online only']){
  await page.locator('.count').evaluate((n,hint)=>n.setAttribute('data-stock-source',hint),hint);
  assert.equal((await read()).verification.comparable,false,hint);
 }
 await page.locator('.count').evaluate(n=>n.setAttribute('data-stock-source','not supplier'));
 assert.equal((await read()).verification.comparable,true);
 await page.locator('.count').evaluate(n=>n.removeAttribute('data-stock-source'));
 const setText=(selector,value)=>page.locator(selector).evaluate((node,value)=>node.textContent=value,value);
 await setText('.stockSize','M');
 assert.ok((await read()).verification.blockers.includes('minimum-stock-unverified'));
 await setText('.stockSize','L');
 const {fields}=offer;
 assert.ok((await client.readProductOffer(1,{...offer,fields:fields.filter(({kind})=>kind!=='stock-variant')})).verification.blockers.includes('minimum-stock-unverified'));
 await setText('.count','4+ ks');
 assert.equal((await read()).verification.state,'matched-requested-evidence');
 assert.ok((await client.readProductOffer(1,{...offer,verifyOffer:{...offer.verifyOffer,minimumStock:{kind:'branch-stock',units:5}}})).verification.blockers.includes('minimum-stock-unverified'));
 await page.locator('.count').evaluate(node=>node.textContent='2 ks');
 assert.ok((await read()).verification.blockers.includes('minimum-stock-insufficient'));
 await page.locator('.count').evaluate(node=>node.textContent='3–8 ks');
 assert.ok((await read()).verification.blockers.includes('minimum-stock-unverified'));
 await page.locator('.count').evaluate(node=>{node.textContent='9 ks';node.closest('article').insertAdjacentHTML('beforeend','<div class="stock" id="other"></div>');document.querySelector('#other').append(node);});
 assert.ok((await read()).verification.blockers.includes('minimum-stock-unverified'));
 await page.locator('.count').evaluate(node=>node.closest('article').querySelector('.stock').append(node));
 await page.locator('.variant').evaluate(node=>node.disabled=true);
 assert.ok((await read()).verification.blockers.includes('variant-control-disabled'));
 await page.locator('.variant').evaluate(node=>node.disabled=false);
 await page.locator('.variant').evaluate(node=>node.removeAttribute('value'));
 const valueLess=(await read()).fields.find(field=>field.kind==='variant');
 assert.equal(valueLess.checked,true);
 assert.equal(valueLess.state,'checked-radio-unavailable');
 assert.equal(valueLess.selectedValue,undefined);
 await page.locator('.variant').evaluate(node=>node.setAttribute('value','L'));
 const price=page.locator('.price');
 for(const [text,role] of [['8,90 EUR na noc','time-rate'],['8,90 EUR à la journée','time-rate'],['8,90 EUR p. P.','person-rate'],['8,90 EUR na godzinę','time-rate'],
  ['8,90 EUR s aplikací','conditional'],['Za zaslání 8,90 EUR','shipping'],['Cena při předobjednání 8,90 EUR','preorder'],
  ['8,90 EUR pro držitele karty','conditional'],['8,90 EUR při odběru nejméně 3 ks','conditional'],
  ['8,90 EUR za 1 dl','unit'],['Běžná cena 8,90 EUR','former'],['Nejnižší cena za posledních 30 dnů 8,90 EUR','former'],
  ['8,90 EUR / hr','time-rate'],['8,90 EUR à la minute','time-rate'],
  ['Za zaslání 8,90 EUR · Doprava zdarma','shipping'],['8,90 EUR · Doprava zdarma',null],['8,90 EUR (free delivery)',null],['8,90 EUR · Držitel karty A42',null]]){
  await price.evaluate((node,text)=>{
   node.setAttribute('role','img');
   node.setAttribute('aria-label',text);
   const [before,after]=text.split('8,90 EUR');
   node.replaceChildren(before);
   for(const [part,value] of [['major','8'],['minor','90'],['currency',' EUR']]){
    if(part==='minor')node.append(',');
    const span=document.createElement('span');span.className=part;span.textContent=value;node.append(span);
   }
   node.append(after);
  },text);
  for(const source of ['rendered-text','native-aria','price-parts']){
   const priceField={kind:'current-price',selector:'.price',source,
    ...(source==='price-parts'?{parts:{major:'.major',minor:'.minor',currency:'.currency'}}:{})};
   const fields=offer.fields.map(field=>field.kind==='current-price'?priceField:field);
   const {verification}=await client.readProductOffer(1,{...offer,fields});
   if(role)assert.ok(verification.blockers.includes(`qualified-price-${role}`),`${source}: ${text}`);
   else assert.equal(verification.state,'matched-requested-evidence',`${source}: ${text}`);
  }
 }
 await page.locator('article').evaluate(node=>node.insertAdjacentHTML('beforeend',
  '<div><span>Aktuální cena:</span> <b class="current">2 699 Kč</b></div>'+
  '<div>Běžná cena: <b class="regular">3 889 Kč</b></div>'+
  '<div><span>Nejnižší cena za posledních 30 dnů před poskytnutím slevy:</span><span><b class="reference">2 999 Kč</b></span></div>'));
 const priceOnly=(selector,kind='current-price')=>client.readProductOffer(1,{selector:'article',priceLocale:'cs-CZ',fields:[{kind,selector}]});
 assert.deepEqual((await priceOnly('.current')).prices['current-price'],{state:'candidate-observed',values:[{amount:'2699',currency:'Kč'}]});
 for(const [selector,amount] of [['.regular','3889'],['.reference','2999']]){
  const result=await priceOnly(selector);
  assert.equal(result.state,'partial');
  assert.deepEqual(result.prices['current-price'],{state:'role-mismatch',values:[],observedRole:'former'});
  assert.equal(result.fields[0].candidates[0].amount,amount);
  assert.deepEqual((await priceOnly(selector,'former-price')).prices['former-price'],{state:'candidate-observed',values:[{amount,currency:'Kč'}]});
 }
 await page.locator('article').evaluate(node=>node.insertAdjacentHTML('beforeend',
  '<div class="context"><b class="target">270 Kč</b> odložte na další nákup</div>'));
 const readContext=()=>client.readProductOffer(1,{selector:'article',priceLocale:'cs-CZ',
  fields:[{kind:'current-price',selector:'.target',priceContextSelector:'.context'}]});
 assert.equal((await readContext()).prices['current-price'].observedRole,'credit');
 await page.locator('.context').evaluate(node=>node.insertAdjacentHTML('beforeend',' <span>270 Kč</span>'));
 assert.equal((await readContext()).prices['current-price'].state,'role-context-unverified');

 const assess=options=>client.pageReadiness(1,{detail:'compact',watch:false,budgetMs:300,...options});
 await page.evaluate(()=>{document.title='Verifying your browser | OpenReview';document.querySelector('main').innerHTML='<h1>Verifying your browser</h1>';});
 const review=await assess();
 assert.equal(review.verification.candidateEvidence?.corroboration,'visible-status-and-title',JSON.stringify(review));
 await page.evaluate(()=>{document.title='Jejda!';document.querySelector('main').innerHTML='<h1>Jejda!</h1><p>Přístup zamítnut</p><p>Chráněno pomocí Anubis od Techaro.</p>';});
 assert.equal((await assess()).verification.candidateEvidence?.provider,'anubis');
 await page.evaluate(()=>{
  document.title='Oups !';
  document.querySelector('main').innerHTML='<div>Accès refusé</div><div>Protégé par <a>Anubis</a> de <a>Techaro</a>.</div>';
 });
 const denied=await assess({verificationGraceMs:0});
 assert.equal(denied.verification.candidateEvidence?.provider,'anubis');
 assert.equal(denied.state,'needs-interaction');
 assert.equal(denied.stopReason,'visible-access-denial');
 assert.equal(denied.task.state,'unknown');
 await page.evaluate(()=>{
  document.title='Oh nein!';
  document.querySelector('main').innerHTML='<p>Zugriff verweigert</p>';
  document.body.insertAdjacentHTML('beforeend','<footer><p>Geschützt durch <a>Anubis</a> von Techaro.</p></footer>');
 });
 assert.equal((await assess()).verification.candidateEvidence?.presentation,'access-denial');
 await page.evaluate(async()=>{
  document.title='Oh noes!';
  document.querySelector('main').innerHTML='<p>Access Denied: error code 1234abcd</p>';
  document.querySelector('footer').innerHTML='<p>Protected by <a>Anubis</a> from <a>Techaro</a>. Made with ❤️ in 🇨🇦.</p>';
  // Lay out the new script and emoji before timing the semantic observation.
  // Deadline crossings during layout are tested independently in retro-fields.
  document.querySelector('footer').getBoundingClientRect();
  await document.fonts.ready;
 });
 const englishDenial=await assess();
 assert.equal(englishDenial.assessment.coverage.reason,'end-of-document',JSON.stringify(englishDenial));
 assert.equal(englishDenial.verification.candidateEvidence?.provider,'anubis',JSON.stringify(englishDenial));
 assert.equal(englishDenial.verification.candidateEvidence?.presentation,'access-denial');
 await page.evaluate(()=>{document.querySelector('footer').remove();document.title='Verifying your browser | textbook';});
 await page.locator('main').evaluate(main=>main.innerHTML='<article><h1>Verifying your browser</h1><p>How a verification interstitial works.</p></article>');
 assert.equal((await assess()).verification.candidateObserved,false);
 await page.locator('main').evaluate(main=>main.innerHTML='<article><blockquote><p>Přístup zamítnut</p><p>Chráněno pomocí Anubis od Techaro.</p></blockquote></article>');
 assert.equal((await assess()).verification.candidateObserved,false);
 await page.locator('main').evaluate(main=>main.innerHTML='<button>Results</button><a href="/export?revision=1">PDF 1</a><a href="/export?revision=2">PDF 2</a>');
 const links={selector:'main',linkContext:true,independentBudgets:true,urlMode:'raw'};
 const limited=await client.readPage(1,{...links,maxItems:2});
 assert.equal(limited.coverage.representations.links.complete,false);
 assert.equal(limited.coverage.representations.links.visitedAnchorsWithHref,2);
 assert.equal(limited.coverage.representations.links.returnedTargets,1);
 const complete=await client.readPage(1,links);
 assert.equal(complete.coverage.representations.links.complete,true);
 assert.notEqual(complete.items[1].resolvedHref,complete.items[2].resolvedHref);
 const projected=await client.readPage(1,{...links,urlMode:'path'});
 assert.equal(projected.items[1].resolvedHref,projected.items[2].resolvedHref);
 await page.locator('main').evaluate(main=>main.innerHTML='<iframe title="Example" srcdoc="<h1>One</h1>"></iframe><iframe title="Example" hidden srcdoc="<h1>Two</h1>"></iframe>');
 const scoped=await client.frameSummary(1,{ownerSelector:'iframe[title="Example"]:visible',includeReadTargets:true});
 assert.equal(scoped.selection.state,'bound');
 assert.equal(scoped.frames.length,1);
 const frame=await client.readFrame050(1,{target:scoped.frames[0].readTarget,selector:'h1'});
 assert.match(frame.read?.text,/One/,JSON.stringify(frame));
 const both=await client.frameSummary(1,{ownerSelector:'iframe[title="Example"]',includeReadTargets:true});
 assert.equal(both.selection.readTargetIssued,false);
 assert.equal(both.frames.length,0);
 await page.locator('main').evaluate(main=>main.innerHTML='<h1>Wanted</h1>'+('<div></div>'.repeat(40))+'<h1>Wanted</h1>');
 const limitedGoal=await assess({maxNodes:12,goal:{selector:'main h1',text:'Wanted'}});
 assert.equal(limitedGoal.goalEvidence?.uniqueness,'unverified');
 assert.notEqual(limitedGoal.task.state,'matched-at-sample');
 const duplicateGoal=await assess({goal:{selector:'main h1',text:'Wanted'}});
 assert.equal(duplicateGoal.goalEvidence?.uniqueness,'multiple-observed');
 assert.notEqual(duplicateGoal.task.state,'matched-at-sample');
 await page.locator('main').evaluate(main=>{
  const cells='<td>'+('<span>V</span>'.repeat(60))+'</td>';
  main.innerHTML='<table id="dense"><tbody>'+Array.from({length:80},(_,i)=>'<tr><td>'+i+'</td>'+cells+'</tr>').join('')+'</tbody></table>';
 });
 const grid=cursor=>client.readPage(1,{selector:'#dense',maxNodes:20000,maxItems:80,maxChars:20000,
  gridPage:{rows:16,guardContinuation:true,...(cursor?{cursor}:{})}});
 let cursor;
 for(let offset=16;offset<=80;offset+=16){
  const result=await grid(cursor);
  assert.equal(result.gridPage.returned,16,JSON.stringify(result.gridPage));
  assert.equal(result.gridPage.nextOffset,offset<80?offset:null);
  cursor=result.gridPage.nextCursor;
  assert.equal(cursor!==null,offset<80);
 }
});

test('routine validation and original navigation claim keep different effect states',()=>{
 assert.throws(()=>routineValidate('fillForm',{scope:23,stages:[]}),error=>{
  const out=mcpErrorResult(error);
  return out.code==='INVALID_REQUEST'&&out.dispatch==='not-attempted'&&out.effectUnknown===false&&
   out.validationErrors.some(item=>item.instancePath==='/scope');
 });
 const nav=mcpErrorResult(Object.assign(new Error('Navigation unsettled'),{code:'OPEN_NAVIGATION_UNCERTAIN',tabId:17}));
 assert.equal(nav.effectUnknown,true);
 assert.equal(nav.tabId,17);
 assert.equal(nav.reconciliation.tabId,17);
 assert.match(nav.reconciliation.next,/browser\.pageReadiness/);
});

test('public document recipe links real operations and is discoverable in Czech',()=>{
 const result=describeCatalogue({recipe:'verify-public-document'});
 assert.equal(result.steps.length,4);
 assert.ok(result.steps.every(step=>step.invoke));
 const options=result.steps[0].invoke.mcp.exampleArguments.request.options;
 assert.equal(options.urlMode,'raw');
 assert.equal(options.linkContext,true);
 for(const query of ['diplomová práce repozitář','přílohy diplomové práce','annexe thèse'])
  assert.ok(describeCatalogue({query}).relatedRecipes.items.some(recipe=>recipe.id==='verify-public-document'),query);
});

test('local artifact identity and protocol outcome are independent of format and transport claims',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-document-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const path=join(directory,'test.pdf');
 const bytes=Buffer.alloc(8388610,32);
 bytes.write('%PDF-');
 await writeFile(path,bytes);
 await assert.rejects(inspectBrowserArtifact({path,kind:'pdf',maxInputBytes:8388608}),/8388610 observed bytes; 8388608 allowed/);
 const result=await inspectBrowserArtifact({path,kind:'fingerprint',maxInputBytes:bytes.length});
 assert.equal(result.source.sha256,createHash('sha256').update(bytes).digest('hex'));
 assert.equal(result.analysis.signature,'pdf-header');
 assert.equal(result.source.bytes,bytes.length);
 const read=async xml=>{
  await writeFile(path,xml);
  return (await inspectBrowserArtifact({path,kind:'oai-pmh'})).analysis;
 };
 const oai='http://www.openarchives.org/OAI/2.0/';
 const sample=contents=>`<o:OAI-PMH xmlns:o="${oai}"><o:responseDate>2026-01-01T00:00:00Z</o:responseDate>${contents}</o:OAI-PMH>`;
 assert.equal((await read(sample('<o:request verb="Identify">https://example.test/</o:request><o:Identify/>'))).state,'operation-envelope-observed');
 assert.equal((await read(sample('<o:request>https://example.test/?verb=Identify</o:request><o:Identify/>'))).requestVerbSource,'echoed-url-query');
 assert.equal((await read(sample('<o:request verb="Identify">https://example.test/?verb=ListRecords</o:request><o:Identify/>'))).state,'unverified');
 assert.equal((await read(sample('<o:request>https://example.test/?verb=Identify&amp;verb=Identify</o:request><o:Identify/>'))).state,'unverified');
 assert.deepEqual((await read(sample('<o:request>https://example.test/</o:request><o:error code="badVerb"/>'))).errorCodes,['badVerb']);
 assert.equal((await read(sample('<o:request verb="Identify"/><o:Identify xmlns:o="urn:other"/>'))).state,'unverified');
 assert.equal((await read(sample('<o:request verb="Identify"/><o:Identify/><o:error code="badVerb"/>'))).state,'unverified');
 const list=records=>read(sample('<o:request verb="ListRecords" metadataPrefix="oai_dc">https://example.test/</o:request><o:ListRecords>'+records+'</o:ListRecords>'));
 const identity='<o:identifier>oai:test:42</o:identifier><o:datestamp>2026-02-28</o:datestamp>';
 const records='<o:record><o:header status="deleted">'+identity+'</o:header></o:record>'+
  '<o:record><o:header>'+identity+'</o:header><o:metadata><d:item xmlns:d="urn:test"/></o:metadata></o:record><o:record/>';
 const ambiguous=await list(records+'<o:resumptionToken>one</o:resumptionToken><o:resumptionToken>two</o:resumptionToken>');
 assert.deepEqual(ambiguous.recordStatus,{active:1,deleted:1,unverified:1});
 assert.deepEqual(ambiguous.recordEvidence,{declaredActive:1,declaredDeleted:1,identityObserved:2,metadataObserved:1,usableActive:0,metadataExpected:true,duplicateIds:1,conflictingIds:1,futureStamps:2});
 const partial=await list('<o:record><o:header/></o:record><o:record><o:header>'+identity+'</o:header></o:record>'+
  '<o:record><o:header>'+identity.replace('02-28','02-30')+'</o:header></o:record>');
 assert.deepEqual(partial.recordStatus,{active:1,deleted:0,unverified:2});
 assert.equal(partial.recordEvidence.declaredActive,3);
 assert.equal(partial.recordEvidence.usableActive,0);
 const identifiers=await read(sample('<o:request verb="ListIdentifiers" metadataPrefix="oai_dc">https://example.test/</o:request><o:ListIdentifiers><o:header>'+identity+'</o:header></o:ListIdentifiers>'));
 assert.equal(identifiers.selection.envelopeCandidates,1);
 assert.equal(identifiers.recordEvidence.futureStamps,1);
 assert.equal(identifiers.recordEvidence.usableActive,0);
 const current=await read(sample('<o:request verb="ListIdentifiers" metadataPrefix="oai_dc">https://example.test/</o:request><o:ListIdentifiers><o:header>'+identity.replace('2026','2023')+'</o:header></o:ListIdentifiers>'));
 assert.equal(current.recordEvidence.usableActive,1);
 assert.equal(identifiers.recordEvidence.metadataExpected,false);
 assert.deepEqual(ambiguous.continuation,{state:'ambiguous',declarations:2,serverAcceptance:'unverified'});
 const terminal=await read(sample('<o:request verb="ListRecords" resumptionToken="previous">https://example.test/</o:request><o:ListRecords>'+records+'<o:resumptionToken cursor="3" completeListSize="6"/></o:ListRecords>'));
 assert.equal(terminal.continuation.state,'empty');
 assert.deepEqual(terminal.continuation.declaredAttributes,{cursor:'3',completeListSize:'6'});
 assert.equal((await read('<!DOCTYPE research>'+sample(''))).reason,'xml_dtd_unsupported');
});
