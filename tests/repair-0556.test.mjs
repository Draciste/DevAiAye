import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { BrowserAccess } from '../tools/browser-access.mjs';

import { mcpErrorResult } from '../tools/mcp-result.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));

import {closureEvidence070} from '../tools/owned-lifecycle070.mjs';
import {verificationSignals107} from '../tools/verification-signals107.mjs';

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
import {openBrowserAsset,browserAssetRuntime} from '../tools/browser-asset-transfer.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';
import {describeParityContract} from '../tools/parity-contract.mjs';
import {assessBrowserEvidence,assessment059Schemas} from '../tools/evidence059.mjs';
import {parseAssetManifest} from '../tools/media-manifests.mjs';
import {workflowSchemas} from '../tools/browser-workflow.mjs';
import {validateAudit078} from '../tools/audit078.mjs';

test('key delays and stability cross both validators and preserve the original focus boundary',disposable,async t=>{
 const {page,client:c,set}=await setup(t);
 const valid=new (require('ajv'))({strict:false}).compile(workflowSchemas.actOn);
 const fill=value=>({kind:'fill',selector:'#x',value,postcondition:{selector:'#x',value},keyDelayMs:15,stabilityMs:50});
 for(const keyDelayMs of [0,1,500,501]){
  const input={...fill('AB'),keyDelayMs};
  const ok=keyDelayMs>0&&keyDelayMs<=500;
  assert.equal(valid(input),ok);
  if(ok)validateAudit078('actOn',input);else assert.throws(()=>validateAudit078('actOn',input));
 }
 for(const value of ['ABC','Žluťoučký','商品','e\u0301']){
  await set('<input id=x pattern="[0-9]+"><input id=y>');
  const {result}=await c.actOn(1,fill(value));
  assert.equal(result.verified,true);
  assert.equal(result.fieldState.valid,false);
  assert.equal(await page.locator('#x').inputValue(),value);
 }
 await set('<input id=x oninput="document.querySelector(\'#y\').focus()"><input id=y>');
 await assert.rejects(c.actOn(1,fill('ABC')),{code:'ACTION_FIELD_UNCONFIRMED'});
 assert.deepEqual(await page.locator('input').evaluateAll(ns=>ns.map(n=>n.value)),['A','']);
 await set('<input id=x oninput="setTimeout(()=>this.value=\'\',75)"><output>Received</output>');
 await assert.rejects(c.actOn(1,{...fill('A'),postcondition:{selector:'output',text:'Received'},stabilityMs:180}),{code:'ACTION_FIELD_UNCONFIRMED'});
});

test('selection by duplicate label refuses both orders and an exact value still selects once',disposable,async t=>{
 const {page,set,client:c}=await setup(t);
 for(const order of ['bc','cb']){
  await set('<select onchange="document.querySelector(\'output\').textContent=\'Saved\'"><option value=a>--</option>'+[...order].map(x=>'<option value='+x+'>Blue</option>').join('')+'</select><output>before</output>');
  const action={kind:'select',selector:'select',postcondition:{selector:'output',text:'Saved'}};
  await assert.rejects(c.actOn(1,{...action,value:'Blue',by:'label'}),{code:'ACTION_FIELD_BLOCKED'});
  assert.equal(await page.locator('select').inputValue(),'a');
  assert.equal((await c.actOn(1,{...action,value:'b',by:'value'})).result.verified,true);
  assert.equal(await page.locator('select').inputValue(),'b');
 }
});

test('negative text cannot weaken a retry and paint boundaries agree across readers',disposable,async t=>{
 const {page,set,client:c}=await setup(t);
 for(const [css,msg,ok] of [['','Not Saved',false],['height:0;contain:paint','Saved',false],['height:0;overflow:visible','Saved',true],
   ['mask-image:linear-gradient(black,black)','Saved',true],['mask-image:linear-gradient(transparent,transparent)','Saved',false],
   ['filter:opacity(0)','Saved',false],['display:contents;opacity:0','Saved',true]]){
  await set('<div style="'+css+'"><span id=s>before</span></div><button style="margin-top:110px" onclick="this.textContent+=1;document.getElementById(\'s\').textContent=\''+msg+'\'">Apply</button>');
  const post={selector:'#s',text:'Saved',textMode:'exact'};
  const task=c.actOn(1,{selector:'button',kind:'click',postcondition:post,postconditionMode:'transition',postconditionTimeoutMs:300});
  if(ok)assert.equal((await task).result.verified,true);
  else await assert.rejects(task,e=>{
   assert.equal(e.code,'ACTION_POSTCONDITION_NOT_OBSERVED');
   assert.equal(e.postconditionCheck.effectiveTextMode,'equals');
   assert.equal(mcpErrorResult(e).sameTabRead.textMode,'equals');
   return true;
  });
  assert.equal(await page.locator('button').innerText(),'Apply1');
  const read=await c.readPage(1,{selector:'#s',visibility:'css-visible'});
  assert.equal(read.text===msg,ok||msg==='Not Saved',css);
  assert.equal((await c.waitForState(1,{...post,textMode:'equals',timeoutMs:190,pollMs:25})).state==='ready',ok);
 }
});

test('offer meaning, stock ordering and generated warnings gate the actual downstream call',disposable,async t=>{
 const {client:c,set}=await setup(t);
 const spec={selector:'article',offerOwnerSelector:'article',stockRecordSelector:'.stock',priceLocale:'cs-CZ',fields:[{kind:'sku',selector:'.sku'},{kind:'variant',selector:'.variant',source:'checked-radio'},{kind:'current-price',selector:'.price'},{kind:'branch',selector:'.branch'},{kind:'branch-stock',selector:'.count'},{kind:'stock-source',selector:'.source'},{kind:'stock-variant',selector:'.size'}],verifyOffer:{currencyCode:'CZK',expected:{sku:'A42',variant:'L',branch:'Praha','stock-source':'Prodejna'},minimumStock:{kind:'branch-stock',units:3}}};
 const orig=c.readPage.bind(c);let actual=0;c.readPage=async(...args)=>{if(args[1]?.selector==='#w')actual++;return orig(...args)};
const render=(price="1 290 Kč",qty="4 ks",more="",css="")=>'<style>.price{font:22px Arial} .other{margin-top:70px}'+css+'</style><article lang="cs-CZ"><div class=price>'+price+'</div><div class=other><span class=sku>A42</span><input type=radio class=variant checked value=L><div class=stock><span class=branch>Praha</span> <span class=source>Prodejna</span> <span class=size>L</span> <span class=count>'+qty+'</span> '+more+'</div></div></article><p id=w>Next</p>';

 for(const [price,qty,more,css,expected] of [
  ['0 Kč',,,,1],['1 290,- Kč','4 ks skladem',,,1],['Kč 1 290,-','Skladem 4 ks',,,1],
  ...['Stará cena 1 290 Kč','Košík 0 Kč','K dopravě zdarma zbývá 1 290 Kč','Dobírka 49 Kč',
   'Výše slevy 1 290 Kč','Předobjednávka 1 290 Kč','1 290 Kč / kg'].map(s=>[s,,,,0]),
  ['<span>1 290 Kč</span>',,,'.price span::after{content:" / kg"}',0],
  [,,,'.price{filter:opacity(0)}',0],[,,,'.count::after{content:" Není skladem"}',0],
  [,, '0 ks rezervováno',,1],[,,'K odběru 0 ks',,0],[,,'Dostupných kusů: 0',,0]
 ]){
  await set(render(price,qty,more,css));actual=0;
  await c.runWorkflow(1,{runId:'iq-'+randomUUID(),sourcePolicy:'document',plan:{preset:'read',steps:[
   {id:'p',kind:'read',method:'readProductOffer',args:spec},{id:'downstream',kind:'read',method:'readPage',dependsOn:['p'],args:{selector:'#w',collectControls:false}}
  ]}});
  assert.equal(actual,expected,JSON.stringify([price,qty,more,css]));
 }
});

test('fresh confirmation survives a neutral wrapper but rejects a new stock qualification on resume',{...disposable,timeout:120000},async t=>{
 const {client:c,set}=await setup(t);
 const spec={selector:'article',offerOwnerSelector:'article',stockRecordSelector:'.stock',priceLocale:'cs-CZ',fields:[{kind:'sku',selector:'.sku'},{kind:'variant',selector:'.variant',source:'checked-radio'},{kind:'current-price',selector:'.price'},{kind:'branch',selector:'.branch'},{kind:'branch-stock',selector:'.count'},{kind:'stock-source',selector:'.source'},{kind:'stock-variant',selector:'.size'}],verifyOffer:{currencyCode:'CZK',expected:{sku:'A42',variant:'L',branch:'Praha','stock-source':'Prodejna'},minimumStock:{kind:'branch-stock',units:3}}};
 const orig=c.readPage.bind(c);let actual=0;c.readPage=async(...args)=>{if(args[1]?.selector==='#w')actual++;return orig(...args)};
const render=(price="1 290 Kč",qty="4 ks",more="",css="")=>'<style>.price{font:22px Arial} .other{margin-top:70px}'+css+'</style><article lang="cs-CZ"><div class=price>'+price+'</div><div class=other><span class=sku>A42</span><input type=radio class=variant checked value=L><div class=stock><span class=branch>Praha</span> <span class=source>Prodejna</span> <span class=size>L</span> <span class=count>'+qty+'</span> '+more+'</div></div></article><p id=w>Next</p>';

 for(const wrap of [true,false])for(const [more,css,expected] of [['','',1],['0 ks rezervováno','',1],['0 ks připraveno k odběru','',0],['',' .count::after{content:" Není skladem"}',0]]){
  const show=detail=>wrap?detail:detail.replace('<div class=other>','').replace('</div></div></article>','</div></article>');
  const runId='iq-'+randomUUID();
  const go=resume=>c.runWorkflow(1,{runId,resume,persist:true,plan:{preset:'read',steps:[
   {id:'p',kind:'read',method:'readProductOffer',args:{...spec,verifyOffer:{...spec.verifyOffer,resumePolicy:'revalidate'}}},
   {id:'next',kind:'read',method:'readPage',dependsOn:['p'],precondition:{selector:'#ready',timeoutMs:2000},args:{selector:'#w',collectControls:false}}
  ]}});
  await set(show(render()));actual=0;
  const initial=await go(false);assert.equal(actual,0);
  assert.equal(initial.steps[0].status,'completed');
  await set(show(render(undefined,undefined,more,css))+'<span id=ready>yes</span>');
  if(expected){
   const resumed=await go(true);
   assert.equal(resumed.steps[1].status,'completed',JSON.stringify(resumed.steps[1]));
  }else await assert.rejects(go(true),{code:'BATCH_OFFER_INVALIDATION_REQUIRED'});
  assert.equal(actual,expected,JSON.stringify([wrap,more,css]));
 }
});

test('multiple scopes, clipped controls and byte limits keep their evidence distinct',disposable,async t=>{
 const {client:c,set}=await setup(t);
 for(const reversed of [true,false]){
  const pair=['<section hidden><button>Praha</button></section>','<section><button>Brno</button></section>'];
  await set((reversed?pair.reverse():pair).join(''));
  const check=options=>c.controlCandidates(1,{selector:'section',visibleOnly:true,detail:'evidence',...options});
  const unique=await check({});
  assert.equal(unique.coverage.endReason,'scope_ambiguous');
  assert.equal(unique.coverage.scopeSelection.matchesObserved,2);
  assert.equal(unique.coverage.completeWithinCollectedRepresentation,false);
  assert.equal((await check({scopeMode:'first'})).coverage.returnedRows,reversed?1:0);
  assert.equal((await check({scopeMode:'all'})).coverage.returnedRows,1);
  assert.equal((await check({selector:'section:not([hidden])'})).coverage.returnedRows,1);
  await assert.rejects(check({selector:'section:has-text("Brno")'}),e=>['UNSUPPORTED_SELECTOR','INVALID_ARGUMENT'].includes(e.code));
 }
 await set('<section style="height:0;overflow:hidden"><button>Should not surface</button></section>');
 assert.equal((await c.controlCandidates(1,{selector:'section',visibleOnly:true,detail:'evidence'})).coverage.returnedRows,0);
 await set('<button>Český 日本語</button>'.repeat(40));
 const short=await c.controlCandidates(1,{detail:'evidence',maxRows:50,maxBytes:4096});
 assert.equal(short.coverage.endReason,'maxBytes');
 assert.equal(short.coverage.completeWithinCollectedRepresentation,false);
 assert.ok(Buffer.byteLength(JSON.stringify(short))<=4096);
 assert.ok((await c.controlCandidates(1,{maxRows:50,maxBytes:200000})).coverage.returnedRows>short.coverage.returnedRows);
});

test('viewport propagation differs from a nested clip and an explicit root scrollport',disposable,async t=>{
 const {client:c,set}=await setup(t);
 for(const [css,expected] of [['body{height:0;overflow:auto}',true],['body{height:0;overflow:hidden}',true],
 ['html{overflow:auto}body{height:0;overflow:hidden}',false],['section{height:0;contain:paint}',false]]){
  await set('<style>*{margin:0}'+css+'</style><section><h1>Confirmation</h1></section>');
  const x=await c.readPage(1,{selector:'body',visibility:'css-visible'});
  assert.equal(x.text.includes('Confirmation'),expected,css);
 }
});

test('localized challenges, paired interstitial signals and passive article counterexamples',disposable,async t=>{
 const {client:c,page}=await setup(t);
 const {phrase}=verificationSignals107();
 assert.equal(phrase('control','Nejsem bot'),'cs');
 assert.equal(phrase('control','ロボットではありません'),'ja');
 assert.equal(phrase('control','Článek o Nejsem bot'),null);
 for(const [path,title,kind] of [['/blocked','Robot or human?','access-check-candidate'],
  ['/reject_sorry.htm','Maintenance','maintenance-candidate'],['/story','Robot or human?',undefined],['/blocked','Normal article',undefined]]){
  const url='https://observation.invalid'+path;
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>'+title+'</title><h1>'+title+'</h1><p>Article</p>'}));
  await page.goto(url);
  const x=await c.pageReadiness(1,{detail:'full'});
  assert.equal(x.interstitial?.kind,kind);
  if(kind)assert.equal(x.state,'pending');
  await page.unroute(url);
 }
});

test('a full final chunk carries EOF only when the stream itself ended',disposable,async t=>{
 const {client:c,page}=await setup(t);
 const base='http://127.0.0.1:19037';
 await page.route(base+'/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Asset test</title>'}));
 await page.goto(base+'/');
 for(const length of [0,16383,16384,16385,32768,32769]){
  const url=base+'/part'+length;
  const bytes=Buffer.from(Array.from({length},(_,i)=>i%239));
  await page.route(url,route=>route.fulfill({body:bytes,contentType:'application/octet-stream'}));
  const result=await openBrowserAsset(c,1,url,{chunkBytes:16384,acknowledgeBrowserTrust:true});
  try{
   const chunks=[];
   for await(const part of result.body){
    assert.ok(part.length<=16384);
    chunks.push(part);
   }
   assert.deepEqual(Buffer.concat(chunks),bytes);
   assert.equal(result.transferMetrics.endOfStreamObserved,true);
   assert.equal(result.transferMetrics.returnedBytes,length);
   assert.ok(result.transferMetrics.eofElapsedMs>=result.transferMetrics.openElapsedMs);
   assert.ok(result.transferMetrics.maxReturnedChunkBytes<=16384);
  }finally{await result.close();}
 }
});

test('published catalogue leads with the intended operation without invoking suggestions',()=>{
 for(const [query,id] of [['cena','readProductOffer'],['skladem','readProductOffer'],['keyDelayMs','actOn'],['autocomplete','actOn'],
  ['našeptávač','actOn'],['snímek obrazovky','captureParityVisual'],['stránkování','traverse'],['vyplnit formulář','fillForm']]){
  const results=describeCatalogue({query,limit:3}).items;
  assert.ok(results.some(x=>x.id==='browser.'+id),query);
  if(query==='cena')assert.equal(results[0].id,'browser.readProductOffer');
 }
 assert.equal(describeCatalogue({query:'nonsensezzq1222'}).matched,0);
 const info=describeCatalogue({id:'browser.actOn'}).item.preparation;
 assert.equal(info.sample,'template');
 assert.ok(info.missingRequiredKeys.includes('postcondition'));
 for(const [query,target] of [['browser.findControls','controlCandidates'],['browser.performAction','actOn']])
  assert.throws(()=>describeParityContract(query),e=>e.dispatch==='not-attempted'&&e.suggestedSchemaIds.includes('browser.'+target));
});

test('canonical observation time, threshold and inventory completeness are distinct from validity',()=>{
 const valid=new (require('ajv'))({strict:false}).compile(assessment059Schemas.assessBrowserEvidence);
 const check=observedAt=>({mode:'freshness',evidence:{observedAt,referenceAt:'2026-03-29T00:00:00.000Z',maxAgeMs:10000}});
 for(const ts of ['2026-03-28T23:59:50Z','2026-03-29T00:59:50.000+01:00']){
  assert.equal(valid(check(ts)),false);
  assert.throws(()=>assessBrowserEvidence(check(ts)),{code:'INVALID_OBSERVATION_TIME'});
 }
 assert.throws(()=>assessBrowserEvidence(check('2026-02-30T00:00:00.000Z')),{code:'INVALID_OBSERVATION_TIME'});
 assert.equal(assessBrowserEvidence(check('2026-03-28T23:59:50.000Z')).result.ageThresholdExceeded,false);
 assert.equal(assessBrowserEvidence(check('2026-03-28T23:59:49.999Z')).result.ageThresholdExceeded,true);
 assert.throws(()=>assessBrowserEvidence(check('2026-03-29T00:00:00.001Z')),{code:'INVALID_OBSERVATION_INTERVAL'});
 const gltf=parseAssetManifest({asset:{version:'2.0'},buffers:[{uri:'a'},{uri:'b',byteLength:0},{uri:'c',byteLength:2}]},'https://example.invalid/x');
 assert.equal(gltf.coverage.completeInventory,true);
 assert.deepEqual(gltf.warnings.map(x=>x.kind),['missing-buffer-length','zero-buffer-length']);
 assert.deepEqual(gltf.resources.map(x=>x.expected.bytes),[undefined,undefined,2]);
});

test('lost page, successful transport and native closure remain independent',()=>{
 const close=closureEvidence070({closed:true,closeRequest:'already-closed'},{scoped:true});
 assert.equal(close.closeDispatch,'skipped');
 assert.equal(close.nativeClosureVerified,false);
 assert.equal(close.closedScope,'provider-page');
 assert.equal(close.automaticReplay,false);
 assert.equal(close.nativeReconciliationRequired,true);
});

test('synchronous reader sees EOF in the last full block and preserves a pending next block',async()=>{
 const entries=new Map();
 const ctx={Symbol,location:{href:'https://example.test/'},performance:{timeOrigin:1},setTimeout,clearTimeout,btoa,entries};
 const call=runInNewContext('globalThis[Symbol.for("DevAiAye.assetReaders.v1")]=entries;('+browserAssetRuntime.toString()+')',ctx);
 for(const tail of ['eof','extra','error']){
  const data=[new Uint8Array(32768),...(tail==='extra'?[new Uint8Array([99])]:[])];
  entries.set('test',{at:0,eof:false,reader:{read:async()=>{
   if(data.length)return {done:false,value:data.shift()};
   if(tail==='error')throw Error('missing EOF');
   return {done:true};
  }}});
  const read=()=>call({source:{document:'1',url:ctx.location.href},id:'test',op:'read',chunkBytes:16384});
  const first=await read(),second=await read();
  assert.equal(first.bytes,16384);
  assert.equal(first.endOfStream,false);
  assert.equal(second.bytes,16384);
  assert.equal(second.endOfStream,tail==='eof');
  if(tail==='extra')assert.equal((await read()).data,'Yw==');
  if(tail==='error')assert.equal((await read()).failure,'stream-error');
 }
});

test('open component advice covers mixed content and validates a main body suggestion',disposable,async t=>{
 const {page,client:c,set}=await setup(t);
 await set('<h1>Title</h1><x-slot><span>Light</span></x-slot>');
 await page.evaluate(()=>document.querySelector('x-slot').attachShadow({mode:'open'}).innerHTML='<strong>Extra</strong><slot></slot>');
 const small=await c.readPage(1,{selector:'body',collectControls:false});
 assert.ok(small.text.includes('Title'));
 assert.ok(small.coverage.nextSteps.some(x=>x.optionsHint?.composed===true));
 const full=await c.readPage(1,{selector:'body',collectControls:false,composed:true});
 assert.ok(full.text.includes('Extra'));
 assert.equal(full.text.match(/Light/g)?.length,1);
 await page.evaluate(()=>{
  const html=document.createElement('html');
  html.appendChild(document.createElement('body'));
  document.querySelector('x-slot').shadowRoot.appendChild(html);
 });
 for(const selector of ['body','html > body']){
  await assert.rejects(c.readPage(1,{selector}),e=>e.code==='READ_PAGE_SCOPE_AMBIGUOUS'&&e.diagnostic?.nextStep?.options.selector===':root > body');
 }
 assert.ok((await c.readPage(1,{selector:':root > body'})).text.includes('Title'));
});

test('short same-origin replies can share a bridge call while explicit ceilings survive',async()=>{
 const url='http://127.0.0.1:23456/fixture';
 for(const [cap,calls] of [[65536,1],[16384,2]]){
  let requests=0,remaining=32768;
  const client={leases:new Map([[2,{tabId:2,connectionDocument:'source',claimGeneration:'current'}]]),session:'fixture',identity:async()=>({url,document:'fixture'}),
   async targetCode(_tab,code){return runInNewContext('(target=>{'+code+'})')({evaluate:(_fn,value)=>value});},
   async run(req){
    if(req.op==='close')return {closed:true};
    if(req.op==='open')return {status:200,headers:{'content-length':'32768'},headerVisibility:{contentEncoding:'absent-same-origin'}};
    requests++;
    assert.ok(req.chunkBytes<=cap);
    const bytes=Math.min(req.chunkBytes,remaining);
    remaining-=bytes;
    return {data:Buffer.alloc(bytes,66).toString('base64'),bytes,done:false,endOfStream:remaining===0};
   }};
  const result=await openBrowserAsset(client,2,url,{maxChunkBytes:cap,chunkBytes:16384});
  const chunks=[];
  try{for await(const data of result.body)chunks.push(data);}finally{await result.close();}
  assert.deepEqual(chunks.map(x=>x.length),[16384,16384]);
  assert.equal(requests,calls);
  assert.equal(result.transferMetrics.endOfStreamObserved,true);
  assert.ok(result.transferMetrics.cleanupElapsedMs>=0);
 }
});

test('semantic click preserves provider interception separately from subsequent target geometry',disposable,async t=>{
 const {client:c,page,set}=await setup(t);
 await set('<button onclick="this.textContent+=1">Apply</button><div style="position:fixed;inset:0"></div>');
 const reference=(await c.semanticControls(1)).controls[0].reference;
 await assert.rejects(c.semanticAction(1,{kind:'click',reference,timeoutMs:4000}),e=>{
  const report=mcpErrorResult(e);
  assert.equal(report.code,'SEMANTIC_ACTION_UNCONFIRMED');
  assert.equal(report.targetDiagnostic.providerStage,'pointer-interception-reported');
  assert.equal(report.effectUnknown,true);
  assert.equal(report.outcome.replay,'reconcile-first');
  return true;
 });
 assert.equal(await page.locator('button').innerText(),'Apply');
});
