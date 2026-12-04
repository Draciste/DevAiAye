import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { BrowserAccess } from '../tools/browser-access.mjs';

// Keep the fixture and expectations outside the implementation under review.
test('only the product price can authorize the dependent read', async t => {
  const require = createRequire(new URL('../runtime/package.json', import.meta.url));
  const browser = await require('playwright').chromium.launch({ channel: 'chrome', headless: true });
  t.after(() => browser.close());
  t.diagnostic('Chrome ' + browser.version() + ', local document and substituted extension transport');
  const page = await browser.newPage();
  await page.route('https://qualification.test/offer', route => route.fulfill({
    contentType: 'text/html; charset=utf-8',
    body: '<article id="offer"><span class="sku">A-42</span><span class="iso">EUR</span><span class="terms">A/1</span>' +
      '<span class="value" role="img"></span><span class="delivery">Versandkosten 8,90 €</span>' +
      '<p class="witness">consumer read</p></article><span id="reference" hidden></span>',
  }));
  await page.goto('https://qualification.test/offer');

  const stateDir = await mkdtemp(join(tmpdir(), 'inquisitor-offer-'));
  t.after(() => rm(stateDir, { recursive: true, force: true }));
  const client = new BrowserAccess('qualification', {
    env: { ...process.env, DEVAIAYE_STATE_DIR: stateDir },
  });
  await client.ensureSessionOrigin();
  // Substitute only the extension transport and its tab lease in this local fixture.
  client.leases.set(1, { owned: true, tabId: 1, creationId: 'original',
    claimGeneration: 'generation', connectionDocument: 'connection' });
  client.info = async () => ({ extensionVersion: '0.0.0', connectionDocument: 'connection' });
  client.identity = () => page.evaluate(() => ({ url: location.href, document: String(performance.timeOrigin) }));
  client.targetCode = async (_tab, body) => body;
  client.run = async source => JSON.parse(JSON.stringify(
    await runInNewContext('(async target => {' + source + '})')(page)
  ));

  const args = { selector: '#offer', fields: [
    { kind: 'sku', selector: '.sku' }, { kind: 'currency-code', selector: '.iso' },
    { kind: 'current-price', selector: '.value' }, { kind: 'price-condition', selector: '.terms' },
  ], priceLocale: 'de-DE', verifyOffer: { expected: { sku: 'A-42', 'price-condition': 'B/2' }, currencyCode: 'EUR' } };
  const readPage = client.readPage.bind(client);
  let dispatched = 0;
  client.readPage = async (...params) => {
    dispatched++;
    return readPage(...params);
  };
  const scenarios = [
    { text: 'Preis 8,90 €', condition: 'A/1', expected: false },
    { text: 'Preis 8,90 €', condition: 'B/2', expected: true },
    { text: 'Versandkosten 8,90 €', condition: 'B/2', expected: false },
    { text: 'Koszty dostawy 8,90 €', condition: 'B/2', expected: false },
    { text: 'Frais de port 8,90 €', condition: 'B/2', expected: false },
    { text: '8,90 € inklusive Versand', condition: 'B/2', expected: true },
    { text: '8,90 € včetně dopravy', condition: 'B/2', expected: true },
    { text: 'Preis 8,90 € zzgl. Versand', condition: 'B/2', expected: true },
    { text: 'Od 8,90 €', condition: 'B/2', expected: false },
    { text: 'From € 8,90', condition: 'B/2', expected: false, prefixCurrency: true },
    { text: '€ 8,90', condition: 'B/2', expected: true, prefixCurrency: true },
    { text: '8,90 €–12,90 €', condition: 'B/2', expected: false },
    { text: '8,90 € inkl. Versand, zzgl. Lieferkosten', condition: 'B/2', expected: false },
    { text: 'Netto 8,90 €', condition: 'B/2', expected: false },
    { text: 'Pfand 8,90 €', condition: 'B/2', expected: false },
    { text: '8,90 € s kódem', condition: 'B/2', expected: false },
    { text: '8,90 €', condition: 'B/2', expected: true },
    { text: 'Versandkosten 8,90 €', aria: 'Preis 8,90 €', condition: 'B/2', expected: false },
    { text: 'Preis 8,90 €', aria: 'Versandkosten 8,90 €', condition: 'B/2', expected: false },
    { text: 'Preis 8,90 €', aria: 'Pfand 8,90 €', labelledBy: true, condition: 'B/2', expected: false },
  ];
  for (const [index, { text, condition, expected, aria = text, labelledBy = false, prefixCurrency = false }] of scenarios.entries()) {
    await page.evaluate(({ text, condition, aria, labelledBy, prefixCurrency }) => {
      const field = document.querySelector('.value');
      const [before, after] = text.split(prefixCurrency?'€ 8,90':'8,90 €');
      field.removeAttribute('aria-labelledby');
      field.removeAttribute('aria-label');
      if (labelledBy) {
        document.querySelector('#reference').textContent = aria;
        field.setAttribute('aria-labelledby', 'reference');
      } else {
        field.setAttribute('aria-label', aria);
      }
      const digits='<span class="major">8</span>,<span class="minor">90</span>';
      field.innerHTML = prefixCurrency?'<span class="currency">€ </span>'+digits:digits+'<span class="currency"> €</span>';
      field.prepend(before);
      field.append(after);
      document.querySelector('.terms').textContent = condition;
    }, { text, condition, aria, labelledBy, prefixCurrency });
    for (const source of ['rendered-text', 'native-aria', 'price-parts']) {
      const field = { ...args.fields[2], source };
      if (source === 'price-parts') field.parts = { major: '.major', minor: '.minor', currency: '.currency' };
      const input = { ...args, fields: args.fields.map((entry, i) => i === 2 ? field : entry) };
      for (const acceptPartial of [false, true]) {
        await t.test(`${text} [${condition}], ${source}, acceptPartial=${acceptPartial}`, async () => {
          const before = dispatched;
          const result = await client.runWorkflow(1, {
            runId: `offer-${index}-${source}-${acceptPartial}`, sourcePolicy: 'document',
            ...(acceptPartial ? { acceptPartialSteps: ['offer'] } : {}),
            plan: { preset: 'read', steps: [
              { id: 'offer', kind: 'read', method: 'readProductOffer', args: input },
              { id: 'dependent', kind: 'read', method: 'readPage', dependsOn: ['offer'],
                args: { selector: '.witness', collectControls: false } },
            ] },
          });
          const [offer, dependent] = result.steps;
          assert.ok(['completed', 'partial'].includes(offer.status), JSON.stringify(offer));
          assert.deepEqual({ calls: dispatched - before, status: dependent.status },
            expected ? { calls: 1, status: 'completed' } : { calls: 0, status: 'skipped-dependency' });
        });
      }
    }
  }
  await t.test('fresh resume blocks a changed price and accepts an unchanged price', async () => {
    const makePlan=runId=>({
      runId,persist:true,
      plan:{preset:'read',steps:[
        {id:'offer',kind:'read',method:'readProductOffer',
          args:{...args,verifyOffer:{...args.verifyOffer,resumePolicy:'revalidate'}}},
        {id:'dependent',kind:'read',method:'readPage',dependsOn:['offer'],
          precondition:{selector:'#ready',timeoutMs:100},args:{selector:'.witness',collectControls:false}},
      ]},
    });
    for (const changed of [true,false]){
      await page.evaluate(() => {
        const price=document.querySelector('.value');
        price.removeAttribute('aria-labelledby');
        price.removeAttribute('aria-label');
        price.textContent='8,90 €';
        document.querySelector('#ready')?.remove();
      });
      const input=makePlan('resume-offer-'+changed);
      const first=await client.runWorkflow(1,input);
      assert.equal(first.steps[0].status,'completed');
      assert.equal(first.steps[1].status,'paused');
      const before=dispatched;
      await page.evaluate(changed=>{
        if(changed)document.querySelector('.value').textContent='9,90 €';
        const ready=document.createElement('p');ready.id='ready';ready.textContent='ready';document.body.append(ready);
      },changed);
      if(changed){
        await assert.rejects(client.runWorkflow(1,{...input,resume:true}),{code:'BATCH_OFFER_INVALIDATION_REQUIRED'});
        assert.equal(dispatched,before);
      }else{
        const resumed=await client.runWorkflow(1,{...input,resume:true});
        assert.equal(resumed.steps[1].status,'completed');
        assert.equal(dispatched,before+1);
      }
    }
  });
});
