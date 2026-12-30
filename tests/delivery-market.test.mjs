import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,disposable} from './fixtures/isolated-page.mjs';
import {merchantClock,marketClockInfo} from '../tools/market-clock.mjs';
import {priceCandidates,currencyCode} from '../tools/offer-money.mjs';

const q={selector:'article',priceLocale:'cs-CZ',offerOwnerSelector:'article',stockRecordSelector:'.record',
 fields:['sku','current-price','currency-code','branch-stock','stock-variant','stock-source','variant','branch','seller','stock-seller'].map(kind=>({kind,selector:'.'+kind})),
 verifyOffer:{expected:{sku:'Ab-7',seller:'Demo',branch:'Praha',variant:'XS','stock-source':'Prodejna'},
  currencyCode:'CZK',minimumStock:{kind:'branch-stock',units:2},expectedOrigin:'https://observation.invalid',
  expectedProductUrls:['https://observation.invalid/fixture'],generationReference:{attribute:'data-rev',expected:'R-2'},
  priceReference:{attribute:'data-quote',expected:'Q-220'},requirePriceReference:true,resumePolicy:'revalidate'}};
const card=`<article lang="cs-CZ"><span class="sku">Ab-7</span><p class="current-price" data-rev="R-2" data-quote="Q-220">25 Kč</p>
<p class="currency-code">CZK</p><span class="seller">Demo</span><span class="variant">XS</span>
<div class="record" data-rev="R-2"><span class="stock-seller">Demo</span><span class="branch-stock">2 ks</span><span class="branch">Praha</span><span class="stock-source">Prodejna</span><span class="stock-variant">XS</span></div></article>`;
const plan={preset:'read',steps:[{id:'quote',kind:'read',method:'readProductOffer',args:q},
 {id:'follow',kind:'read',method:'readPage',dependsOn:['quote'],args:{selector:'.probe'}}]};

test('amount purpose and local availability gate the real dependent read',disposable,async t=>{
 const {client,set}=await setup(t);
 const marks=[],read=client.readPage.bind(client);
 client.readPage=async(...args)=>{const r=await read(...args);marks.push(r.text);return r;};
 let i=0;
 const exercise=async(html,allowed,description,request=q)=>{
  const marker='next-'+(++i);
  await set(html+'<p class="probe">'+marker+'</p>');
  const offer=await client.readProductOffer(1,request);
  assert.equal(offer.verification.comparable,allowed,description+': '+offer.verification.blockers.join(','));
  marks.length=0;
  const p=structuredClone(plan);p.steps[0].args=request;
  const outcome=await client.runWorkflow(1,{runId:'offer-'+i,plan:p});
  assert.equal(outcome.steps.at(-1).status==='completed'&&outcome.steps.length===2,allowed,description);
  assert.deepEqual(marks,allowed?[marker]:[],description);
  return offer;
 };
 await exercise(card,true,'independently bound price, seller and two available units');
 for(const value of ['⁴ ks','4² ks','٢3 ks','2 kſ','1 00 ks','2  000 ks','2\n000 ks','> 0 ks','> 1+ ks','2\u200b3 ks','⁰2 ks'])
  await exercise(card.replace('2 ks',value),false,value);
 for(const value of ['²25 Kč','25 Kč²','¼25 Kč','2٥ Kč','２5 Kč'])
  await exercise(card.replace('25 Kč',value),false,value);
 for(const value of ['２５ Kč','২৫ Kč'])await exercise(card.replace('25 Kč',value),true,value);
 for(const [text,units,basis] of [['> 1 ks',2,'lower-bound'],['přes 1 ks',2,'lower-bound'],['≥ 2 ks',2,'lower-bound'],
  ['２＋ ks',2,'lower-bound'],['৩ ks',3,'exact'],['Skladem 2 000 ks',2000,'exact'],['1 234 000 ks',1234000,'exact']]){
  const o=await exercise(card.replace('2 ks',text),true,text);
  const c=o.verification.checks.find(v=>v.kind==='minimum-stock');
  assert.equal(c.observedUnits,units);assert.equal(c.quantityBasis,basis);
 }
 for(const [extra,ok] of [['Skladem 2 000 ks',false],['Skladem 2,5 ks',false],['Skladem 2 kg',false],
  ['Skladem méně než 2 ks',false],['Přes 0 ks',true],['Přes 2 ks',false],['3+ ks',false],['1 ks skladem',false],
  ['2 ks zarezervováno',false],['0 ks zarezervováno',true],['10 ks zarezervováno',false],
  ['1<i>0 ks zarezervováno</i>',false],['0 ks ihned k odběru',false],['Není skladem',false],['Skladem 2 ks',true]]){
  for(const gap of ['','<span>Prodejna</span>'])
   await exercise(card.replace('2 ks</span>','2 ks</span>'+gap+'<small>'+extra+'</small>'),ok,extra+gap);
 }
 for(const [witness,ok] of [['Skladem 1 ks',false],['Skladem 3 ks',true],['Skladem 3 ks, zbývá 5 ks',false]])
  await exercise(card.replace('2 ks</span>','≥ 2 ks</span><i>'+witness+'</i>'),ok,witness);
 for(const [code,locale,terms] of [
  ['CZK','cs-CZ',['Původní 25 Kč','Cena začíná na 25 Kč','25 Kč zpět','Do kreditu získáte 25 Kč','25 Kč do kreditu','25 Kč s ISIC','25 Kč za první měsíc','25 Kč pouze na první objednávku','2 za 25 Kč','Balíček 5 ks za 25 Kč','OD3 999 Kč','Od3\u00a0999 Kč']],
  ['USD','en-US',['From only $25','$25 off','$25 cash back','Earn $25','$25 rebate','Starts at $25','2 for $25','$25 with code SAVE30','$25 plus tax','$25 & up']],
  ['EUR','de-DE',['bis zu 25 €']],['PLN','pl-PL',['25 zł taniej']]
 ]){
  const request=structuredClone(q);request.priceLocale=locale;request.verifyOffer.currencyCode=code;
  const update=value=>card.replace('25 Kč',()=>value).replace('CZK',code).replace('cs-CZ',locale);
  await exercise(update({USD:'$25',EUR:'25 €',PLN:'25 zł',CZK:'Cena 25 Kč'}[code]),true,code,request);
  for(const term of terms)await exercise(update(term),false,term,request);
 }
 for(const extra of ['role="DELETION"','title="25 Kč zpět"','aria-label="Původní 25 Kč"','aria-label="Aktualizuji…"'])
  await exercise(card.replace('data-quote',extra+' data-quote'),false,extra);
 for(const id of ['Ab-\u202e7','Ab-7\u2066'])await exercise(card.replace('Ab-7',id),false,'directional change');
 const qty='<span class="branch-stock">2 ks</span>';
 for(const message of ['Prodejna nemá skladem','Pouze na webu','Jen v centrálním skladu','2 ks v rezervaci','Započítáno v rezervacích']){
  const note='<span>'+message+'</span>';
  for(const placement of [note+qty,qty+note,qty.replace('2 ks',message+' 2 ks')])
   await exercise(card.replace(qty,placement),false,message);
  await exercise(card.replace(qty,qty+'<span hidden>'+message+'</span>'),true,'hidden warning');
  await exercise(card.replace('</article>','<div class="record">Brno '+message+'</div></article>'),true,'another branch');
 }
 await exercise(card.replace('2 ks','Prodejna má skladem 2 ks'),true,'positive quantity');
 await exercise(card.replace(qty,qty+'<span>Doručení až zítra</span>'),true,'independent delivery');
 for(const [value,ok] of [['z'.repeat(160),true],['z'.repeat(161),false],['🍀'.repeat(81),false]]){
  const o=await exercise(card.replace('<p class="current-price"','<div>'+value+'</div><p class="current-price"'),ok,'adjacent boundary');
  if(!ok){
   const f=o.fields.find(s=>s.kind==='current-price');
   assert.equal(f.pricePreview.text,'25 Kč');assert.equal(f.pricePreview.comparison,'unverified');
   assert.equal(f.limitStage,'adjacent-price');assert.equal(f.observedCodeUnits,value.length);
   assert.deepEqual(f.candidates,[]);
  }
 }
});

test('same quote with a changed label cannot authorize a resumed workflow',disposable,async t=>{
 const {client,set}=await setup(t);
 const p=structuredClone(plan);p.steps[1].precondition={selector:'#ready',timeoutMs:310};
 const read=client.readPage.bind(client),marks=[];
 client.readPage=async(...args)=>{const r=await read(...args);marks.push(r.text);return r;};
 for(const [runId,next,ok] of [['former',card.replace('data-quote','aria-label="Původní 25 Kč" data-quote'),false],['same',card.replace('25 Kč','25,00 Kč'),true]]){
  await set(card+'<p class="probe">early</p>');
  const options={runId,persist:true,plan:p};
  const first=await client.runWorkflow(1,options);
  assert.deepEqual(first.steps.map(s=>s.status),['completed','paused']);assert.deepEqual(marks,[]);
  await set(next+'<b id="ready">yes</b><p class="probe">after</p>');
  const later=client.runWorkflow(1,{...options,resume:true});
  if(ok)assert.equal((await later).status,'completed');
  else await assert.rejects(later,{code:'BATCH_OFFER_INVALIDATION_REQUIRED'});
  assert.deepEqual(marks,ok?['after']:[]);
 }
});

test('yen and the converted currency remain separate candidates',()=>{
 for(const term of ['11880yen','11880 YEN','11880 Yen','11880円']){
  const read=priceCandidates({state:'observed',text:term},'ja-JP');
  assert.equal(read.candidates.length,1,term);
  assert.equal(currencyCode(read.candidates[0].currency),'JPY');
  assert.equal(read.candidates[0].amount,'11880');
 }
 const {candidates}=priceCandidates({state:'observed',text:'11880yen / US$ 73.00'},'en-US');
 assert.deepEqual(candidates.map(x=>currencyCode(x.currency)),['JPY','USD']);
});


test('merchant wall timestamps preserve midnight and unequal offsets at a repeated time',()=>{
 const clock=(zone,at)=>merchantClock(zone,Date.parse(at));
 for(const name of ['Factory','factory','Etc/Unknown'])assert.throws(()=>clock(name,'2026-03-09T01:00Z'),/Named time zone required/);
 const pairs=[
  ['America/Havana','2026-12-01T04:00:00.012Z','2026-12-01T00:00:00.012',-14400],
  ['Europe/Prague','2026-10-25T00:11:23.123Z','2026-10-25T02:11:23.123',7200],
  ['Europe/Prague','2026-10-25T01:11:23.123Z','2026-10-25T02:11:23.123',3600],
  ['Asia/Kathmandu','2026-12-31T18:15:00Z','2027-01-01T00:00:00.000',20700],
  ['Pacific/Kiritimati','2026-12-31T23:59:59Z','2027-01-01T13:59:59.000',50400]
 ];
 for(const [zone,at,local,offset] of pairs){
  const s=clock(zone,at);
  assert.equal(s.localDateTime,local);assert.equal(s.offsetSeconds,offset);
  assert.equal(s.referenceLocalDateTime,local);
  assert.equal(s.localDateTime.slice(0,10),s.day);
  assert.equal(Date.parse(s.localDateTime+'Z')-s.offsetSeconds*1000,Date.parse(s.atUtc));
  assert.equal(s.hostLocalDateTime.slice(0,10),s.hostDay);
  assert.equal(s.comparison,s.referenceDay===s.hostDay?'agree':'different');
  assert.equal(s.timeComparison,s.referenceLocalDateTime===s.hostLocalDateTime?'agree':'different');
 }
 for(const at of ['2024-12-31T23:59:59.999Z','2033-01-01T00:00:00Z']){
  const s=clock('UTC',at);
  assert.equal(s.referenceLocalDateTime,null);assert.equal(s.offsetSeconds,0);
  assert.equal(s.source,'host');assert.equal(s.localDateTime,new Date(at).toISOString().slice(0,-1));
  assert.equal(s.timeComparison,'host-only');
 }
});

test('a clock limit during fresh stock verification cannot spend a previous approval',disposable,async t=>{
 const {client,page,set}=await setup(t);
 const markup=card.replace('25 Kč','Pas besoin de carte de fidélité 25 Kč')+'<p class="probe">Only on new evidence</p>';
 await set(markup);
 const observed=await client.readProductOffer(1,q);
 assert.equal(observed.verification.comparable,true);
 const reads=[],base=client.readPage.bind(client);
 client.readPage=async(...args)=>{const x=await base(...args);reads.push(x.text);return x;};
 await page.evaluate(()=>{
  let ms=performance.now();
  Object.defineProperty(performance,'now',{value:()=>ms+=60,configurable:true});
 });
 const w=await client.runWorkflow(1,{runId:'budget-limit-after-approval',plan});
 assert.equal(w.status,'partial');assert.deepEqual(reads,[]);
 assert.ok(w.steps.some(step=>step.stepDiagnostic?.sourceLimits?.includes('time')));
 assert.ok(w.steps.some(step=>step.stepDiagnostic?.blockers?.includes('minimum-stock-unverified')));
 await page.evaluate(()=>{delete performance.now;});
 assert.deepEqual(reads,[]);
 const fresh=await client.runWorkflow(1,{runId:'new-budget-after-limit',plan});
 assert.equal(fresh.status,'completed');
 assert.deepEqual(reads,['Only on new evidence']);
});

test('merchant day records rule provenance, midnight and an unavailable future floor',()=>{
 assert.equal(marketClockInfo().referenceState,'verified');
 for(const zone of ['America/Havana','Cuba']){
  for(const [iso,day]of [['2026-12-01T03:59:59.999Z','2026-11-30'],['2026-12-01T04:00:00.000Z','2026-12-01']]){
   const seen=merchantClock(zone,Date.parse(iso),'2026f');
   assert.equal(seen.atUtc,iso);assert.equal(seen.day,day);assert.equal(seen.referenceDay,day);
   assert.ok(seen.tzdb>='2026f');assert.equal(seen.problem,undefined);
   if(seen.hostDay!==day)assert.equal(seen.source,'iana-reference');
  }
 }
 assert.equal(merchantClock('Europe/Prague',Date.UTC(2026,1,1),'9999a').problem,'tzdb-below-minimum');
});

test('Form controls with DOM API names do not change the market, collection, surface or target observation',disposable,async t=>{
 const {client,set}=await setup(t);
 const names=['querySelectorAll','getBoundingClientRect','matches','getAttribute','hasAttribute','getClientRects',
  'checkVisibility','contains','closest','action','method','elements','isConnected','parentElement','assignedSlot','getRootNode'];
 const fields=names.map(n=>'<input name="'+n+'" value="private-fixture">').join('');
 const form=html=>'<form id="f" action="/read">'+html+'<h2>Nadpis</h2><a href="/detail?id=16">Číst</a>'+fields+'</form>';
 await set(form(card));
 assert.equal((await client.preflight(1,{selector:'a'})).candidates[0].visible,true);
 const links=await client.observeCollection(1,{selector:'#f',rows:'a',kind:'links',context:true});
 assert.equal(links.items[0].label,'Číst');
 const surface=await client.inspectResearchSurface(1,{selector:'body',subject:'#f',regions:{records:'#f'}});
 assert.equal(surface.regions.records.visible,1);
 assert.equal(surface.forms[0].method,'get');
 assert.doesNotMatch(JSON.stringify([surface,links]),/private-fixture/);
 const read=async()=>client.readProductOffer(1,{...q,selector:'#f'});
 assert.equal((await read()).verification.comparable,true);
 await set(form(card.replace('25 Kč','Od 25 Kč')));
 assert.equal((await read()).verification.comparable,false);
});

test('A12 a missing or duplicated offer field calls for identity checks instead of a locale retry',disposable,async t=>{
 const {client,set,page}=await setup(t);
 const select=options=>client.developerFeature(1,{method:'readProductOffer',options});
 const take=selector=>({...q,fields:q.fields.map(f=>f.kind==='current-price'?{...f,selector}:f)});
 const req=take('[data-testid="quote-007"]');
 const withLabel=card.replace('class="current-price"','class="current-price" data-testid="quote-007"');
 const scope=async(expected,kind,args=req)=>{
  const r=await select(args);
  assert.notEqual(r.verification?.comparable,true);
  assert.equal(r.nextStep.selectorReview.scope,kind);
  assert.equal(r.nextStep.selectorReview.state,expected);
  assert.equal(r.nextStep.selectorReview.automaticReplay,false);
  assert.match(r.nextStep.reason,/stable attribute/);
  assert.match(r.nextStep.reason,/same product/);
  assert.equal(r.nextStep.method,'browser.readPage');
  assert.equal((await client.developerFeature(1,{method:'readPage',options:r.nextStep.options})).kind,'page-read');
 };
 await set(card);
 await scope('scope-not-found','field');
 await set(withLabel.replace('</article>','<p data-testid="quote-007">25 Kč</p></article>'));
 await scope('scope-ambiguous','field');
 await set(withLabel+withLabel);
 await scope('scope-ambiguous','card');
 await set('<main>Loading</main>');
 await scope('scope-not-found','card');
 await set(withLabel);
 assert.equal((await select(req)).verification.comparable,true);
 await page.evaluate(()=>document.querySelector('article').prepend(document.createElement('header')));
 assert.equal((await select(req)).verification.comparable,true);
 await page.evaluate(()=>document.querySelector('.sku').textContent='Ab-8');
 assert.equal((await select(req)).verification.comparable,false);
});
