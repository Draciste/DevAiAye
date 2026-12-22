import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {setup,disposable} from './fixtures/isolated-page.mjs';
import {validateProductOffer} from '../tools/browser-product-offer.mjs';

const render=(note='',price='1 290 Kč',fee='',units=4,extra='')=>
 '<style>.price{font:22px Arial}.other{margin-top:70px}</style><article lang="cs-CZ"><div class=price data-quote="p1">'+price+
 '</div><div>'+fee+'</div><div class=other><span class=sku>A42</span><input type=radio class=variant checked value=L>'+
 '<div class=stock><span class=branch>Praha</span> <span class=source>Prodejna</span> <span class=size>L</span> <span class=count>'+units+
 ' ks</span> '+note+'</div>'+extra+'</div></article><p id=w>Next</p>';
const spec=(kind='branch-stock')=>({selector:'article',offerOwnerSelector:'article',stockRecordSelector:'.stock',priceLocale:'cs-CZ',
 fields:[{kind:'sku',selector:'.sku'},{kind:'variant',selector:'.variant',source:'checked-radio'},
 {kind:'current-price',selector:'.price'},{kind:'branch',selector:'.branch'},{kind,selector:'.count'},
 {kind:'stock-source',selector:'.source'},{kind:'stock-variant',selector:'.size'}],
 verifyOffer:{currencyCode:'CZK',expected:{sku:'A42',variant:'L',branch:'Praha','stock-source':'Prodejna'},minimumStock:{kind,units:3}}});
async function watch(t){
 const {client,set,page}=await setup(t);
 const orig=client.readPage.bind(client);
 let count=0;
 client.readPage=async(...args)=>{if(args[1]?.selector==='#w')count++;return orig(...args);};
 const check=async (html,args,pass,description)=>{
  await set(html);
  const old=count;
  const observed=await client.readProductOffer(1,args);
  const {verification}=observed;
  const steps=[{id:'p',kind:'read',method:'readProductOffer',args},
   {id:'next',kind:'read',method:'readPage',dependsOn:['p'],args:{selector:'#w',collectControls:false}}];
  await client.runWorkflow(1,{runId:'market-'+randomUUID(),plan:{preset:'read',steps},acceptPartialSteps:['p']});
  assert.equal(count-old,Number(pass),description+' dispatched '+JSON.stringify(verification));
  assert.equal(verification.comparable,pass,description);
  return observed;
 };
 return {client,page,check,set};
}
test('stock contradictions stop dependent work across locales and fulfilment sources',disposable,async t=>{
 const {check}=await watch(t);
 for(const note of ['Na této prodejně není zboží skladem','Ani kus skladem','Bez zásob','Nyní bez skladových zásob',
  'Sklad je prázdný','Zásoby vyčerpány','Zboží není na prodejně','Na skladě: nula kusů','Už nie je na sklade',
  'Brak zapasów','Brak na stanie','Lager leer','Aucun stock','No stock','Stock depleted','None left',
  'No longer in stock','Out‑of‑stock','Out–of–stock','PoUZE NA E-SHOPU','Vypredane','Hlídat dostupnost','Dostupné za 2 dny','Available in 3 days','Čekáme na naskladnění']){
  const r=await check(render(note),spec(),false,note);
  assert.equal(r.verification.checks.find(x=>x.kind==='minimum-stock').state,'unverified');
 }
 for(const kind of ['seller-stock','supplier-stock']){
  await check(render('No stock'),spec(kind),false,kind);
  await check(render('Skladem'),spec(kind),true,kind);
 }
});
test('stock gate keeps a positive branch distinct from unrelated or reservation data',disposable,async t=>{
 const {check}=await watch(t);
 for(const note of ['Skladem','Bez zásuvek','Rezervace není nutná','No reservations','Dostupné bez rezervace',
   'Připraveno k odběru','In stock now','No backorders','0 ks rezervováno','No stock restrictions']){
  await check(render(note,undefined,'',4,'<div class=stock>Brno · Bez zásob</div>'),spec(),true,note);
 }
 await check(render('Skladem',undefined,'',2),spec(),false,'too few');
});
test('loyalty terms survive punctuation without rejecting non-members or ordinary product names',disposable,async t=>{
 const {check}=await watch(t);
 for(const phrase of ['Members-only price','Club price','Members‑only price','Member price','Clubcard price','Mit Kundenkarte','Without membership · Members-only price'])
  await check(render('',phrase+' 1 290 Kč'),spec(),false,phrase);
 for(const phrase of ['Non-member price','Without membership','No membership required','Club membership not required',
   'Golf Club','Bicycle Club','Standard'])await check(render('',phrase+' 1 290 Kč'),spec(),true,phrase);
});
test('standalone free delivery is not a shipping fee or a waiver of other terms',disposable,async t=>{
 const {check}=await watch(t);
 for(const fee of ['Doprava zdarma','Doprava: zdarma','Free shipping','Shipping: free','Shipping free','Doručení zdarma',
   'Delivery: free','Versand: kostenlos','Bezplatná doprava','Livraison gratuite','Darmowa dostawa']){
  const offer=await check(render('',undefined,fee),spec(),true,fee);
  assert.equal(offer.decisionScope.purchase,'unverified');
 }
 for(const fee of ['Shipping: free for members only','Doprava: zdarma při nákupu nad limitem','Free shipping over minimum order'])
  await check(render('',undefined,fee),spec(),false,fee);
});

test('market day boundaries use a named zone and cannot be inferred from a price locale',async()=>{
 const {offerDay}=await import('../tools/browser-product-offer.mjs');
 for(const [zone,time,day] of [['Europe/Prague','2026-03-29T21:59:59Z','2026-03-29'],
  ['Europe/Prague','2026-03-29T22:00:00Z','2026-03-30'],['America/Chicago','2026-03-29T22:00:00Z','2026-03-29'],
  ['Asia/Tokyo','2026-12-31T15:00:00Z','2027-01-01']])assert.equal(offerDay(zone,Date.parse(time)),day);
 for(const zone of ['+02:00','Not/AZone','',null]){
  const request=spec();
  request.verifyOffer.validTodayIn=zone;
  assert.throws(()=>validateProductOffer(request));
 }
});
test('a stale day or unbound dynamic quote cannot qualify the same amount',disposable,async t=>{
 const {check}=await watch(t);
 const args=spec();
 const html=day=>render('Skladem',undefined,'',4,'<span class=date>'+day+'</span>');
 args.verifyOffer.validTodayIn='UTC';
 const day=new Date().toISOString().slice(0,10);
 await check(html(day),args,false,'missing observation');
 args.fields.push({kind:'validity',selector:'.date'});
 const old='2001-02-03';
 args.verifyOffer.expected.validity=old;
 await check(html(old),args,false,'old expected and old observed');
 delete args.verifyOffer.expected.validity;
 await check(html(day),args,true,'today');
 args.verifyOffer.requirePriceReference=true;
 await check(html(day),args,false,'no binding');
 args.verifyOffer.priceReference={attribute:'data-quote',expected:'p1'};
 await check(html(day).replace('p1','p2'),args,false,'changed binding');
 const now=await check(html(day),args,true,'same price renewed');
 assert.equal(now.decisionScope.marketDay,'matched');
 assert.equal(now.decisionScope.quoteBinding,'matched');
});
test('strict export compares row values by identity and does not send references to the page',disposable,async t=>{
 const {client,set,page}=await watch(t);
 await set('<div id="grid" style="height:80px;overflow:auto"><div data-k="a" data-v="1">東京</div><div data-k="b" data-v="2">Žluť</div></div>');
 await page.evaluate(()=>window.rev='v1');
 const expectedRows=[{id:'b',text:'Žluť',value:'2'},{id:'a',text:'東京',value:'1'}];
 const config={expectedRows,containerSelector:'#grid',rowSelector:'div',idAttribute:'data-k',valueAttribute:'data-v',
  acknowledgeScroll:true,versionPath:['rev'],expectedVersion:'v1',expectedDocument:(await client.identity()).document};
 const read=async q=>(await client.traverseVirtualList(1,{...config,...q})).result;
 const original=client.effect.bind(client);
 client.effect=(id,work,...rest)=>{
  assert.doesNotMatch(work.code,/Žluť|東京|expectedRows/);
  return original(id,work,...rest);
 };
 const exact=await read();
 assert.equal(exact.contentCheck.state,'matched');
 assert.equal(exact.complete,true);
 const cut=await read({maxTextChars:1});
 assert.equal(cut.contentCheck.state,'incomplete');
 assert.equal(cut.complete,false);
 await page.locator('[data-k=a]').evaluate(el=>el.setAttribute('data-v','2'));
 const wrong=await read();
 assert.equal(wrong.keyCheck.state,'matched');
 assert.equal(wrong.contentCheck.state,'mismatch');
 assert.equal(wrong.complete,false);
 for(const malformed of [{expectedRows:[expectedRows[0],expectedRows[0]]},{expectedIds:['a','b']},{includeText:false},
  {expectedRows:[{id:'a',text:'x'}]},{expectedRows:[{id:'a',text:'x',value:1}]}])await assert.rejects(read(malformed));
});
test('overlap drift cannot satisfy a stable export even when all keys are present',disposable,async t=>{
 const {client,page,set}=await watch(t);
 await set('<div id="grid" style="height:60px;overflow:auto"><div data-k="a" style="height:240px">one</div></div>');
 await page.evaluate(()=>{
  window.rev=1;
  const g=document.getElementById('grid');
  g.addEventListener('scroll',()=>g.firstChild.textContent='two');
 });
 const q={containerSelector:'#grid',rowSelector:'div',idAttribute:'data-k',acknowledgeScroll:true,versionPath:['rev'],
  expectedVersion:1,expectedDocument:(await client.identity()).document,expectedIds:['a'],requireStableContent:true};
 const {result}=await client.traverseVirtualList(1,q);
 assert.equal(result.keyCheck.state,'matched');
 assert.equal(result.contentCheck.state,'changed');
 assert.ok(result.contentChanges>0);
 assert.equal(result.complete,false);
});

test('stable visual changes exclude animation and respect the selected region',async t=>{
 const {compareVisual}=await import('../tools/parity-artifacts.mjs');
 const {createRequire}=await import('node:module');
 const {PNG}=createRequire(new URL('../runtime/package.json',import.meta.url))('pngjs');
 const {join}=await import('node:path'),{tmpdir}=await import('node:os');
 const {mkdtemp,writeFile,rm,access}=await import('node:fs/promises');
 const dir=await mkdtemp(join(tmpdir(),'frames-'));
 t.after(()=>rm(dir,{force:true,recursive:true}));
 async function frame(name,pixels){
  const png=new PNG({width:pixels.length,height:1});
  png.data=Buffer.from(pixels.flatMap(x=>[x,0,0,255]));
  const path=join(dir,name+'.png');await writeFile(path,PNG.sync.write(png));return path;
 }
 const env={dpr:1,viewport:{width:3,height:1},userAgent:'test',fonts:[],mode:'viewport'};
 const stability={baselineRepeat:await frame('a2',[0,30,0]),currentRepeat:await frame('b2',[255,10,0])};
 const base={baseline:await frame('a',[0,0,0]),current:await frame('b',[255,255,0]),baselineEnvironment:env,currentEnvironment:env};
 const run=(name,more)=>compareVisual({...base,output:join(dir,name+'.png'),stability:{...stability,...more}});
 const check=(name,x)=>run(name,{region:{x,y:0,width:1,height:1}});
 const {stability:s}=await run('full');
 assert.deepEqual([s.stableChangedPixels,s.unstablePixels,s.stableUnchangedPixels],[1,1,1]);
 assert.equal((await check('a-change',0)).stability.state,'stable-change-observed');
 assert.equal((await check('motion',1)).stability.state,'inconclusive');
 assert.equal((await check('unchanged',2)).stability.state,'no-change-observed');
 await assert.rejects(check('bad',3));
 await assert.rejects(run('duplicate',{currentRepeat:base.current}));
 assert.equal((await run('badsize',{baselineRepeat:await frame('short',[0])})).state,'dimension-mismatch');
 for(const name of ['bad','duplicate','badsize'])await assert.rejects(access(join(dir,name+'.png')),{code:'ENOENT'});
});

test('one click with transient acknowledgement leaves the application and commit unconfirmed',disposable,async t=>{
 const {mcpErrorResult}=await import('../tools/mcp-result.mjs');
 const {client,page,set}=await setup(t);
 for(const transient of [true,false]){
  await set('<button>Save</button><output>Idle</output>');
  await page.evaluate(transient=>{
   window.calls=0;
   document.querySelector('button').onclick=()=>{
    window.calls++;
    const out=document.querySelector('output');out.innerText='Saved';
    if(transient)setTimeout(()=>{out.innerText='Rolled back';},200);
   };
  },transient);
  const run=client.actOn(1,{kind:'click',selector:'button',postcondition:{selector:'output',text:'Saved',textMode:'equals'},
   postconditionMode:'transition',stabilityMs:550,postconditionTimeoutMs:1600});
  if(transient)await assert.rejects(run,e=>{
   assert.equal(e.code,'ACTION_POSTCONDITION_NOT_OBSERVED');
   for(const x of [e,mcpErrorResult(e)]){
    assert.equal(x.outcomeEvidence.ui,'unconfirmed');assert.equal(x.outcomeEvidence.automaticReplay,false);
   }
   return true;
  });
  else{
   const {outcomeEvidence:o}= (await run).result;
   assert.equal(o.ui,'observed');assert.equal(o.stabilityMs,550);
   assert.equal(o.serverCommit,'unverified');assert.equal(o.exactlyOnce,'unverified');
  }
  assert.equal(await page.evaluate(()=>window.calls),1);
 }
});

test('provider inventory warns before exhaustion and makes no native absence claim',async()=>{
 const {extensionPageProvider092:provider}=await import('../tools/extension-page-provider092.mjs');
 const binding='b'.repeat(64);
 const stub=()=>({isClosed:()=>false,url:()=>'about:blank',title:async()=>'same'});
 const first=stub(),ctx={pages:()=>[first],newPage:async()=>stub()};
 first.context=()=>ctx;
 const op=(action,creationId)=>provider(first,{binding,action,creationId});
 assert.equal((await op('bind')).result.creationCapacity.status,'available');
 const initial=randomUUID();
 for(let i=0;i<128;i++){
  assert.equal((await op('tab.create',i?randomUUID():initial)).ok,true);
  if(i===119)assert.equal((await op('tabs')).result.creationCapacity.status,'low');
 }
 const {tabs,tabCoverage,creationCapacity}= (await op('tabs')).result;
 assert.equal(tabs.length,1);assert.equal(tabCoverage.nativeAbsence,'unverified');
 assert.equal(creationCapacity.remaining,0);assert.equal(creationCapacity.status,'exhausted');
 assert.equal((await op('tab.create',initial)).result.reused,true);
 assert.equal((await op('tab.create',randomUUID())).error.code,'CREATION_LIMIT');
});

test('network diagnostics distinguish provider reports without accepting a forged cause',async()=>{
 const {projectCommandObservation072:project}=await import('../tools/command-observation072.mjs');
 const get=code=>project({kind:'command-observation072',navigationErrorCode:code,networkDiagnostic:{cause:'firewall'}}).networkDiagnostic;
 assert.match(get('ERR_NAME_NOT_RESOLVED').next,/DNS/);
 assert.equal(get('ERR_NETWORK_ACCESS_DENIED').cause,'unverified');
 assert.match(get('ERR_CONNECTION_REFUSED').next,/refusal/);
 assert.match(get('ERR_TIMED_OUT').next,/timeout/);
 assert.equal(get('ERR_UNKNOWN'),undefined);
});

test('accessible names do not prove keyboard reachability or activation',disposable,async t=>{
 const {page,set}=await setup(t);
 await set('<div role="button" onclick="this.textContent=1">Missing focus</div><div tabindex=0 role="button" onclick="this.textContent=2">Missing key</div><button onclick="this.textContent=3">Native</button>');
 assert.equal(await page.getByRole('button').count(),3);
 await page.keyboard.press('Tab');await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Missing key');
 await page.keyboard.press('Tab');await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'3');
});

test('late PNG bytes and late native price snapshots cannot authorize publication or comparison',disposable,async t=>{
 const {client,page,set}=await setup(t);
 const {runInNewContext}=await import('node:vm');
 const {join}=await import('node:path'),{tmpdir}=await import('node:os');
 const {mkdtemp,rm,access}=await import('node:fs/promises');
 const dir=await mkdtemp(join(tmpdir(),'late-check-'));
 t.after(()=>rm(dir,{force:true,recursive:true}));
 await set(render().replace('class=price','role="img" aria-label="1 290 Kč" class=price'));
 let clock=0,lag=0,returned=0,scopeElapsed=0,snapshotMs;
 const target={
  evaluate:page.evaluate.bind(page),
  screenshot:async options=>{
   const png=await page.screenshot(options);
   returned++;clock+=lag;return png;
  },
  locator:card=>({locator:selector=>{
   const original=page.locator(card).locator(selector);
   return {
    evaluate:async(...a)=>{const result=await original.evaluate(...a);clock+=scopeElapsed;return result;},
    ariaSnapshot:async options=>{
     snapshotMs=options.timeout;
     const text=await original.ariaSnapshot(options);
     returned++;clock+=lag;return text;
    }
   };
  }})
 };
 client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})',
  {URL,Buffer,setTimeout,clearTimeout,performance:{now:()=>clock}})(target)));
 const output=join(dir,'late.png');
 lag=3000;
 await assert.rejects(client.captureParityVisual(1,{output,captureTimeoutMs:3000}),{code:'CAPTURE_DEADLINE'});
 assert.equal(returned,1);
 await assert.rejects(access(output),{code:'ENOENT'});
 lag=0;
 await client.captureParityVisual(1,{output,captureTimeoutMs:3000});
 assert.equal(returned,2);
 const request=spec();
 request.fields.find(f=>f.kind==='current-price').source='native-aria';
 const offer=()=>client.readProductOffer(1,request);
 scopeElapsed=500;
 assert.equal((await offer()).verification.comparable,true);
 assert.equal(snapshotMs,1000);
 lag=1000;
 const late=await offer();
 assert.equal(late.fields.find(f=>f.kind==='current-price').state,'aria-read-budget');
 assert.equal(late.verification.comparable,false);
 scopeElapsed=1501;lag=0;snapshotMs=undefined;
 assert.equal((await offer()).verification.comparable,false);
 assert.equal(snapshotMs,undefined);
});

test('allocatable units stay distinct from totals and zero reservations in the dependent workflow',disposable,async t=>{
 const {check}=await watch(t);
 for(const note of ['4 ks celkem','Celkom: 4 ks','4 ks celkovo','Total stock: 4 units','Voľné: 0 ks',
   'Voľné kusy: 2','Voľných kusov: 2','2 ks voľné','K odberu: 0 ks','0 ks k odberu',
   'Volných kusů: ０','Verfügbar: 0.','Dostępnych: 0 szt.','Available for collection: 2','Disponibles : 0.']){
  const offer=await check(render(note.normalize('NFD')),spec(),false,note);
  assert.equal(offer.verification.comparable,false);
 }
 for(const note of ['4 ks celkem, volné: 4 ks','Celkom 4 ks, voľné 4 ks','Available: 4, reserved: 0',
   '4 ks voľné','4 ks volné, 0 ks rezervováno','Pobočka 2']){
  await check(render(note),spec(),true,note);
 }
});
test('ordered exports validate the reference sequence, overlap and the full set independently',disposable,async t=>{
 const {client,page,set}=await watch(t);
 await set('<div id="grid" style="height:40px;overflow:auto"></div>');
 const expectedRows=Array.from({length:25},(_,n)=>({id:'č'+n,text:'東京 '+n,value:String(n+100)}));
 await page.evaluate(rows=>{
  window.rev=1;
  for(const row of rows){
   const el=document.createElement('div');
   el.textContent=row.text; el.dataset.id=row.id; el.dataset.value=row.value;
   el.style.height='10px'; document.querySelector('#grid').append(el);
  }
 },expectedRows);
 const base={containerSelector:'#grid',rowSelector:'div',idAttribute:'data-id',valueAttribute:'data-value',
  versionPath:['rev'],expectedVersion:1,expectedDocument:(await client.identity()).document,acknowledgeScroll:true,settleMs:25};
 const run=async q=>(await client.traverseVirtualList(1,{...base,...q})).result;
 const ranked={expectedRows,requireOrder:true};
 assert.equal((await run(ranked)).orderCheck.state,'matched');
 assert.equal((await run({expectedRows:expectedRows.toReversed()})).complete,true);
 const wrong=await run({...ranked,expectedRows:expectedRows.toReversed()});
 assert.equal(wrong.keyCheck.state,'matched');
 assert.equal(wrong.orderCheck.state,'mismatch');
 assert.equal(wrong.orderCheck.firstMismatchIndex,0);
 assert.equal(wrong.complete,false);
 const partial=await run({...ranked,maxWindows:1});
 assert.equal(partial.orderCheck.state,'incomplete');
 assert.equal(partial.complete,false);
 const ids=expectedRows.map(row=>row.id);
 assert.equal((await run({expectedIds:ids,requireOrder:true,includeText:false})).orderCheck.state,'matched');
 await assert.rejects(run({requireOrder:true}),/requireOrder/);
 await assert.rejects(run({requireOrder:1,expectedRows}),/requireOrder/);
 // Observe the actual grid against a fixed reference, including its last record.
 await page.evaluate(()=>document.querySelector('#grid').style.height='300px');
 const change=(i,key,value)=>page.evaluate(([i,key,value])=>{
  document.querySelectorAll('#grid div')[i].dataset[key]=value;
 },[i,key,value]);
 for(const [i,row] of expectedRows.entries()){
  await change(i,'value',String(Number(row.value)+1));
  const result=await run(ranked);
  assert.equal(result.complete,false);
  assert.equal(result.contentCheck.mismatches,1);
  await change(i,'value',row.value);
  await change(i,'id',ids[(i+1)%ids.length]);
  const duplicate=await run(ranked);
  assert.equal(duplicate.complete,false);
  assert.notEqual(duplicate.keyCheck.state,'matched');
  await change(i,'id',row.id);
 }
 assert.equal((await run(ranked)).complete,true);
 await page.evaluate(()=>document.querySelector('#grid').style.height='40px');
 const swap=()=>page.evaluate(()=>{
  const [a,b]=document.querySelectorAll('#grid div');
  [a.dataset.value,b.dataset.value]=[b.dataset.value,a.dataset.value];
 });
 await swap();
 const substituted=await run(ranked);
 assert.equal(substituted.contentCheck.mismatches,2);
 assert.equal(substituted.complete,false);
 await swap();
 await page.evaluate(()=>{
  const parent=document.querySelector('#grid');
  parent.addEventListener('scroll',function move(){
   if(!parent.scrollTop)return;
   parent.removeEventListener('scroll',move);
   parent.prepend(parent.children[1]);
  });
 });
 const changed=await run(ranked);
 assert.equal(changed.orderCheck.state,'mismatch');
 assert.equal(changed.orderCheck.firstMismatchIndex,null);
 assert.ok(changed.orderCheck.windowDisagreements>0);
 assert.equal(changed.complete,false);
});

test('A B A binds the generation to both price and stock, including a late first response',disposable,async t=>{
 const {check}=await watch(t);
 const args=spec();
 args.verifyOffer.priceReference={attribute:'data-quote',expected:'p1'};
 args.verifyOffer.generationReference={attribute:'data-turn',expected:'A2'};
 const html=(price,stock)=>render('Skladem').replace('data-quote','data-turn="'+price+'" data-quote')
  .replace('class=stock','class=stock data-turn="'+stock+'"');
 for(const [price,stock,pass] of [['A1','A1',false],['B','B',false],['A2','A2',true],['A1','A2',false],['A2','A1',false]]){
  const r=await check(html(price,stock),args,pass,price+'/'+stock);
  assert.equal(r.decisionScope.generationBinding,pass?'matched':'conflict');
 }
 const missing=await check(render(),args,false,'no receipt');
 assert.equal(missing.decisionScope.generationBinding,'missing');
 assert.throws(()=>validateProductOffer({...args,verifyOffer:{...args.verifyOffer,generationReference:{attribute:'data-turn',expected:'\u200b'}}}));
});

test('one seller and one branch must independently cover the requested quantity',disposable,async t=>{
 const {check}=await watch(t);
 const args=spec();
 args.verifyOffer.expected.seller='Shop A';
 args.fields.push({kind:'seller',selector:'.seller'},{kind:'stock-seller',selector:'.stock .merchant'});
 const item=(n,seller)=>render('<span class=merchant>'+seller+'</span>',undefined,'',n,'<span class=seller>Shop A</span>');
 for(const [n,seller,pass] of [[2,'Shop A',false],[4,'Shop B',false],[4,'Shop A',true]]){
  const r=await check(item(n,seller),args,pass,seller+n);
  assert.equal(r.verification.checks.find(c=>c.kind==='minimum-stock').sellerBinding,seller==='Shop A'?'matched':'conflict');
 }
 await check(item(4,'Shop A').replace('class=merchant','class=other'),args,false,'missing stock seller');
 const invalid=structuredClone(args);delete invalid.verifyOffer.expected.seller;
 assert.throws(()=>validateProductOffer(invalid));
});

test('a seller taken from another stock row cannot qualify the selected row even under a shared article',disposable,async t=>{
 const {check}=await watch(t);
 const args=spec();
 args.verifyOffer.expected.seller='Seller A';
 args.fields.push({kind:'seller',selector:'.seller'});
 const other='<div class=stock><span class=seller>Seller A</span> 2 ks</div>';
 await check(render('Seller B',undefined,'',4,other),args,false,'seller from adjacent stock');
 await check(render('<span class=seller>Seller A</span>'),args,true,'seller within selected row');
 delete args.verifyOffer.expected.seller;
 const info=await check(render('<span class=seller>Seller A</span>'),args,true,'informational seller');
 assert.equal(info.verification.checks.find(c=>c.kind==='minimum-stock').sellerBinding,'not-checked');
});

import {extensionPageProvider092,extensionPageTarget092} from '../tools/extension-page-provider092.mjs';
import {runInNewContext} from 'node:vm';
test('listing equal URLs after external closure never transfers the draft to the next page',disposable,async t=>{
 const {page:control}=await watch(t);
 const ctx=await control.context().browser().newContext();
 const page=await ctx.newPage(),binding='a'.repeat(64);
 const call=action=>extensionPageProvider092(page,{action,binding});
 const act=id=>runInNewContext(extensionPageTarget092(binding,id,
  'return target.locator("textarea").fill("changed");'))(page);
 assert.equal((await call('bind')).ok,true);
 const blank=async draft=>{
  const tab=await ctx.newPage();
  await tab.setContent('<title>same</title><textarea></textarea>');
  await tab.locator('textarea').fill(draft);
  return tab;
 };
 const twin=await blank('český soused');
 for(const list of [false,true]){
  const original=await blank('A');
  const id=(await call('info')).result.tabIds.at(-1);
  assert.equal(original.url(),twin.url());
  await twin.bringToFront();
  await act(id);
  assert.equal(await original.locator('textarea').inputValue(),'changed');
  await original.close();
  const replacement=await blank('東京');
  if(list){
   const {tabs,tabCoverage}=(await call('tabs')).result;
   assert.equal(tabs.some(t=>t.id===id),false);
   assert.equal(tabCoverage.nativeAbsence,'unverified');
  }
  await assert.rejects(act(id),/Stale or released/);
  assert.equal(await replacement.locator('textarea').inputValue(),'東京');
  assert.equal(await twin.locator('textarea').inputValue(),'český soused');
  const next=(await call('info')).result.tabIds.at(-1);
  assert.notEqual(next,id);
  await act(next);
  assert.equal(await replacement.locator('textarea').inputValue(),'changed');
  await replacement.close();
 }
});
