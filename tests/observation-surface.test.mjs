import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,disposable} from './retro-browser-fixture.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {cleanCliError} from '../tools/cli-output.mjs';
import {assessReadiness084} from '../tools/readiness-signals084.mjs';
import {compactReadiness087} from '../tools/compact-readiness087.mjs';
import {documentSurface} from '../tools/document-surface.mjs';

test('D33 D50 D53 status cannot replace the goal, an unavailable goal cannot be called empty or matched',()=>{
 const identity={document:'1',url:'https://example.test/reader'};
 const record={before:identity,after:identity,readyState:'complete',markers:{},hints:[],refresh:[],coverage:{truncated:false}};
 for(const [status,label] of [[200,'success-status'],[202,'accepted-pending-or-usable'],[404,'http-error'],[500,'http-error'],[0,'unverified']]){
  for(const matched of [true,false]){
   const navigationTiming={state:status?'observed':'zero',status};
   const sample={...record,goal:{matched},navigationTiming};
   const assessment=assessReadiness084(sample);
   assert.equal(assessment.evidence.transport,label);
   assert.equal(assessment.evidence.task,matched?'goal-observed':'goal-not-observed');
   assert.equal(assessment.evidence.empty,'unverified');
   const compact=compactReadiness087({assessment,native:{},limits:{},budget:{},verification:{},diagnostics:{}});
   assert.deepEqual(compact.assessment.evidence,assessment.evidence);
   assert.equal(assessReadiness084({...sample,after:{...identity,document:'2'}}).evidence.task,'unverified');
   assert.equal(assessReadiness084({...sample,goal:{matched:false,incomplete:true}}).evidence.task,'unverified');
  }
 }
});

test('D04 D07 D10 D23 D33 D37 D50 D53 document purpose and barriers survive successful reads without claiming task completion',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 const samples=[
  ['Tato doména je na prodej','<h1>Tato doména je na prodej</h1>','domain-sale-candidate'],
  ['Domain for sale','<article><h1>Domain for sale</h1></article>',null],
  ['Domain for sale','<h1>Domain for sale</h1><p>'+'content '.repeat(400)+'</p>',null],
  ['Page not found','<main><h1>404 – Page not found</h1><nav>home</nav></main>','error-surface-candidate'],
  ['Obec','<main><h1>Telefon 404 123 000</h1><article>Not found, kód 404</article></main>',null],
  ['Historie odstávek','<main><article><h1>503</h1></article></main>',null],
  ['Archivní záznam 99','<main><span>0 výsledků</span><h1>Pomůcka 1646</h1></main>',null],
  ['Bitdefender','<main><h1>Suspicious page blocked for your protection</h1></main>','client-warning-candidate'],
  ['Article about Bitdefender','<main><h1>About Bitdefender</h1><p>Suspicious page blocked</p></main>',null],
  ['Webová ochrana od společnosti Bitdefender','<main><p>Podezřelá stránka zablokována pro vaši ochranu</p></main>','client-warning-candidate'],
  ['Bitdefender','<article><h1>Suspicious page blocked</h1><p>Článek</p></article>',null],
  ['Přihlášení','<nav><a>Přihlásit</a></nav><main><input type=email></main>',null],
  ['Results','<main><h2>Sign in</h2><form><input type=email><input type=password></form></main>','sign-in-form'],
  ['Results','<dialog open><h2>Přihlášení</h2><input name=username><input type=password></dialog>','login-dialog'],
  ['Results','<h1>Archive</h1><form hidden><h2>Sign in</h2><input type=email><input type=password></form>',null],
  ['Results','<dialog open><h2>Cookie settings</h2><button>OK</button></dialog>',null]
 ];
 for(const [title,html,hint] of samples){
  await page.evaluate(title=>document.title=title,title);
  await set(html);
  const evidence=await page.evaluate(documentSurface,{limit:4000,ms:150});
  assert.deepEqual(evidence.flags,hint?[hint]:[],title);
  const read=await c.readPage(1,{readinessHint:true,collectControls:false,urlMode:'path'});
  assert.equal(read.readinessHint.evidence.task,'no-goal');
  assert.equal(read.readinessHint.evidence.transport,'success-status');
  assert.deepEqual(read.readinessHint.evidence.surface?.flags,hint?[hint]:[],title);
  if(!hint)assert.equal(read.readinessHint.interstitial,undefined);
 }
});

test('D03 D15 D22 D28 a short main document can refer to an unrelated donation frame, the right child or an open component',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 await set('<nav><div id=locale></div></nav><div id=service></div>');
 await page.evaluate(()=>{
  document.querySelector('#locale').attachShadow({mode:'open'}).innerHTML='<button>EN</button>';
  document.querySelector('#service').attachShadow({mode:'open'}).innerHTML='<div><h1>OCLC 875128362</h1></div>';
 });
 const read=await c.readPage(1,{collectControls:false});
 assert.ok(read.surface.counts.contentHosts>=1);
 assert.ok(read.surface.counts.navigationHosts>=1);
 assert.doesNotMatch(read.text,/875128362/);
 assert.match((await c.readPage(1,{composed:true,collectControls:false})).text,/875128362/);
 await assert.rejects(c.readPage(1,{selector:'main'}),error=>{
  assert.equal(mcpErrorResult(error).surface.counts.contentHosts,1);
  assert.match(error.diagnostic.next,/composed/);
  return true;
 });
 await page.locator('#service').evaluate(n=>n.remove());
 assert.equal((await c.readPage(1,{})).surface.counts.contentHosts,0);
 await page.route('https://catalog.invalid/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',
  body:r.request().url().includes('donate')?'<title>Donate</title><p>'+'Donation '.repeat(40)+'</p>':
   '<title>Pelhřimov 1795</title><main>Soupis 1795 <input required><canvas></canvas></main>'}));
 await set('<iframe src="https://catalog.invalid/donate"></iframe><iframe src="https://catalog.invalid/tema?token=redacted"></iframe>');
 await page.frameLocator('iframe').last().locator('input').waitFor();
 const summary=await c.frameSummary(1,{includeReadTargets:true,preview:{expectedPath:'/tema',titleIncludes:'pelhřimov'}});
 assert.equal(summary.frames.length,3);
 const [_,donation,topic]=summary.frames;
 assert.equal(donation.preview.pathMatch,false);
 assert.equal(donation.preview.roleHint,'donation-title');
 assert.equal(topic.preview.titleMatch,true);
 assert.equal(topic.preview.pathMatch,true);
 assert.equal(topic.preview.counts.requiredEmpty,1);
 assert.equal(topic.preview.counts.canvas,1);
 assert.ok(topic.preview.counts.bodyTextUnits<donation.preview.counts.bodyTextUnits);
 assert.doesNotMatch(JSON.stringify(topic.preview),/token/);
 assert.equal(topic.readTargetState,'issued');
 const res=await c.readFrame050(1,{target:topic.readTarget,selector:'main'});
 assert.match(JSON.stringify(res),/Soupis 1795/);
 await assert.rejects(c.frameSummary(1,{preview:{}}));
});

test('D32 D46 post-action readback distinguishes pointer interception and a new sign-up gate without resubmitting',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 await set('<button onclick="this.dataset.sent=1">Submit</button><dialog open style="width:100%;height:100%;position:fixed;inset:0">Privacy</dialog>');
 const req={kind:'click',selector:'button',postcondition:{selector:'#done'},timeoutMs:480,postconditionTimeoutMs:160};
 const failure=async code=>assert.rejects(c.actOn(1,req),e=>{
  assert.equal(e.code,code);
  for(const projected of [e,cleanCliError(e),mcpErrorResult(e)]){
   assert.equal(projected.afterAction.state,'observed');
   assert.equal(projected.afterAction.automaticReplay,false);
   if(code==='ACTION_COMMAND_TIMEOUT'){
    assert.equal(projected.preflight.targetEvidence.matches.centerIntercepted,1);
    assert.equal(projected.afterAction.surface.counts.dialogs,1);
    assert.equal(projected.effectUnknown,true);
   }else{
    assert.equal(projected.dispatch,'completed');
    assert.equal(projected.afterAction.urlChanged,true);
    assert.equal(projected.afterAction.originChanged,false);
    assert.equal(projected.afterAction.documentChanged,false);
    assert.deepEqual(projected.afterAction.surface.flags,['registration-form']);
    assert.doesNotMatch(JSON.stringify(projected.afterAction),/test-user|sensitive/);
   }
  }
  return true;
 });
 await failure('ACTION_COMMAND_TIMEOUT');
 assert.equal(await page.locator('button').getAttribute('data-sent'),null);
 await page.evaluate(()=>{
  document.querySelector('dialog').remove();
  document.querySelector('button').onclick=()=>{
   document.body.dataset.called=Number(document.body.dataset.called||0)+1;
   history.replaceState(null,'','/register?token=sensitive');
   document.body.innerHTML='<main><h1>Create a free account</h1><form><input type=email value="test-user"></form></main>';
  };
 });
 await failure('ACTION_POSTCONDITION_NOT_OBSERVED');
 assert.equal(await page.locator('body').getAttribute('data-called'),'1');
});
