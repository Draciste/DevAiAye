import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {runInNewContext} from 'node:vm';
import {BrowserAccess} from '../tools/browser-access.mjs';
import { inspectValueContext066 } from '../tools/value-context066.mjs';
import {batchEnvelope,validateExtractOptions,validateBatchEnvelope} from '../tools/browser-extraction.mjs';
import {priceCandidates} from '../tools/offer-money.mjs';
import {observePostcondition075,validateWaitForState} from '../tools/browser-workflow.mjs';
import {createAtomicReplacer} from '../tools/atomic-replace.mjs';
import {verificationSignals107} from '../tools/verification-signals107.mjs';
import {assessReadiness084} from '../tools/readiness-signals084.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));

test('extraction rejects unknown arguments at each boundary before acquisition',()=>{
 const good={rowSelector:'.row',fields:{price:{selector:'.price'}}};
 assert.doesNotThrow(()=>validateExtractOptions(good));
 for(const recipe of [{...good,scpoe:'.x'},{...good,maxRow:1},{...good,fields:{price:{selctor:'.x'}}}])
  assert.throws(()=>validateExtractOptions(recipe),{code:'INVALID_EXTRACTION_OPTION',dispatch:'not-attempted'});
 for(const input of [{items:[{type:'reader',options:{scpoe:'.x'}}]},{items:[{type:'discover',scope:'.x'}]},
  {items:[{type:'extract',recipe:good}],options:{maxVisisted:50}}])
  assert.throws(()=>validateBatchEnvelope(input),{code:'INVALID_EXTRACTION_OPTION'});
 assert.throws(()=>batchEnvelope({items:[],optons:{}}),{code:'INVALID_EXTRACTION_OPTION'});
});

test('localized prices agree with the formatter and retain uncertainty without language',()=>{
 const field=text=>({state:'observed',source:'rendered-text',text});
 let ambiguous=0;
 for(const locale of ['en-US','de-DE','cs-CZ','de-CH','en-IN','ar-EG','fr-FR','ja-JP']){
  for(const currency of Intl.supportedValuesOf('currency')){
   const format=new Intl.NumberFormat(locale,{style:'currency',currency,currencyDisplay:'code'});
   for(const input of [-1234567.89,1.234]){
    const text=format.format(input),expected=Number(input.toFixed(format.resolvedOptions().maximumFractionDigits));
    for(const language of [locale,undefined]){
     const {candidates,unresolved}=priceCandidates(field(text),language);
     if(!language&&!candidates.length){assert.equal(unresolved,true,text);ambiguous++;continue;}
     assert.equal(candidates.length,1,text);
     assert.equal(candidates[0].currency,currency,text);
     assert.equal(Number(candidates[0].amount),expected,text);
    }
   }
  }
 }
 assert.ok(ambiguous>0);
 for(const [text,amount] of [["CHF 1'234.56",'1234.56'],['12,970 円','12970'],['($14.00)','14.00']])
  assert.equal(priceCandidates(field(text)).candidates[0].amount,amount,text);
 for(const text of ['$141 99','$141\n.\n99','$1.2.34','CHF 1’23’45','KWD 1.234','$1e3','$1_234','$1–3','1_234 CHF','1–3 CHF'])
  assert.equal(priceCandidates(field(text)).candidates.length,0,text);
 assert.equal(priceCandidates({state:'observed',source:'price-parts',fragments:{major:{text:"1a234"},minor:{text:'56'},currency:{text:'CHF'}}}).candidates.length,0);
 assert.equal(priceCandidates({...field('$141 99'),declaredLabel:'$141.99'}).candidates[0].basis,'same-node-aria-label');
 assert.equal(priceCandidates({...field('$141 99'),declaredLabel:'$151.99'}).candidates.length,0);
});

test('count thresholds permit many matches and preserve exact-count and singleton semantics',async()=>{
 for(const count of [0,1,3]){
  const target={locator:()=>({count:async()=>count})};
  assert.equal((await observePostcondition075(target,{selector:'img',atLeast:1})).matched,count>=1);
  assert.equal((await observePostcondition075(target,{selector:'img',count:1})).matched,count===1);
 }
 assert.equal(validateWaitForState({selector:'.tile',atLeast:2}).atLeast,2);
 for(const args of [{atLeast:0},{selector:'.x',atLeast:1,count:1},{selector:'.x',atLeast:1,text:'x'}])
  assert.throws(()=>validateWaitForState(args));
});

test('failed ownership persistence never dispatches navigation or dependent tab reads',async t=>{
 const stateRoot=await mkdtemp(path.join(tmpdir(),'devaiaye-receipt-'));
 t.after(()=>rm(stateRoot,{recursive:true,force:true}));
 const client=new BrowserAccess('failed-save',{stateRoot});
 const commands=[];
 client.ensureSessionOrigin=async()=>{};
 client.info=async()=>({connectionDocument:'original-provider-document'});
 client.bridgeCall=async operation=>{
  commands.push(operation);
  assert.equal(operation,'tab.create');
  return {tabId:41,state:'enrolled'};
 };
 client.persistLeases=async()=>{throw Error('test-only write failure');};
 await assert.rejects(client.open('https://example.test/target',{id:'first'}),{
  code:'OPEN_PERSIST_FAILED',creationDispatch:'command-completed',navigationDispatch:'not-attempted'});
 await assert.rejects(client.targetCode(41,'return 42;'),{code:'OPEN_RECONCILE_REQUIRED'});
 const receipt=JSON.parse(await readFile(path.join(client.dir,'open-first.json'),'utf8'));
 assert.equal(receipt.state,'ownership-persistence-failed');
 assert.equal(receipt.tabId,41);
 assert.deepEqual(commands,['tab.create']);
});

test('media publication retries just the rename and propagates permanent errors',async()=>{
 for(const [platform,code,failures,expected] of [['win32','EPERM',3,4],['win32','EPERM',5,4],['win32','ENOENT',1,1],['linux','EPERM',1,1]]){
  let calls=0;
  const delays=[];
  const publish=createAtomicReplacer({platform,retryDelays:[100,1000,2000],wait:n=>delays.push(n),renameFile:async()=>{
   if(++calls<=failures)throw Object.assign(Error('rename'),{code});
  }});
  if(expected>failures)await publish('stage','final');else await assert.rejects(publish('stage','final'),{code});
  assert.equal(calls,expected);assert.equal(delays.length,expected-1);
 }
});

test('visible checking sentence needs corroboration bound to the same document',()=>{
 const phrase=verificationSignals107().phrase;
 assert.equal(phrase('status','Ověřujeme, že jste člověk.Může to několik sekund trvat.'),'cs');
 assert.equal(phrase('status','An article about verifying you are human.'),null);
 const binding={url:'https://example.test/',document:'a'};
 const base={before:binding,after:binding,checkingLanguage:'cs',markers:{},hints:[],refresh:[],coverage:{}};
 const sample={...base,providerFrameInventory:{providers:['cloudflare-turnstile']}};
 assert.equal(assessReadiness084(sample).hints[0].source,'visible-status-and-frame-inventory');
 assert.equal(assessReadiness084(base).hints.length,0);
 assert.equal(assessReadiness084({...sample,checkingLanguage:null}).hints.length,0);
 assert.equal(assessReadiness084({...sample,after:{...binding,document:'b'}}).hints.length,0);
});

test('Chrome structured results preserve table header identity, split prices, SVG and lower-bound waits',{skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:90000}, async t=>{
 const browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:true});
 t.after(()=>browser.close());
 const page=await browser.newPage();
 await page.setContent('<main id="card"><span id="split">$141 <sup>99</sup></span>'+
  '<svg width="200" height="50"><text id="money" y="24">EUR <tspan>12.50</tspan><tspan opacity="0"> EUR 99</tspan></text></svg>'+
  '<table><tr><th id="area" scope="colgroup" colspan="2">Area</th><th id="price">Price</th></tr>'+
  '<tr><td headers="area price" rowspan="2">10</td></tr></table><i></i><i></i></main>');
 const client=new BrowserAccess('bounded-evidence-test');
 client.leases.set(1,{connectionDocument:'fixture',claimGeneration:'fixture'});
 client.targetCode=async(_tab,body)=>body;
 client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})',{URL,setTimeout,performance})(page)));
 const read=()=>client.readPage(1,{selector:'table',gridStructure:true,collectControls:false});
 const table=await read(),cell=table.grid.rows[1].cells[0];
 assert.equal(table.grid.rows[0].cells[0].scope,'colgroup');
 assert.equal(table.grid.rows[0].cells[0].colspan,'2');
 assert.equal(cell.rowspan,'2');assert.deepEqual(cell.headers.map(h=>h.state),['same-table-header','same-table-header']);
 await page.locator('td').evaluate(el=>el.headers='area missing');
 const missing=await read();
 assert.equal(missing.grid.rows[1].cells[0].headers[1].state,'not-found');
 assert.equal(missing.coverage.representations.grid.complete,false);
 await page.locator('th').last().evaluate(el=>el.id='area');
 assert.equal((await read()).grid.rows[1].cells[0].headers[0].state,'ambiguous');
 for(const [selector,amount] of [['#money','12.50'],['#split','141.99']]){
  const result=await client.readProductOffer(1,{selector:'#card',fields:[{kind:'current-price',selector}]});
  assert.equal(result.prices['current-price'].values[0].amount,amount);
 }
 assert.equal((await client.waitForState(1,{selector:'i',atLeast:1,timeoutMs:1000})).state,'ready');
});
test('calendar, time-zone and epoch evidence distinguishes missing context from a unique instant', () => {
  const inspect = (raw, options = {}) => inspectValueContext066({ raw, ...options });
  assert.equal(inspect('1900-02-29').status, 'invalid');
  assert.equal(inspect('2000-02-29').status, 'identified');
  assert.equal(inspect('03/04/2024').status, 'ambiguous');
  const zone = { timeZone: 'Europe/Prague' };
  const overlap = inspect('2024-10-27T02:30', zone);
  assert.equal(overlap.status, 'ambiguous');
  assert.deepEqual(overlap.candidates, ['2024-10-27T00:30:00.000Z', '2024-10-27T01:30:00.000Z']);
  const gap = inspect('2024-03-31T02:30', zone);
  assert.equal(gap.status, 'unknown');
  assert.deepEqual(gap.candidates, []);
  assert.equal(inspect('2026-12-06t10:20:30.019000001z').instant,'2026-12-06T10:20:30.019000001Z');
  assert.equal(inspect('2026-10-25T02:30:18.250+02:00').instant,'2026-10-25T00:30:18.250Z');
  assert.equal(inspect('2026-12-06t10:20:30.019-00:00').status,'ambiguous');
  assert.deepEqual(inspect('2024-10-27T02:30:00.25',zone).candidates,
   ['2024-10-27T00:30:00.250Z','2024-10-27T01:30:00.250Z']);
  assert.equal(inspect(1, { kind: 'epoch' }).status, 'ambiguous');
  for (const [epochUnit, instant] of [['seconds', '1970-01-01T00:00:01.000Z'], ['milliseconds', '1970-01-01T00:00:00.001Z']]) {
    assert.equal(inspect(1, { kind: 'epoch', epochOrigin: 'unix', epochUnit }).instant, instant);
  }
});
