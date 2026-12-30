import test from 'node:test';
import assert from 'node:assert/strict';
import {closureEvidence070} from '../tools/owned-lifecycle070.mjs';
import {commandObservation072,transportDecision} from '../tools/command-observation072.mjs';
import {targetReadError} from '../tools/browser-read-failure.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {errorFeedback076,readFailureReceipt076} from '../tools/feedback076.mjs';

test('PDF handoff decisions distinguish skipped close, Page, native identity and children',()=>{
 const target={creationId:'original',tabId:1,scoped:true,pairedNativeTabId:4};
 const base={creationId:'original',closed:true,verification:{state:'page-closure-observed',tabId:1},
  nativeTabClosure:'unverified',closeRequest:'already-closed',closureDecision:{nativeClosed:true}};
 const witness={nativeTabId:4,state:'removed',basis:'paired-tab-witness'};
 const result=closureEvidence070(base,target);
 assert.equal(Object.keys(result)[0],'closureDecision');
 assert.equal(result.closeDispatch,'skipped');
 assert.match(result.closureDecision.summary,/No close was sent/);
 assert.equal(result.closedScope,'provider-page');
 assert.equal(result.providerPageClosed,true);
 for(const change of [{},{tabWitness:{...witness,nativeTabId:1}},{tabWitness:{...witness,historical:true}},
   {tabWitness:{...witness,state:'replaced'}},{tabWitness:witness,creationId:'other'},
   {tabWitness:witness,verification:{...base.verification,tabId:7}},
   {tabWitness:witness,verification:{state:'absent-observed',tabId:1}}]){
  const r=closureEvidence070({...base,...change},target);
  assert.equal(r.closureDecision.state,'review-required');
  assert.equal(r.closureDecision.nativeClosed,null);
  assert.equal(r.nativeClosureVerified,false);
  assert.equal(r.closureDecision.automaticReplay,false);
 }
 for(const [state,children,closed,review] of [['present',0,false,true],['removed',0,true,false],['removed',1,true,true]]){
  const r=closureEvidence070({...base,tabWitness:{...witness,state,childEvents:{opened:1,withoutRemoval:children,incomplete:false}}},target);
  assert.equal(r.closureDecision.nativeClosed,closed);
  assert.equal(r.closureDecision.group,'unverified');
  assert.equal(r.closureDecision.requiresReview,review);
  assert.equal(r.nativeReconciliationRequired,review);
  assert.equal(r.reconciliationReference.authority,'none');
 }
});
test('Interrupted reads preserve observations across provider, client, public feedback and MCP',async()=>{
 for(const [msg,signal,category] of [
  ['page.evaluate: Execution context was destroyed, most likely because of a navigation.','document-replaced','execution-context-lost'],
  ['locator.evaluateAll: Error: Execution context was destroyed','document-replaced','execution-context-lost'],
  ['frame.evaluateHandle: Cannot find context with specified id','document-replaced','execution-context-lost'],
  ['page.evaluate: Error: Stale or released tab lease','claim-unavailable','claim-unavailable'],
  ['body text:\nStale or released tab lease','other-command-error',undefined],
  ['page.evaluate: TypeError: Execution context was destroyed','invalid-expression',undefined]]){
  const message=msg+'\nprivate-marker';
  const commandObservation=commandObservation072({envelope:{isError:true,error:message},envelopeReceived:true,transportReason:'command_error_reported',exitCode:1});
  const cause=Object.assign(Error(message),{code:'TRANSPORT_RESULT_UNAVAILABLE',commandObservation});
  const lease={},client={leases:new Map([[2,lease]])};
  const err=await targetReadError(client,2,'read-command',cause,lease);
  const d=transportDecision(err);
  assert.equal(d.countFailure,false);
  assert.equal(d.pause,signal==='claim-unavailable');
  assert.equal(err.readDiagnostic.category,category);
  const out=mcpErrorResult(err),feedback=errorFeedback076(err),receipt=readFailureReceipt076(out.readFailure);
  for(const s of [d.summary,err.commandSummary,out.commandSummary,feedback.commandSummary,receipt.command]){
   assert.equal(s.providerSignal,signal);
   assert.equal(s.pauseDependentCalls,d.pause);
   assert.equal(s.connection,'unverified');
   assert.equal(s.lastConfirmed,'command-error-received');
   assert.equal(s.previousAction,'not-determined-by-this-result');
   if(d.pause)assert.equal(s.reuseClaim,false);
   if(signal==='document-replaced')assert.equal(s.reuseDocument,false);
   assert.doesNotMatch(JSON.stringify(s),/private-marker/);
  }
  assert.equal(receipt.category,category);
 }
});
