import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { BrowserAccess } from '../tools/browser-access.mjs';
import { mcpErrorResult } from '../tools/mcp-result.mjs';
import { routineValidate } from '../tools/browser-routine.mjs';
import { describeCatalogue } from '../tools/function-catalogue.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));

test('live renderer separates textual, price, stock and verification evidence',{timeout:45000},async t=>{
 const path=await mkdtemp(join(tmpdir(),'devaiaye-observation-'));
 const browser=await require('playwright').chromium.launch({channel:'chrome',headless:true});
 t.after(async()=>{try{await browser.close();}finally{await rm(path,{recursive:true,force:true});}});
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

 const stock='<div class="stock"><span class="branch">Praha</span> <span class="source">Prodejna</span> <span class="count">4 ks</span></div>';
 await page.locator('main').evaluate((main,stock)=>main.innerHTML=`<article><span class="sku">A42</span> <label><input class="variant" type="radio" checked value="L">Large</label> <span class="price">8,90 EUR</span>${stock}</article>`,stock);
 const offer={selector:'article',offerOwnerSelector:'article',stockRecordSelector:'.stock',priceLocale:'cs-CZ',
  fields:[{kind:'sku',selector:'.sku'},{kind:'variant',selector:'.variant',source:'checked-radio'},
   {kind:'current-price',selector:'.price'},{kind:'branch',selector:'.branch'},{kind:'branch-stock',selector:'.count'},
   {kind:'stock-source',selector:'.source'}],verifyOffer:{currencyCode:'EUR',
   expected:{sku:'A42',variant:'L',branch:'Praha','stock-source':'Prodejna'},minimumStock:{kind:'branch-stock',units:3}}};
 const read=()=>client.readProductOffer(1,offer);
 assert.equal((await read()).verification.state,'matched-requested-evidence');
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
 const price=page.locator('.price');
 for(const [text,role] of [['8,90 EUR na noc','time-rate'],['8,90 EUR à la journée','time-rate'],['8,90 EUR p. P.','person-rate'],['8,90 EUR na godzinę','time-rate'],
  ['8,90 EUR s aplikací','conditional'],['Za zaslání 8,90 EUR','shipping'],['Cena při předobjednání 8,90 EUR','preorder'],
  ['8,90 EUR pro držitele karty','conditional'],['8,90 EUR při odběru nejméně 3 ks','conditional'],
  ['8,90 EUR za 1 dl','unit'],['Běžná cena 8,90 EUR','former'],['Nejnižší cena za posledních 30 dnů 8,90 EUR','former'],
  ['Za zaslání 8,90 EUR · Doprava zdarma','shipping'],['8,90 EUR · Doprava zdarma',null],['8,90 EUR · Držitel karty A42',null]]){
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

 const assess=()=>client.pageReadiness(1,{detail:'compact',watch:false,budgetMs:300});
 await page.evaluate(()=>{document.title='Verifying your browser | OpenReview';document.querySelector('main').innerHTML='<h1>Verifying your browser</h1>';});
 const review=await assess();
 assert.equal(review.verification.candidateEvidence?.corroboration,'visible-status-and-title',JSON.stringify(review));
 await page.evaluate(()=>{document.title='Jejda!';document.querySelector('main').innerHTML='<h1>Jejda!</h1><p>Přístup zamítnut</p><p>Chráněno pomocí Anubis od Techaro.</p>';});
 assert.equal((await assess()).verification.candidateEvidence?.provider,'anubis');
 await page.locator('main').evaluate(main=>main.innerHTML='<article><blockquote><p>Přístup zamítnut</p><p>Chráněno pomocí Anubis od Techaro.</p></blockquote></article>');
 assert.equal((await assess()).verification.candidateObserved,false);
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
});

test('public document recipe links real operations and is discoverable in Czech',()=>{
 const result=describeCatalogue({recipe:'verify-public-document'});
 assert.equal(result.steps.length,4);
 assert.ok(result.steps.every(step=>step.invoke));
 assert.ok(describeCatalogue({query:'diplomová práce repozitář'}).relatedRecipes.items.some(recipe=>recipe.id==='verify-public-document'));
});
