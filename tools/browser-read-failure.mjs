import path from 'node:path';
import {readBoundedJSON} from './bounded-json.mjs';
import {projectNavigationReceipt072} from './navigation-receipt072.mjs';
import {dataProperty066} from './data-boundary066.mjs';
import {playwrightSelectorSyntaxError} from './feedback076.mjs';

async function failedOpen(client,tabId,lease){
 if(lease?.owned!==true||typeof client.dir!=='string')return;
 try{
  const raw=await readBoundedJSON(path.join(client.dir,'navigation-'+tabId+'.json'),{maxBytes:32768});
  const receipt=projectNavigationReceipt072(raw);
  if(receipt?.tabId===tabId&&receipt.session===client.session&&receipt.attemptId===lease.creationId
    &&receipt.connectionDocument===lease.connectionDocument&&client.leases.get(tabId)===lease
    &&['reported-error','unknown','not-dispatched'].includes(receipt.commandOutcome))return receipt;
 }catch{/* The original response remains useful if persistence is unavailable. */}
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

async function targetReadError(client,tabId,stage,cause,lease){
  if(cause?.code==='PROVIDER_CAPABILITY_UNAVAILABLE')throw cause;
  const message=dataProperty066(cause,'message');
  const invalidSelector=stage==='read-command'&&playwrightSelectorSyntaxError(message);
  const claimUnavailable=cause?.code==='CLAIM_CHANGED'||typeof message==='string'&&
   /(?:^|\n)(?:Error: )?Stale or released tab lease(?:\r?\n|$)/.test(message);
  const receipt=invalidSelector?undefined:await failedOpen(client,tabId,lease);
  const category=invalidSelector?'invalid-selector':claimUnavailable?'claim-unavailable':undefined;
  const err=Object.assign(Error(invalidSelector?'The provider rejected the CSS selector syntax.':
   claimUnavailable?'The provider could not resolve the original tab claim for this read.':
   'Read operation failed; no mutation was dispatched.',{cause}),{
   code:'READ_OPERATION_FAILED',tabId,effectUnknown:false,
   dispatch:stage==='target-preparation'||cause?.dispatch==='not-attempted'?'not-attempted':'attempted-result-unusable',
   readDiagnostic:{stage,category,claim:lease&&client.leases?.get(tabId)===lease?'present-locally':'unverified'},
   ...(receipt?{navigationReceipt:receipt}:{}),
  });
  if(cause?.targetDiagnostic)err.targetDiagnostic=cause.targetDiagnostic;
  return err;
}
