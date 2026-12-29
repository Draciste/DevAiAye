import assert from 'node:assert/strict';
import {access, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {requestBatchControl, runBatch} from '../tools/batch-runner047.mjs';
import {readWorkflowRun084, exportWorkflowReplay084} from '../tools/run-evidence084.mjs';
import {verifyEvidenceBundle} from '../tools/media-expansion062.mjs';
import {listDisposableScenarios084, startDisposableScenario084} from '../tools/disposable-scenarios084.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';
import {describeParityContract} from '../tools/parity-contract.mjs';
import {downloadMethods} from '../tools/browser-downloads.mjs';
import {map053Methods} from '../tools/browser-map053.mjs';
import {traversalMethods} from '../tools/browser-traversal.mjs';
import {createResultDelivery} from '../tools/result-delivery049.mjs';

async function withMcp(callSequence) {
  const require=createRequire(new URL('../runtime/package.json',import.meta.url));
  const {Client}=require('@modelcontextprotocol/sdk/client/index.js');
  const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js');
  const client=new Client({name:'release085',version:'1'});
  const transport=new StdioClientTransport({env:{DEVAIAYE_MCP_SDK:process.env.DEVAIAYE_MCP_SDK??'1',DEVAIAYE_UPDATE_MODE:'manual'},command:process.execPath,
    args:[fileURLToPath(new URL('../bin/devaiaye-mcp.mjs',import.meta.url))],stderr:'pipe'});
  const call=async(name,args)=>JSON.parse((await client.callTool({name,arguments:args})).content[0].text);
  try {
    await client.connect(transport);
    return await callSequence(call);
  } finally {
    await client.close();
  }
}

async function fixture(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'devaiaye-release085-'));
  t.after(() => rm(directory, {recursive:true, force:true}));
  return directory;
}

test('dotted step IDs, paused revisions, and revision-bound export share one checkpoint', async t => {
  const directory = await fixture(t);
  const checkpoint = path.join(directory, 'checkpoint');
  const plan = {preset:'read', source:'fixture', steps:[
    {id:'group.one', kind:'read', method:'sample'},
    {id:'group.two', kind:'read', method:'sample'},
  ]};
  let runs = 0;
  const adapter = {methods:{sample:'read'}, async execute() {
    if (++runs === 1) await requestBatchControl(checkpoint, {action:'pause'});
    return {fixture:runs};
  }};
  await runBatch(plan, {directory:checkpoint, adapter});
  const paused = await readWorkflowRun084({directory:checkpoint, limit:1});
  assert.equal(paused.state, 'paused');
  assert.equal(paused.steps[0].id, 'group.one');
  assert.equal((await readWorkflowRun084({directory:checkpoint, revision:paused.revision, offset:1})).steps[0].id, 'group.two');
  assert.equal((await readWorkflowRun084({directory:checkpoint, revision:paused.revision, waitMs:10})).waitOutcome, 'deadline');
  const pending = readWorkflowRun084({directory:checkpoint, revision:paused.revision, waitMs:3000});
  await runBatch(plan, {directory:checkpoint, adapter, resume:true});
  const completed = await pending;
  assert.equal(completed.state, 'completed');
  assert.equal(completed.continuity, 'snapshot-changed');
  assert.equal(runs, 2);
  assert.equal((await readWorkflowRun084({directory:checkpoint, revision:completed.revision, waitMs:3000})).waitOutcome, 'completed');
  assert.equal((await readWorkflowRun084({directory:checkpoint, revision:paused.revision, offset:1})).nextOffset, 0);

  const input = path.join(directory, 'evidence.txt');
  const output = path.join(directory, 'replay');
  await writeFile(input, 'fixture evidence');
  const args = {directory:checkpoint, outputDirectory:output, artifacts:[{id:'proof', path:input, kind:'text', stepId:'group.one'}]};
  await assert.rejects(exportWorkflowReplay084({...args, expectedRevision:paused.revision}), {code:'WORKFLOW_REVISION_CHANGED'});
  await assert.rejects(access(output), {code:'ENOENT'});
  await exportWorkflowReplay084({...args, expectedRevision:completed.revision});
  const manifest = JSON.parse(await readFile(path.join(output,'manifest.json'),'utf8'));
  assert.deepEqual(manifest.metadata.workflowReplay.links, [{stepId:'group.one', artifactId:'proof'}]);
  assert.equal(manifest.metadata.workflowReplay.run.revision, completed.revision);
  assert.equal((await verifyEvidenceBundle({directory:output})).manifestIntegrity.listedFileBytes, 'matched');
  const command = fileURLToPath(new URL('../bin/devaiaye.mjs',import.meta.url));
  const requestFile = path.join(directory,'read.json');
  await writeFile(requestFile,JSON.stringify({directory:checkpoint}));
  const {stdout}=await promisify(execFile)(process.execPath,[command,'parity','readWorkflowRun084','--request-file',requestFile]);
  assert.equal(JSON.parse(stdout).result.steps[0].id,'group.one');
  await withMcp(async call=>{
    const shown=await call('devaiaye_artifact',{method:'readWorkflowRun084',request:{directory:checkpoint}});
    assert.equal(shown.steps[0].id,'group.one');
    const mcpOut=path.join(directory,'mcp-replay');
    await call('devaiaye_artifact',{method:'exportWorkflowReplay084',request:{...args,outputDirectory:mcpOut,expectedRevision:shown.revision}});
    assert.equal((await verifyEvidenceBundle({directory:mcpOut})).manifestIntegrity.listedFileBytes,'matched');
  });
});

test('the disposable catalogue returns copies, and visual discovery points to the same guide', async () => {
  const copy = listDisposableScenarios084();
  copy.scenarios.push('invented');
  copy.engines.push('invented');
  copy.modes.push('invented');
  const contract = describeParityContract('local.runDisposableScenario084').inputSchema;
  for (const [key,options] of [['scenario',{scenario:'invented'}],['engine',{engine:'invented'}],['mode',{mode:'invented'}]]) {
    assert.equal(contract.properties[key].enum.includes('invented'),false);
    await assert.rejects(startDisposableScenario084({scenario:'kanban',disposable:true,...options}, {load:()=>assert.fail('fixture accepted')}), /Select a fixed fixture/);
  }
  assert.deepEqual(listDisposableScenarios084().scenarios,['kanban','canvas','booking']);
  const id = 'browser.captureParityVisual';
  assert.equal(describeParityContract(id).guide, describeCatalogue({id}).item.guide);
  assert.equal(describeCatalogue({id}).item.guide,'docs/CUA_INSPIRED084.md');
});

test('a rejected watch close leaves the download usable and a lost close is reconciled', async () => {
  const handle = {kind:'page-download',tabId:2,subscription:{id:'fixture'},cursor:0,
    expiresAt:Date.now()+10000,items:{},observationLost:false};
  const client = {...downloadMethods,
    closeWatch:async()=>{ throw Object.assign(Error('rejected'), {dispatch:'not-attempted',effectUnknown:false}); },
    readWatch:async()=>({closed:false,reset:false,entries:[],cursor:0,dropped:0,tabId:2})};
  await assert.rejects(client.closeDownload(handle), /rejected/);
  assert.equal((await client.downloadStatus(handle)).observation.closed,false);
  client.closeWatch = async()=>{ throw Object.assign(Error('transport timeout'), {effectUnknown:true}); };
  await assert.rejects(client.closeDownload(handle), /transport timeout/);
  assert.equal(handle.closeUnconfirmed,true);
  assert.equal((await client.downloadStatus(handle)).state,'waiting');
  assert.equal(handle.closeUnconfirmed,undefined);
  client.closeWatch = async()=>({closed:true,reset:false});
  await client.closeDownload(handle);
  assert.equal(handle.closed,true);
});

test('map observations bind their values to the route sampled in the browser', async () => {
  const a = 'https://example.test/a', b = 'https://example.test/b';
  const fields = {layer:{status:'observed',value:'fixture'}};
  let sample = {urlBefore:a,urlAfter:a,fields};
  const client = {leases:new Map([[1,{}]]), identity:async()=>({url:a,document:'one'}),
    targetCode:async()=>'', run:async()=>sample};
  const q = {fields:{layer:{selector:'#layer',read:'text'}}};
  assert.equal((await map053Methods.map053State.call(client,1,q)).fields.layer.value,'fixture');
  for (const routes of [[b,b],[a,b]]) {
    sample = {...sample,urlBefore:routes[0],urlAfter:routes[1]};
    await assert.rejects(map053Methods.map053State.call(client,1,q), {code:'MAP_SOURCE_CHANGED'});
  }
});

function traversalFixture(withEvidence) {
  let dispatched = 0, selected = 1, rendered = 1, end = false;
  const query = {q:'fixture'};
  const client = {session:'fixture', leases:new Map([[1,{connectionDocument:'connection'}]]),
    effectIdentity:async()=>({document:'provider-document',url:'https://example.test/results'}),
    async readBatch() {
      const items = [[{id:rendered,text:selected===1?'initial':'updated'}],[query],[{page:selected}]];
      if(withEvidence)items.push([{page:rendered}]);
      items.push(end?[{active:true}]:[]);
      return {results:items.map(rows=>({result:{rows}}))};
    },
    async effect(_id,_args,_guard,preflight) {
      assert.equal(preflight.effectDocument,'provider-document');
      dispatched++;
      selected=2;
      end=true;
    }};
  const recipe={revision:1,scope:'fixture',schema:{},queryIdentity:query,keyField:'id',
    extract:{},queryRecipe:{},cursorRecipe:{},...(withEvidence?{renderedCursorRecipe:{}}:{}),
    exhaustedSelector:'.end',advance:{type:'dom-click',selector:'.next'}};
  return {recipe,client,dispatches:()=>dispatched,completeRender:()=>{rendered=2;}};
}

for(const withEvidence of [false,true]){
  test(`a cursor and terminal marker cannot prove rendering, evidence configured: ${withEvidence}`, async t=>{
    const root=await fixture(t), checkpointPath=path.join(root,'checkpoint.json');
    const f=traversalFixture(withEvidence);
    const run=(resume,recipe=f.recipe)=>traversalMethods.traverse.call(f.client,1,{recipe,checkpointPath,resume,
      budgets:{maxPages:8,maxRecords:8,maxTimeMs:15000,waitMs:40,pollMs:2}});
    const waiting=await run(false);
    assert.equal(waiting.status,'no-progress');
    assert.equal(waiting.records,1);
    assert.equal(waiting.pages,1);
    assert.ok(waiting.pendingOperationId);
    f.completeRender();
    const resumed=await run(true);
    assert.equal(resumed.status,withEvidence?'exhausted':'no-progress');
    assert.equal(resumed.records,withEvidence?2:1);
    assert.equal(f.dispatches(),1);
    if(!withEvidence){
      const snapshot=await readFile(checkpointPath,'utf8');
      await assert.rejects(run(true,{...f.recipe,renderedCursorRecipe:{}}),{
        code:'TRAVERSAL_RECIPE_CHANGED',diagnostic:{reason:'checkpoint-recipe-mismatch',checkpointPreserved:true,
          next:'Resume with the original recipe. Resolve any pending advance independently before starting a new checkpoint with a changed recipe.'}
      });
      assert.equal(await readFile(checkpointPath,'utf8'),snapshot);
      assert.equal(f.dispatches(),1);
    }
  });
}

test('retained reads fit UTF-8 JSON delivery without retaining another result', async()=>{
  let now=1;
  const store=createResultDelivery({ttlMs:10,now:()=>now});
  const source=JSON.stringify({sample:'😀\"\\'.repeat(500)});
  const receipt=JSON.parse(store.retain(JSON.parse(source)).content[0].text);
  const policy={maxInlineBytes:500};
  let offset=0,recovered='';
  while(offset!==null){
    const page=await store.request({handle:receipt.handle,offset});
    const delivered=store.deliver(page,policy,{retainedRequest:true});
    assert.equal(delivered.isError,undefined);
    assert.ok(Buffer.byteLength(delivered.content[0].text)<=500);
    const value=JSON.parse(delivered.content[0].text);
    assert.equal(value.handle,receipt.handle);
    assert.notEqual(value.nextOffset,offset);
    recovered+=value.text;
    offset=value.nextOffset;
  }
  assert.equal(recovered,source);
  assert.equal(store.usage().entries,1);
  const impossible=store.deliver(await store.request({handle:receipt.handle}),{maxInlineBytes:1},{retainedRequest:true});
  const fallback=JSON.parse(impossible.content[0].text);
  assert.equal(fallback.handle,receipt.handle);
  assert.ok(fallback.minimumInlineBytes>1);
  assert.equal(store.usage().entries,1);
  now+=11;
  await assert.rejects(store.request({handle:receipt.handle}),/expired/);
  assert.equal(store.usage().entries,0);
});

test('MCP retained result read and release do not create nested handles', () =>
  withMcp(async call=>{
    const retained=await call('devaiaye_catalog',{full:true,delivery:{maxInlineBytes:1024}});
    assert.equal(retained.state,'result-retained');
    const page=await call('devaiaye_result',{handle:retained.handle,delivery:{maxInlineBytes:1024}});
    assert.equal(page.state,'result-part');
    assert.ok(page.nextOffset>0);
    const select=await call('devaiaye_result',{handle:retained.handle,mode:'select',query:{path:['items'],limit:6},delivery:{maxInlineBytes:256}});
    assert.equal(select.reason,'retained-result-inline-budget');
    assert.equal(select.handle,retained.handle);
    assert.equal((await call('devaiaye_result',{mode:'stats'})).response.entries,1);
    const release=await call('devaiaye_result',{handle:retained.handle,mode:'release',delivery:{maxInlineBytes:2}});
    assert.equal(release.sourceState,'released');
    assert.equal((await call('devaiaye_result',{mode:'stats'})).response.entries,0);
  }));
