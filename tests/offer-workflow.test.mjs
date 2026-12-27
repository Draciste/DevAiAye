import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { BrowserAccess } from '../tools/browser-access.mjs';
import { workflowFixtureEnv } from './fixtures/workflow-state.mjs';

// Keep the fixture and expectations outside the implementation under review.
test('only the product price can authorize the dependent read', {skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:90000}, async t => {
  const require = createRequire(new URL('../runtime/package.json', import.meta.url));
  const browser = await require('playwright-core').chromium.launch({ channel: 'chrome', headless: true });
  t.after(() => browser.close());
  t.diagnostic('Chrome ' + browser.version() + ', local document and substituted extension transport');
  const page = await browser.newPage();
  await page.route('https://qualification.test/offer', route => route.fulfill({
    contentType: 'text/html; charset=utf-8',
    body: '<article id="offer"><span class="sku">A-42</span><span class="iso">EUR</span><span class="terms">A/1</span>' +
      '<span class="value" role="img"></span><span class="delivery">Versandkosten 8,90 €</span>' +
      '<p class="witness">consumer read</p></article><span id="reference" hidden></span>' +
      '<style>.generated-minus::before{content:"−"}.generated-coupon::after{content:"coupon"}.hidden-minus::before{content:"−";display:none}</style>',
  }));
  await page.goto('https://qualification.test/offer');

  const stateDir = await mkdtemp(join(tmpdir(), 'inquisitor-offer-'));
  t.after(() => rm(stateDir, { recursive: true, force: true }));
  const client = new BrowserAccess('qualification', {
    env: workflowFixtureEnv(t, stateDir),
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
  const readOffer = client.readProductOffer.bind(client);
  let observations=[];
  client.readProductOffer = async (...params) => {
    const offer=await readOffer(...params);
    observations.push(offer);
    return offer;
  };
  const scenarios = [
    { id: 'offer-001', text: 'Preis 8,90 €', condition: 'A/1', expected: false },
    { id: 'offer-002', text: 'Preis 8,90 €', condition: 'B/2', expected: true },
    { id: 'offer-003', text: 'Versandkosten 8,90 €', condition: 'B/2', expected: false },
    { id: 'offer-004', text: 'Koszty dostawy 8,90 €', condition: 'B/2', expected: false },
    { id: 'offer-005', text: 'Frais de port 8,90 €', condition: 'B/2', expected: false },
    { id: 'offer-006', text: '8,90 € inklusive Versand', condition: 'B/2', expected: true },
    { id: 'offer-007', text: '8,90 € včetně dopravy', condition: 'B/2', expected: true },
    { id: 'offer-008', text: 'Preis 8,90 € zzgl. Versand', condition: 'B/2', expected: true },
    { id: 'offer-009', text: 'Od 8,90 €', condition: 'B/2', expected: false },
    { id: 'offer-010', text: 'From € 8,90', condition: 'B/2', expected: false, prefixCurrency: true },
    { id: 'offer-011', text: '€ 8,90', condition: 'B/2', expected: true, prefixCurrency: true },
    { id: 'offer-012', text: '8,90 €–12,90 €', condition: 'B/2', expected: false },
    { id: 'offer-013', text: '8,90 € inkl. Versand, zzgl. Lieferkosten', condition: 'B/2', expected: false },
    { id: 'offer-014', text: 'Netto 8,90 €', condition: 'B/2', expected: false },
    { id: 'offer-015', text: 'Pfand 8,90 €', condition: 'B/2', expected: false },
    { id: 'offer-016', text: '8,90 € s kódem', condition: 'B/2', expected: false },
    { id: 'offer-017', text: '8,90 €', condition: 'B/2', expected: true },
    { id: 'offer-018', text: 'Versandkosten 8,90 €', aria: 'Preis 8,90 €', condition: 'B/2', expected: false },
    { id: 'offer-019', text: 'Preis 8,90 €', aria: 'Versandkosten 8,90 €', condition: 'B/2', expected: false },
    { id: 'offer-020', text: 'Preis 8,90 €', aria: 'Pfand 8,90 €', labelledBy: true, condition: 'B/2', expected: false },
    { id: 'offer-021', text: '8,90 € pro Monat', condition: 'B/2', expected: false },
    { id: 'offer-022', text: '8,90 € miesięcznie', condition: 'B/2', expected: false },
    { id: 'offer-023', text: '8,90 € / 100 g', condition: 'B/2', expected: false },
    { id: 'offer-024', text: '8,90 € je 100 g', condition: 'B/2', expected: false },
    { id: 'offer-025', text: '8,90 € / m²', condition: 'B/2', expected: false },
    { id: 'offer-026', text: '8,90 € mit Kundenkarte', condition: 'B/2', expected: false },
    { id: 'offer-027', text: '8,90 € tylko dla klubowiczów', condition: 'B/2', expected: false },
    { id: 'offer-028', text: '8,90 €', aria:'9,90 €', condition: 'B/2', expected: false },
    { id: 'offer-029', text: '8,90 €', generated:'generated-minus', condition: 'B/2', expected: false },
    { id: 'offer-030', text: '8,90 €', generated:'hidden-minus', condition: 'B/2', expected: true },
    { id: 'offer-031', text: '8,90 €', adjacent:'Cena dopravy', condition: 'B/2', expected: false },
    { id: 'offer-032', text: '8,90 €', adjacent:'Doprava v ceně', condition: 'B/2', expected: true },
    { id: 'offer-033', text: '8,90 €', generated:'generated-coupon', condition:'Members only', qualified:true, expected:false },
    { id: 'offer-034', text: '8,90 €', generated:'generated-coupon', condition:'Coupon required', qualified:true, expected:true },
    { id: 'offer-035', text: 'Počáteční kredit 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-036', text: 'Vratná kauce 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-037', text: 'Ušetríte 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-038', text: 'Při koupi 2 ks: 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-039', text: 'Kun for medlemmer 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-040', text: 'Coupon SAVE10: 8,90 €', condition:'Coupon SAVE20', qualified:true, expected:false },
    { id: 'offer-041', text: 'Coupon SAVE10: 8,90 €', condition:'Coupon SAVE10', qualified:true, expected:true },
    { id: 'offer-042', text: 'Coupon 1234: 8,90 €', condition:'Coupon 5678', qualified:true, expected:false },
    { id: 'offer-043', text: 'Coupon 1234: 8,90 €', condition:'Coupon 1234', qualified:true, expected:true },
    { id: 'offer-044', text: '8,90 €', condition:'Coupon SAVE10', qualified:true, expected:false },
    { id: 'offer-045', text: '8,90 €', aria:'8,90 €–20,00 €', condition:'B/2', expected:false },
    { id: 'offer-046', text: '8,90 € bez DPH', tax:'VAT included', qualified:true, expected:false },
    { id: 'offer-047', text: '8,90 € bez DPH', tax:'VAT excluded', qualified:true, expected:true, aria:'8,90 € bez DPH' },
    { id: 'offer-048', text: 'bez DPH 8,90 €', tax:'VAT excluded', qualified:true, expected:true },
    { id: 'offer-049', text: 'doručení za 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-050', text: '8,90 € ab 2 Tassen', condition:'B/2', expected:false },
    { id: 'offer-051', text: '8,90 € ab 2 Tassen', condition:'ab 2 Flaschen', qualified:true, expected:false },
    { id: 'offer-052', text: '8,90 € ab 2 Tassen', condition:'ab 2 Tassen', qualified:true, expected:true },
    { id: 'offer-053', text: 'Prix réservé aux membres 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-054', text: '8,90 € avec la carte de fidélité', condition:'B/2', expected:false },
    { id: 'offer-055', text: '8,90 € par carte bancaire', condition:'B/2', expected:true },
    { id: 'offer-056', text: '8,90 € en 4 fois', condition:'B/2', expected:false },
    { id: 'offer-057', text: 'Aktuální příhoz 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-058', text: '8,90 € = 1 active beauty bod', condition:'B/2', expected:false },
    { id: 'offer-059', text: 'Cena pro členy klubu 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-060', text: 'Cena s kupónem 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-061', text: 'Cena s výkupním bonusem 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-062', text: '8,90 € pro členy PENNY klubu', condition:'B/2', expected:false },
    { id: 'offer-063', text: '8,90 € při osobním odběru', condition:'B/2', expected:false },
    { id: 'offer-064', text: '8,90 € při koupi tří kusů', condition:'B/2', expected:false },
    { id: 'offer-065', text: '8,90 € ab drei Stück', condition:'B/2', expected:false },
    { id: 'offer-066', text: '8,90 € à partir de trois unités', condition:'B/2', expected:false },
    { id: 'offer-067', text: '8,90 € za balení', condition:'B/2', expected:true },
    { id: 'offer-068', text: '8,90 € Při nákupu druhého kusu', condition:'B/2', expected:false },
    { id: 'offer-069', text: '8,90 € Len pri výkupe starého zariadenia', condition:'B/2', expected:false },
    { id: 'offer-070', text: '8,90 € Tylko z kartą lojalnościową', condition:'B/2', expected:false },
    { id: 'offer-071', text: '8,90 € płatność kartą', condition:'B/2', expected:true },
    { id: 'offer-072', text: 'Poštovné a balné 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-073', text: 'Pronajmout za 8,90 €', condition:'B/2', expected:false },
    { id: 'offer-074', text: '8,90 € per adult', condition:'B/2', expected:false },
    { id: 'offer-075', text: '8,90 € p.p.', condition:'B/2', expected:false },
    { id: 'offer-076', text: '8,90 € za 2 hodiny', condition:'B/2', expected:false },
    { id: 'offer-077', text: '8,90 € /24 h', condition:'B/2', expected:false },
    { id: 'offer-078', text: 'Daily Planner 8,90 €', condition:'B/2', expected:true },
    { id: 'offer-079', text: '8,90 € inkl. 20 % USt.', tax:'VAT excluded', qualified:true, expected:false },
    { id: 'offer-080', text: '8,90 € T.T.C.', tax:'VAT excluded', qualified:true, expected:false },
    { id: 'offer-081', text: '8,90 € z VAT', tax:'VAT excluded', qualified:true, expected:false },
    { id: 'offer-082', text: '8,90 € IVA inclusa', tax:'VAT excluded', qualified:true, expected:false },
    { id: 'offer-083', text: '8,90 € IVA incluido', tax:'VAT included', qualified:true, expected:true },
    { id: 'period-cs-CZ-00', locale: 'cs-CZ', text: '8,90 €', condition: 'B/2', expected: true },
    { id: 'period-cs-CZ-01', locale: 'cs-CZ', text: '8,90 € denně', condition: 'B/2', expected: false },
    { id: 'period-cs-CZ-02', locale: 'cs-CZ', text: '8,90 € za den', condition: 'B/2', expected: false },
    { id: 'period-cs-CZ-03', locale: 'cs-CZ', text: '8,90 € týdně', condition: 'B/2', expected: false },
    { id: 'period-cs-CZ-04', locale: 'cs-CZ', text: '8,90 € za týden', condition: 'B/2', expected: false },
    { id: 'period-cs-CZ-05', locale: 'cs-CZ', text: '8,90 € ročně', condition: 'B/2', expected: false },
    { id: 'period-cs-CZ-06', locale: 'cs-CZ', text: '8,90 € / týden', condition: 'B/2', expected: false },
    { id: 'period-cs-CZ-07', locale: 'cs-CZ', text: '8,90 € měsíčně', condition: 'B/2', expected: false },
    { id: 'period-cs-CZ-08', locale: 'cs-CZ', text: '8,90 € za rok', condition: 'B/2', expected: false },
    { id: 'period-de-DE-00', locale: 'de-DE', text: '8,90 €', condition: 'B/2', expected: true },
    { id: 'period-de-DE-01', locale: 'de-DE', text: '8,90 € pro Woche', condition: 'B/2', expected: false },
    { id: 'period-de-DE-02', locale: 'de-DE', text: '8,90 € wöchentlich', condition: 'B/2', expected: false },
    { id: 'period-de-DE-03', locale: 'de-DE', text: '8,90 € monatlich', condition: 'B/2', expected: false },
    { id: 'period-de-DE-04', locale: 'de-DE', text: '8,90 € jährlich', condition: 'B/2', expected: false },
    { id: 'period-de-DE-05', locale: 'de-DE', text: '8,90 € jede Woche', condition: 'B/2', expected: false },
    { id: 'period-de-AT-00', locale: 'de-AT', text: '8,90 €', condition: 'B/2', expected: true },
    { id: 'period-de-AT-01', locale: 'de-AT', text: '8,90 € pro Woche', condition: 'B/2', expected: false },
    { id: 'period-de-AT-02', locale: 'de-AT', text: '8,90 € wöchentlich', condition: 'B/2', expected: false },
    { id: 'period-de-AT-03', locale: 'de-AT', text: '8,90 € monatlich', condition: 'B/2', expected: false },
    { id: 'period-de-AT-04', locale: 'de-AT', text: '8,90 € jährlich', condition: 'B/2', expected: false },
    { id: 'period-sk-SK-00', locale: 'sk-SK', text: '8,90 €', condition: 'B/2', expected: true },
    { id: 'period-sk-SK-01', locale: 'sk-SK', text: '8,90 € týždenne', condition: 'B/2', expected: false },
    { id: 'period-sk-SK-02', locale: 'sk-SK', text: '8,90 € mesačne', condition: 'B/2', expected: false },
    { id: 'period-sk-SK-03', locale: 'sk-SK', text: '8,90 € ročne', condition: 'B/2', expected: false },
    { id: 'period-pl-PL-00', locale: 'pl-PL', text: '8,90 €', condition: 'B/2', expected: true },
    { id: 'period-pl-PL-01', locale: 'pl-PL', text: '8,90 € tygodniowo', condition: 'B/2', expected: false },
    { id: 'period-pl-PL-02', locale: 'pl-PL', text: '8,90 € miesięcznie', condition: 'B/2', expected: false },
    { id: 'period-pl-PL-03', locale: 'pl-PL', text: '8,90 € rocznie', condition: 'B/2', expected: false },
    { id: 'period-pl-PL-04', locale: 'pl-PL', text: '8,90 € za miesiąc', condition: 'B/2', expected: false },
    { id: 'period-fr-FR-00', locale: 'fr-FR', text: '8,90 €', condition: 'B/2', expected: true },
    { id: 'period-fr-FR-01', locale: 'fr-FR', text: '8,90 € par semaine', condition: 'B/2', expected: false },
    { id: 'period-fr-FR-02', locale: 'fr-FR', text: '8,90 € mensuel', condition: 'B/2', expected: false },
    { id: 'period-fr-FR-03', locale: 'fr-FR', text: '8,90 € par mois', condition: 'B/2', expected: false },
    { id: 'period-fr-FR-04', locale: 'fr-FR', text: '8,90 € par an', condition: 'B/2', expected: false },
    { id: 'period-en-IE-00', locale: 'en-IE', text: '8,90 €', condition: 'B/2', expected: true },
    { id: 'period-en-IE-01', locale: 'en-IE', text: '8,90 € per week', condition: 'B/2', expected: false },
    { id: 'period-en-IE-02', locale: 'en-IE', text: '8,90 € weekly', condition: 'B/2', expected: false },
    { id: 'period-en-IE-03', locale: 'en-IE', text: '8,90 € annually', condition: 'B/2', expected: false },
    { id: 'period-en-IE-04', locale: 'en-IE', text: '8,90 € per month', condition: 'B/2', expected: false },
    { id: 'period-en-IE-05', locale: 'en-IE', text: '8,90 € / yr', condition: 'B/2', expected: false },
    { id: 'rate-short', text: '8,90 € / d', condition: 'B/2', expected: false },
    { id: 'percent-basis', text: '10 % z 8,90 €', condition: 'B/2', expected: false },
    { id: 'percent-basis-en', text: '15% of € 8,90', condition: 'B/2', expected: false, prefixCurrency:true },
    { id: 'tax-included', text: '8,90 € včetně 21 % DPH', condition: 'B/2', expected: true },
    { id: 'period-normalized', text: '8,90 € ty\u0301dne\u030c', condition: 'B/2', expected: false },
    { id: 'expression-00', text: '1\u20288,90 €', condition: 'B/2', expected: false },
    { id: 'expression-01', text: '1\u03018,90 €', condition: 'B/2', expected: false },
    { id: 'expression-02', text: '5 × 8,90 €', condition: 'B/2', expected: false },
    { id: 'expression-03', text: '8,90 € × 12', condition: 'B/2', expected: false },
    { id: 'expression-04', text: '1/8,90 €', condition: 'B/2', expected: false },
    { id: 'expression-05', text: '1⁄8,90 €', condition: 'B/2', expected: false },
    { id: 'expression-06', text: '1÷8,90 €', condition: 'B/2', expected: false },
    { id: 'expression-07', text: '1∕8,90 €', condition: 'B/2', expected: false },
    { id: 'expression-08', text: '2 + 8,90 €', condition: 'B/2', expected: false },
    { id: 'expression-09', text: '2 / € 8,90', condition: 'B/2', expected: false, prefixCurrency: true },
  ];
  for (const [index, { id, locale, text, condition, tax, expected, aria = text, labelledBy = false, prefixCurrency = false, generated='', adjacent='', qualified=false }] of scenarios.entries()) {
    await page.evaluate(({ text, condition, aria, labelledBy, prefixCurrency, generated, adjacent }) => {
      const field = document.querySelector('.value');
      field.className='value '+generated;
      field.parentElement.querySelector('.fixture-adjacent')?.remove();
      if(adjacent){const label=document.createElement('span');label.className='fixture-adjacent';label.textContent=adjacent;field.before(label);}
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
    }, { text, condition:condition??tax, aria, labelledBy, prefixCurrency, generated, adjacent });
    for (const source of ['rendered-text', 'native-aria', 'price-parts']) {
      const field = { ...args.fields[2], source };
      if (source === 'price-parts') field.parts = { major: '.major', minor: '.minor', currency: '.currency' };
      const input = { ...args, priceLocale: locale ?? args.priceLocale, fields: args.fields.map((entry, i) => i === 2 ? field : tax&&entry.kind==='price-condition'?{...entry,kind:'tax'}:entry),
        verifyOffer:{...args.verifyOffer,...(qualified?{acceptQualifiedPrice:true,expected:{sku:'A-42',...(tax?{tax}:{'price-condition':condition})}}:{})} };
      for (const acceptPartial of [false, true]) {
        await t.test([id,source,acceptPartial?'partial':'strict',expected?'allow':'block'].join('/'), async () => {
          assert.equal(typeof expected,'boolean',id);
          const before = dispatched;
          observations=[];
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
          assert.equal(observations.length,1,id);
          if (expected) {
            const [observed]=observations;
            assert.equal(observed.verification.comparable,true,JSON.stringify({id,source,
              state:observed.state, blockers:observed.verification.blockers, nativeComparison:observed.nativeComparison,
              fields:observed.fields?.map(f=>[f.kind,f.state,f.reason,f.limitStage]),
              limits:observed.nextStep?.limitedFields, dependent:dependent.status, calls:dispatched-before}));
            assert.ok(Array.isArray(observed.fields),id);
            const prices=observed.fields.find(f=>f.kind==='current-price').candidates;
            assert.deepEqual(prices.map(p=>p.amount),['8.90'],id);
          }
          assert.deepEqual({ calls: dispatched - before, status: dependent.status },
            expected ? { calls: 1, status: 'completed' } : { calls: 0, status: 'skipped-dependency' });
        });
      }
    }
  }
  await t.test('generic sibling cards do not share an implicit owner', async () => {
    await page.evaluate(() => {
      document.querySelector('.value').className='value';
      document.body.insertAdjacentHTML('beforeend',`<div id="shelf"><div data-test-owner><span class="sku">A-42</span><span class="first">8,90 €</span></div><div data-test-owner><span>OTHER-16</span><span class="second">8,90 €</span></div></div>`);
    });
    for (const [selector,expected] of [['.first',true],['.second',false]]) {
      for (const offerOwnerSelector of [undefined,'[data-test-owner]']) {
        const request={selector:'#shelf',offerOwnerSelector,priceLocale:'de-DE',fields:[{kind:'sku',selector:'.sku'},{kind:'current-price',selector}],verifyOffer:{expected:{sku:'A-42'}}};
        if(offerOwnerSelector===undefined)delete request.offerOwnerSelector;
        const before=dispatched;
        await client.runWorkflow(1,{runId:`owner-${selector.slice(1)}-${offerOwnerSelector?'explicit':'inferred'}`,plan:{preset:'read',steps:[
          {id:'offer',kind:'read',method:'readProductOffer',args:request},
          {id:'dependent',kind:'read',method:'readPage',dependsOn:['offer'],args:{selector:'.witness'}},
        ]}});
        assert.equal(dispatched-before,expected?1:0);
      }
    }
    await page.evaluate(()=>{
      const owner=document.querySelector('#shelf > div');
      owner.insertAdjacentHTML('beforeend','<span class="fixture-unit">kg</span>');
      owner.querySelector('.first').textContent='8,90 € / 100 g';
    });
    for (const unit of ['kg','100 g']) {
      await page.locator('.fixture-unit').evaluate((node,value)=>node.textContent=value,unit);
      const result=await client.readProductOffer(1,{selector:'#shelf',priceLocale:'de-DE',fields:[{kind:'sku',selector:'.sku'},
        {kind:'unit',selector:'.fixture-unit'},{kind:'current-price',selector:'.first'}],
        verifyOffer:{expected:{sku:'A-42',unit},acceptQualifiedPrice:true}});
      assert.equal(result.verification.comparable,unit==='100 g');
    }
  });
  await t.test('eligibility follows one stock record and the selected current price structure', async () => {
    await page.evaluate(()=>{
      document.body.insertAdjacentHTML('beforeend','<section id="stock-offer"><b class="id">A-42</b><span class="code">CZK</span>'+
       '<div class="mixed"><div>cca</div><div>3<sup>77</sup></div><div>KČ</div><s>7,58 KČ</s></div>'+
       '<span class="day">8,90 Kč/d</span><span class="week">8,90 Kč/týden</span>'+
       '<span class="full">8,90 Kč</span><span class="fraction">10 % z 500 Kč</span>'+
       '<span class="ordinary">1 499 KČ</span><div class="stockrow"><b class="branch">Praha</b><span class="local">Skladem</span></div>'+
       '<div class="stockrow"><b>Brno</b><span class="other">Skladem</span></div>'+
       '<div class="stockrow"><b>Dodavatel</b><span class="supplier">Skladem</span></div></section>');
    });
    for(const [price,stock,expected] of [
      ['.day','.local',false],['.week','.local',false],['.fraction','.local',false],['.full','.local',true],
      ['.mixed','.local',false],['.ordinary','.other',false],['.ordinary','.supplier',false],['.ordinary','.local',true],
    ]){
      const request={selector:'#stock-offer',offerOwnerSelector:'#stock-offer',stockRecordSelector:'.stockrow',
       fields:[{kind:'sku',selector:'.id'},{kind:'currency-code',selector:'.code'},{kind:'current-price',selector:price},
        {kind:'branch',selector:'.branch'},{kind:'branch-stock',selector:stock}],
       verifyOffer:{expected:{sku:'A-42',branch:'Praha','branch-stock':'Skladem'},currencyCode:'CZK'}};
      const offer=await client.readProductOffer(1,request);
      assert.equal(offer.verification.comparable,expected);
      const before=dispatched;
      const run=await client.runWorkflow(1,{runId:'stock-'+price.slice(1)+'-'+stock.slice(1),acceptPartialSteps:['offer'],
       plan:{preset:'read',steps:[{id:'offer',kind:'read',method:'readProductOffer',args:request},
        {id:'dependent',kind:'read',method:'readPage',dependsOn:['offer'],args:{selector:'.witness'}}]}});
      assert.equal(dispatched-before,expected?1:0);
      assert.equal(run.steps[1].status,expected?'completed':'skipped-dependency');
    }
  });
  await t.test('game ISK and fiat ISK authorize different downstream decisions', async () => {
    for (const [id,text,locale,expected,unit,currency] of [
      ['game-label','4500 ISK (Interstellar Kredits)','is-IS',false,'game-unit-observed','ISK'],
      ['game-plain','4500 ISK','en-GB',false,'ambiguous-unit','ISK'],
      ['game-scale','458.86M ISK (Interstellar Kredits)','en-GB',false,'game-unit-observed','ISK'],
      ['game-mixed','4500 ISK (Interstellar Kredits) / €30','en-GB',false,'game-unit-observed','EUR'],
      ['fiat','4500 ISK','is-IS',true,'fiat-unit-inferred','ISK'],
      ['fiat-label','4500 ISK (Icelandic króna)','en-GB',true,'fiat-unit-observed','ISK'],
      ['bundle-charge','€30','en-GB',true,undefined,'EUR'],
    ]){
      await page.evaluate(({text,currency})=>{
        const price=document.querySelector('.value');
        price.className='value';
        price.removeAttribute('aria-label');
        price.removeAttribute('aria-labelledby');
        price.textContent=text;
        document.querySelector('.iso').textContent=currency;
      },{text,currency});
      const request={...args,priceLocale:locale,fields:args.fields.filter(field=>field.kind!=='price-condition'),
        verifyOffer:{expected:{sku:'A-42'},currencyCode:currency}};
      const before=dispatched;
      const offer=await client.readProductOffer(1,request);
      assert.equal(offer.fields.find(field=>field.kind==='current-price').amountUnit?.state,unit,id);
      assert.equal(offer.verification.comparable,expected,id);
      const run=await client.runWorkflow(1,{runId:'isk-'+id,acceptPartialSteps:['offer'],
        plan:{preset:'read',steps:[{id:'offer',kind:'read',method:'readProductOffer',args:request},
          {id:'dependent',kind:'read',method:'readPage',dependsOn:['offer'],args:{selector:'.witness'}}]}});
      assert.equal(run.steps[1].status,expected?'completed':'skipped-dependency',id);
      assert.equal(dispatched-before,expected?1:0,id);
    }
    await page.evaluate(()=>{document.querySelector('.iso').textContent='EUR';});
  });
  await t.test('fresh resume compares current amount and delivery semantics', async () => {
    const makePlan=runId=>({
      runId,persist:true,
      plan:{preset:'read',steps:[
        {id:'offer',kind:'read',method:'readProductOffer',
          args:{...args,verifyOffer:{...args.verifyOffer,resumePolicy:'revalidate'}}},
        {id:'dependent',kind:'read',method:'readPage',dependsOn:['offer'],
          precondition:{selector:'#ready',timeoutMs:500},args:{selector:'.witness',collectControls:false}},
      ]},
    });
    for (const [name,text,changed] of [
      ['amount','9,90 € inkl. Versand',true],
      ['delivery','8,90 € zzgl. Versand',true],
      ['unchanged','8,90 € inkl. Versand',false],
      ['same-meaning','8,90 € inklusive Versand',false],
    ]){
      await page.evaluate(() => {
        const price=document.querySelector('.value');
        price.className='value';
        document.querySelector('.terms').textContent='B/2';
        price.removeAttribute('aria-labelledby');
        price.removeAttribute('aria-label');
        price.textContent='8,90 € inkl. Versand';
        document.querySelector('#ready')?.remove();
      });
      const input=makePlan('resume-offer-'+name);
      const first=await client.runWorkflow(1,input);
      assert.equal(first.steps[0].status,'completed');
      assert.equal(first.steps[1].status,'paused');
      const before=dispatched;
      await page.evaluate(text=>{
        document.querySelector('.value').textContent=text;
        const ready=document.createElement('p');ready.id='ready';ready.textContent='ready';document.body.append(ready);
      },text);
      if(changed){
        await assert.rejects(client.runWorkflow(1,{...input,resume:true}),{code:'BATCH_OFFER_INVALIDATION_REQUIRED'});
        assert.equal(dispatched,before);
      }else{
        const resumed=await client.runWorkflow(1,{...input,resume:true});
        assert.equal(resumed.steps[1].status,'completed');
        assert.equal(dispatched,before+1);
      }
    }

    // Fail an actual downstream read once. Also exercise the other durable
    // retry states using copies of that same checkpoint before recovery.
    const {readFile,writeFile}=await import('node:fs/promises');
    const outage=client.readPage;
    const input=makePlan('resume-transient');
    delete input.plan.steps[1].precondition;
    let attempts=0;
    client.readPage=async()=>{attempts++;throw Error('local induced outage');};
    const failed=await client.runWorkflow(1,input);
    assert.equal(failed.steps[0].status,'completed');
    assert.equal(failed.steps[1].status,'failed');
    assert.equal(attempts,1);
    client.readPage=outage;
    const journal=JSON.parse(await readFile(failed.checkpoint,'utf8'));
    for(const state of ['failed','partial','cancelled','skipped-dependency','paused','stopped-by-budget']){
      journal.steps[1].status=state;
      await writeFile(failed.checkpoint,JSON.stringify(journal));
      const before=dispatched;
      const second=await client.runWorkflow(1,{...input,resume:true});
      assert.equal(second.steps[1].status,'completed',state);
      assert.equal(dispatched,before+1);
    }
    journal.steps[1].status='failed';
    await writeFile(failed.checkpoint,JSON.stringify(journal));
    await page.evaluate(()=>{document.querySelector('.value').textContent='9,00 € inkl. Versand';});
    const before=dispatched;
    await assert.rejects(client.runWorkflow(1,{...input,resume:true}),{code:'BATCH_OFFER_INVALIDATION_REQUIRED'});
    assert.equal(dispatched,before);
  });
});
