import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,disposable} from './retro-browser-fixture.mjs';
import {existsSync} from 'node:fs';
const engine=process.env.DEVAIAYE_READER_ENGINE||'chrome';
const readerPresent=existsSync(new URL('../runtime/readers/node_modules/@mozilla/readability/package.json',import.meta.url));
test('Transient references do not imply a semantic mutation. Address and content remain distinct.',disposable,async t=>{
 const {c,page,set}=await fixture(t,engine);
 const markup='<button>Objednat T17S za 799 Kč</button><button>Storno</button><a href="?q=SECRET">číst</a>';
 await set('<h1>Other item</h1><main>'+markup+'</main>');
 const read=o=>c.readScoped(1,{reader:'aria-ai',selector:'main',...o});
 const one=await read();
 assert.equal(one.state,'observed',JSON.stringify(one));
 assert.match(JSON.stringify(one.items),/799/);
 assert.doesNotMatch(JSON.stringify(one),/SECRET|Other item|"ref"/);
 await page.evaluate(m=>document.querySelector('main').innerHTML=m,markup);
 const two=await read({compareTo:one.sample});
 assert.equal(two.comparison.sameReferenceSequence,false);
 assert.equal(two.comparison.sameSampledContent,true);
 assert.equal(two.comparison.sameSampledTargets,true);
 await page.evaluate(()=>document.querySelector('button').textContent='Objednat T17S za 899 Kč');
 const three=await read({compareTo:two.sample});
 assert.equal(three.comparison.sameSampledContent,false);
 assert.equal(three.comparison.sameDocument,true);
 assert.equal((await read({compareTo:two.sample,selector:'a'})).comparison.state,'different-scope');
 await page.evaluate(()=>document.querySelector('a').href='?q=other');
 const four=await read({compareTo:three.sample,maxChars:128});
 assert.equal(four.comparison.sameSampledTargets,false);
 assert.equal(four.comparison.sameSampledContent,true);
 assert.equal(four.state,'partial');
});

test('Explicit scoped snapshot with child authorization and separate attribution',disposable,async t=>{
 const {c,page,set}=await fixture(t,engine);
 await set('<main><p id="chosen">799 Kč</p><p aria-hidden="true">ČLEN-445</p><iframe srcdoc="<p>child-787</p>"></iframe></main><aside>UNRELATED</aside>');
 await page.frameLocator('iframe').locator('p').waitFor();
 const read=o=>c.readScoped(1,{selector:'main',reader:'aria-ai',...o});
 assert.equal((await read()).reason,'frame-permission-required');
 const narrow=await read({selector:'#chosen'});
 const assertNarrow=record=>{
  assert.deepEqual(record.items.map(row=>[row.frame,row.text]),[[0,'799 Kč']]);
  // Hex fingerprints can contain short digit strings. Validate that narrow
  // exception by key and length. Continue checking all remaining fields.
  const {sample,...content}=record;
  assert.deepEqual(Object.keys(sample).sort(),['address','content','document','references','scope','targets']);
  for(const digest of Object.values(sample))assert.match(digest,/^[a-f0-9]{64}$/);
  assert.doesNotMatch(JSON.stringify(content),/445|child-787|UNRELATED/);
  assert.doesNotMatch(JSON.stringify(record),/ČLEN-445|child-787|UNRELATED/);
 };
 assertNarrow(narrow);
 const example={...narrow,sample:{...narrow.sample,document:'445'.padEnd(64,'0')}};
 assertNarrow(example);
 for(const fault of [{extra:'445'},{items:[]},{sample:{...example.sample,source:'445'}},
                       {sample:{...example.sample,document:'445'}}])
  assert.throws(()=>assertNarrow({...example,...fault}),{code:'ERR_ASSERTION'});
 const permitted=await read({includeDescendantFrames:true});
 assert.equal(permitted.state,'observed',JSON.stringify(permitted));
 assert.match(JSON.stringify(permitted.items.filter(r=>r.frame>0)),/child-787/);
 assert.doesNotMatch(JSON.stringify(permitted.items.filter(r=>r.frame===0)),/child-787/);
 assert.doesNotMatch(JSON.stringify(permitted),/UNRELATED/);
 await set('<main><p></p><p></p><button aria-labelledby="out">Yes</button></main><div id="out">UNRELATED</div>');
 assert.equal((await read({selector:'p'})).reason,'ambiguous-region');
 assert.equal((await read()).reason,'external-accessible-relation');
 // Chrome accepts a missing closing bracket at EOF.
 assert.equal((await read({selector:'[foo'})).reason,'missing-region');
 assert.equal((await read({selector:'[['})).reason,'invalid-selector');
 await set('<main><input type="password"></main>');
 assert.equal((await read()).reason,'sensitive-form');
});

test('Article output preserves the selected source and discloses possible omissions',disposable,async t=>{
 const {c,page,set}=await fixture(t,engine);
 const story='Příliš žluťoučký kůň. Při opravě mostu bude náhradní autobus zastavovat na pravém břehu řeky. '.repeat(9);
 await set('<aside>ADVERTISEMENT</aside><main><article><h2>Změna na trati</h2><p>TEXT704 '+story+'</p><p>Pozor, LÍSTEK209 platí jenom v týdnu. '+story+
 '</p></article><aside class="sidebar"><button>CENA231</button></aside><script>NO-SCRIPT</script><table><tr><td>12 €</td></tr></table></main>');
 const html=await page.content();
 const result=await c.readScoped(1,{reader:'article',selector:'main'});
 assert.equal(html,await page.content());
 assert.match(result.source.text,/CENA231/);assert.match(result.source.text,/12 €/);
 assert.doesNotMatch(JSON.stringify(result),/NO-SCRIPT|ADVERTISEMENT/);
 assert.equal(result.counts.controls,1);assert.equal(result.counts.tables,1);
 if(readerPresent){
  assert.equal(result.derived.state,'article-candidate');assert.match(result.derived.text,/TEXT704/);
  assert.match(result.derived.text,/LÍSTEK209/);
 }else assert.equal(result.derived.state,'reader-unavailable');
 await assert.rejects(c.readScoped(1,{reader:'article',selector:'main',includeDescendantFrames:true}));
});

import {tests as cases} from './fixtures/scoped-cases.mjs';

test('17 scripted reading cases, independent visible answers, contrasting text and no live writes',disposable,async t=>{
 const {c,page}=await fixture(t,engine);
 let html;
 await page.route('https://cases.invalid/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:
  r.request().url().endsWith('/another')?'<p>DOPLNEK07</p>':html}));
 await page.route('https://other.invalid/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<p>ADRESA10</p>'}));
 const failed=[];
 for(const [name,markup,need,others] of cases){
  const nav=name==='afterNavigation'?'<nav>'+Array.from({length:60},(_,i)=>'<a href="#'+i+'">Odkaz '+i+'</a>').join('')+'</nav>':'';
  html='<!doctype html><html lang="cs"><body>'+nav+'<main>'+markup.replace('ORIGIN','https://other.invalid')+'</main></body></html>';
  if(name==='changed')await page.locator('[role=status]').evaluate(e=>e.textContent='Zrušeno STORNO77');
  else await page.goto('https://cases.invalid/');
  if(name==='updatedFrame')await page.frameLocator('iframe').locator('p').evaluate(e=>e.textContent='Platí NOVA665');
  if(name==='updatedShadow')await page.locator('#stock').evaluate(el=>{el.attachShadow({mode:'open'}).innerHTML='<p>VRACENO53</p>';});
  const visible=async()=>[await page.evaluate(()=>[document.body.innerText,document.querySelector('#stock')?.shadowRoot?.textContent].join(' ')),
   ...await Promise.all(page.frames().slice(1).map(f=>f.locator('body').innerText()))].join(' ');
  const before=await page.content(),target=await visible();
  const got=await c.readScoped(1,{reader:'aria-ai',selector:'main',includeDescendantFrames:true});
  const raw=JSON.stringify(got.items??[]);
  const missing=need.filter(term=>!target.includes(term)||!raw.includes(term));
  // These real alternatives remain evidence, never score a merged price or a
  // stale accessible label as success merely by inclusion in the whole page.
  const excluded=others.filter(x=>!['999','STARY38','XOLD70'].includes(x)&&raw.includes(x));
  if(got.state!=='observed'||missing.length||excluded.length)failed.push({name,missing,excluded,reason:got.reason});
  assert.equal(before,await page.content(),name);
  assert.equal(await visible(),target,name);
  assert.equal(page.context().pages().length,1);
  if(name==='label'){
   const button=got.items.find(x=>x.role==='button');
   assert.match(button.name,/STARY38/);assert.match(button.text,/DNES19/);assert.equal(button.nameAndTextDiffer,true);
  }
  if(name==='twoPrices'){
   const narrow=await c.readScoped(1,{reader:'aria-ai',selector:'main > section:last-of-type'});
   assert.doesNotMatch(JSON.stringify(narrow.items),/999/);
   assert.match(JSON.stringify(narrow.items),/AKCE88/);
  }
  if(name==='dialog'){
   const narrow=await c.readScoped(1,{reader:'aria-ai',selector:'dialog[open]'});
   assert.equal(narrow.state,'observed',JSON.stringify({narrow,open:await page.locator('dialog').evaluate(e=>e.open)}));
   assert.doesNotMatch(JSON.stringify(narrow.items),/XOLD70/);
   assert.match(JSON.stringify(narrow.items),/KURZ44/);
  }
 }
 assert.equal(cases.length,17);
 assert.deepEqual(failed,[]);
});