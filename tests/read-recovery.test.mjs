import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {makeNavigationReceipt072} from '../tools/navigation-receipt072.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {controlBudgetRecovery} from '../tools/browser-workflow.mjs';

test('passive failure preserves the original matching navigation without claiming a mutation', async t=>{
 const directory=await mkdtemp(join(tmpdir(),'devaiaye-read-recovery-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const client=new BrowserAccess('read-failure-test');
 client.dir=directory;
 const lease={tabId:1,owned:true,connectionDocument:'connection',creationId:'original',claimGeneration:'generation'};
 client.leases.set(1,lease);
 const cause=Object.assign(Error('Error: Stale or released tab lease'),{code:'TRANSPORT_RESULT_UNAVAILABLE',effectUnknown:true});
 client.targetCode=async()=> 'fixture';
 client.run=async()=>{throw cause;};
 client.identity=async()=>{throw cause;};
 const receipt=makeNavigationReceipt072({session:client.session,lease,requestedUrl:'https://example.test/task?private=hidden',
  startedAtUTC:new Date().toISOString(),error:{commandObservation:{kind:'command-observation072',commandErrorObserved:true,navigationOperation:'goto',navigationErrorCode:'ERR_EMPTY_RESPONSE'}}});
 await writeFile(join(directory,'navigation-1.json'),JSON.stringify(receipt));
 for(const read of [()=>client.readPage(1),()=>client.frameSummary(1),()=>client.inspectPageState(1),()=>client.observeAria(1,{selector:'body'}),
   ()=>client.diagnoseRoutes(1),()=>client.discoverRoutes(1),()=>client.inspectAccessSurface081(1)]){
  await assert.rejects(read(),error=>{
   const result=mcpErrorResult(error);
   assert.equal(result.code,'READ_OPERATION_FAILED');
   assert.equal(result.effectUnknown,false);
   assert.equal(result.dispatch,'attempted-result-unusable');
   assert.equal(result.navigationReceipt.attemptId,'original');
   assert.equal(result.navigationReceipt.commandObservation.navigationErrorCode,'ERR_EMPTY_RESPONSE');
   assert.equal(result.readFailure.next.method,'browser.navigationStatus072');
   assert.equal(result.readFailure.category,'claim-unavailable');
   assert.doesNotMatch(JSON.stringify(result),/private=hidden/);
   return true;
  });
 }
 client.leases.set(1,{...lease,creationId:'other'});
 await assert.rejects(client.frameSummary(1),error=>mcpErrorResult(error).navigationReceipt===undefined);
});

test('only a control inventory that stopped traversal emits the text-only retry',()=>{
 const dom={reasons:['control-item-limit']};
 assert.deepEqual(controlBudgetRecovery({endReason:'maxItems',representations:{dom}},'browser.readPage')?.optionsPatch,{collectControls:false});
 assert.equal(controlBudgetRecovery({endReason:'end-of-scope',representations:{dom}},'browser.readPage'),undefined);
 assert.equal(controlBudgetRecovery({endReason:'maxItems',representations:{dom:{reasons:['other']}}},'browser.readPage'),undefined);
});
