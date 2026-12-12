import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';
import {priceCandidates} from '../tools/offer-money.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));

test('localized offer terms and conflicting tax bases block the actual dependent read',{skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:90000}, async t=>{
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-offer-terms-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:true});
 t.after(()=>browser.close());
 const page=await browser.newPage();
 const address='https://offer.test/current';
 await page.route(address,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:
  '<article><span class="sku">A-42</span><span class="iso">EUR</span><span class="price" role="img"></span><span class="tax"></span><span class="minimum"></span><p>Dependent read</p></article>'}));
 await page.goto(address);
 const env={...process.env,DEVAIAYE_STATE_DIR:directory,LOCALAPPDATA:directory,XDG_STATE_HOME:directory};
 const client=new BrowserAccess('price-conditions',{env});
 await client.ensureSessionOrigin();
 client.leases.set(1,{owned:true,tabId:1,creationId:'original',claimGeneration:'generation',connectionDocument:'source'});
 client.info=async()=>({extensionVersion:'0.0.0',connectionDocument:'source'});
 client.identity=()=>page.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
 client.targetCode=async(_tab,body)=>body;
 client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})')(page)));
 let dependentReads=0;
 const realRead=client.readPage.bind(client);
 client.readPage=(...args)=>{dependentReads++;return realRead(...args);};
 const cases=[
  {decoration:'inline'},{decoration:'inline-block',allowed:true},
  {prefix:'Původní cena '},{prefix:'Koszt wysyłki '},{prefix:'Leergutpfand '},
  {suffix:' im Monat'},{prefix:'1\u200b'},{prefix:'-\u200b'},
  {prefix:'After trade-in '},{prefix:'Avec reprise de votre ancien appareil '},
  {prefix:'Only with voucher code '},{prefix:'First order only '},{prefix:'Pouze pro nové zákazníky '},
  ...[' / day',' per night',' za hodinu',' pro Tag',' par jour',' za godzinę',' par personne',
   ' za osobę',' dès 2 boîtes',' przy zakupie 2 opakowań',' aux titulaires de la carte',' pendant la précommande'].map(suffix=>({suffix})),
  {suffix:' inkl. 20% MwSt.',tax:'ohne MwSt.'},{suffix:' vč. DPH',tax:'bez DPH'},
  {suffix:' w tym VAT',tax:'bez VAT'},{suffix:' ohne 20% MwSt.',tax:'inkl. MwSt.'},
  {suffix:' ab 2 Packungen, ab 8 Packungen',minimum:'ab 2 Packungen'},
  {suffix:' ab 2 Packungen, ab 2 Packungen',minimum:'ab 2 Packungen',allowed:true},
  {suffix:' inkl. 20% MwSt.',tax:'inkl. MwSt.',allowed:true},
  {suffix:' sans carte de fidélité',allowed:true},{suffix:' par carte bancaire',allowed:true},
  {prefix:'Den otevřených dveří · ',allowed:true},{allowed:true}
 ];
 for(const [index,{prefix='',suffix='',tax,minimum,decoration,allowed=false}] of cases.entries()){
  await page.evaluate(({prefix,suffix,tax,minimum,decoration})=>{
   const price=document.querySelector('.price');
   price.style.display=decoration??'';
   price.parentElement.style.textDecoration=decoration?'line-through':'';
   price.replaceChildren(prefix);
   for(const [cls,text] of [['whole','8'],['fraction','90'],['currency',' €']]){
    if(cls==='fraction')price.append(',');
    const part=document.createElement('span');part.className=cls;part.textContent=text;price.append(part);
   }
   price.append(suffix);
   price.setAttribute('aria-label',price.textContent);
   document.querySelector('.tax').textContent=tax??'';
   document.querySelector('.minimum').textContent=minimum??'';
  },{prefix,suffix,tax,minimum,decoration});
  for(const source of ['rendered-text','native-aria','price-parts']){
   const args={selector:'article',priceLocale:'de-DE',
    fields:[{kind:'sku',selector:'.sku'},{kind:'currency-code',selector:'.iso'},
     {kind:'current-price',selector:'.price',source,...(source==='price-parts'?{parts:{major:'.whole',minor:'.fraction',currency:'.currency'}}:{})},
     ...(tax?[{kind:'tax',selector:'.tax'}]:[]),...(minimum?[{kind:'price-condition',selector:'.minimum'}]:[])],
    verifyOffer:{expected:{sku:'A-42',...(tax?{tax}:{}),...(minimum?{'price-condition':minimum}:{})},currencyCode:'EUR',acceptQualifiedPrice:!!(tax||minimum)}};
   const description=JSON.stringify({prefix,suffix,tax,minimum,source,decoration});
   const offer=await client.readProductOffer(1,args);
   assert.equal(offer.verification.comparable,allowed,description+' '+offer.verification.blockers.join(', '));
   const previousReads=dependentReads;
   const result=await client.runWorkflow(1,{runId:'price-terms-'+index+'-'+source,acceptPartialSteps:['offer'],plan:{preset:'read',steps:[
    {id:'offer',kind:'read',method:'readProductOffer',args},
    {id:'result',kind:'read',method:'readPage',dependsOn:['offer'],args:{selector:'p',collectControls:false}}
   ]}});
   assert.equal(result.steps[1].status,allowed?'completed':'skipped-dependency',description);
   assert.equal(dependentReads-previousReads,allowed?1:0,description);
  }
 }
});

test('locale formats preserve evidence, ambiguous amounts and range boundaries',()=>{
 for(const [text,locale,amount,currency] of [
  ['1 234,50 Kč','cs-CZ','1234.50','Kč'],['1 234,50 zł','pl-PL','1234.50','zł'],
  ["CHF 1’234.50",'de-CH','1234.50','CHF'],['R$ 1.234,50','pt-BR','1234.50','R$'],
  ['₹12,34,567.50','en-IN','1234567.50','₹'],['１２３．５０ ＥＵＲ','en','123.50','EUR'],
  ['119€95','fr-FR','119.95','€'],['(49,95 €)','de-DE','49.95','€']
 ]){
  const {candidates,unresolved}=priceCandidates({state:'observed',text},locale);
  assert.equal(unresolved,false,text);
  assert.deepEqual(candidates.map(x=>[x.amount,x.currency,x.raw]),[[amount,currency,text]]);
 }
 for(const text of ['CHF 12\n345','CZK 12 34','USD 12,34,567.50','€1.239']){
  const {candidates}=priceCandidates({state:'observed',text},text.includes('1.239')?'en-IE':'cs-CZ');
  assert.ok(candidates.every(x=>!['12345','1234','1234567.50','1239'].includes(x.amount)),text);
 }
 const range=priceCandidates({state:'observed',text:'12,99–19,95 €'},'fr-FR');
 assert.deepEqual(range.candidates,[]);
 assert.deepEqual(range.ranges?.map(x=>[x.from,x.to,x.currencyCode]),[['12.99','19.95','EUR']]);
 assert.equal(priceCandidates({state:'observed',text:'od 249 Kč'},'cs-CZ').candidates[0].qualifier,'from');
 const parts=text=>priceCandidates({state:'observed',source:'price-parts',fragments:{
  major:{text:'8'},minor:{text:'90'},currency:{text:'€'}},roleEvidence:{rendered:{text}}},'de-DE');
 assert.equal(parts('From € 8,90').candidates[0].qualifier,'from');
 assert.equal(parts('From EUR −8,90').candidates[0].qualifier,'from');
 assert.equal(parts('−€ 8,90').candidates[0].amount,'-8.90');
 assert.equal(parts('€ −8,90').candidates[0].amount,'-8.90');
 assert.equal(parts('€ 8,90').candidates[0].amount,'8.90');
 assert.equal(parts('USD 8,90').unresolved,true);
 assert.equal(parts('−€ +8,90').unresolved,true);
 for(const query of ['porovnat ceny','porównaj ceny','Preisvergleich','prezzo','prix'])
  assert.ok(describeCatalogue({query}).relatedRecipes.items.some(recipe=>recipe.id==='compare-product-offers'),query);
});

test('selected card preserves split, duplicated, competing and genuinely large prices',{skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:90000}, async t=>{
 const browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:true});
 t.after(()=>browser.close());
 const page=await browser.newPage();
 const html=`<main></main><article id="offer">
  <span class="sku">SKU-A</span>
  <select id="variant" aria-label="Size"><option value="A">Small</option><option value="B">Medium</option></select>
  <span class="price" role="img" aria-label="Current price $96.49"><span class="currency">$</span><span class="main">96</span><sup class="fraction">49</sup></span>
  <span class="former">Was $119.99</span>
  <span class="mixed" role="img" aria-label="Current price $96.49, was $119.99"> Both prices </span>
  <div class="tax">VAT included</div>
  <div class="inventory">Web shop: 3 units</div>
  <div class="supplier">Supplier warehouse: 24 units</div>
  <div class="branch">Kralupy branch: 1 unit</div>
  <div class="pickup">Collect in Kralupy tomorrow</div>
 </article><article id="other">
  <span class="sku">SKU-Z</span>
  <span class="price">$9649</span>
  <div class="inventory">Different seller: 999 units</div>
 </article><article id="dup"><span class="price">CZK 1199,50CZK 1199,50</span></article>
 <div id="gate">Sign-in required</div>`;
 await page.route('https://shop.test/offer?**',route=>route.fulfill({contentType:'text/html',body:html}));
 await page.goto('https://shop.test/offer?variant=A&session=private-value#hidden-hash');
 const client=Object.create(BrowserAccess.prototype);
 client.session='fixture';
 client.leases=new Map([[1,{claimGeneration:'fixture',connectionDocument:'fixture'}]]);
 client.targetCode=async(_tab,body)=>body;
 client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})')(page)));
 const recipe=describeCatalogue({recipe:'compare-product-offers',recipeSurface:'mcp'});
 const method=recipe.steps[0].invoke.mcp.requestMethod;
 const read=options=>client.developerFeature(1,{method,options});
 const current={kind:'current-price',selector:'.price'};
 const fragments={...current,source:'price-parts',parts:{major:'.main',minor:'.fraction',currency:'.currency'}};
 const options={selector:'#offer',publicVariantQueryKey:'variant',fields:[
  {kind:'sku',selector:'.sku'},
  {kind:'variant',selector:'#variant',source:'selected-option'},
  current,fragments,{...current,source:'native-aria'},
  {kind:'former-price',selector:'.former'},{kind:'tax',selector:'.tax'},
  {kind:'seller-stock',selector:'.inventory'},{kind:'supplier-stock',selector:'.supplier'},
  {kind:'branch-stock',selector:'.branch'},{kind:'pickup',selector:'.pickup'}
 ]};
 let requests=0;
 page.on('request',()=>requests++);
 const first=await read(options);
 assert.equal(first.state,'observed');
 assert.equal(first.selector,'#offer');
 assert.equal(first.fields.find(field=>field.kind==='sku').text,'SKU-A');
 assert.deepEqual(first.prices['current-price'],{state:'candidate-observed',values:[{amount:'96.49',currency:'$'}]},
  JSON.stringify(first.fields.filter(field=>field.kind==='current-price')));
 assert.deepEqual(first.prices['former-price'].values,[{amount:'119.99',currency:'$'}]);
 assert.equal(first.fields.find(field=>field.source==='price-parts').candidates[0].amount,'96.49');
 assert.match(first.fields.find(field=>field.source==='native-aria').text,/Current price \$96\.49/);
 assert.equal(first.fields.find(field=>field.kind==='tax').text,'VAT included');
 assert.match(first.fields.find(field=>field.kind==='seller-stock').text,/Web shop: 3/);
 assert.match(first.fields.find(field=>field.kind==='supplier-stock').text,/24 units/);
 assert.match(first.fields.find(field=>field.kind==='branch-stock').text,/1 unit/);
 assert.match(first.fields.find(field=>field.kind==='pickup').text,/Kralupy tomorrow/);
 assert.doesNotMatch(JSON.stringify(first),/999 units|private-value|hidden-hash/);
 assert.equal(first.publicVariant.value,'A');
 assert.equal(first.fields[1].selectedValue,'A');
 assert.equal(first.nextStep,undefined);

 const large=await read({selector:'#other',fields:[current]});
 assert.equal(large.state,'observed',JSON.stringify(large));
 assert.deepEqual(large.prices['current-price'].values,[{amount:'9649',currency:'$'}]);
 const duplicated=await read({selector:'#dup',fields:[current]});
 assert.equal(duplicated.fields[0].candidates.length,2);
 assert.deepEqual(duplicated.prices['current-price'].values,[{amount:'1199.50',currency:'CZK'}]);
 const mixed=await read({selector:'#offer',fields:[{kind:'current-price',selector:'.mixed',source:'native-aria'}]});
 assert.equal(mixed.prices['current-price'].state,'competing-candidates');

 await t.test('preserve signs and scope price to the visible text of the same card',async()=>{
  await page.locator('#other').evaluate(card=>card.insertAdjacentHTML('beforeend',`
   <span class="negative">− $96.49</span><span class="signed-post">- 96,49 €</span>
   <span class="signed-inner">USD − 96.49</span><span class="accounting">($96.49)</span>
   <span class="malformed">- $ -96.49</span>
   <div class="mixed-opacity"><span>$96.49</span><span class="transparent" style="opacity:0">$119.99</span></div>
   <div class="boxless" style="display:contents"><span class="visible-price">$96.49</span></div>
   <div class="mixed-visibility" style="visibility:hidden"><span>$119.99</span><span style="visibility:visible">$96.49</span></div>
   <div class="native-container" role="region" aria-label="Offer"><span class="native-price" role="img" aria-label="Current price $96.49"></span></div>`));
  const offerFor=(selector,source)=>read({selector:'#other',fields:[{...current,selector,...(source?{source}:{})}]});
  for(const [selector,amount,currency] of [
   ['.negative','-96.49','$'],['.signed-post','-96.49','€'],['.signed-inner','-96.49','USD'],
   ['.accounting','96.49','$'],['.mixed-opacity','96.49','$'],['.boxless','96.49','$'],
   ['.visible-price','96.49','$'],['.mixed-visibility','96.49','$'],
  ]){
   const result=await offerFor(selector);
   assert.deepEqual(result.prices['current-price'].values,[{amount,currency}],JSON.stringify(result.fields));
  }
  assert.equal((await offerFor('.transparent')).fields[0].state,'not-css-visible');
  const negative=await read({selector:'#other',accountingNegative:true,fields:[{...current,selector:'.accounting'}]});
  assert.equal(negative.fields[0].candidates[0].amount,'-96.49');
  assert.deepEqual((await offerFor('.malformed')).prices['current-price'].values,[]);
  const nested=await offerFor('.native-container','native-aria');
  assert.equal(nested.fields[0].candidateState,'native-aria-nested-scope');
  assert.match(nested.nextStep.reason,/nested entries/);
  const nativePrice=await offerFor('.native-price','native-aria');
  assert.deepEqual(nativePrice.prices['current-price'].values,[{amount:'96.49',currency:'$'}],
   JSON.stringify({platform:process.platform,chrome:browser.version(),state:nativePrice.state,
    fields:nativePrice.fields,coverage:nativePrice.coverage}));
 });

 // Change the controlled selection and URL as independent fixture stimuli.
 await page.evaluate(()=>{
  history.replaceState(null,'','?variant=B&session=private-value#hidden-hash');
  document.querySelector('#variant').value='B';
  document.querySelector('.sku').textContent='SKU-B';
  document.querySelector('#offer .main').textContent='97';
  document.querySelector('#offer .price').setAttribute('aria-label','Current price $97.49');
 });
 const second=await read({...options,fields:options.fields.filter(field=>field!==current)});
 assert.deepEqual(second.source,first.source);
 assert.equal(second.publicVariant.value,'B');
 assert.equal(second.fields[1].selectedValue,'B');
 assert.equal(second.fields[1].text,'Medium');
 assert.equal(second.fields[0].text,'SKU-B');
 assert.deepEqual(second.prices['current-price'].values,[{amount:'97.49',currency:'$'}]);
 assert.equal((await read({selector:'#offer',fields:[current]})).publicVariant,undefined);
 await page.locator('#offer').evaluate(card=>card.insertAdjacentHTML('beforeend',`
  <span class="code">USD</span>
  <span class="bare">99,-</span><span class="czk">CZK</span>
  <span class="conditional">With coupon $96.49</span>
  <span class="yen"><span>1234</span><i>円</i></span>
  <span class="footnote">$96<sup>49</sup></span>
 `));
 const qualified={selector:'#offer',fields:[options.fields[0],current,{kind:'currency-code',selector:'.code'}],
  verifyOffer:{expected:{sku:'SKU-B'},currencyCode:'USD'}};
 assert.equal((await read(qualified)).verification.state,'matched-requested-evidence');
 assert.equal((await read({...qualified,verifyOffer:{expected:{sku:'SKU-A'},currencyCode:'USD'}})).verification.comparable,false);
 const conditional=await read({...qualified,fields:[options.fields[0],{...current,selector:'.conditional'},qualified.fields[2]]});
 assert.ok(conditional.verification.blockers.includes('qualified-price-conditional'));
 const yen=await read({selector:'#offer',fields:[{...current,selector:'.yen',source:'price-parts',parts:{major:'span',currency:'i'}}]});
 assert.deepEqual(yen.prices['current-price'].values,[{amount:'1234',currency:'円'}]);
 const footnote=await read({selector:'#offer',fields:[{...current,selector:'.footnote'}]});
 assert.equal(footnote.prices['current-price'].state,'unresolved');
 const bare={selector:'#offer',verifyOffer:{expected:{sku:'SKU-B'},currencyCode:'CZK'},
  fields:[options.fields[0],{...current,selector:'.bare',currencyHint:'CZK'}]};
 const bareRead=await read(bare);
 assert.equal(bareRead.fields[1].candidates[0].basis,'caller-declared-currency');
 assert.equal(bareRead.fields[1].candidates[0].amount,'99');
 assert.ok(bareRead.verification.blockers.includes('currency-hint-not-corroborated'));
 assert.equal((await read({...bare,fields:[...bare.fields,{kind:'currency-code',selector:'.czk'}]})).verification.comparable,true);

 const originalLocator=page.locator.bind(page);
 let sampledNative=false;
 const changingTarget={evaluate:page.evaluate.bind(page),locator(selector){
  const card=originalLocator(selector);return {locator(field){
   const node=card.locator(field);
   return {evaluate:node.evaluate.bind(node),async ariaSnapshot(...args){
    const snapshot=await node.ariaSnapshot(...args);
    if(!sampledNative){
     sampledNative=true;
     await page.locator('.former').evaluate(el=>el.textContent='Was $199.99');
    }
    return snapshot;
   }};
  }};
 }};
 const unchangedRunner=client.run;
 client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})')(changingTarget)));
 const mixedEpoch=await read({selector:'#offer',fields:[{...current,source:'native-aria'},{kind:'former-price',selector:'.former'}]});
 client.run=unchangedRunner;
 assert.equal(mixedEpoch.state,'source-changed');
 assert.equal(mixedEpoch.fields,undefined);

 const ambiguous=await read({selector:'article',fields:[current]});
 assert.equal(ambiguous.state,'scope-ambiguous');
 assert.equal(ambiguous.fields,undefined);
 const missing=await read({selector:'main article',fields:[current]});
 assert.equal(missing.state,'scope-not-found');
 assert.equal(missing.nextStep.method,'browser.readPage');
 assert.equal(missing.nextStep.options.selector,'body');
 assert.equal(missing.nextStep.options.collectControls,false);
 assert.equal(missing.nextStep.tabId,1);
 const gate=await read({selector:'body',fields:[{kind:'access-marker',selector:'#gate'}]});
 assert.equal(gate.fields[0].text,'Sign-in required');
 assert.equal(gate.prices['current-price'],undefined);
 await assert.rejects(read({selector:'#offer',fields:[{kind:'supplier-stock',selector:'.supplier',source:'native-aria'}]}),
  {code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 assert.equal(requests,0);
});
