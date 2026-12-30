import {noteAttempt} from './tab-recovery.mjs';
import {projectCommandObservation072,commandSummary} from './command-observation072.mjs';
import path from 'node:path';
import {readBoundedJSON} from './bounded-json.mjs';
import {projectNavigationReceipt072} from './navigation-receipt072.mjs';
import {dataProperty066} from './data-boundary066.mjs';
import {playwrightSelectorSyntaxError} from './feedback076.mjs';

async function originalOpenEvidence(client,tabId,lease){
 if(lease?.owned!==true||typeof client.dir!=='string')return;
 try{
  const raw=await readBoundedJSON(path.join(client.dir,'navigation-'+tabId+'.json'),{maxBytes:32768});
  const receipt=projectNavigationReceipt072(raw);
  if(receipt?.tabId===tabId&&receipt.session===client.session&&receipt.attemptId===lease.creationId
    &&receipt.connectionDocument===lease.connectionDocument&&client.leases.get(tabId)===lease
    &&(['reported-error','unknown','not-dispatched'].includes(receipt.commandOutcome)||receipt.targetAccess==='provider-page-lost'||receipt.snapshotState==='unavailable'||receipt.response?.status>=400||receipt.response?.contentType==='application/pdf'))return receipt;
 }catch{/* The original response remains useful if persistence is unavailable. */}
}

// A passive follow-up has no action to retry. Keep its failure distinct from
// the usable first sample and from any earlier navigation or submission.
export function passiveReadGap(error){
 const get=dataProperty066,raw=get(error,'code'),info=get(error,'readDiagnostic');
 const code=['CLAIM_CHANGED','READ_OPERATION_FAILED','PROVIDER_CAPABILITY_UNAVAILABLE','COLLECTION_OBSERVATION_FAILED'].includes(raw)?raw:'READ_UNAVAILABLE';
 const summary=commandSummary(get(error,'commandObservation'));
 const category=get(info,'category');
 const lost=code==='CLAIM_CHANGED'||category==='claim-unavailable'||summary?.providerSignal==='claim-unavailable';
 const replaced=category==='execution-context-lost'||summary?.providerSignal==='document-replaced';
 return {error:code,lastConfirmed:summary?.lastConfirmed??'first-sample',automaticReplay:false,
  pauseDependentCalls:lost||summary?.pauseDependentCalls===true,
  ...(lost?{reuseClaim:false}:{}),...(replaced?{reuseDocument:false}:{}),
  ...(summary?{commandSummary:summary,providerSignal:summary.providerSignal}:{}),
  ...(['invalid-selector','claim-unavailable','execution-context-lost','source-changed'].includes(category)?{category}:{}),
  next:lost?'Stop using this claim. Reconcile the original tab and the preceding operation. Do not resubmit.':
   summary?.next??'Reconcile this tab before another read. Never resubmit the preceding action to fill a gap.'};
}

// Wrap only acquisition. Output storage/observer actions have their own effects.
export async function runTargetRead(client,tabId,body,options,targetOptions){
 const lease=client.leases?.get(tabId);
 let stage='target-preparation';
 try{
  const code=await client.targetCode(tabId,body,targetOptions);
  stage='read-command';
  return await client.run(code,options);
 }catch(cause){throw await targetReadError(client,tabId,stage,cause,lease);}
}

export async function readTargetIdentity(client,tabId,stage){
 const lease=client.leases?.get(tabId);
 try{return await client.identity(tabId);}
 catch(cause){throw await targetReadError(client,tabId,stage,cause,lease);}
}

export async function targetReadError(client,tabId,stage,cause,lease){
  const code=dataProperty066(cause,'code');
  if(code==='PROVIDER_CAPABILITY_UNAVAILABLE')return cause;
  const message=dataProperty066(cause,'message');
  const invalidSelector=stage==='read-command'&&playwrightSelectorSyntaxError(message);
  const observation=dataProperty066(cause,'commandObservation');
  const summary=commandSummary(observation);
  const claimUnavailable=summary?.providerSignal==='claim-unavailable'||code==='CLAIM_CHANGED'||typeof message==='string'&&
   /^(?:Error: )?Stale or released tab lease(?:\r?\n|$)/.test(message);
  const contextLost=summary?.providerSignal==='document-replaced'||code==='TRANSPORT_RESULT_UNAVAILABLE'&&
   dataProperty066(observation,'commandErrorObserved')===true&&
   dataProperty066(observation,'resultEnvelopeReceived')===true&&typeof message==='string'&&
   /^page\.evaluate: (?:Execution context was destroyed\b|Cannot find context with specified id\b)/i.test(message.slice(0,128));
  const receipt=invalidSelector?undefined:await originalOpenEvidence(client,tabId,lease);
  const category=invalidSelector?'invalid-selector':claimUnavailable?'claim-unavailable':contextLost?'execution-context-lost':code==='OBSERVATION_SOURCE_CHANGED'?'source-changed':undefined;
  const err=Object.assign(Error(invalidSelector?'The provider rejected the CSS selector syntax.':
   claimUnavailable?'The provider could not resolve the original tab claim for this read.':
   contextLost?'The browser provider reported loss of the execution context during a read.':
   'Read operation failed; no mutation was dispatched.',{cause}),{
   code:'READ_OPERATION_FAILED',tabId,effectUnknown:false,
   dispatch:stage==='target-preparation'||dataProperty066(cause,'dispatch')==='not-attempted'?'not-attempted':'attempted-result-unusable',
   readDiagnostic:{stage,category,claim:lease&&client.leases?.get(tabId)===lease?'present-locally':'unverified'},
   ...(receipt?{navigationReceipt:receipt}:{}),
  });
  noteAttempt(lease,cause,stage);
  const safeObservation=projectCommandObservation072(observation);
  if(safeObservation){
   err.commandObservation=safeObservation;
   err.commandSummary=summary;
  }
  const targetDiagnostic=dataProperty066(cause,'targetDiagnostic');
  if(targetDiagnostic)err.targetDiagnostic=targetDiagnostic;
  return err;
}
