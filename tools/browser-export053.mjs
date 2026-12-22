import {isAbsolute} from 'node:path';
import {validateArtifact} from './source-adapters.mjs';

// Reconciliation never starts, repeats or searches for a download. The path is
// supplied by the caller, because Page events do not establish a saved path.
export const export053Methods={
 async verifyDownloadArtifact(handle,{guid,path,format,expectedSha256,maxBytes=1073741824}={}){
  if(handle?.kind!=='page-download'||!handle.subscription||!Number.isSafeInteger(handle.tabId)||typeof guid!=='string'||!guid.length||guid.length>256||typeof path!=='string'||!isAbsolute(path)||format!==undefined&&(typeof format!=='string'||format.length>128)||expectedSha256!==undefined&&!/^[a-f0-9]{64}$/i.test(expectedSha256)||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>1073741824)throw Error('Explicit download handle, GUID, absolute local path and bounded validation required');
  const artifact=await validateArtifact({path,format,maxBytes});
  let observation={state:'unavailable',item:null,coverage:null};
  try{
   const observed=await this.downloadStatus(handle);
   if(Array.isArray(observed?.items))observation={state:observed.state,item:observed.items.find(x=>x.guid===guid)??null,coverage:observed.observation};
  }catch{ /* A missing observer cannot establish attribution of selected local bytes. */ }
  const {item}=observation;
  const expectedBytes=!['unknown','partial'].includes(observation.state)&&item?.state==='completed'&&Number.isSafeInteger(item.totalBytes)&&item.totalBytes>0?item.totalBytes:null;
  const sizeMatches=expectedBytes===null?null:artifact.bytes===expectedBytes;
  const hashMatches=expectedSha256===undefined||!artifact.sha256?null:artifact.sha256.toLowerCase()===expectedSha256.toLowerCase();
  return {kind:'download-artifact-reconciliation',guid,path,observation,artifact,sizeMatches,hashMatches,
   state:sizeMatches===false||hashMatches===false?'mismatch':artifact.valid?'artifact-checked':'artifact-unverified',
   fileValidation:artifact.valid?'passed':'unverified',
   sizeVerification:sizeMatches===null?'unverified':sizeMatches?'matched':'mismatch',
   contentVerification:hashMatches===null?'unverified':hashMatches?'matches-expected-sha256':'mismatch',
   downloadAttribution:'not-established',
   attribution:'Caller-selected local file; even matching size does not prove this download created it.',
   replay:'No action replayed. Missing events or an unknown format do not prove a failed download.',
   limits:'Signature/boundary checks and hash are local evidence, not full format decoding, rendered output or server truth.'};
 }
};
export const export053Schemas={verifyDownloadArtifact:{type:'object',additionalProperties:false,required:['guid','path'],properties:{guid:{type:'string',minLength:1,maxLength:256},path:{type:'string',minLength:1},format:{type:'string',maxLength:128},expectedSha256:{type:'string',pattern:'^[a-fA-F0-9]{64}$'},maxBytes:{type:'integer',minimum:1,maximum:1073741824}}}};
