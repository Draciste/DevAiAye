import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {BrowserAccess,nativeCommand} from '../tools/browser-access.mjs';
import {commandSummary,transportDecision,commandObservation072} from '../tools/command-observation072.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {errorFeedback076} from '../tools/feedback076.mjs';
import {workflowFixtureEnv} from './fixtures/workflow-state.mjs';
import {fixture,disposable} from './retro-browser-fixture.mjs';

async function temp(t){
 const dir=await mkdtemp(join(tmpdir(),'devaiaye-probe-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 return dir;
}
test('D30 D57 actual transport distinguishes seven reported errors, deadlines, lost results and success without inferring effects',async t=>{
 const root=await temp(t),pkg=join(root,'runtime/node_modules/@playwright/cli');
 await mkdir(pkg,{recursive:true});
 await writeFile(join(pkg,'playwright-cli.js'),`
  if(process.env.DELAY==='yes')setTimeout(()=>{},30000);
  else {if(process.env.BODY)console.log(process.env.BODY);
  if(process.env.DIAG)console.error(process.env.DIAG);
  process.exitCode=Number(process.env.EXIT);}
 `);
 const execute=(body,code=1,extra={},params={})=>nativeCommand('probe',['run-code','async page => true'],{
  root,env:{...process.env,BODY:body,EXIT:String(code),DIAG:'',DELAY:'no',...extra},...params});
 let prior;
 for(const [text,signal,count=false,pause=false] of [
  ['locator.fill: Error: strict mode violation: #last_name resolved to 2 elements','ambiguous-target'],
  ['page.evaluate: TypeError: cannot read properties of undefined','invalid-expression'],
  ['SyntaxError: invalid code after completing one action','invalid-expression'],
  ['page.goto: net::ERR_BLOCKED_BY_CLIENT at https://example.invalid','navigation-error'],
  ['page.goto: Timeout 1500ms exceeded.','deadline'],
  ['Error: Stale or released tab lease','claim-unavailable',false,true],
  ['page.close: Target page, context or browser has been closed','provider-closed',false,true],
  ['Original Playwright connection is unavailable','provider-disconnected',true,true],
  ['button text: page.goto: net::ERR_CONNECTION_REFUSED','other-command-error']
 ]){
  await assert.rejects(execute(JSON.stringify({isError:true,error:text+'\nsecret-marker'})),e=>{
   const d=transportDecision(e);
   assert.equal(d.countFailure,count,text);assert.equal(d.pause,pause,text);
   for(const p of [d.summary,mcpErrorResult(e).commandSummary,errorFeedback076(e).commandSummary]){
    assert.equal(p.resultEnvelopeReceived,true);
    assert.equal(p.commandErrorObserved,true);
    assert.equal(p.transportReason,'command_error_reported');
    assert.equal(p.providerSignal,signal);
    assert.equal(p.connection,'unverified');assert.equal(p.automaticReplay,false);
    assert.doesNotMatch(JSON.stringify(p),/secret-marker/);
   }
   assert.equal(e.dispatch,'attempted-effect-unknown');assert.equal(e.effectUnknown,true);
   if(signal==='navigation-error'){
    assert.equal(e.commandObservation.navigationErrorCode,'ERR_BLOCKED_BY_CLIENT');
    assert.match(mcpErrorResult(e).commandObservation.networkDiagnostic.next,/policy/);
   }
   prior=e;return true;
  });
 }
 for(const [input,env,params,reason,signal,count] of [
  ['',{}, {},'nonzero_exit','missing-result',true],
  ['',{DIAG:"The browser 'probe' is not open, please run open first"}, {},'nonzero_exit','session-not-open',true],
  ['x'.repeat(1245),{},{maxOutputBytes:1024},'response_limit_effect_unknown','output-limit',false],
  ['',{DELAY:'yes'},{timeoutMs:260},'transport_timeout_effect_unknown','deadline',true]
 ]){
  await assert.rejects(execute(input,1,env,params),e=>{
   const d=transportDecision(e);
   assert.equal(d.countFailure,count);assert.equal(d.summary.transportReason,reason);
   assert.equal(d.summary.providerSignal,signal);assert.equal(d.summary.resultEnvelopeReceived,false);
   assert.equal(d.summary.commandErrorObserved,null);return true;
  });
 }
 assert.deepEqual(await execute(JSON.stringify({result:JSON.stringify({alive:true})}),0),{alive:true});
 assert.equal(commandSummary({...prior.commandObservation,providerSignal:'arbitrary'}).providerSignal,'other-command-error');
});
test('D01 D41 D55 D57 workflow pauses the lost claim, independent commands survive repeated caller errors',async t=>{
 for(const [message,count] of [['Error: Stale or released tab lease',1],['page.evaluate: TypeError: private-marker',5]]){
  const dir=await temp(t),c=new BrowserAccess('read-probe',{env:workflowFixtureEnv(t,dir)});
  await c.ensureSessionOrigin();
  const identity={url:'https://example.test/offer',document:'sample'};
  c.leases.set(1,{owned:true,tabId:1,creationId:'original',claimGeneration:'generation',connectionDocument:'source'});
  c.info=async()=>({extensionVersion:'0.0.0',connectionDocument:'source'});
  c.targetCode=async(_tab,body)=>body;c.identity=async()=>identity;
  let calls=0;
  c.run=async()=>{
   if(++calls===5)return {kind:'page-read',identity,coverage:{endReason:'end-of-scope'},text:'Verified'};
   const observation=commandObservation072({envelope:{isError:true,error:message},envelopeReceived:true,transportReason:'command_error_reported',exitCode:1});
   throw Object.assign(Error(message),{code:'TRANSPORT_RESULT_UNAVAILABLE',effectUnknown:true,dispatch:'attempted-effect-unknown',commandObservation:observation});
  };
  const r=await c.runWorkflow(1,{runId:'probe',full:true,persist:true,
   plan:{preset:'read',steps:Array.from({length:5},(_,i)=>({id:'s'+i,kind:'read',method:'readPage',args:{selector:'div'}}))}});
  assert.equal(calls,count,JSON.stringify(r.steps.map(s=>[s.status,s.errorCode])));
  for(const rows of [r.steps,r.full.steps]){
   assert.equal(rows[0].readFailure.command.providerSignal,count===1?'claim-unavailable':'invalid-expression');
   assert.equal(rows[0].readFailure.command.pauseDependentCalls,count===1);
   assert.doesNotMatch(JSON.stringify(rows),/private-marker/);
   assert.equal(rows.at(-1).status,count===1?'paused':'completed');
  }
 }
});

test('D02 D08 D18 D21 one bounded read after an earlier timeout, native warning and unavailable document are different',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 await set('<h1>Čtvrtek – 東京</h1>');
 const state={binding:'source',ids:new WeakMap([[page,1]]),creations:new Map([['original',{page,tabId:1}]]),released:new WeakSet()};
 const tag=Symbol.for('DevAiAye.extension-page-provider092');
 page.context()[tag]=state;
 const commandObservation=commandObservation072({exitCode:1,transportReason:'transport_timeout_effect_unknown'});
 c.run=async()=>{throw Object.assign(Error('unknown'),{commandObservation,code:'TRANSPORT_RESULT_UNAVAILABLE'});};
 await assert.rejects(c.readPage(1),e=>mcpErrorResult(e).readFailure.command.providerSignal==='deadline');
 delete c.run;delete c.targetCode;
 let calls=0,timeoutMs,originalURL=page.url(),override;
 c.command=async(_s,args,o)=>{
  calls++;timeoutMs=o.timeoutMs;
  const value=await runInNewContext('('+args[1]+')',{URL,setTimeout,clearTimeout,performance})(override??page);
  return JSON.parse(JSON.stringify(value));
 };
 c.transportGraceMs=60000;
 const opts={budgetMs:2500,settleMs:80,marker:{selector:'h1',text:'Čtvrtek – 東京'}};
 const a=await c.reconcileTab(1,opts);
 assert.equal(a.marker,'observed',JSON.stringify(a));assert.equal(calls,1);
 assert.ok(timeoutMs>0&&timeoutMs<=2500);
 assert.equal(a.history.recent[0].signal,'deadline');assert.equal(a.page,'present');
 assert.equal(a.comparison,'sampled-fields-stable');assert.equal(a.cleanup.nativeTab,'unverified');
 assert.equal(a.siteOperation,'unverified');assert.equal(page.url(),originalURL);
 assert.equal((await c.reconcileTab(1,{...opts,marker:{selector:'h1',text:'different'}})).marker,'mismatch');
 await page.evaluate(()=>{document.title='  Adressbuch   – 1876   ';document.body.style.opacity='0';});
 const hidden=await c.reconcileTab(1,{...opts,expectedTitle:'Adressbuch – 1876'});
 assert.equal(hidden.title,'observed');assert.notEqual(hidden.marker,'observed');
 assert.equal(hidden.siteOperation,'unverified');
 assert.doesNotMatch(JSON.stringify(hidden),/Adressbuch/);
 await page.evaluate(()=>{document.body.style.opacity='1';});
 const shown=await c.reconcileTab(1,{...opts,expectedTitle:'Adressbuch – 1872'});
 assert.equal(shown.title,'mismatch');assert.equal(shown.marker,'observed');
 const browserSurface=(url,delay=false)=>{
  const p={url:()=>url,isClosed:()=>false,evaluate:()=>delay?new Promise(()=>{}):Promise.reject(Error())};
  const context={[tag]:{...state,creations:new Map(),ids:new WeakMap([[p,1]])},pages:()=>[p]};
  override={context:()=>context};
 };
 browserSurface('chrome-error://chromewebdata/?secret-marker');
 const b=await c.reconcileTab(1,opts);
 assert.equal(b.access,'browser-interstitial');assert.equal(b.document,'unverified');
 assert.doesNotMatch(JSON.stringify(b),/secret-marker/);assert.equal(b.automaticReplay,false);
 browserSurface('chrome-extension://otherextension/');
 assert.equal((await c.reconcileTab(1,opts)).access,'protected-surface');
 browserSurface('https://unavailable.invalid/?secret-marker',true);
 const deadline=await c.reconcileTab(1,{budgetMs:500});
 assert.equal(deadline.document,'deadline');assert.equal(deadline.page,'present');assert.equal(deadline.waiting,'may-help');
 override=null;state.released.add(page);
 assert.equal((await c.reconcileTab(1)).access,'released');
 state.binding='other';
 assert.equal((await c.reconcileTab(1)).access,'connection-changed');
 const saved=calls;
 c.pageProviderBinding092=async()=>{await new Promise(r=>setTimeout(r,370));return 'source';};
 assert.equal((await c.reconcileTab(1,{budgetMs:300})).access,'budget-exhausted');
 assert.equal(calls,saved);
});

test('D08 D20 D21 named child evidence survives a failed parent check and ignores unrelated tabs',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 const ctx=page.context(),state={binding:'source',ids:new WeakMap([[page,1]]),creations:new Map(),released:new WeakSet()};
 ctx[Symbol.for('DevAiAye.extension-page-provider092')]=state;
 const destination='https://observation.invalid/results?id=private-marker';
 await ctx.route('https://observation.invalid/results**',r=>r.fulfill({contentType:'text/html',body:'<h1>Record</h1>'}));
 const outside=await ctx.newPage();await outside.goto(destination);
 await set(`<form action="http://example.invalid/submit?private-marker"><input id="term">
  <button type="button" id="trigger" onclick="window.open('${destination}','_blank')">View</button></form>
  <div id="status">Idle</div>`);
 await page.bringToFront();
 const risk=await c.preflight(1,{selector:'#term'});
 assert.equal(risk.candidates[0].context.formRoute,'https-to-http');
 const options={id:'openChild',kind:'click',selector:'#trigger',timeoutMs:1100,
  postcondition:{selector:'#status',text:'Shown'},
  observePopups:{windowMs:850,expectedOrigin:'https://observation.invalid',marker:{selector:'h1',text:'Record'}}};
 const e=await c.actOn(1,options).then(()=>null,e=>e);
 assert.equal(e.code,'ACTION_POSTCONDITION_NOT_OBSERVED',e.stack);
 const result=mcpErrorResult(e);
 assert.ok(['visible','hidden'].includes(result.afterAction.surface.visibility));
 assert.equal(typeof result.afterAction.surface.hasFocus,'boolean');
 assert.equal(result.formSubmission.formRoute,'https-to-http');
 assert.equal(result.actionTabs.count,1);
 assert.equal(result.actionTabs.children[0].state,'opener-matched');
 assert.equal(result.actionTabs.children[0].marker,'observed');
 const {ref}=result.actionTabs.children[0].reference;
 assert.equal(state.popups.get(ref).opener,page);
 assert.notEqual(state.popups.get(ref).page,outside);
 assert.equal(result.actionTabs.automaticReplay,false);
 assert.equal(ctx.pages().length,3);assert.equal(c.leases.size,1);
 assert.doesNotMatch(JSON.stringify(result),/private-marker/);
 assert.equal(page.listenerCount('popup'),0);
 await set('<form action="https://example.invalid/sign-in"><button type="button" id="trigger" onclick="this.textContent=&quot;Shown&quot;">View</button></form>');
 // Opening a popup can move focus. Exercise explicit focus admission for
 // the next independent command, keeping the original command deadline.
 const secure=await c.actOn(1,{...options,id:'noChild',focusTarget:true,acknowledgeFocusChange:true,postcondition:{selector:'#trigger',text:'Shown'}});
 assert.equal(secure.formSubmission.formRoute,'https');
 assert.equal(secure.actionTabs.count,0);
 assert.equal(secure.result.verified,true);
});

import {inspectSession} from '../tools/session-inspect.mjs';
import {closureEvidence070} from '../tools/owned-lifecycle070.mjs';
test('D06 D19 close, cleanup and native observation remain independent across offline session recovery',async t=>{
 const dir=await temp(t),env=workflowFixtureEnv(t,dir);
 const c=new BrowserAccess('native-probe',{env});
 await c.ensureSessionOrigin();
 const creationId='created',tabId=9;
 const binding='f'.repeat(64);
 const emit=(file,x)=>writeFile(join(c.dir,file+'.json'),JSON.stringify(x));
 await emit('attachment',{state:'ready',phase:'complete',pageBinding:binding});
 const receipt={connectionDocument:binding,id:creationId,tabId,pairedNativeTabId:42,state:'enrolled'};
 await emit('open-'+creationId,receipt);
 await emit('open-other',{...receipt,id:'other',connectionDocument:'foreign',pairedNativeTabId:123});
 const lease={owned:true,tabId,creationId,connectionDocument:binding,claimGeneration:'generation',tabWitness:{state:'paired',nativeTabId:42}};
 c.leases.set(tabId,lease);
 c.persistLeases=async()=>{};
 const verification={tabId,state:'page-closure-observed',evidenceScope:'provider-page'};
 let calls=0;
 const tabWitness={nativeTabId:42,basis:'paired-tab-witness',state:'removed',childEvents:{opened:2,withoutRemoval:1,incomplete:false}};
 const raw={closed:true,verification,closeRequest:'already-closed',tabWitness};
 c.bridgeCall=async(action,input)=>{assert.equal(action,'tab.closeCreated');assert.equal(input.creationId,creationId);calls++;return raw;};
 const result=await c.closeOwned(tabId,{verifyAbsent:true});
 assert.equal(calls,1);assert.equal(result.closeDispatch,'skipped');
 assert.equal(result.nativeTabState,'absent-observed');assert.equal(result.nativeReconciliationRequired,true);
 assert.equal(result.reconciliationReference.childEvents.ownership,'unverified');
 assert.match(result.next,/child/);
 const read=()=>inspectSession({root:c.root,session:c.session,env});
 const offline=await read();
 assert.equal(offline.browserChecked,false);assert.equal(offline.creations.items.length,1);
 assert.deepEqual(offline.creations.items[0],{creationId,tabId,pairedNativeTabId:42,providerCloseDispatch:'skipped',
  children:'check-independently',closure:'page-closure-observed'});
 await emit('open-'+creationId,{...receipt,reconciliationReference:{...result.reconciliationReference,creationId:'other'}});
 assert.equal((await read()).creations.items[0].pairedNativeTabId,undefined);
 assert.equal(calls,1);
 for(const state of ['replaced','present','conflict','unverified']){
  const seen=closureEvidence070({...raw,tabWitness:{...tabWitness,moved:true,state}},{tabId,creationId,pairedNativeTabId:42});
  assert.equal(seen.reconciliationReference.authority,'none');
  assert.equal(seen.nativeClosureVerified,false);
  assert.equal(seen.automaticReplay,false);
 }
});

import {popupCommand,projectActionTabs} from '../tools/action-tabs.mjs';
test('the popup association window ends independently of a later postcondition or a backwards wall clock',async()=>{
 const code=popupCommand(`async (page,begin)=>{
   begin();page.emit(49);page.emit(50);page.emit(160);
   return {verified:false};
 }`,{windowMs:50},{},1);
 let time=0,fn;
 const target={context:()=>({}),on:(_,f)=>fn=f,off:()=>fn=null,
  emit:value=>{time=value;fn({isClosed:()=>true});}};
 const run=runInNewContext(code,{URL,Date:{now:()=>2000-2*time},performance:{now:()=>time},
   setTimeout,clearTimeout});
 const raw=await run(target);
 assert.equal(fn,null);
 const tabs=projectActionTabs(raw.actionTabs);
 assert.equal(tabs.count,1);
 assert.deepEqual(tabs.children,[{state:'closed',source:'popup-event'}]);
 assert.equal(tabs.automaticReplay,false);
});
