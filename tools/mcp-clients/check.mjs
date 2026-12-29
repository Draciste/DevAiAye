import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {join,resolve,relative} from 'node:path';
import {existsSync,readFileSync,realpathSync} from 'node:fs';
import {mkdtemp,rm,writeFile,access} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {spawnSync} from 'node:child_process';
const from=createRequire(import.meta.url);
const local=fileURLToPath(new URL('.',import.meta.url));
const root=resolve(local,'../..');
const expected=JSON.parse(readFileSync(join(local,'package.json'),'utf8')).dependencies;
const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
async function load(id){
 const name='@modelcontextprotocol/'+id.split('/')[0];
 const dir=realpathSync(join(local,'node_modules',name));
 const path=realpathSync(from.resolve('@modelcontextprotocol/'+id));
 assert.ok(!relative(dir,path).startsWith('..'));
 const item=JSON.parse(readFileSync(join(dir,'package.json'),'utf8'));
 assert.equal(item.version,expected[name]);
 return import(pathToFileURL(path));
}
const required=['devaiaye_artifact','devaiaye_browser','devaiaye_catalog','devaiaye_result','devaiaye_schema','devaiaye_update_status'];
const legacy='2025-11-25',modern='2026-07-28';
const value=row=>JSON.parse(row.content[0].text);
const wait=async fn=>{for(let i=0;i<240;i++){if(await fn())return;await delay(35);}throw Error('Missing fixture transition');};
const server=join(root,'bin','devaiaye-mcp.mjs');
async function check(clientSDK,serverSDK,mode,slow=false){
 const {Client}=await load(clientSDK===1?'sdk/client/index.js':'client');
 const {StdioClientTransport}=await load(clientSDK===1?'sdk/client/stdio.js':'client/stdio');
 const options=mode==='default'?{}:{versionNegotiation:{mode:mode==='pin'?{pin:modern}:mode}};
 const client=new Client({name:'devaiaye-protocol-probe',version:'1.0.0'},options);
 const dir=await mkdtemp(join(tmpdir(),'devaiaye-sdk-'));
 const env={DEVAIAYE_MCP_SDK:String(serverSDK),DEVAIAYE_UPDATE_MODE:'manual',DEVAIAYE_STATE_DIR:dir,
  DEVAIAYE_UPDATE_DIR:join(dir,'updates'),DEVAIAYE_PSL_MODE:'bundled'};
 const entry=slow?join(root,'tests/fixtures/generation-server.mjs'):server;
 const transport=new StdioClientTransport({command:process.execPath,args:[entry],env,stderr:'pipe'});
 const sent=[],received=[];
 const original=transport.send.bind(transport);
 transport.send=async (m,...rest)=>{sent.push(m);return original(m,...rest);};
 const tool=(name,args={},opts={})=>clientSDK===2?client.callTool({name,arguments:args},opts):client.callTool({name,arguments:args},undefined,opts);
 let done=false;
 try{
  const start=transport.start.bind(transport);
  transport.start=async()=>{
   const onmessage=transport.onmessage;
   transport.onmessage=(m,...rest)=>{received.push(m);return onmessage(m,...rest);};
   return start();
  };
  await client.connect(transport);
  const list=await client.listTools();
  assert.deepEqual(list.tools.map(t=>t.name).sort(),required);
  const era=clientSDK===1||serverSDK===1||mode==='default'?'legacy':'modern';
  const version=clientSDK===2?client.getNegotiatedProtocolVersion():received.find(m=>m.result?.protocolVersion)?.result.protocolVersion;
  assert.equal(version,era==='modern'?modern:legacy);
  if(clientSDK===2)assert.equal(client.getProtocolEra(),era);
  const info=value(await tool('devaiaye_update_status'));
  assert.equal(info.serverRuntime.sdkGeneration,serverSDK);
  assert.equal(info.serverRuntime.protocolFamily,era);
  assert.equal(info.serverRuntime.version,pkg.version);
  assert.equal(info.clientObservation.version,pkg.version);
  assert.equal(info.serverRuntime.node,process.versions.node);
  if(era==='modern'){
   assert.equal(sent.some(m=>m.method==='initialize'),false);
   const request=sent.find(m=>m.method==='tools/list');
   assert.equal(request.params._meta['io.modelcontextprotocol/protocolVersion'],modern);
   const response=received.find(m=>m.id===request.id)?.result;
   assert.ok(Number.isSafeInteger(response.ttlMs));
   assert.equal(response._meta['io.modelcontextprotocol/serverInfo'].version,pkg.version);
  }else assert.ok(sent.some(m=>m.method==='initialize'));
  if(era==='legacy')await client.setLoggingLevel('notice');
  else await assert.rejects(client.setLoggingLevel('notice'),{code:'METHOD_NOT_SUPPORTED_BY_PROTOCOL_VERSION'});
  const catalogue=await tool('devaiaye_catalog',{id:'browser.readScoped',minimal:true});
  assert.equal(catalogue.isError===true,false,JSON.stringify(catalogue).slice(0,240));
  assert.equal(value(catalogue).item.id,'browser.readScoped');
  const schema=await tool('devaiaye_schema',{method:'browser.readScoped'});
  assert.match(JSON.stringify(value(schema)),/includeDescendantFrames/);
  const stats=await tool('devaiaye_result',{mode:'stats'});
  assert.equal(stats.isError===true,false);
  const artifact=await tool('devaiaye_artifact',{method:'inspectBrowserArtifact',request:{kind:'fingerprint',path:server}});
  assert.equal(value(artifact).source.bytes,readFileSync(server).length);
  const browser=(action,s='cancelled',o)=>tool('devaiaye_browser',{action,session:s},o);
  const status=async()=>value(await browser('sessionStatus'));
  assert.equal((await status()).state,'unattached');
  if(slow){
   assert.equal(value(await browser('attach')).attached,true);
   const cancel=new AbortController();
   const first=browser('tabs','cancelled',{signal:cancel.signal}).then(x=>({x}),e=>({e}));
   await wait(()=>existsSync(join(dir,'running-cancelled')));
   assert.equal((await status()).state,'busy');
   const blocked=await browser('tabs');
   assert.equal(blocked.isError,true);assert.match(JSON.stringify(blocked),/SESSION_BUSY/);
   assert.equal(value(await browser('attach','independent')).attached,true);
   cancel.abort(new Error('client stopped waiting'));
   assert.ok((await first).e);
   await wait(async()=>(await status()).operation?.clientCancellationObserved===true);
   assert.equal((await status()).state,'busy');
   await writeFile(join(dir,'release'),'1',{flag:'wx'});
   await wait(async()=>(await status()).state==='idle');
  }
  await client.close();done=true;
  if(slow){
   await wait(()=>existsSync(join(dir,'detached-cancelled')));
   await access(join(dir,'detached-independent'));
  }
  console.log(JSON.stringify({clientSDK,serverSDK,mode,era,version,slow,tools:list.tools.length,requests:sent.map(m=>m.method)}));
 }finally{
  if(!done){
   await writeFile(join(dir,'release'),'1',{flag:'wx'}).catch(()=>{});
   await client.close().catch(()=>{});
  }
  await rm(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100});
 }
}
for(const serverSDK of [1,2]){
 await check(1,serverSDK,'default');
 await check(2,serverSDK,'default');
 await check(2,serverSDK,'auto');
 if(serverSDK===2)await check(2,serverSDK,'pin');
 await check(1,serverSDK,'default',true);
 if(serverSDK===2)await check(2,serverSDK,'pin',true);
}

async function notifications(serverSDK,modernMode){
 const {Client}=await load('client');
 const {StdioClientTransport}=await load('client/stdio');
 const options=modernMode?{versionNegotiation:{mode:{pin:modern}}}:{};
 const dir=await mkdtemp(join(tmpdir(),'devaiaye-notice-'));
 const env={DEVAIAYE_MCP_SDK:String(serverSDK),DEVAIAYE_STATE_DIR:dir,DEVAIAYE_PSL_MODE:'bundled',
  DEVAIAYE_UPDATE_DIR:join(dir,'updates'),CI:'',NODE_TEST_CONTEXT:'',DEVAIAYE_UPDATE_MODE:''};
 const client=new Client({name:'devaiaye-notice-probe',version:'1.0.0'},options);
 const transport=new StdioClientTransport({command:process.execPath,args:[server],env,stderr:'pipe'});
 const logs=[];
 let errorLog='';
 const {context,atomic}=await import('../update/core.mjs');
 let ctx;
 const prior=process.env.DEVAIAYE_UPDATE_DIR;
 try{
  process.env.DEVAIAYE_UPDATE_DIR=env.DEVAIAYE_UPDATE_DIR;
  ctx=await context(root);
  assert.ok(ctx.stateDir.startsWith(env.DEVAIAYE_UPDATE_DIR));
 }finally{if(prior===undefined)delete process.env.DEVAIAYE_UPDATE_DIR;else process.env.DEVAIAYE_UPDATE_DIR=prior;}
 const refresh=async latest=>{
  const checked=Date.now();
  await atomic(join(ctx.stateDir,'cache.json'),{dependencies:{checked,at:checked,
   value:[{name:'fixture-notice',installed:'1.0.0',latest,owner:'package',upstreamObservedAt:checked}]}});
 };
 const cached=async()=>value(await client.callTool({name:'devaiaye_update_status',arguments:{}}));
 const confirmed=async v=>(await cached()).notifications.some(n=>n.name==='fixture-notice'&&n.version===v&&n.state==='announced');
 try{
  await refresh('1.0.1');
  transport.stderr.on('data',x=>{errorLog+=x.toString();});
  const start=transport.start.bind(transport);
  transport.start=async()=>{
   const receive=transport.onmessage;
   transport.onmessage=(m,...rest)=>{logs.push(m);return receive(m,...rest);};
   return start();
  };
  await client.connect(transport);
  await client.listTools();
  assert.equal(client.getProtocolEra(),modernMode?'modern':'legacy');
  await wait(()=>confirmed('1.0.1'));
  if(modernMode)assert.match(errorLog,/fixture-notice 1\.0\.1/);
  else{
   assert.match(logs.find(m=>m.result?.protocolVersion)?.result.instructions,/fixture-notice 1\.0\.1/);
   await client.setLoggingLevel('error');
  }
  await refresh('1.0.2');
  if(!modernMode){
   await delay(3100);
   assert.equal(await confirmed('1.0.2'),false);
   assert.ok(!logs.some(m=>m.method==='notifications/message'&&/fixture-notice 1\.0\.2/.test(m.params.data)));
   await client.setLoggingLevel('notice');
  }
  await wait(()=>confirmed('1.0.2'));
  if(modernMode){
   assert.equal(logs.some(m=>m.method==='notifications/message'),false);
   assert.equal(errorLog.split('\n').filter(l=>/fixture-notice 1\.0\.2/.test(l)).length,1);
  }else{
   const sent=logs.filter(m=>m.method==='notifications/message'&&m.params.logger==='updates'&&m.params.level==='notice');
   assert.equal(sent.length,1);assert.match(sent[0].params.data,/fixture-notice 1\.0\.2/);
  }
  console.log(JSON.stringify({serverSDK,modernMode,receipt:'1.0.2',delivery:modernMode?'stderr':'logging'}));
 }finally{await client.close();await rm(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100});}
}

function boundary(serverSDK){
 const run=(input,overrides={})=>spawnSync(process.execPath,[server],{input,encoding:'utf8',timeout:18000,windowsHide:true,
  env:{...process.env,DEVAIAYE_MCP_SDK:String(serverSDK),DEVAIAYE_UPDATE_MODE:'manual',...overrides}});
 const init={id:1,jsonrpc:'2.0',method:'initialize',params:{protocolVersion:legacy,clientInfo:{name:'probe',version:'1.0'},capabilities:{}}};
 const msg=JSON.stringify(init)+'\n';
 const check=(r,event,reason)=>{
  assert.ifError(r.error);assert.equal(r.status,2,r.stderr.slice(-380));
  const rows=r.stderr.split('\n').filter(l=>l.startsWith('{')).map(l=>JSON.parse(l));
  const failure=rows.find(x=>x.event==='mcp-'+event+'-rejected');
  assert.ok(failure,r.stderr.slice(-380));assert.match(JSON.stringify(failure),reason);
 };
 check(run(msg.replace('"id":1','"id":1,"id":2')),'input',/duplicate/);
 check(run(' '.repeat(10485761)+msg),'input',/bytes-budget/);
 check(run(msg,{DEVAIAYE_MCP_OUTPUT_MAX_BYTES:'28'}),'output',/output-budget-exceeded/);
 const broken=run(msg,{DEVAIAYE_MCP_SDK:'unavailable'});
 assert.notEqual(broken.status,0);assert.match(broken.stderr,/must be 1/);
 console.log(JSON.stringify({serverSDK,inputLimits:true,outputLimits:true}));
}
for(const serverSDK of [1,2]){
 boundary(serverSDK);
 await notifications(serverSDK,false);
 if(serverSDK===2)await notifications(2,true);
}
