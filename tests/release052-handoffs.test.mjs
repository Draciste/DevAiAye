import assert from 'node:assert/strict';
import {closeHttpFixture} from './fixtures/close-http-server.mjs';
import {workflowFixtureEnv} from './fixtures/workflow-state.mjs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {access, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {readWorkflowRun084} from '../tools/run-evidence084.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {observationUsage082} from '../tools/observation082.mjs';
import {observationSourceLimit, observationLimits} from '../tools/observation-source.mjs';
import {validateRecipe} from '../tools/source-recipes.mjs';
import {summarizeFieldImages069} from '../tools/field-evidence069.mjs';

const require = createRequire(new URL('../runtime/package.json', import.meta.url));
const cli = (...args) => JSON.parse(execFileSync(process.execPath, [
 fileURLToPath(new URL('../tools/devaiaye.mjs', import.meta.url)), ...args,
], {encoding:'utf8',timeout:15000,windowsHide:true})).result;

test('pixel sample limits preserve file metadata and identify which variants can be resumed', async t=>{
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-sample-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const image=(name,width,height)=>require('sharp')({create:{width,height,channels:3,background:'#4060ff'}}).png().toFile(join(directory,name));
 await image('at-limit.png',4000,4000);
 await image('over-limit.png',4001,4000);
 await image('small.png',1,1);
 const row=(id,name)=>({namespace:'fixture',type:'viewer',id,variant:'pixels',path:join(directory,name),source:'controlled dimensions'});
 const variants=[row(1,'at-limit.png'),row(2,'at-limit.png'),row(3,'small.png'),row(4,'over-limit.png')];
 const {budget,variants:observed}=await summarizeFieldImages069({variants,pixelSample:true});
 assert.equal(budget.chargedPixels,32000000);
 assert.deepEqual(budget.pendingIndices,[]);
 assert.equal(budget.pixelSampling.sampled,2);
 assert.deepEqual(budget.pixelSampling.unavailable.map(({index,budgetKind})=>[index,budgetKind]),[[2,'aggregate'],[3,'single-image']]);
 assert.match(budget.continuation,/smaller batches/);
 assert.match(budget.continuation,/crop or smaller copy/);
 assert.deepEqual(observed[3].local.dimensions,{width:4001,height:4000});
 assert.equal((await summarizeFieldImages069({variants})).budget.pixelSampling,undefined);
});

test('guide IDs and rendered help reach actual packaged guide bytes across CLI and MCP', async t => {
 const {Client} = require('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport} = require('@modelcontextprotocol/sdk/client/stdio.js');
 const client = new Client({name:'release-guide-check',version:'1.0.0'});
 const transport = new StdioClientTransport({env:{DEVAIAYE_MCP_SDK:process.env.DEVAIAYE_MCP_SDK??'1',DEVAIAYE_UPDATE_MODE:'manual'},command:process.execPath,args:[fileURLToPath(new URL('../bin/devaiaye-mcp.mjs',import.meta.url))],stderr:'pipe'});
 transport.stderr.resume();
 t.after(() => transport.close());
 await client.connect(transport);
 const call = async (name,args) => {
  const result = await client.callTool({name,arguments:args});
  assert.equal(Boolean(result.isError),false,result.content[0].text);
  return JSON.parse(result.content[0].text);
 };
 for (const id of ['browser.developerFeature','browser.readPage','browser.waitAndRead068','browser.runSourceRecipe','local.verifyGuide074']) {
  const details = await call('devaiaye_catalog',{id,minimal:true});
  const path = details.item.guide;
  const bytes = await readFile(new URL('../'+path,import.meta.url));
  const expectedGuideHash = createHash('sha256').update(bytes).digest('hex');
  const args = {id,expectedGuideHash,runningVersion:client.getServerVersion().version};
  const result = await call('devaiaye_artifact',{method:'verifyGuide074',request:args});
  assert.equal(result.guide.path,path);
  assert.equal(result.guide.sha256,expectedGuideHash);
  assert.equal(result.guide.bytes,bytes.length);
  assert.equal(result.guide.expectedHashMatch,'match');
  assert.equal(result.runningPackage,'match');
 }
 const nested = await call('devaiaye_schema',{method:'browser.waitAndRead068'});
 const guide = await call('devaiaye_artifact',{method:'readGuide',request:{id:'browser.comparePrintMedia'}});
 assert.equal(guide.version,client.getServerVersion().version);
 assert.equal(guide.guideId,'PRINT059');
 assert.equal(guide.scope,'section');
 assert.match(guide.text,/comparePrintMedia/);
 const full = await call('devaiaye_artifact',{method:'readGuide',request:{id:'PRINT059',full:true}});
 assert.ok(full.bytes>guide.bytes);
 assert.equal((await call('devaiaye_schema',{method:'local.readGuide'})).inputSchema.required[0],'id');
 const missingGuide = await client.callTool({name:'devaiaye_artifact',arguments:{method:'readGuide',request:{id:'unknown-guide'}}});
 assert.equal(missingGuide.isError,true);
 assert.match(nested.inputSchema.properties.text.description,/See docs\/PEER068\.md\./);
 const recipe = await call('devaiaye_catalog',{id:'browser.runSourceRecipe',minimal:true});
 assert.match(recipe.item.invoke.relatedCli.meaning,/See docs\/FIELD_ENGINE\.md\./);
 const entries = await call('devaiaye_catalog',{surface:'mcp',family:'gateway'});
 assert.equal(entries.items.find(item=>item.id==='browser.open').invoke.mcp.action,'open');
 assert.equal(entries.items.find(item=>item.id==='browser.tabs').invoke.mcp.action,'tabs');
 const unknown = await client.callTool({name:'devaiaye_schema',arguments:{method:'browser.observAria'}});
 assert.equal(unknown.isError,true);
 const error = JSON.parse(unknown.content[0].text);
 assert.equal(error.code,'PARITY_SCHEMA_UNKNOWN');
 assert.equal(error.suggestedSchemaIds[0],'browser.observeAria');
 assert.equal(error.dispatch,'not-attempted');
});

test('read discovery and geospatial recipes preserve interface coverage in CLI', () => {
 for(const name of ['readFrame050','waitAndRead068']){
  assert.ok(cli('catalog','--query',name,'--family','read').items.some(({id})=>id==='browser.'+name));
 }
 const original=describeCatalogue({recipe:'geospatial-fieldwork'});
 assert.ok(original.steps.some(step=>step.method==='browser.discoverRoutes'));
 const filtered=cli('catalog','--recipe','geospatial-fieldwork','--recipe-surface','mcp');
 assert.equal(filtered.surfaceCoverage.complete,false);
 assert.ok(filtered.surfaceCoverage.excluded.some(step=>step.method==='browser.discoverRoutes'));
 const scoped=cli('catalog','--recipe','geospatial-fieldwork','--recipe-surface','mcp','--provider','playwright-extension-pages');
 assert.equal(scoped.surfaceCoverage.complete,true);
 assert.deepEqual(scoped.steps.filter(step=>step.method).map(step=>step.method),[
  'browser.readPage','browser.frameSummary','browser.readFrame050','browser.controlCandidates','browser.captureParityVisual','browser.captureParityVisual','browser.diagnoseRoutes',
 ]);
 assert.equal(scoped.goalCoverage.state,'partial');
 assert.deepEqual(scoped.goalCoverage.omits.map(step=>step.method),['browser.downloadMediaAsset','browser.navigationStatus072']);
 const viewer=describeCatalogue({recipe:'visible-viewer-evidence',recipeSurface:'mcp',provider:'playwright-extension-pages'});
 assert.equal(viewer.surfaceCoverage.complete,true);
 assert.deepEqual(viewer.steps[0].options,{visualInventory:12,frameOwnerHint:true,textBlocks:true,compactWhitespace:true,independentBudgets:true});
 assert.equal(viewer.steps.find(step=>step.method==='browser.captureParityVisual').options.mode,'element');
 const control=cli('catalog','--recipe','understand-control','--recipe-surface','mcp','--provider','playwright-extension-pages');
 assert.equal(control.surfaceCoverage.complete,true);
 assert.equal(control.providerCoverage.state,'known-gaps');
 assert.ok(control.providerCoverage.unavailable.some(step=>step.method==='browser.inspectFrames'&&step.fallback?.request?.method==='frameSummary'));
});

test('doctor verifies the local codec on request and stored recipes validate bounded first pages', async () => {
 const doctor=await new BrowserAccess('image-codec-diagnostic').doctor(undefined,{imageCodec:true});
 const state=doctor.checks.imageCodec.state;
 if(state==='unavailable')assert.throws(()=>require('sharp'));
 else assert.equal(state,'verified');
 const recipe={schemaVersion:1,id:'reader',host:'example.test',revision:1,expiresAt:'2035-01-01T00:00:00Z',
  strategy:{kind:'read',options:{selector:'#grid',gridStructure:true,gridPage:{rows:4,guardContinuation:true},visualInventory:2,visualTypes:['canvas'],widgetState:true}},
  assertions:[{path:['kind'],equals:'page-read'}]};
 const context={sample:{kind:'page-read'}};
 assert.equal(validateRecipe(recipe,context).valid,true);
 recipe.strategy.options.gridPage={rows:4,offset:1,expectedDocument:'prior'};
 assert.match(validateRecipe(recipe,context).failures[0],/first grid page/);
 recipe.strategy.options.gridPage={rows:0};
 assert.equal(validateRecipe(recipe,context).valid,false);
});

test('observation diagnostics preserve the decisive bounds for client recovery', () => {
 for(const [reason,limit] of [['nodes',observationLimits.nodes],['code-units',observationLimits.codeUnits],['attributes',observationLimits.attributes],['line-items',observationLimits.items],['time',observationLimits.scanMs]]){
  const r=mcpErrorResult(observationSourceLimit(reason));
  assert.equal(r.code,'OBSERVATION_SOURCE_LIMIT');
  assert.equal(r.effectUnknown,false);
  assert.equal(r.diagnostic.reason,reason);
  assert.equal(r.diagnostic.limit,limit);
  assert.match(r.diagnostic.next,/smaller selector/);
 }
});

test('ARIA observation reports the failed read phase and the selector evidence available afterwards', async () => {
 const cases = [
  {phase:'source-preflight', matches:1, code:'OBSERVATION_READ_TIMEOUT'},
  {phase:'aria-snapshot', matches:1, code:'OBSERVATION_READ_TIMEOUT'},
  {phase:'aria-snapshot', matches:2, selection:'first', code:'OBSERVATION_READ_TIMEOUT'},
  {phase:'aria-snapshot', matches:0, code:'OBSERVATION_SELECTOR_NOT_FOUND'},
  {phase:'aria-snapshot', matches:2, code:'OBSERVATION_SELECTOR_AMBIGUOUS'},
  {phase:'aria-snapshot', matches:1, strict:true, code:'OBSERVATION_SELECTOR_CHANGED'},
  {phase:'aria-snapshot', matches:1, navigationDuringRecount:true, code:'SOURCE_CHANGED'},
 ];
 for (const fixture of cases) {
  const client = new BrowserAccess('read-timeout');
  client.leases.set(1,{connectionDocument:'fixture',claimGeneration:'generation'});
  client.targetCode = async (_tab,body) => body;
  const context = {performance:{timeOrigin:1},document:{body:{}}};
  let counts = 0;
  const fail = () => {
   if (fixture.strict) throw Error('strict mode violation: multiple matching elements');
   throw Object.assign(Error('Timed out waiting for the locator'),{name:'TimeoutError'});
  };
  const locator = {
   first:() => locator,
   count:() => {
    if (++counts === 1) return 1;
    if (fixture.navigationDuringRecount) context.performance.timeOrigin++;
    return fixture.matches;
   },
   evaluate:() => fixture.phase === 'source-preflight' ? fail() : {document:'1'},
   ariaSnapshot:fail,
  };
  const target = {locator:()=>locator, evaluate:fn=>runInNewContext('('+fn.toString()+')()',context)};
  client.run = async body => runInNewContext('(async target=>{'+body+'})')(target);
  await assert.rejects(client.observe(1,{source:'aria',selector:'#goal',selection:fixture.selection}),error => {
   const result = mcpErrorResult(error);
   assert.equal(result.code,fixture.code,JSON.stringify(fixture));
   if (fixture.code === 'OBSERVATION_READ_TIMEOUT') {
    assert.equal(result.diagnostic.phase,fixture.phase);
    assert.equal(result.diagnostic.matches,fixture.matches);
    assert.equal(result.diagnostic.limit,1000);
    assert.equal(result.effectUnknown,false);
   }
   return true;
  });
 }
});

test('retained Unicode diff uses the same-session handle and rolls back an unavailable artifact',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-052-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const artifact=join(directory,'existing.json');
 await writeFile(artifact,'original');
 const client=new BrowserAccess('retained-fixture');
 client.leases.set(1,{connectionDocument:'connection',claimGeneration:'generation'});
 client.targetCode=async()=> 'fixture';
 let text='界'.repeat(360000)+'a', reads=0;
 client.run=async()=>{reads++;return {text,document:'fixture',matches:1};};
 const initial=await client.observeRetained082(1,{source:'dom'});
 const handle=initial.retainedOriginal.handle;
 const {value}=await client.readObservation082({handle,action:'full',acknowledgeCost:true});
 assert.ok(Buffer.byteLength(JSON.stringify(value))>1048576);
 text=text.slice(0,-1)+'b';
 const diff=await client.observeRetained082(1,{source:'dom',mode:'diff',previousHandle:handle});
 assert.equal(diff.changes.length,1);
 assert.equal(diff.originalTextChanged,true);
 const before=observationUsage082(client);
 await assert.rejects(client.observeRetained082(1,{source:'dom',artifact}),{code:'EEXIST'});
 assert.deepEqual(observationUsage082(client),before);
 assert.equal(await readFile(artifact,'utf8'),'original');
 await client.readObservation082({handle,action:'release'});
 await assert.rejects(client.observeRetained082(1,{source:'dom',mode:'diff',previousHandle:handle}),/Result unavailable/);
 assert.equal(reads,3);
 await client.readObservation082({handle:diff.retainedOriginal.handle,action:'release'});
 assert.equal(observationUsage082(client).entries,0);
});

test('scoped page operations preserve selection, XML identity, widget state, paging and renderer timing', {skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:45000}, async t=>{
 const {chromium}=require('playwright-core');
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-handoff-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const server=createServer((req,res)=>{
  if(req.url==='/frameset'){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
   res.end('<!doctype html><html><head><title>Frame fixture</title></head><frameset rows="100%"><frame src="/routes"></frameset></html>');
   return;
  }
  if(req.url==='/child.xml'){
   res.writeHead(200,{'Content-Type':'application/xml; charset=utf-8'});
   res.end('<inventory><title>Kniha 42</title><title>Další titul</title></inventory>');
   return;
  }
  if(req.url==='/routes'){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
   res.end('<a href="/frame-only?test=private">Child link</a><p id="frame-lines">A<br>B</p>'+
    '<canvas id="color-panel" width="70" height="42" style="position:absolute;left:15px;top:15px;background:#2244cc"></canvas>'+
    '<div id="frame-options" role="listbox" aria-activedescendant="frame-active"><div id="frame-active" role="option">Inside child</div></div>');
   return;
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  res.end('<!doctype html><main><p id="one" class="duplicate">First</p><p class="duplicate">Second</p>'+
   '<input id="query" role="combobox" aria-controls="choices" aria-expanded="true" value="Al">'+
   '<table id="choices" role="grid"><tr><td id="cell">Alpha</td></tr><tr><td>Almond</td></tr><tr><td>Alpine</td></tr></table>'+
   '<table id="other"><tr><td>Different</td></tr></table><a href="/top-only">Parent link</a>'+
   '<input id="list-query" role="combobox" aria-controls="options" aria-activedescendant="first-option">'+
   '<input id="large-widget" aria-controls="choices a b c d">'+
   '<div id="options" role="listbox"><div id="first-option" role="option" aria-selected="true">Česká</div><div role="option" aria-label="All other options">Other</div></div>'+
   '<section id="exclude-test"><h2>Fixture viewer</h2><canvas id="canvas" width="32" height="24"></canvas></section><svg width="20" height="25"></svg>'+
   '<div id="empty-source"></div><nav id="links-test"><a href="/reference?long=destination">Original</a><a href="/second">Second</a></nav>'+
   '<button id="context" aria-describedby="hint" aria-labelledby="accessible">DOM text</button>'+
   '<p id="hint">Description</p><p id="accessible">Accessible name</p>'+
   '<p id="lines">Alpha   <span> beta</span><br><br>Gamma<svg><style>SVG_STYLE_ONLY</style><text>Zed</text></svg></p>'+
   '<pre id="preformatted">X  Y</pre>'+
   '<div id="fallback-role" role="unrecognized listbox" aria-owns="external-option"><div role="unrecognized option">Local option</div></div>'+
   '<div id="external-option" role="option" aria-labelledby="external-name">DOM label</div><span id="external-name">External name</span>'+
   '<div id="first-role-wins" role="button listbox">A button</div>'+
   '<div id="duplicate-desc">One</div><div id="duplicate-desc">Two</div><input id="bad-desc" aria-describedby="duplicate-desc">'+
   '<iframe src="/child.xml"></iframe><iframe src="/routes"></iframe></main>');
 });
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>closeHttpFixture(server));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const interruptBrowser=()=>{void browser.close().catch(()=>{});};
 t.signal.addEventListener('abort',interruptBrowser,{once:true});
 t.after(async()=>{
  t.signal.removeEventListener('abort',interruptBrowser);
  await browser.close();
 });
 const page=await browser.newPage();
 page.setDefaultTimeout(10000);
 page.setDefaultNavigationTimeout(15000);
 if(process.platform==='darwin'){
  const home=process.env.HOME;
  process.env.HOME=directory;
  t.after(()=>{if(home===undefined)delete process.env.HOME;else process.env.HOME=home;});
 }
 const client=new BrowserAccess('release-local-page',{env:workflowFixtureEnv(t,directory)});
 client.leases.set(1,{claimGeneration:'fixture',connectionDocument:'fixture'});
 client.info=async()=>({extensionVersion:'0.0.0',connectionDocument:'fixture'});
 client.targetCode=async(_tab,body)=>body;
 let runs=0;
 client.run=async code=>{runs++;return JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})',{setTimeout,clearTimeout})(page)));};
 client.identity=()=>page.evaluate(()=>({document:String(performance.timeOrigin),url:location.href}));
 await page.goto(origin+'/?synthetic=original#here');
 for(const source of ['dom','aria']){
  await assert.rejects(client.observe(1,{source,selector:'.absent'}),error=>{
   const r=mcpErrorResult(error);
   assert.equal(r.code,'OBSERVATION_SELECTOR_NOT_FOUND');
   assert.equal(r.effectUnknown,false);
   assert.equal(r.diagnostic.matches,0);
   return true;
  });
  assert.equal((await client.observe(1,{source,selector:'#one'})).coverage.matches,1);
  for(const selectorWaitMs of [0,500])await assert.rejects(client.observe(1,{source,selector:'[',selectorWaitMs}),{
   code:'OBSERVATION_INVALID_SELECTOR',effectUnknown:false
  });
  await assert.rejects(client.observe(1,{source,selector:'.duplicate'}),{code:'OBSERVATION_SELECTOR_AMBIGUOUS'});
  assert.match((await client.observe(1,{source,selector:'.duplicate',selection:'first'})).items.join(' '),/First/);
  const id='late-'+source;
  await page.evaluate(id=>setTimeout(()=>{
   const p=document.createElement('p');p.id=id;p.textContent='Late';document.body.append(p);
  },150),id);
  assert.match((await client.observe(1,{source,selector:'#'+id,selectorWaitMs:1500})).items.join(' '),/Late/);
 }
 const visual=await client.readPage(1,{selector:'main',visualInventory:2});
 assert.deepEqual(visual.visualInventory.items.map(x=>x.tag),['canvas','svg']);
 assert.equal(visual.visualInventory.complete,false);
 assert.equal(visual.visualInventory.items[0].box.width,32);
 assert.deepEqual(visual.visualInventory.items[0].backingSize,{width:32,height:24});
 assert.ok(visual.coverage.nextSteps.some(item=>item.method==='browser.captureVisual'));
 const filtered=await client.readPage(1,{selector:'main',visualInventory:1,visualTypes:['canvas']});
 assert.equal(filtered.visualInventory.complete,true);
 assert.deepEqual(filtered.visualInventory.items.map(x=>x.id),['canvas']);
 const plain=await client.readPage(1,{selector:'main',maxChars:3,independentBudgets:true,collectControls:false});
 assert.equal(plain.coverage.endReason,'end-of-scope');
 assert.equal(plain.coverage.representations.dom.reason,'text-char-limit');
 const widget=await client.readPage(1,{selector:'#query',widgetState:true,includeFormValues:true});
 assert.equal(widget.widget.value,'Al');
 assert.equal(widget.widget.expanded,true);
 assert.equal(widget.widget.controls[0].layoutVisible,true);
 assert.deepEqual(widget.widget.controls[0].grid.rows.map(row=>row.cells[0].text),['Alpha','Almond','Alpine']);
 assert.equal((await client.readPage(1,{selector:'#query',widgetState:true})).widget.value,undefined);
 for(const [args,field] of [[{selector:'['},'selector'],[{target:{selector:'['}},'target.selector'],[{selector:'#one',exclude:['#nothing','[']},'exclude/1']]){
  await assert.rejects(client.readPage(1,args),error=>{
   const receipt=mcpErrorResult(error);
   assert.equal(receipt.code,'READ_PAGE_INVALID_SELECTOR');
   assert.equal(receipt.dispatch,'attempted-result-unusable');
   assert.equal(receipt.diagnostic.field,field);
   return true;
  });
 }
 const links={selector:'#links-test',independentBudgets:true};
 assert.equal((await client.readPage(1,links)).text,'Original Second');
 assert.equal((await client.readPage(1,{...links,textBlocks:true})).text,'Original\nSecond');
 const shortLink=(await client.readPage(1,{...links,maxChars:34})).items[0];
 assert.equal(shortLink.href,'/reference?long=destination');
 assert.equal(shortLink.resolvedHref,undefined);
 assert.deepEqual(shortLink.omittedFields,['resolvedHref']);
 const completeLink=(await client.readPage(1,links)).items[0];
 assert.equal(completeLink.resolvedHref,origin+'/reference?long=destination');
 for(const collection of ['combined','separate']){
  const bundle=await client.visualSourceBundle079(1,{selector:'#links-test',maxChars:8,collection});
  assert.deepEqual(bundle.details.links[0].omittedFields,['href']);
  assert.equal(bundle.details.links[0].href,undefined);
  assert.equal(bundle.evidence.renderedPixels.state,'not-observed');
 }
 const context=await client.readPage(1,{selector:'#context',relatedContext:true});
 assert.equal(context.text,'DOM text');
 assert.equal(context.relatedContext.descriptions[0].text,'Description');
 assert.equal(context.relatedContext.nameSources.labelledBy[0].text,'Accessible name');
 assert.equal(context.relatedContext.nameSources.browserAccessibleName,'not-observed');
 assert.match((await client.observe(1,{selector:'#context',source:'aria'})).items.join(' '),/Accessible name/);
 await page.locator('#hint').evaluate(el=>{const duplicate=el.cloneNode();duplicate.textContent='Other';el.before(duplicate);});
 const duplicateContext=await client.readPage(1,{selector:'#context',relatedContext:true});
 assert.deepEqual(duplicateContext.relatedContext.descriptions[0],{id:'hint',state:'ambiguous',matches:2,complete:false});
 await assert.rejects(client.readPage(1,{selector:'.duplicate'}),error=>{
  assert.equal(error.code,'READ_PAGE_SCOPE_AMBIGUOUS');
  assert.match(error.diagnostic.next,/current document/);
  return true;
 });
 await assert.rejects(client.readPage(1,{selector:'#only-in-frame'}),error=>{
  assert.equal(error.code,'READ_PAGE_SCOPE_NOT_FOUND');
  assert.match(error.diagnostic.next,/current document/);
  assert.equal(mcpErrorResult(error).diagnostic.nextStep,undefined);
  return true;
 });
 await assert.rejects(client.readPage(1,{selector:'#cell',gridPage:{rows:1}}),{code:'READ_PAGE_GRID_SCOPE_REQUIRED'});
 assert.equal((await client.readPage(1,{selector:'#cell',gridStructure:true})).grid.rows[0].cells[0].text,'Alpha');
 const list=await client.readPage(1,{selector:'#options',gridPage:{rows:1,guardContinuation:true}});
 assert.equal(list.gridPage.representation,'options');
 assert.equal(list.listboxOptions[0].label,'Česká');
 assert.equal(list.listboxOptions[0].selected,true);
 const laterOptions=await client.readPage(1,{selector:'#options',gridPage:{rows:1,cursor:list.gridPage.nextCursor}});
 assert.equal(laterOptions.listboxOptions[0].label,'All other options');
 assert.equal(laterOptions.gridPage.hasMore,false);
 const listWidget=await client.readPage(1,{selector:'#list-query',widgetState:true});
 assert.equal(listWidget.widget.controls[0].options[0].active,true);
 const continueList=()=>client.readPage(1,{selector:'#options',gridPage:{rows:1,cursor:list.gridPage.nextCursor}});
 await page.locator('#options').evaluate(el=>el.firstElementChild.setAttribute('aria-labelledby','accessible'));
 await assert.rejects(continueList(),{code:'READ_PAGE_GRID_CONTINUATION_CHANGED'});
 await page.locator('#options').evaluate(el=>el.firstElementChild.removeAttribute('aria-labelledby'));
 const longId='a'.repeat(129);
 await page.locator('#options').evaluate((el,id)=>{el.firstElementChild.id=id;el.setAttribute('aria-activedescendant',id);},longId);
 await assert.rejects(continueList(),{code:'READ_PAGE_GRID_CONTINUATION_CHANGED'});
 const longer=await client.readPage(1,{selector:'#options',gridPage:{rows:2}});
 assert.deepEqual(longer.listboxOptions.map(option=>option.active),[true,false]);
 assert.equal(longer.listboxOptions[0].idOmitted,true);
 assert.equal(longer.listboxActiveReference.state,'unique');
 await page.locator('#options').evaluate((el,id)=>{el.lastElementChild.id=id;},longId);
 const duplicate=await client.readPage(1,{selector:'#options',gridPage:{rows:2}});
 assert.deepEqual(duplicate.listboxOptions.map(option=>option.active),[null,null]);
 assert.equal(duplicate.listboxActiveReference.matches,2);
 assert.equal(duplicate.gridPage.completeWithinPage,false);
 const first=await client.readPage(1,{selector:'#choices',gridPage:{rows:2}});
 assert.deepEqual(first.grid.rows.map(row=>row.cells[0].text),['Alpha','Almond']);
 assert.equal(first.gridPage.nextOffset,2);
 const second=await client.readPage(1,{selector:'#choices',gridPage:{rows:2,offset:first.gridPage.nextOffset,expectedDocument:first.gridPage.document}});
 assert.deepEqual(second.grid.rows.map(row=>row.cells[0].text),['Alpine']);
 assert.equal(second.gridPage.hasMore,false);
 const guarded=await client.readPage(1,{selector:'#choices',gridPage:{rows:2,guardContinuation:true}});
 const cursor=guarded.gridPage.nextCursor;
 assert.ok(cursor);
 assert.equal(guarded.gridPage.cursorCoverage.liveElementIdentity,'unverified');
 await page.locator('#choices').evaluate(el=>el.replaceWith(el.cloneNode(true)));
 assert.equal((await client.readPage(1,{selector:'#choices',gridPage:{rows:2,cursor}})).grid.rows[0].cells[0].text,'Alpine');
 await assert.rejects(client.readPage(1,{selector:'#other',gridPage:{rows:2,cursor}}),{code:'READ_PAGE_GRID_CONTINUATION_CHANGED'});
 await page.locator('#choices').evaluate(el=>{el.insertRow(0).insertCell().textContent='Inserted';});
 await assert.rejects(client.readPage(1,{selector:'#choices',gridPage:{rows:2,cursor}}),{code:'READ_PAGE_GRID_CONTINUATION_CHANGED'});
 const clipped=await client.readPage(1,{selector:'#choices',maxChars:2,gridPage:{rows:2}});
 assert.equal(clipped.gridPage.completeWithinPage,false);
 assert.equal(clipped.gridPage.nextOffset,null);
 const lowItems={selector:'#choices',maxItems:1,gridPage:{rows:4,guardContinuation:true}};
 const capped=await client.readPage(1,lowItems);
 assert.equal(capped.gridPage.returned,1);
 assert.equal(capped.gridPage.visitedRows,4);
 assert.equal(capped.gridPage.hasMore,true);
 assert.equal(capped.gridPage.continuationUnavailable,'incomplete-page');
 assert.equal(capped.gridPage.nextCursor,null);
 const retry=capped.coverage.nextSteps.find(step=>step.optionsPatch?.maxItems);
 const retried=await client.readPage(1,{...lowItems,...retry.optionsPatch});
 assert.equal(retried.gridPage.returned,4);
 assert.equal(retried.gridPage.completeWithinPage,true);
 assert.equal(retried.gridPage.hasMore,false);
 const {frames}=await client.frameSummary(1,{includeReadTargets:true});
 const target=frames.find(row=>row.readTarget).readTarget;
 const xml=await client.readFrame050(1,{target});
 assert.equal(xml.scopeChoice.selection,'document-root');
 assert.match(xml.read.text,/Kniha 42/);
 const absent=await client.readFrame050(1,{target,selector:'body'});
 assert.equal(absent.reason,'selector-no-match');
 assert.equal((await client.readFrame050(1,{target,selector:'['})).reason,'invalid-selector');
 const multiple=await client.readFrame050(1,{target,selector:'title'});
 assert.equal(multiple.state,'scope-ambiguous');
 assert.equal(multiple.matches,2);
 assert.equal(multiple.read,undefined);
 assert.equal((await client.readFrame050(1,{target,selector:'title:first-child'})).read.text,'Kniha 42');
 const routeFrame=frames.find(row=>row.url?.endsWith('/routes')).readTarget;
 const routes=await client.diagnoseRoutes(1,{frameTarget:routeFrame,details:true,includePerformance:true});
 assert.equal(routes.state,'observed');
 assert.equal(routes.coverage.requestsMade,0);
 assert.ok(routes.items.some(row=>row.url.includes('/frame-only')&&!row.url.includes('private')));
 assert.ok(routes.items.every(row=>!row.url.includes('/top-only')));
 const before=runs;
 const timed=await client.timedObservations(1,{schedule:[{atMs:0,options:{selector:'#one'}},{atMs:180,options:{selector:'#one'}}]});
 assert.equal(timed.status,'completed');
 assert.equal(runs-before,2);
 for(const sample of timed.steps){
  assert.equal(sample.result.text,'First');
  assert.ok(Number.isSafeInteger(sample.rendererCapture.startedAt));
 }
 const projectedOptions={selector:'#one',urlMode:'path'};
 const projected=await client.timedObservations(1,{schedule:[{atMs:0,options:projectedOptions},{atMs:1,options:projectedOptions}]});
 assert.deepEqual(projected.steps.map(step=>step.result.text),['First','First']);
 assert.equal(projected.status,'completed');
 assert.doesNotMatch(JSON.stringify(projected),/synthetic=original|#here/);
 const limited=await client.delayedRead(1,{delayMs:0,options:{selector:'main',visualInventory:1}});
 assert.equal(limited.status,'partial');
 assert.equal(limited.steps[1].result.visualInventory.complete,false);
 const limitedWidget=await client.delayedRead(1,{delayMs:0,options:{selector:'#large-widget',widgetState:true}});
 assert.equal(limitedWidget.status,'partial');
 assert.equal(limitedWidget.steps[1].result.widget.refsOmitted,true);
 const execute=(id,method,args,settings={})=>client.runWorkflow(1,{runId:id,full:true,...settings,plan:{preset:'read',steps:[
  {id:'sample',kind:'read',method,args},
  {id:'dependent',kind:'read',method:'readPage',args:{selector:'#one'},dependsOn:['sample']},
 ]}});
 for(const [id,method,args] of [['direct','readPage',projectedOptions],['timed','delayedRead',{delayMs:0,options:projectedOptions}]]){
  const flow=await execute(id,method,args);
  assert.equal(flow.status,'completed');
  assert.equal(flow.full.steps[1].status,'completed');
  assert.doesNotMatch(JSON.stringify(flow.full.steps[0].result),/synthetic=original|#here/);
 }
 const partial=await execute('limited','readPage',{selector:'main',visualInventory:1});
 assert.deepEqual(partial.full.steps.map(step=>step.status),['partial','skipped-dependency']);
 const excludedRead={selector:'#canvas',exclude:['#exclude-test'],visualInventory:1,widgetState:true};
 const omitted=await client.readPage(1,excludedRead);
 for(const name of ['dom','visualInventory','widget'])assert.equal(omitted.coverage.representations[name].state,'excluded');
 assert.equal(omitted.visualInventory,undefined);
 for(const [id,method,args] of [['excluded','readPage',excludedRead],['excluded-timed','delayedRead',{delayMs:0,options:excludedRead}]]){
  const flow=await execute(id,method,args,{persist:true});
  assert.equal(flow.steps[0].readRecovery.reason,'scope-excluded');
  for(const steps of [flow.steps,flow.full.steps,(await readWorkflowRun084({directory:dirname(flow.checkpoint)})).steps]){
   assert.deepEqual(steps.map(step=>step.status),['partial','skipped-dependency']);
  }
 }
 assert.equal((await client.waitAndRead068(1,{selector:'#canvas',exclude:['#exclude-test'],timeoutMs:1000})).state,'partial');
 const empty=await execute('empty-acquired','readPage',{selector:'#empty-source',visualInventory:1});
 assert.deepEqual(empty.full.steps.map(step=>step.status),['completed','completed']);
 assert.deepEqual(empty.full.steps[0].result.visualInventory.items,[]);
 const accepted=await execute('accepted','readPage',excludedRead,{acceptPartialSteps:['sample']});
 assert.deepEqual(accepted.full.steps.map(step=>step.status),['completed','completed']);
 assert.equal(accepted.full.steps[0].result.partialAcceptance,'explicit acceptPartialSteps');
 const bounded=await execute('grid','readPage',{selector:'#choices',gridPage:{rows:1}});
 assert.equal(bounded.full.steps[0].result.gridPage.hasMore,true);
 assert.equal(bounded.full.steps[0].result.gridPage.visitedCells,1);
 assert.deepEqual(bounded.full.steps.map(step=>step.status),['completed','completed']);
 const lines=await client.readPage(1,{selector:'#lines',textBlocks:true,compactWhitespace:true,collectControls:false});
 assert.equal(lines.text,'Alpha beta\n\nGammaZed');
 await page.evaluate(()=>{
  const section=document.createElement('section');
  section.id='rendered-boundaries';
  section.innerHTML='<span style="display:block">VAT</span><span style="display:block">included</span><br><br>';
  document.body.append(section);
 });
 const blockOptions={selector:'#rendered-boundaries',visibility:'css-visible',textBlocks:true,collectControls:false};
 const blocks=await client.readPage(1,blockOptions);
 assert.equal(blocks.text,'VAT\nincluded\n\n');
 const boundedBlocks=await client.readPage(1,{...blockOptions,maxChars:13});
 assert.equal(boundedBlocks.text,'VAT\nincluded\n');
 assert.equal(boundedBlocks.coverage.representations.dom.complete,false);
 assert.equal((await client.readPage(1,{selector:'#preformatted',compactWhitespace:true})).text,'X  Y');
 const fallback=await client.readPage(1,{selector:'#fallback-role',gridPage:{rows:5}});
 assert.deepEqual(fallback.listboxOptions.map(option=>option.label),['Local option']);
 assert.match(await page.locator('#fallback-role').ariaSnapshot(),/External name/);
 await assert.rejects(client.readPage(1,{selector:'#first-role-wins',gridPage:{rows:5}}),{code:'READ_PAGE_GRID_SCOPE_REQUIRED'});
 const required={selector:'#bad-desc',requireResolved:['description']};
 for(const [id,method,args] of [['required-direct','readPage',required],['required-timed','delayedRead',{delayMs:0,options:required}]]){
  const flow=await execute(id,method,args,{persist:true});
  const saved=await readWorkflowRun084({directory:dirname(flow.checkpoint)});
  assert.deepEqual(saved.steps.map(step=>step.status),['partial','skipped-dependency']);
 }
 await page.locator('#hint').first().evaluate(element=>element.remove());
 const requiredGood=await execute('required-acquired','readPage',{selector:'#context',requireResolved:['description']});
 assert.deepEqual(requiredGood.full.steps.map(step=>step.status),['completed','completed']);
 await page.locator('#options').evaluate((element,id)=>{
  element.firstElementChild.id='first-option';
  element.lastElementChild.id=id;
  element.setAttribute('aria-activedescendant',id);
 },longId);
 const activeBound={selector:'#options',gridPage:{rows:1},requireResolved:['active-option']};
 const activeDirect=await client.readPage(1,activeBound);
 assert.deepEqual(activeDirect.listboxOptions.map(option=>option.active),[false]);
 assert.equal(activeDirect.listboxActiveReference.state,'unique');
 assert.equal(activeDirect.coverage.required['active-option'].state,'unresolved');
 assert.ok(activeDirect.coverage.nextSteps.some(step=>step.optionsPatch?.gridPage));
 for(const [id,method,args] of [['active-direct','readPage',activeBound],['active-delayed','delayedRead',{delayMs:0,options:activeBound}]]){
  const flow=await execute(id,method,args,{persist:true});
  const saved=await readWorkflowRun084({directory:dirname(flow.checkpoint)});
  assert.deepEqual(saved.steps.map(step=>step.status),['partial','skipped-dependency']);
 }
 const activeBoth=await execute('active-wide','readPage',{...activeBound,gridPage:{rows:2}});
 assert.deepEqual(activeBoth.full.steps.map(step=>step.status),['completed','completed']);
 assert.equal(activeBoth.full.steps[0].result.listboxOptions[1].active,true);
 assert.equal(activeBoth.full.steps[0].result.listboxOptions[1].idOmitted,true);
 const directOption=await client.readPage(1,{selector:'#options',requireResolved:['active-option']});
 assert.equal(directOption.coverage.required['active-option'].state,'resolved');
 assert.deepEqual(directOption.coverage.required['active-option'].fields,{id:false,label:true});
 await page.locator('#options').evaluate(list=>{
  list.querySelector('[aria-label]').removeAttribute('aria-label');
  list.lastElementChild.textContent='Active caption';
  document.querySelector('#list-query').removeAttribute('aria-activedescendant');
  const second=document.createElement('div');
  second.id='secondary-options';
  second.setAttribute('role','listbox');
  second.innerHTML='<div role="option" id="secondary-active">Different active row</div>';
  second.ariaActiveDescendantElement=second.firstElementChild;
  list.after(second);
  document.querySelector('#list-query').ariaControlsElements=[list,second];
 });
 const activeRequest={selector:'#list-query',requireResolved:['active-option']};
 const ambiguous=await execute('active-multiple-owners','readPage',activeRequest,{persist:true});
 assert.deepEqual(ambiguous.full.steps.map(step=>step.status),['partial','skipped-dependency']);
 assert.equal(ambiguous.full.steps[0].result.result.coverage.required['active-option'].reason,'multiple-active-option-owners');
 assert.equal(ambiguous.steps[0].readRecovery.reason,'multiple-active-option-owners');
 const native=await client.readPage(1,{...activeRequest,selector:'#secondary-options'});
 assert.equal(native.listboxActiveReference.source,'ariaActiveDescendantElement');
 assert.equal(native.listboxOptions[0].active,true);
 await page.evaluate(()=>{
  const list=document.querySelector('#secondary-options');
  list.firstElementChild.textContent='';
  list.insertAdjacentHTML('afterend','<div id="secondary-active"></div>');
 });
 const duplicateOptions={...activeRequest,selector:'#secondary-options'};
 const duplicateActive=await client.readPage(1,duplicateOptions);
 assert.ok(duplicateActive.listboxOptions[0].active);
 assert.deepEqual(duplicateActive.listboxOptions[0].idResolution,{state:'ambiguous',matches:2});
 assert.equal(duplicateActive.coverage.required['active-option'].reason,'active-option-id-ambiguous');
 for(const [method,args] of [['readPage',duplicateOptions],['delayedRead',{delayMs:0,options:duplicateOptions}]]){
  const flow=await execute('active-duplicate-'+method,method,args,{persist:true});
  const saved=await readWorkflowRun084({directory:dirname(flow.checkpoint)});
  assert.deepEqual(saved.steps.map(step=>step.status),['partial','skipped-dependency']);
  assert.match(flow.steps[0].readRecovery.next,/matches several elements/);
 }
 await page.evaluate(()=>{
  const list=document.querySelector('#secondary-options');
  list.nextElementSibling.remove();
  document.querySelector('#list-query').setAttribute('aria-controls','secondary-options missing-listbox');
  document.querySelector('#query').setAttribute('aria-activedescendant','cell');
  document.querySelector('#context').ariaDescribedByElements=[document.querySelector('#hint')];
 });
 assert.equal((await client.readPage(1,duplicateOptions)).coverage.required['active-option'].state,'resolved');
 const missing=await execute('active-missing-source','readPage',activeRequest,{persist:true});
 assert.match(missing.steps[0].readRecovery.next,/declared source was not found/);
 const observedGrid=await client.readPage(1,{selector:'#query',widgetState:true,gridStructure:true});
 assert.equal(observedGrid.widget.controls[0].grid.activeItems[0].targetId,'cell');
 assert.equal(observedGrid.widget.controls[0].grid.activeDescendant,'cell');
 assert.equal((await client.readPage(1,{selector:'#context',relatedContext:true})).relatedContext.descriptions[0].source,'ariaDescribedByElements');
 const clippedActive=await client.readPage(1,{...activeBound,gridPage:{rows:2},maxChars:3});
 assert.equal(clippedActive.coverage.required['active-option'].state,'unresolved');
 assert.equal(clippedActive.coverage.required['active-option'].reason,'active-option-value-unavailable');
 assert.equal(clippedActive.listboxOptions[1].labelTruncated,true);
 const lastRequest={...activeBound,gridPage:{rows:1,offset:1,expectedDocument:activeDirect.gridPage.document}};
 const last=await client.readPage(1,lastRequest);
 assert.equal(last.coverage.required['active-option'].state,'resolved');
 await page.locator('#options').evaluate(list=>list.setAttribute('aria-activedescendant','first-option'));
 const wrongPage=await client.readPage(1,lastRequest);
 const restart=wrongPage.coverage.nextSteps.find(step=>step.optionsPatch?.gridPage);
 assert.deepEqual(restart.optionsPatch.gridPage,{rows:1,expectedDocument:activeDirect.gridPage.document});
 assert.equal((await client.readPage(1,{...activeBound,...restart.optionsPatch})).coverage.required['active-option'].state,'resolved');
 await t.test('active option ID scope matches the emitted CSS locator and blocks an ambiguous handoff',async()=>{
  await page.evaluate(()=>{
   const fixture=document.createElement('section');
   fixture.id='active-scope-fixture';
   fixture.innerHTML='<div id="active-shadow-host"></div><div id="active-other-host"></div><div id="active-closed-host"></div>';
   document.body.append(fixture);
   const tree=fixture.firstElementChild.attachShadow({mode:'open'});
   tree.innerHTML='<div id="active-shadow-list" role="listbox"><div role="option"></div></div>';
   const list=tree.firstElementChild;
   const id='shadow-active >> "quoted"';
   list.firstElementChild.id=id;
   list.ariaActiveDescendantElement=list.firstElementChild;
   const other=fixture.children[1].attachShadow({mode:'open'});
   other.innerHTML='<div></div>';
   other.firstElementChild.attachShadow({mode:'open'}).append(list.firstElementChild.cloneNode(true));
   fixture.lastElementChild.attachShadow({mode:'closed'}).append(list.firstElementChild.cloneNode(true));
  });
  try{
   const request={selector:'#active-shadow-list',requireResolved:['active-option']};
   const active=await client.readPage(1,request);
   const bare=await page.locator('#active-shadow-list [role=option]').evaluate(el=>'css=[id="'+CSS.escape(el.id)+'"]');
   const scope='document-open-shadow-roots';
   assert.equal((await client.preflight(1,{selector:bare})).count,2);
   assert.equal((await client.preflight(1,{selector:'#active-shadow-list >> '+bare})).count,1);
   assert.equal(active.listboxOptions[0].active,true);
   assert.deepEqual(active.listboxOptions[0].idResolution,{state:'unique',matches:1});
   assert.deepEqual(active.listboxActiveReference.idLocator,{scope,state:'ambiguous',matches:2});
   assert.deepEqual(active.coverage.required['active-option'].fields,{id:false,label:false});
   const flow=await execute('active-shadow-duplicate','readPage',request);
   assert.deepEqual(flow.full.steps.map(step=>step.status),['partial','skipped-dependency']);
   await page.locator('#active-shadow-list').evaluate(list=>{
    list.setAttribute('aria-activedescendant',list.firstElementChild.id);
    list.firstElementChild.textContent='Complete option label';
   });
   const labelled=await client.readPage(1,request);
   assert.equal(labelled.listboxActiveReference.source,'aria-activedescendant');
   assert.equal(labelled.coverage.required['active-option'].state,'resolved');
   assert.deepEqual(labelled.coverage.required['active-option'].fields,{id:false,label:true});
   await page.locator('#active-other-host').evaluate(el=>el.remove());
   await page.locator('#active-shadow-list [role=option]').evaluate(el=>{el.textContent='';});
   const unique=await client.readPage(1,request);
   assert.equal(unique.coverage.required['active-option'].state,'resolved');
   assert.deepEqual(unique.coverage.required['active-option'].fields,{id:true,label:false});
   assert.deepEqual(unique.listboxActiveReference.idLocator,{scope,state:'unique',matches:1,selector:bare});
   assert.equal((await client.preflight(1,{selector:unique.listboxActiveReference.idLocator.selector})).count,1);
   const good=await execute('active-shadow-unique','readPage',request);
   assert.deepEqual(good.full.steps.map(step=>step.status),['completed','completed']);
   await page.locator('#active-scope-fixture').evaluate(root=>{
    const fragment=document.createDocumentFragment();
    for(let i=0;i<10000;i++)fragment.append(document.createElement('span'));
    root.append(fragment);
   });
   const incomplete=await client.readPage(1,request);
   assert.equal(incomplete.listboxActiveReference.idLocator.state,'unverified');
   assert.equal(incomplete.coverage.required['active-option'].reason,'active-option-id-unverified');
   assert.deepEqual(incomplete.coverage.required['active-option'].fields,{id:false,label:false});
  }finally{await page.locator('#active-scope-fixture').evaluate(el=>el.remove());}
 });
 await t.test('guarded listbox paging detects active-node changes for both reference forms',async()=>{
  await page.evaluate(()=>{
   const list=document.createElement('div');
   list.id='active-cursor-list';
   list.setAttribute('role','listbox');
   list.innerHTML='<div id="cursor-first" role="option">First</div><div id="cursor-second" role="option">Second</div>';
   document.body.append(list);
  });
  const list=page.locator('#active-cursor-list');
  const read=(cursor)=>client.readPage(1,{selector:'#active-cursor-list',gridPage:{rows:1,guardContinuation:true,...(cursor?{cursor}:{})}});
  try{
   for(const form of ['native','attribute']){
    const setActive=(index)=>list.evaluate((node,{form,index})=>{
     const active=node.children[index];
     if(form==='native')node.ariaActiveDescendantElement=active;
     else node.setAttribute('aria-activedescendant',active.id);
    },{form,index});
    await setActive(0);
    const {gridPage:{nextCursor,cursorCoverage},listboxOptions}=await read();
    assert.ok(nextCursor);
    assert.match(cursorCoverage.activeElementIdentity,/same observed target node/);
    assert.equal(listboxOptions[0].active,true);
    const unchanged=await read(nextCursor);
    assert.equal(unchanged.gridPage.cursorState,'prefix-matched');
    assert.equal(unchanged.listboxOptions[0].active,false);
    await setActive(1);
    await assert.rejects(read(nextCursor),{code:'READ_PAGE_GRID_CONTINUATION_CHANGED'});
    await setActive(0);
    assert.equal((await read(nextCursor)).gridPage.cursorState,'prefix-matched');
    await list.evaluate((node,form)=>{
     const active=node.firstElementChild.cloneNode(true);
     node.firstElementChild.replaceWith(active);
     if(form==='native')node.ariaActiveDescendantElement=active;
    },form);
    assert.equal((await read()).listboxOptions[0].active,true);
    await assert.rejects(read(nextCursor),{code:'READ_PAGE_GRID_CONTINUATION_CHANGED'});
   }
  }finally{await list.evaluate(el=>el.remove());}
 });
 await t.test('guarded visible paging verifies the emitted row selection and preserves a cursor on restart',async()=>{
  await page.evaluate(()=>{
   const section=document.createElement('section');
   section.id='visible-rows-fixture';
   section.innerHTML='<div id="visible-options" role="listbox" aria-activedescendant="prefix-a">'+
    '<div role="option" id="prefix-a">Alpha</div><div role="option" style="visibility:hidden" id="prefix-b">Beta</div>'+
    '<div role="option" id="prefix-c">Gamma</div></div><table id="visible-table"><tr><td>Alpha</td></tr>'+
    '<tr style="visibility:hidden"><td>Beta</td></tr><tr><td>Gamma</td></tr></table>';
   document.body.append(section);
  });
  const section=page.locator('#visible-rows-fixture');
  try{
   const args=selector=>({selector,visibility:'css-visible',gridPage:{rows:1,guardContinuation:true}});
   const listArgs={...args('#visible-options'),requireResolved:['active-option']};
   const gridArgs=args('#visible-table');
   const list=await client.readPage(1,listArgs);
   const grid=await client.readPage(1,gridArgs);
   const continueArgs=(request,initial)=>({...request,gridPage:{rows:1,cursor:initial.gridPage.nextCursor}});
   const later=await client.readPage(1,continueArgs(listArgs,list));
   assert.equal(later.listboxOptions[0].id,'prefix-c');
   assert.equal(later.coverage.required['active-option'].state,'unresolved');
   const restart=later.coverage.nextSteps[0].optionsPatch;
   assert.equal(restart.gridPage.guardContinuation,true);
   assert.ok((await client.readPage(1,{...listArgs,...restart})).gridPage.nextCursor);
   await section.evaluate(root=>{
    for(const [a,b] of [['#prefix-a','#prefix-b'],['tr:first-child','tr:nth-child(2)']]){
     root.querySelector(a).style.visibility='hidden';
     root.querySelector(b).style.visibility='visible';
    }
   });
   assert.equal((await client.readPage(1,listArgs)).listboxOptions[0].label,'Beta');
   assert.equal((await client.readPage(1,gridArgs)).grid.rows[0].cells[0].text,'Beta');
   for(const [request,initial] of [[listArgs,list],[gridArgs,grid]])
    await assert.rejects(client.readPage(1,continueArgs(request,initial)),{code:'READ_PAGE_GRID_CONTINUATION_CHANGED'});
  }finally{await section.evaluate(el=>el.remove());}
 });
 await t.test('active option evidence resolves bounded reference names and a linked option outside the preview',async()=>{
  await page.evaluate(()=>{
   const section=document.createElement('section');
   section.id='option-names-fixture';
   section.innerHTML='<span id="option-name-witness">Referenced name</span>'+
    '<input id="option-owner" role="combobox" aria-controls="long-options" aria-activedescendant="option-17">'+
    '<div id="long-options" role="listbox"></div>';
   const list=section.querySelector('#long-options');
   for(let index=1;index<=17;index++){
    const option=document.createElement('div');
    option.role='option';option.id='option-'+index;option.textContent='Option '+index;
    list.append(option);
   }
   list.lastElementChild.setAttribute('aria-label','Fallback name');
   list.lastElementChild.setAttribute('aria-labelledby','option-name-witness');
   document.body.append(section);
  });
  const fixture=page.locator('#option-names-fixture');
  try{
   const args={selector:'#option-owner',requireResolved:['active-option'],maxItems:1000};
   const first=await client.readPage(1,args);
   assert.equal(first.widget.controls[0].options.length,16);
   assert.equal(first.coverage.required['active-option'].state,'resolved');
   const option=first.widget.controls[0].activeOption;
   assert.equal(option.id,'option-17');
   assert.equal(option.label,'Referenced name');
   assert.equal(await page.getByRole('option',{name:option.label,exact:true}).count(),1);
   assert.equal(await page.getByRole('option',{name:'Fallback name',exact:true}).count(),0);
   await fixture.locator('#option-name-witness').evaluate(label=>{
    label.innerHTML='<span style="display:none">Internal red</span>Visible blue';
   });
   const filtered=(await client.readPage(1,args)).widget.controls[0].activeOption;
   assert.equal(filtered.label,'Visible blue');
   assert.equal(filtered.labelEvidence,'exact-role-locator-matched');
   assert.equal(await page.getByRole('option',{name:filtered.label,exact:true}).and(page.locator('#option-17')).count(),1);
   await fixture.evaluate(el=>el.insertAdjacentHTML('beforeend','<div id="competing-option" role="option">Visible blue</div>'));
   const competing=await client.readPage(1,args);
   assert.equal(competing.widget.controls[0].activeOption.labelEvidence,'exact-role-locator-ambiguous');
   assert.deepEqual(competing.coverage.required['active-option'].fields,{id:true,label:false});
   await fixture.locator('#competing-option').evaluate(el=>el.remove());
   await fixture.locator('#option-name-witness').evaluate(label=>{
    label.style.display='none';
    label.textContent='Direct hidden label';
   });
   const referenced=(await client.readPage(1,args)).widget.controls[0].activeOption;
   assert.equal(referenced.label,'Direct hidden label');
   assert.equal(await page.getByRole('option',{name:referenced.label,exact:true}).and(page.locator('#option-17')).count(),1);
   await page.locator('#option-17').evaluate(node=>{
    node.removeAttribute('aria-labelledby');node.setAttribute('aria-label','   ');
   });
   const blank=(await client.readPage(1,args)).widget.controls[0].activeOption;
   assert.equal(blank.label,'Option 17');
   assert.equal(await page.getByRole('option',{name:blank.label,exact:true}).count(),1);
  }finally{await fixture.evaluate(el=>el.remove());}
 });
 await t.test('frame-native selectors and measured viewport geometry reach their actual consumers',async()=>{
  const owner=page.locator('iframe[src="/routes"]');
  const style=await owner.getAttribute('style');
  await owner.evaluate(frame=>frame.style.cssText='position:fixed;left:310px;top:170px;width:200px;height:110px;border:0;z-index:9');
  try{
   await assert.rejects(client.readFrame050(1,{}),{dispatch:'not-attempted',effectUnknown:false});
   await assert.rejects(client.readFrame050(1,{target:routeFrame,viewportGeometry:true}),{dispatch:'not-attempted',effectUnknown:false});
   const owned=await client.readFrame050(1,{target:routeFrame,selector:'#frame-options',requireResolved:['active-option']});
   const css=owned.read.listboxActiveReference.idLocator.nativeSelector;
   assert.equal((await client.readFrame050(1,{target:routeFrame,selector:css})).read.text,'Inside child');
   const measured=await client.readFrame050(1,{target:routeFrame,selector:'#color-panel',viewportGeometry:true,visualInventory:2});
   assert.equal(measured.geometry.coordinateSpace,'main-viewport-css');
   assert.deepEqual(measured.geometry.clip,{x:325,y:185,width:70,height:42});
   assert.equal(measured.read.visualInventory.items[0].box.x,15);
   const output=join(directory,'embedded-measured.png');
   const shot=await client.captureParityVisual(1,{output,mode:'clip',clip:measured.geometry.clip,scale:'css'});
   const sharp=require('sharp');
   const pixels=await sharp(shot.output).extract({left:35,top:21,width:1,height:1}).removeAlpha().raw().toBuffer();
   assert.deepEqual([...pixels],[34,68,204]);
   assert.equal((await client.readFrame050(1,{target:routeFrame,selector:'.absent',viewportGeometry:true})).state,'scope-not-found');
  }finally{await owner.evaluate((frame,previous)=>previous===null?frame.removeAttribute('style'):frame.setAttribute('style',previous),style);}
 });
 const astral='#'+'𐐀'.repeat(2048),frameAstral='#'+'𐐀'.repeat(512);
 await page.locator('#one').evaluate((element,id)=>element.id=id,astral.slice(1));
 await page.frameLocator('iframe[src="/routes"]').locator('#frame-lines').evaluate((element,id)=>element.id=id,frameAstral.slice(1));
 assert.match((await client.observeAria(1,{selector:astral})).items.join('\n'),/First/);
 assert.equal((await client.observeRetained082(1,{selector:astral})).retainedOriginal.retained,true);
 await client.snapshotRevision074(1,{selector:astral});
 const viewer=describeCatalogue({recipe:'visible-viewer-evidence'});
 const frameRead=viewer.steps.find(step=>step.method==='browser.readFrame050');
 assert.equal((await client.readFrame050(1,{...frameRead.options,target:routeFrame,selector:frameAstral})).read.text,'A\nB');
 const scopedMap=describeCatalogue({recipe:'geospatial-fieldwork',recipeSurface:'mcp',provider:'playwright-extension-pages'});
 for(const recipe of [viewer,scopedMap]){
  const routeStep=recipe.steps.find(step=>step.method==='browser.diagnoseRoutes'&&step.binding?.option==='frameTarget');
  assert.ok(routeStep);
  const routes=await client.diagnoseRoutes(1,{...routeStep.options,[routeStep.binding.option]:routeFrame,details:true});
  assert.match(JSON.stringify(routes),/frame-only/);
  assert.doesNotMatch(JSON.stringify(routes),/top-only/);
 }
 await t.test('both emitted viewer capture branches capture the selected pixels',async()=>{
  const childPanel=page.frameLocator('iframe[src="/routes"]').locator(frameAstral);
  await childPanel.scrollIntoViewIfNeeded();
  const clip=await childPanel.boundingBox();
  assert.ok(clip);
  const branches=viewer.steps.filter(step=>step.method==='browser.captureParityVisual');
  for(const step of branches){
   const fixture={output:join(directory,'viewer-'+step.options.mode+'.png'),selector:'#lines',clip};
   const options={...step.options,...Object.fromEntries(step.requiredFields.map(key=>[key,fixture[key]]))};
   const result=await client.developerFeature(1,{method:step.invoke.mcp.requestMethod,options});
   assert.equal(result.coverage.surface,step.options.mode);
   assert.ok(result.bytes>0);
   await access(fixture.output);
  }
 });
 const denied=join(directory,'denied.png');
 const image=join(directory,'chosen.png');
 const originalRun=client.run;
 await t.test('capture validation identifies inputs and enforces limits before publishing',async()=>{
  await page.locator('#one, p.duplicate').first().evaluate(element=>element.id='one');
  await page.frameLocator('iframe[src="/routes"]').locator(frameAstral).evaluate(element=>element.id='frame-lines');
  for(const [field,options] of [['selector',{selector:'['}],['mask/0',{mask:['[']}],['fonts/0',{fonts:['not-a-font-shorthand']}]]) {
   await assert.rejects(client.captureParityVisual(1,{output:denied,mode:'element',selector:'#lines',...options}),error=>{
    const mcp=mcpErrorResult(error);
    assert.equal(mcp.code,'CAPTURE_INVALID_ARGUMENT');
    assert.equal(mcp.effectUnknown,false);
    assert.equal(mcp.diagnostic.field,field);
    return true;
   });
   await assert.rejects(access(denied),{code:'ENOENT'});
  }
  for(const [knob,code,phase] of [['maxPixels','CAPTURE_PIXEL_LIMIT','preflight'],['maxBytes','CAPTURE_BYTE_LIMIT','after-capture']]){
   await assert.rejects(client.captureParityVisual(1,{output:denied,mode:'element',selector:'#lines',[knob]:1}),error=>{
    assert.equal(error.code,code);
    assert.equal(error.effectUnknown,false);
    assert.equal(mcpErrorResult(error).diagnostic.phase,phase);
    return true;
   });
   await assert.rejects(access(denied),{code:'ENOENT'});
  }
 });
 await t.test('capture commits a complete image and preserves competing output',async()=>{
  const shot=await client.captureParityVisual(1,{output:image,mode:'element',selector:'#lines'});
  assert.ok(shot.bytes>100);
  assert.equal((await readFile(image)).length,shot.bytes);
  const pendingImage=join(directory,'pending.png');
  let reportRunning,resume,timer;
  const running=new Promise((resolve,reject)=>{
   reportRunning=resolve;
   timer=setTimeout(()=>reject(new Error('Capture did not enter the controlled output step within 10 seconds')),10000);
  });
  const gate=new Promise(resolve=>{resume=resolve;});
  client.run=async(...args)=>{reportRunning();await gate;return originalRun(...args);};
  const pending=client.captureParityVisual(1,{output:pendingImage,mode:'element',selector:'#lines'});
  try{
   await Promise.race([running,pending.then(()=>{throw Error('Capture completed before the fixture entered its controlled step');})]);
   await assert.rejects(access(pendingImage),{code:'ENOENT'});
   await writeFile(pendingImage,'other owner',{flag:'wx'});
  }finally{clearTimeout(timer);resume();client.run=originalRun;}
  await assert.rejects(pending,{code:'CAPTURE_OUTPUT_UNAVAILABLE'});
  assert.equal(await readFile(pendingImage,'utf8'),'other owner');
 });
 await t.test('capture reports source changes, cancellation and renderer deadlines',async()=>{
  const oldCaptureUrl=page.url();
  client.run=async(...args)=>{
   const result=await originalRun(...args);
   await page.evaluate(()=>history.replaceState(null,'','/?changed-before-capture-publication'));
   return result;
  };
  try{
   await assert.rejects(client.captureParityVisual(1,{output:denied,mode:'element',selector:'#lines'}),error=>
    mcpErrorResult(error).diagnostic?.reason==='url-changed'&&error.code==='CAPTURE_SOURCE_CHANGED');
   await assert.rejects(access(denied),{code:'ENOENT'});
  }finally{
   client.run=originalRun;
   await page.evaluate(url=>history.replaceState(null,'',url),oldCaptureUrl);
  }
  const cancelled=new AbortController();
  client.run=async(...args)=>{
   const result=await originalRun(...args);
   cancelled.abort();
   return result;
  };
  try{
   await assert.rejects(client.captureParityVisual(1,{output:denied,mode:'element',selector:'#lines'},{signal:cancelled.signal}),{
    code:'CAPTURE_CANCELLED'
   });
   await assert.rejects(access(denied),{code:'ENOENT'});
  }finally{client.run=originalRun;}
  // Frame sampling can observe the same transform twice under load.
  // Reserve a real box while preventing actionability for the whole capture.
  const hidden=await page.addStyleTag({content:'#lines {visibility:hidden!important}'});
  try{
   const box=await page.locator('#lines').boundingBox();
   assert.ok(box?.width>0&&box.height>0);
   assert.equal(await page.locator('#lines').isVisible(),false);
   await assert.rejects(client.captureParityVisual(1,{output:denied,mode:'element',selector:'#lines',captureTimeoutMs:500}),{code:'CAPTURE_DEADLINE'});
   await assert.rejects(access(denied),{code:'ENOENT'});
  }finally{await hidden.evaluate(element=>element.remove());}
 });
 await t.test('pixel samples and framed evidence identify their sources',async()=>{
  const uniform=join(directory,'uniform.png');
  await require('sharp')({create:{width:24,height:12,channels:3,background:'#4060ff'}}).png().toFile(uniform);
  const variants=[
   {namespace:'fixture',type:'viewer',id:1,variant:'rendered',path:image,source:'selected control'},
   {namespace:'fixture',type:'viewer',id:2,variant:'uniform',path:uniform,source:'uniform control'},
  ];
  const evidence=await summarizeFieldImages069({pixelSample:true,pixelRegions:true,variants});
  assert.deepEqual(evidence.variants.map(row=>row.local.pixelSample.state),['varied-sample','uniform-sample']);
  assert.equal((await summarizeFieldImages069({variants})).variants[0].local.pixelSample,undefined);
  assert.ok(evidence.budget.chargedPixels>0);
  assert.equal(evidence.variants[1].local.pixelSample.dominantColourShare,1);
  assert.equal(evidence.variants[1].local.pixelSample.regions.length,4);
  const inventory=await client.readPage(1,{selector:'main',visualInventory:5});
  assert.equal(inventory.visualInventory.items.find(item=>item.id==='canvas').ownerHint.id,'exclude-test');
  assert.equal(inventory.visualInventory.items.find(item=>item.id==='canvas').ownerHint.heading,'Fixture viewer');
  const framed=await execute('selected-child-frame','readFrame050',{target:routeFrame,selector:'#frame-lines',textBlocks:true});
  assert.deepEqual(framed.full.steps.map(step=>step.status),['completed','completed']);
  assert.equal(framed.full.steps[0].result.read.text,'A\nB');
 });
 await t.test('readers report navigation and frameset handoffs',async()=>{
  const run=client.run;
  client.run=async(...args)=>{
   const value=await run(...args);
   await page.evaluate(()=>history.replaceState(null,'','/?synthetic=changed#here'));
   return value;
  };
  try{
   const changed=await client.timedObservations(1,{schedule:[{atMs:0,options:projectedOptions},{atMs:1,options:projectedOptions}]});
   assert.equal(changed.reason,'TEMPORAL_SOURCE_CHANGED');
   assert.equal(changed.steps[0].status,'completed');
   assert.notEqual(changed.steps[1].status,'completed');
  }finally{client.run=run;}
  await page.locator('iframe[src="/routes"]').evaluate(el=>el.remove());
  assert.equal((await client.diagnoseRoutes(1,{frameTarget:routeFrame})).state,'source-changed');
  await page.goto(origin+'/renewed');
  await assert.rejects(client.readPage(1,{selector:'#choices',gridPage:{rows:2,offset:2,expectedDocument:first.gridPage.document}}),{code:'READ_PAGE_GRID_DOCUMENT_CHANGED'});
  await page.goto(origin+'/frameset');
  const nextFrame={method:'browser.frameSummary',options:{includeReadTargets:true}};
  await assert.rejects(client.readPage(1),error=>{
   assert.equal(error.diagnostic.scope,'frameset');
   assert.deepEqual(error.diagnostic.nextStep,nextFrame);
   const {diagnostic}=mcpErrorResult(error);
   assert.equal(diagnostic.childFrames,1);
   assert.deepEqual(diagnostic.nextStep,nextFrame);
   return true;
  });
  await assert.rejects(client.readPage(1,{selector:'#absent'}),error=>{
   const {diagnostic}=mcpErrorResult(error);
   assert.equal(diagnostic.scope,'explicit');
   assert.equal(diagnostic.childFrames,1);
   assert.equal(diagnostic.nextStep,undefined);
   return true;
  });
  const result=await client.frameSummary(1,{includeReadTargets:true});
  assert.equal((await client.readFrame050(1,{target:result.frames.find(row=>row.readTarget).readTarget,selector:'#frame-lines',textBlocks:true})).read.text,'A\nB');
 });
});
