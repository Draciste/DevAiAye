import test from 'node:test';
import assert from 'node:assert/strict';
import {disposable,setup} from './fixtures/isolated-page.mjs';
import {debugDevRuntime} from '../tools/debug-dev-runtime.mjs';
import {scriptOrigin,projectSites} from '../tools/script-coordinates.mjs';

test('Generated resource coordinates are not shifted twice or borrowed across tabs, claims or sessions',()=>{
 const c={session:'a',leases:new Map([[1,{connectionDocument:'x',claimGeneration:'v1'}]])};
 const s=scriptOrigin(c,1,{url:'https://test.invalid/',document:'doc'},'child',{scriptId:'2',startLine:5,startColumn:43});
 const result={scriptId:'2',documentKey:s.documentKey,childSession:'child',positions:[{lineNumber:5,columnNumber:44}]};
 assert.deepEqual(projectSites(c,1,result,s,'resource').positions,result.positions);
 assert.deepEqual(projectSites(c,1,result,s,'script').positions,[{lineNumber:10,columnNumber:44}]);
 assert.deepEqual(projectSites(c,1,result,null).positions,[]);
 for(const change of [{childSession:'other'},{scriptId:'1'},{startLine:0},{startColumn:0}]){
  assert.throws(()=>projectSites(c,1,result,{...s,...change}),{code:'DEBUG_SCRIPT_ORIGIN'});
 }
 assert.throws(()=>projectSites(c,2,result,s),{code:'DEBUG_SCRIPT_ORIGIN'});
 c.leases.get(1).claimGeneration='v2';
 assert.throws(()=>projectSites(c,1,result,s),{code:'DEBUG_SCRIPT_ORIGIN'});
});

test('Inline logpoints use actual parsed offsets, hit before increment and are removed from Chrome',disposable,async t=>{
 const {client:c,page}=await setup(t);
 const session=await page.context().newCDPSession(page);
 const scripts=[],listeners=new Set(),messages=[];
 session.on('Debugger.scriptParsed',p=>{if(p.sourceMapURL?.startsWith('data:application/json;base64,'))scripts.push(p);});
 session.on('Runtime.consoleAPICalled',p=>{
  if(p.type!=='debug')return;
  messages.push(p.args[1]?.value);
  for(const l of listeners)l({tabId:1},'Runtime.consoleAPICalled',p);
 });
 await session.send('Debugger.enable');await session.send('Runtime.enable');
 const original=globalThis.chrome;
 try{
  // Only the extension envelope is simulated. The script, source, transport
  // events, breakpoint installation and subsequent evaluation are Chromium's.
  globalThis.chrome={tabs:{getCurrent:async()=>({id:9})},
   runtime:{getContexts:async()=>[{documentId:'source',tabId:9}],sendMessage:async()=>({connections:[{connectedTabIds:[9,1]}]})},
   debugger:{sendCommand:(_ctx,method,p)=>session.send(method,p),onEvent:{addListener:x=>listeners.add(x),removeListener:x=>listeners.delete(x)}}};
  c.cdp=(_,method,p)=>session.send(method,p);
  c.debugRuntimeCall=r=>debugDevRuntime(r);
  c.watch=async()=>({handle:{id:'local'}});
  c.readWatch=async()=>({entries:scripts.slice(-1).map(params=>({source:{tabId:1},params})),dropped:0});
  c.closeWatch=async()=>({closed:true,reset:false});
  for(const [main,mappings,line,column] of [['function demo(){let value=4;value+=1;return value;}','4BAAA',0,28],
    ['function demo(){\n let value=4;\n value+=1;\n return value;\n}',';;AAAA',2,1]]){
   const map={version:3,file:'demo.js',names:[],sources:['main.ts'],mappings};
   const src=main+'\n//# sourceMappingURL=data:application/json;base64,'+Buffer.from(JSON.stringify(map)).toString('base64')+'\n';
   const n=scripts.length;
   const url='https://observation.invalid/code-'+n;
   await page.route(url,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html>\n\n\n🚙<script>'+src+'</script>'}));
   await page.goto(url);
   await page.waitForFunction(()=>typeof demo==='function');
   assert.equal(scripts.length,n+1);
   const {scriptId,startLine,startColumn}=scripts.at(-1);
   assert.ok(startLine>0&&startColumn>0);
   const lookup={scriptId,source:'main.ts',line:0,column:0};
   const {origin,documentKey,scriptSha256,mapSha256}=await c.resolveMappedLogpoint(1,lookup);
   const opts={...lookup,origin,documentKey,scriptSha256,mapSha256,expression:'value',acknowledgeExpression:true};
   await assert.rejects(c.setMappedLogpoint(1,{...opts,origin:{...origin,startLine:0}}),{code:'DEBUG_SCRIPT_ORIGIN'});
   const receipt=await c.setMappedLogpoint(1,opts),count=messages.length;
   try{
    assert.deepEqual(receipt.locations,[{scriptId,lineNumber:startLine+line,columnNumber:column+(line===0?startColumn:0)}]);
    assert.equal(await page.evaluate(()=>demo()),5);
    const read=await c.readLogpoint(receipt.handle);
    assert.deepEqual(read.entries.map(x=>x.args[0].value),[4]);
   }finally{assert.equal((await c.closeLogpoint(receipt.handle)).state,'closed');}
   assert.equal(await page.evaluate(()=>demo()),5);
   assert.deepEqual(messages.slice(count),[4]);
  }
 }finally{
  if(original===undefined)delete globalThis.chrome;else globalThis.chrome=original;
  await session.detach();
 }
});
