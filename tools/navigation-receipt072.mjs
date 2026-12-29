import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import path from 'node:path';
import {projectCommandObservation072} from './command-observation072.mjs';
import {dataProperty066} from './data-boundary066.mjs';
const digest=s=>{try{if(typeof s!=='string')return null;return createHash('sha256').update(new URL(s).href).digest('hex');}catch{return null;}};
const origin=s=>{try{return new URL(s).origin;}catch{return null;}};
const responseWarnings=['status','url','fromServiceWorker','headers'].flatMap(field=>['failed','unavailable'].map(state=>`response-${field}-${state}`));
const receiptWarnings=[...responseWarnings,'post-navigation-snapshot-unavailable','unusable-navigation-snapshot-url',
 'unusable-response-url; response cannot be correlated','response-url-differs-from-later-document; fragment or subsequent navigation requires separate assessment'];
export function projectNavigationWarnings072(value){
 const length=dataProperty066(value,'length'),warnings=[];
 for(let i=0;Number.isSafeInteger(length)&&i<Math.min(length,16);i++){
  const warning=dataProperty066(value,i);
  if(receiptWarnings.includes(warning)&&!warnings.includes(warning))warnings.push(warning);
 }
 return warnings;
}
export const validWafAction072=(value,status)=>value==='challenge'&&status===202||value==='captcha'&&status===405;
export const challengeHeaderStates072=['challenge','other','absent','unavailable'];
export const navigationOutcomes072=['completed','reported-error','unknown','not-dispatched'];
export const navigationTargetStates072=['provider-page-lost','snapshot-unavailable'];
export const redirectCount072=count=>Number.isSafeInteger(count)&&count>=1&&count<=12;
const errorResponseSource='same-page-navigation-event';
export function makeNavigationReceipt072({session,lease,requestedUrl,startedAtUTC,finishedAtUTC=new Date().toISOString(),result=null,error=null,notDispatched=false}){
 const commandObservation=error&&!notDispatched?projectCommandObservation072(error.commandObservation):null;
 const doc=result?.navigationSnapshot;
 const response=result?.mainResponse;
 const status=Number.isInteger(response?.status)&&response.status>=100&&response.status<=599?response.status:null;
 const committedHash=digest(doc?.url),responseHash=digest(response?.url),metadataWarnings=projectNavigationWarnings072(result?.metadataWarnings);
 if(result?.snapshotUnavailable===true)metadataWarnings.push('post-navigation-snapshot-unavailable');
 if(doc&&!committedHash)metadataWarnings.push('unusable-navigation-snapshot-url');
 if(response&&!responseHash)metadataWarnings.push('unusable-response-url; response cannot be correlated');
 if(committedHash&&responseHash&&committedHash!==responseHash)metadataWarnings.push('response-url-differs-from-later-document; fragment or subsequent navigation requires separate assessment');
 const retryAfter=typeof response?.retryAfter==='string'?response.retryAfter.slice(0,256):null;
 const eventResponse=error&&response?.source===errorResponseSource;
 const redirects=eventResponse&&redirectCount072(response.redirectCount)?{redirectCount:response.redirectCount}:{};
 const receipt={kind:'navigation-receipt072',version:1,attemptId:lease.creationId,session,tabId:lease.tabId,connectionDocument:lease.connectionDocument,requestedOrigin:origin(requestedUrl),requestedUrlHash:digest(requestedUrl),startedAtUTC,finishedAtUTC,commandOutcome:notDispatched?'not-dispatched':error?(commandObservation?.commandErrorObserved===true?'reported-error':'unknown'):'completed',committedDocument:typeof doc?.document==='string'&&doc.document.length<=128?doc.document:null,committedUrlHash:committedHash,response:!response?null:{status,fromServiceWorker:typeof response.fromServiceWorker==='boolean'?response.fromServiceWorker:null,urlOrigin:origin(response.url),urlHash:responseHash,retryAfter,retryAfterTruncated:typeof response.retryAfter==='string'&&response.retryAfter.length>256,...(response.contentType==='application/pdf'?{contentType:'application/pdf'}:{}),...(challengeHeaderStates072.includes(response.challengeHeader)?{challengeHeader:response.challengeHeader}:{}),...(validWafAction072(response.wafAction,status)?{wafAction:response.wafAction}:{}),...(eventResponse?{source:errorResponseSource,...redirects}:{})},commandObservation:commandObservation??null,...(result?.snapshotUnavailable===true?{snapshotState:'unavailable'}:{}),...(navigationTargetStates072.includes(result?.targetAccess)?{targetAccess:result.targetAccess}:{}),metadataWarnings,responseBinding:eventResponse?'Same-page navigation response event linked to the failed original command. Current document binding is unavailable.':'Response returned by goto. No loader/document binding is asserted.'};
 const transfer=notDispatched?undefined:projectTransfer(result?.transfer,receipt.response);
 return transfer?{...receipt,transfer}:receipt;
}
export async function saveNavigationReceipt072(client,receipt){
 const filename=path.join(client.dir,'navigation-'+receipt.tabId+'.json');
 try{await writeFile(filename,JSON.stringify(receipt),{flag:'wx',mode:0o600});return {state:'saved',path:filename};}
 catch(e){return {state:'not-saved',path:filename,code:typeof e.code==='string'&&/^[A-Z0-9_]{1,64}$/.test(e.code)?e.code:null,meaning:'Use the returned receipt to reconcile the recorded outcome. Repeating navigation cannot repair local persistence.'};}
}
// Preserve only this producer's bounded contract through CLI/MCP errors, not arbitrary objects.
export function projectNavigationReceipt072(value){
 const get=k=>dataProperty066(value,k);if(get('kind')!=='navigation-receipt072'||get('version')!==1)return undefined;
 const out={kind:'navigation-receipt072',version:1};
 for(const k of ['attemptId','session','connectionDocument','committedDocument']){const v=get(k);if(typeof v==='string'&&v.length<=128)out[k]=v;else if(k==='committedDocument'&&v===null)out[k]=null;}
 for(const k of ['requestedUrlHash','committedUrlHash']){const v=get(k);if(typeof v==='string'&&/^[a-f0-9]{64}$/.test(v))out[k]=v;else if(k==='committedUrlHash'&&v===null)out[k]=null;}
 for(const k of ['startedAtUTC','finishedAtUTC']){const v=get(k);if(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v))out[k]=v;}
 const tab=get('tabId');if(Number.isSafeInteger(tab)&&tab>=0)out.tabId=tab;
 const outcome=get('commandOutcome');if(navigationOutcomes072.includes(outcome))out.commandOutcome=outcome;
 if(get('snapshotState')==='unavailable')out.snapshotState='unavailable';
 if(navigationTargetStates072.includes(get('targetAccess')))out.targetAccess=get('targetAccess');
 const warnings=projectNavigationWarnings072(get('metadataWarnings'));if(warnings.length)out.metadataWarnings=warnings;
 const o=get('requestedOrigin');if(typeof o==='string'&&o.length<=8192)out.requestedOrigin=origin(o);
 const observation=get('commandObservation');out.commandObservation=observation===null?null:projectCommandObservation072(observation)??null;
 const response=get('response'),p=k=>dataProperty066(response,k),status=p('status');out.response=null;
 if(status===null||Number.isInteger(status)&&status>=100&&status<=599){const h=p('urlHash'),u=p('urlOrigin'),sw=p('fromServiceWorker'),ra=p('retryAfter'),rt=p('retryAfterTruncated');out.response={status,fromServiceWorker:typeof sw==='boolean'?sw:null,urlOrigin:typeof u==='string'&&u.length<=8192?origin(u):null,urlHash:typeof h==='string'&&/^[a-f0-9]{64}$/.test(h)?h:null,retryAfter:typeof ra==='string'&&ra.length<=256?ra:null,retryAfterTruncated:rt===true,...(challengeHeaderStates072.includes(p('challengeHeader'))?{challengeHeader:p('challengeHeader')}:{}),...(validWafAction072(p('wafAction'),status)?{wafAction:p('wafAction')}:{})};}
 if(out.response&&out.commandOutcome==='reported-error'&&p('source')===errorResponseSource){
  out.response.source=errorResponseSource;
  if(redirectCount072(p('redirectCount')))out.response.redirectCount=p('redirectCount');
 }
 if(out.response&&p('contentType')==='application/pdf')out.response.contentType='application/pdf';
 const transfer=projectTransfer(get('transfer'),out.response);
 if(transfer&&out.commandOutcome!=='not-dispatched')out.transfer=transfer;
 return out;
}

const mediaTypes=['unavailable','other','application/pdf','application/zip','application/xml','text/xml',
 'text/html','application/xhtml+xml','image/jpeg','image/webp','image/png','application/octet-stream','text/plain','text/csv','application/json'];
const dispositions=['attachment','inline','other','not-observed','unavailable'];
const correlations=['ambiguous','response-url-match','request-url-match','unmatched','not-observed'];
const destinations=['same','changed','unknown'];
export function projectTransfer(t,response){
 const get=k=>dataProperty066(t,k),integer=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000;
 const mediaType=get('mediaType'),disposition=get('disposition'),correlation=get('correlation');
 const redirects=get('redirects'),destination=get('destination'),downloadCount=get('downloadCount'),popupCount=get('popupCount');
 if(!mediaTypes.includes(mediaType)||!dispositions.includes(disposition)||!correlations.includes(correlation)||
    !destinations.includes(destination)||!integer(downloadCount)||!integer(popupCount)||
    !(redirects===null||Number.isInteger(redirects)&&redirects>=0&&redirects<=12))return;
 if((downloadCount===0)!==(correlation==='not-observed')||
    ['request-url-match','response-url-match'].includes(correlation)&&downloadCount!==1)return;
 if(!response&&(destination!=='unknown'||mediaType!=='unavailable'||disposition!=='unavailable'||redirects!==null)||
    response&&correlation==='request-url-match'||correlation==='response-url-match'&&
    (!dataProperty066(response,'urlHash')||redirects===null||destination==='unknown')||
    (mediaType==='application/pdf')!==(dataProperty066(response,'contentType')==='application/pdf'))return;
 const matching=correlation==='request-url-match'||correlation==='response-url-match';
 const candidate=matching||disposition==='attachment'||mediaType==='application/pdf';
 return {mediaType,disposition,destination,redirects,downloadCount,popupCount,correlation,
  scope:'original Page through navigation receipt',completion:'unobserved',bytes:'unverified',automaticReplay:false,
  ...(candidate?{next:'Inspect the matching download or viewer and verify the actual bytes with inspectBrowserArtifact or inspectFieldDownload069. No new request was made by this observation.'}:{}),
  meaning:'A match relates one Page event by URL and time. It does not identify a saved file or a live viewer. No event does not establish absence.'};
}
