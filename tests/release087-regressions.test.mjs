import test from 'node:test';
import assert from 'node:assert/strict';
import {closeHttpFixture} from './fixtures/close-http-server.mjs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,realpath,rm,writeFile,symlink,unlink,rmdir,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {adoption061Methods,compareSiteAudits} from '../tools/browser-adoption061.mjs';
import {cleanCliError} from '../tools/cli-output.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {observedRuntime} from '../tools/observed-runtime.mjs';
import {localArtifactDispatch} from '../tools/local-dispatch.mjs';
import {closeAllTraceViewers} from '../tools/local-trace-viewer.mjs';
import {diagnosticsMethods,projectDiagnosticsCleanup} from '../tools/browser-diagnostics.mjs';
import {inspectMediaArtifact} from '../tools/media-artifacts.mjs';
import {readArtifact,writeArtifact} from '../tools/local-artifacts.mjs';
import {exportMethods} from '../tools/browser-exports.mjs';
import {parityBrowserMethods} from '../tools/browser-parity-artifacts.mjs';
import {workflowMethods} from '../tools/browser-workflow.mjs';
import {temporal084Methods} from '../tools/browser-temporal084.mjs';
import {dispatchDeveloperFeature} from '../tools/developer-features.mjs';
import {expansionWorkflow062Methods} from '../tools/workflow-expansion062.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const {ZipWriter,Uint8ArrayWriter,TextReader}=require('@zip.js/zip.js');
async function traceZip(file,text){
 const zip=new ZipWriter(new Uint8ArrayWriter(),{useWebWorkers:false});
 await zip.add('trace.trace',new TextReader(text));
 const bytes=await zip.close();
 await writeFile(file,bytes);
 return Buffer.from(bytes);
}
const digest=value=>createHash('sha256').update(value).digest('hex');
async function temp(t){
 const root=await mkdtemp(path.join(await realpath(tmpdir()),'devaiaye-087-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 return root;
}
const listener=()=>{const listeners=new Set();return {addListener:f=>listeners.add(f),removeListener:f=>listeners.delete(f),get size(){return listeners.size;}};};

test('artifact and manifest paths share local regular-file policy and still validate the digest',async t=>{
 const root=await temp(t),file=path.join(root,'rows.json'),manifest=file+'.manifest.json';
 const records=[{key:'Ž'}],metadata={kind:'original',source:'fixture',method:'fixture',fidelity:'exact',
  identity:{},schema:{},query:{},capturedAt:'2026-11-29T12:00:00Z',transformations:[]};
 await writeArtifact({path:file,maxBytes:8192,format:'json',records,metadata});
 assert.deepEqual((await readArtifact({path:file,maxBytes:8192})).records,records);
 const linked=path.join(root,'linked');
 await symlink(root,linked,process.platform==='win32'?'junction':'dir');
 t.after(()=>rm(linked,{force:true}).catch(()=>{}));
 await assert.rejects(readArtifact({path:path.join(linked,'rows.json'),maxBytes:8192}),{reason:'linked-input-directory'});
 const manifestBytes=await readFile(manifest);
 await writeFile(file,'[{"key":"B"}]');
 await assert.rejects(readArtifact({path:file,maxBytes:8192}),/integrity mismatch/);
 if(process.platform!=='win32'){
  const real=path.join(root,'original-manifest');
  await writeFile(real,manifestBytes);
  await unlink(manifest);
  await symlink(real,manifest);
  await assert.rejects(readArtifact({path:file,maxBytes:8192}),{reason:'regular-file-required'});
 }
});

test('evidence handoff opens the physical path returned by a write through a directory alias',async t=>{
 const root=await temp(t),alias=path.join(root,'saved-here');
 await symlink(root,alias,process.platform==='win32'?'junction':'dir');
 const request={directory:alias,id:'fixture',source:'audit fixture',identity:{sample:1},value:{text:'Ž🐎'},
  quality:{kind:'observed',method:'fixture',scope:'one record',limits:[]}};
 const saved=await localArtifactDispatch.saveEvidenceHandoff073(request);
 assert.equal(path.dirname(saved.path),root);
 assert.equal(saved.manifestPath,saved.path+'.manifest.json');
 const loaded=await localArtifactDispatch.loadEvidenceHandoff073({
  path:saved.path,expectedSource:request.source,expectedIdentity:request.identity,includeValue:true
 });
 assert.deepEqual(loaded.value,request.value);
 assert.equal(loaded.integrity.sha256,digest(await readFile(saved.path)));
 await assert.rejects(localArtifactDispatch.saveEvidenceHandoff073({...request,value:{text:'other'}}),{code:'EEXIST'});
 assert.equal(digest(await readFile(saved.path)),loaded.integrity.sha256);
 await assert.rejects(localArtifactDispatch.loadEvidenceHandoff073({
  path:path.join(alias,path.basename(saved.path)),expectedSource:request.source,expectedIdentity:request.identity
 }),{reason:'linked-input-directory'});
});

test('read contracts reject unrelated fields at the library and default workflow entry points',async()=>{
 let preparation=0;
 const c={targetCode(){preparation++;},identity(){preparation++;}};
 const invalid={code:'INVALID_AUDIT078_INPUT',effectUnknown:false};
 await assert.rejects(workflowMethods.readPage.call(c,1,{scope:'main'}),invalid);
 await assert.rejects(workflowMethods.preflight.call(c,1,{selector:'main',scope:'main'}),invalid);
 await assert.rejects(workflowMethods.waitForState.call(c,1,{ready:'main',scope:'main'}),invalid);
 await assert.rejects(expansionWorkflow062Methods.observeAfter062.call(c,1,{
  action:{method:'actOn',options:{}},observe:{selector:'main',options:{scope:'main'}}
 }),invalid);
 assert.equal(preparation,0);
});

test('complete captures disclose when output limits become effective',async t=>{
 const root=await temp(t),archive=path.join(root,'snapshot.mhtml');
 const html='Ž🐎',snapshot={documents:[],strings:['Ž🐎']};
 const c={warn(){},cdp(_id,method){return method==='Page.captureSnapshot'?{data:html}:snapshot;}};
 const byteLength=Buffer.byteLength(html);
 await assert.rejects(exportMethods.captureArchive.call(c,1,{output:archive,maxBytes:byteLength-1}),{code:'OBSERVATION_BYTE_LIMIT'});
 await assert.rejects(stat(archive),{code:'ENOENT'});
 const saved=await exportMethods.captureArchive.call(c,1,{output:archive,maxBytes:byteLength});
 assert.equal(saved.resourceBudget.measuredBytes,byteLength);
 assert.equal(await readFile(archive,'utf8'),html);
 const compact=await exportMethods.captureDOM.call(c,1,{maxBytes:1});
 assert.equal(compact.resourceBudget.check,'not-applied-to-summary');
 assert.equal(compact.coverage.serializedBytes,null);
 const serialized=Buffer.byteLength(JSON.stringify(snapshot));
 const full=await exportMethods.captureDOM.call(c,1,{mode:'full',maxBytes:serialized});
 assert.equal(full.coverage.serializedBytes,serialized);
 assert.deepEqual(full.data,snapshot);
 await assert.rejects(exportMethods.captureDOM.call(c,1,{mode:'full',maxBytes:serialized-1}),{code:'OBSERVATION_BYTE_LIMIT'});
});

const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
function traceClient(dir,tracing){
 const world=new Map();
 const welcome={async evaluate(fn,args){
  const key=args.key,previous=globalThis[key];
  if(world.has(key))globalThis[key]=world.get(key);
  try{return await fn(args);}
  finally{
   if(globalThis[key]===undefined)world.delete(key);else world.set(key,globalThis[key]);
   if(previous===undefined)delete globalThis[key];else globalThis[key]=previous;
  }
 }};
 return {dir,session:'trace-test',leases:new Map([[1,{connectionDocument:'fixture-doc'}]]),warn(){},
  targetCode:(_id,body)=>body,run:body=>new AsyncFunction('target','welcome',body)({context:()=>({tracing})},welcome)};
}

test('scoped trace refusal leaves no reservation and is described consistently by the catalogue',async t=>{
 const root=await temp(t);
 const c=new BrowserAccess('trace-refusal',{stateRoot:root});
 c.leases.set(1,{connectionDocument:'fixture'});
 c.pageProviderBinding092=async()=> 'fixture';
 let calls=0;
 c.run=async()=>{calls++;return {started:true};};
 for(let i=0;i<2;i++){
  await assert.rejects(c.startParityActionTrace(1,{acknowledgeCost:true}),
   {code:'PROVIDER_CAPABILITY_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false});
  assert.equal((await c.parityTraceDetachStatus()).state,'none-recorded');
 }
 assert.equal(calls,0);
 for(const name of ['startParityActionTrace','stopParityActionTrace']){
  const row=describeCatalogue({id:'browser.'+name,provider:'playwright-extension-pages',minimal:true}).item;
  assert.equal(row.providerFit.state,'native-route-unavailable');
  assert.equal(row.requiredCapability,'legacy-connection-page');
 }
});

test('trace start releases only its own pre-dispatch reservation and preserves uncertain start evidence',async t=>{
 const root=await temp(t),registry=path.join(root,'parity-action-trace.json');
 const c=traceClient(root,{async start(){}});
 const start=()=>parityBrowserMethods.startParityActionTrace.call(c,1,{acknowledgeCost:true});
 const run=c.run;
 c.run=async()=>{throw Object.assign(Error('Transport declined'),{dispatch:'not-dispatched',effectUnknown:false});};
 await assert.rejects(start(),error=>{
  assert.equal(error.registryCleanup,'removed');
  assert.equal(mcpErrorResult(error).effectUnknown,false);
  assert.equal(mcpErrorResult(error).reconciliation.registryCleanup,'removed');
  return true;
 });
 await assert.rejects(stat(registry),{code:'ENOENT'});
 c.run=async body=>{await run(body);throw Error('Trace acknowledgment lost');};
 let saved;
 await assert.rejects(start(),error=>{
  saved=error.handle;
  assert.equal(error.effectUnknown,true);
  return true;
 });
 const recorded=await readFile(registry,'utf8');
 assert.equal(JSON.parse(recorded).id,saved.id);
 c.run=run;
 await assert.rejects(start(),{code:'EEXIST',effectUnknown:false});
 assert.equal(await readFile(registry,'utf8'),recorded);
 const stopped=await parityBrowserMethods.stopParityActionTrace.call(
  {...c,run:async()=>{throw Object.assign(Error('Stop declined'),{dispatch:'not-dispatched',effectUnknown:false});}},
  saved,{output:path.join(root,'refused.zip'),acknowledgeCost:true}
 ).catch(error=>error);
 assert.equal(stopped.effectUnknown,false);
 assert.equal(stopped.temporaryPath,undefined);
 assert.equal(await readFile(registry,'utf8'),recorded);
 await assert.rejects(stat(path.join(root,'refused.zip')),{code:'ENOENT'});
});

test('trace output limits preserve recovery state and support explicit cleanup after a confirmed stop',async t=>{
 const root=await temp(t),output=path.join(root,'out.zip');
 let stops=0;
 const c=traceClient(root,{async start(){},async stop({path:file}){stops++;await traceZip(file,'trace');}});
 const start=()=>parityBrowserMethods.startParityActionTrace.call(c,1,{acknowledgeCost:true,screenshots:false});
 const stop=(h,options)=>parityBrowserMethods.stopParityActionTrace.call(c,h,{output,acknowledgeCost:true,...options});
 const first=await start();
 await writeFile(output,'existing');
 await assert.rejects(stop(first.handle),{code:'EEXIST',effectUnknown:false});
 assert.equal(stops,0);
 assert.equal(await readFile(output,'utf8'),'existing');
 await unlink(output);
 let retained;
 await assert.rejects(stop(first.handle,{maxBytes:1}),error=>{
  retained=error;
  assert.equal(error.code,'TRACE_OUTPUT_LIMIT');
  assert.equal(mcpErrorResult(error).reconciliation.temporaryPath,error.temporaryPath);
  assert.equal(cleanCliError(error).traceStopped,true);
  return true;
 });
 t.after(async()=>{await unlink(retained.temporaryPath);await rmdir(retained.temporaryDirectory);});
 assert.ok((await stat(retained.temporaryPath)).size>1);
 assert.equal(retained.registryCleanup,'removed');
 const second=await start();
 await assert.rejects(stop(second.handle,{maxBytes:1,retainOversized:false}),
  {code:'TRACE_OUTPUT_LIMIT',traceStopped:true,effectUnknown:false,temporaryCleanup:'removed'});
 await assert.rejects(stat(output),{code:'ENOENT'});
 assert.equal((await parityBrowserMethods.parityTraceDetachStatus.call(c)).state,'none-recorded');
 const third=await start();
 const done=await stop(third.handle);
 assert.equal(done.sha256,digest(await readFile(output)));
 assert.equal(done.temporaryCleanup,'removed');
 assert.equal(stops,3);
});

test('a failed trace stop leaves its ownership and any temporary archive for reconciliation',async t=>{
 const root=await temp(t),output=path.join(root,'out.zip');
 let tmp;
 const c=traceClient(root,{async start(){},async stop({path:file}){
  tmp=file;
  t.after(async()=>{await unlink(tmp);await rmdir(path.dirname(tmp));});
  await traceZip(file,'trace');
  throw Error('Stop completion unavailable');
 }});
 const {handle}=await parityBrowserMethods.startParityActionTrace.call(c,1,{acknowledgeCost:true});
 await assert.rejects(parityBrowserMethods.stopParityActionTrace.call(c,handle,{
  output,acknowledgeCost:true,maxBytes:1,retainOversized:false
 }),error=>{
  assert.equal(error.effectUnknown,true);
  assert.equal(error.traceStopped,false);
  assert.equal(mcpErrorResult(error).reconciliation.temporaryPath,tmp);
  return true;
 });
 assert.ok((await stat(tmp)).isFile());
 assert.equal((await parityBrowserMethods.parityTraceDetachStatus.call(c)).handle.id,handle.id);
 await assert.rejects(stat(output),{code:'ENOENT'});
});

test('returned and saved source-map previews preserve Unicode boundaries',async t=>{
 const root=await temp(t),source=path.join(root,'in.json'),output=path.join(root,'out.json');
 const name='a'.repeat(511)+'🐎';
 await writeFile(source,JSON.stringify({version:3,sources:[name,'a'.repeat(510)+'🐎']}));
 const result=await localArtifactDispatch.analyzeEncodedArtifact({path:source,output,analyze:'source-map'});
 assert.deepEqual(result.analysis.sources.map(v=>[v.name.length,v.nameTruncated]),[[511,true],[512,false]]);
 assert.deepEqual(JSON.parse(await readFile(output,'utf8')).sources,result.analysis.sources);
});

test('automatic CLI and MCP action errors share the bounded preflight projection',()=>{
 const marker='private-fixture-value';
 const url='https://fixture.test/path/'+marker+'?preview='+marker+'#'+marker;
 const error=Object.assign(Error('Action preflight failed'),{code:'ACTION_PREFLIGHT_FAILED',dispatch:'not-attempted',
  preflight:{kind:'preflight',url,source:{url},count:1,truncated:false,candidates:[{index:0,visible:false,label:marker}]}});
 for(const boundary of [cleanCliError,mcpErrorResult]){
  const out=boundary(error);assert.equal(out.preflight.origin,'https://fixture.test');
  assert.deepEqual(out.preflight.candidates,[{index:0,visible:false}]);
  assert.doesNotMatch(JSON.stringify(out),new RegExp(marker));
 }
});

test('claim-bound passive observer rejects old and rewritten handles before CDP body or record access',async()=>{
 const onEvent=listener(),onDetach=listener(),calls=[];
 delete globalThis.__devaiayeObservedV1;
 globalThis.chrome={tabs:{getCurrent:async()=>({id:1})},runtime:{
  getContexts:async()=>[{tabId:1,documentId:'doc'}],sendMessage:async()=>({connections:[{connectedTabIds:[1,2]}]})
 },debugger:{onEvent,onDetach,sendCommand:async(_target,command)=>{calls.push(command);return {frameTree:{frame:{id:'frame',loaderId:'loader'}}};}}};
 const run=(action,claimGeneration,options={})=>observedRuntime({protocol:2,connectionDocument:'doc',action,
  ...(claimGeneration?{tabId:2,claimGeneration}:{}),...options});
 try{
  const old=(await run('observed.open','first')).result.handle;
  assert.equal((await run('observed.read','first',{handle:old})).result.state,'observing');
  const current=(await run('observed.open','second')).result.handle;
  calls.length=0;
  assert.equal((await run('observed.read','second',{handle:old})).result.state,'unavailable');
  const changed={...old,claimGeneration:'second'};
  assert.equal((await run('observed.body','second',{handle:changed})).result.state,'unavailable');
  assert.equal(onEvent.size,1);assert.deepEqual(calls,[]);
  assert.equal((await run('observed.read','second',{handle:current})).result.state,'observing');
 }finally{await run('runtime.close');delete globalThis.chrome;}
 assert.equal(onEvent.size,0);
});

test('actual BrowserAccess re-claim invalidates earlier watcher authority before browser dispatch',async t=>{
 const directory=await temp(t),c=new BrowserAccess('release087-watch',{stateRoot:directory});
 c.info=async()=>({tabIds:[2],connectionDocument:'doc'});
 const current=await c.claim(2);
 const old={id:'fixture',generation:'runtime',connectionDocument:'doc',claimTabId:2,claimGeneration:current.claimGeneration};
 c.run=()=>assert.fail('A stale handle reached dispatch');
 assert.notEqual((await c.claim(2)).claimGeneration,current.claimGeneration);
 assert.equal((await c.readWatch(old)).reason,'stale-claim');
 assert.equal((await c.closeWatch(old)).reset,true);
 assert.equal((await c.readResponses({...old,tabId:2,watchId:old.id})).reason,'stale-claim');
});

test('diagnostics reads, closes and recovery receipts preserve the full watch identity',async()=>{
 const watch={id:'watch',generation:'runtime',connectionDocument:'doc',claimTabId:2,claimGeneration:'opening'};
 const handle={kind:'diagnostics',tabId:2,sources:['network'],watch};
 const seen=[];
 const c={readWatch:async h=>{seen.push(h);return {tabId:2,reset:false,closed:false,entries:[]};},
  closeWatch:async h=>{seen.push(h);return {closed:true,reset:false};}};
 const r=await diagnosticsMethods.readDiagnostics.call(c,handle);
 assert.equal(r.tabBinding,'observed');
 assert.equal((await diagnosticsMethods.closeDiagnostics.call(c,handle)).closed,true);
 assert.deepEqual(seen,[watch,watch,watch]);
 const recovery=projectDiagnosticsCleanup({state:'unconfirmed',stage:'handle-persistence',tabId:2,recoveryHandle:handle});
 assert.deepEqual(recovery.recoveryHandle,handle);
 await assert.rejects(diagnosticsMethods.readDiagnostics.call(c,{...handle,tabId:3}));
});

test('expired media deadline is surfaced before any executable is needed',async t=>{
 const root=await temp(t),file=path.join(root,'input.wav');
 await writeFile(file,'small local fixture');
 let clock=0;
 t.mock.method(performance,'now',()=>{const value=clock;clock+=200;return value;});
 await assert.rejects(inspectMediaArtifact({file,timeoutMs:100}),{code:'MEDIA_TOOL_TIMEOUT'});
});

test('trace viewer route owns one loopback listener and only exposes the selected archive',async t=>{
 const root=await temp(t),trace=path.join(root,'trace.zip'),other=path.join(root,'other.zip');
 const bytes=await traceZip(trace,'test archive bytes');await writeFile(other,'no access to sibling');
 t.after(closeAllTraceViewers);
 const open=localArtifactDispatch.openLocalTraceViewer,close=localArtifactDispatch.closeLocalTraceViewer;
 await assert.rejects(open({path:trace,acknowledgeCost:true,maxBytes:1}));
 await assert.rejects(open({path:trace,acknowledgeCost:true,maxDecodedBytes:8}),{code:'TRACE_ZIP_LIMIT'});
 await assert.rejects(open({path:other,acknowledgeCost:true}),{code:'TRACE_ZIP_INVALID'});
 const result=await open({path:trace,acknowledgeCost:true,ttlMs:5000});
 assert.equal(result.state,'listening');
 assert.equal(result.preflight.entries,1);
 assert.equal(result.preflight.decodedBytes,Buffer.byteLength('test archive bytes'));
 const url=new URL(result.url),archive=new URL(url.searchParams.get('trace'));
 assert.equal(url.hostname,'127.0.0.1');
 assert.match(await (await fetch(url)).text(),/Playwright Trace Viewer/);
 assert.deepEqual(Buffer.from(await (await fetch(archive)).arrayBuffer()),bytes);
 assert.equal((await fetch(new URL('./other.zip',archive))).status,404);
 assert.equal((await fetch(new URL('/trace.zip',archive))).status,404);
 await assert.rejects(open({path:other,acknowledgeCost:true}),{code:'TRACE_VIEWER_BUSY'});
 assert.equal((await close({viewerId:'0'.repeat(48)})).state,'not-active');
 assert.equal((await close({viewerId:result.viewerId})).state,'closed');
 await assert.rejects(fetch(archive));
 const expires=await open({path:trace,acknowledgeCost:true,ttlMs:100});
 await new Promise(r=>setTimeout(r,180));
 await assert.rejects(fetch(expires.url));
});

test('stdio MCP shutdown closes a trace listener returned by its own artifact tool',async t=>{
 const root=await temp(t),trace=path.join(root,'trace.zip');
 await traceZip(trace,'fixture');
 const {Client}=require('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js');
 const client=new Client({name:'release-087-trace',version:'1.0.0'},{capabilities:{}});
 const transport=new StdioClientTransport({env:{DEVAIAYE_MCP_SDK:process.env.DEVAIAYE_MCP_SDK??'1',DEVAIAYE_UPDATE_MODE:'manual'},command:process.execPath,args:[fileURLToPath(new URL('../bin/devaiaye-mcp.mjs',import.meta.url))]});
 await client.connect(transport);t.after(()=>client.close());
 const call=await client.callTool({name:'devaiaye_artifact',arguments:{method:'openLocalTraceViewer',
  request:{path:trace,acknowledgeCost:true,ttlMs:10000}}});
 assert.equal(call.isError,undefined);
 const value=call.structuredContent??JSON.parse(call.content[0].text);
 const url=value.url??value.result?.url;
 assert.ok(url);assert.equal((await fetch(url)).status,200);
 await client.close();
 await assert.rejects(fetch(url));
});

test('foreground CLI delivers the viewer URL and exits on expiry',async t=>{
 const root=await temp(t),trace=path.join(root,'trace.zip'),req=path.join(root,'request.json');
 await traceZip(trace,'fixture');await writeFile(req,JSON.stringify({path:trace,acknowledgeCost:true,ttlMs:1500}));
 const cli=fileURLToPath(new URL('../bin/devaiaye.mjs',import.meta.url));
 const child=spawn(process.execPath,[cli,'parity','openLocalTraceViewer','--request-file',req],{stdio:['ignore','pipe','pipe']});
 t.after(()=>{if(child.exitCode===null)child.kill();});
 let output='',errors='';
 child.stderr.setEncoding('utf8');child.stderr.on('data',text=>{errors+=text;});
 const exited=once(child,'close');
 const started=new Promise((resolve,reject)=>{
  child.stdout.setEncoding('utf8');child.stdout.on('data',text=>{
   output+=text;
   try{resolve(JSON.parse(output));}catch{}
  });
  void exited.then(()=>reject(Error('CLI exited before publishing the viewer URL '+errors)),reject);
 });
 const value=await started;
 assert.equal(value.ok,true);assert.equal((await fetch(value.result.url)).status,200);
 assert.equal((await exited)[0],0);
 await assert.rejects(fetch(value.result.url));
});

test('disposable Chrome verifies audit Unicode, exact compact coverage and offline trace rendering',
 {skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1'},async t=>{
 const root=await temp(t),file=path.join(root,'trace.zip');
 const html='<title>'+'x'.repeat(511)+'🐎</title><main id="exact">abc<!--comment--><span></span><script>/* excluded */</script></main><div id="partial">abc<b>d</b></div><div id="unicode">🐎</div><aside>outside-fixture</aside>';
 const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(req.url==='/audit'?'<title>'+'x'.repeat(511)+'🐎</title><body>Ž🐎</body>':html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>closeHttpFixture(server));
 const url='http://127.0.0.1:'+server.address().port;
 const {chromium}=require('playwright-core');
 const browser=await chromium.launch({channel:'chrome',headless:true});
 t.after(()=>browser.close());
 const context=await browser.newContext(),page=await context.newPage();
 const c={...workflowMethods,...temporal084Methods,session:'fixture',leases:new Map([[2,{tabId:2,owned:true,claimGeneration:'fixture',connectionDocument:'doc'}]]),
  identity:()=>page.evaluate(()=>({document:String(performance.timeOrigin),url:location.href})),
  targetCode:(_id,code)=>code,
  run:async(code,opts)=>{opts?.admissionGuard?.();return new (Object.getPrototypeOf(async function(){}).constructor)('target',code)(page);}};
 const trace=traceClient(root,context.tracing);
 const {handle}=await parityBrowserMethods.startParityActionTrace.call(trace,1,{acknowledgeCost:true});
 const report=await adoption061Methods.auditPages.call(c,2,{urls:[url+'/audit'],maxChars:2,outputDirectory:path.join(root,'audit'),acknowledgeNavigation:true});
 const first=report.pages[0];assert.equal(first.state,'observed');
 assert.equal(first.title.length,511);assert.equal(first.titleTruncated,true);assert.equal(report.coverage.truncated,true);
 assert.equal(first.textSha256,digest('Ž'));
 assert.equal((await compareSiteAudits({baseline:report.reportPath,current:report})).pages[0].textChanged,false);
 const legacy=structuredClone(report);delete legacy.pages[0].textPrefixBoundary;
 assert.equal((await compareSiteAudits({baseline:legacy,current:report})).pages[0].textChanged,null);
 await page.goto(url);
 const fullPage=JSON.stringify(await c.readPage(2,{}));
 assert.match(fullPage,/outside-fixture/);
 const options={selector:'#exact',collectControls:false};
 const scoped=await c.readPage(2,options);
 assert.equal(scoped.text,'abc');
 assert.doesNotMatch(JSON.stringify(scoped),/outside-fixture/);
 const dev=await dispatchDeveloperFeature(c,2,{method:'readPage',options});
 assert.equal(dev.text,'abc');
 assert.doesNotMatch(JSON.stringify(dev),/outside-fixture/);
 assert.equal((await c.preflight(2,{selector:'#exact'})).count,1);
 assert.equal((await c.waitForState(2,{ready:'#exact',timeoutMs:1000})).state,'ready');
 const timed=await c.delayedRead(2,{delayMs:1,options});
 assert.equal(timed.status,'completed');
 assert.doesNotMatch(JSON.stringify(timed),/outside-fixture/);
 const invalidTimed=await c.delayedRead(2,{delayMs:1,options:{scope:'#exact'}});
 assert.equal(invalidTimed.reason,'INVALID_AUDIT078_INPUT');
 assert.equal(invalidTimed.status,'partial');
 const compact=await adoption061Methods.readCompactBundle.call(c,2,{maxChars:3,
  reads:[{id:'a',kind:'text',selector:'#exact'},{id:'b',kind:'text',selector:'#partial'}]});
 assert.deepEqual(compact.items.map(v=>[v.value,v.truncated]),[['abc',false],['abc',true]]);
 const unicode=await adoption061Methods.readCompactBundle.call(c,2,{maxChars:1,reads:[{id:'a',kind:'text',selector:'#unicode'}]});
 assert.equal(unicode.items[0].value,'');assert.equal(unicode.items[0].truncated,true);
 const alias=path.join(root,'trace-output');
 await symlink(root,alias,process.platform==='win32'?'junction':'dir');
 const stopped=await parityBrowserMethods.stopParityActionTrace.call(trace,handle,{output:path.join(alias,'trace.zip'),acknowledgeCost:true});
 assert.equal(stopped.output,file);
 assert.equal(stopped.sha256,digest(await readFile(file)));
 assert.equal(stopped.registryCleanup,'removed');
 const cdp=await context.newCDPSession(page);
 const capture={warn(){},cdp:(_id,method,options)=>cdp.send(method,options)};
 const archive=await exportMethods.captureArchive.call(capture,1,{output:path.join(root,'snapshot.mhtml')});
 assert.equal(archive.resourceBudget.measuredBytes,(await stat(archive.output)).size);
 const snapshot=await exportMethods.captureDOM.call(capture,1,{mode:'full'});
 assert.ok(snapshot.summary.nodes>0);
 const pdf=await exportMethods.capturePDF.call(capture,1,{output:path.join(root,'snapshot.pdf')});
 assert.equal(pdf.resourceBudget.check,'while-streaming');
 await cdp.detach();
 t.after(closeAllTraceViewers);
 const viewer=await localArtifactDispatch.openLocalTraceViewer({path:stopped.output,acknowledgeCost:true,ttlMs:15000});
 const visual=await browser.newPage();
 const diagnostics=[];
 visual.on('pageerror',err=>diagnostics.push(err.message));
 visual.on('response',res=>{if(res.status()>=400)diagnostics.push([res.status(),new URL(res.url()).pathname.split('/').at(-1)]);});
 await visual.goto(viewer.url);
 try{await visual.getByText('Navigate',{exact:true}).first().waitFor({timeout:5000});
  assert.equal(await visual.getByText('Navigate',{exact:true}).count(),2);}
 catch(error){throw Error(JSON.stringify({diagnostics,body:(await visual.locator('body').innerText()).slice(0,1000)}),{cause:error});}
});
