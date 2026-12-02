import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));

test('selected card preserves split, duplicated, competing and genuinely large prices',async t=>{
 const browser=await require('playwright').chromium.launch({channel:'chrome',headless:true});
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
 assert.equal(first.state,'partial');
 assert.equal(first.selector,'#offer');
 assert.equal(first.fields.find(field=>field.kind==='sku').text,'SKU-A');
 assert.deepEqual(first.prices['current-price'],{state:'competing-candidates',values:[{amount:'9649',currency:'$'},{amount:'96.49',currency:'$'}]},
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
 assert.equal(first.nextStep.options.selector,options.selector);
 assert.ok(!first.nextStep.options.fields.some(field=>field.kind==='seller-stock'));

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
   ['.accounting','-96.49','$'],['.mixed-opacity','96.49','$'],['.boxless','96.49','$'],
   ['.visible-price','96.49','$'],['.mixed-visibility','96.49','$'],
  ]){
   const result=await offerFor(selector);
   assert.deepEqual(result.prices['current-price'].values,[{amount,currency}],JSON.stringify(result.fields));
  }
  assert.equal((await offerFor('.transparent')).fields[0].state,'not-css-visible');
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
