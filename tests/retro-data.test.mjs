import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {parseJSON066} from '../tools/data-boundary066.mjs';
import {parseTrialJSON} from '../tools/compare-trials.mjs';
import {auditConformance073} from '../tools/opencli-workflows073.mjs';
import {validateOutputContract073} from '../tools/opencli-data073.mjs';
import {qualifyOutcome,qualifyCoverage,evaluateFreshness,compareRepresentations} from '../tools/ai-evidence.mjs';
import {compareViews,commonEvidence} from '../tools/evidence-expansion062.mjs';
import {createExecutionMetrics,recordExecution,finishExecutionMeasurement,compareExecutionRuns} from '../tools/execution-metrics.mjs';
import {assessExtractionCoverage} from '../tools/datamining057.mjs';
import {disposable,setup} from './fixtures/isolated-page.mjs';

test('Raw decimal discrimination survives CLI files and MCP frames in both operand orders',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'devaiaye-decimal-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'in.json');
 const exec=(name,args,input)=>spawnSync(process.execPath,[fileURLToPath(new URL('../bin/'+name+'.mjs',import.meta.url)),...args],
  {input,encoding:'utf8',timeout:30000,cwd:dir,env:{...process.env,DEVAIAYE_STATE_DIR:dir,DEVAIAYE_UPDATE_MODE:'manual',NO_UPDATE_NOTIFIER:'1'}});
 const method='validateOutputContract073';
 const init='{"jsonrpc":"2.0","method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"precision","version":"1"}},"id":1}\n{"jsonrpc":"2.0","method":"notifications/initialized","params":{}}\n';
 for(const [a,b,reject] of [['1.00000000000000001','1',true],['1','1.00000000000000001',true],['1.00','1e0',false]]){
  const raw='{"value":[{"č":'+a+'}],"contract":{"fields":[{"path":["č"],"equals":'+b+'}]}}';
  await writeFile(file,raw);
  const c=exec('devaiaye',['parity',method,'--request-file',file]);
  const m=exec('devaiaye-mcp',[],init+'{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"devaiaye_artifact","arguments":{"method":"'+method+'","request":'+raw+'}}}\n');
  for(const p of [c,m]){
   assert.ifError(p.error);
   if(reject){assert.notEqual(p.status,0);assert.match(p.stderr+p.stdout,/decimal-precision-loss/);assert.doesNotMatch(p.stdout,/passed/);}
   else{assert.equal(p.status,0,p.stderr);assert.match(p.stdout,/passed/);}
  }
 }
});

test('A bounded long significand can cancel the exponent without losing a digit',()=>{
 const n=1_000_001,zeros='0'.repeat(n);
 const one='1'+zeros+'e-'+n;
 const negative='-0.'+zeros+'1E+0000'+(n+1);
 const adjacent='1'+zeros+'1e-'+(n+1);
 for(const parse of [s=>parseJSON066(s,{decimalRoundTrip:true}),parseTrialJSON]){
  assert.deepEqual(parse('['+one+','+negative+']'),[1,-1]);
  assert.throws(()=>parse(adjacent),e=>(e.cause??e).diagnostic?.reason==='decimal-precision-loss');
  for(const [sign,reason]of [['+','unsafe-json-integer'],['-','number-underflow']])
   assert.throws(()=>parse('1e'+sign+'9'.repeat(10000)),e=>(e.cause??e).diagnostic?.reason===reason);
 }
 assert.throws(()=>parseJSON066(one,{decimalRoundTrip:true,maxBytes:n}),e=>e.diagnostic?.reason==='bytes-budget');
});

test('No applicable expectation cannot prove a contract or consume an absent option',async()=>{
 const audit=samples=>auditConformance073({includeRegistry:false,samples});
 const a={id:'a',actual:{x:0},expectations:[]};
 for(const expectations of [[],[{path:['y'],required:false}]]){
  const r=await audit([{...a,expectations}]);assert.equal(r.matchedSuppliedContracts,null);
  assert.equal(r.checks[0].state,'unverified');assert.equal(r.evaluatedCount,0);
 }
 const option={...a,id:'b',passedOptions:['flag'],consumedOptions:['flag']};
 const opts=await audit([option]);assert.equal(opts.checks[0].scope,'options-only');
 assert.equal(opts.matchedSuppliedContracts,true);
 assert.equal((await audit([option,a])).matchedSuppliedContracts,null);
 assert.equal((await audit([{...option,consumedOptions:[]},a])).matchedSuppliedContracts,false);
 const fields=[{path:['x'],equals:0}];
 const check=(value,plus={})=>validateOutputContract073({value,contract:{fields,...plus}});
 assert.equal(check([]).state,'unknown');assert.equal(check([]).evaluatedCount,0);
 assert.equal(check([],{expectedCount:0}).state,'passed');
 assert.equal(check([],{nonempty:true}).state,'failed');
 assert.equal(check([{}],{fields:[{path:['x'],required:false}]}).state,'unknown');
 assert.equal(check([{x:false}]).state,'failed');
 assert.equal(check([{x:0}]).evaluated.rowRules,1);
});

test('An identity needs meaningful content without normalizing valid multilingual keys',()=>{
 const valid={source:'org',document:'1',query:'q'};
 for(const value of ['\u200B','\u034F\u200D','\u2067\t\u2060','0','پنج\u200cشنبه','👩‍💻','e\u0301']){
  const ok=!value.startsWith('\u200B')&&!value.startsWith('\u034F')&&!value.startsWith('\u2067');
  const identity={...valid,source:value}, key={record:value,authContext:'x',clockDomain:'t'};
  const a=qualifyOutcome({identity:valid,intent:{...key,expected:0,time:1},readback:{...key,value:0,version:'v',time:2,current:true,cached:false}});
  assert.equal(a.state,ok?'readback_matches':'unknown');
  assert.equal(a.intent.record,value);
  assert.equal(qualifyCoverage({identity,interval:{start:0,end:1},scope:{description:'here',ready:true,complete:true,accessible:true,truncated:false,gaps:[]},matches:0}).state,ok?'not_found_in_scope':'unknown');
  const f=evaluateFreshness({identity,dependencies:[{key:'test',observed:'A',current:'A'}],observer:{complete:true,gaps:[]}});
  assert.equal(f.state==='valid_for_supplied_dependencies',ok);
  const obs={record:value,field:'x',unit:'cm',interval:{start:0,end:1,clockDomain:'t'},value:'0'};
  const r=compareRepresentations({identity:valid,observations:['web','book'].map(representation=>({...obs,representation}))});
  assert.equal(r.state==='agreement',ok);
  const view={sourceRef:'a',representation:'text',scope:'here',context:value,observedAt:'2026-03-29T01:00:00Z',status:'observed',value:''};
  const v=()=>compareViews({fact:'sample',views:[{...view,id:'a'},{...view,id:'b'}]});
  if(ok)assert.equal(v().pairs[0].relation,'matching-values');else assert.throws(v,/Invalid view/);
 }
});

test('Virtual rows reject invisible keys on either side including count-only traversal',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 await page.evaluate(()=>{window.rev="v1";});
 const base={versionPath:['rev'],expectedVersion:'v1',containerSelector:'#grid',rowSelector:'div',idAttribute:'data-key',acknowledgeScroll:true,expectedDocument:(await c.identity(1)).document,settleMs:1};
 for(const [id,valid] of [['\u200B',false],['\u200C\u2060',false],['پنج\u200cشنبه',true],['0',true]]){
  await set('<div id="grid" style="overflow-y:auto;height:120px"><div data-key="'+id+'">text</div></div>');
  const count=async extra=>(await c.traverseVirtualList(1,{...base,...extra})).result;
  assert.equal((await count({expectedCount:1})).complete,valid);
  const coverage=()=>assessExtractionCoverage({observedIds:[id],declaredTotal:1});
  if(valid)assert.equal(coverage().observedUnique,1);else assert.throws(coverage,/IDs/);
  for(const spec of [{expectedIds:[id]},{expectedRows:[{id,text:'text'}]}]){
   if(valid)assert.equal((await count(spec)).complete,true);
   else await assert.rejects(count(spec),/nonblank|reference rows/);
  }
  if(!valid)assert.equal((await count({expectedIds:['X']})).complete,false);
 }
});

test('Usage origins distinguish zero, missing, altered and fractional counts on both paths',()=>{
 const m=createExecutionMetrics();recordExecution(m,{elapsedMs:0.03});
 const run=usage=>finishExecutionMeasurement(m,{fixture:'demo',accepted:true,acceptedOutput:0,usage});
 const base=run({source:'tool-receipt',inputTokens:16,billedCredits:0.00004}),none=run();
 const zero=run({source:'caller-supplied',inputTokens:0,billedCredits:0});
 assert.equal(compareExecutionRuns(base,zero).comparisons.inputTokens.ratio,0);
 assert.equal(compareExecutionRuns(base,none).comparisons.inputTokens.state,'unmeasured');
 for(const k of ['inputTokens','modelTurns','outputTokens']){
  assert.throws(()=>run({source:'tool-receipt',[k]:0.5}),/Invalid measured/);
  assert.throws(()=>compareExecutionRuns(base,{...none,metrics:{...none.metrics,[k]:0}}),/Unmeasured/);
 }
 for(const change of [{inputTokens:0},{nativeCalls:0.5},{failedCalls:2},{observedMaxOwnRSSBytes:1.5}]){
  assert.throws(()=>compareExecutionRuns({...base,metrics:{...base.metrics,...change}},none),/Invalid measured|Inconsistent usage|exceeds/);
 }
 const sum=cost=>commonEvidence({receipts:[{id:'one',cost}]});
 for(const k of ['requests','roundTrips','bytes','chars','storedBytes','modelTokens'])assert.throws(()=>sum({[k]:0.5}),/Invalid cost/);
 assert.equal(sum({elapsedMs:0.1,billing:0.01}).cost.billing.knownSubtotal,0.01);
});

test('stable scroll needs the target event and a render, even at zero settle time',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 for(const variant of ['silent','forged','frame-change','unchanged']){
  await set('<div id="grid" style="height:80px;overflow:auto"><div data-key="1" style="height:135px">before</div></div>');
  await page.evaluate(v=>{
   window.rev='source'; window.framesSeen=0;
   const box=document.querySelector('#grid');
   if(['silent','forged'].includes(v)){
    let pos=0;
    Object.defineProperty(box,'scrollTop',{configurable:true,get(){return pos;},set(x){
     pos=x;
     if(v==='forged')setTimeout(()=>box.dispatchEvent(new Event('scroll')),0);
    }});
   }else box.addEventListener('scroll',()=>requestAnimationFrame(()=>{
    window.framesSeen++;
    if(v==='frame-change')box.firstChild.textContent='after';
   }),{once:true});
  },variant);
  const {result:r}=await c.traverseVirtualList(1,{containerSelector:'#grid',rowSelector:'div',idAttribute:'data-key',
   acknowledgeScroll:true,expectedIds:['1'],requireStableContent:true,expectedDocument:(await c.identity()).document,
   versionPath:['rev'],expectedVersion:'source',settleMs:0,maxWindows:2,timeoutMs:4000});
  assert.equal(r.complete,variant==='unchanged',JSON.stringify({variant,r}));
  const observed=['unchanged','frame-change'].includes(variant);
  assert.equal(r.contentCheck.state,!observed?'incomplete':variant==='frame-change'?'changed':'stable-observations');
  assert.equal(r.scrollEvidence.requested,1);
  assert.equal(r.scrollEvidence.observed,Number(observed));
  assert.equal(r.scrollEvidence.rendered,Number(observed));
  assert.equal(await page.evaluate(()=>window.framesSeen),Number(observed));
  assert.equal(r.restoration,'restored');
  if(!observed)assert.equal(r.stop,'scroll-update-unverified');
  if(variant==='frame-change')assert.equal(r.rows[0].text,'after');
 }
});
