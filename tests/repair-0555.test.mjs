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
import {readPlan} from '../tools/test-qualification.mjs';
import {acquireAsset,validateTransferResponse} from '../tools/asset-transfer.mjs';
import {readFile} from 'node:fs/promises';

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

test('unverified Page loss cannot be promoted to native absence or group removal',()=>{
 for(const r of [{nativeTabClosure:'unverified'},{nativeCleanupState:'unverified'},{},{closeRequest:'already-closed'}]){
  const item=closureEvidence070({...r,closed:true,verification:{state:'absent-observed'}},{scoped:true});
  assert.equal(item.verification.state,'unknown');
  assert.equal(item.nativeReconciliationRequired,true);
  assert.equal(item.nativeTabState,'unverified');
  assert.equal(item.groupState,'unverified');
  assert.equal(item.automaticReplay,false);
 }
 for(const [request,dispatch] of [['pending','pending'],['returned','returned'],['already-closed','skipped'],['rejected','failed'],[undefined,'unknown']]){
  const r=closureEvidence070({closed:true,closeRequest:request,verification:{state:'page-closure-observed',evidenceScope:'provider-page'}});
  assert.equal(r.closeDispatch,dispatch);
  assert.equal(r.providerPageClosed,true);
  assert.equal(r.basis,'provider-page');
 }
 const observed={closed:true,verification:{state:'page-closure-observed'},tabWitness:{state:'removed',nativeTabId:7,basis:'paired-tab-witness'}};
 for(const pairedNativeTabId of [undefined,8,7]){
  const receipt=closureEvidence070(observed,{pairedNativeTabId});
  assert.equal(receipt.nativeTabState,pairedNativeTabId===7?'absent-observed':'unverified');
  assert.equal(receipt.groupState,'unverified');
 }
 const positive=closureEvidence070({verification:{state:'absent-observed',evidenceScope:'native-tab'}});
 assert.equal(positive.nativeTabState,'absent-observed');
 assert.equal(positive.groupState,'unverified');
});

test('observer uses the original sender, distinguishes replacement, move, worker restart and removal',async()=>{
 const source=await readFile(new URL('../tools/tab-witness/witness.js',import.meta.url),'utf8');
 const manifest=JSON.parse(await readFile(new URL('../tools/tab-witness/manifest.json',import.meta.url),'utf8'));
 assert.equal(manifest.permissions,undefined);
 assert.equal(manifest.host_permissions,undefined);
 let listeners={},tick=0,present=true;
 const on=key=>({addListener:f=>{listeners[key]=f;}});
 const chrome={runtime:{onMessageExternal:on('msg')},tabs:{onCreated:on('created'),onRemoved:on('gone'),onDetached:on('out'),onAttached:on('in'),onReplaced:on('replace'),
  async get(id){assert.equal(id,7);if(!present)throw Error('missing');return {id,windowId:3,incognito:false,title:'secret'};}}};
 const restart=()=>runInNewContext(source,{chrome,crypto:globalThis.crypto,performance:{now:()=>tick}});
 restart();
 const challenge='a'.repeat(32),origin='http://127.0.0.1:50501';
 const msg=(data,id=7,override={})=>new Promise(resolve=>{
  let answered=false;
  const wait=listeners.msg({...data,challenge},{origin,url:origin+'/devaiaye/'+challenge,tab:{id,incognito:false,windowId:3},documentId:'D',frameId:0,...override},v=>{answered=true;resolve(v);});
  if(!wait&&!answered)resolve(null);
 });
 assert.equal(await msg({op:'bind'},7,{frameId:1}),null);
 assert.equal(await msg({op:'bind'},7,{url:origin+'/other'}),null);
 const bound=await msg({op:'bind',id:666});assert.equal(bound.id,7);
 const q={...bound,op:'observe'};
 listeners.created({openerTabId:6,id:20,incognito:false});
 listeners.created({openerTabId:7,id:21,incognito:true});
 assert.equal((await msg(q,8)).childEvents,undefined);
 listeners.created({openerTabId:7,id:22,incognito:false,title:'secret'});
 listeners.created({openerTabId:7,id:23,incognito:false});
 listeners.gone(22);
 assert.deepEqual({...((await msg(q,8)).childEvents)},{opened:2,withoutRemoval:1,incomplete:false});
 listeners.replace(24,23);
 assert.deepEqual({...((await msg(q,8)).childEvents)},{opened:2,withoutRemoval:0,incomplete:true});
 assert.equal(await msg({...q,id:99},8),null);
 assert.equal(await msg({...q,epoch:'wrong'},8),null);
 assert.equal(await msg(q),null);
 listeners.gone(8);listeners.out(7);listeners.in(7);
 const seen=await msg(q,8);
 assert.equal(seen.state,'present');assert.equal(seen.moved,true);
 assert.equal(JSON.stringify(seen).includes('secret'),false);
 present=false;assert.equal((await msg(q,8)).state,'unverified');
 listeners.gone(7);assert.equal((await msg(q,8)).state,'removed');
 present=true;assert.equal((await msg(q,8)).state,'conflict');
 listeners.replace(12,7);assert.equal((await msg(q,8)).state,'replaced');
 restart();assert.equal(await msg(q,8),null);
 const b2=await msg({op:'bind'});tick=900001;assert.equal(await msg({...b2,op:'observe'},8),null);
});

test('language signatures survive invisible separators without accepting prose',()=>{
 const {phrase}=verificationSignals107();
 for(const x of ['Nejsem ro\u200bbot','Nejsem\u00a0robot','Nejsem\u200b robot'])assert.equal(phrase('control',x),'cs');
 assert.equal(phrase('status','Kontrola, či je pripojenie bezpečné'),'sk');
 assert.equal(phrase('status','Please wait while we verify your browser'),'en');
 assert.equal(phrase('control','Jak funguje CAPTCHA'),null);
 assert.equal(phrase('control','Nejsem robot je název filmu'),null);
});

test('transfer and test-plan failures retain their real boundary',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'devaiaye-plan-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'plan.json');
 await writeFile(file,JSON.stringify({schema:1,files:{x:['0 ok']},offres:{a:'allow'}}));
 assert.throws(()=>readPlan(file),/Invalid test plan/);
 const headers={etag:'"new"','content-range':'bytes 1-3/4','content-length':'3'};
 const req={offset:1,validator:{type:'etag',value:'"old"'},total:4};
 assert.throws(()=>validateTransferResponse(206,headers,req),{code:'ASSET_VALIDATOR_CHANGED'});
 assert.equal(validateTransferResponse(206,{...headers,etag:'"old"'},req).expectedBytes,3);
 const error=Object.assign(new Error('deadline'),{code:'ASSET_BROWSER_READER_FAILED',phase:'end-of-stream',readerFailure:'deadline'});
 assert.equal(mcpErrorResult(error).transferDecision.automaticReplay,false);
 for(const length of [3,4,5]){
  const output=join(dir,'asset-'+length);
  const openResponse=async()=>({status:200,headers:{'content-length':String(length)},
   transferMetrics:{returnedBytes:3,endOfStreamObserved:false},body:(async function*(){
    yield Buffer.from('abc');
    throw Object.assign(Error('no EOF'),{code:'ASSET_BROWSER_READER_FAILED',phase:'response-body',readerFailure:'deadline'});
   })()});
  await assert.rejects(acquireAsset({url:'https://example.org/doc',transport:'browser',output,openResponse,
   maxBytes:4,acknowledgeRequest:true}),asyncError=>{
    const phase=length===3?'end-of-stream':length===4?'response-body':'response-headers';
    assert.equal(asyncError.phase,phase,asyncError.message);
    if(length===5)assert.equal(asyncError.code,'ASSET_BODY_LIMIT');
    else assert.equal(mcpErrorResult(asyncError).readerProgress.phase,phase);
    return true;
   });
  await assert.rejects(readFile(output),{code:'ENOENT'});
  if(length<5){
   const meta=JSON.parse(await readFile(output+'.part.json','utf8'));
   assert.equal(meta.phase,length===3?'end-of-stream':'response-body');
   assert.equal(meta.endOfStreamObserved,false);
  }
 }
});

test('Chrome values are checked before input, after input and across alternate field paths',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 for(const [type,initial,value,attr] of [
  ['date','2024-02-29','2023-02-29',''],['text','ok','abc','aria-readonly=TRUE'],['range','50','123',''],
  ['text','Z','😊','maxlength=1'],['text','abc','A\nB',''],['week','2021-W01','2021-W53',''],['time','17:59','24:01','']
 ]){
  await set(`<form><input type="${type}" id=f value="${initial}" ${attr} oninput="window.n++"></form>`);
  await page.evaluate(()=>{window.n=0;});
  const ctl=(await c.semanticControls(1)).controls[0];
  if(attr.includes('readonly')){assert.equal(ctl.editable,false);assert.equal(ctl.readOnly,true);}
  await assert.rejects(c.semanticAction(1,{reference:ctl.reference,kind:'fill',value}),{code:'SEMANTIC_ACTION_BLOCKED',dispatch:'not-attempted'});
  await assert.rejects(c.actOn(1,{selector:'#f',kind:'fill',value,postcondition:{selector:'#f',value}}),e=>e.dispatch==='not-attempted');
  for(const fillMethod of ['playwright','native-dom']){
   const x=await c.fillForm(1,{scope:'form',stages:[[{target:{selector:'#f'},kind:'fill',fillMethod,value}]],valueVerification:'require-match',timeoutMs:3000});
   assert.equal(x.status,'not-attempted');
  }
  assert.equal(await page.inputValue('#f'),initial);
  assert.equal(await page.evaluate(()=>window.n),0);
 }
 await set('<input type=date value=2024-02-29>');
 const reference=(await c.semanticControls(1)).controls[0].reference;
 for(const value of ['2028-02-29','']){
  assert.equal((await c.semanticAction(1,{reference,kind:'fill',value})).result.verified,true);
  assert.equal(await page.inputValue('input'),value);
 }
 await set('<input oninput="this.value=this.value.toUpperCase()">');
 const current=(await c.semanticControls(1)).controls[0];
 await assert.rejects(c.semanticAction(1,{reference:current.reference,kind:'fill',value:'abc'}),{code:'SEMANTIC_ACTION_UNCONFIRMED',effectUnknown:true});
 assert.equal(await page.inputValue('input'),'ABC');
});

test('native option pages preserve disabled, selected and label evidence across ancestors',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 const options='<select id=s><optgroup label="group"><option>A</option><option selected>B</option></optgroup><option>C</option><option disabled>D</option></select>';
 for(const [before,after,flags] of [['','',[false,false,false,true]],['<fieldset disabled>','</fieldset>',[true,true,true,true]],
  ['<fieldset disabled><legend>','</legend></fieldset>',[false,false,false,true]],['<div aria-disabled="TRUE">','</div>',[true,true,true,true]],['<div inert>','</div>',[true,true,true,true]]]){
  await set(before+options+after);
  const x=await c.semanticOptions(1,{selector:'#s'});
  assert.deepEqual(x.options.map(o=>o.disabled),flags);
  assert.deepEqual(x.options.map(o=>o.selected),[false,true,false,false]);
  assert.deepEqual(x.options.map(o=>o.label),['A','B','C','D']);
 }
 await set('<fieldset>'+options+'</fieldset>');
 const x=await c.semanticOptions(1,{selector:'#s',limit:2});assert.ok(x.nextCursor);
 await page.evaluate(()=>{document.querySelector('fieldset').disabled=true;});
 await assert.rejects(c.semanticOptions(1,{selector:'#s',limit:2,cursor:x.nextCursor}),{code:'SEMANTIC_CURSOR_STALE'});
});

test('visual clipping and slotted exclusions cannot authorize an action outcome',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 for(const [css,child,expected] of [
  ['overflow:hidden','display:block;margin-top:55px',false],['overflow:clip;display:flow-root','display:block;margin-top:55px',false],
  ['overflow:hidden','position:fixed;top:80px',true],['overflow:hidden;position:relative','position:absolute;top:70px',false],
  ['filter:opacity(0)','',false],['','',true]
 ]){
  await set(`<button onclick="window.n++;document.querySelector('output').textContent='APPROVED'">Go</button>
   <main style="height:12px;${css}"><output style="${child}">before</output></main>`);
  await page.evaluate(()=>{window.n=0;});
  const act=c.actOn(1,{selector:'button',kind:'click',postconditionMode:'transition',postconditionTimeoutMs:300,
   postcondition:{selector:'output',text:'APPROVED',textMode:'rendered-equals'}});
  if(expected)assert.equal((await act).result.verified,true);
  else await assert.rejects(act,{code:'ACTION_POSTCONDITION_NOT_OBSERVED'});
  assert.equal(await page.evaluate(()=>window.n),1);
  assert.equal((await c.readPage(1,{selector:'main',visibility:'css-visible'})).text.includes('APPROVED'),expected);
 }
 await set('<section><x-a><b>OMIT</b></x-a><div role="NAVIGATION ">OMIT</div>PUBLIC</section>');
 await page.locator('x-a').evaluate(e=>e.attachShadow({mode:'open'}).innerHTML='<div class="ignore"><slot></slot></div>');
 for(const composed of [false,true])for(const selector of ['section','b']){
  const r=await c.readPage(1,{selector,composed,visibility:'css-visible',publicResearch:true,exclude:['.ignore']});
  assert.equal(r.text.includes('OMIT'),false);
  assert.equal(r.text.includes('PUBLIC'),selector==='section');
 }
});

test('price roles and availability respect distinct records, threshold direction and label boundaries',disposable,async t=>{
 const {client:c,set}=await setup(t);
 const offer={selector:'article',offerOwnerSelector:'article',stockRecordSelector:'.stock',priceLocale:'cs-CZ',
fields:[{kind:'sku',selector:'.sku'},{kind:'variant',selector:'.variant',source:'checked-radio'},
{kind:'current-price',selector:'.price'},{kind:'branch',selector:'.branch'},{kind:'branch-stock',selector:'.count'},
{kind:'stock-source',selector:'.source'},{kind:'stock-variant',selector:'.stockSize'}],verifyOffer:{currencyCode:'EUR',
expected:{sku:'A42',variant:'L',branch:'Praha','stock-source':'Prodejna'},minimumStock:{kind:'branch-stock',units:3}}};

 for(const [text,n,more,ok] of [
  ['@','4 ks','',true],['@','≥ 4 ks','',true],['≥ @','4 ks','',false],
  ['@','4 ks','available 0',false],['@','4 ks','k dispozici 0 ks',false],['@','4 ks','0 ks volné',false],
  ['@','4 ks','<div class="stock">0 ks volné</div>',true],
  ['@','4 ks','0 ks rezervováno',true],['@','4 ks','10 ks rezervováno',false],
  ['@','4 ks','４ ks volné',true],['@','4 ks','４ ks volné, dostupné 0',false],
  ['Dop\u2060rava @','4 ks','',false],['Streichpreis @','4 ks','',false],
  ['@ par litre','4 ks','',false],['při nákupu nad @','4 ks','',false]
 ]){
  const record='<div class="stock"><span class="branch">Praha</span> <span class="source">Prodejna</span> <span class="stockSize">L</span> <span class="count">'+n+'</span> '+more+'</div>';
 const price=text.replace('@','<span class=major>8</span>,<span class=minor>90</span><span class=currency> EUR</span>');
 await set('<article lang="cs-CZ"><span class="sku">A42</span> <label><input class="variant" type="radio" checked value="L">Large</label> <div class="price">'+price+'</div>'+record+'</article>');

  const x=await c.readProductOffer(1,offer);
  assert.equal(x.verification.comparable,ok,JSON.stringify({text,n,more,verification:x.verification}));
 }
});

test('keyboard entry verifies the menu and a pointer race cannot prove a record effect',disposable,async t=>{
 const {client:c,page,set}=await setup(t);
 await set('<input aria-expanded=false onkeyup="this.setAttribute(\'aria-expanded\',\'true\')">');
 const opts={selector:'input',kind:'fill',value:'Al',postcondition:{selector:'input',attribute:{name:'aria-expanded',value:'true'}},postconditionTimeoutMs:300};
 await assert.rejects(c.actOn(1,opts),{code:'ACTION_POSTCONDITION_NOT_OBSERVED'});
 assert.equal(await page.inputValue('input'),'Al');
 await page.locator('input').fill('');
 const typed=await c.actOn(1,{...opts,keyDelayMs:50});
 assert.equal(typed.result.verified,true);
 assert.equal(await page.inputValue('input'),'Al');
 await assert.rejects(c.actOn(1,{...opts,keyDelayMs:50}));
 assert.equal(await page.inputValue('input'),'Al');
 for(const change of [false,true]){
  await set('<article data-id=A><button>Apply</button><output>ready</output></article>');
  await page.evaluate(change=>{
   const a=document.querySelector('article'),b=document.querySelector('button');
   window.count=0;
   b.onpointerdown=()=>{if(change)a.dataset.id='B';};
   b.onclick=()=>{window.count++;document.querySelector('output').textContent='done';};
  },change);
  const reference=(await c.semanticControls(1)).controls[0].reference;
  const act=c.semanticAction(1,{kind:'click',reference,recordBinding:{ancestor:'article',attribute:'data-id',value:'A'},
   expectedControl:{role:'button',name:'Apply'},expectedChange:{selector:'output',before:'ready',after:'done'}});
  if(change)await assert.rejects(act,{code:'SEMANTIC_ACTION_UNCONFIRMED',effectUnknown:true});
  else assert.equal((await act).result.targetIntegrity.recordPostcondition,'same-key-observed');
  assert.equal(await page.evaluate(()=>window.count),1);
 }
});

test('routine locator failures report their boundary with and without preflight',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 await set('<button id=ok onclick="window.n++">Go</button><button id=no onclick="window.n++">Fail</button>'+
  '<div style="background:#fff;position:fixed;left:0;top:0;width:1px;height:1px"></div>');
 await page.evaluate(()=>{
  window.n=0;
  const r=document.querySelector('#no').getBoundingClientRect();
  Object.assign(document.querySelector('div').style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
 });
 for(const diagnoseInput of [false,true]){
  const run=selector=>c.routineAction(1,{kind:'click',target:{selector},diagnoseInput,timeoutMs:selector==='#missing'?800:4000});
  for(const [sel,reason] of [['[','SYNTAX'],['button','AMBIGUOUS'],['#missing','TIMEOUT'],['#no','INTERCEPTED']]){
   await assert.rejects(run(sel),error=>{
    assert.equal(error.code,'ROUTINE_INPUT_'+reason,error.message);
    assert.equal(error.effectUnknown,true);
    assert.equal(error.diagnostic.nextMethod,'browser.controlCandidates');
    return true;
   });
  }
  assert.equal(await page.evaluate(()=>window.n),diagnoseInput?1:0);
  await run('#ok');
  assert.equal(await page.evaluate(()=>window.n),diagnoseInput?2:1);
 }
});
