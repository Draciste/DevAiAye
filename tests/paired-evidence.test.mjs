import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { disposable, setup } from './fixtures/isolated-page.mjs';
import { validateProductOffer } from '../tools/browser-product-offer.mjs';

const origin = 'https://observation.invalid';
const args = {
  selector: 'article', priceLocale: 'de-DE',
  fields: [{ kind: 'sku', selector: '.sku' }, { kind: 'current-price', selector: '.price' }],
  verifyOffer: { expected: { sku: 'A42' }, expectedOrigin: origin, currencyCode: 'EUR' },
};
const pageBody = '<article><div class="sku">A42</div><div class="price" data-quote="Č-42">8,90 €</div></article><p id="w">Next</p>';
const binding = { attribute: 'data-quote', expected: 'Č-42' };
const options = overrides => ({ ...args, verifyOffer: { ...args.verifyOffer, ...overrides } });
const plan = spec => ({ preset: 'read', steps: [
  { id: 'price', kind: 'read', method: 'readProductOffer', args: spec },
  { id: 'next', kind: 'read', method: 'readPage', dependsOn: ['price'], args: { selector: '#w', collectControls: false } },
] });
function watchReads(client) {
  const read = client.readPage.bind(client);
  let dispatched = 0;
  client.readPage = async (...values) => {
    if (values[1]?.selector === '#w') dispatched++;
    return read(...values);
  };
  return () => dispatched;
}

test('a busy price cannot authorize a dependent read even with partial acceptance', disposable, async t => {
  const { client, set, page } = await setup(t);
  const count = watchReads(client);
  await set(pageBody);
  for (const [selector, value, allowed] of [['article','false',true],['article','true',false],['.price','TRUE',false],['#w','true',true]]) {
    await page.evaluate(([selector,value]) => {
      for (const node of document.querySelectorAll('[aria-busy]')) node.removeAttribute('aria-busy');
      document.querySelector(selector).setAttribute('aria-busy',value);
    }, [selector,value]);
    const before = count();
    const result = await client.runWorkflow(1,{runId:'busy-'+randomUUID(),plan:plan(args),acceptPartialSteps:['price']});
    assert.equal(count()-before, Number(allowed), selector+' '+value);
    if (!allowed) assert.ok(result.steps[0].stepDiagnostic.blockers.includes('offer-update-in-progress'));
  }
});

test('revalidation protects the consumer after waiting on fresh and resumed workflows', disposable, async t => {
  const { client, set, page } = await setup(t);
  const count = watchReads(client);
  const wait = client.waitForState.bind(client);
  let change;
  client.waitForState = async (...input) => {
    const observation = await wait(...input);
    if (observation.state === 'ready') await page.locator('.price').evaluate((node,text) => { node.textContent = text; }, change);
    return observation;
  };
  for (const resume of [false,true]) for (const [policy,text,allowed] of [
    ['revalidate','8,90 €',true], ['revalidate','9,90 €',false], ['historical','9,90 €',true],
  ]) {
    const setupPlan = plan(options({resumePolicy:policy}));
    setupPlan.steps[1].precondition = {selector:'#ready',timeoutMs:310};
    const request = {runId:'wait-'+randomUUID(),persist:true,plan:setupPlan};
    const before = count();
    change = text;
    if (resume) {
      await set(pageBody);
      const paused = await client.runWorkflow(1,request);
      assert.equal(paused.steps[1].status,'paused');
      assert.equal(count(),before);
    }
    await set(pageBody+'<span id="ready">yes</span>');
    const result = await client.runWorkflow(1,{...request,resume});
    assert.equal(await page.locator('.price').textContent(), text);
    assert.equal(count()-before, Number(allowed), JSON.stringify(result.steps[1]));
    if (allowed) assert.equal(result.steps[1].status,'completed');
    else assert.match(JSON.stringify(result.steps[1]), /BATCH_OFFER_INVALIDATION_REQUIRED/);
  }
});

test('a product destination and its public quote marker qualify independently', disposable, async t => {
  const { client, page, set } = await setup(t);
  const count = watchReads(client);
  const expectedProductUrls = [origin+'/fixture', origin+'/alias'];
  const spec = options({expectedProductUrls, priceReference:binding});
  await set(pageBody);
  for (const [path,ref,block] of [
    ['/fixture', 'Č-42', null], ['/category', 'Č-42','product-url-conflict'],
    ['/alias?size=9#card', 'Č-42',null], ['/alias','Č-41','price-reference-conflict'],
    ['/alias',null,'price-reference-missing'], ['/fixture','C-42','price-reference-conflict'],
  ]) {
    await page.evaluate(([path,ref])=>{
      history.replaceState(null,'',path);
      const price = document.querySelector('.price');
      if (ref === null) price.removeAttribute('data-quote');
      else price.setAttribute('data-quote',ref);
    },[path,ref]);
    const before=count();
    const result=await client.runWorkflow(1,{runId:'bind-'+randomUUID(),plan:plan(spec)});
    assert.equal(count()-before, Number(!block),JSON.stringify(result.steps[0]));
    if (block) assert.ok(result.steps[0].stepDiagnostic.blockers.includes(block));
    const read=await client.readProductOffer(1,spec);
    assert.equal(read.verification.comparable,!block);
    assert.ok(!JSON.stringify(read).includes('Č-41'));
  }
});

test('offer constraints reject ambiguous destinations and unbound identifiers before dispatch', () => {
  for (const item of ['/relative',origin+'/a?b',origin+'/a#',origin+'/../fixture','https://u@observation.invalid/a','https://other.invalid/', 'file:///a']) {
    assert.throws(()=>validateProductOffer(options({expectedProductUrls:[item]})),{dispatch:'not-attempted'});
  }
  for(const entry of [{expected:{sku:'  '}},{priceReference:{...binding,attribute:'id'}},
    {priceReference:{...binding,expected:'  '}},{expectedProductUrls:[]},{expectedProductUrls:[origin+'/',origin+'/']}]){
    assert.throws(()=>validateProductOffer(options(entry)));
  }
  assert.equal(validateProductOffer(args).selector,'article');
});

test('identical missing acknowledgements can mask opposite save outcomes', disposable, async t => {
  const { client, page, set } = await setup(t);
  const writes = new Set();
  const requests = [];
  await page.route(origin+'/save/*',async route=>{
    const key = new URL(route.request().url()).pathname.split('/').pop();
    requests.push(key);
    if (key !== 'before') writes.add(key);
    if (key !== 'confirmed') return route.abort('failed');
    await route.fulfill({body:'ok'});
  });
  for (const key of ['confirmed','before','after']) {
    await set('<button>Store</button><output>Pending</output>');
    await page.evaluate(key=>{
      document.querySelector('button').onclick=async()=>{
        try {
          const result = await fetch('/save/'+key,{method:'POST'});
          if (result.ok) document.querySelector('output').textContent='Saved';
        } catch { document.querySelector('output').textContent='Not Saved'; }
      };
    },key);
    const action = client.actOn(1,{kind:'click',selector:'button',postcondition:{selector:'output',text:'Saved'},
      postconditionMode:'transition',postconditionTimeoutMs:750});
    if (key==='confirmed') assert.equal((await action).result.verified,true);
    else await assert.rejects(action,{code:'ACTION_POSTCONDITION_NOT_OBSERVED'});
    assert.equal(requests.filter(id=>id===key).length,1);
    assert.equal(writes.has(key),key!=='before');
  }
});

test('a change on a transitive offer blocks the action before dispatch',disposable,async t=>{
  const {client,set,page}=await setup(t);
  const read=client.readPage.bind(client);
  let dispatched=0,lastOperation;
  client.actOn=async(_tab,{id})=>{
    dispatched++;
    lastOperation=id;
    return {operation:{id,state:'confirmed'},result:{verified:true,dispatch:'completed',postcondition:'observed',observedTransition:true}};
  };
  for (const change of [false,true]) {
    await set(pageBody);
    client.readPage=async(...values)=>{
      const result=await read(...values);
      if(change) await page.locator('.price').evaluate(el=>el.setAttribute('data-quote','old'));
      return result;
    };
    const workflow=plan(options({resumePolicy:'revalidate',priceReference:binding}));
    workflow.preset='guarded';
    workflow.steps.push({id:'store',kind:'action',method:'actOn',dependsOn:['next'],args:{}});
    const before=dispatched;
    const run=await client.runWorkflow(1,{runId:'store-'+randomUUID(),plan:workflow});
    assert.equal(run.steps[1].status,'completed');
    assert.equal(dispatched-before,change?0:1,JSON.stringify(run.steps));
    if(change){
      assert.equal(run.steps[2].dispatch,'not-attempted');
      assert.equal(run.steps[2].errorCode,'BATCH_OFFER_INVALIDATION_REQUIRED');
    }else{
      assert.equal(run.steps[2].status,'effect-confirmed',JSON.stringify(run.steps[2]));
      assert.equal(run.steps[2].dispatch,'completed');
      assert.equal(run.steps[2].applicationVerification,'observed');
      assert.equal(run.steps[2].actionEvidence.transitionObserved,true);
      assert.ok(lastOperation);
      assert.equal(run.steps[2].operationId,lastOperation);
    }
  }
});

test('export keys distinguish 500 correct rows from 500 rows with a substitution',disposable,async t=>{
  const {client,set,page}=await setup(t);
  const expectedIds=Array.from({length:500},(_,i)=>'ř-'+i);
  await set('<div id="grid" style="height:600px;overflow:auto"></div>');
  await page.evaluate(keys=>{
    window.revision=7;
    const grid=document.getElementById('grid');
    for(const key of keys){
      const row=document.createElement('div');
      row.dataset.id=key;
      row.textContent=key;
      row.style.height='12px';
      grid.append(row);
    }
  },expectedIds);
  const spec={containerSelector:'#grid',rowSelector:'div',idAttribute:'data-id',expectedCount:500,
    versionPath:['revision'],expectedVersion:7,expectedDocument:(await client.identity()).document,
    acknowledgeScroll:true,maxWindows:20,settleMs:10};
  const run=async options=>(await client.traverseVirtualList(1,{...spec,...options})).result;
  const valid=await run({expectedIds:[...expectedIds].reverse()});
  assert.equal(valid.complete,true);
  assert.ok(valid.windows>1);
  assert.deepEqual(Array.from(valid.rows,row=>row.id),expectedIds);
  assert.equal(valid.keyCheck.state,'matched');
  const expectedRows=expectedIds.map((id,i)=>({id,text:id,value:String(i*2)}));
  const ranked={expectedRows,requireOrder:true,valueAttribute:'data-value'};
  await page.locator('#grid > div').evaluateAll(rows=>rows.forEach((row,i)=>row.dataset.value=String(i*2)));
  assert.equal((await run(ranked)).complete,true);
  await page.locator('#grid > div').evaluateAll(rows=>{
   [rows[181].dataset.value,rows[310].dataset.value]=[rows[310].dataset.value,rows[181].dataset.value];
  });
  const shifted=await run(ranked);
  assert.equal(shifted.contentCheck.mismatches,2);
  assert.equal(shifted.orderCheck.state,'matched');
  assert.equal(shifted.complete,false);
  await page.locator('#grid > div').last().evaluate(node=>node.dataset.id='ř-replacement');
  assert.equal((await run({})).complete,true);
  const other=await run({expectedIds});
  assert.equal(other.complete,false);
  assert.equal(other.keyCheck.missing,1);
  assert.equal(other.keyCheck.unexpected,1);
  assert.equal(other.keyCheck.state,'mismatch');
  assert.equal(await page.locator('#grid').evaluate(node=>node.scrollTop),0);
  await assert.rejects(run({expectedIds:['x','x'],expectedCount:2}),/expectedIds/);
  await assert.rejects(run({expectedIds:['x']}),/expectedIds/);
  await assert.rejects(run({expectedIds:[' '],expectedCount:1}),/expectedIds/);
});
