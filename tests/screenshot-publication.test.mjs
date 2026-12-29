import test from 'node:test';
import assert from 'node:assert/strict';
import {access,mkdir,mkdtemp,readFile,readdir,rename,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {runInNewContext} from 'node:vm';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {domDevMethods} from '../tools/browser-dom-dev.mjs';
import {parityBrowserMethods} from '../tools/browser-parity-artifacts.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {preflightScreenshotOutput,publishScreenshot} from '../tools/screenshot-output.mjs';

const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWMIq5AEAAIPAOjjGGhHAAAAAElFTkSuQmCC';
const viewport={width:10,height:10,dpr:1,scrollX:0,scrollY:0};
const routes={
 captureVisual:{method:domDevMethods.captureVisual,response:{meta:viewport,data:png},failure:{imageTooLarge:true},code:'OBSERVATION_BYTE_LIMIT'},
 captureParityVisual:{method:parityBrowserMethods.captureParityVisual,response:{base64:png,environment:{viewport}},failure:{refused:'transfer-budget'},code:'CAPTURE_BYTE_LIMIT'}
};

function fixture(run){
 return {leases:new Map([[1,{}]]),warn(){},identity:async()=>({document:'42',url:'https://fixture.test/'}),
  targetCode:async()=> 'fixture capture',run};
}

function outputError(phase,reason){
 return error=>{
  const result=mcpErrorResult(error);
  assert.equal(result.code,'CAPTURE_OUTPUT_UNAVAILABLE');
  assert.equal(result.effectUnknown,false);
  assert.equal(result.dispatch,phase==='preflight'?'not-attempted':'completed');
  assert.equal(result.diagnostic.phase,phase);
  assert.equal(result.diagnostic.reason,reason);
  assert.ok(result.diagnostic.next);
  return true;
 };
}

for(const [name,{method,response,failure,code}] of Object.entries(routes)){
 test(name+' leaves the final path absent during successful and refused captures',{timeout:10000},async t=>{
  const directory=await mkdtemp(join(tmpdir(),'devaiaye-screenshot-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const bytes=Buffer.from(png,'base64');
  const clip={x:0,y:0,width:1,height:1};
  for(const disposition of ['success','refusal','collision','parent-replaced']){
   const parent=join(directory,disposition);
   const output=join(parent,'capture.png');
   await mkdir(parent);
   const entered=Promise.withResolvers(),resume=Promise.withResolvers();
   const client=fixture(async()=>{entered.resolve();await resume.promise;return disposition==='refusal'?failure:response;});
   const options=name==='captureVisual'?{output,clip}:{output,mode:'clip',clip};
   const capture=method.call(client,1,options);
   const outcome=disposition==='success'?capture:assert.rejects(capture,
    disposition==='refusal'?{code}:outputError('before-publication',disposition==='collision'?'destination-exists':'destination-changed'));
   try{
    await Promise.race([entered.promise,capture.then(()=>assert.fail('Capture must reach the renderer first'))]);
    await assert.rejects(readFile(output),{code:'ENOENT'});
    if(disposition==='collision')await writeFile(output,'other writer',{flag:'wx'});
    if(disposition==='parent-replaced'){
     await rename(parent,parent+'-original');
     await mkdir(parent);
    }
   }finally{resume.resolve();}
   const result=await outcome;
   if(disposition==='success'){
    assert.equal(result.output,output);
    assert.equal(result.kind,'visual-capture');
    assert.equal(result.bytes,bytes.length);
    assert.equal(result.sha256,createHash('sha256').update(bytes).digest('hex'));
    assert.deepEqual(result.clip,clip);
    assert.deepEqual(await readFile(output),bytes);
    if(name==='captureVisual'){
     assert.deepEqual(result.viewport,viewport);
     assert.deepEqual(result.source,{tabId:1,document:'42',frame:'main'});
    }
   }else if(disposition==='collision')assert.equal(await readFile(output,'utf8'),'other writer');
   else await assert.rejects(readFile(output),{code:'ENOENT'});
   assert.deepEqual(await readdir(parent),['success','collision'].includes(disposition)?['capture.png']:[]);
   if(disposition==='parent-replaced')assert.deepEqual(await readdir(parent+'-original'),[]);
  }
 });

 test(name+' rejects invalid destinations before contacting the renderer',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'devaiaye-screenshot-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const existing=join(directory,'existing.png');
  await writeFile(existing,'untouched');
  const client={...fixture(()=>assert.fail('The renderer must not run')),identity:()=>assert.fail('No browser identity call should run')};
  await assert.rejects(method.call(client,1,{output:join(directory,'missing','capture.png')}),outputError('preflight','parent-missing'));
  await assert.rejects(method.call(client,1,{output:join(existing,'capture.png')}),outputError('preflight','parent-not-directory'));
  await assert.rejects(method.call(client,1,{output:existing}),outputError('preflight','destination-exists'));
  assert.equal(await readFile(existing,'utf8'),'untouched');
 });

 test(name+' refuses transport bytes over budget and invalid PNG chunks without publishing',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'devaiaye-screenshot-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const output=join(directory,'capture.png');
  const dataKey=name==='captureVisual'?'data':'base64';
  const bytes=Buffer.from(png,'base64');
  const oversized=fixture(async()=>response);
  await assert.rejects(method.call(oversized,1,{output,maxBytes:bytes.length-1}),error=>{
   const result=mcpErrorResult(error);
   assert.equal(result.code,code);
   assert.equal(result.effectUnknown,false);
   assert.equal(result.diagnostic.measuredBytes,bytes.length);
   assert.equal(result.diagnostic.limit,bytes.length-1);
   assert.equal(result.diagnostic.output,'not-published');
   return true;
  });
  const badCRC=Buffer.from(bytes);
  badCRC[badCRC.length-1]^=1;
  for(const [invalid,reason] of [[bytes.subarray(0,-12),'missing-iend-or-trailing-data'],[badCRC,'chunk-crc']]){
   const client=fixture(async()=>({...response,[dataKey]:invalid.toString('base64')}));
   await assert.rejects(method.call(client,1,{output}),error=>{
    const result=mcpErrorResult(error);
    assert.equal(result.code,'CAPTURE_INVALID_PNG');
    assert.equal(result.effectUnknown,false);
    assert.equal(result.diagnostic.reason,reason);
    assert.equal(result.diagnostic.output,'not-published');
    return true;
   });
  }
  assert.deepEqual(await readdir(directory),[]);
 });
}

test('cancellation at the final publication check leaves no file or staging directory',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-capture-link-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const output=join(directory,'capture.png');
 const destination=await preflightScreenshotOutput(output);
 const abort=new AbortController();
 let checks=0;
 await assert.rejects(publishScreenshot(destination,Buffer.from(png,'base64'),{
  signal:abort.signal,checkSource(){if(++checks===2)abort.abort();}
 }),error=>error.code==='CAPTURE_CANCELLED'&&error.diagnostic.phase==='before-publication');
 assert.equal(checks,2);
 assert.deepEqual(await readdir(directory),[]);
});

async function waitForFile(file){
 for(let attempt=0;attempt<400;attempt++){
  try{await access(file);return;}catch(error){if(error.code!=='ENOENT')throw error;}
  await delay(10);
 }
 assert.fail('Renderer did not enter the fixture gate for '+file);
}

test('stdio MCP keeps the same session status available while four captures are admitted',{timeout:20000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-capacity-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const req=createRequire(new URL('../runtime/package.json',import.meta.url));
 const {Client}=req('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport}=req('@modelcontextprotocol/sdk/client/stdio.js');
 const stdioFixture=fileURLToPath(new URL('./fixtures/capture-capacity-mcp-fixture.mjs',import.meta.url));
 const client=new Client({name:'capture-capacity',version:'1'},{capabilities:{}});
 const transport=new StdioClientTransport({env:{DEVAIAYE_MCP_SDK:process.env.DEVAIAYE_MCP_SDK??'1',DEVAIAYE_UPDATE_MODE:'manual'},command:process.execPath,args:[stdioFixture,directory],stderr:'pipe'});
 const call=(session,action,args={})=>client.callTool({name:'devaiaye_browser',arguments:{session,action,...args}});
 const value=result=>JSON.parse(result.content[0].text);
 const capture=(session,output)=>call(session,'dev',{tabId:1,request:{method:'captureParityVisual',options:{output}}});
 const sessions=['capture-a','capture-b','capture-c','capture-d'],running=[];
 try{
  await client.connect(transport);
  for(const session of sessions)assert.equal(value(await call(session,'attach')).attached,true);
  const session=sessions[0];
  const refused=await capture(session,join(directory,'missing','capture.png'));
  assert.equal(refused.isError,true);
  assert.equal(value(refused).diagnostic.phase,'preflight');
  assert.equal(value(refused).diagnostic.reason,'parent-missing');
  await assert.rejects(access(join(directory,session+'-started')),{code:'ENOENT'});
  const start=async session=>{
   running.push(capture(session,join(directory,session+'.png')));
   await waitForFile(join(directory,session+'-started'));
  };
  await start(session);
  const before=value(await call(session,'sessionStatus'));
  assert.match(before.operation.id,/^[a-f0-9-]{36}$/);
  assert.deepEqual(before.operation,{action:'dev',id:before.operation.id,method:'captureParityVisual',tabId:1,startedAt:before.operation.startedAt});
  assert.equal(before.state,'busy');
  for(const other of sessions.slice(1))await start(other);
  const full=await call(session,'sessionStatus');
  assert.equal(full.isError,undefined);
  assert.deepEqual(value(full),before);
  const invalid=await call(session,'sessionStatus',{tabId:1});
  assert.equal(invalid.isError,true);
  assert.equal(value(invalid).code,'INVALID_MCP_INPUT');
  const over=await call('extra','attach');
  assert.equal(over.isError,true);
  assert.equal(value(over).code,'REQUEST_CAPACITY');
  await writeFile(join(directory,sessions[3]+'-release'),'');
  await running[3];
  assert.deepEqual(value(await call(session,'sessionStatus')),before);
  await writeFile(join(directory,session+'-release'),'');
  const failed=await running[0];
  assert.equal(failed.isError,true);
  assert.equal(value(failed).code,'CAPTURE_DEADLINE');
  const after=value(await call(session,'sessionStatus'));
  assert.equal(after.state,'idle');
  assert.equal(after.operation,null);
  assert.equal(after.lastCapture.code,'CAPTURE_DEADLINE');
  await assert.rejects(access(join(directory,session+'.png')),{code:'ENOENT'});
 }finally{
  for(const session of sessions)await writeFile(join(directory,session+'-release'),'');
  await Promise.allSettled(running);
  await client.close();
 }
});

test('stdio MCP retains cancellation, validation, budget and latest direct capture evidence',{timeout:20000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-capture-evidence-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const req=createRequire(new URL('../runtime/package.json',import.meta.url));
 const {Client}=req('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport}=req('@modelcontextprotocol/sdk/client/stdio.js');
 const sharp=req('sharp');
 const bytes=await sharp({create:{width:10,height:10,channels:3,background:'#567819'}}).png().toBuffer();
 await writeFile(join(directory,'fixture.png'),bytes);
 const stdioFixture=fileURLToPath(new URL('./fixtures/capture-capacity-mcp-fixture.mjs',import.meta.url));
 const client=new Client({name:'capture-evidence',version:'1'},{capabilities:{}});
 const transport=new StdioClientTransport({env:{DEVAIAYE_MCP_SDK:process.env.DEVAIAYE_MCP_SDK??'1',DEVAIAYE_UPDATE_MODE:'manual'},command:process.execPath,args:[stdioFixture,directory],stderr:'pipe'});
 const call=async(session,action,args={},options)=>{
  const response=await client.callTool({name:'devaiaye_browser',arguments:{session,action,...args}},undefined,options);
  return {...JSON.parse(response.content[0].text),isError:response.isError===true};
 };
 const capture=(session,method,options,callOptions)=>call(session,'dev',{tabId:1,request:{method,options}},callOptions);
 const status=session=>call(session,'sessionStatus');
 const attach=async session=>assert.equal((await call(session,'attach')).attached,true);
 const running=[],releases=[];
 try{
  await client.connect(transport);
  const mixed='mixed-capture';
  await attach(mixed);
  for(const method of ['captureParityVisual','captureVisual']){
   const output=join(directory,mixed+'-'+method+'.png');
   const captured=await capture(mixed,method,{output});
   assert.equal(captured.isError,false);
   const onDisk=await readFile(output);
   assert.deepEqual(onDisk,bytes);
   assert.equal((await sharp(onDisk).raw().toBuffer()).length,300);
   const {lastCapture}=await status(mixed);
   assert.equal(lastCapture.method,method);
   assert.equal(lastCapture.output,output);
   assert.equal(lastCapture.bytes,onDisk.length);
   assert.equal(lastCapture.sha256,createHash('sha256').update(onDisk).digest('hex'));
  }

  const invalidOutput=join(directory,'invalid.png');
  for(const [options,field] of [[{mode:'clip'},'clip'],[{mode:'element'},'selector'],[{mode:'clip',clip:{x:0,y:0,width:1,height:1},selector:'body'},'selector']]){
   const response=await capture(mixed,'captureParityVisual',{output:invalidOutput,...options});
   assert.equal(response.isError,true);
   assert.equal(response.code,'INVALID_REQUEST');
   assert.equal(response.effectUnknown,false);
   assert.equal(response.dispatch,'not-attempted');
   assert.equal(response.diagnostic.kind,'schema-validation082');
   assert.equal(response.diagnostic.field,field);
   assert.equal((await status(mixed)).lastCapture.dispatch,'not-attempted');
   await assert.rejects(access(invalidOutput),{code:'ENOENT'});
  }

  for(const method of Object.keys(routes)){
   const session='cancel-'+method,output=join(directory,session+'.png');
   await attach(session);
   const release=join(directory,session+'-release');
   releases.push(release);
   const abort=new AbortController();
   running.push(assert.rejects(capture(session,method,{output},{signal:abort.signal})));
   await waitForFile(join(directory,session+'-started'));
   assert.equal((await status(session)).operation.method,method);
   await assert.rejects(access(output),{code:'ENOENT'});
   abort.abort();
   await waitForFile(join(directory,session+'-cancel-notification'));
   await writeFile(release,'');
   let after;
   for(let attempt=0;attempt<400;attempt++){
    after=await status(session);
    if(after.state==='idle')break;
    await delay(10);
   }
   assert.equal(after.state,'idle');
   assert.equal(after.lastCapture.method,method);
   assert.equal(after.lastCapture.code,'CAPTURE_CANCELLED');
   assert.equal(after.lastCapture.diagnostic.phase,'after-capture');
   assert.equal(after.lastCapture.diagnostic.output,'not-published');
   await assert.rejects(access(output),{code:'ENOENT'});
   const budget='budget-'+method,short='short-'+method;
   for(const [name,code] of [[budget,routes[method].code],[short,'CAPTURE_INVALID_PNG']]){
    await attach(name);
    const output=join(directory,name+'.png');
    const denied=await capture(name,method,{output,maxBytes:100});
    assert.equal(denied.isError,true);
    assert.equal(denied.code,code);
    assert.equal(denied.effectUnknown,false);
    assert.equal(denied.diagnostic.output,'not-published');
    if(name===budget){
     assert.equal(denied.diagnostic.measuredBytes,120);
     assert.equal(denied.diagnostic.limit,100);
    }
    assert.deepEqual((await status(name)).lastCapture.diagnostic,denied.diagnostic);
    await assert.rejects(access(output),{code:'ENOENT'});
   }
  }
 }finally{
  for(const release of releases)await writeFile(release,'');
  await Promise.allSettled(running);
  await client.close();
 }
});

test('a missing compositor frame never publishes or automatically repeats a capture',async t=>{
const directory=await mkdtemp(join(tmpdir(),'devaiaye-empty-frame-'));
t.after(()=>rm(directory,{recursive:true,force:true}));
const protocol='Protocol error (Page.captureScreenshot): Unable to capture screenshot';
const cases=[
  ['captureVisual',{},'page.'],['captureParityVisual',{},'page.'],
  ['captureParityVisual',{mode:'element',selector:'button'},'locator.']
];
for(const [method,options,prefix] of cases){
  for(const [text,expected] of [
    [prefix+'screenshot: '+protocol+'\nCall log:\n  - private-web-content','CAPTURE_FRAME_UNAVAILABLE'],
    [protocol,'CAPTURE_FRAME_UNAVAILABLE'],
    ['page.screenshot: '+protocol+' (target closed)',null],
    ['unrelated\n'+protocol,null],
    [protocol.replace('Page.captureScreenshot','Page.printToPDF'),null]
  ]){
    const calls=[],failure=Error(text);
    const target={
      evaluate:async()=>({document:'42',viewport,visibility:'visible',hasFocus:false,...viewport}),
      locator:()=>({count:async()=>1,boundingBox:async()=>viewport,
        screenshot:async()=>{calls.push('locator.');throw failure;}}),
      screenshot:async()=>{calls.push('page.');throw failure;}
    };
    const client=fixture(async code=>runInNewContext('(async target=>{'+code+'})')(target));
    client.targetCode=async(_tabId,code)=>code;
    const output=join(directory,method+'.png');
    await assert.rejects(routes[method].method.call(client,1,{...options,output}),err=>{
      if(!expected){assert.equal(err,failure);return true;}
      const result=mcpErrorResult(err);
      assert.equal(result.code,expected);
      assert.equal(result.dispatch,'completed');
      assert.equal(result.diagnostic.phase,'during-capture');
      assert.equal(result.diagnostic.output,'not-published');
      assert.equal(result.diagnostic.reason,'empty-frame');
      assert.equal(result.diagnostic.afterCapture,'unverified');
      assert.equal(result.diagnostic.browserEffects,'capture-may-have-changed-scroll-or-animation');
      if(method==='captureParityVisual'){
        assert.equal(result.diagnostic.visibility,'visible');
        assert.equal(result.diagnostic.hasFocus,false);
      }
      assert.match(result.diagnostic.next,/same target/);
      assert.doesNotMatch(JSON.stringify(result),/private-web-content/);
      return true;
    });
    assert.deepEqual(calls,[prefix]);
    assert.deepEqual(await readdir(directory),[]);
  }
}
});

test('both capture methods publish decodable pixels from disposable Chrome',
 {skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:60000},async t=>{
  const req=createRequire(new URL('../runtime/package.json',import.meta.url));
  const {chromium}=req('playwright-core');
  const sharp=req('sharp');
  const directory=await mkdtemp(join(tmpdir(),'devaiaye-chrome-png-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const browser=await chromium.launch({channel:'chrome',headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:160,height:90}});
  await page.setContent('<style>html { background: rgb(86, 120, 25); }</style>');
// The source is intentionally blank. Wait for a rendering opportunity between
// two frames, without retrying either capture. Pixels are still checked below.
const visible=await page.evaluate(()=>new Promise(resolve=>{
  requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(document.visibilityState)));
}));
assert.equal(visible,'visible');
  const client=new BrowserAccess('screenshot-normal-renderer');
  client.leases.set(1,{connectionDocument:'isolated-fixture'});
  client.identity=()=>page.evaluate(()=>({document:String(performance.timeOrigin),url:location.href}));
  client.targetCode=async(_tabId,code)=>code;
  client.run=async code=>runInNewContext('(async target=>{'+code+'})')(page);
  const clip={x:5,y:5,width:10,height:10};
  for(const method of Object.keys(routes)){
   const output=join(directory,method+'.png');
   const options=method==='captureVisual'?{output,clip}:{output,mode:'clip',clip,scale:'css'};
   const result=await client.developerFeature(1,{method,options});
   const bytes=await readFile(output);
   const {data,info}=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true});
   assert.deepEqual({width:info.width,height:info.height,channels:info.channels},{width:10,height:10,channels:3});
   assert.deepEqual(data,Buffer.from(Array.from({length:100},()=>[86,120,25]).flat()));
   assert.equal(result.sha256,createHash('sha256').update(bytes).digest('hex'));
  }
 });
