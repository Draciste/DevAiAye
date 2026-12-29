import test from 'node:test';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import path from 'node:path';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {fixture,disposable} from './retro-browser-fixture.mjs';
import {closeHttpFixture} from './fixtures/close-http-server.mjs';
import {auditAccessibilityPage} from '../tools/parity-artifacts.mjs';
import {runLighthouseFlow064} from '../tools/lighthouse/provider.mjs';

const rt=createRequire(new URL('../runtime/package.json',import.meta.url));
const document=ok=>`<!doctype html><html ${ok?'lang="cs"':''}><head><meta charset="utf-8">${ok?'<title>Kontrola</title>':''}<link rel="icon" href="data:,"></head>
 <body><main><h1>Skutečný obsah</h1><p>Čtení z lokální ukázky.</p><button>${ok?'Koupit':''}</button></main></body></html>`;
const ids=['button-name','html-has-lang','document-title'];

test('Independent axe adapter, production check, contaminated-document guard and keyboard observation',disposable,async t=>{
 const engine=process.env.DEVAIAYE_READER_ENGINE||'chrome';
 const {page}=await fixture(t,engine);
 const {AxeBuilder}=rt('@axe-core/playwright');
 const adapter=await page.context().newPage();
 await page.route('https://comparison.invalid/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:document(true)}));
 const check=page=>auditAccessibilityPage({page,acknowledgeCost:true});
 for(const ok of [false,true]){
  await page.setContent(document(ok));
  await adapter.setContent(document(ok));
  const result=await check(page);
  const external=await new AxeBuilder({page:adapter}).analyze();
  for(const id of ids){
   assert.equal(result.violations.some(v=>v.id===id),!ok,id);
   assert.equal(external.violations.some(v=>v.id===id),!ok,id);
  }
  assert.equal(await page.evaluate(()=>typeof window.axe),'undefined');
  await adapter.setContent(document(!ok));
  assert.equal((await check(adapter)).reason,'page-axe-present');
 }
 await page.goto('https://comparison.invalid/clean');
 await page.keyboard.press('Tab');
 assert.equal(await page.evaluate(()=>document.activeElement?.localName),'button');
 await page.evaluate(()=>document.querySelector('button').addEventListener('click',()=>document.body.dataset.receipt='OK',{once:true}));
 await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>document.body.dataset.receipt),'OK');
 await adapter.goto('data:text/html,'+encodeURIComponent(document(true)));
 assert.equal((await check(adapter)).violations.some(v=>ids.includes(v.id)),false);
});

test('Lighthouse reads emitted reports for a baseline, its correction and a repeated correction', {...disposable,timeout:180000}, async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'devaiaye-lighthouse-repeat-'));
 const profile=path.join(dir,'profile');
 const server=createServer((req,res)=>{
  if(!['/bad','/ok'].includes(req.url)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'});
  res.end(document(req.url==='/ok'));
 });
 let context;
 t.after(async()=>{
  try{await context?.close();}finally{try{await closeHttpFixture(server);}
   finally{await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200});}}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 context=await rt('playwright').chromium.launchPersistentContext(profile,{channel:'chrome',headless:true,
  args:['--remote-debugging-port=0','--remote-debugging-address=127.0.0.1']});
 const port=Number((await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);
 assert.ok(Number.isInteger(port)&&port>0);
 let run=0;
 for(const phase of ['bad','ok','ok']){
  const url='http://127.0.0.1:'+server.address().port+'/'+phase;
  const output=path.join(dir,'sample-'+(++run)+'.html');
  await runLighthouseFlow064({url,port,acknowledgeCost:true,mode:'navigation',profile:'observed',audits:ids,output});
  const data=JSON.parse(await readFile(output+'.json','utf8'));
  const actual=data.steps?.[0]?.lhr??data.steps?.[0]?.lighthouseResult??data.lhr??data;
  assert.equal(actual.finalDisplayedUrl??actual.requestedUrl,url);
  for(const id of ids)assert.equal(actual.audits[id].score,phase==='ok'?1:0,id);
 }
});
