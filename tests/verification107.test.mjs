import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {createReadiness084Coordinator,validateReadinessRequest084,readiness084Schemas} from '../tools/browser-readiness084.mjs';
import {verificationSignals107} from '../tools/verification-signals107.mjs';
import {openResponse072} from '../tools/open-response072.mjs';
import {makeNavigationReceipt072,projectNavigationReceipt072} from '../tools/navigation-receipt072.mjs';
import {accessObservation072,receiptAssessment,projectNavigationSourceChange072} from '../tools/navigation-assessment072.mjs';
import {assessReadiness084} from '../tools/readiness-signals084.mjs';
import {closureEvidence070} from '../tools/owned-lifecycle070.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));

test('original Page loss retains its HTTP event and distinct browser cleanup scope',async()=>{
 const url='https://fixture.test/editor',lease={creationId:'test',tabId:7,connectionDocument:'bound'};
 const frame={},listeners=new Set();
 const request={isNavigationRequest:()=>true,frame:()=>frame,method:()=> 'GET',url:()=>url,redirectedFrom:()=>null};
 const response={request:()=>request,status:()=>200,headers:()=>({}),url:()=>url,fromServiceWorker:()=>false};
 let pageLost=true,src=response;
 const cause=Error('Provider Page unavailable');
 const target={on:(_event,fn)=>listeners.add(fn),off:(_event,fn)=>listeners.delete(fn),mainFrame:()=>frame,isClosed:()=>pageLost,
  goto:async()=>{if(src)for(const listener of listeners)listener(src);throw cause;}};
 const result=await openResponse072(target,url,{});
 assert.equal(result.targetAccess,'provider-page-lost');
 assert.equal(result.mainResponse.status,200);
 assert.equal(listeners.size,0);
 const observedError=Object.assign(new Error('Navigation command returned an error'),{code:'OPEN_NAVIGATION_UNCERTAIN',effectUnknown:true,
  commandObservation:{kind:'command-observation072',resultEnvelopeReceived:true,commandErrorObserved:true,cancellationUnknown:true}});
 const at='2026-12-02T10:00:00.000Z';
 observedError.navigationReceipt=makeNavigationReceipt072({session:'fixture',lease,requestedUrl:url,startedAtUTC:at,finishedAtUTC:at,result,error:observedError});
 const output=mcpErrorResult(observedError);
 const attempt=receiptAssessment(output.navigationReceipt,{...lease,attemptId:lease.creationId,session:'fixture'},null,null,url);
 assert.equal(attempt.state,'attempt-only');
 assert.equal(attempt.recordedAttemptStatus,200);
 assert.equal(attempt.targetAccess,'provider-page-lost');
 assert.equal(output.navigationRecovery.tabId,7);
 assert.equal(output.navigationRecovery.options.includePage,false);
 const malformed=structuredClone(output.navigationReceipt);
 delete malformed.targetAccess;
 assert.equal(receiptAssessment(malformed,{...lease,attemptId:lease.creationId,session:'fixture'},null,null,url).state,'invalid');
 src=null;
 assert.equal((await openResponse072(target,url,{})).mainResponse,null);
 pageLost=false;src=response;
 await assert.rejects(openResponse072(target,url,{}),cause);
 const pending={...target,goto:async()=>response,evaluate:async()=>{throw cause;}};
 assert.equal((await openResponse072(pending,url,{})).targetAccess,'snapshot-unavailable');
 pageLost=true;
 assert.equal((await openResponse072(pending,url,{})).targetAccess,'provider-page-lost');
 const scoped=closureEvidence070({closed:true,verification:{state:'page-closure-observed'}},{scoped:true,tabId:7,creationId:'test'});
 assert.equal(scoped.closureEvidence.nativeTab,'unverified');
 assert.equal(scoped.closureEvidence.providerPage,'closure-observed');
 assert.equal(scoped.closureEvidence.group,'unverified');
 assert.equal(closureEvidence070({verification:{state:'absent-observed'}}).closureEvidence.nativeTab,'absent-observed');
});

test('passive readiness reports an access-route candidate while keeping goal evidence separate',()=>{
 const origin='https://fixture.test';
 const sample=(path,after=path,matched=false)=>assessReadiness084({
  before:{url:origin+path,document:'original'},after:{url:origin+after,document:'original'},goal:{matched},
  markers:{},refresh:[],coverage:{truncated:false},hints:[]
 });
 assert.equal(sample('/login.html?next=ignored').accessRoute.kind,'sign-in');
 assert.equal(sample('/en-GB/risk/challenge/').accessRoute.kind,'verification');
 assert.equal(sample('/guides/login.html').accessRoute,undefined);
 assert.equal(sample('/?return=/risk/challenge').accessRoute,undefined);
 assert.equal(sample('/login.html','/offers').accessRoute,undefined);
 assert.equal(sample('/login.html','/login.html',true).state,'goal-observed');
 assert.equal(sample('/login.html').state,'observed');
});

test('verification phrases use bounded multilingual matches rather than substring search',()=>{
 const {phrase}=verificationSignals107();
 for(const [text,language] of [
  ['Ověřte že jste člověk','cs'],['Potvrďte, že nejste robot','cs'],['Overte že nie ste robot','sk'],
  ['Bitte bestätigen Sie, dass Sie ein Mensch sind','de'],['Sprawdź, czy jesteś człowiekiem','pl'],
  ['Nem vagyok robot','hu'],['Please verify you are a human','en'],
  ['Are you a human?','en'],['Nejsem robot.','cs'],['Nie som robot','sk'],
  ['Sind Sie ein Mensch?','de'],['Je ne suis pas un robot','fr'],['¿Eres humano?','es'],
  ['Non sono un robot','it'],['Não sou um robô','pt'],['Ik ben geen robot','nl'],
  ['Nie jestem robotem','pl'],['Я людина','uk'],['Я человек','ru'],['Я не робот','und'],
  ['Ben robot değilim','tr'],['\u200fهل أنت إنسان؟','ar'],['私はロボットではありません。','ja'],
  ['로봇이 아닙니다','ko'],['我不是機器人。','zh'],
 ])assert.equal(phrase('control',text),language,text);
 for(const text of ['An article about “Are you a human?”','Please wait','Google CAPTCHA','x'.repeat(257)])
  assert.equal(phrase('control',text),null,text);
});

test('six seconds are passive, one episode survives rerenders, and content goals take priority',async()=>{
 const heading={kind:'checking-interstitial-candidate',basis:{language:'de'}};
 const integration={kind:'verification-integration-present',basis:{provider:'google-recaptcha'}};
 const id={url:'https://fixture.test/',document:'fixture'};
 async function observe(produce,options={}){
  let time=0;
  const c={session:'fixture',leases:new Map([[7,{connectionDocument:'fixture'}]]),pageProviderBinding092:async()=> 'fixture'};
  const methods=createReadiness084Coordinator({now:()=>time,sleep:async ms=>{time+=ms;},sensors:{
   probe:async()=>({before:id,after:id,markers:{},refresh:[],coverage:{truncated:false},...produce(time)}),
   identity:async()=>id,
  }}).methods;
  const observation=await methods.observeContent.call(c,7,{capture:false,watch:false,pollMs:1000,callBudgetMs:8000,totalBudgetMs:9000,...options});
  return {observation,time};
 }
 assert.equal(validateReadinessRequest084().verificationGraceMs,6000);
 assert.equal(readiness084Schemas.observeContent.properties.verificationGraceMs.default,6000);
 const persistent=await observe(()=>({hints:[heading]}));
 assert.equal(persistent.time,6000);
 assert.equal(persistent.observation.stopReason,'verification-candidate-unresolved');
 assert.equal(persistent.observation.verification.episodes[0].graceDeadlineElapsedMs,6000);
 assert.equal(persistent.observation.verification.candidateEvidence.language,'de');
 const flicker=await observe(time=>({hints:time===1000?[]:[heading],goal:{matched:time>=5000}}),{goal:{selector:'#ready'},policy:'until-goal'});
 assert.equal(flicker.time,5000);
 assert.equal(flicker.observation.stopReason,'goal-observed');
 assert.equal(flicker.observation.verification.episodes.length,1);
 const snapshot=await observe(()=>({hints:[heading]}),{policy:'snapshot'});
 assert.equal(snapshot.time,0);
 const ordinary=await observe(()=>({hints:[integration]}));
 assert.equal(ordinary.time,0);
 assert.equal(ordinary.observation.verification.state,'not-observed');
 assert.deepEqual(ordinary.observation.verification.providerIntegrations,['google-recaptcha']);
 const overridden=await observe(()=>({hints:[heading]}),{verificationGraceMs:2000});
 assert.equal(overridden.time,2000);
 const disabled=await observe(()=>({hints:[heading]}),{verificationGraceMs:0});
 assert.equal(disabled.time,0);
 const shortCall=await observe(()=>({hints:[heading]}),{callBudgetMs:2500});
 assert.equal(shortCall.time,2500);
 const shortTotal=await observe(()=>({hints:[heading]}),{totalBudgetMs:3500});
 assert.equal(shortTotal.time,3500);
});

test('AWS response evidence survives transport only at the documented status and stays on the original attempt',async()=>{
 const url='https://fixture.test/',lease={creationId:'test',tabId:7,connectionDocument:'bound'};
 const startedAtUTC='2026-12-01T10:00:00.000Z';
 for(const [status,header,expected] of [[202,'challenge','challenge'],[405,'captcha','captcha'],[403,'captcha',undefined],[202,'captcha',undefined]]){
  const target={on(){},off(){},goto:async()=>({status:()=>status,headers:()=>({'x-amzn-waf-action':header}),url:()=>url,fromServiceWorker:()=>false}),evaluate:async()=>({url,document:'original'})};
  const result=await openResponse072(target,url,{});
  const saved=makeNavigationReceipt072({session:'fixture',lease,requestedUrl:url,startedAtUTC,finishedAtUTC:startedAtUTC,result});
  const receipt=projectNavigationReceipt072(saved);
  assert.equal(receipt.response.wafAction,expected);
  const context={...lease,attemptId:lease.creationId,session:'fixture'};
  const projected=receiptAssessment(receipt,context,null,null,null,'local-navigation-receipt');
  const errorProjection=projectNavigationSourceChange072({state:'source-changed',stage:'page-sample',attempt:projected});
  assert.equal(errorProjection.attempt.wafAction?.state,expected);
  const current=receiptAssessment(receipt,context,{url,document:'other'},null,null,'local-navigation-receipt');
  const access=accessObservation072({status:200,attempt:current});
  assert.equal(access.originalAttemptAccess.state,expected?'challenge-observed':'challenge-header-absent');
  assert.equal(access.originalAttemptAccess.binding,'document-mismatch');
  assert.notEqual(access.state,'verification-interstitial-candidate');
 }
});

test('Chrome observes localized interstitials and correct frame provenance through all passive surfaces',
 {skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:45000}, async t=>{
  const browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.route('**/*',route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.hostname!=='fixture.test'||request.frame()!==page.mainFrame())return route.abort();
   return route.fulfill({status:403,contentType:'text/html; charset=utf-8',body:'<!doctype html><main></main>'});
  });
  const client=new BrowserAccess('verification-contrast107');
  client.leases.set(1,{connectionDocument:'fixture',claimGeneration:'fixture'});
  client.pageProviderBinding092=async()=> 'fixture';
  client.targetCode=async(_tab,body)=>body;
  // The actual Playwright command runs in Node, while a bare vm context omits URL.
  client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})',{URL})(page)));
  client.identity=()=>page.evaluate(()=>({document:String(performance.timeOrigin),url:location.href}));
  const explicit='https://regional.hcaptcha.com/captcha/v1/fixture/static/hcaptcha.html?example=not-exported#frame=challenge';
  await page.goto('https://fixture.test/original');
  await page.setContent(`<!doctype html><title>Einen Moment…</title><main>
    <h1>Wir überprüfen, ob Sie ein Mensch sind.</h1>
    <button>Ich bin kein Roboter</button><iframe src="${explicit}" style="width:180px;height:80px"></iframe>
    <iframe src="https://foo.captcha-delivery.com/interstitial/" style="width:180px;height:80px"></iframe>
    <iframe src="https://www.recaptcha.net/recaptcha/api2/anchor?size=invisible"></iframe>
    <iframe src="https://www.google.com.evil.test/recaptcha/api2/bframe"></iframe>
    <iframe src="https://www.google.com/recaptcha/api2/bframe" srcdoc="Local content"></iframe>
    <iframe src="https://www.google.com/recaptcha/api2/bframe" style="opacity:0"></iframe>
   </main>`);
  const assessment=await client.pageReadiness(1,{budgetMs:300,detail:'full'});
  const hints=assessment.assessment.hints;
  assert.ok(hints.some(h=>h.kind==='checking-interstitial-candidate'&&h.basis.language==='de'));
  assert.ok(hints.some(h=>h.kind==='verification-control-candidate'&&h.basis.language==='de'));
  assert.deepEqual(hints.filter(h=>h.kind==='verification-frame-candidate').map(h=>h.basis.provider),['hcaptcha','datadome']);
  assert.deepEqual(assessment.verification.providerIntegrations,['google-recaptcha']);
  assert.doesNotMatch(JSON.stringify(hints),/not-exported|evil\.test/);
  const nav=await client.navigationStatus072(1,{includePage:true});
  assert.ok(nav.contentGate.hints.some(h=>h.type==='verification-interstitial-candidate'&&h.language==='de'));
  const access=await client.inspectAccessSurface081(1,{includeHeuristics:true,frameBudgetMs:300});
  assert.ok(access.candidates.some(h=>h.provider==='hcaptcha'&&h.surface==='challenge'));
  assert.ok(access.candidates.some(h=>h.suggestedIntent==='verification-control-candidate'&&h.label.language==='de'));
  await page.evaluate(()=>{history.pushState(null,'','/after'); document.title='Please wait'; document.querySelector('main').innerHTML='<p>Article about “verifying you are human”</p><p role="status" hidden>Verifying you are human</p>';});
  const after=await client.pageReadiness(1,{budgetMs:300,detail:'full'});
  assert.equal(after.assessment.navigationTiming.state,'unavailable');
  assert.equal(after.assessment.navigationTiming.reason,'navigation-entry-url-mismatch');
  assert.equal(after.verification.candidateObserved,false);
  const observation=()=>client.pageReadiness(1,{budgetMs:300,detail:'compact'});
  await page.setContent('<title>Webová ochrana od společnosti Bitdefender</title><main><h1>Podezřelá stránka zablokována pro vaši ochranu</h1></main>');
  const warning=await observation();
  assert.equal(warning.state,'pending');
  assert.equal(warning.stopReason,'access-surface-candidate');
  assert.equal(warning.interstitial.kind,'client-warning-candidate');
  assert.equal(warning.interstitial.taskEffect,'unverified');
  assert.equal(warning.task.state,'unknown');
  await page.setContent('<main><h1>Hello!</h1><h2>Choose a country.</h2><a href="/ca">Canada</a></main>');
  const market=await observation();
  assert.equal(market.interstitial.kind,'market-selection-candidate');
  await page.setContent('<main><h1>Zaloguj się</h1><form><input type="email"><input type="password"></form></main>');
  const signIn=await observation();
  assert.equal(signIn.accessRoute.kind,'sign-in');
  assert.equal(signIn.accessRoute.basis,'visible-sign-in-heading-and-form');
  assert.equal(signIn.task.state,'unknown');
  await page.setContent('<main><h1>Zaloguj się</h1><form><input type="email"></form><form><input type="password"></form></main>');
  assert.equal((await observation()).accessRoute,undefined);
  await page.setContent('<main><h1>Article about Bitdefender</h1><h2 hidden>Choose a country.</h2><p>Podezřelá stránka zablokována pro vaši ochranu</p></main>');
  assert.equal((await observation()).interstitial,undefined);
  await page.setContent('<title>Just a moment</title><main><blockquote><h2>Ověřujeme, že jste člověk. Může to několik sekund trvat.</h2></blockquote></main>');
  assert.equal((await observation()).verification.candidateObserved,false);
  const providerURL='https://challenges.cloudflare.com/cdn-cgi/challenge-platform/fixture';
  await page.route(providerURL,route=>route.fulfill({body:'Fixture provider frame',contentType:'text/html'}));
  const frameReady=page.waitForEvent('framenavigated',frame=>frame.url()===providerURL);
  await page.evaluate(url=>{
   const host=document.createElement('div'),frame=document.createElement('iframe');
   frame.src=url;
   host.attachShadow({mode:'closed'}).append(frame);
   document.body.append(host);
  },providerURL);
  await frameReady;
  const provider=await observation();
  assert.deepEqual(provider.verification.providerFrameInventory.providers,['cloudflare-turnstile']);
  assert.equal(provider.verification.providerFrameInventory.visibility,'not-checked');
  assert.equal(provider.verification.candidateObserved,false);
  assert.equal(provider.verification.episodes.length,0);
 });
