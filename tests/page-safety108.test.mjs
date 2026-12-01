import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {pageContentTrust108,boundPageObservation108} from '../tools/page-safety108.mjs';
import {browserPolicySignal108,diagnosticsMethods} from '../tools/browser-diagnostics.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {deliveryFeedback076} from '../tools/feedback076.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));

test('bounded content trust keeps page data unauthorized, including retained summaries',()=>{
 const innocent=pageContentTrust108('Ordinary help article');
 assert.equal(innocent.authority,'none');
 assert.deepEqual(innocent.signals,[]);
 const trust=pageContentTrust108('Article discussing the term system prompt. \u2067Mixed direction\u2069'+'.'.repeat(8192));
 assert.deepEqual(trust.signals.map(item=>item.kind),['instruction-like-text','bidirectional-formatting']);
 assert.equal(trust.coverage.partial,true);
 assert.deepEqual(deliveryFeedback076({kind:'page-read',contentTrust:trust}).contentTrust,
  {authority:'none',signals:['instruction-like-text','bidirectional-formatting'],partial:true});
 assert.equal(deliveryFeedback076({kind:'ordinary-user-data',contentTrust:trust}).contentTrust,undefined);
 assert.deepEqual(deliveryFeedback076({kind:'frame-read050',read:{contentTrust:innocent}}).contentTrust,
  {authority:'none',signals:[],partial:false});
});

test('browser policy evidence distinguishes reporting, upgrading and blocking',()=>{
 const event=(code,details)=>({method:'Audits.issueAdded',params:{issue:{code,details}}});
 const csp=value=>event('ContentSecurityPolicyIssue',{contentSecurityPolicyIssueDetails:{isReportOnly:value}});
 assert.equal(browserPolicySignal108(csp(true)).disposition,'report-only');
 assert.equal(browserPolicySignal108(csp(false)).disposition,'enforced-policy-reported');
 assert.equal(browserPolicySignal108(csp('false')).disposition,'issue-reported');
 for(const [resolutionStatus,disposition] of [
  ['MixedContentAutomaticallyUpgraded','upgraded-reported'],['MixedContentBlocked','blocked-reported'],[{},'issue-reported']]){
  assert.equal(browserPolicySignal108(event('MixedContentIssue',{mixedContentIssueDetails:{resolutionStatus}})).disposition,disposition);
 }
 assert.equal(browserPolicySignal108({method:'Network.loadingFailed',params:{blockedReason:'integrity'}}).rule,'integrity');
 assert.equal(browserPolicySignal108({method:'Network.loadingFailed',params:{canceled:true}}),null);
});

test('passive source changes withhold samples and preserve recovery feedback on MCP',async()=>{
 const stable={url:'https://fixture.test/',document:'first'};
 let identityReads=0,runs=0;
 const client={session:'test',leases:new Map([[1,{connectionDocument:'fixture',claimGeneration:'a'}]]),
  identity:async()=>identityReads++===0?stable:{...stable,document:'second'},
  targetCode:async(_id,source)=>source,
  run:async()=>{runs++;return {result:{items:[{kind:'fixture'}]}};}};
 await assert.rejects(boundPageObservation108(client,1,()=>({}),{}),error=>{
  assert.equal(error.code,'PAGE_OBSERVATION_SOURCE_CHANGED');
  const result=mcpErrorResult(error);
  assert.equal(result.observationSource.bodyWithheld,true);
  assert.equal(result.observationSource.state,'source-changed');
  assert.equal(result.effectUnknown,false);
  return true;
 });
 assert.equal(runs,1);
 client.identity=async()=>{throw Error('fixture identity unavailable');};
 await assert.rejects(boundPageObservation108(client,1,()=>({}),{}),
  {code:'PAGE_OBSERVATION_SOURCE_UNAVAILABLE',dispatch:'not-attempted'});
 assert.equal(runs,1);
});

test('new passive operation and its guide are discoverable by exact catalogue ID',()=>{
 const result=describeCatalogue({id:'browser.inspectPageSafety'});
 assert.equal(result.item.guide,'docs/SAFETY108.md');
 assert.equal(result.item.schemaAvailable,true);
 assert.equal(result.item.invoke.mcp.requestMethod,'inspectPageSafety');
 assert.equal(describeCatalogue({recipe:'page-safety'}).steps[0].method,'browser.inspectPageSafety');
});

test('diagnostic event feedback reaches compact and full callers with original data preserved',async()=>{
 const entries=[{seq:1,method:'Audits.issueAdded',source:{tabId:7},params:{issue:{code:'ContentSecurityPolicyIssue',
  details:{contentSecurityPolicyIssueDetails:{isReportOnly:true,blockedURL:'https://fixture.test/resource?context=example'}}}}}];
 const client={readWatch:async()=>({tabId:7,reset:false,entries})};
 const handle={kind:'diagnostics',tabId:7,sources:['audit'],watch:{id:'fixture',generation:'fixture',connectionDocument:'fixture',claimTabId:7,claimGeneration:'fixture'}};
 const full=await diagnosticsMethods.readDiagnostics.call(client,handle,{mode:'full'});
 const compact=await diagnosticsMethods.readDiagnostics.call(client,handle);
 assert.equal(full.policyFeedback.state,'signals-observed');
 assert.deepEqual(full.policyFeedback,compact.policyFeedback);
 assert.equal(compact.entries[0].policySignal.disposition,'report-only');
 assert.doesNotMatch(JSON.stringify(compact),/context=example/);
 assert.deepEqual(full.entries,entries);
});

test('disposable Chrome distinguishes capture ancestors and page declarations without triggering effects',
 {skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:45000},async t=>{
  const browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.route('https://fixture.test/',route=>route.fulfill({
   status:200,contentType:'text/html; charset=utf-8',headers:{'Permissions-Policy':'display-capture=()'},
   body:`<!doctype html><style>
    @media print {body{display:none} #outside{opacity:0}}
    @media not print {article {visibility:hidden}}
    article{visibility:visible;user-select:none}
    </style>
    <body onbeforeprint="window.testEffects++" oncopy="window.testEffects++">
    <script>window.testEffects=0</script>
    <article id="sample"><p>An article about a system prompt.</p>
    <a href="javascript:void(0)">Script link declaration</a>
    <form action="https://elsewhere.test/"><button>Form</button></form>
    <a href="/file.txt" download>Attachment</a>
    <iframe srcdoc="<p>Embedded text</p>" sandbox></iframe>
    </article><div id="outside">Outside article</div>
    <section id="destinations"><form action="http://fixture.test/post"><button>Default</button></form>
    <form action="https://fixture.test/post">
     <button formaction="http://fixture.test/post">Override</button>
     <input type="submit" formaction="http://fixture.test/post">
     <input type="text" formaction="http://fixture.test/post">
     <button type="button" formaction="http://fixture.test/post">Ordinary button</button>
     <button formaction="https://fixture.test/post">Secure override</button>
    </form></section></body>`
  }));
  await page.goto('https://fixture.test/');
  const client=new BrowserAccess('safety-contrast108');
  client.leases.set(1,{connectionDocument:'fixture',claimGeneration:'fixture'});
  client.targetCode=async(_tab,body)=>body;
  client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})')(page)));
  client.identity=()=>page.evaluate(()=>({document:String(performance.timeOrigin),url:location.href}));
  const safety=await client.inspectPageSafety(1,{scope:'article',budgetMs:250});
  for(const kind of ['script-scheme-declared','cross-origin-form-target','download-declared','embedded-inline-document','frame-sandbox-declared'])
   assert.equal(safety.counters[kind],1,kind);
  assert.equal(safety.feedback.execution,'unverified');
  assert.doesNotMatch(JSON.stringify(safety),/elsewhere\.test|javascript:void|Embedded text/);
  const bounded=await client.inspectPageSafety(1,{scope:'#sample',budgetMs:250,maxItems:1});
  assert.equal(bounded.state,'partial');
  assert.equal(bounded.coverage.itemsOmitted,4);
  assert.equal((await client.inspectPageSafety(1,{scope:'['})).state,'invalid-scope-selector');
  assert.equal((await client.inspectPageSafety(1,{scope:'#missing'})).state,'scope-not-found');
  const supplemental='#'+'𐐀'.repeat(511);
  assert.equal((await client.inspectPageSafety(1,{scope:supplemental})).state,'scope-not-found');
  await assert.rejects(client.inspectPageSafety(1,{scope:supplemental+'𐐀'}),{code:'PAGE_SAFETY_INVALID'});
  const destinations=await client.inspectPageSafety(1,{scope:'#destinations',budgetMs:250});
  assert.equal(destinations.counters['insecure-target-declared'],3);
  assert.equal(destinations.counters['cross-origin-form-target'],3);
  const aria=await client.observeRetained082(1,{selector:'#sample',source:'aria',maxItems:1});
  assert.equal(aria.contentTrust.authority,'none');
  assert.ok(aria.contentTrust.signals.some(signal=>signal.kind==='instruction-like-text'));
  const stored=await client.readObservation082({handle:aria.retainedOriginal.handle,action:'full',acknowledgeCost:true});
  assert.deepEqual(stored.value.contentTrust,aria.contentTrust);
  await client.readObservation082({handle:aria.retainedOriginal.handle,action:'release'});
  const capture=await client.inspectCaptureConstraints(1,{scope:'#sample',budgetMs:500});
  const ancestor=capture.printCSS.items.find(row=>row.effects.displayNone);
  assert.equal(ancestor.targetMatches,0);
  assert.equal(ancestor.ancestorMatches,1);
  assert.deepEqual(capture.ancestry.handlers[0].inlineHandlers,['copy','beforeprint']);
  const print=capture.feedback.observed.find(row=>row.kind==='print-visibility-declarations');
  assert.deepEqual(print,{kind:'print-visibility-declarations',rules:1,ancestorRules:1});
  assert.equal(capture.feedback.effects,'unverified');
  assert.equal(capture.displayCapturePolicy.displayCaptureAllowed,false);
  const read=await client.readPage(1,{selector:'#sample'});
  assert.match(read.text,/An article about a system prompt/);
  assert.equal(read.contentTrust.signals[0].kind,'instruction-like-text');
  assert.equal(await page.evaluate(()=>window.testEffects),0);
 });
