import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';import {statSync} from 'node:fs';
const root=new URL('../',import.meta.url),req=createRequire(new URL('../runtime/package.json',import.meta.url));
test('CLI, root package and runtime bundle carry the release version',()=>{
 const release=req('../RELEASE.json'),bundle=req('./package.json'),lock=req('./package-lock.json');
 assert.match(release.version,/^\d+\.\d+\.\d+$/);
 for(const metadata of [req('../package.json'),bundle,lock,lock.packages['']])assert.equal(metadata.version,release.version);
 for(const flag of ['version','--version']){
  const cli=spawnSync(process.execPath,[fileURLToPath(new URL('bin/devaiaye.mjs',root)),flag],{encoding:'utf8',windowsHide:true,timeout:10000});
  assert.equal(cli.status,0,cli.stderr);
  assert.equal(JSON.parse(cli.stdout).version,release.version);
 }
});
test('actual CLI accepts precise qualified catalogue IDs for schema lookup',()=>{for(const id of ['browser.readPage','local.assessExtractionCoverage']){const r=spawnSync(process.execPath,[fileURLToPath(new URL('tools/devaiaye.mjs',root)),'schema',id],{encoding:'utf8',windowsHide:true,timeout:10000});assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).result.id,id);}});
test('CLI fuzzy suggestions stay on the selected MCP surface',()=>{
 const r=spawnSync(process.execPath,[fileURLToPath(new URL('bin/devaiaye.mjs',root)),
  'catalog','--surface','mcp','--query','openDOMWatch readPage fixturemissingword'],
 {encoding:'utf8',windowsHide:true,timeout:10000});
 assert.equal(r.status,0,r.stderr);
 const page=JSON.parse(r.stdout).result;
 assert.equal(page.matched,0);
 assert.ok(page.suggestions.some(({id})=>id==='browser.readPage'));
 assert.ok(page.suggestions.every(({id})=>id!=='browser.openDOMWatch'));
});
test('expanded developer help names usable guides in the release',()=>{
 const r=spawnSync(process.execPath,[fileURLToPath(new URL('bin/devaiaye.mjs',root)),'dev','--help','--full'],{encoding:'utf8',windowsHide:true,timeout:10000});
 assert.equal(r.status,0,r.stderr);
 const guides=JSON.parse(r.stdout).guide.split(';').map(name=>name.trim());
 assert.ok(guides.length>1);
 for(const guide of guides)assert.ok(statSync(new URL(guide,root)).isFile(),guide);
});
test('actual stdio MCP returns qualified contracts and rejects missing or misplaced action arguments before effects',async()=>{
 const {Client}=req('@modelcontextprotocol/sdk/client/index.js'),{StdioClientTransport}=req('@modelcontextprotocol/sdk/client/stdio.js');
 const fixture=fileURLToPath(new URL('./fixtures/catalog-mcp-fixture.mjs',import.meta.url));
 const client=new Client({name:'catalog085',version:'1'},{capabilities:{}}),transport=new StdioClientTransport({env:{DEVAIAYE_MCP_SDK:process.env.DEVAIAYE_MCP_SDK??'1',DEVAIAYE_UPDATE_MODE:'manual'},command:process.execPath,args:[fixture],stderr:'pipe'});const call=(name,args)=>client.callTool({name,arguments:args}),value=r=>JSON.parse(r.content[0].text);try{await client.connect(transport);
 assert.equal(client.getServerVersion()?.version,req('../RELEASE.json').version);
 const schema=(await client.listTools()).tools.find(tool=>tool.name==='devaiaye_browser').inputSchema;
 const ajv=new (req('ajv'))({strict:false});
 const validate=ajv.compile(schema);
 for(const action of ['attach','open','dev','closeOwned','release','detach','claim','tabs','sessionStatus']){
  const contract=value(await call('devaiaye_schema',{method:'browser.'+action}));
  assert.equal(contract.mcp.action,action);
  assert.equal(validate(contract.mcp.exampleArguments),true,JSON.stringify(validate.errors));
  if(action==='attach')assert.equal(contract.schemaArgument,'options');
  else {
   assert.equal(contract.schemaArgument,'arguments');
   assert.equal(ajv.compile(contract.inputSchema)(contract.mcp.exampleArguments),true);
  }
 }
 let r=await call('devaiaye_schema',{method:'browser.readPage'});
 assert.equal(r.isError,undefined);assert.equal(value(r).id,'browser.readPage');
 assert.deepEqual(value(r).mcp.exampleArguments,{session:'session-id',action:'dev',tabId:1,
  request:{method:'readPage',options:{selector:'main',collectControls:false,urlMode:'path'}}});
 const partial=value(await call('devaiaye_catalog',{query:'openDOMWatch readPage fixturemissingword',surface:'mcp'}));
 assert.equal(partial.matched,0);
 assert.ok(partial.suggestions.some(({id})=>id==='browser.readPage'));
 for(const {id} of partial.suggestions){
  const row=value(await call('devaiaye_catalog',{id,minimal:true})).item;
  assert.ok(row.invoke.mcp);
 }
 const open=value(await call('devaiaye_catalog',{id:'browser.open',minimal:true})).item.invoke.mcp;
 assert.ok(open.optionalWrapperFields.includes('navigationTimeoutMs'));assert.ok(!open.optionalWrapperFields.includes('timeoutMs'));
 assert.ok(open.optionalWrapperFields.includes('background'));
 assert.equal(validate({session:'audit085',action:'open',url:'https://example.test/',background:true}),true);
 assert.equal(validate({session:'audit085',action:'open',url:'https://example.test/',background:true,progressive:true}),false);
 await call('devaiaye_browser',{session:'audit085',action:'attach'});
 const status=value(await call('devaiaye_catalog',{id:'browser.sessionStatus',minimal:true})).item;
 assert.equal(status.invoke.mcp.action,'sessionStatus');
 const idle=value(await call('devaiaye_browser',{session:'audit085',action:'sessionStatus'}));
 assert.equal(idle.state,'idle');
 assert.match(idle.concurrency,/One ordinary operation per named session/);
 assert.equal(idle.attachment.consentPrompt,'unverified');
 assert.equal(idle.lastOperation.action,'attach');
 assert.match(idle.lastOperation.id,/^[a-f0-9-]{36}$/);
 assert.equal(idle.lastOperation.admission,'automatic-requested');
 assert.equal(validate({session:'audit085',action:'closeOwned',tabId:1,controlTabIndex:0}),true);
 assert.equal(validate({session:'audit085',action:'detach',controlTabIndex:0}),false);
 assert.equal(value(await call('devaiaye_browser',{session:'never-attached',action:'sessionStatus'})).state,'unattached');
 for(const [method,field] of [['observeRetained082','selector'],['snapshotRevision074','selector'],['inspectPageSafety','scope']]){
  const typed=value(await call('devaiaye_schema',{method:'browser.'+method}));
  const valid=ajv.compile(typed.inputSchema);
  assert.equal(valid({[field]:' \t'}),false);
  assert.equal(valid({[field]:''}),false);
  assert.equal(valid({[field]:'#example'}),true);
  assert.equal(valid({}),true);
  if(method==='snapshotRevision074')assert.equal(valid({selector:null}),true);
 }
 const continuation=value(await call('devaiaye_schema',{method:'browser.continueContent'})).mcp;
 assert.ok(continuation.requiredRequestFields.includes('handle'));
 assert.match(continuation.exampleBindings['request.handle'],/continuation\.handle/);
 const example=continuation.exampleArguments;
 assert.equal(example.request.handle.tabId,example.tabId);
 const observed=value(await call('devaiaye_browser',{session:'audit085',action:'dev',tabId:example.tabId,request:{method:'observeContent'}}));
 example.session='audit085';
 example.request.handle=observed.continuation.handle;
 const continued=await call(continuation.tool,example);
 assert.equal(continued.isError,undefined);
 assert.equal(value(continued).state,'observed');
 for(const a of [{action:'open'},{action:'open',url:'https://example.test/',timeoutMs:1500},{action:'claim'},{action:'closeOwned'},{action:'dev'},{action:'tabs',url:'https://example.test/'}]){r=await call('devaiaye_browser',{session:'audit085',...a});assert.equal(r.isError,true);assert.equal(value(r).code,'INVALID_MCP_INPUT');assert.equal(value(r).effectUnknown,false);}
 r=await call('devaiaye_browser',{session:'audit085',action:'tabs'});assert.equal(value(r).effects,0);r=await call('devaiaye_browser',{session:'audit085',action:'open',url:'https://example.test/'});assert.equal(value(r).effects,1);
 const browser=(session,action,options={})=>call('devaiaye_browser',{session,action,...options});
 await browser('audit085-other','attach');
 const held=browser('audit085','open',{url:'https://example.test/held',background:true});
 try{
  let busy;
  for(let poll=0;poll<30;poll++){
   busy=value(await browser('audit085','sessionStatus'));
   if(busy.state==='busy')break;
   await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.equal(busy.state,'busy');
  assert.equal(busy.operation.action,'open');
  const overlap=value(await browser('audit085','closeOwned',{tabId:1}));
  assert.equal(overlap.code,'SESSION_BUSY');
  assert.equal(overlap.effectUnknown,false);
  assert.equal(overlap.blockingOperation.id,busy.operation.id);
  assert.equal(value(await browser('audit085-other','tabs')).effects,1);
  assert.equal(value(await held).background,true);
  assert.equal(value(await browser('audit085','sessionStatus')).state,'idle');
 }finally{await browser('audit085-other','tabs');await held;}
 for(const method of ['readProductOffer','map053State','readFrame050']){
  const typed=value(await call('devaiaye_schema',{method:'browser.'+method}));
  if(method==='readFrame050'){
   assert.equal(typed.mcp.exampleKind,'request-template');
   assert.ok(typed.mcp.requiredOptions.includes('target'));
  }else{
   assert.equal(typed.mcp.exampleKind,'example-with-target-placeholders');
   assert.equal(ajv.compile(typed.inputSchema)(typed.mcp.exampleArguments.request.options),true);
  }
 }
 for(const [query,id] of [['beforeunload?','browser.closeOwned'],['compare screenshots','local.compareVisual']]){
  assert.ok(value(await call('devaiaye_catalog',{query})).items.some(item=>item.id===id),query);
 }
 const modal=(action,args={})=>call('devaiaye_browser',{session:'modal-recovery',action,...args});
 await modal('attach');
 assert.equal(value(await modal('detach')).complete,false);
 assert.equal(value(await modal('sessionStatus')).state,'idle');
 const closeDialog={ref:'ecff2364-495f-48e5-aa0a-936e43dcffe0',decision:'keep'};
 assert.equal(value(await modal('closeOwned',{tabId:1,closeDialog:{...closeDialog,decision:'maybe'}})).code,'INVALID_MCP_INPUT');
 assert.deepEqual(value(await modal('closeOwned',{tabId:1,closeDialog})),{tabId:1,options:{verifyAbsent:false,closeDialog}});
 assert.equal(value(await modal('detach')).complete,true);
 assert.equal(value(await modal('sessionStatus')).state,'unattached');
 }finally{await client.close();}
});

test('actual stdio MCP exposes and enforces the actOn baseline gate before input',async()=>{
 const {Client}=req('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport}=req('@modelcontextprotocol/sdk/client/stdio.js');
 const {projectPostconditionReason}=await import('../tools/error-redaction.mjs');
 for(const unknown of ['provider supplied text','__proto__',null,{toString(){throw Error('must not coerce');}}])
  assert.equal(projectPostconditionReason(unknown,'undetermined'),'undetermined');
 const fixture=fileURLToPath(new URL('./fixtures/act-on-mcp-fixture.mjs',import.meta.url));
 const client=new Client({name:'act-on-baseline-test',version:'1'},{capabilities:{}});
 const transport=new StdioClientTransport({env:{DEVAIAYE_MCP_SDK:process.env.DEVAIAYE_MCP_SDK??'1',DEVAIAYE_UPDATE_MODE:'manual'},command:process.execPath,args:[fixture],stderr:'pipe'});
 const call=(name,args)=>client.callTool({name,arguments:args});
 const browser=(action,args={})=>call('devaiaye_browser',{session:'baseline-test',action,...args});
 const value=result=>JSON.parse(result.content[0].text);
 const act=(selector,requireUnsatisfiedBaseline,stabilityMs)=>browser('dev',{tabId:7,request:{method:'actOn',options:{
  kind:'click',selector:'#control',postcondition:{selector},requireUnsatisfiedBaseline,stabilityMs,
  focusTarget:true,acknowledgeFocusChange:true,postconditionTimeoutMs:500
 }}});
 try{
  await client.connect(transport);
  const contract=value(await call('devaiaye_schema',{method:'browser.actOn'}));
  assert.equal(contract.inputSchema.properties.requireUnsatisfiedBaseline.type,'boolean');
  await browser('attach');

  const nested=await browser('dev',{tabId:7,request:{method:'actOn',options:{
   kind:'click',target:{role:'button',exact:'secret-value'},postcondition:{selector:'#confirmation'}
  }}});
  assert.equal(nested.isError,true);
  const mismatch=value(nested);
  assert.equal(mismatch.dispatch,'not-attempted');
  assert.equal(mismatch.code,'INVALID_AUDIT078_INPUT');
  const unknown=mismatch.validationErrors.find(row=>row.field==='exact');
  assert.equal(unknown.instancePath,'/target');
  assert.ok(unknown.allowedFields.includes('role'));
  assert.doesNotMatch(JSON.stringify(mismatch),/secret-value/);
  const invalid=await act('#already','true');
  assert.equal(invalid.isError,true);
  assert.equal(value(invalid).code,'INVALID_AUDIT078_INPUT');
  assert.equal(value(invalid).dispatch,'not-attempted');
  for(const [selector,reason,baseline] of [['#already','already-satisfied',true],['#unknown','baseline-unknown',null]]){
   const refused=await act(selector,true);
   assert.equal(refused.isError,true);
   const error=value(refused);
   assert.equal(error.code,'ACTION_BASELINE_GATE');
   assert.equal(error.dispatch,'not-attempted');
   assert.equal(error.effectUnknown,false);
   assert.deepEqual(error.postconditionCheck,{reason,baselineSatisfied:baseline,mode:'state'});
   assert.equal(error.sameTabRead,undefined);
  }
  assert.deepEqual(value(await browser('tabs')),{clicks:0,focus:0});

  const admitted=value(await act('#changed',true));
  assert.equal(admitted.result.verified,true);
  assert.equal(admitted.result.observedTransition,true);
  assert.equal(value(await act('#already',false)).result.verified,true);

  const failed=await act('#different-ui',true);
  assert.equal(failed.isError,true);
  const error=value(failed);
  assert.equal(error.code,'ACTION_POSTCONDITION_NOT_OBSERVED');
  assert.equal(error.dispatch,'completed');
  assert.equal(error.postconditionCheck.reason,'selector-not-found');
  const read=error.sameTabRead;
  assert.equal(read.tabId,7);
  assert.equal(read.operation,'read-only');
  assert.equal(read.inspectNearby.method,'browser.readPage');
  assert.equal(read.inspectNearby.optionsHint.maxChars,1000);
  assert.equal(read.inspectGeometry.method,'browser.preflight');
  assert.doesNotMatch(JSON.stringify(read),/#control|#different-ui/);
  assert.deepEqual(value(await browser('tabs')),{clicks:3,focus:3});
  for(const [selector,stability,reason] of [
   ['#late',undefined,'observation-after-deadline'],
   ['#transient',200,'stability-window-incomplete']
  ]){
   const response=await act(selector,true,stability);
   assert.equal(response.isError,true);
   const item=value(response);
   assert.equal(item.code,'ACTION_POSTCONDITION_NOT_OBSERVED');
   assert.equal(item.dispatch,'completed');
   assert.deepEqual(item.postconditionCheck,{reason,baselineSatisfied:false,mode:'state',
    complete:true,matched:true,baselineReason:'selector-not-found',observedAfterMs:stability?400:500,
    ...(stability?{stabilityIncomplete:true}:{late:true})});
   assert.equal(item.sameTabRead.operation,'read-only');
   assert.equal(item.sameTabRead.inspectNearby,undefined);
   assert.equal(item.outcome.replay,'reconcile-first');
   if(stability)assert.match(item.sameTabRead.next,/stability window/);
  }
  assert.deepEqual(value(await browser('tabs')),{clicks:5,focus:5});
  const reasons=['opaque-overlay','same-ink-and-background','negligible-opacity','clip-path-unverified',
   'mask-unverified','generated-text-unverified','label-conflict','list-style-unverified','busy-indicator',
   'embedded-value-unverified','visual-text-unverified','generated-marker-unverified','label-budget','paint-depth'];
  for(const reason of [...reasons,'DO-NOT-RELAY','mismatch']){
   const response=await act('#sample-'+reason,false);
   const item=value(response);
   const complete=reason==='mismatch';
   assert.equal(item.dispatch,'completed');
   assert.equal(item.postconditionCheck.reason,complete?'text-not-matched':reason==='DO-NOT-RELAY'?'visible-text-incomplete':reason);
   assert.equal(item.postconditionCheck.complete,complete);
   assert.equal(item.postconditionCheck.matched,complete?false:null);
   assert.doesNotMatch(JSON.stringify(item),/DO-NOT-RELAY/);
  }
  assert.deepEqual(value(await browser('tabs')),{clicks:21,focus:21});
 }finally{await client.close();}
});
