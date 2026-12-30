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
  {cwd:dir,env:{...process.env,DEVAIAYE_UPDATE_MODE:'manual'},encoding:'utf8',timeout:15000});
 assert.equal(call('update','--help').status,0);
 const missing=call('numeric','compare');
 assert.ifError(missing.error);
 assert.ok(Number.isInteger(missing.status)&&missing.status!==0);
 assert.match(missing.stdout+missing.stderr,/request-file/);
 const f=join(dir,'request.json');
 for(const [expected,actual,ok] of [['1.00000000000000001','1'],['1e-400','0'],['9007199254740993','9007199254740992'],['null','null'],['[]','[]'],['1.00','1',true],['0','0',true]]){
  await writeFile(f,'{"expected":'+expected+',"actual":'+actual+'}');
  const x=call('numeric','compare','--request-file',f);
  assert.ifError(x.error);
  assert.ok(Number.isInteger(x.status));
  assert.equal(x.status===0,!!ok,expected+' '+x.stderr);
 }
 for(const [expected,actual,options,equal,path,reason] of [
  [1,1,{},true],[1,2,{},false,'$','outside tolerance'],
  [0,0.5,{absolute:0.5},true],[0,0.501,{absolute:0.5},false,'$','outside tolerance'],
  [9,10,{relative:0.1},true],[8,10,{relative:0.1},false,'$','outside tolerance'],
  [1,1,{expectedUnits:'EUR',actualUnits:'CZK'},false,'units','unit mismatch'],
  [[[5,6]],[[5,7]],{},false,'$[0][1]','outside tolerance'],
  [[5],[5,6],{},false,'$','dimension mismatch']
 ]){
  await writeFile(f,JSON.stringify({expected,actual,options}));
  const r=call('numeric','compare','--request-file',f);
  assert.ifError(r.error);
  assert.equal(r.status,0,r.stderr);
  const out=JSON.parse(r.stdout);
  assert.equal(out.ok,true);
  assert.equal(out.result.equal,equal);
  assert.deepEqual(out.result.differences.map(x=>[x.path,x.reason]),equal?[]:[[path,reason]]);
 }
 for(const rows of [[],[{id:1},{id:2}]]){
  const window={rows,start:0,end:0,revision:'a'};
  assert.ok(analyzeVirtualWindows([window]).issues.some(x=>x.reason.includes('row count')));
  assert.equal(analyzeVirtualWindows([window],{boundsMode:'sparse'}).issues.length,rows.length?1:0);
 }
 assert.throws(()=>analyzeVirtualWindows([],{boundsMode:'spares'}),/bounds mode/);
 assert.throws(()=>compareNumericValues(1,1,{expectedUnit:'USD'}),/Invalid numeric options/);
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
 const envelope=(body,verb='GetRecord',id='A',attrs=verb==='GetRecord'?'identifier="'+id+'" metadataPrefix="oai_dc"':'resumptionToken="prior"',url='https://example.test/')=>
  inspectOaiPmh('<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/"><responseDate>2026-03-29T01:00:00Z</responseDate><request verb="'+verb+'" '+attrs+'>'+url+'</request><'+verb+'>'+body+'</'+verb+'></OAI-PMH>');
 const record='<record><header><identifier>A</identifier><datestamp>2024-02-29</datestamp></header><metadata><m:dc xmlns:m="http://www.openarchives.org/OAI/2.0/oai_dc/"/></metadata></record>';
 assert.equal(envelope(record).recordEvidence.usableActive,1);
 for(const [attrs,url,state] of [
  ['identifier="A"',undefined,'missing-metadata-prefix'],
  ['identifier="A" metadataPrefix=""',undefined,'empty-metadata-prefix'],
  [undefined,'','invalid-endpoint'],[undefined,'https://example.test/?metadataPrefix=mods','request-conflict']
 ]){
  const result=envelope(record,'GetRecord','A',attrs,url);
  assert.equal(result.requestEvidence.state,state);
  assert.equal(result.recordEvidence.usableActive,0);
 }
 assert.equal(envelope(record,'GetRecord','A','identifier="A"','https://example.test/?metadataPrefix=oai_dc').recordEvidence.usableActive,1);
 const unknown=envelope(record,'GetRecord','A','identifier="A"','https://example.test/?metadataPrefix=mods');
 assert.equal(unknown.selection.format.state,'list-required');
 assert.equal(unknown.selection.envelopeCandidates,1);
 assert.equal(unknown.recordEvidence.usableActive,0);
 for(const attrs of ['identifier="A" metadataPrefix="oai_dc"','resumptionToken="prior" metadataPrefix="oai_dc"'])
  assert.equal(envelope(record,'ListRecords','',attrs).recordEvidence.usableActive,0);
 for(const [suffix,expected] of [
  ['from="2024-02-29" until="2024-03-01" set="one:two"','arguments-observed'],
  ['from="2023-02-29"','invalid-date-range'],['from="2024-02-29" until="2024-02-28"','invalid-date-range'],
  ['from="2024-02-29" until="2024-03-01T10:00:00Z"','invalid-date-range'],['set="one::two"','invalid-set']
 ]){
  const res=envelope(record,'ListRecords','','metadataPrefix="oai_dc" '+suffix);
  assert.equal(res.requestEvidence.state,expected);
  assert.equal(res.recordEvidence.usableActive,0);
  if(expected==='arguments-observed')assert.equal(res.relevance.mismatch,1);
 }
 const estimate=envelope(record+'<resumptionToken cursor="2" completeListSize="2">keep</resumptionToken>','ListRecords');
 assert.equal(estimate.continuation.state,'single-observed');
 assert.equal(estimate.continuation.sizeWarning,'page-inconsistent-with-size-estimate');
 for(const x of [envelope(record,'GetRecord','B'),envelope(record+record),envelope(record.replace(' xmlns:m="http://www.openarchives.org/OAI/2.0/oai_dc/"',''))])assert.equal(x.recordEvidence.usableActive,0);
 assert.equal(envelope(record+'<resumptionToken><x>more</x></resumptionToken>','ListRecords').continuation.state,'invalid');
 assert.equal(envelope(record+'<resumptionToken/>','ListRecords').continuation.state,'empty');
 for(const attr of ['cursor="-7"','cursor="3" completeListSize="1"','expirationDate="2026-02-29T00:00:00Z"']){
  assert.equal(envelope(record+'<resumptionToken '+attr+'>more</resumptionToken>','ListRecords').continuation.state,'invalid');
 }
});
test('currency decimal conventions and interrupted numbers remain distinct',()=>{
 const amount=(text,locale)=>priceCandidates({state:'observed',source:'rendered-text',text},locale).candidates[0]?.amount;
 assert.equal(Number(amount(new Intl.NumberFormat('fr-CH',{style:'currency',currency:'KWD',currencyDisplay:'code'}).format(1.234),'fr-CH')),1.234);
 for(const c of ['\u200B','\u200F','\u00AD','\u2060','\u200D','\u034F','\u0301','\u2028','\u2029','\v','\u0085'])assert.equal(amount('1'+c+'500 Kč','cs-CZ'),undefined);
 for(const text of ['1/2 Kč','1⁄2 Kč','1∕2 Kč','1÷2 Kč','5× 100 Kč','2 + 500 Kč','CZK 5 × 2','2 / CZK 5']){
  const p=priceCandidates({state:'observed',source:'rendered-text',text},'cs-CZ');
  assert.equal(p.reason,'numeric-expression',text);
  assert.deepEqual(p.candidates,[]);
 }
 for(const locale of ['mr-IN','hi-IN','en-US','cs-CZ'])for(const currency of ['EUR','CZK','KWD','JPY']){
  const text=new Intl.NumberFormat(locale,{style:'currency',currency,currencyDisplay:'code'}).format(1234567);
  assert.equal(Number(amount(text,locale)),1234567,text);
 }
 assert.equal(Number(amount('1\u00a0500 Kč','cs-CZ')),1500);
 const c=priceCandidates({state:'observed',text:'(1,25 $\u00a0US)',source:'rendered-text'},'fr-CA').candidates[0];
 assert.equal(c.qualifier,'parenthesized');
});
test('Chrome consumers distinguish composed order, closed text, retained control meaning and changed rows',{skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:90000}, async t=>{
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
