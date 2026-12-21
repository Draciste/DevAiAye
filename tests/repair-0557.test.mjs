import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { BrowserAccess } from '../tools/browser-access.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));

const disposable={skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:60000};
async function setup(t){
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
 const context={URL,Buffer,setTimeout,clearTimeout,performance,readTrustedTarget:()=>client.identity()};
 client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext(`(async target=>{${code}})`,context)(page)));
 const address='https://observation.invalid/fixture';
 await page.route(address,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><main></main>'}));
 await page.goto(address);

 client.effect=async(_tab,{code},_a,_b,{checkActionResult,admissionGuard}={})=>{
  admissionGuard?.();
  const action=await runInNewContext('('+code+')',context)(page);
  checkActionResult?.(action);return {result:action,operation:{state:'confirmed'}};
 };

 client.effectIdentity=async()=>{const v=await client.identity();return {...v,observation:v};};
 return {page,client,set:html=>page.evaluate(html=>{document.body.innerHTML=html;},html)};
}

import {randomUUID} from 'node:crypto';
test('guard the current stroke and the caret across focus changes including insertText',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 for(const [value,event,prefix] of [['abc','keydown','a'],['čř','beforeinput',''],['a🐈b','beforeinput','a'],['e\u0301','beforeinput','e'],['abc','caret','a'],['ačř🐈','none','']]){
  await set('<input id=x><input id=y>');
  await page.evaluate(([event,prefix])=>x.addEventListener(event==='caret'?'keyup':event,()=>{
   if(x.value===prefix)event==='caret'?x.setSelectionRange(0,0):y.focus();
  }),[event,prefix]);
  const act=()=>c.actOn(1,{timeoutMs:3000,kind:'fill',selector:'#x',value,keyDelayMs:30,postcondition:{selector:'#x',value}});
  if(event==='none')await act();else await assert.rejects(act(),{code:'ACTION_FIELD_UNCONFIRMED'});
  assert.deepEqual(await page.evaluate(()=>[x.value,y.value]),[event==='none'?value:prefix,''],event);
 }
});

test('disabled select has no dispatch while a first legend and a brief lock can succeed',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 for(const kind of ['group','option','fieldset','legend','soon']){
  const s='<select><option value=a>--</option><optgroup '+(kind==='group'?'disabled':'')+'><option value=b '+(['option','soon'].includes(kind)?'disabled':'')+'>Blue</option></optgroup></select>';
  await set((kind==='legend'?'<fieldset disabled><legend>'+s+'</legend></fieldset>':kind==='fieldset'?'<fieldset disabled>'+s+'</fieldset>':s)+'<output></output>');
  await page.evaluate(kind=>{window.events=0;const el=document.querySelector('select');el.onchange=()=>{events++;document.querySelector('output').textContent='Saved'};if(kind==='soon')setTimeout(()=>{el.options[1].disabled=false},350)},kind);
  const act=()=>c.actOn(1,{kind:'select',timeoutMs:1800,selector:'select',by:'value',value:'b',postcondition:{selector:'output',text:'Saved'}});
  const ok=['legend','soon'].includes(kind);
  if(ok)await act();else await assert.rejects(act(),{code:kind==='fieldset'?'ACTION_PREFLIGHT_FAILED':'ACTION_FIELD_BLOCKED',effectUnknown:false});
  assert.equal(await page.evaluate(()=>events),Number(ok),kind);
 }
});

test('virtual end and rows share a paint check and retain a separate DOM mode',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 for(const style of ['clip-path:inset(100%)','filter:opacity(0)','mask-image:linear-gradient(transparent,transparent)','height:0;overflow:hidden','']){
  await set('<div id=ls style="height:160px;overflow:auto"><div class=line data-k=one>One</div><div style="'+style+'"><div class=line data-k=two>Two</div><div id=end>End</div></div></div>');
  await page.evaluate(()=>{window.mv=5});
  for(const mode of ['visible','dom']){
   const {result:r}=await c.traverseVirtualList(1,{containerSelector:'#ls',rowSelector:'.line',idAttribute:'data-k',versionPath:['mv'],expectedVersion:5,expectedDocument:(await c.identity()).document,acknowledgeScroll:true,endSelector:'#end',rowMode:mode,endMarkerMode:mode,maxWindows:5,settleMs:60,timeoutMs:2600});
   const all=!style||mode==='dom';
   assert.equal(r.complete,all,style+' '+mode);assert.equal(r.rows.length,all?2:1,style);
  }
 }
});
test('painted digits, stock qualifiers and secondary totals gate the actual downstream call',disposable,async t=>{
 const {client:c,set}=await setup(t);
 const spec={selector:'article',offerOwnerSelector:'article',stockRecordSelector:'.stock',priceLocale:'cs-CZ',fields:[{kind:'sku',selector:'.sku'},{kind:'variant',selector:'.variant',source:'checked-radio'},{kind:'current-price',selector:'.price'},{kind:'branch',selector:'.branch'},{kind:'branch-stock',selector:'.count'},{kind:'stock-source',selector:'.source'},{kind:'stock-variant',selector:'.size'}],verifyOffer:{currencyCode:'CZK',expected:{sku:'A42',variant:'L',branch:'Praha','stock-source':'Prodejna'},minimumStock:{kind:'branch-stock',units:3}}};
 const orig=c.readPage.bind(c);let actual=0;c.readPage=async(...args)=>{if(args[1]?.selector==='#w')actual++;return orig(...args)};
const render=(price="1 290 Kč",qty="4 ks",more="",css="")=>'<style>.price{font:22px Arial} .other{margin-top:70px}'+css+'</style><article lang="cs-CZ"><div class=price>'+price+'</div><div class=other><span class=sku>A42</span><input type=radio class=variant checked value=L><div class=stock><span class=branch>Praha</span> <span class=source>Prodejna</span> <span class=size>L</span> <span class=count>'+qty+'</span> '+more+'</div></div></article><p id=w>Next</p>';
 for(const [price,qty,more,css,expected] of [
  ...['Zbývá jen 1 kus','Jen 1 ks','Zostáva už len 2 ks','1 ks ihned skladem','Only two left','Prodejna 2 ks',
   'Disponible : 1','0 szt. dostępnych','Nur noch 2 Stück','Dodání do týdne','Reserved: 10','Reserved: 0.5',
   'Zbývá pouze 3 ks','Il ne reste que 1 exemplaire'].map(m=>[,,m,,0]),
  ...['Zbývá jen 4 ks','4 ks skladem','Reserved: 0','0 reserved','Rezervace 0 ks'].map(m=>[,,m,,1]),
  ...['Po použití kódu','Promo code required','Nejlevněji za 30 dní','Prix précédent','Výše úvěru','Ušetřili jste','Cena od'].map(m=>[m+' 1 290 Kč',,,,0]),
  ['<span aria-label="Ušetřeno">1 290 Kč</span>',,,,0],['<span aria-label="Cena">1 290 Kč</span>',,,,1],
  ...['+ 1 290 Kč','1 290 Kč·kg⁻¹','1 290 Kč/kg','1 290 Kč kg^-1'].map(m=>[m,,,,0]),
  ...['opacity:.001','color:white;background:white','filter:opacity(0.5%)'].map(m=>[,,,'.price{'+m+'}',0]),
  [,,,'.price{position:relative}.price::after{content:"";position:absolute;inset:0;background:white}',0],
  [,,,'.price{background:black;color:white}',1],
  ['1 290 Kč',,,'.price{width:804px;clip-path:inset(100%)}',0],
  ['1 290 Kč',,,'.price{height:2px;overflow:hidden}',0],
  ['1 290 Kč',,,'.price{-webkit-text-fill-color:transparent}',0],
  ['1 290 Kč',,,'.price{mask-image:linear-gradient(white,black)}',1],
  ['1 290 Kč',,,'.price{mask-image:linear-gradient(black,black),linear-gradient(black,black)}',1],
  ['1 290 Kč',,,'.price{mask-image:linear-gradient(black,black,black)}',1],
  ['1 290 Kč',,,'.price{color:transparent;-webkit-text-fill-color:black}',1],
  ['1 290 Kč','<del>4 ks</del>',,,0],
  ...['Volné kusy: 0','Only 1 available','0 ks ihned k odběru','Available tomorrow'].map(m=>[,,m,,0]),
  [,, '0 ks rezervováno',,1],['Cena s DPH 1 290 Kč',,,,1],
  ...['Mezisoučet','Stav košíku','Obsah košíku','Pojištění','S poukazem','Bag subtotal','App only','Lowest price in 30 days','Niedrigster Preis der letzten 30 Tage'].map(m=>[m+' 1 290 Kč',,,,0])
 ]){
  await set(render(price,qty,more,css));actual=0;
  await c.runWorkflow(1,{runId:'iq-'+randomUUID(),sourcePolicy:'document',plan:{preset:'read',steps:[
   {id:'p',kind:'read',method:'readProductOffer',args:spec},{id:'downstream',kind:'read',method:'readPage',dependsOn:['p'],args:{selector:'#w',collectControls:false}}
  ]}});
  assert.equal(actual,expected,JSON.stringify([price,qty,more,css]));
 }
});

import {priceCandidates} from '../tools/offer-money.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';
import {createResultDelivery} from '../tools/result-delivery049.mjs';
import {assessBrowserEvidence} from '../tools/evidence059.mjs';
import {closureEvidence070} from '../tools/owned-lifecycle070.mjs';

test('named minor units keep their currency and whole phrase or block comparison',()=>{
 for(const [text,amount]of [['0 Kč 99 hal','0.99'],['12 Kč 50 haléřů','12.50'],['0 € 99 Cent','0.99'],['12 GBP 50 pence','12.50'],['12 USD 5 cents','12.05'],['12 zł 12 gr','12.12']]){
  const r=priceCandidates({state:'observed',text},'cs-CZ');
  assert.equal(r.unresolved,false,text);assert.equal(r.candidates.length,1,text);
  assert.equal(r.candidates[0].amount,amount,text);assert.equal(r.candidates[0].raw,text);
 }
 for(const text of ['12 Kč 110 haléřů','12 Kč 12 cents','12,40 Kč 20 hal','0 Kč -50 hal'])
  assert.equal(priceCandidates({state:'observed',text},'cs-CZ').unresolved,true,text);
 assert.equal(priceCandidates({state:'observed',text:'12 Kč (balení 50 ks)'},'cs-CZ').candidates[0].amount,'12');
});

test('split prices accept fractional padding without releasing contradictory labels',disposable,async t=>{
 const {client:c,set}=await setup(t);
 for(const [maj,min,label,valid]of [['120','00','120',true],['269','90','269.9',true],['269','90','269.90',true],['269','90','999',false]]){
  await set('<article><span class=price aria-label="'+label+' Kč"><span aria-hidden="true">'+maj+'<span><sup>'+min+'</sup></span> Kč</span></span></article>');
  const x=await c.readProductOffer(1,{selector:'article',priceLocale:'cs-CZ',fields:[{kind:'current-price',selector:'.price'}]});
  const values=x.prices['current-price'].values;
  assert.equal(values.length,Number(valid),label);
  if(valid)assert.equal(values[0].amount,maj+'.'+min);
 }
});

test('literal waiting and rendered equality differ without replaying a click',disposable,async t=>{
 const {client:c,page,set}=await setup(t);
 for(const [text,style,ok]of [[' Saved ','',true],[' Saved ','white-space:pre',false],['Not Saved','',false],['\u00a0Saved','',false],['Saved','',true]]){
  await set('<button>Save</button><div id=rc style="'+style+'">Pending</div>');
  await page.evaluate(text=>{window.calls=0;document.querySelector('button').onclick=()=>{calls++;rc.textContent=text}},text);
  const postcondition={selector:'#rc',text:'Saved',textMode:'rendered-equals'};
  const r=c.actOn(1,{kind:'click',selector:'button',postcondition,postconditionMode:'transition',postconditionTimeoutMs:300});
  if(ok)await r;else await assert.rejects(r,{code:'ACTION_POSTCONDITION_NOT_OBSERVED'});
  assert.equal(await page.evaluate(()=>calls),1);
  if(text==='Not Saved')assert.equal((await c.waitForState(1,{...postcondition,textMode:'exact',timeoutMs:400})).state,'ready');
 }
});

test('serialized paint checks agree across consumer boundaries and CSS widths',disposable,async t=>{
 const {client:c,set}=await setup(t);
 const fragments=[];
 for(const file of ['field-runtime','control-evidence090-runtime','browser-product-offer','rich-app-runtime']){
  const text=await readFile(new URL('../tools/'+file+'.mjs',import.meta.url),'utf8');
  for(const match of text.matchAll(/ const obscured=s=>\{[\s\S]+?\n \};/gu))fragments.push(match[0]);
 }
 assert.equal(fragments.length,5);assert.equal(new Set(fragments).size,1);
 for(const [css,ok] of [['',true],['width:804px;clip-path:inset(0 100% 0 0)',false],['width:800px;clip-path:inset(0 100% 0 0)',false],['clip-path:polygon(0 0,0 0,0 0)',false],['-webkit-text-fill-color:transparent',false],['color:transparent;-webkit-text-fill-color:black',true],['mask-image:linear-gradient(black,white,black)',true],['mask-image:linear-gradient(transparent,transparent)',false]]){
  await set('<div id=rc style="'+css+'">Saved</div>');
  const r=await c.readPage(1,{selector:'#rc',visibility:'css-visible'});
  assert.equal(r.text.trim()==='Saved',ok,css);
  const status=await c.waitForState(1,{selector:'#rc',text:'Saved',textMode:'rendered-equals',timeoutMs:250,pollMs:25});
  assert.equal(status.state==='ready',ok,css);
 }
});

test('control visibility excludes empty shapes and respects boxless parents',disposable,async t=>{
 const {client:c,set}=await setup(t);
 for(const [css,count] of [['display:contents;opacity:0',1],['opacity:0',0],['clip-path:circle(0)',0],['clip-path:circle(100%)',1]]){
  await set('<div style="'+css+'"><button>Submit</button></div>');
  const x=await c.controlCandidates(1,{selector:'body',detail:'evidence',visibleOnly:true});
  assert.equal(x.coverage.returnedRows,count,css);
 }
});

test('semantic input rejects wrong scope and limit with an actionable diagnostic',disposable,async t=>{
 const {client:c}=await setup(t);
 for(const [field,value] of [['scopeMode','all'],['maxItems',150],['selector','['],['selector',':visible']]){
  await assert.rejects(c.semanticControls(1,{[field]:value}),e=>e.diagnostic?.field===field&&e.effectUnknown===false&&!!e.diagnostic.next);
 }
});

test('catalogue routes user intents without treating a guess as a direct match',()=>{
 for(const [term,id]of [['odkaz','browser.readPage'],['tooltip','browser.controlCandidates'],
  ['ověření účinku','browser.waitForState'],['přepni kartu','browser.tabs'],['PDF','local.inspectBrowserArtifact'],
  ['výběr varianty','browser.actOn'],['doprava','browser.readProductOffer'],['fotka','browser.imageSources'],['vyfoť stránku','browser.captureParityVisual'],['klikni','browser.actOn'],['tabulky','browser.readPage'],['přečti mi cenu','browser.readProductOffer'],['dostępność','browser.readProductOffer'],['skladová dostupnost','browser.readProductOffer'],['nächste Seite','browser.traverse']]){
  const r=describeCatalogue({query:term,limit:3});
  assert.equal(r.matched,r.catalogueTextMatches+r.intentAdditions);
  assert.ok(r.items.some(x=>x.id===id),term);
 }
 assert.equal(describeCatalogue({query:'zxqNoSuchTask93'}).matched,0);
 assert.equal(describeCatalogue({id:'browser.traverseVirtualList'}).item.guide,'docs/RICH040_WORKFLOWS.md');
});

test('UTF-16 recovery retains the same handle through paging and release',()=>{
 const store=createResultDelivery(),body={currency:'💳 Kč'},text=JSON.stringify(body);
 const {handle}=JSON.parse(store.retain(body).content[0].text);
 const offset=text.indexOf('💳');
 assert.throws(()=>store.read({handle,offset:offset+1}),e=>e.code==='RESULT_OFFSET_SPLITS_SURROGATE'&&e.diagnostic.next.includes(String(offset)));
 const first=store.read({handle,offset:0,maxChars:offset+1});
 assert.equal(first.nextOffset,offset);
 const last=store.read({handle,offset:first.nextOffset});
 assert.equal(first.text+last.text,text);assert.equal(last.sha256,first.sha256);
 assert.equal(store.read({handle,release:true}).state,'released');
 assert.throws(()=>store.read({handle}),{code:'RETAINED_RESULT_UNAVAILABLE'});
});

test('freshness requires a real UTC calendar date and includes the exact age threshold',()=>{
 const check=(observedAt,referenceAt='2024-02-29T12:00:10.000Z')=>assessBrowserEvidence({mode:'freshness',evidence:{observedAt,referenceAt,maxAgeMs:10000}});
 for(const stamp of ['2025-02-29T12:00:00.000Z','2024-02-29T13:00:00.000+01:00','2024-04-31T12:00:00.000Z'])assert.throws(()=>check(stamp),{code:'INVALID_OBSERVATION_TIME'});
 assert.throws(()=>check('2024-02-29T12:00:10.001Z'),{code:'INVALID_OBSERVATION_INTERVAL'});
 assert.equal(check('2024-02-29T12:00:00.000Z').result.ageThresholdExceeded,false);
 assert.equal(check('2024-02-29T11:59:59.999Z').result.ageThresholdExceeded,true);
});

test('a provider Page gone before dispatch establishes no native closure or causality',()=>{
 const r=closureEvidence070({closed:true,closeRequest:'already-closed',verification:{state:'page-closure-observed'}},{scoped:true});
 assert.equal(r.cleanupSummary.group,'unverified');assert.equal(r.cleanupSummary.nativeTab,'unverified');
 assert.equal(r.closeDispatch,'skipped');assert.equal(r.closureAttribution,'already-closed-before-dispatch');
 assert.equal(r.nativeClosureVerified,false);assert.equal(r.groupState,'unverified');
});

test('resumed offers recheck paint and stock before the dependent read',disposable,async t=>{
 const {client:c,set}=await setup(t);
 const spec={selector:'article',offerOwnerSelector:'article',stockRecordSelector:'.stock',priceLocale:'cs-CZ',fields:[{kind:'sku',selector:'.sku'},{kind:'variant',selector:'.variant',source:'checked-radio'},{kind:'current-price',selector:'.price'},{kind:'branch',selector:'.branch'},{kind:'branch-stock',selector:'.count'},{kind:'stock-source',selector:'.source'},{kind:'stock-variant',selector:'.size'}],verifyOffer:{currencyCode:'CZK',expected:{sku:'A42',variant:'L',branch:'Praha','stock-source':'Prodejna'},minimumStock:{kind:'branch-stock',units:3}}};
 const orig=c.readPage.bind(c);let actual=0;c.readPage=async(...args)=>{if(args[1]?.selector==='#w')actual++;return orig(...args)};
const render=(price="1 290 Kč",qty="4 ks",more="",css="")=>'<style>.price{font:22px Arial} .other{margin-top:70px}'+css+'</style><article lang="cs-CZ"><div class=price>'+price+'</div><div class=other><span class=sku>A42</span><input type=radio class=variant checked value=L><div class=stock><span class=branch>Praha</span> <span class=source>Prodejna</span> <span class=size>L</span> <span class=count>'+qty+'</span> '+more+'</div></div></article><p id=w>Next</p>';

 for(const wrap of [true,false])for(const [qty,more,css,expected] of [
  ['<span>4 ks</span>','','',1],['<s>4 ks</s>','','',0],['4 ks','Only 1 available','',0],
  ['4 ks','Zbývá jen 1 kus','',0],['4 ks','','.price{opacity:.001}',0],
  ['4 ks','','.price{height:2px;overflow:hidden}',0],['4 ks','','.price{-webkit-text-fill-color:transparent}',0]
 ]){
  const show=detail=>wrap?detail:detail.replace('<div class=other>','').replace('</div></div></article>','</div></article>');
  const runId='iq-'+randomUUID();
  const go=resume=>c.runWorkflow(1,{runId,resume,persist:true,plan:{preset:'read',steps:[
   {id:'p',kind:'read',method:'readProductOffer',args:{...spec,verifyOffer:{...spec.verifyOffer,resumePolicy:'revalidate'}}},
   {id:'next',kind:'read',method:'readPage',dependsOn:['p'],precondition:{selector:'#ready',timeoutMs:310},args:{selector:'#w',collectControls:false}}
  ]}});
  await set(show(render()));actual=0;
  const initial=await go(false);assert.equal(actual,0);
  assert.equal(initial.steps[0].status,'completed');
  await set(show(render(undefined,qty,more,css))+'<span id=ready>yes</span>');
  if(expected)await go(true);else await assert.rejects(go(true),{code:'BATCH_OFFER_INVALIDATION_REQUIRED'});
  assert.equal(actual,expected,JSON.stringify([wrap,more,css]));
 }
});

test('scroll position advances over repeated IDs and the tail gets one bounded recheck',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 for(const variant of ['buffer','delayed','unchanged','duplicate']){
  await set('<div id=ls style="height:84px;overflow:auto"><div id=inner>'+Array.from({length:10},(_,i)=>'<div style="height:20px" class=line data-k="'+i+'">item '+i+'</div>').join('')+'</div></div>');
  await page.evaluate(variant=>{
   window.currentVersion=5;let added=false;
   ls.onscroll=()=>{
    if(added||ls.scrollTop<(variant==='buffer'?80:4)||variant==='unchanged')return;
    added=true;
    const add=()=>{const line=document.createElement('div');line.className='line';line.dataset.k=variant==='duplicate'?1:10;line.textContent='item 10';line.style.height='20px';inner.append(line)};
    if(variant==='delayed')setTimeout(add,170);else add();
   };
  },variant);
  const {result:r}=await c.traverseVirtualList(1,{containerSelector:'#ls',rowSelector:'.line',idAttribute:'data-k',versionPath:['currentVersion'],expectedVersion:5,expectedDocument:(await c.identity()).document,acknowledgeScroll:true,expectedCount:11,rowMode:'visible',maxWindows:8,stepFraction:.8,settleMs:70,timeoutMs:3000});
  assert.equal(r.complete,['buffer','delayed'].includes(variant),variant);
  assert.ok(r.windows<=8);assert.equal(await page.evaluate(()=>ls.scrollTop),0);
  if(r.complete)assert.deepEqual(r.rows.map(x=>x.id),Array.from({length:11},(_,i)=>String(i)));
  if(variant==='duplicate')assert.equal(r.stop,'duplicate-id-in-window');
 }
});

test('readiness and a targeted read can disagree without proving absence',disposable,async t=>{
 const {client:c,set}=await setup(t);
 await set('<main id=goal>Result</main><section id=empty></section>'+'<span>.</span>'.repeat(250));
 const state=await c.pageReadiness(1,{detail:'full',maxNodes:100,budgetMs:500,goal:{selector:'#goal',text:'Result'}});
 assert.equal(state.assessmentScope.maxNodes,100);
 assert.equal(state.assessmentScope.probeLimit,'maxNodes');
 assert.ok(state.suggestions.some(x=>x.method==='extractSubtree'));
 const read=await c.readPage(1,{selector:'#goal',collectControls:false});
 assert.equal(read.text,'Result');
 const empty=await c.readPage(1,{selector:'#empty',collectControls:false});
 assert.match(empty.coverage.emptyTextMeaning,/unverified/);
});

import {errorFeedback076} from '../tools/feedback076.mjs';
test('observed field text can coexist with a missing application update',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 for(const event of ['keyup','input']){
  await set('<input id=x><output id=resp>none</output>');
  await page.evaluate(event=>x.addEventListener(event,()=>{resp.textContent=x.value}),event);
  const a=c.actOn(1,{kind:'fill',selector:'#x',value:'東京',keyDelayMs:20,timeoutMs:4000,postconditionTimeoutMs:550,
   postcondition:{selector:'#resp',text:'東京',textMode:'equals'},postconditionMode:'transition'});
  if(event==='input')await a;
  else await assert.rejects(a,e=>{
   assert.equal(e.code,'ACTION_POSTCONDITION_NOT_OBSERVED');
   const projected=errorFeedback076(e);
   assert.equal(projected.postconditionCheck.inputCaveat,'key-events-unverified');
   assert.match(projected.sameTabRead.next,/keyup/);
   assert.doesNotMatch(JSON.stringify(projected.postconditionCheck),/東京/);
   return true;
  });
  assert.deepEqual(await page.evaluate(()=>[x.value,resp.textContent]),['東京',event==='keyup'?'none':'東京']);
 }
});

test('CSS mask plateau, unreadable paint and a changed DOM have separate evidence',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 for(const [css,ok] of [
  ['mask-image:linear-gradient(to right,transparent 0px,black 40px,black calc(100% - 40px),transparent 100%)',true],
  ['mask-image:linear-gradient(to right,transparent 0px,transparent 240px,black 350px)',false],
  ['mask-image:linear-gradient(to right,black 0%,black 100%)',true],
  ['mask-image:linear-gradient(transparent,transparent)',false],
  ['opacity:.001',false],['color:white;background:white',false],['color:black}#out::before{content:"⚠ "',false],['color:white;background:black',true],
  ['position:relative}#wrap::after{position:absolute;inset:0;background:white;content:""',false]
 ]){
  await set('<style>body{background:white;margin:0}#wrap{width:350px;height:60px;'+css+'}#out{display:block;font:19px Arial;margin-left:91px;width:180px}</style><div id=wrap><div id=out>Waiting</div></div><button id=doit>Go</button>');
  await page.evaluate(()=>{window.calls=0;doit.onclick=()=>{calls++;out.textContent='Saved'}});
  const result=c.actOn(1,{kind:'click',selector:'#doit',timeoutMs:3500,postconditionTimeoutMs:450,postcondition:{selector:'#out',text:'Saved',textMode:'rendered-equals'},postconditionMode:'transition'});
  if(ok)await result;else await assert.rejects(result,{code:'ACTION_POSTCONDITION_NOT_OBSERVED',dispatch:'completed'});
  assert.deepEqual(await page.evaluate(()=>[out.innerText,calls]),['Saved',1],css);
  const q=await c.readPage(1,{selector:'#wrap',visibility:'css-visible',collectControls:false});
  if(ok)assert.equal(q.text.trim(),'Saved',css);
  if(!ok&&css.startsWith('mask-image')){
   assert.equal(q.text.trim(),'');assert.equal(q.coverage.textComplete,false);
   assert.equal(q.coverage.absenceUnverified,true);
  }
 }
});

test('bounded controls offer specific recovery and only shorten unique context paths',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 const selector='section '.repeat(70)+'span';
 await assert.rejects(c.readProductOffer(1,{selector:'article',fields:[{kind:'current-price',selector}],priceLocale:'cs-CZ'}),
  e=>e.code==='INVALID_ARGUMENT'&&e.dispatch==='not-attempted'&&/same node/.test(e.diagnostic.next));
 await set('<main><input aria-label="Amount"></main>');
 const empty=await c.controlCandidates(1,{selector:'main',includeOpenShadow:false});
 assert.match(empty.coverage.next,/includeFormFields:true/);
 assert.match(empty.coverage.next,/includeOpenShadow:true/);
 const filled=await c.controlCandidates(1,{selector:'main',includeFormFields:true});
 assert.equal(filled.coverage.returnedRows,1);
 for(const duplicate of [false,true]){
  await set('<main>'+'<div>'.repeat(36)+'<button id=one>One</button>'+'</div>'.repeat(36)+(duplicate?'<section><button>Other</button></section>':'')+'</main>');
  const r=await c.controlCandidates(1,{selector:'main',includeContext:true});
  const [path]=r.subtrees[0].controls[0].context.locatorPath;
  assert.ok(path.length<512);
  assert.deepEqual(await page.evaluate(s=>[document.querySelectorAll(s).length,document.querySelector(s)?.id],path),[1,'one']);
 }
});

test('doctor distinguishes media file presence from a live connection',async()=>{
 const c=new BrowserAccess('readiness-summary');
 const no=await c.doctor(undefined,{});
 assert.equal(no.readiness.mediaFiles,'not_checked');
 const v=await c.doctor(undefined,{versions:true});
 assert.equal(v.readiness.mediaFiles,v.checks.mediaTools.state);
 assert.equal(v.readiness.connection,'not_checked');
 if(v.checks.mediaTools.state==='incomplete')assert.match(v.readiness.next,/ffprobe/);
});
