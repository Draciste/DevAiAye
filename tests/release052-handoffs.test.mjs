import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {observationUsage082} from '../tools/observation082.mjs';
import {observationSourceLimit, observationLimits} from '../tools/observation-source.mjs';
import {validateRecipe} from '../tools/source-recipes.mjs';

const require = createRequire(new URL('../runtime/package.json', import.meta.url));
const cli = (...args) => JSON.parse(execFileSync(process.execPath, [
 fileURLToPath(new URL('../tools/devaiaye.mjs', import.meta.url)), ...args,
], {encoding:'utf8'})).result;

test('guide IDs and rendered help reach actual packaged guide bytes across CLI and MCP', async t => {
 const {Client} = require('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport} = require('@modelcontextprotocol/sdk/client/stdio.js');
 const client = new Client({name:'release-guide-check',version:'1.0.0'});
 const transport = new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../bin/devaiaye-mcp.mjs',import.meta.url))],stderr:'pipe'});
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
 assert.match(nested.inputSchema.properties.text.description,/See docs\/PEER068\.md\./);
 const recipe = await call('devaiaye_catalog',{id:'browser.runSourceRecipe',minimal:true});
 assert.match(recipe.item.invoke.relatedCli.meaning,/See docs\/FIELD_ENGINE\.md\./);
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
  'browser.readPage','browser.frameSummary','browser.readFrame050','browser.controlCandidates','browser.diagnoseRoutes',
 ]);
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
  if(req.url==='/child.xml'){
   res.writeHead(200,{'Content-Type':'application/xml; charset=utf-8'});
   res.end('<inventory><title>Kniha 42</title></inventory>');
   return;
  }
  if(req.url==='/routes'){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
   res.end('<a href="/frame-only?test=private">Child link</a>');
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
   '<canvas id="canvas" width="32" height="24"></canvas><svg width="20" height="25"></svg>'+
   '<iframe src="/child.xml"></iframe><iframe src="/routes"></iframe></main>');
 });
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({channel:'chrome',headless:true});
 t.after(()=>browser.close());
 const page=await browser.newPage();
 if(process.platform==='darwin'){
  const home=process.env.HOME;
  process.env.HOME=directory;
  t.after(()=>{if(home===undefined)delete process.env.HOME;else process.env.HOME=home;});
 }
 const client=new BrowserAccess('release-local-page',{env:{...process.env,DEVAIAYE_STATE_DIR:directory,LOCALAPPDATA:directory,XDG_STATE_HOME:directory}});
 client.leases.set(1,{claimGeneration:'fixture',connectionDocument:'fixture'});
 client.info=async()=>({extensionVersion:'0.0.0',connectionDocument:'fixture'});
 client.targetCode=async(_tab,body)=>body;
 let runs=0;
 client.run=async code=>{runs++;return JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})')(page)));};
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
 await assert.rejects(client.readPage(1,{selector:'.duplicate'}),error=>{
  assert.equal(error.code,'READ_PAGE_SCOPE_AMBIGUOUS');
  assert.match(error.diagnostic.next,/current document/);
  return true;
 });
 await assert.rejects(client.readPage(1,{selector:'#only-in-frame'}),error=>{
  assert.equal(error.code,'READ_PAGE_SCOPE_NOT_FOUND');
  assert.match(error.diagnostic.next,/frameSummary/);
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
 const first=await client.readPage(1,{selector:'#choices',gridPage:{rows:2}});
 assert.deepEqual(first.grid.rows.map(row=>row.cells[0].text),['Alpha','Almond']);
 assert.equal(first.gridPage.nextOffset,2);
 const second=await client.readPage(1,{selector:'#choices',gridPage:{rows:2,offset:first.gridPage.nextOffset,expectedDocument:first.gridPage.document}});
 assert.deepEqual(second.grid.rows.map(row=>row.cells[0].text),['Alpine']);
 assert.equal(second.gridPage.hasMore,false);
 const guarded=await client.readPage(1,{selector:'#choices',gridPage:{rows:2,guardContinuation:true}});
 const cursor=guarded.gridPage.nextCursor;
 assert.ok(cursor);
 assert.equal((await client.readPage(1,{selector:'#choices',gridPage:{rows:2,cursor}})).grid.rows[0].cells[0].text,'Alpine');
 await assert.rejects(client.readPage(1,{selector:'#other',gridPage:{rows:2,cursor}}),{code:'READ_PAGE_GRID_CONTINUATION_CHANGED'});
 await page.locator('#choices').evaluate(el=>{el.insertRow(0).insertCell().textContent='Inserted';});
 await assert.rejects(client.readPage(1,{selector:'#choices',gridPage:{rows:2,cursor}}),{code:'READ_PAGE_GRID_CONTINUATION_CHANGED'});
 const clipped=await client.readPage(1,{selector:'#choices',maxChars:2,gridPage:{rows:2}});
 assert.equal(clipped.gridPage.completeWithinPage,false);
 assert.equal(clipped.gridPage.nextOffset,null);
 const {frames}=await client.frameSummary(1,{includeReadTargets:true});
 const target=frames.find(row=>row.readTarget).readTarget;
 const xml=await client.readFrame050(1,{target});
 assert.equal(xml.scopeChoice.selection,'document-root');
 assert.match(xml.read.text,/Kniha 42/);
 const absent=await client.readFrame050(1,{target,selector:'body'});
 assert.equal(absent.reason,'selector-no-match');
 assert.equal((await client.readFrame050(1,{target,selector:'['})).reason,'invalid-selector');
 assert.equal((await client.readFrame050(1,{target,selector:'title'})).read.text,'Kniha 42');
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
 const execute=(id,method,args)=>client.runWorkflow(1,{runId:id,full:true,plan:{preset:'read',steps:[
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
 const bounded=await execute('grid','readPage',{selector:'#choices',gridPage:{rows:1}});
 assert.equal(bounded.full.steps[0].result.gridPage.hasMore,true);
 assert.deepEqual(bounded.full.steps.map(step=>step.status),['completed','completed']);
 const run=client.run;
 client.run=async(...args)=>{
  const value=await run(...args);
  await page.evaluate(()=>history.replaceState(null,'','/?synthetic=changed#here'));
  return value;
 };
 const changed=await client.timedObservations(1,{schedule:[{atMs:0,options:projectedOptions},{atMs:1,options:projectedOptions}]});
 assert.equal(changed.reason,'TEMPORAL_SOURCE_CHANGED');
 assert.equal(changed.steps[0].status,'completed');
 assert.notEqual(changed.steps[1].status,'completed');
 client.run=run;
 await page.locator('iframe[src="/routes"]').evaluate(el=>el.remove());
 assert.equal((await client.diagnoseRoutes(1,{frameTarget:routeFrame})).state,'source-changed');
 await page.goto(origin+'/renewed');
 await assert.rejects(client.readPage(1,{selector:'#choices',gridPage:{rows:2,offset:2,expectedDocument:first.gridPage.document}}),{code:'READ_PAGE_GRID_DOCUMENT_CHANGED'});
});
