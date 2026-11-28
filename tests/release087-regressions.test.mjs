import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,realpath,rm,writeFile} from 'node:fs/promises';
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

const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const digest=value=>createHash('sha256').update(value).digest('hex');
async function temp(t){
 const root=await mkdtemp(path.join(await realpath(tmpdir()),'devaiaye-087-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 return root;
}
const listener=()=>{const listeners=new Set();return {addListener:f=>listeners.add(f),removeListener:f=>listeners.delete(f),get size(){return listeners.size;}};};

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
 await writeFile(trace,'test archive bytes');await writeFile(other,'no access to sibling');
 t.after(closeAllTraceViewers);
 const open=localArtifactDispatch.openLocalTraceViewer,close=localArtifactDispatch.closeLocalTraceViewer;
 await assert.rejects(open({path:trace,acknowledgeCost:true,maxBytes:1}));
 const result=await open({path:trace,acknowledgeCost:true,ttlMs:5000});
 assert.equal(result.state,'listening');
 const url=new URL(result.url),archive=new URL(url.searchParams.get('trace'));
 assert.equal(url.hostname,'127.0.0.1');
 assert.match(await (await fetch(url)).text(),/Playwright Trace Viewer/);
 assert.equal(await (await fetch(archive)).text(),'test archive bytes');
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
 await writeFile(trace,'fixture');
 const {Client}=require('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js');
 const client=new Client({name:'release-087-trace',version:'1.0.0'},{capabilities:{}});
 const transport=new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../bin/devaiaye-mcp.mjs',import.meta.url))]});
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
 await writeFile(trace,'fixture');await writeFile(req,JSON.stringify({path:trace,acknowledgeCost:true,ttlMs:1500}));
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
 const html='<title>'+'x'.repeat(511)+'🐎</title><main id="exact">abc<!--comment--><span></span><script>/* excluded */</script></main><div id="partial">abc<b>d</b></div><div id="unicode">🐎</div>';
 const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(req.url==='/audit'?'<title>'+'x'.repeat(511)+'🐎</title><body>Ž🐎</body>':html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port;
 const {chromium}=require('playwright-core');
 const browser=await chromium.launch({channel:'chrome',headless:true});
 t.after(()=>browser.close());
 const context=await browser.newContext(),page=await context.newPage();
 const c={session:'fixture',leases:new Map([[2,{tabId:2,owned:true,claimGeneration:'fixture',connectionDocument:'doc'}]]),
  identity:()=>page.evaluate(()=>({document:String(performance.timeOrigin),url:location.href})),
  targetCode:(_id,code)=>code,
  run:async(code,opts)=>{opts?.admissionGuard?.();return new (Object.getPrototypeOf(async function(){}).constructor)('target',code)(page);}};
 await context.tracing.start({screenshots:true,snapshots:true});
 const report=await adoption061Methods.auditPages.call(c,2,{urls:[url+'/audit'],maxChars:2,outputDirectory:path.join(root,'audit'),acknowledgeNavigation:true});
 const first=report.pages[0];assert.equal(first.state,'observed');
 assert.equal(first.title.length,511);assert.equal(first.titleTruncated,true);assert.equal(report.coverage.truncated,true);
 assert.equal(first.textSha256,digest('Ž'));
 assert.equal((await compareSiteAudits({baseline:report.reportPath,current:report})).pages[0].textChanged,false);
 const legacy=structuredClone(report);delete legacy.pages[0].textPrefixBoundary;
 assert.equal((await compareSiteAudits({baseline:legacy,current:report})).pages[0].textChanged,null);
 await page.goto(url);
 const compact=await adoption061Methods.readCompactBundle.call(c,2,{maxChars:3,
  reads:[{id:'a',kind:'text',selector:'#exact'},{id:'b',kind:'text',selector:'#partial'}]});
 assert.deepEqual(compact.items.map(v=>[v.value,v.truncated]),[['abc',false],['abc',true]]);
 const unicode=await adoption061Methods.readCompactBundle.call(c,2,{maxChars:1,reads:[{id:'a',kind:'text',selector:'#unicode'}]});
 assert.equal(unicode.items[0].value,'');assert.equal(unicode.items[0].truncated,true);
 await context.tracing.stop({path:file});
 t.after(closeAllTraceViewers);
 const viewer=await localArtifactDispatch.openLocalTraceViewer({path:file,acknowledgeCost:true,ttlMs:15000});
 const visual=await browser.newPage();
 const diagnostics=[];
 visual.on('pageerror',err=>diagnostics.push(err.message));
 visual.on('response',res=>{if(res.status()>=400)diagnostics.push([res.status(),new URL(res.url()).pathname.split('/').at(-1)]);});
 await visual.goto(viewer.url);
 try{await visual.getByText('Navigate',{exact:true}).first().waitFor({timeout:5000});
  assert.equal(await visual.getByText('Navigate',{exact:true}).count(),2);}
 catch(error){throw Error(JSON.stringify({diagnostics,body:(await visual.locator('body').innerText()).slice(0,1000)}),{cause:error});}
});
