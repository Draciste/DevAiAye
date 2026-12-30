import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,disposable} from './fixtures/isolated-page.mjs';

test('Access evidence and both readiness views distinguish goals, title-only hints and visible barriers',disposable,async t=>{
 const {client,page,set}=await setup(t);
 for(const [title,markup,signal,grace,goal=false] of [
  ['Verification','<label><input type="checkbox">أنا لست برنامج روبوت</label>','verification-control-candidate',true],
  ['Verification','<label><input type="checkbox">Δεν είμαι ρομπότ</label>','verification-control-candidate',true],
  ['CAPTCHA Verification','<main><h1>Please slide to verify</h1><input type="range"></main>','checking-interstitial-candidate',true],
  ['Checking your browser','<h1>Checking your browser</h1>','checking-interstitial-candidate',true],
  ['Bitdefender','<h1>Dangerous page blocked for your protection</h1>','client-warning-candidate',false],
  ['Accès refusé','<h1>Accès refusé</h1>','access-check-candidate',false],
  ['CAPTCHA Verification','<main></main>','verification-title-candidate',false],
  ['CAPTCHA Verification','<article id="read"><h1>Please slide to verify</h1><input type="range"></article>','verification-title-candidate',false,true],
  ['Bitdefender','<main id="read">Review<blockquote><h1>Dangerous page blocked for your protection</h1></blockquote></main>',null,false,true],
  ['Demo','<h1>Please slide to verify</h1><input type="range" hidden><article id="read">Welcome</article>',null,false,true],
 ]){
  await set(markup);
  await page.evaluate(t=>{document.title=t;window.changes=0;document.onclick=()=>window.changes++},title);
  const a=await client.inspectAccessSurface081(1,{includeHeuristics:true,frameBudgetMs:150});
  assert.equal(a.accessDecision.signal,signal,markup);
  assert.equal(a.accessDecision.target,'not-checked');
  for(const detail of ['full','compact']){
   const r=await client.pageReadiness(1,{goal:{selector:'#read'},detail});
   assert.equal(r.accessDecision.signal,signal,markup);
   assert.equal(r.accessDecision.target,goal?'observed-at-sample':'not-confirmed');
   assert.equal(r.accessDecision.authorization,'unverified');
   assert.equal(r.stopReason==='verification-grace',grace);
   assert.equal(r.state==='usable',goal);
   if(grace){
    const e=r.verification.episodes[0];
    assert.ok(Math.abs((e.graceDeadlineElapsedMs-e.startElapsedMs)-6000)<0.001);
   }
  }
  assert.equal(await page.evaluate(()=>window.changes),0);
 }
});

test('A form naming collisions cannot turn a readable goal or a verification indicator into missing content',disposable,async t=>{
 const {client,set,page}=await setup(t);
 for(const name of ['baseline','matches','getAttribute','getBoundingClientRect','nodeType','firstChild','parentElement','assignedSlot','tagName']){
  await set('<form id="form"><input type=hidden name="'+name+'" value="private-value"><span id="s">Hotovo</span><label><input type=checkbox>Verify you are human</label></form>');
  const goal=await client.pageReadiness(1,{goal:{selector:'#s',text:'Hotovo'},budgetMs:350,watch:false});
  assert.equal(goal.state,'usable',name);
  assert.equal(goal.verification.candidateObserved,true,name);
  const a=await client.inspectAccessSurface081(1,{includeFrames:false});
  assert.equal(a.state,'observed',name);
  const r=await client.readPage(1,{selector:'#form',visibility:'css-visible'});
  assert.match(r.text,/Hotovo/u,name);
  assert.equal(r.coverage.truncated,false,name);
  assert.doesNotMatch(JSON.stringify(r),/private-value/);
  if(name==='getBoundingClientRect'){
   const found=await page.locator('#form').count();
   assert.equal(found,1);
   await page.evaluate(()=>document.body.appendChild(document.querySelector('form').cloneNode(true)));
   await assert.rejects(client.readPage(1,{selector:'#form',visibility:'css-visible'}),e=>e.diagnostic?.reason==='scope_ambiguous');
  }
 }
});
