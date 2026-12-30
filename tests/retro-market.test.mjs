import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {fixture,disposable} from './retro-browser-fixture.mjs';
import {workflowObservationReceipt076} from '../tools/feedback076.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';

const amount='1 290 Kč',count='4 ks',pickup='Osobní odběr ihned';
const html=({price=amount,units=count,method=pickup,note='',more='',extra='' }={})=>
 '<article lang="cs-CZ"><div class=price data-turn="A2" data-quote="p1">'+price+'</div>'+
 '<div><span class=sku>A42</span><input type=radio class=variant checked value=L><span class=seller>Shop A</span></div>'+
 '<div class=stock data-turn="A2"><span class=branch>Praha</span> <span class=source>Prodejna</span> <span class=size>L</span> '+
 '<span class=merchant>Shop A</span> <span class=count>'+units+'</span> <span class=method>'+method+'</span> <span class=note>'+note+'</span></div>'+
 more+'</article><p id=w>Next</p>'+extra;

async function storefront(t,unit){
 const {c,page,set}=await fixture(t);
 const guide=await readFile(new URL('../docs/FIELD100.md',import.meta.url),'utf8');
 const block=guide.matchAll(/```json\s+([\s\S]*?)```/gu);
 const opts=JSON.parse([...block].find(([_,text])=>text.includes('"generationReference":'))[1]);
 opts.fields.push({kind:'fulfilment',selector:'.method'});
 opts.verifyOffer.expected.fulfilment=pickup;
 if(unit){
  opts.fields.push({kind:'unit',selector:'.basis'});
  opts.verifyOffer.expected.unit=unit;
  opts.verifyOffer.acceptQualifiedPrice=true;
 }
 let calls=0;
 const read=c.readPage.bind(c);
 c.readPage=async(...args)=>{if(args[1]?.selector==='#w')calls++;return read(...args);};
 const plan={preset:'read',steps:[{id:'p',kind:'read',method:'readProductOffer',args:opts},
  {id:'next',kind:'read',method:'readPage',dependsOn:['p'],args:{selector:'#w',collectControls:false}}]};
 async function verify(markup,allowed,block,attach){
  await set(markup);
  if(attach)await page.evaluate(attach);
  const a=await c.readProductOffer(1,opts),v=a.verification;
  calls=0;
  const w=await c.runWorkflow(1,{runId:'probe-'+randomUUID(),sourcePolicy:'document',plan});
  const diagnosis=JSON.stringify([markup,v.blockers,a.nextStep?.limitedFields,w.status,w.steps.map(s=>s.stepDiagnostic),calls]);
  assert.equal(calls,+allowed,diagnosis);
  assert.equal(v.comparable,allowed,diagnosis);
  assert.equal(w.status,allowed?'completed':'partial',diagnosis);
  if(block)assert.ok(v.blockers.includes(block),diagnosis);
  return a;
 }
 return {c,page,set,plan,verify,readCount:()=>calls};
}

test('A timeout inside a split price must never join minor digits to the whole amount',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 await set('<article><span class=price aria-label="120 Kč"><span aria-hidden="true">120<span><sup>00</sup></span> Kč</span></span></article>');
 const query={selector:'article',priceLocale:'cs-CZ',fields:[{kind:'current-price',selector:'.price'}]};
 async function sample(tick,shift){
  await page.evaluate(([tick,shift])=>{
   let count=0;
   window.clockReads=()=>count;
   Object.defineProperty(performance,'now',{configurable:true,value:()=>count++>=tick?shift:0});
  },[tick,shift]);
  const result=await c.readProductOffer(1,query);
  const count=await page.evaluate(()=>{delete performance.now;return window.clockReads();});
  const field=result.fields[0],values=result.prices['current-price'].values;
  const observed=values.map(x=>x.amount);
  if(field.state==='field-source-limit'){
   assert.equal(field.reason,'time');
   assert.deepEqual(observed,[]);
   assert.deepEqual(field.candidates,[]);
   assert.ok(result.nextStep?.limitedFields?.some(row=>row.kind==='current-price'&&row.reason==='time'));
  }else{
   assert.equal(field.state,'observed');
   assert.deepEqual(observed,['120.00'],'wrong amount when the clock advanced '+shift+' ms at observation '+tick);
   assert.equal(field.candidates[0].basis,'selected-minor-fragment');
  }
  return {count,field};
 }
 const control=await sample(0,0);
 assert.ok(control.count>1);
 assert.equal(control.field.state,'observed');
 const cut=new Set();
 // Sweep the actual in-page checkpoints. Do not rely on a fixed call count.
 for(let i=1;i<control.count;i++){
  const {field}=await sample(i,50);
  if(field.state==='field-source-limit')cut.add(field.limitStage);
 }
 assert.ok(cut.has('minor-price')&&cut.has('major-price'));
 assert.equal((await sample(1,49)).field.state,'observed');
 assert.equal((await sample(1,51)).field.state,'field-source-limit');
 assert.equal((await sample(0,0)).field.state,'observed');
});

test('Offer revisions follow the text through fields and explicit quote fragments at first read and revalidation',disposable,async t=>{
 const {c,page,set,plan,verify,readCount}=await storefront(t);
 const stale='generation-reference-conflict',busy='offer-update-in-progress';
 for(const [markup,allowed,block] of [
  [html(),true],
  [html().replace('class=method','class=method data-turn=A1'),false,stale],
  [html().replace('class=merchant','class=merchant data-turn=A1'),false,stale],
  [html({units:'<b data-turn=A1>4</b> ks'}),false,stale],
  [html({price:'<b data-quote=p0>1 290 Kč</b>'}),false,'price-reference-conflict'],
  [html({price:'<b aria-busy=true>1 290</b> Kč'}),false,busy],
  [html({units:'<b aria-busy=true>4 ks</b>'}),false,busy]
 ]){
  await verify(markup,allowed,block);
  await set(html());
  const runId='resume-'+randomUUID(),guarded=structuredClone(plan);
  guarded.steps[1].precondition={selector:'#readable',timeoutMs:310};
  const go=resume=>c.runWorkflow(1,{runId,persist:true,resume,plan:guarded});
  const n=readCount();
  assert.equal((await go(false)).steps[1].status,'paused');
  assert.equal(readCount(),n);
  await set(markup+'<b id=readable>yes</b>');
  if(allowed)assert.equal((await go(true)).status,'completed');
  else await assert.rejects(go(true),{code:'BATCH_OFFER_INVALIDATION_REQUIRED'});
  assert.equal(readCount(),n+(+allowed));
 }
 await verify(html({price:'<b data-quote=p1>1 290</b> Kč',units:'<b data-turn=A2>4 ks</b>',
  note:'<i aria-busy=true></i>',more:'<aside data-turn=A1>unrelated</aside>'}),true);
 await verify(html({price:'<span aria-busy=true>1 290 Kč</span>'}),false,busy);
 await page.locator('.price span').evaluate(n=>n.setAttribute('aria-busy','false'));
 assert.equal((await c.readProductOffer(1,plan.steps[0].args)).verification.comparable,true);
 await verify(html().replace('>Praha<','><em aria-label="Brno">Praha</em><'),false,'offer-field-label-conflict');
});

test('Stock vetoes follow open shadow text, distributed slots and boxless icons without crossing records',disposable,async t=>{
 const {verify}=await storefront(t);
 for(const note of ['Není skladem','<span role=img aria-label="Není skladem" style="display:contents">×</span>','<span aria-hidden=true>Není skladem</span>']){
  await verify(html({note}),false);
  await verify(html({note:'<x-veto>'+note+'</x-veto>'}),false,undefined,
   ()=>document.querySelector('x-veto').attachShadow({mode:'open'}).innerHTML='<slot></slot>');
  await verify(html({note:'<i hidden>'+note+'</i>'}),true);
 }
 await verify(html({note:'<x-veto></x-veto>'}),false,undefined,
  ()=>document.querySelector('x-veto').attachShadow({mode:'open'}).innerHTML='<span>Není skladem</span>');
 await verify(html({note:'<x-veto>Není skladem</x-veto>'}),true,undefined,
  ()=>document.querySelector('x-veto').attachShadow({mode:'open'}).innerHTML='<span>OK</span>');
 await verify(html({note:'<aside class=stock>Není skladem</aside>',extra:'<i>Není skladem</i>'}),true);
 await verify(html({note:'Není skladem u dodavatele, na prodejně 4 ks k vyzvednutí ihned'}),true);
 await verify(html({note:'Není skladem u dodavatele, na prodejně 1 ks k vyzvednutí ihned'}),false);
});

test('An amount labelled as a basket total in markup stays distinct from a product price',disposable,async t=>{
 const {verify}=await storefront(t);
 for(const [tag,blocked] of [
  ['class="price basket-total"',true],['class=price data-testid="cart_amount"',true],
  ['class="price kosik-sum"',true],['class="price basket-product"',false],
  ['class=price data-testid="product-price"',false],['class="price postcard-total"',false]
 ]){
  await verify(html({price:amount}).replace('class=price',tag),!blocked,blocked?'qualified-price-basket':null);
 }
});

test('Pickup restrictions and basket sums block the dependent read across market languages, independent delivery stays eligible',disposable,async t=>{
 const {verify}=await storefront(t);
 for(const [now,deferred,total] of [
  ['Osobní odběr nelze','Zítra k odběru','Za celou objednávku'],
  ['Osobný odber nie je možný','Osobný odber až zajtra','Celková cena objednávky'],
  ['Abholung nicht möglich','Abholung erst morgen','Warenkorbsumme'],
  ['Odbiór osobisty niedostępny','Odbiór dopiero jutro','Suma koszyka'],
  ['Retrait en magasin impossible','Retrait demain','Total du panier'],
  ['Pickup unavailable','In-store pickup tomorrow','Total for your entire basket'],
  ['Pickup not available','Pickup only tomorrow','Subtotal for all items']
 ]){
  await verify(html({note:now}),false);
  await verify(html({note:deferred}),false);
  await verify(html({price:total+': '+amount}),false,'qualified-price-basket');
 }
 for(const note of ['Tomorrow collection','Zajtra na vyzdvihnutie','Retrait après-demain']){
  await verify(html({note}),false);
 }
 for(const note of ['Pickup subject to confirmation','Osobní odběr na dotaz','Po potvrdení osobný odber','Abholung auf Anfrage','Odbiór do potwierdzenia','Retrait à confirmer']){
  const offer=await verify(html({note}),false);
  assert.equal(offer.fields.find(f=>f.kind==='branch-stock').pickupRestriction,'conditional',note);
 }
 for(const note of ['Delivery subject to confirmation','Doprava na dotaz','Delivery tomorrow','Doručení zítra','Versand erst morgen','Dostawa jutro','Livraison demain']){
  await verify(html({note}),true);
 }
});

test('Eligibility is distinct from a price waiver and a second applicable condition survives it',disposable,async t=>{
 const {verify}=await storefront(t);
 for(const [condition,waiver] of [
  ['Členství je povinné','Bez věrnostní karty'],['Len pre držiteľov karty','Bez vernostnej karty'],
  ['Exclusive to members','Membership is optional'],['Loyalty card required','Without a loyalty card'],
  ['Carte de fidélité obligatoire','Sans carte de fidélité'],['Tylko dla członków','Członkostwo nie jest wymagane'],
  ['Nur mit Kundenkarte','Keine Mitgliedschaft erforderlich'],['Nur für Karteninhaber','Auch ohne Kundenkarte'],
  ['Members’ price with loyalty card','Loyalty card not needed'],['S členskou kartou','Bez členské karty']
 ]){
  await verify(html({price:condition+' '+amount}),false,'qualified-price-conditional');
  await verify(html({price:waiver+' '+amount}),true);
  await verify(html({price:waiver+' · Members only '+amount}),false,'qualified-price-conditional');
 }
});

test('Pickup dates, basket wording and membership waivers keep their own scope',disposable,async t=>{
 const {verify}=await storefront(t);
 for(const note of ['Vyzvednout až za 2 dny','Osobní odběr po naskladnění','Osobní odběr až od pondělí',
   'Tovar možno vyzdvihnúť až zajtra','Abholung frühestens übermorgen','Abholung nur nach Bestätigung',
   'Odbiór za 2 dni','Retrait dans deux jours','Collect in 48 hours','Pickup next business day',
   'Collection by arrangement only','Pickup temporarily suspended']){
  await verify(html({note}),false);
 }
 for(const note of ['Doručení kurýrem až zítra','Home delivery next business day','Delivery in 48 hours','Doprava po naskladnění'])
  await verify(html({note}),true);
 for(const total of ['Celková suma objednávky','Łącznie za zamówienie','Summe für alle Artikel','Total de votre commande'])
  await verify(html({price:total+': '+amount}),false,'qualified-price-basket');
 for(const condition of ['Only with our store card','Cardholders only','Cena dla posiadaczy karty','Kundenkartenpreis',
   'Réservé aux détenteurs de la carte','Not available without a loyalty card','Nelze koupit bez věrnostní karty'])
  await verify(html({price:condition+' '+amount}),false,'qualified-price-conditional');
 for(const waiver of ['No membership is required','Členství v klubu není nutné','Věrnostní karta není vyžadována',
   'Karta lojalnościowa nie jest wymagana','Aucune carte de fidélité requise']){
  await verify(html({price:waiver+' '+amount}),true);
  await verify(html({price:waiver+' · Club members only '+amount}),false);
 }
});

test('Time, payment and registration clauses must qualify the correct service and amount',disposable,async t=>{
 const {verify}=await storefront(t);
 for(const [pickupLabel,deliveryLabel] of [
  ['Abholung erst am nächsten Arbeitstag','Lieferung erst am nächsten Arbeitstag'],
  ['Click and collect from next Thursday','Shipping from next Thursday'],
  ['Odbiór osobisty dopiero od jutra','Dostawa dopiero od jutra'],
  ['Retrait en magasin à partir de demain','Livraison à partir de demain']
 ]){
  await verify(html({note:pickupLabel}),false);
  await verify(html({note:deliveryLabel}),true);
 }
 for(const waiver of [
  'Členstvo v klube nie je povinné','Non-members and members pay the same price',
  'No need for a loyalty card','Rewards card is not necessary','Pas besoin de carte de fidélité'
 ]){
  await verify(html({price:waiver+' '+amount}),true);
  await verify(html({price:waiver+' · NuR für registrierte Kunden '+amount}),false,'qualified-price-conditional');
 }
 for(const label of ['Do zapłaty za całe zamówienie','Kwota do zapłaty za zamówienie'])
  await verify(html({price:label+' '+amount}),false,'qualified-price-basket');
 for(const label of ['Item price before shipping','Product price before delivery']){
  const result=await verify(html({price:label+' '+amount}),true);
  assert.equal(result.fields.find(f=>f.kind==='current-price').shipping,'additional');
  await verify(html({price:label+' · Shipping fee '+amount}),false,'qualified-price-shipping');
 }
});

test('A rate per piece needs a matching unit even for one product in a basket',disposable,async t=>{
 // The unit cases need independent stores, not concurrent browser trees.
 // Keep the registered after hook as a fallback on assertion or launch failure.
 const prices=['Cena za kus','Cena za 1 ks','Price per item','Cena za 1 kus','Einzelpreis','Prix unitaire','Cena jednostkowa']
  .map(type=>type+' '+amount);
 const plain=await storefront(t);
 for(const price of prices)await plain.verify(html({price}),false,'qualified-price-unit');
 await plain.page.context().browser().close();
 const pieces=await storefront(t,'1 ks');
 for(const price of prices)await pieces.verify(html({price,more:'<span class=basis>1 ks</span>'}),true);
 for(const n of [1,3]){
  await pieces.verify(html({price:'Total de votre commande: '+amount,more:'<span class=basis>1 ks</span><p>'+n+' ks</p>'}),false,'qualified-price-basket');
 }
 await pieces.page.context().browser().close();
 const other=await storefront(t,'100 g');
 for(const price of prices)await other.verify(html({price,more:'<span class=basis>100 g</span>'}),false,'qualified-price-unit');
});

test('A qualifier after the amount still governs that offer and cannot cancel other requirements',disposable,async t=>{
 const {verify}=await storefront(t);
 for(const label of ['Spolu za celý nákup','Łącznie za wszystkie zakupy','Razem za zakupy','Súčet za nákup'])
  await verify(html({price:amount+' — '+label}),false,'qualified-price-basket');
 for(const label of ['Membership isn’t mandatory',"Store card isn't required",'Club membership is not needed']){
  await verify(html({price:amount+' · '+label}),true);
  await verify(html({price:amount+' · '+label+' · Mit Karte zum Sonderpreis'}),false,'qualified-price-conditional');
 }
 for(const label of ['Bezahlung mit Karte möglich','S kartou je možné platit','S kartou můžete zaplatit na prodejně']){
  await verify(html({price:amount+' · '+label}),true);
  await verify(html({price:amount+' · '+label+' · Jen s kartou'}),false,'qualified-price-conditional');
 }
 await verify(html({price:amount+' · Pouze s kartou lze zaplatit'}),false,'qualified-price-conditional');
 for(const rate of ['za měsíc','je Monat','per mo','par mois','/mesiac','/mesač.'])
  await verify(html({price:amount+' '+rate}),false,'qualified-price-financing');
 await verify(html({price:amount+' · Běžná cena zboží'}),false,'qualified-price-former');
 await verify(html({price:amount+' · Prodejní cena zboží'}),true);
 await verify(html({note:'Collection starting next Monday'}),false);
 await verify(html({note:'Delivery starting next Monday'}),true);
});

test('An exhausted field budget is an incomplete measurement and never a missing SKU conclusion',disposable,async t=>{
 const {verify,page}=await storefront(t);
 const markup=html().replace('>A42<','>'+'<i></i>'.repeat(280)+'A42<');
 const limited=await verify(markup,false);
 assert.equal(await page.locator('.sku').textContent(),'A42');
 assert.equal(limited.fields.find(f=>f.kind==='sku').state,'field-source-limit');
 assert.ok(limited.verification.blockers.includes('sku-unverified'));
 assert.ok(limited.nextStep.limitedFields.some(f=>f.kind==='sku'&&f.state==='field-source-limit'));
 assert.match(limited.nextStep.reason,/narrow/i);
 const absent=await verify(html().replace('class=sku','class=other'),false,'sku-missing');
 assert.ok(!absent.nextStep.limitedFields);
 const timed=await verify(html(),false,null,()=>{
  let t=performance.now();
  Object.defineProperty(performance,'now',{value:()=>t+=60,configurable:true});
 });
 assert.ok(timed.nextStep.limitedFields.some(f=>f.reason==='time'));
 assert.ok(timed.nextStep.limitedFields.some(f=>f.kind==='branch-stock'&&f.limitStage==='stock-markup'&&f.reason==='time'));
 assert.equal(timed.fields.find(f=>f.kind==='branch-stock').stockSourceHint,'incomplete');
 await page.evaluate(()=>{delete performance.now;});
 await verify(html(),true);
});

test('A denied benefit is not a waiver, symmetric alternatives apply to that clause only',disposable,async t=>{
  const {verify}=await storefront(t);
  for(const label of ['S klubovou kartou i bez ní','Z kartą lub bez karty','With or without a member card',
    'S kartou aj bez nej','Mit und ohne Kundenkarte','Avec ou sans carte de fidélité']){
    await verify(html({price:amount+' · '+label}),true);
    await verify(html({price:amount+' · '+label+' · Merchants club members only'}),false,'qualified-price-conditional');
  }
  for(const label of ['Bez karty tuto cenu nezískáte','Bez karty túto cenu nezískate','Without your member card this discount does not apply',
    'Ohne Kundenkarte gilt der Preis nicht','Bez karty nie skorzystasz z rabatu','Tarif non valable sans carte de fidélité',
    'Reserved for loyalty members','Len pre držiteľa vernostnej karty']){
    await verify(html({price:amount+' · '+label}),false,'qualified-price-conditional');
  }
});

test('Total payable and conditional pickup attach to their nouns in either order',disposable,async t=>{
  const {verify}=await storefront(t);
  for(const label of ['Konečná částka objednávky','Výsledná suma objednávky','Total payable for the order','Gesamtsumme der Bestellung']){
    await verify(html({price:amount+' · '+label}),false,'qualified-price-basket');
    await verify(html({price:label+' '+amount}),false,'qualified-price-basket');
  }
  for(const label of ['Vyčkejte na potvrzení prodejny před vyzvednutím','Pickup begins tomorrow at noon',
    'Abholbereit in zwei Werktagen','Retrait après confirmation de la commande']){
    await verify(html({note:label}),false);
  }
  for(const label of ['Vyčkejte na potvrzení dopravce před doručením','Delivery begins tomorrow at noon',
    'Lieferung in zwei Werktagen','Envoi après confirmation de la commande'])await verify(html({note:label}),true);
});

test('Inflected pickup promises and whole-basket totals stay distinct from delivery and individual goods',disposable,async t=>{
  const {verify}=await storefront(t);
  for (const [collect,ship] of [
    ['Vyzvednutí bude možné zítra','Doručení bude možné zítra'],
    ['Vyzdvihnite si až zajtra','Kuriér príde až zajtra'],
    ['Dnes sa nedá vyzdvihnúť','Dnes sa nedá doručiť'],
    ['Pick your order up tomorrow','Get your order delivered tomorrow'],
    ['Warenabholung ab übermorgen','Warenlieferung ab übermorgen']
  ]) {
    await verify(html({note:collect}),false);
    await verify(html({note:ship}),true);
  }
  for (const [basket,product] of [
    ['Cena celého nákupu','Cena celého výrobku'],
    ['Hodnota celého košíka','Hodnota tohto výrobku'],
    ['Łącznie za wszystkie produkty','Cena za ten produkt']
  ]) {
    await verify(html({price:basket+' '+amount}),false,'qualified-price-basket');
    await verify(html({price:product+' '+amount}),true);
  }
});

test('Personal eligibility requirements and explicit waivers keep their own scope',disposable,async t=>{
  const {verify}=await storefront(t);
  for (const [required,free] of [
    ['Pouze s vaší klubovou kartou','Klubovou kartu nepotřebujete'],
    ['Iba s našou zákazníckou kartou','Členstvo v klube nie je nutné'],
    ['You need to be a club member','You do not need to be a member'],
    ['Du musst Mitglied sein','Du brauchst keine Treuekarte'],
    ['Musisz być członkiem programu','Nie potrzebujesz karty klubowej'],
    ['Musisz być członkiem programu','Nie musisz być członkiem klubu'],
    ['Trzeba być członkiem klubu','Nie trzeba być członkiem klubu'],
    ['Musicie być członkami programu','Nie musicie być członkami programu'],
    ['You need to be an active member','You do not need to be an active member'],
    ['You must be a registered member','No need to be a registered member'],
    ['Il faut être membre','Sans obligation d’adhésion']
  ]) {
    await verify(html({price:amount+' · '+required}),false,'qualified-price-conditional');
    await verify(html({price:amount+' · '+free}),true);
    await verify(html({price:amount+' · '+free+' · '+required}),false,'qualified-price-conditional');
  }
  await verify(html({price:amount+' · Nie musisz być członkiem klubu · Wyłącznie dla członków innego klubu'}),false,'qualified-price-conditional');
  await verify(html({price:amount+' · You are not required to be a club member · Prime members only'}),false,'qualified-price-conditional');
  await verify(html({price:amount+" · You mustn't be a member"}),false,'qualified-price-conditional');
  await verify(html({price:amount+' · Hotově nebo kartou'}),true);
  await verify(html({price:amount+' · Kartou nebo hotově · Příplatek'}),false,'qualified-price-fee');
});

test('Unfinished stock context differs from unavailable stock and a busy unrelated sibling',disposable,async t=>{
 const {verify,page}=await storefront(t);
 const sibling='<span class=other aria-busy=true></span>';
 await verify(html({note:sibling}),true);
 const conflict=await verify(html({note:'Není skladem'}),false,'branch-stock-source-conflict');
 assert.equal(conflict.nextStep.limitedFields,undefined);
 await verify(html({note:'<i role=img aria-label="info">i</i>'.repeat(32)}),true);
 for(const [note,reason,inject] of [
  ['<i></i>'.repeat(280),'nodes'],
  ['x'.repeat(8193),'code-units'],
  ['<i role=img aria-label="info">i</i>'.repeat(33),'icons'],
  [sibling,'time',()=>{
   const style=window.getComputedStyle;
   let clock=0;
   Object.defineProperty(performance,'now',{configurable:true,value:()=>clock});
   window.getComputedStyle=function(el,...args){
    if(el.classList?.contains('note'))clock+=51;
    return style.call(this,el,...args);
   };
   window.restoreSample=()=>{window.getComputedStyle=style;delete performance.now;};
  }]
 ]){
  const sample=await verify(html({note}),false,'minimum-stock-unverified',inject);
  if(inject)await page.evaluate(()=>{window.restoreSample();delete window.restoreSample;});
  const stock=sample.fields.find(row=>row.kind==='branch-stock');
  assert.equal(stock.state,'field-source-limit');
  assert.equal(stock.limitStage,'stock-context');
  assert.equal(stock.reason,reason);
  assert.ok(sample.nextStep.limitedFields.some(r=>r.limitStage==='stock-context'&&r.reason===reason));
  assert.ok(!sample.verification.blockers.includes('branch-stock-source-conflict'));
 }
 await verify(html({note:sibling}),true);
});

test('A later offer gap blocks dispatch without claiming a price change',disposable,async t=>{
  const {c,page,set,plan,readCount}=await storefront(t);
  const read=c.readProductOffer.bind(c);
  const run=(runId,more={})=>c.runWorkflow(1,{runId,persist:true,plan,...more});
 const late=()=>page.evaluate(()=>{
  let t=performance.now();
  Object.defineProperty(performance,'now',{configurable:true,value:()=>t+=65});
 });
 const reset=()=>page.evaluate(()=>{delete performance.now;});
 const sibling='<span class=other aria-busy=true></span>';
 await set(html({note:sibling}));
 await late();
 const early=await run('limited-'+randomUUID()).finally(reset);
 assert.deepEqual(early.steps[0].stepDiagnostic?.sourceLimits,['time']);
 assert.equal(early.steps[1].status,'skipped-dependency');
 assert.equal(readCount(),0);
 const invalid=['time','wrong-code','time','not a label',null,{reason:'nodes'}];
 Object.defineProperty(invalid,invalid.length,{get(){throw new Error('do not read an accessor');}});
 const project=sourceLimits=>workflowObservationReceipt076({stepDiagnostic:{phase:'offer',state:'needs-evidence',sourceLimits}}).stepDiagnostic;
 assert.deepEqual(project(invalid).sourceLimits,['time']);
 assert.equal(project(['other','https://invalid.test/?user=1']).sourceLimits,undefined);
 const projectError=reason=>mcpErrorResult({code:'BATCH_OFFER_INVALIDATION_REQUIRED',
  offerRecheck:{reason,privateField:'secret',sourceLimits:invalid,blockers:['sku-unverified','never include this']}}).offerRecheck;
 assert.equal(projectError('unknown'),undefined);
 assert.deepEqual(projectError('current-unverified'),{reason:'current-unverified',blockers:['sku-unverified'],sourceLimits:['time']});
  for(const [operation,reason,code] of [
    ['limit','current-unverified','sku-unverified'],['busy','current-unverified','offer-update-in-progress'],
  ['late','current-unverified','sku-unverified'],['change','offer-changed'],['clean',null]
  ]){
    const runId='second-'+randomUUID(),n=readCount();
  await set(html({note:sibling}));
    let reads=0;
    c.readProductOffer=async(...args)=>{
   if(operation==='late'&&reads===1)await late();
      if(++reads===2)await page.evaluate(operation=>{
        if(operation==='limit')document.querySelector('.sku').append(...Array.from({length:280},()=>document.createElement('i')));
        if(operation==='busy')document.querySelector('.price').setAttribute('aria-busy','true');
        if(operation==='change')document.querySelector('.price').textContent='1 399 Kč';
      },operation);
      return read(...args);
    };
    const result=await run(runId),step=result.steps[1];
    assert.equal(reads,2);
    assert.equal(readCount(),n+Number(!reason));
    if(!reason){assert.equal(result.status,'completed');continue;}
    assert.equal(result.status,'partial');
    assert.equal(step.errorCode,'BATCH_OFFER_INVALIDATION_REQUIRED');
    assert.equal(step.stepDiagnostic?.phase,'offer');
    assert.equal(step.stepDiagnostic.reason,reason);
    if(code)assert.ok(step.stepDiagnostic.blockers.includes(code));
  const limits=operation==='late'?['time']:operation==='limit'?['nodes']:undefined;
  assert.deepEqual(step.stepDiagnostic.sourceLimits,limits);
  assert.deepEqual(workflowObservationReceipt076(step).stepDiagnostic.sourceLimits,limits);
  await assert.rejects(run(runId,{resume:true}),e=>{
   assert.equal(e.code,'BATCH_OFFER_INVALIDATION_REQUIRED');
   assert.equal(e.offerRecheck?.reason,reason);
   if(code)assert.ok(e.offerRecheck.blockers.includes(code));
   assert.deepEqual(e.offerRecheck.sourceLimits,limits);
   assert.deepEqual(mcpErrorResult(e).offerRecheck,e.offerRecheck);
   if(reason==='current-unverified')assert.ok(e.message.includes('could not be verified'));
   return true;
  });
  if(operation==='late')await reset();
    assert.equal(readCount(),n);
    await set(html());
    assert.equal((await run(runId,{resume:true})).status,'completed');
    assert.equal(readCount(),n+1);
  }
});

// Real browser snapshots and workflow dispatch. Inject only the timing gap
// or a field replacement between the two native passes.
async function adjacentOffer(t){
 const {c,page,set}=await fixture(t);
 const render=m=>set('<article id="offer"><span class="sku">A-42</span><span class="iso">EUR</span>'+
  '<span class="price" role="img" aria-label="8,90 €"><span class="major">8</span>,<span class="minor">90</span><span class="unit"> €</span></span>'+
  '<span class="label">'+m+'</span><p class="witness">consumer read</p></article>');
 const args=source=>({selector:'#offer',fields:[{kind:'sku',selector:'.sku'},{kind:'currency-code',selector:'.iso'},
  {kind:'current-price',selector:'.price',source,...(source==='price-parts'?{parts:{major:'.major',minor:'.minor',currency:'.unit'}}:{})}],
  priceLocale:'de-DE',verifyOffer:{expected:{sku:'A-42'},currencyCode:'EUR'}});
 let observed,calls=0;
 const read=c.readPage.bind(c),offer=c.readProductOffer.bind(c);
 c.readPage=async(...p)=>{calls++;return read(...p);};
 c.readProductOffer=async(...p)=>observed=await offer(...p);
 const evaluate=page.evaluate.bind(page);
 let pass=0,mode;
 page.evaluate=async(fn,arg)=>{
  if(arg?.selector!=='#offer'||!arg?.verifyOffer)return evaluate(fn,arg);
  await evaluate(([mode,index])=>{
   if(mode==='change'&&index===1)document.querySelector('.sku').textContent='UNRELATED';
   // Charge the visit to the price qualifier itself. A clock delay before an
   // independent node is visited must not change its own remaining duration.
   if(mode==='limit'){
    let clock=0;
    const native=window.getComputedStyle;
    window.revert=()=>{window.getComputedStyle=native;};
    window.getComputedStyle=function(el,...others){
     if(el?.classList?.contains('label'))clock+=51;
     return native.call(this,el,...others);
    };
    Object.defineProperty(performance,'now',{value:()=>clock,configurable:true});
   }
   if((mode==='after'&&index===1)||(mode==='before'&&index===0)){
    let n=0;
    Object.defineProperty(performance,'now',{value:()=>n++?50:0,configurable:true});
   }
  },[mode,pass++]);
  try{return await evaluate(fn,arg);}
  finally{await evaluate(()=>{delete performance.now;window.revert?.();delete window.revert;});}
 };
 return async function probe(source,label,expect,split=''){
  await render(label);
  pass=0;mode=split;calls=0;observed=null;
  const r=await c.runWorkflow(1,{runId:'adjacent-'+randomUUID(),sourcePolicy:'document',acceptPartialSteps:['offer'],
   plan:{preset:'read',steps:[{id:'offer',kind:'read',method:'readProductOffer',args:args(source)},
    {id:'follow',kind:'read',method:'readPage',dependsOn:['offer'],args:{selector:'.witness'}}]}});
  assert.equal(observed.verification.comparable,expect,JSON.stringify({source,split,label:label.slice(0,35),calls,state:observed.state}));
  assert.equal(calls,Number(expect));
  assert.equal(r.steps[1].status,expect?'completed':'skipped-dependency');
  return observed;
 };
}
test('An unreadable neighboring price qualifier cannot authorize the next step',disposable,async t=>{
 const probe=await adjacentOffer(t);
 for(const source of ['rendered-text','native-aria','price-parts']){
  for(const [text,mode]of [['<span>Members only</span>','limit'],['A '.repeat(130)+' Members only'],['a'.repeat(540)+' Members only'],['<i></i>'.repeat(280)+' Members only']]){
   const gap=await probe(source,text,false,mode);
   assert.ok(gap.nextStep?.limitedFields?.some(f=>f.kind==='current-price'&&f.limitStage==='adjacent-price'&&(!mode||f.reason==='time')),JSON.stringify({source,mode,gap:gap.nextStep?.limitedFields}));
   assert.ok(!JSON.stringify(gap).includes('Members only'));
  }
  const ordinary=await probe(source,'Members only',false);
  assert.ok(ordinary.verification.blockers.includes('qualified-price-conditional'));
  for(const allowed of ['<span hidden>Members only</span>','No membership required','Standard price']){
   const valid=await probe(source,allowed,true);
   assert.equal(valid.prices['current-price'].values[0].amount,'8.90');
  }
 }
});
test('Native price comparison separates a budget gap on either side from a changed source',disposable,async t=>{
 const probe=await adjacentOffer(t);
 for(const side of ['before','after']){
  const gap=await probe('native-aria','Standard price',false,side);
  assert.equal(gap.state,'source-unverified');
  assert.equal(gap.nativeComparison.reason,'field-read-limit');
  assert.ok(gap.nextStep.limitedFields.some(x=>x.phase===side&&x.kind==='sku'&&x.reason==='time'));
  assert.ok(gap.verification.blockers.includes('sku-unverified'));
  assert.ok(!gap.verification.blockers.includes('sku-missing'));
 }
 const changed=await probe('native-aria','Standard price',false,'change');
 assert.equal(changed.state,'source-changed');
 assert.equal(changed.nativeComparison.reason,'observations-differ');
 assert.deepEqual(changed.nativeComparison.changedFields,[{index:0,kind:'sku'}]);
 assert.equal(changed.verification.checks.find(f=>f.kind==='sku').state,'unverified');
 assert.ok(!JSON.stringify(changed).includes('UNRELATED'));
 await probe('native-aria','Standard price',true);
});
