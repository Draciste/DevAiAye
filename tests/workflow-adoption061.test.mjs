import {validationReceipt,observeGuard} from '../tools/workflow-guard.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {workflow061Methods as m,workflow061OfflineDispatch as offline} from '../tools/workflow-adoption061.mjs';
import {runBatch} from '../tools/batch-runner047.mjs';
import {batch047Methods} from '../tools/browser-batch047.mjs';
const tmp=()=>mkdtemp(path.join(os.tmpdir(),'workflow061-'));
const recipe={schemaVersion:1,id:'records',host:'example.com',revision:1,expiresAt:'2099-01-01T00:00:00.000Z',strategy:{kind:'records',options:{rowSelector:'.row',fields:{id:{},name:{}}}},assertions:[{path:['results'],exists:true}]};
const adapter={version:1,id:'site',revision:1,sourceOrigin:'https://example.com',dataScope:'public-records',recipe,fields:{id:'string',name:'string'},recordKey:'id',pagination:{kind:'explicit'},auth:{kind:'public'}};
const binding=source=>({state:'matching-acquisition',original:source,current:source,acquiredSources:[source,source]});
const pack=rows=>({coverage:{truncated:false},results:[{result:{rows,coverage:{truncated:false}}}]});
test('malformed Retry-After holds only its origin across runs until explicit reconciliation',async t=>{
 const directory=await tmp();
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const c=client(),start=Date.now();
 let now=start,requests=0;
 t.mock.method(Date,'now',()=>now);
 c.runSourceRecipe=async()=>{
  requests++;
  throw Object.assign(Error('limited'),{status:503,retryAfter:'not a date'});
 };
 const a=await c.processAcquisitionQueue(1,{directory,queueId:'origin-a',items:[{id:'a',adapter}],minIntervalMs:0});
 assert.equal(a.items[0].reason,'retry-after-review-required');
 assert.equal(a.items[0].retryAt,null);
 assert.equal(a.items[0].retryAfter.state,'invalid');
 now+=10000;
 const next={directory,queueId:'origin-b',items:[{id:'b',adapter}],minIntervalMs:0};
 const separate=await client().processAcquisitionQueue(1,next);
 assert.equal(separate.items[0].state,'deferred');
 assert.equal(separate.items[0].retryAfter.origin,adapter.sourceOrigin);
 assert.equal(requests,1);
 await offline.resolveQueue061({directory,queueId:'origin-a',itemId:'a',outcome:'abandon',evidence:'Fixture header is malformed',retryAfterResolution:'use-backoff'});
 const resolved=await client().processAcquisitionQueue(1,next);
 assert.equal(resolved.items[0].retryAt,now+1000);
 assert.equal(resolved.items[0].retryAfter,undefined);
});

test('an unrepresentably long valid Retry-After cannot be changed to a short fallback',async t=>{
 const directory=await tmp();
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const c=client();
 c.runSourceRecipe=async()=>{throw Object.assign(Error('limited'),{status:429,retryAfter:'9007199254740992'});};
 const stopped=await c.processAcquisitionQueue(1,{directory,queueId:'origin-a',items:[{id:'a',adapter}],minIntervalMs:0});
 assert.equal(stopped.items[0].retryAfter.state,'above-budget');
 assert.equal(stopped.items[0].retryAt,null);
 await assert.rejects(offline.resolveQueue061({directory,queueId:'origin-a',itemId:'a',outcome:'abandon',evidence:'Fixture delay',retryAfterResolution:'use-backoff'}),
  {code:'QUEUE_RETRY_AFTER_RESOLUTION_UNAVAILABLE'});
});

test('deferred and mismatched queue entries do not spend the dispatch limit',async t=>{
 const directory=await tmp();t.after(()=>rm(directory,{recursive:true,force:true}));
 const c=client();
 const options={directory,queueId:'work',minIntervalMs:0};
 const start=Date.now();let now=start,reads=0;
 t.mock.method(Date,'now',()=>now);
 c.runSourceRecipe=async()=>{
  reads++;
  throw Object.assign(Error('limited'),{status:429,retryAfter:'172800'});
 };
 const limited=await c.processAcquisitionQueue(1,{...options,queueId:'seed',items:[{id:'limited',adapter}]});
 assert.equal(limited.items[0].retryAt,start+172800000);
 now+=86400001;
 const current={url:'https://other.example/list',document:'1'};
 c.identity=async()=>current;
 c.runSourceRecipe=async()=>{reads++;return {state:'verified-sample',sourceBinding:binding(current),result:pack([{id:'1',name:'item'}])};};
 const other={...adapter,sourceOrigin:'https://other.example',recipe:{...recipe,host:'other.example'}};
 const mismatch={...adapter,sourceOrigin:'https://third.example',recipe:{...recipe,host:'third.example'}};
 const result=await c.processAcquisitionQueue(1,{...options,items:[
  {id:'deferred',adapter},{id:'mismatch',adapter:mismatch},{id:'eligible',adapter:other}
 ]});
 assert.deepEqual(result.items.map(item=>item.state),['deferred','source-mismatch','completed']);
 assert.equal(result.items[0].retryAt,start+172800000);
 assert.equal(result.dispatched,1);
 assert.equal(reads,2);
});

test('expired queued adapters cannot retry, and historical completed rows stay readable',async t=>{
 const directory=await tmp();t.after(()=>rm(directory,{recursive:true,force:true}));
 const c=client(),scope={directory,queueId:'expiry'},expiresAt='2026-11-22T12:00:00Z';
 const expiring={...adapter,recipe:{...recipe,expiresAt}};
 let now=Date.parse(expiresAt)-1000;
 t.mock.method(Date,'now',()=>now);
 const queued=await c.processAcquisitionQueue(1,{...scope,minIntervalMs:0,
  items:['completed','pending','later'].map(id=>({id,adapter:expiring}))});
 assert.equal(queued.dispatched,1);
 assert.equal(c.calls,1);

 now=Date.parse(expiresAt);
 const pending={...scope,itemId:'pending'};
 const pendingState=await offline.readQueue061(pending);
 assert.deepEqual([pendingState.state,pendingState.adapterState,pendingState.adapterExpiresAt],['pending','expired',expiresAt]);
 await assert.rejects(offline.resolveQueue061({...pending,outcome:'retry-read',evidence:'Reviewed expiry'}),{code:'SITE_ADAPTER_EXPIRED'});
 assert.equal((await offline.resolveQueue061({...pending,outcome:'abandon',evidence:'Revision expired before dispatch'})).state,'abandoned');

 const blocked=await c.processAcquisitionQueue(1,{...scope,minIntervalMs:0});
 assert.equal(blocked.dispatched,0);
 assert.deepEqual(blocked.items.map(x=>[x.id,x.state,x.reason,x.adapterState]),[['later','blocked','adapter-expired','expired']]);
 await assert.rejects(offline.resolveQueue061({...scope,itemId:'later',outcome:'retry-read',evidence:'Reviewed block'}),{code:'SITE_ADAPTER_EXPIRED'});
 assert.equal(c.calls,1);
 const earlier=await offline.readQueue061({...scope,itemId:'completed'});
 assert.equal(earlier.state,'completed');
 assert.equal(earlier.adapterState,'expired');
 assert.deepEqual(earlier.rows,[{id:'1',name:'A'}]);

 const fresh={...adapter,revision:2,recipe:{...recipe,revision:2}};
 const replacement=await c.processAcquisitionQueue(1,{...scope,minIntervalMs:0,items:[{id:'new-item',adapter:fresh}]});
 assert.equal(replacement.dispatched,1);
 assert.equal(replacement.items[0].state,'completed');
 assert.equal(c.calls,2);
});

test('same-origin acquisition source mismatch keeps navigation and withholds rows',async t=>{
 const directory=await tmp();t.after(()=>rm(directory,{recursive:true,force:true}));
 const c=client(),source={url:'https://example.com/one',document:'one'},unrelated={url:'https://example.com/two',document:'two'};
 const item={id:'nav',adapter,url:source.url,acknowledgeNavigation:true};
 let nav=0,reads=0;
 c.leases=new Map([[1,{owned:true,claimGeneration:'fixture'}]]);
 c.targetCode=async(_id,body)=>{assert.match(body,/performance\.timeOrigin/);return body;};
 c.identity=async()=>source;
 c.run=async(_body,{admissionGuard})=>{admissionGuard();nav++;return {status:200,url:source.url,responseURL:source.url,source};};
 c.runSourceRecipe=async()=>{
  reads++;
  return {state:'verified-sample',sourceBinding:{state:'matching-acquisition',original:source,current:source,acquired:[source.document,source.document],acquiredSources:[unrelated,unrelated]},result:pack([{id:'2',name:'unrelated'}])};
 };
 const options={directory,queueId:'work',items:[item],minIntervalMs:0};
 const result=await c.processAcquisitionQueue(1,options);
 assert.equal(result.items[0].state,'partial');
 assert.deepEqual(result.items[0].rows,[]);
 assert.equal(result.items[0].navigation.document,'one');
 assert.equal(nav,1);
 assert.equal(reads,1);
 await offline.resolveQueue061({directory,queueId:'work',itemId:'nav',outcome:'retry-read',evidence:'Original document still selected'});
 c.runSourceRecipe=async()=>({state:'verified-sample',sourceBinding:binding(source),result:pack([{id:'1',name:'matched'}])});
 const retry=await c.processAcquisitionQueue(1,options);
 assert.equal(retry.items[0].state,'completed');
 assert.equal(retry.items[0].navigation,undefined);
 assert.equal(retry.items[0].rows[0].name,'matched');
 assert.equal(nav,1);
});

test('claim replacement while preparing a queue navigation prevents dispatch',async t=>{
 const directory=await tmp();t.after(()=>rm(directory,{recursive:true,force:true}));
 const c=client();
 c.leases=new Map([[1,{owned:true,claimGeneration:'original'}]]);
 c.targetCode=async(_id,body)=>{c.leases.set(1,{owned:true,claimGeneration:'replacement'});return body;};
 c.run=async()=>assert.fail('The replacement claim does not authorize the original navigation');
 const item={id:'nav',adapter,url:'https://example.com/one',acknowledgeNavigation:true};
 const result=await c.processAcquisitionQueue(1,{directory,queueId:'work',items:[item],minIntervalMs:0});
 assert.equal(result.items[0].state,'blocked');
 assert.equal(result.items[0].reason,'CLAIM_CHANGED');
 assert.equal(c.calls,0);
});

test('overlong rows and aggregate queue data retain readable partial terminal evidence',async t=>{
 const directory=await tmp();t.after(()=>rm(directory,{recursive:true,force:true}));
 const c=client();
 for(const [id,rows,reason] of [
  ['long-row',[{id:'1',name:'x'.repeat(65536)}],'QUEUE_RESULT_PAGE_BUDGET'],
  ['long-result',Array.from({length:70},(_,i)=>({id:String(i),name:'x'.repeat(63000)})),'QUEUE_RESULT_STATE_BUDGET']
 ]){
  c.records=rows;
  const options={directory,queueId:'work',items:[{id,adapter}],minIntervalMs:0};
  const result=await c.processAcquisitionQueue(1,options);
  assert.equal(result.items[0].state,'partial');
  assert.equal(result.items[0].reason,reason);
  const saved=await offline.readQueue061({directory,queueId:'work',itemId:id});
  assert.equal(saved.reason,reason);
  assert.deepEqual(saved.rows,[]);
 }
 const state=JSON.parse(await readFile(path.join(directory,'acquisition-coordination061.json'),'utf8'));
 assert.deepEqual(state.records,{});
});
function client(){let calls=0,records=[{id:'1',name:'A'}],account='one';return { ...m,identity:async()=>({url:'https://example.com/list',document:'1'}),sessionAuth:async()=>({state:'logged-in-indicator',selectorKey:'x',indicators:{}}),waitForState:async()=>({state:'ready'}),extract:async(_t,r)=>pack(r.account?[{account}]:records),async runSourceRecipe(tabId){calls++;const identity=await this.identity(tabId);await new Promise(r=>setTimeout(r,20));return {state:'verified-sample',sourceBinding:binding(identity),result:pack(records)};},get calls(){return calls;},set records(v){records=v;},set account(v){account=v;},batchPreflight:async(_t,o)=>{const {compileBatchPlan}=await import('../tools/batch-runner047.mjs');return compileBatchPlan({...o.plan,source:o.plan.source??'bound-source'});},runWorkflow:async(_t,o)=>o};}
test('adapter validates sample fields, duplicate keys and partial pages',async()=>{const c=client();assert.equal((await c.runSiteAdapter(1,{adapter})).state,'verified-sample');c.records=[{id:'1',name:'A'},{id:'1',name:'B'}];assert.ok((await c.runSiteAdapter(1,{adapter})).issues.includes('duplicate-or-missing-record-key'));c.runSourceRecipe=async()=>({state:'verified-sample',result:{...pack([]),coverage:{truncated:true}}});assert.ok((await c.runSiteAdapter(1,{adapter})).issues.includes('incomplete'));});
test('concurrent queues coordinate, deduplicate records and retain changed records',async()=>{const dir=await tmp(),c=client();try{const run=(queueId,items)=>c.processAcquisitionQueue(1,{directory:dir,queueId,items,limit:1,minIntervalMs:0});const [a,b]=await Promise.all([run('a',[{id:'a',adapter,shareRecords:true}]),run('b',[{id:'b',adapter,shareRecords:true}])]);assert.equal(c.calls,2);assert.equal(a.items[0].rows.length+b.items[0].rows.length,1);c.records=[{id:'1',name:'changed'}];const d=await run('c',[{id:'c',adapter,shareRecords:true}]);assert.equal(d.items[0].rows[0].name,'changed');}finally{await rm(dir,{recursive:true,force:true});}});
test('unknown outcome is retained and never replayed without reconciliation',async()=>{const dir=await tmp(),c=client();try{let count=0;c.runSourceRecipe=async()=>{count++;throw Error('lost reply');};const o={directory:dir,queueId:'a',items:[{id:'a',adapter}],minIntervalMs:0};assert.equal((await c.processAcquisitionQueue(1,o)).items[0].state,'unknown');assert.equal((await c.processAcquisitionQueue(1,o)).unresolved[0].state,'unknown');assert.equal(count,1);await offline.resolveQueue061({directory:dir,queueId:'a',itemId:'a',outcome:'retry-read',evidence:'Read-only request independently reviewed'});await c.processAcquisitionQueue(1,o);assert.equal(count,2);}finally{await rm(dir,{recursive:true,force:true});}});
test('validated plan and redacted export bind to verified completed journal',async()=>{const dir=await tmp(),c=client();try{const plan={preset:'read',source:'bound-source',steps:[{id:'one',kind:'read',method:'extract',args:{secret:'example'},postcondition:{selector:'.ready'}}]};const guard={auth:{selectors:{loggedIn:'.user'},expected:'logged-in-indicator'},authRecordRecipe:{account:true},recordRecipe:{},recordKey:'id',recordValue:'1',condition:{selector:'.ready'}};await runBatch(plan,{directory:dir,adapter:{prepareValidation:async state=>{state.validation=validationReceipt(state,guard,await observeGuard(c,1,guard));},methods:{extract:'read'},execute:async()=>({ok:true}),check:async()=>({ready:true})}});const cache=await c.saveValidatedPlan(1,{plan,checkpointDirectory:dir,guard,workflowOptions:{persist:true,auth:guard.auth}});assert.equal((await c.runValidatedPlan(1,{cache,runId:'new'})).runId,'new');c.records=[{id:'1',name:'new'}];await assert.rejects(c.runValidatedPlan(1,{cache,runId:'new'}),{code:'WORKFLOW_CACHE_STALE'});c.records=[{id:'1',name:'A'}];c.account='two';await assert.rejects(c.runValidatedPlan(1,{cache,runId:'new'}),{code:'WORKFLOW_CACHE_STALE'});const out=await offline.exportWorkflow061({plan,checkpointDirectory:dir});assert.ok(!JSON.stringify(out).includes('example'));const bound=offline.bindWorkflow061({recipe:out,values:{value1:'bound-source',value2:{secret:'example'},value3:{selector:'.ready'}}});assert.deepEqual(bound.plan,plan);}finally{await rm(dir,{recursive:true,force:true});}});

test('429 honors Retry-After across participating queues',async()=>{const dir=await tmp(),c=client();try{let calls=0;c.runSourceRecipe=async()=>{calls++;throw Object.assign(Error('limited'),{status:429,retryAfter:'10'});};const x=await c.processAcquisitionQueue(1,{directory:dir,queueId:'one',items:[{id:'a',adapter}],minIntervalMs:0});assert.equal(x.items[0].reason,'http-backoff');const y=await c.processAcquisitionQueue(1,{directory:dir,queueId:'two',items:[{id:'b',adapter}],minIntervalMs:0});assert.equal(y.items[0].state,'deferred');assert.equal(calls,1);}finally{await rm(dir,{recursive:true,force:true});}});
test('independent processes share the origin lock and record deduplication',async()=>{const {execFile}=await import('node:child_process');const {promisify}=await import('node:util');const run=promisify(execFile),dir=await tmp();try{const moduleURL=new URL('../tools/workflow-adoption061.mjs',import.meta.url).href;const code=`import {workflow061Methods as m} from ${JSON.stringify(moduleURL)}; const adapter=${JSON.stringify(adapter)};const source={url:'https://example.com/list',document:'1'};const c={...m,identity:async()=>source,runSourceRecipe:async()=>{await new Promise(r=>setTimeout(r,150));return {state:'verified-sample',sourceBinding:{state:'matching-acquisition',original:source,current:source,acquiredSources:[source,source]},result:{coverage:{truncated:false},results:[{result:{rows:[{id:'1',name:'A'}],coverage:{truncated:false}}}]}};}};const r=await c.processAcquisitionQueue(1,{directory:process.argv[1],queueId:process.argv[2],items:[{id:'a',adapter,shareRecords:true}],minIntervalMs:0});process.stdout.write(JSON.stringify(r));`;const [a,b]=await Promise.all([run(process.execPath,['--input-type=module','-e',code,dir,'one']),run(process.execPath,['--input-type=module','-e',code,dir,'two'])]);assert.equal(JSON.parse(a.stdout).items[0].rows.length+JSON.parse(b.stdout).items[0].rows.length,1);}finally{await rm(dir,{recursive:true,force:true});}});

test('expired login and stale guard fail closed; durable output can be read after a lost reply',async()=>{const dir=await tmp(),c=client();try{const secure={...adapter,auth:{kind:'indicator',selectors:{loggedIn:'.user'}}};c.sessionAuth=async()=>({state:'expired-indicator'});assert.deepEqual((await c.runSiteAdapter(1,{adapter:secure})).issues,['authentication-unavailable']);c.sessionAuth=async()=>({state:'logged-in-indicator'});const result=await c.processAcquisitionQueue(1,{directory:dir,queueId:'one',items:[{id:'a',adapter}],minIntervalMs:0});assert.equal(result.items[0].state,'completed');const page=await offline.readQueue061({directory:dir,queueId:'one',itemId:'a',limit:1});assert.equal(page.rows[0].id,'1');assert.equal(page.nextOffset,null);}finally{await rm(dir,{recursive:true,force:true});}});

test('navigation requires an owned tab and exact same-origin explicit URL',async()=>{const dir=await tmp(),c=client();try{const item={id:'nav',adapter,url:'https://example.com/page',acknowledgeNavigation:true};c.leases=new Map([[1,{owned:false}]]);let calls=0;c.run=async()=>{calls++;const source={url:item.url,document:'navigated'};c.identity=async()=>source;return {status:200,url:item.url,source};};c.targetCode=async(_t,body)=>body;const o={directory:dir,queueId:'one',items:[item],minIntervalMs:0};const blocked=await c.processAcquisitionQueue(1,o);assert.equal(blocked.items[0].reason,'QUEUE_NAVIGATION_NOT_AUTHORIZED');assert.equal(calls,0);await assert.rejects(c.processAcquisitionQueue(1,{...o,queueId:'other',items:[{...item,url:'https://outside.example/page'}]}));c.leases.set(1,{owned:true});const success=await c.processAcquisitionQueue(1,{...o,queueId:'two'});assert.equal(success.items[0].state,'completed');assert.equal(calls,1);}finally{await rm(dir,{recursive:true,force:true});}});
test('navigation 429 records Retry-After and requires explicit reconciliation before another dispatch',async()=>{const dir=await tmp(),c=client();try{let calls=0;const item={id:'nav',adapter,url:'https://example.com/limited',acknowledgeNavigation:true};c.leases=new Map([[1,{owned:true}]]);c.targetCode=async(_t,body)=>body;c.run=async()=>{calls++;return {status:429,retryAfter:'10',url:item.url};};const options={directory:dir,queueId:'one',items:[item],minIntervalMs:0};const a=await c.processAcquisitionQueue(1,options);assert.equal(a.items[0].reason,'http-backoff-review-required');assert.equal(a.items[0].state,'blocked');await c.processAcquisitionQueue(1,options);assert.equal(calls,1);assert.ok(a.items[0].retryAt>Date.now()+9000);}finally{await rm(dir,{recursive:true,force:true});}});
test('lost navigation reply is unknown and not resubmitted',async()=>{const dir=await tmp(),c=client();try{let calls=0;const item={id:'nav',adapter,url:'https://example.com/page',acknowledgeNavigation:true};c.leases=new Map([[1,{owned:true}]]);c.targetCode=async(_t,body)=>body;c.run=async()=>{calls++;throw Error('lost transport');};const options={directory:dir,queueId:'one',items:[item],minIntervalMs:0};assert.equal((await c.processAcquisitionQueue(1,options)).items[0].state,'unknown');assert.equal((await c.processAcquisitionQueue(1,options)).unresolved[0].state,'unknown');assert.equal(calls,1);}finally{await rm(dir,{recursive:true,force:true});}});

test('normal redirect and service worker provenance are recorded; out-of-origin stops extraction',async()=>{const dir=await tmp(),c=client();try{let target='https://example.com/final',count=0;const item={id:'page',adapter,url:'https://example.com/start',acknowledgeNavigation:true};c.leases=new Map([[1,{owned:true}]]);c.targetCode=async(_t,body)=>body;c.run=async()=>{const source={url:target,document:'redirected'};c.identity=async()=>source;return {status:200,url:target,responseURL:target,redirectCount:1,serviceWorker:true,source};};const original=c.runSourceRecipe;c.runSourceRecipe=async(...a)=>{count++;return original.apply(c,a);};const options={directory:dir,queueId:'one',items:[item],minIntervalMs:0};const a=await c.processAcquisitionQueue(1,options);assert.equal(a.items[0].state,'completed');assert.deepEqual(a.items[0].navigation,{mode:'normal',url:target,document:'redirected',status:200,redirectCount:1,redirectCountTruncated:false,serviceWorker:true,cache:'not-observed'});target='https://other.example/final';const b=await c.processAcquisitionQueue(1,{...options,queueId:'two'});assert.equal(b.items[0].reason,'source-mismatch');assert.equal(b.items[0].state,'partial');assert.equal(count,1);}finally{await rm(dir,{recursive:true,force:true});}});
test('strict mode selects no-redirect routing and records blocked redirect',async()=>{const dir=await tmp(),c=client();try{const item={id:'page',adapter,url:'https://example.com/start',acknowledgeNavigation:true,navigationMode:'strict'};c.leases=new Map([[1,{owned:true}]]);c.targetCode=async(_t,body)=>{assert.match(body,/maxRedirects:0/);return body;};c.run=async()=>({status:302,url:item.url,responseURL:item.url,redirectBlocked:true,redirectCount:0});const a=await c.processAcquisitionQueue(1,{directory:dir,queueId:'one',items:[item],minIntervalMs:0});assert.equal(a.items[0].reason,'http-error-302');assert.equal(a.items[0].navigation.redirectBlocked,true);}finally{await rm(dir,{recursive:true,force:true});}});

test('cache replay composes actual batch preflight and durable workflow with identical options',async()=>{const dir=await tmp();try{const base=client(),c={...base,...m,...batch047Methods,waitForState:async()=>({state:'ready',observed:await base.identity()}),dir,session:'fixture',env:{...process.env,LOCALAPPDATA:dir,XDG_STATE_HOME:dir},info:async()=>({extensionVersion:'test',connectionDocument:'connection'}),sessionAuth:async(_t,o)=>{assert.deepEqual(Object.keys(o),['selectors']);return {state:'logged-in-indicator',selectorKey:'fixture',indicators:{}};}};const guard={auth:{selectors:{loggedIn:'.user'},expected:'logged-in-indicator'},authRecordRecipe:{account:true},recordRecipe:{},recordKey:'id',recordValue:'1',condition:{selector:'.ready',count:1}};const workflowOptions={persist:true,auth:guard.auth,sourcePolicy:'document',minIntervalMs:0};const original={preset:'read',steps:[{id:'read',kind:'read',method:'extract',args:{rowSelector:'.row',fields:{id:{}}},postcondition:{selector:'.ready',count:1}}]};const pre=await c.batchPreflight(1,{...workflowOptions,validationGuard:guard,runId:'before',plan:original});const first=await c.runWorkflow(1,{...workflowOptions,validationGuard:guard,runId:'before',plan:pre.plan});assert.equal(first.status,'completed',JSON.stringify(first.steps));const cache=await c.saveValidatedPlan(1,{plan:pre.plan,checkpointDirectory:path.join(dir,'batches','before'),guard,workflowOptions});const replay=await c.runValidatedPlan(1,{cache,runId:'after'});assert.equal(replay.status,'completed');await assert.rejects(c.saveValidatedPlan(1,{plan:pre.plan,checkpointDirectory:path.join(dir,'batches','before'),guard,workflowOptions:{...workflowOptions,auth:{selectors:{loggedIn:'.other'},expected:'logged-in-indicator'}}}));}finally{await rm(dir,{recursive:true,force:true});}});
test('empty or mismatched checkpoint cannot qualify plan cache or export',async()=>{const dir=await tmp(),c=client();try{const plan={preset:'read',source:'bound-source',steps:[{id:'one',kind:'read',method:'extract',args:{}}]};await runBatch(plan,{directory:dir,adapter:{methods:{extract:'read'},execute:async()=>({ok:true})}});const file=path.join(dir,'batch-checkpoint.json'),state=JSON.parse(await readFile(file,'utf8'));state.steps=[];await writeFile(file,JSON.stringify(state));await assert.rejects(offline.exportWorkflow061({plan,checkpointDirectory:dir}));const guard={auth:{selectors:{loggedIn:'.user'},expected:'logged-in-indicator'},authRecordRecipe:{account:true},recordRecipe:{},recordKey:'id',recordValue:'1',condition:{selector:'.ready'}};await assert.rejects(c.saveValidatedPlan(1,{plan,checkpointDirectory:dir,guard,workflowOptions:{persist:true,auth:guard.auth}}));}finally{await rm(dir,{recursive:true,force:true});}});
test('queue corruption is rejected and record sharing defaults to queue isolation',async()=>{const dir=await tmp(),c=client();try{const run=(queueId)=>c.processAcquisitionQueue(1,{directory:dir,queueId,items:[{id:'a',adapter}],minIntervalMs:0});assert.equal((await run('one')).items[0].rows.length,1);assert.equal((await run('two')).items[0].rows.length,1);const file=path.join(dir,'acquisition-coordination061.json'),q=JSON.parse(await readFile(file,'utf8'));q.origins['https://example.com'].nextAt='corrupt';await writeFile(file,JSON.stringify(q));await assert.rejects(run('three'),/Corrupt origin/);assert.equal(c.calls,2);}finally{await rm(dir,{recursive:true,force:true});}});

test('export binding accepts arrays and null without confusing primitive or object types',()=>{const recipe={kind:'workflow-export061',version:1,slots:{array:{type:'array'},none:{type:'null'},flag:{type:'boolean'},number:{type:'number'}},template:{preset:'read',source:'fixture',steps:[{id:'one',kind:'read',method:'extract',args:{items:{$placeholder:'array'},none:{$placeholder:'none'},flag:{$placeholder:'flag'},number:{$placeholder:'number'}}}]}};const values={array:['a','b'],none:null,flag:false,number:0};assert.throws(()=>offline.bindWorkflow061({recipe,values}),{code:'WORKFLOW_VALUES_REVIEW_REQUIRED'});const compiled=offline.bindWorkflow061({recipe,values,approveChangedValues:true});assert.deepEqual(compiled.plan.steps[0].args,{items:['a','b'],none:null,flag:false,number:0});assert.throws(()=>offline.bindWorkflow061({recipe,values:{...values,array:{}}}),/Invalid placeholder/);assert.throws(()=>offline.bindWorkflow061({recipe,values:{...values,none:{}}}),/Invalid placeholder/);assert.throws(()=>offline.bindWorkflow061({recipe,values:{...values,flag:0}}),/Invalid placeholder/);assert.throws(()=>offline.bindWorkflow061({recipe,values:{...values,number:NaN}}),/Invalid placeholder/);});

test('adapter registry persists immutable revisions, lists bounded metadata and runs loaded adapter',async()=>{const dir=await tmp(),c=client();try{const a=await offline.saveSiteAdapter({directory:dir,adapter});assert.equal(a.state,'saved');assert.equal((await offline.saveSiteAdapter({directory:dir,adapter})).state,'already-saved');await assert.rejects(offline.saveSiteAdapter({directory:dir,adapter:{...adapter,dataScope:'different'}}),{code:'SITE_ADAPTER_REVISION_CONFLICT'});const next={...adapter,revision:2,dataScope:'separate'};await offline.saveSiteAdapter({directory:dir,adapter:next});const first=await offline.listSiteAdapters({directory:dir,limit:1,origin:'https://example.com'});assert.equal(first.items.length,1);assert.equal(first.nextOffset,1);assert.equal(first.items[0].revision,1);assert.equal(first.items[0].recipe,undefined);const second=await offline.listSiteAdapters({directory:dir,offset:first.nextOffset,limit:1});assert.equal(second.items[0].revision,2);assert.equal(second.nextOffset,null);const loaded=await offline.loadSiteAdapter({directory:dir,id:'site',revision:2});assert.equal(loaded.state,'available');assert.equal((await c.runSiteAdapter(1,{adapter:loaded.adapter})).state,'verified-sample');assert.equal((await offline.loadSiteAdapter({directory:dir,id:'site',revision:999})).state,'missing');await assert.rejects(offline.listSiteAdapters({directory:dir,limit:101}));}finally{await rm(dir,{recursive:true,force:true});}});
test('concurrent adapter registry saves retain independent revisions',async()=>{const dir=await tmp();try{await Promise.all([offline.saveSiteAdapter({directory:dir,adapter}),offline.saveSiteAdapter({directory:dir,adapter:{...adapter,revision:2}})]);assert.equal((await offline.listSiteAdapters({directory:dir})).total,2);}finally{await rm(dir,{recursive:true,force:true});}});

test('invalid action postcondition is rejected by real workflow preflight before dispatch',async()=>{let actions=0;const c={...batch047Methods,identity:async()=>({url:'https://example.com',document:'one'}),actOn:async()=>{actions++;}};const plan={preset:'guarded',steps:[{id:'change',kind:'action',method:'actOn',args:{kind:'fill',selector:'#value',value:'new'},postcondition:{selector:'#value',value:'new',count:1}}]};await assert.rejects(c.runWorkflow(1,{runId:'invalid',plan}),err=>err.code==='INVALID_AUDIT078_INPUT' && err.dispatch==='not-attempted' && err.validationErrors.some(d=>d.keyword==='not' && d.schemaPath.includes('then')));assert.equal(actions,0);});
test('cache guard rejects incompatible predicate before identity or authentication reads',async()=>{let calls=0;const c={...m,identity:async()=>{calls++;return {};}};const plan={preset:'read',source:'fixture',steps:[{id:'one',kind:'read',method:'extract'}]};const cache={kind:'validated-plan061',version:1,plan,checkpointDigest:'wrong'};const {compileBatchPlan}=await import('../tools/batch-runner047.mjs');cache.checkpointDigest=compileBatchPlan(plan).digest;cache.guard={auth:{selectors:{loggedIn:'.user'},expected:'logged-in-indicator'},authRecordRecipe:{},recordRecipe:{},recordKey:'id',recordValue:'1',condition:{selector:'#value',value:'new',count:1}};cache.workflowOptions={persist:true,auth:cache.guard.auth};const crypto=await import('node:crypto');const stable=x=>JSON.stringify(x,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);cache.optionsDigest=crypto.createHash('sha256').update(JSON.stringify(stable(cache.workflowOptions))).digest('hex');await assert.rejects(c.runValidatedPlan(1,{cache,runId:'invalid'}),err=>err.code==='INVALID_AUDIT078_INPUT' && err.dispatch==='not-attempted' && err.validationErrors.some(d=>d.keyword==='not' && d.schemaPath.includes('then')));assert.equal(calls,0);});

test('a later valid account cannot be attributed to an earlier run in the same document',async t=>{
 const dir=await tmp();t.after(()=>rm(dir,{recursive:true,force:true}));
 const base=client();
 let calls=0;
 const c={...base,...m,...batch047Methods,dir,session:'fixture',env:{...process.env,LOCALAPPDATA:dir,XDG_STATE_HOME:dir},
  info:async()=>({extensionVersion:'test',connectionDocument:'connection'}),
  waitForState:async()=>({state:'ready',observed:await base.identity()}),
  readPage:async()=>{calls++;return {kind:'page-read',text:'Approved',identity:await base.identity(),coverage:{endReason:'end-of-scope'}};}};
 const auth={selectors:{loggedIn:'.user'},expected:'logged-in-indicator'};
 const guard={auth,authRecordRecipe:{account:true},recordRecipe:{},recordKey:'id',recordValue:'1',condition:{selector:'.ready',count:1}};
 const workflowOptions={persist:true,auth,sourcePolicy:'document'};
 const request={...workflowOptions,runId:'original',validationGuard:guard,plan:{preset:'read',steps:[{id:'one',kind:'read',method:'readPage'}]}};
 const {plan}=await c.batchPreflight(1,request);
 const first=await c.runWorkflow(1,{...request,plan});
 assert.equal(first.status,'completed');
 const checkpointDirectory=path.join(dir,'batches','original');
 const save=()=>c.saveValidatedPlan(1,{checkpointDirectory,plan,guard,workflowOptions});
 base.account='two';
 await assert.rejects(save(),{code:'WORKFLOW_CACHE_STALE'});
 base.account='\u2060\u200c';
 await assert.rejects(save(),{code:'WORKFLOW_ACCOUNT_UNVERIFIED'});
 base.account='one';
 const cache=await save();
 base.account='two';
 await assert.rejects(c.runValidatedPlan(1,{cache,runId:'second'}),{code:'WORKFLOW_CACHE_STALE'});
 assert.equal(calls,1);
 base.account='one';
 const disk=path.join(checkpointDirectory,'batch-checkpoint.json');
 const state=JSON.parse(await readFile(disk,'utf8'));
 for(const mutation of ['other','null','missing','unbound','no-guard']){
  const copy=structuredClone(state);
  if(mutation==='other')copy.steps[0].result={kind:'page-read',text:'Other'};
  if(mutation==='null')copy.steps[0].result=null;
  if(mutation==='missing')delete copy.steps[0].result;
  if(mutation==='unbound')delete copy.steps[0].resultStorage;
  if(mutation==='no-guard')delete copy.validation;
  await writeFile(disk,JSON.stringify(copy));
  await assert.rejects(save(),{code:mutation==='no-guard'?'WORKFLOW_VALIDATION_MISSING':'BATCH_RESULT_UNVERIFIED'});
  if(mutation==='no-guard')assert.equal((await offline.exportWorkflow061({plan,checkpointDirectory})).version,2);
 }
});

test('provisional rows survive shared queues and a cursor without suppressing a later anonymous row',async t=>{
 const directory=await tmp();t.after(()=>rm(directory,{recursive:true,force:true}));
 const c=client();
 for(const [index,key] of ['','', '\u200b\u2060', '0','0','م\u200cن',0,0].entries()){
  c.records=[{id:key,name:'Observed'}];
  const spec={...adapter,fields:{name:'string',id:typeof key}};
  const valid=index>=3,duplicate=index===4||index===7;
  const sample=await c.runSiteAdapter(1,{adapter:spec});
  assert.equal(sample.state,valid?'verified-sample':'drift');
  const queueId='key'+index;
  const response=await c.processAcquisitionQueue(1,{directory,queueId,
    items:[{id:'one',shareRecords:true,adapter:spec}],minIntervalMs:0});
  const fresh=response.items[0];
  const saved=await offline.readQueue061({directory,queueId,itemId:'one'});
  assert.equal(saved.state,valid?'completed':'partial');
  assert.equal(saved.rows.length,duplicate?0:1);
  assert.deepEqual(saved.rows,fresh.rows);
  if(!valid){assert.equal(saved.provisional,true);assert.equal(saved.reason,'unstable-record-key');}
 }
});
