import test from 'node:test';
import assert from 'node:assert/strict';
import {closeHttpFixture} from './fixtures/close-http-server.mjs';
import {createServer} from 'node:http';
import {access,mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createContext,runInContext} from 'node:vm';
import {createRequire} from 'node:module';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {browserAssetMethods,openBrowserAsset} from '../tools/browser-asset-transfer.mjs';
import {exportMethods} from '../tools/browser-exports.mjs';
import {responseMethods} from '../tools/browser-response.mjs';
import {createOperation,readOperation,updateOperation} from '../tools/operation-journal.mjs';

const binding='a'.repeat(64),url='https://fixture.test/page';
const lease={tabId:2,connectionDocument:binding,claimGeneration:'demo'};
const options={acknowledgeCost:true,maxBytes:32,chunkBytes:2};

async function temp(t){
 const dir=await mkdtemp(path.join(tmpdir(),'devaiaye-browser085-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 return dir;
}

test('browser asset caller headers are rejected before identity, bridge, output or fallback',async()=>{
 const noCall=()=>assert.fail('Unexpected browser or network admission');
 const client={leases:new Map([[2,lease]]),session:'fixture',warn(){},identity:noCall,targetCode:noCall,run:noCall};
 const invalid=[{headers:{Authorization:'fixture'}},{headers:{'X-Caller-Metadata':'fixture'}},
  {headersForOrigin:{'https://fixture.test':{'X-Caller-Metadata':'fixture'}}},{headers:new Headers([['x-example','fixture']])}];
 const denied={code:'ASSET_BROWSER_HEADERS_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false};
 for(const input of invalid){
  await assert.rejects(openBrowserAsset(client,2,url,input),denied);
  await assert.rejects(browserAssetMethods.downloadMediaAsset.call(client,2,{url,...input}),denied);
 }
});

test('browser asset still passes internal range options and excludes caller header data',async()=>{
 const url='http://127.0.0.1:23456/fixture';
 const client={leases:new Map([[2,lease]]),session:'fixture',identity:async()=>({url,document:'fixture'}),
  async targetCode(_tab,code){
   const build=runInContext('(target=>{'+code+'})',createContext({}));
   return build({evaluate:(_fn,value)=>JSON.parse(JSON.stringify(value))});
  },
  async run(q){
   if(q.op==='close')return {closed:true};
   assert.equal(q.op,'open');
   assert.equal(Object.hasOwn(q,'headers'),false);
   assert.deepEqual(q.range,{start:2,end:4});
   return {status:206};
  }};
 const reader=await openBrowserAsset(client,2,url,{headers:{},range:{start:2,end:4}});
 assert.equal(reader.status,206);
 await reader.close();
});

function resourceClient({response,missingUnique=false,changeFrame=false}={}){
 const calls=[],requests=[];
 const realm=createContext({URL,AbortController,performance,btoa,setTimeout,clearTimeout,
  location:{href:url,origin:new URL(url).origin},fetch:async(address,config)=>{requests.push({address,config});return response();}});
 let world,frameReads=0;
 return {...exportMethods,leases:new Map([[2,lease]]),session:'fixture',warn(){},calls,requests,
  async watch(tab,events,{rootOnly}){assert.equal(tab,2);assert.deepEqual(events,['Runtime.executionContextCreated']);assert.equal(rootOnly,true);return {handle:'fixture'};},
  async readWatch(){return {closed:false,reset:false,entries:[{method:'Runtime.executionContextCreated',source:{tabId:2},
   params:{context:{name:world,id:7,uniqueId:missingUnique?undefined:'native-context',auxData:{type:'isolated',frameId:'frame'}}}}]};},
  async closeWatch(handle){assert.equal(handle,'fixture');calls.push('watch.close');},
  async cdp(_tab,method,p,transport){
   calls.push(method);
   if(method==='Page.getFrameTree')return {frameTree:{frame:{id:'frame',loaderId:changeFrame&&++frameReads>1?'changed':'loader',url}}};
   if(method==='Runtime.enable')return {};
   if(method==='Page.createIsolatedWorld'){assert.equal(p.frameId,'frame');assert.equal(p.grantUniveralAccess,false);world=p.worldName;return {executionContextId:7};}
   if(method==='Runtime.evaluate'){
    assert.equal(p.uniqueContextId,'native-context');assert.equal(Object.hasOwn(p,'contextId'),false);assert.equal(transport.sensitiveCode,true);
    return {result:{value:await runInContext(p.expression,realm)}};
   }
   assert.fail('Unexpected CDP method '+method);
  }};
}

test('resource streams same-origin bytes, preserves exclusive output, and selects credential and redirect policies',async t=>{
 const dir=await temp(t);
 const payload=Uint8Array.from([0,255,6,7]);
 const client=resourceClient({response:()=>new Response(payload)});
 for(const includeCredentials of [true,false]){
  const output=path.join(dir,String(includeCredentials));
  const result=await client.retrieveResource(2,'/resource',{...options,output,includeCredentials,disableCache:includeCredentials});
  assert.equal(result.kind,'network-resource');
  assert.equal(result.bytes,4);
  assert.deepEqual(await readFile(output),Buffer.from(payload));
  const {address,config}=client.requests.at(-1);
  assert.equal(address,'https://fixture.test/resource');
  assert.equal(config.mode,'same-origin');
  assert.equal(config.redirect,'manual');
  assert.equal(config.credentials,includeCredentials?'same-origin':'omit');
  assert.equal(config.cache,includeCredentials?'no-store':'default');
  await assert.rejects(client.retrieveResource(2,'/resource',{...options,output}),{code:'EEXIST',dispatch:'not-attempted'});
 }
 assert.equal(client.requests.length,2);
});

test('resource refuses redirect, wrong origin, uncertified world and changed loader before publication',async t=>{
 const dir=await temp(t),output=path.join(dir,'resource');
 const redirect=resourceClient({response:()=>({type:'opaqueredirect'})});
 await assert.rejects(redirect.retrieveResource(2,'/redirect',{...options,output}),{code:'RESOURCE_REDIRECT_BLOCKED',dispatch:'loader-response-observed',effectUnknown:true});
 assert.equal(redirect.requests.length,1);
 await assert.rejects(redirect.retrieveResource(2,'https://other.test/file',{...options,output}),/same-origin/);
 for(const [setting,code] of [['missingUnique','RESOURCE_CONTEXT_UNAVAILABLE'],['changeFrame','RESOURCE_SOURCE_CHANGED']]){
  const client=resourceClient({[setting]:true,response:()=>assert.fail('Unexpected fetch')});
  await assert.rejects(client.retrieveResource(2,'/resource',{...options,output}),{code,dispatch:'not-attempted',effectUnknown:false});
  assert.equal(client.calls.includes('Runtime.evaluate'),false);
  assert.ok(client.calls.includes('watch.close'));
  await assert.rejects(access(output),{code:'ENOENT'});
 }
 assert.equal(redirect.requests.length,1);
});

test('resource preserves the HTTP failure status and cleans bounded partial output',async t=>{
 const dir=await temp(t),output=path.join(dir,'resource');
 const httpError=resourceClient({response:()=>new Response('Unavailable',{status:503})});
 await assert.rejects(httpError.retrieveResource(2,'/res',{...options,output}),{status:503,dispatch:'loader-response-observed',effectUnknown:true});
 const tooLarge=resourceClient({response:()=>new Response('three')});
 await assert.rejects(tooLarge.retrieveResource(2,'/res',{...options,output,maxBytes:2}),/exceeds maxBytes/);
 await assert.rejects(access(output),{code:'ENOENT'});
});

async function effectFixture(t,{native=false}={}){
 const root=await temp(t);
 const app={calls:0,loader:'original',candidateLoader:null,realm:1,route:url};
 const target={url:()=>app.route,isClosed:()=>false,
  async evaluateHandle(f){return {realm:app.realm,value:f(),dispose:async()=>{}};},
  async evaluate(f,handle){if(handle.realm!==app.realm)throw Error('Context changed');return f(handle.value);}};
 const duplicate={url:()=>app.route,isClosed:()=>false};
 const tree=loaderId=>({frameTree:{frame:{id:'frame',loaderId,url:app.route}}});
 const realm=createContext({app,chrome:{tabs:{getCurrent:async()=>({id:1})},
  runtime:{sendMessage:async()=>({connections:[{connectedTabIds:[1,2]}]}),getContexts:async()=>[{documentId:binding}],getManifest:()=>({})},
  debugger:{sendCommand:async(_target,method)=>{assert.equal(method,'Page.getFrameTree');return tree(app.loader);}}}});
 const welcome={url:()=> 'chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html',
  evaluate:(fn,args)=>runInContext('('+fn.toString()+')',realm)(args)};
 const context={pages:()=>native?[welcome,duplicate,target]:[target],
  async newCDPSession(page){
   return {send:async method=>{assert.equal(method,'Page.getFrameTree');return tree(page===target?app.candidateLoader??app.loader:'duplicate');},detach:async()=>{}};
  }};
 context[Symbol.for('DevAiAye.extension-page-provider092')]={binding,ids:new WeakMap([[target,2]]),released:new WeakSet()};
 const c=new BrowserAccess('fixture',{root,stateRoot:path.join(root,'state'),env:{}});
 c.leases.set(2,{...lease});
 c.pageProviderBinding092=async()=>native?null:binding;
 c.persistLeases=async()=>{};
 c.identity=async()=>assert.fail('Observed page identity must not authorize effects or reconciliation');
 c.run=async(code,configuration)=>{
  configuration.admissionGuard();
  app.beforeRun?.(code);
  return await runInContext('('+code+')',realm)({context:()=>context});
 };
 return {c,target,app,dir:path.join(c.dir,'operations')};
}

test('effect permits a same-document route change and detects same-URL document replacement before dispatch',async t=>{
 const {c,app,dir}=await effectFixture(t);
 const trusted=await c.effectIdentity(2);
 assert.match(trusted.document,/^pw-document:/);
 app.route=url+'#fragment';
 const changedRoute=await c.effectIdentity(2);
 assert.deepEqual({...changedRoute},{document:trusted.document,url:app.route});
 app.route=url;
 const effect={summary:'Fixture',code:'async()=>{app.calls++;return {verified:true}}'};
 const positive=await c.effect(2,{...effect,id:'positive'},undefined,{effectDocument:trusted.document,url});
 assert.equal(positive.operation.identity.document,trusted.document);
 assert.equal(positive.operation.state,'confirmed');
 assert.equal(app.calls,1);
 app.beforeRun=code=>{if(code.includes('sourceRefusal'))app.realm++;};
 await assert.rejects(c.effect(2,{...effect,id:'changed'}),{code:'ACTION_PREFLIGHT_SOURCE_CHANGED',dispatch:'not-attempted',effectUnknown:false});
 assert.equal((await readOperation(dir,'changed')).state,'failed');
 assert.equal(app.calls,1);
});

test('native effect verifies Chrome loader on both attachments and fails closed when the evidence differs',async t=>{
 const {c,app}=await effectFixture(t,{native:true});
 assert.equal((await c.effectIdentity(2)).document,'cdp-frame:frame:original');
 app.candidateLoader='different';
 await assert.rejects(c.effect(2,{id:'incorrect',summary:'Fixture',code:'async()=>{app.calls++;return {verified:true}}'}),
  {code:'EFFECT_DOCUMENT_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false});
 assert.equal(app.calls,0);
});

test('reconciliation resolves a stable provider identity and preserves older or changed records',async t=>{
 const {c,app,dir}=await effectFixture(t);
 const unavailable={summary:'Fixture',code:'async()=>({verified:false})'};
 for(const id of ['current','moved'])await assert.rejects(c.effect(2,{...unavailable,id}),/unknown effect/);
 const resolved=await c.reconcileOperation('current',2,'async()=>({state:"confirmed"})');
 assert.equal(resolved.operation.state,'confirmed');
 const legacy='legacy';
 let op=await createOperation(dir,{id:legacy,identity:{session:c.session,browser:binding,tab:'2',document:'legacy-document'},summary:'Fixture'});
 op=await updateOperation(dir,legacy,{expectedRevision:op.revision,state:'dispatched'});
 await updateOperation(dir,legacy,{expectedRevision:op.revision,state:'unknown'});
 await assert.rejects(c.reconcileOperation(legacy,2,'async()=>{app.calls++;return {state:"confirmed"}}'),{code:'RECONCILIATION_DOCUMENT_UNAVAILABLE'});
 assert.equal((await readOperation(dir,legacy)).state,'unknown');
 app.navigate=()=>app.realm++;
 await assert.rejects(c.reconcileOperation('moved',2,'async()=>{app.navigate();return {state:"confirmed"}}'),{code:'RECONCILIATION_SOURCE_CHANGED'});
 assert.equal((await readOperation(dir,'moved')).state,'unknown');
 assert.equal(app.calls,0);
});

async function listen(t,handler){
 const server=createServer(handler);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>closeHttpFixture(server));
 return 'http://127.0.0.1:'+server.address().port;
}

test('response observation preserves the claimed source and closes a refused dispatch',async t=>{
 const dir=await temp(t),output=path.join(dir,'refused-fetch');
 const calls=[];
 const client={leases:new Map([[2,lease]]),session:'fixture',warn(){},
  effectIdentity:async()=>({url,document:'provider-document'}),
  async responseCall(action){calls.push(action);return action==='response.open'?{handle:'watch'}:{ready:true};},
  async targetCode(tab,code,options){assert.equal(tab,2);assert.equal(options.trustedDocument,true);return code;},
  async run(body,options){
   options.admissionGuard();assert.match(body,/mode:'same-origin',credentials:'same-origin'/);
   assert.match(body,/location.href!==sourceURL/);return {started:false};
  }
 };
 await assert.rejects(responseMethods.streamResponse.call(client,2,'/asset',{output}),
  {code:'FETCH_SOURCE_CHANGED',dispatch:'not-dispatched'});
 assert.deepEqual(calls,['response.open','response.check','response.close']);
 await assert.rejects(access(output),{code:'ENOENT'});
});

test('disposable Chrome requests the initial resource and leaves a different-origin redirect target untouched',
 {skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1'},async t=>{
  let outsideHits=0;
  const outside=await listen(t,(_q,r)=>{outsideHits++;r.end('outside');});
  const source=await listen(t,(q,r)=>{
   if(q.url==='/redirect'){r.writeHead(302,{location:outside+'/destination'});r.end();}
   else if(q.url==='/form'){
    r.setHeader('content-type','text/html');
    r.end(`<form id="form"><input id="field"><input class="duplicate"><input class="duplicate"><input id="last"></form>
     <form id="other"><input name="shared"></form><input form="form" name="shared">
     <button id="act" onclick="document.querySelector('#result').textContent='done'">Act</button><p id="result">Ready</p>`);
   }
   else r.end(q.url==='/direct'?'owned bytes':'fixture page');
  });
  const require=createRequire(new URL('../runtime/package.json',import.meta.url));
  const {chromium}=require('playwright-core');
  const browser=await chromium.launch({channel:'chrome',headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.goto(source);
  const cdp=await page.context().newCDPSession(page);
  const events=[];
  const client={...exportMethods,leases:new Map([[2,lease]]),session:'fixture',warn(){},
   async watch(_tab,[method]){cdp.on(method,params=>events.push({method,params,source:{tabId:2}}));return {handle:'native'};},
   async readWatch(){return {closed:false,reset:false,entries:events.splice(0)};},
   async closeWatch(){cdp.removeAllListeners('Runtime.executionContextCreated');},
   cdp:(_tab,method,params)=>cdp.send(method,params)};
  const dir=await temp(t),output=path.join(dir,'export');
  assert.equal((await client.retrieveResource(2,'/direct',{...options,output})).bytes,11);
  assert.equal(await readFile(output,'utf8'),'owned bytes');
  const rejected=path.join(dir,'redirect');
  await assert.rejects(client.retrieveResource(2,'/redirect',{...options,output:rejected}),{code:'RESOURCE_REDIRECT_BLOCKED'});
  await assert.rejects(access(rejected),{code:'ENOENT'});
  assert.equal(outsideHits,0);

  const context=page.context();
  context[Symbol.for('DevAiAye.extension-page-provider092')]={binding,ids:new WeakMap([[page,2]]),released:new WeakSet()};
  const accessClient=new BrowserAccess('disposable',{root:dir,stateRoot:path.join(dir,'state'),env:{}});
  accessClient.leases.set(2,{...lease});
  accessClient.pageProviderBinding092=async()=>binding;
  accessClient.run=async (code,config={})=>{
   config.admissionGuard?.();
   return (new Function('return ('+code+')'))()(page);
  };
  const first=await accessClient.effectIdentity(2);
  await page.evaluate(()=>{
   const panel=document.createElement('main');panel.id='map-test';
   panel.innerHTML='<img class="tile" width="32" height="32" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"><img class="tile" width="32" height="32">';
   document.body.append(panel);
  });
  await page.locator('#map-test img[src]').evaluate(node=>node.decode());
  const tiles={viewport:'#map-test',selector:'.tile'};
  const sampled=await accessClient.map053State(2,{fields:{},tiles});
  assert.equal(sampled.tiles.counts.loaded,1);
  assert.equal(sampled.tiles.counts.missingSource,1);
  const bounded=await accessClient.map053State(2,{fields:{},tiles:{...tiles,maxTiles:1}});
  assert.equal(bounded.tiles.complete,false);
  assert.equal(bounded.tiles.examined,1);
  const sameOriginFile=path.join(dir,'authenticated-direct');
  assert.equal((await accessClient.authenticatedFetch(2,source+'/direct',{output:sameOriginFile})).artifact.bytes,11);
  assert.equal(await readFile(sameOriginFile,'utf8'),'owned bytes');
  const redirectFile=path.join(dir,'authenticated-redirect');
  await assert.rejects(accessClient.authenticatedFetch(2,source+'/redirect',{output:redirectFile}),
   {code:'FETCH_REDIRECT_BLOCKED',artifactPublished:false});
  await assert.rejects(access(redirectFile),{code:'ENOENT'});
  assert.equal(outsideHits,0);
  await page.evaluate(()=>{location.hash='same-document';});
  const fragment=await accessClient.effectIdentity(2);
  assert.equal(fragment.document,first.document);
  assert.notEqual(fragment.url,first.url);
  await page.reload();
  const refreshed=await accessClient.effectIdentity(2);
  assert.equal(refreshed.url,fragment.url);
  assert.notEqual(refreshed.document,fragment.document);
  await page.goto(source+'/form');
  const act={id:'scoped-action',kind:'click',selector:'#act',postcondition:{selector:'#result',text:'done'}};
  const action=await accessClient.actOn(2,act);
  assert.equal(action.operation.state,'confirmed');
  const fill={scope:'#form',stages:[[{target:{selector:'#field'},kind:'fill',value:'fixture'}]],valueVerification:'require-match'};
  const form=await accessClient.fillForm(2,fill);
  assert.equal(form.status,'completed');
  assert.equal(await page.locator('#field').inputValue(),'fixture');
  await page.locator('#field').evaluate(node=>node.readOnly=true);
  const readonly=await accessClient.fillForm(2,{...fill,stages:[[
   {target:{selector:'#field'},kind:'fill',value:'ignored'},
   {target:{selector:'#last'},kind:'fill',value:'unused'}
  ]]});
  assert.equal(readonly.stopCode,'FIELD_READ_ONLY',JSON.stringify(readonly));
  assert.equal(readonly.results[1].commandState,'not-attempted');
  assert.equal(await page.locator('#field').inputValue(),'fixture');
  await page.locator('#field').evaluate(node=>node.readOnly=false);
  const field = (selector, value) => ({ target: { selector }, kind: 'fill', value });
  const partial = await accessClient.fillForm(2, { scope: '#form', stages: [[
   field('#field','first'), field('.duplicate','ambiguous'), field('#last','later'),
  ]] });
  assert.equal(partial.status,'partial');
  assert.equal(partial.results[1].errorCode,'FIELD_NOT_UNIQUE');
  assert.equal(partial.results[1].candidateHints.total,2);
  assert.equal(partial.results[2].state,'not-attempted');
  assert.deepEqual(await page.locator('#form input').evaluateAll(nodes=>nodes.map(node=>node.value)),['first','','','']);
  const associated = await accessClient.fillForm(2, { scope:'#form', scopeMode:'form-associated',
   valueVerification:'require-match', stages:[[field('[name="shared"]','owned')]] });
  assert.equal(associated.status,'completed');
  assert.equal(await page.locator('#other input').inputValue(),'');
  assert.equal(await page.locator('[form="form"]').inputValue(),'owned');
  const readPreflight=accessClient.preflight.bind(accessClient);
  accessClient.preflight=async(...args)=>{
   const result=await readPreflight(...args);
   await page.reload();
   return result;
  };
  await assert.rejects(accessClient.actOn(2,{...act,id:'stale-action'}),{code:'ACTION_PREFLIGHT_SOURCE_CHANGED',dispatch:'not-attempted',effectUnknown:false});
  assert.equal(await page.locator('#result').textContent(),'Ready');
  const runEffect=accessClient.effect.bind(accessClient);
  accessClient.effect=async(...args)=>{
   await page.reload();
   return runEffect(...args);
  };
  const refused=await accessClient.fillForm(2,fill);
  assert.equal(refused.status,'not-attempted');
  assert.equal(refused.stopCode,'ACTION_PREFLIGHT_SOURCE_CHANGED');
  assert.equal(await page.locator('#field').inputValue(),'');
  const exact=await accessClient.readPage(2,{selector:'#result',maxChars:5,collectControls:false});
  assert.equal(exact.text,'Ready');
  assert.equal(exact.coverage.truncated,false);
  assert.equal(exact.coverage.nextSteps,undefined);

  const fetched=path.join(dir,'authenticated');
  const response=await accessClient.authenticatedFetch(2,source+'/direct',{output:fetched,maxBytes:11});
  assert.equal(response.httpOK,true);
  assert.equal(await readFile(fetched,'utf8'),'owned bytes');
  const head=await accessClient.authenticatedFetch(2,source+'/direct',{method:'HEAD',output:path.join(dir,'head'),maxBytes:0});
  assert.equal(head.artifact.bytes,0);
  const notSaved=path.join(dir,'not-saved');
  await assert.rejects(accessClient.authenticatedFetch(2,outside+'/destination',{output:notSaved}),
   {code:'FETCH_ORIGIN_MISMATCH',dispatch:'not-dispatched'});
  assert.equal(outsideHits,0);
  const runPage=accessClient.run.bind(accessClient);
  accessClient.run=async(code,config)=>{
   if(code.includes("mode:'same-origin',credentials:'same-origin'"))await page.reload();
   return runPage(code,config);
  };
  await assert.rejects(accessClient.authenticatedFetch(2,source+'/direct',{output:notSaved}),
   {code:'FETCH_SOURCE_CHANGED',dispatch:'not-dispatched'});
  await assert.rejects(access(notSaved),{code:'ENOENT'});
 });
