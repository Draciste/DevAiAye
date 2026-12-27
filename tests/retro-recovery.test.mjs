import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {extensionPageProvider092} from '../tools/extension-page-provider092.mjs';
import {deadline073,within073} from '../tools/deadline073.mjs';
import {disposable,setup} from './fixtures/isolated-page.mjs';

const base=()=>({connectionDocument:'doc',claimGeneration:'a',owned:true,tabId:1});
function reader(){
 const c=Object.create(BrowserAccess.prototype);
 return Object.assign(c,{session:'recheck',leases:new Map([[1,base()]]),
  doctor:async(id,o)=>({id,options:o}),
  info:async()=>({connectionDocument:'doc',tabIds:[1]}),
  identity:async()=>({url:'https://test.invalid/',document:'D'.repeat(513)}),
  nativeDescribe:async()=>({supported:true}),cdp:async()=>({frameTree:{frame:{id:'main',loaderId:'A'},childFrames:[{frame:{id:'other',loaderId:'B'}}]}}),
  readWatch:async()=>({tabId:1,dropped:0})});
}

test('Startup, article and form consumers use actual selected scope and never upgrade UI markers to proof',async()=>{
 const c=reader();
 const status=await c.startupStatus(1);
 assert.equal(status.status.id,1);
 assert.deepEqual(status.status.options,{browser:true,configuration:true,versions:true,timings:true});
 const offline=await c.startupStatus(1,{verifyConnection:false});
 assert.equal(offline.status.id,undefined);assert.equal(offline.status.options.browser,false);
 c.readPage=async(tab,options)=>({tab,options,text:'Článek'});
 assert.deepEqual((await c.readArticle(1)).result,{tab:1,options:{target:{role:'article'}},text:'Článek'});
 assert.deepEqual((await c.readArticle(1,{selector:'.x'})).result.options,{selector:'.x'});
 let reads=0;
 c.waitForState=async()=>++reads===1?{state:'source-changed'}:{state:'ready',observed:{marker:{ready:true,error:reads>2}}};
 const options={selectors:{result:'.done',error:'.error'}};
 const a=await c.observeFormOutcome(1,options);
 assert.equal(a.state,'result-candidate');assert.equal(a.attempts,2);assert.equal(a.applicationVerification,'not-checked');
 const b=await c.observeFormOutcome(1,options);
 assert.equal(b.state,'unknown');assert.equal(b.action,'none');
});

test('Readiness checks the final claim and bounds a late synchronous answer as well as a lost reply',async()=>{
 for(const timeoutMs of [100,249,250,251,10000]){
  const r=await reader().readiness073(1,{timeoutMs});
  assert.equal(r.claim.state,'matched');assert.ok(r.deadline.cleanupMs<timeoutMs);
 }
 await assert.rejects(reader().readiness073(1,{timeoutMs:100,cleanupMs:100}),/smaller/);
 for(const change of [c=>c.leases.delete(1),c=>c.leases.set(1,base()),c=>c.leases.get(1).owned=false,c=>c.leases.get(1).claimGeneration='b']){
  const c=reader();
  c.nativeDescribe=async()=>{change(c);return {supported:true};};
  const r=await c.readiness073(1);
  assert.notEqual(r.claim.state,'matched');assert.equal(r.claim.owned,null);
 }
 let tick=0;
 const d=deadline073(250,{clock:()=>tick,cleanupMs:1});
 assert.equal(await within073(d,'first',()=>{tick=248;return 'ok';}),'ok');
 await assert.rejects(within073(d,'last',()=>{tick=249;return 'late';}),
  e=>e.code==='DEADLINE_EXPIRED'&&e.dispatch==='returned-late'&&e.lateResult==='late');
 assert.equal(await within073(d,'cleanup',()=>1,{cleanup:true}),1);
});

test('Readiness qualifies the actual extension Page inventory without treating it as a native tabs permission',async()=>{
 const binding='e'.repeat(64),context={pages:()=>[page]};
 const page={context:()=>context,url:()=>'https://example.test/owned',isClosed:()=>false};
 const initial=await extensionPageProvider092(page,{action:'bind',binding});
 assert.equal(initial.ok,true);
 const [tabId]=initial.result.tabIds;
 const native=await extensionPageProvider092(page,{action:'native.describe',binding});
 assert.equal(native.error.code,'PROVIDER_CAPABILITY_UNAVAILABLE');
 assert.equal(native.error.attempted,false);
 for(const change of ['none','borrowed','generation','owner','lost','missing-page','provider','scope','unavailable']){
  const c=reader(),lease={...base(),tabId,owned:change!=='borrowed',connectionDocument:binding};
  c.leases=new Map([[tabId,lease]]);
  let queries=0,natives=0;
  c.info=async()=>{
   const {result}=await extensionPageProvider092(page,{action:'info',binding});
   if(++queries===2){
    if(change==='generation')lease.claimGeneration='other';
    if(change==='owner')lease.owned=false;
    if(change==='lost')c.leases.delete(tabId);
    if(change==='missing-page')result.tabIds=[];
    if(change==='provider')delete result.provider;
    if(change==='scope')delete result.idScope;
    if(change==='unavailable')throw Object.assign(Error('recheck'),{code:'READ_UNAVAILABLE'});
   }
   return result;
  };
  c.nativeDescribe=async()=>{natives++;throw Object.assign(Error('no native tab'),native.error);};
  const answer=await c.readiness073(tabId);
  assert.equal(queries,2,change);assert.equal(natives,0);
  assert.equal(answer.capability.state,'unavailable');
  assert.equal(answer.capability.method,'tabs.get');assert.equal(answer.capability.present,null);
  assert.equal(answer.capability.dispatch,'not-attempted');
  assert.equal(answer.capability.code,'PROVIDER_CAPABILITY_UNAVAILABLE');
  if(change==='unavailable'){
   assert.equal(answer.failure.phase,'connection-recheck');assert.equal(answer.failure.code,'READ_UNAVAILABLE');
   assert.equal(answer.connectionStable,null);assert.equal(answer.claim.state,'unverified');
  }else{
   const match=['none','borrowed'].includes(change);
   assert.equal(answer.failure,undefined);
   assert.equal(answer.connectionStable,!['missing-page','scope','provider'].includes(change),change);
   assert.equal(answer.claim.state,match?'matched':change==='lost'?'missing':'stale',change);
   assert.equal(answer.claim.idScope,'playwright-session');assert.equal(answer.claim.checkedAt,'connection-recheck');
   assert.equal(answer.claim.owned,match?change==='none':null,change);
  }
 }
});

test('Readiness preserves native diagnostics and does not infer a binding from two empty or mutable samples',async()=>{
 for(const fixture of ['native','failure','no-document','appeared','reused','bad-scope','duplicate','no-generation']){
  const c=reader(),sample=await c.info();
  if(fixture==='no-document'){delete sample.connectionDocument;delete c.leases.get(1).connectionDocument;}
  if(fixture==='no-generation')delete c.leases.get(1).claimGeneration;
  if(fixture==='bad-scope')sample.provider='playwright-extension-pages';
  if(fixture==='duplicate')sample.tabIds=[1,1];
  if(fixture==='appeared')sample.tabIds=[];
  let calls=0,native=0;
  c.info=async()=>{
   if(++calls===2){
    if(fixture==='reused')sample.connectionDocument='new';
    if(fixture==='appeared')sample.tabIds.push(1);
   }
   return sample;
  };
  c.nativeDescribe=async(m,{expectedConnectionDocument})=>{
   native++;assert.equal(m,'tabs.get');assert.equal(expectedConnectionDocument,'doc');
   if(fixture==='failure')throw Object.assign(Error('offline'),{code:'PROVIDER_CAPABILITY_UNAVAILABLE'});
   return {method:m,present:true};
  };
  const r=await c.readiness073(1);
  if(fixture==='native'){
   assert.equal(native,1);assert.equal(calls,2);assert.equal(r.capability.present,true);
   assert.equal(r.claim.state,'matched');assert.equal(r.claim.owned,true);
  }else{
   assert.notEqual(r.claim.state,'matched',fixture);assert.equal(r.claim.owned,null,fixture);
   if(fixture==='failure')assert.equal(r.failure.phase,'capability');
   if(fixture==='reused')assert.equal(r.connection.connectionDocument,'doc');
   if(fixture==='appeared')assert.deepEqual(r.connection.tabIds,[]);
   if(['no-document','bad-scope'].includes(fixture))assert.equal(native,0);
   if(fixture!=='no-generation')assert.notEqual(r.connectionStable,true,fixture);
  }
 }
});

test('Recovery compares both inventories, claim identities, losses, frame truncation and the final document',async()=>{
 const c=reader(),h={id:'a',generation:'first',connectionDocument:'doc',claimTabId:1,claimGeneration:'a'};
 const get=(observers=[h],maxFrames=20)=>c.recoveryInventory074(1,{observers,maxFrames});
 const before=await get();
 assert.equal(before.state,'observed');assert.equal(before.frames.items.length,2);
 const compare=after=>c.compareRecoveryInventory074({before,after});
 assert.equal(compare(await get()).observerState[0].continuity,'no-reported-drop');
 const missing=compare(await get([],1));
 assert.equal(missing.observerState.length,1,'an observer missing on the second read must still be listed');
 assert.equal(missing.observerState[0].presence,'not-resampled');assert.equal(missing.frames[1].state,'unknown');
 const changed=compare(await get([{...h,generation:'second'}]));
 assert.deepEqual(changed.observerState.map(x=>x.presence),['not-resampled','newly-sampled']);
 c.readWatch=async()=>({tabId:1,dropped:8});
 const lost=compare(await get()).observerState[0];
 assert.equal(lost.droppedAfter,8);assert.equal(lost.continuity,'events-dropped');
 c.readWatch=async()=>{c.identity=async()=>({url:'https://test.invalid/',document:'new'});return {tabId:1};};
 assert.equal((await get()).state,'stale');
 c.info=async()=>{throw Error('offline');};
 assert.equal(compare(await get()).observerState[0].state,'unknown');
 await assert.rejects(get([h,h]),/Duplicate observer/);
});

test('A durable task capsule preserves every unresolved operation after a claim or source change',disposable,async t=>{
 const {client:c}=await setup(t);
 const lease=c.leases.get(1),identity=c.identity;
 for(const [cause,expected] of [['control','matching'],['expired','expired'],['generation','claim-changed'],['legacy','claim-generation-unverified'],
   ['connection','claim-changed'],['owner','claim-changed'],['missing','unavailable'],['source','claim-or-source-unavailable']]){
  c.identity=identity;
  const entry={...lease};
  if(cause==='legacy')delete entry.claimGeneration;
  c.leases.set(1,entry);
  const a=await c.createTaskCapsule(1,{task:'Save',next:'check the receipt',operationIds:['saved-request']});
  const stored=JSON.parse(await readFile(join(c.dir,'handoffs',a.handoff.id+'.json'),'utf8'));
  assert.deepEqual(stored,a.handoff);
  if(cause==='generation')entry.claimGeneration='other';
  if(cause==='connection')entry.connectionDocument='other';
  if(cause==='owner')entry.owned=false;
  if(cause==='missing')c.leases.delete(1);
  if(cause==='source')c.identity=async()=>{throw Error('no reply');};
  if(cause==='expired')a.handoff.expiresAt=1;
  const {plan,effectsDispatched}=await c.resumeTaskCapsule(a);
  assert.equal(plan.sourceState,expected);assert.equal(plan.state,'attention_required');
  assert.equal(plan.pending.length,1,'the sole unresolved operation must survive '+cause);
  assert.equal(plan.pending[0].id,'saved-request');assert.equal(plan.replay,false);assert.equal(effectsDispatched,false);
 }
});

test('The bridge version limits transport reuse but not independent locale evidence',disposable,async t=>{
 const {client:c}=await setup(t);
 const info=c.info;
 let version='0.0.60';
 c.info=async()=>({...await info(),extensionVersion:version});
 const first=await c.qualifyEnvironment(1,{checks:['locale']});
 assert.equal(first.environment.bridge,version);
 const r={capability:'transport.read',scope:'selected transport',status:'tested',environment:first.environment};
 const {bridge,...plain}=r.environment;
 for(const next of ['0.0.60','0.0.61',null,'0.0.60']){
  version=next;
  const actual=await c.qualifyEnvironment(1,{checks:[],receipts:[r,{...r,environment:plain},...first.probeReceipts]});
  assert.deepEqual(actual.previous.receipts.map(x=>x.status),[next===bridge?'tested':'unknown','unknown','tested']);
 }
});
