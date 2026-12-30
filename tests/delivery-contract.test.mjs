import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {developerRegistry,validateDeveloperRequest,dispatchDeveloperFeature} from '../tools/developer-features.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const req=createRequire(new URL('../runtime/package.json',import.meta.url));
const cases=[
 [null,'INVALID_DEVELOPER_REQUEST','options'],
 [{},'INVALID_ARGUMENT','selector'],
 [{selector:'main',rows:'a',recheckAfterMs:0},'INVALID_ARGUMENT','recheckAfterMs'],
 [{selector:'main',rows:'a',limitt:1},'INVALID_ARGUMENT','limitt']
];
function diagnostic(data,code,field){
 assert.equal(data.code,code);
 assert.equal(data.dispatch,'not-attempted');
 assert.equal(data.effectUnknown,false);
 assert.equal(data.diagnostic.field,field);
}
test('L01 request containers, handle routes, legitimate zero and false remain distinct before dispatch',async()=>{
 const events=[];
 const client={leases:new Map([[0,{}]]),readPage:(id,o)=>{events.push([id,o]);return {id};},
  inspectResearchSurface:(id,o)=>{events.push([id,o]);return {id};}};
 for(const [method,e]of Object.entries(developerRegistry)){
  assert.throws(()=>validateDeveloperRequest({method,options:null}),error=>{
   diagnostic(error,'INVALID_DEVELOPER_REQUEST','options');return true;
  },method);
  if(e.schemaArgument==='handle'){
   for(const handle of [undefined,null,{},'old',{tabId:true},{tabId:'0'},{tabId:1},{tabId:-1}]){
    assert.throws(()=>validateDeveloperRequest({method,...(handle===undefined?{}:{handle})},0),error=>{
     diagnostic(error,'INVALID_DEVELOPER_REQUEST','handle');return true;
    },method);
   }
   assert.equal(validateDeveloperRequest({method,handle:{tabId:0}},0).handle.tabId,0);
  }
  if(e.schemaArgument==='handle')assert.throws(()=>validateDeveloperRequest({method,handle:{tabId:0},options:{limit:1}}),/handle/);
 }
 for(const [options,code,field]of cases){
  await assert.rejects(dispatchDeveloperFeature(client,0,{method:'observeCollection',options}),error=>{
   diagnostic(error,code,field);return true;
  });
 }
 for(const options of [0,false,'',[],{collectControls:0},{textSegments:false}]){
  await assert.rejects(dispatchDeveloperFeature(client,0,{method:'readPage',options}),{dispatch:'not-attempted',effectUnknown:false});
 }
 await assert.rejects(dispatchDeveloperFeature(client,0,{method:'readPage',handle:{tabId:0}}),/handle/);
 assert.equal(events.length,0);
 await dispatchDeveloperFeature(client,0,{method:'inspectResearchSurface'});
 await dispatchDeveloperFeature(client,0,{method:'readPage',options:{collectControls:false,textSegments:0}});
 assert.deepEqual(events,[[0,{}],[0,{collectControls:false,textSegments:0}]]);
});

test('L01 public CLI and MCP reject invalid options before trying an unattached session',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'devaiaye-delivery-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const {Client}=req('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport}=req('@modelcontextprotocol/sdk/client/stdio.js');
 const sdk=process.env.DEVAIAYE_MCP_SDK??'1';
 const env={DEVAIAYE_MCP_SDK:sdk,DEVAIAYE_UPDATE_MODE:'manual',DEVAIAYE_UPDATE_DIR:join(dir,'update'),DEVAIAYE_STATE_DIR:join(dir,'state')};
 const client=new Client({name:'delivery-check',version:'1'},{capabilities:{}});
 const tr=new StdioClientTransport({command:process.execPath,args:[join(root,'tools/devaiaye-mcp.mjs')],env});
 const call=async(name,args)=>{
  const reply=await client.callTool({name,arguments:args});
  return {isError:reply.isError,body:JSON.parse(reply.content[0].text)};
 };
 const check=request=>call('devaiaye_browser',{session:'d67offline',action:'dev',tabId:1,request});
 try{
  await client.connect(tr);
  const info=(await call('devaiaye_update_status',{})).body;
  assert.equal(info.serverRuntime.sdkGeneration,Number(sdk));
  assert.equal(info.serverRuntime.version,req('../RELEASE.json').version);
  assert.equal(info.serverRuntime.reconnectRequired,info.clientObservation.reconnectRequired);
  const requests=cases.map(([options,code,field])=>[{method:'observeCollection',options},code,field]);
  for(const handle of [null,{tabId:2}])requests.push([{method:'dialogStatus',handle},'INVALID_DEVELOPER_REQUEST','handle']);
  for(const [i,[request,code,field]]of requests.entries()){
   const file=join(dir,field+i+'.json');
   await writeFile(file,JSON.stringify(request),{flag:'wx'});
   const r=spawnSync(process.execPath,[join(root,'bin/devaiaye.mjs'),'--session','d67offline','dev','1','--request-file',file],
    {env:{...process.env,...env},windowsHide:true,encoding:'utf8',timeout:30000});
   assert.ifError(r.error);assert.notEqual(r.status,0);
   assert.equal(r.stdout,'');diagnostic(JSON.parse(r.stderr),code,field);
   const answer=await check(request);
   assert.equal(answer.isError,true);diagnostic(answer.body,code,field);
   if(field==='handle'){
    const reason=request.handle?'handle-tab-mismatch':'handle-required';
    for(const result of [JSON.parse(r.stderr),answer.body])assert.equal(result.diagnostic.reason,reason);
   }
  }
  const admitted=await check({method:'observeCollection',options:{selector:'main',rows:'a',limit:1}});
  assert.equal(admitted.isError,true);assert.equal(admitted.body.code,'SESSION_NOT_ATTACHED');
 }finally{await client.close();}
});
