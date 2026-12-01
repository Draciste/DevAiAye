import test from 'node:test';
import assert from 'node:assert/strict';
import {access,mkdir,mkdtemp,readFile,readdir,rename,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {domDevMethods} from '../tools/browser-dom-dev.mjs';
import {parityBrowserMethods} from '../tools/browser-parity-artifacts.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';

const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXZsAAAAASUVORK5CYII=';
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
}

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
 const transport=new StdioClientTransport({command:process.execPath,args:[stdioFixture,directory],stderr:'pipe'});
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
  assert.deepEqual(before.operation,{action:'dev',method:'captureParityVisual',tabId:1,startedAt:before.operation.startedAt});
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
