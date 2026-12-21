import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { BrowserAccess } from '../tools/browser-access.mjs';

import { mcpErrorResult } from '../tools/mcp-result.mjs';

import { describeCatalogue } from '../tools/function-catalogue.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));


import {describeParityContract} from '../tools/parity-contract.mjs';
import {visibleTextSource} from '../tools/field-runtime.mjs';
const visibleTextPredicate=runInNewContext(visibleTextSource);
import {openBrowserAsset} from '../tools/browser-asset-transfer.mjs';
import {makeNavigationReceipt072} from '../tools/navigation-receipt072.mjs';
import {createResultDelivery} from '../tools/result-delivery049.mjs';
import {readFile} from 'node:fs/promises';

test('strict read boundaries reject excess, conflicting and invalid options before any provider activity',async()=>{
 const client=new BrowserAccess('read-boundary');
 let calls=0;
 for(const k of ['pageProviderBinding092','run','targetCode','cdp','identity'])client[k]=async()=>{calls++;throw Error('unexpected dispatch');};
 for(const [method,options] of [
  ['frameSummary',{limit:1}],['frameSummary',{selector:'#one'}],['frameSummary',{maxFrames:0}],
  ['frameSummary',{maxFrames:25,includeReadTargets:true}],['frameSummary',{ownerSelector:'iframe',provider:'both'}],
  ['controlCandidates',{limit:1,maxRows:3}],['controlCandidates',{maxRows:0}],['controlCandidates',{maxRows:501}],
  ['controlCandidates',{detail:'evidence',selector:'body',selectorPath:['div']}],
  ['controlCandidates',{visibleOnly:true}],['inspectPageState',{target:{selector:'body',limit:1}}],
  ['extractSubtree',{limit:2}],['inspectPageState',{unknown:true}]
 ]){
  await assert.rejects(client[method](1,options),error=>{
   const out=mcpErrorResult(error);
   assert.equal(out.code,'INVALID_ARGUMENT',method);
   assert.equal(out.dispatch,'not-attempted');
   assert.equal(out.effectUnknown,false);
   assert.ok(out.validationErrors.length);
   if(options.limit&&method==='controlCandidates')assert.match(out.error,/maxRows/);
   return true;
  });
 }
 assert.equal(calls,0);
});

test('wrong namespaces lead to real exact contracts without invoking them',()=>{
 for(const method of ['open','claim','detach','sessionStatus','closeOwned','dev']){
  assert.throws(()=>describeParityContract('mcp.browser.'+method),error=>{
   assert.equal(error.code,'PARITY_SCHEMA_UNKNOWN');
   assert.equal(error.suggestedSchemaIds[0],'browser.'+method);
   for(const id of error.suggestedSchemaIds)assert.ok(describeParityContract(id).inputSchema);
   return true;
  });
 }
 assert.equal(describeParityContract('mcp.browser.attach').id,'mcp.browser.attach');
 assert.throws(()=>describeCatalogue({id:'missing-for-control'}),{code:'CATALOGUE_ID_UNKNOWN',dispatch:'not-attempted'});
 assert.equal(describeCatalogue({id:'browser.focusInfo',provider:'playwright-extension-pages'}).item.providerFit.state,'native-route-unavailable');
});

test('catalogue reports the runtime lock bytes and a separate direct version digest',async()=>{
 const build=describeCatalogue({runtime:true}).runtimeIdentity.build;
 const lock=await readFile(new URL('../runtime/package-lock.json',import.meta.url));
 assert.equal(build.runtimeLockSHA256,createHash('sha256').update(lock).digest('hex'));
 assert.match(build.installedVersionsSHA256,/^[a-f0-9]{64}$/);
 assert.ok(build.revision===null||/^[a-f0-9]{40}$/.test(build.revision));
});

test('capture diagnostics retain only bounded focus evidence and separate a request from observation',()=>{
 const diagnostic={kind:'capture-result',output:'not-published',phase:'during-capture',focusTarget:true,initialVisibility:'hidden',
  visibility:'visible',initialFocus:false,hasFocus:false,focusRequestCompleted:true,afterCapture:'unverified',other:'omit'};
 const project=()=>mcpErrorResult(Object.assign(Error('timeout'),{code:'CAPTURE_DEADLINE',diagnostic})).diagnostic;
 const {other,...expected}=diagnostic;
 assert.deepEqual(project(),expected);
 diagnostic.visibility='not-a-state';diagnostic.focusTarget='yes';
 assert.equal(project().visibility,undefined);
 assert.equal(project().focusTarget,undefined);
});

test('asset deadline after a complete sized block cannot manufacture EOF',async()=>{
 const url='http://127.0.0.1:23456/fixture',lease={tabId:2,connectionDocument:'a'.repeat(64),claimGeneration:'current'};
 const client={leases:new Map([[2,lease]]),session:'fixture',identity:async()=>({url,document:'fixture'}),
  async targetCode(_tab,code){return runInNewContext('(target=>{'+code+'})')({evaluate:(_fn,value)=>value});},
  async run(req){
   if(req.op==='close')return {closed:true};
   if(req.op==='open')return {status:200};
   return this.first?{failure:'deadline'}:(this.first=true,{done:false,data:Buffer.alloc(16384).toString('base64'),bytes:16384});
  }};
 const reader=await openBrowserAsset(client,2,url,{maxChunkBytes:16384,timeoutMs:2500});
 assert.equal(reader.transferMetrics.initialChunkBytes,16384);
 await assert.rejects(openBrowserAsset(client,2,url,{maxChunkBytes:16384,chunkBytes:65536}),/Invalid browser asset chunk/);
 const stream=reader.body;
 assert.equal((await stream.next()).value.length,16384);
 await assert.rejects(stream.next(),error=>{
  const out=mcpErrorResult(Object.assign(error,{transferMetrics:reader.transferMetrics}));
  assert.equal(out.readerProgress.phase,'response-body');
  assert.equal(out.readerProgress.timeoutMs,2500);
  assert.equal(out.readerProgress.lastProgressRead,1);
  assert.equal(out.readerProgress.returnedBytes,16384);
  assert.equal(out.readerProgress.eofObserved,false);
  assert.equal(out.readerProgress.readRequests,2);
  return true;
 });
 await reader.close();
});

test('Chrome compares clipping with hit tests, shadow recovery, live references and delayed outcomes',{skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:90000},async t=>{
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


 client.effect=async(_tab,{code},_a,_b,{checkActionResult})=>{
  const action=await runInNewContext('('+code+')',context)(page);
  checkActionResult(action);return action;
 };
 const diagnosis=await client.diagnoseSharedCapture074(1);
 assert.equal(diagnosis.sharedCapture,'unavailable');
 client.pageProviderBinding092=async()=>null;
 assert.equal((await client.diagnoseSharedCapture074(1)).sharedCapture,'conditional-cooperative');
 client.pageProviderBinding092=async()=> 'source';
 const read=(selector,options)=>client.readPage(1,{selector,visibility:'css-visible',...options});
 const set=markup=>page.locator('main').evaluate((main,html)=>{main.innerHTML=html;},markup);
 await set('<style>.clip{height:0;overflow:hidden}.fx{position:fixed;top:10px;left:16px}</style>'+
   '<div class=clip><button class=fx id=f><span>Žluťoučký 日本</span></button><button id=h>CLIPPED</button>'+
   '<button style="position:absolute;top:10px;left:260px" id=a>ABS</button></div>'+
   '<div class=clip style="transform:translate(0)"><button class=fx id=t>TRANSFORM</button></div>'+
   '<div class=clip style="position:relative"><button id=r style="position:absolute">RELATIVE</button></div>'+
   '<div style="opacity:0"><button class=fx style="left:560px" id=z>TRANSPARENT</button></div>');
 const all=await read('main');
 for(const [id,value,expected] of [['f','Žluťoučký 日本',true],['a','ABS',true],['h','CLIPPED',false],['t','TRANSFORM',false],['r','RELATIVE',false],['z','TRANSPARENT',false]]){
  const element=page.locator('#'+id);
  assert.equal(await element.evaluate(el=>{const b=el.getBoundingClientRect();return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));}),id==='z'||expected,id);
  assert.equal((await read('#'+id)).text.includes(value),expected,id);
  assert.equal(all.text.includes(value),expected,id);
  assert.equal((await element.evaluate(visibleTextPredicate,{text:value,textMode:'equals'})).matched,expected,id);
 }
 await set('<div id=host></div><div>outside</div>');
 await page.locator('#host').evaluate(e=>e.attachShadow({mode:'open'}).innerHTML='<p>ČÚZK</p>');
 const light=await read('#host');
 assert.equal(light.text,'');
 assert.equal(light.coverage.openShadowHosts,1);
 const hint=light.coverage.nextSteps.find(s=>s.optionsHint?.composed);
 assert.equal((await client.readPage(1,hint.optionsHint)).text,'ČÚZK');
 await set('<label>Frozen<input readonly value="OLD"></label><label>Normal<input></label><select id=opt>'+
  Array.from({length:7},(_,i)=>'<option>opt'+i+'</option>').join('')+'</select><iframe id=one></iframe><iframe></iframe>');
 const controls=(await client.semanticControls(1)).controls;
 const ref=name=>controls.find(c=>c.name===name).reference;
 const fill=reference=>client.semanticAction(1,{kind:'fill',value:'Český 日本',reference,timeoutMs:2000});
 const reference=ref('Frozen');
 await client.semanticResolve(1,{reference});
 await assert.rejects(fill(reference),error=>{
  const result=mcpErrorResult(error);
  assert.equal(result.code,'SEMANTIC_ACTION_BLOCKED');
  assert.equal(result.targetDiagnostic.reason,'field-not-editable');
  assert.equal(result.dispatch,'not-attempted');
  return true;
 });
 await client.semanticResolve(1,{reference});
 await fill(ref('Normal'));
 assert.deepEqual(await page.locator('input').evaluateAll(nodes=>nodes.map(e=>e.value)),['OLD','Český 日本']);
 await page.locator('input').first().evaluate(e=>e.replaceWith(e.cloneNode()));
 await assert.rejects(fill(reference),{code:'SEMANTIC_REFERENCE_STALE'});
 const options=cursor=>client.semanticOptions(1,{selector:'#opt',limit:3,...(cursor?{cursor}:{})});
 const a=await options(),b=await options(a.nextCursor);
 await assert.rejects(options(a.nextCursor),{code:'SEMANTIC_CURSOR_STALE',effectUnknown:false});
 const c=await options(b.nextCursor);
 assert.deepEqual([...a.options,...b.options,...c.options].map(x=>x.text??x.label),Array.from({length:7},(_,i)=>'opt'+i));
 const changed=await options();
 await page.locator('select').evaluate(e=>e.options[2].text='changed');
 await assert.rejects(options(changed.nextCursor),error=>mcpErrorResult(error).diagnostic.reason==='source-changed');
 const scoped=await client.frameSummary(1,{ownerSelector:'#one'});
 assert.equal(scoped.frames.length,1);
 assert.equal((await client.frameSummary(1,{maxFrames:1})).coverage.returnedFrames,1);
 const one=await client.controlCandidates(1,{maxRows:1,detail:'evidence'});
 assert.equal(one.coverage.maxRows,1);
 assert.equal(one.coverage.returnedRows,1);
 await set('<button>Test</button><output>ready</output>');
 await page.evaluate(()=>{
  globalThis.total=0;
  document.querySelector('button').onclick=()=>{
   globalThis.total++;
   const output=document.querySelector('output');
   if(globalThis.answer==='late')globalThis.finish=()=>{output.textContent='approved';};
   else output.textContent=globalThis.answer;
  };
 });
 const click=async(answer,textMode='equals')=>{
  await page.evaluate(answer=>{globalThis.answer=answer;document.querySelector('output').textContent='ready';},answer);
  return client.actOn(1,{kind:'click',selector:'button',timeoutMs:2500,postconditionTimeoutMs:280,postcondition:{selector:'output',text:'approved',textMode}});
 };
 assert.equal((await click('approved')).verified,true);
 function failed(e){
  const out=mcpErrorResult(e);
  assert.equal(out.dispatch,'completed');assert.equal(out.effectUnknown,false);
  assert.equal(out.outcome.application,'unverified');assert.equal(out.outcome.replay,'reconcile-first');
  return true;
 }
 await assert.rejects(click('late'),failed);
 await page.evaluate(()=>globalThis.finish());
 assert.equal((await read('output')).text,'approved');
 await assert.rejects(click('ready'),failed);
 assert.equal((await read('output')).text,'ready');
 await assert.rejects(click('not approved','exact'),{code:'ACTION_POSTCONDITION_NOT_OBSERVED'});
 await assert.rejects(click('not approved'),failed);
 assert.equal(await page.evaluate(()=>globalThis.total),5);
});

test('retained Unicode slices verify exact bytes even when altered history still parses',()=>{
 const delivery=createResultDelivery();
 try{
  const payload={text:'První 🦉 東京 message',quote:'"kept"'};
  const receipt=JSON.parse(delivery.retain(payload).content[0].text);
  const handle=receipt.handle;
  let offset=0,text='';
  do{
   const part=delivery.read({handle,offset,maxChars:4});
   assert.equal(part.offset,offset);
   assert.equal(part.sha256,receipt.sha256);
   text+=part.text;offset=part.nextOffset;
  }while(offset!==null);
  const matches=sample=>Buffer.byteLength(sample)===receipt.bytes&&createHash('sha256').update(sample).digest('hex')===receipt.sha256;
  assert.ok(matches(text));assert.deepEqual(JSON.parse(text),payload);
  const altered=text.replace('message','omitted');
  assert.equal(JSON.parse(altered).text.includes('omitted'),true);
  assert.equal(matches(altered),false);
  const cut=text.slice(0,text.indexOf(String.fromCharCode(92))+1);
  assert.throws(()=>JSON.parse(cut));
  assert.equal(matches(cut),false);
  assert.equal(delivery.read({handle,release:true}).state,'released');
  assert.throws(()=>delivery.read({handle}),{code:'RETAINED_RESULT_UNAVAILABLE'});
 }finally{delivery.clear();}
});

test('capture deadline over the command boundary distinguishes focus request and completed capture',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-focus-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const client=new BrowserAccess('focus-evidence');
 client.leases.set(1,{connectionDocument:'source'});
 client.identity=async()=>({document:'first',url:'https://example.test/'});
 client.targetCode=async(_tab,body)=>body;
 let focus=0;
 const target={evaluate:async()=>({document:'first',visibility:focus?'visible':'hidden',hasFocus:false,viewport:{width:100,height:100},dpr:1}),
  bringToFront:async()=>{focus++;},screenshot:async()=>{throw Object.assign(Error('timeout'),{name:'TimeoutError'});}};
 client.run=code=>runInNewContext('(async target=>{'+code+'})',{performance})(target);
 for(const focusTarget of [false,true]){
  const output=join(directory,'capture.png');
  await assert.rejects(client.captureParityVisual(1,{output,focusTarget,acknowledgeCost:true}),error=>{
   const out=mcpErrorResult(error);
   assert.equal(out.code,'CAPTURE_DEADLINE');
   assert.equal(out.diagnostic.output,'not-published');
   assert.equal(out.diagnostic.focusTarget,focusTarget);
   assert.equal(out.diagnostic.focusRequestCompleted,focusTarget);
   assert.equal(out.diagnostic.initialVisibility,'hidden');
   assert.equal(out.diagnostic.visibility,focusTarget?'visible':'hidden');
   assert.equal(out.diagnostic.hasFocus,false);
   return true;
  });
  assert.equal(focus,Number(focusTarget));
  await assert.rejects(readFile(output),{code:'ENOENT'});
 }
});

test('read-only diagnosis keeps matching original response evidence separate from current documents',async t=>{
 const client=new BrowserAccess('read-receipt');
 client.dir=await mkdtemp(join(tmpdir(),'devaiaye-source-'));
 t.after(()=>rm(client.dir,{recursive:true,force:true}));
 const lease={tabId:1,connectionDocument:'source',owned:true,creationId:'original',claimGeneration:'generation'};
 client.leases.set(1,lease);
 const url='https://example.test/task?private=hidden';
 for(const [status,contentType,expected] of [[403,'text/html',true],[200,'application/pdf',true],[200,'text/html',false]]){
  const receipt=makeNavigationReceipt072({session:client.session,lease,requestedUrl:url,result:{
   mainResponse:{url,status,contentType},navigationSnapshot:{url,document:'original-document'}}});
  await writeFile(join(client.dir,'navigation-1.json'),JSON.stringify(receipt));
  client.identity=async()=>({document:'second',url});
  client.targetCode=async(_id,body)=>body;
  client.run=async()=>{throw Object.assign(Error('no readable body'),{code:'TRANSPORT_RESULT_UNAVAILABLE'});};
  await assert.rejects(client.inspectPageState(1),error=>{
   const out=mcpErrorResult(error);
   assert.equal(out.code,'READ_OPERATION_FAILED');
   assert.equal(out.effectUnknown,false);
   assert.equal(out.readFailure.stage,'read-command');
   assert.equal(!!out.readFailure.initialResponse,expected);
   if(expected){
    assert.equal(out.readFailure.initialResponse.status,status);
    assert.equal(out.readFailure.initialResponse.currentContent,'unverified');
    assert.equal(out.readFailure.navigationAttempt.attemptId,lease.creationId);
   }
   assert.doesNotMatch(JSON.stringify(out),/private=hidden/);
   return true;
  });
 }
 let count=0;
 client.identity=async()=>({url,document:++count<=2?'before':'after'});
 client.run=async()=>({document:'before'});
 await assert.rejects(client.inspectPageState(1),error=>mcpErrorResult(error).readFailure.category==='source-changed');
});
