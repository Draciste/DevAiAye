import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {pathToFileURL,fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
const root=new URL('../',import.meta.url),req=createRequire(new URL('../runtime/package.json',import.meta.url));
test('actual CLI accepts precise qualified catalogue IDs for schema lookup',()=>{for(const id of ['browser.readPage','local.assessExtractionCoverage']){const r=spawnSync(process.execPath,[fileURLToPath(new URL('tools/devaiaye.mjs',root)),'schema',id],{encoding:'utf8',windowsHide:true,timeout:10000});assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).result.id,id);}});
test('actual stdio MCP returns qualified contracts and rejects missing or misplaced action arguments before effects',async()=>{
 const {Client}=req('@modelcontextprotocol/sdk/client/index.js'),{StdioClientTransport}=req('@modelcontextprotocol/sdk/client/stdio.js');
 const code=`import {BrowserAccess} from ${JSON.stringify(new URL('tools/browser-access.mjs',root).href)};let effects=0;BrowserAccess.prototype.attach=async function(){this.attachAttempt077={state:"ready"};return {attached:true};};BrowserAccess.prototype.detach=async()=>({detached:true});BrowserAccess.prototype.open=async()=>({effects:++effects});BrowserAccess.prototype.discover=async()=>({effects});await import(${JSON.stringify(new URL('tools/devaiaye-mcp.mjs',root).href)});`;
 const client=new Client({name:'catalog085',version:'1'},{capabilities:{}}),transport=new StdioClientTransport({command:process.execPath,args:['--input-type=module','--eval',code],stderr:'pipe'});const call=(name,args)=>client.callTool({name,arguments:args}),value=r=>JSON.parse(r.content[0].text);try{await client.connect(transport);
 const schema=(await client.listTools()).tools.find(tool=>tool.name==='devaiaye_browser').inputSchema;
 const ajv=new (req('ajv'))({strict:false});
 const validate=ajv.compile(schema);
 for(const action of ['attach','open','dev','closeOwned','detach','claim','tabs']){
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
 assert.deepEqual(value(r).mcp.exampleArguments,{session:'session-id',action:'dev',tabId:1,request:{method:'readPage'}});
 const open=value(await call('devaiaye_catalog',{id:'browser.open',minimal:true})).item.invoke.mcp;
 assert.ok(open.optionalWrapperFields.includes('navigationTimeoutMs'));assert.ok(!open.optionalWrapperFields.includes('timeoutMs'));
 await call('devaiaye_browser',{session:'audit085',action:'attach'});
 for(const a of [{action:'open'},{action:'open',url:'https://example.test/',timeoutMs:1500},{action:'claim'},{action:'closeOwned'},{action:'dev'},{action:'tabs',url:'https://example.test/'}]){r=await call('devaiaye_browser',{session:'audit085',...a});assert.equal(r.isError,true);assert.equal(value(r).code,'INVALID_MCP_INPUT');assert.equal(value(r).effectUnknown,false);}
 r=await call('devaiaye_browser',{session:'audit085',action:'tabs'});assert.equal(value(r).effects,0);r=await call('devaiaye_browser',{session:'audit085',action:'open',url:'https://example.test/'});assert.equal(value(r).effects,1);
 }finally{await client.close();}
});

test('actual stdio MCP exposes and enforces the actOn baseline gate before input',async()=>{
 const {Client}=req('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport}=req('@modelcontextprotocol/sdk/client/stdio.js');
 const code=`
  import {BrowserAccess} from ${JSON.stringify(new URL('tools/browser-access.mjs',root).href)};
  let clicks=0,focus=0,changed=false;
  BrowserAccess.prototype.attach=async function(){
   this.attachAttempt077={state:'ready'};
   this.leases.set(7,{connectionDocument:'fixture'});
   return {attached:true};
  };
  BrowserAccess.prototype.detach=async()=>({detached:true});
  BrowserAccess.prototype.discover=async()=>({clicks,focus});
  const source={document:'pw-document:12345678-1234-1234-1234-123456789012:1',url:'https://fixture.test/form'};
  BrowserAccess.prototype.preflight=async()=>({source,count:1,candidates:[{visible:true,enabled:true}]});
  const target={
   bringToFront:async()=>{focus++;},
   locator:selector=>({
    count:async()=>{if(selector==='#unknown')throw Error('Fixture observation unavailable');
     return Number(selector==='#control'||selector==='#already'||selector==='#changed'&&changed);},
    evaluate:async()=>({matched:true,complete:true}),
    click:async()=>{clicks++;changed=true;}
   })
  };
  BrowserAccess.prototype.effect=async(_tab,{code},_guard,preflight,{checkActionResult})=>{
   if(preflight.effectDocument!==source.document||preflight.url!==source.url)throw Error('Missing typed action source');
   const result=await new Function('readTrustedTarget','return ('+code+')')(async()=>source)(target);
   checkActionResult(result);
   return {result};
  };
  await import(${JSON.stringify(new URL('tools/devaiaye-mcp.mjs',root).href)});
 `;
 const client=new Client({name:'act-on-baseline-test',version:'1'},{capabilities:{}});
 const transport=new StdioClientTransport({command:process.execPath,args:['--input-type=module','--eval',code],stderr:'pipe'});
 const call=(name,args)=>client.callTool({name,arguments:args});
 const browser=(action,args={})=>call('devaiaye_browser',{session:'baseline-test',action,...args});
 const value=result=>JSON.parse(result.content[0].text);
 const act=(selector,requireUnsatisfiedBaseline)=>browser('dev',{tabId:7,request:{method:'actOn',options:{
  kind:'click',selector:'#control',postcondition:{selector},requireUnsatisfiedBaseline,
  focusTarget:true,acknowledgeFocusChange:true,postconditionTimeoutMs:1
 }}});
 try{
  await client.connect(transport);
  const contract=value(await call('devaiaye_schema',{method:'browser.actOn'}));
  assert.equal(contract.inputSchema.properties.requireUnsatisfiedBaseline.type,'boolean');
  await browser('attach');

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
  const read=error.sameTabRead;
  assert.equal(read.tabId,7);
  assert.equal(read.operation,'read-only');
  assert.equal(read.inspectNearby.method,'browser.readPage');
  assert.equal(read.inspectNearby.optionsHint.maxChars,1000);
  assert.equal(read.inspectGeometry.method,'browser.preflight');
  assert.doesNotMatch(JSON.stringify(read),/#control|#different-ui/);
  assert.deepEqual(value(await browser('tabs')),{clicks:3,focus:3});
 }finally{await client.close();}
});
