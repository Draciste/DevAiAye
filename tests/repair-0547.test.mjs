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

import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {writeFile} from 'node:fs/promises';
import {analyzeVirtualWindows,compareNumericValues} from '../tools/browser-rich-apps.mjs';
import {inspectOaiPmh} from '../tools/oai-pmh-evidence.mjs';
import {runTemporal084} from '../tools/browser-temporal084.mjs';
import {closureEvidence070} from '../tools/owned-lifecycle070.mjs';
import {verificationSignals107} from '../tools/verification-signals107.mjs';

test('receipt separates browser page and native effects',()=>{
 const r=closureEvidence070({closed:true,closeRequest:'already-closed'},{scoped:true});
 assert.equal(r.providerClosed,true);
 assert.equal(r.nativeReconciliationRequired,true);
 assert.equal(r.nativeCleanupState,'unverified');
 assert.match(r.next,/PDF/);
 assert.equal(closureEvidence070({verification:{state:'absent-observed'}}).nativeReconciliationRequired,false);
});
test('catalogue finds human wording and identifies indirect native requirements',()=>{
 for(const [query,id] of Object.entries({'switch tab':'tabs','zavřít kartu':'closeOwned','přečíst stránku':'readPage',
  'jsem člověk':'pageReadiness','Are you human':'pageReadiness','Ceny zboží':'readProductOffer','shopping':'readProductOffer','stínový DOM':'readPage'})){
  assert.ok(describeCatalogue({query}).items.some(x=>x.id==='browser.'+id),query);
 }
 assert.equal(describeCatalogue({query:'random-no-intent-wxyz'}).matched,0);
 const route=name=>describeCatalogue({id:'browser.'+name,provider:'playwright-extension-pages'}).item.providerFit;
 for(const method of ['representationInfo','targetGraph','diagnoseAction','extractTargets','readTargetReference']){
  assert.equal(route(method).state,'native-route-unavailable',method);
  assert.ok(route(method).fallback);
 }
 assert.equal(route('readPage').state,'scoped-page-route');
 assert.equal(route('open').condition,'progressive:true');
 const signals=verificationSignals107();
 assert.ok(signals.phrase('control','Prosím, potvrďte, že jste z masa a kostí'));
 assert.ok(!signals.phrase('control','Polévka z masa a kostí'));
});
test('numeric CLI requires operands and refuses lossy decimals before comparison',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'devaiaye č '));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const call=(...args)=>spawnSync(process.execPath,[fileURLToPath(new URL('../bin/devaiaye.mjs',import.meta.url)),...args],
  {cwd:dir,env:{...process.env,DEVAIAYE_UPDATE_MODE:'manual'},encoding:'utf8'});
 assert.equal(call('update','--help').status,0);
 assert.notEqual(call('numeric','compare').status,0);
 const f=join(dir,'request.json');
 for(const [expected,actual,ok] of [['1.00000000000000001','1'],['1e-400','0'],['9007199254740993','9007199254740992'],['null','null'],['[]','[]'],['1.00','1',true],['0','0',true]]){
  await writeFile(f,'{"expected":'+expected+',"actual":'+actual+'}');
  const x=call('numeric','compare','--request-file',f);
  assert.ok(Number.isInteger(x.status));
  assert.equal(x.status===0,!!ok,expected+' '+x.stderr);
 }
 assert.throws(()=>compareNumericValues(1,1,{expectedUnit:'USD'}));
});
test('late observations, unknown indices and revisited virtual windows are distinct',async()=>{
 for(let atMs=0;atMs<30;atMs++){
  const client={leases:new Map([[1,{}]]),identity:async()=>({url:'https://test.invalid/',document:'D'}),readPage:async()=>({text:'ok'})};
  let t=0,delays=[];
  const clock={now(){return ++t},wall(){return Date.UTC(2026,1,1)+t},sleep:async ms=>{delays.push(ms);t+=Math.max(1,ms)}};
  await runTemporal084(client,1,{schedule:[{atMs}]},'timedObservations',clock);
  assert.ok(delays.every(ms=>ms>0));
  if(atMs===29)assert.ok(delays.length);
 }
 const win=(start,end,id)=>({start,end,revision:1,rows:[{id}]});
 assert.equal(analyzeVirtualWindows([win(0,0,'a'),win(1,1,'b')]).issues.length,0);
 assert.ok(analyzeVirtualWindows([win(0,'0','a')]).issues.length);
 assert.ok(analyzeVirtualWindows([win(0,0,'a'),win(1,1,'b'),win(2,2,'a')]).issues.some(x=>x.reason==='revisited window'));
});
test('an OAI record must answer the echoed identifier and a malformed token cannot mean end',()=>{
 const envelope=(body,verb='GetRecord',id='A')=>inspectOaiPmh('<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/"><responseDate>2026-03-29T01:00:00Z</responseDate><request verb="'+verb+'" identifier="'+id+'" metadataPrefix="oai_dc">https://example.test/</request><'+verb+'>'+body+'</'+verb+'></OAI-PMH>');
 const record='<record><header><identifier>A</identifier><datestamp>2024-02-29</datestamp></header><metadata><m:x xmlns:m="urn:example"/></metadata></record>';
 assert.equal(envelope(record).recordEvidence.usableActive,1);
 for(const x of [envelope(record,'GetRecord','B'),envelope(record+record),envelope(record.replace(' xmlns:m="urn:example"',''))])assert.equal(x.recordEvidence.usableActive,0);
 assert.equal(envelope(record+'<resumptionToken><x>more</x></resumptionToken>','ListRecords').continuation.state,'invalid');
 assert.equal(envelope(record+'<resumptionToken/>','ListRecords').continuation.state,'empty');
 for(const attr of ['cursor="-7"','cursor="3" completeListSize="1"','expirationDate="2026-02-29T00:00:00Z"']){
  assert.equal(envelope(record+'<resumptionToken '+attr+'>more</resumptionToken>','ListRecords').continuation.state,'invalid');
 }
});
test('currency decimal conventions and interrupted numbers remain distinct',()=>{
 const amount=(text,locale)=>priceCandidates({state:'observed',source:'rendered-text',text},locale).candidates[0]?.amount;
 assert.equal(Number(amount(new Intl.NumberFormat('fr-CH',{style:'currency',currency:'KWD',currencyDisplay:'code'}).format(1.234),'fr-CH')),1.234);
 for(const c of ['\u200B','\u200F','\u00AD','\u2060','\u200D','\u034F'])assert.equal(amount('1'+c+'500 Kč','cs-CZ'),undefined);
 assert.equal(Number(amount('1\u00a0500 Kč','cs-CZ')),1500);
 const c=priceCandidates({state:'observed',text:'(1,25 $\u00a0US)',source:'rendered-text'},'fr-CA').candidates[0];
 assert.equal(c.qualifier,'parenthesized');
});
test('Chrome consumers distinguish composed order, closed text, retained control meaning and changed rows',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-offer-terms-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const browser=await require('playwright').chromium.launch({channel:'chrome',headless:true});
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

 client.effect=async(_tab,{code},_a,_b,{checkActionResult})=>{
  const action=await runInNewContext('('+code+')',{performance})(page);
  checkActionResult(action);return action;
 };
 const read=options=>client.readPage(1,options);
 await page.evaluate(()=>{
  document.body.innerHTML='<main><span slot="s2">TWO</span><span slot="s1">ONE</span>orphan</main>'+
   '<details><summary>LABEL</summary>HIDDEN <b>SECRET</b></details>'+
   '<form><button title="tooltip" type="button" onclick="this.dataset.hit=1">OK</button><label>Choose<select><option>NOISE</option></select></label>'+
   '<div aria-disabled="true"><button type="button" onclick="this.dataset.hit=1">Off</button></div><input type="file"></form>'+
   '<table><tbody><tr data-key="alpha"><td><input value="a"></td></tr><tr><td>end</td></tr></tbody></table>';
  document.querySelector('main').attachShadow({mode:'open'}).innerHTML='<slot name="s1"></slot> | <slot name="s2"></slot>';
 });
 const light=await read({selector:'main'}),composed=await read({selector:'main',composed:true});
 assert.match(light.text,/TWOONEorphan/);
 assert.equal(composed.text,'ONE | TWO');
 assert.equal(composed.coverage.textComplete,true);
 assert.equal(composed.coverage.scope,'selected-open-shadow-slots-at-sample');
 assert.equal(light.coverage.scope,'selected-light-dom-at-sample');
 const excluded=await read({selector:'main',composed:true,exclude:['main']});
 assert.equal(excluded.coverage.textComplete,false);
 assert.equal(excluded.text,'');
 const clipped=await read({selector:'main',composed:true,maxNodes:2});
 assert.equal(clipped.coverage.textComplete,false);
 assert.equal(clipped.coverage.endReason,'maxNodes');
 const visible=await read({selector:'main',composed:true,visibility:'css-visible'});
 assert.equal(visible.text,'ONE | TWO');
 await assert.rejects(read({selector:'main',composed:true,gridStructure:true}),/composed/);
 assert.equal((await read({selector:'main',composed:true,maxChars:2,independentBudgets:true})).coverage.textComplete,false);
 assert.equal((await read({selector:'details',visibility:'css-visible'})).text,'LABEL');
 assert.match((await read({selector:'details'})).text,/HIDDEN/);
 await page.locator('details').evaluate(e=>e.open=true);
 assert.match((await read({selector:'details',visibility:'css-visible'})).text,/HIDDEN/);
 await page.evaluate(()=>{
  document.body.insertAdjacentHTML('beforeend','<section><style>section button::before{content:"Send "}</style><button>now</button><input placeholder="Your name"></section>');
 });
 const generated=(await client.semanticControls(1,{selector:'section'})).controls;
 assert.deepEqual(generated.map(x=>x.name),['Send now','Your name']);
 const items=(await client.semanticControls(1,{selector:'form'})).controls;
 assert.deepEqual(items.map(x=>x.name).slice(0,3),['OK','Choose','Off']);
 assert.equal(items[2].disabled,true);
 assert.equal(items[3].role,'button');
 const click=(i,expectedControl)=>client.semanticAction(1,{reference:items[i].reference,kind:'click',expectedControl,timeoutMs:2500});
 await assert.rejects(click(2),{code:'SEMANTIC_ACTION_BLOCKED',dispatch:'not-attempted'});
 const check={role:'button',name:'OK'};
 await page.locator('form').evaluate(e=>e.insertAdjacentHTML('afterend','<button id="twin">OK</button>'));
 await assert.rejects(click(0,check),{code:'SEMANTIC_CONTROL_MISMATCH',dispatch:'not-attempted'});
 await page.locator('#twin').evaluate(e=>e.remove());
 await page.locator('form button').first().evaluate(e=>e.textContent='Other');
 await assert.rejects(click(0,check),{code:'SEMANTIC_CONTROL_MISMATCH',dispatch:'not-attempted'});
 assert.equal(await page.locator('[data-hit]').count(),0);
 await page.locator('form button').first().evaluate(e=>e.textContent='OK');
 await click(0,check);
 assert.equal(await page.locator('[data-hit]').count(),1);
 await page.evaluate(()=>{
  document.body.insertAdjacentHTML('beforeend','<output>Before</output>');
  document.querySelector('button').onclick=()=>document.querySelector('output').textContent='OTHER';
 });
 const transition=()=>client.semanticAction(1,{reference:items[0].reference,kind:'click',expectedControl:check,
  expectedChange:{selector:'output',before:'Before',after:'Done'}});
 assert.equal((await transition()).applicationPostcondition,'text-transition-not-observed');
 await assert.rejects(transition(),{code:'SEMANTIC_PRIOR_STATE_MISMATCH',dispatch:'not-attempted'});
 await page.evaluate(()=>{
  document.querySelector('output').textContent='Before';
  document.querySelector('button').onclick=()=>document.querySelector('output').textContent='Done';
 });
 assert.equal((await transition()).applicationPostcondition,'text-transition-observed');
 for(const key of [true,false]){
  const grid=cursor=>read({selector:'table',includeFormValues:!key,gridPage:{rows:1,guardContinuation:true,...(cursor?{cursor}:{})}});
  const cursor=(await grid()).gridPage.nextCursor;
  assert.ok(cursor);
  await grid(cursor);
  if(key)await page.locator('tr').first().evaluate(e=>e.dataset.key='beta');
  else await page.locator('td input').fill('b');
  await assert.rejects(grid(cursor),/grid_continuation_changed/);
 }
});
