import {hasIdentityText} from './utf16-slice.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
import {cssMedia058Methods,cssMedia058Schemas,cssMedia058Runtime} from './css-media058.mjs';
import {domNative057} from './dom-native057.mjs';
import {inspectMediaArtifact} from './media-artifacts.mjs';
import {checkRawSyntax} from './workflow-local056.mjs';
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const name=x=>hasIdentityText(x)&&withinCodePoints(x,512);
const states=['login','paidPlan','membership','challenge','upsell'];
export function assessAccessOutcome({operation,expectedEntity,observedEntity,representation,representationObserved=false,markers={}}={}){
 if(!name(operation)||!name(representation)||expectedEntity!==undefined&&!name(expectedEntity)||observedEntity!==undefined&&!name(observedEntity)||typeof representationObserved!=='boolean'||!obj(markers)||Object.keys(markers).some(k=>!states.includes(k)||typeof markers[k]!=='boolean'))throw Error('Explicit operation, representation and bounded evidence required');
 const present=states.filter(k=>markers[k]),entityMatch=expectedEntity===undefined||observedEntity===undefined?null:expectedEntity===observedEntity;
 return {kind:'access-outcome-assessment',operation,representation,expectedEntity:expectedEntity??null,observedEntity:observedEntity??null,entityMatch,markers:{...markers},state:entityMatch===false?'entity-mismatch':present.length>1?'mixed-access-markers':present.length===1?present[0]:representationObserved?(entityMatch===true?'matching-representation-observed':'representation-observed-entity-unverified'):'unknown',representationObserved,provenance:'Caller-supplied observations; no independent source validation',applicationVerification:'not-checked',action:'none',limits:'Login, subscription, membership, challenge and upsell are different context markers, not interchangeable authorization or evidence that another permitted representation is absent. No retry, unlock, entitlement inference or access bypass.'};
}
function dimensions(x){if(x===undefined)return null;if(!obj(x)||Object.keys(x).some(k=>!['width','height'].includes(k))||!['width','height'].every(k=>Number.isSafeInteger(x[k])&&x[k]>0&&x[k]<=1000000))throw Error('Positive explicit width/height required');return {...x};}
export function compareImageEvidence({preview,offered,actual}={}){
 preview=dimensions(preview);offered=dimensions(offered);actual=dimensions(actual);
 return {kind:'image-dimension-evidence',preview,offered,actual,actualMatchesOffer:actual&&offered?actual.width===offered.width&&actual.height===offered.height:null,actualHasMorePixelsThanPreview:actual&&preview?actual.width*actual.height>preview.width*preview.height:null,provenance:'Caller-supplied dimensions; acquisition/file validation remains separate',meaning:'Pixel dimensions are not visual quality, intended original, byte provenance or complete decode.'};
}
export function assessExtractionCoverage({observedIds,declaredTotal=null,previousIds,sourceTruncated=false}={}){
 if(!Array.isArray(observedIds)||observedIds.length>10000||observedIds.some(x=>!name(x))||previousIds!==undefined&&(!Array.isArray(previousIds)||previousIds.length>10000||previousIds.some(x=>!name(x)))||declaredTotal!==null&&(!Number.isSafeInteger(declaredTotal)||declaredTotal<0)||typeof sourceTruncated!=='boolean')throw Error('Bounded explicit record IDs/counts required');
 const unique=new Set(observedIds),previous=previousIds===undefined?null:new Set(previousIds),sameSet=previous===null?null:previous.size===unique.size&&[...unique].every(x=>previous.has(x));
 return {kind:'extraction-coverage-assessment',observedRows:observedIds.length,observedUnique:unique.size,duplicates:observedIds.length-unique.size,declaredTotal,countMatchesDeclaration:declaredTotal===null?null:unique.size===declaredTotal,sameObservedSet:sameSet,sourceTruncated,complete:false,meaning:'Caller-selected identity keys, counts and declarations may be wrong. Count equality/stability do not establish complete extraction; pagination/cursor/virtualization and source coverage require separate evidence.'};
}
export const mining057Methods={
 async inspectCSSMedia(...args){return cssMedia058Methods.inspectCSSMedia.apply(this,args);},
 async checkTargetSyntax(tabId,{body}={}){if(typeof body!=='string'||!body.trim()||Buffer.byteLength(body)>1048576)throw Error('Bounded trusted caller body required');const code=await this.targetCode(tabId,body);return {...await checkRawSyntax({code}),scope:'Actual generated target wrapper, including lexical isolation; no browser call',tabId};},
 async reconcileMediaDownload(handle,{preview,offered,inspectImage=false,ffprobe,...options}={}){
  dimensions(preview);dimensions(offered);if(typeof inspectImage!=='boolean'||ffprobe!==undefined&&typeof ffprobe!=='string')throw Error('Invalid explicit image inspection');
  const download=await this.verifyDownloadArtifact(handle,options);let media=null,actual;
  if(inspectImage){media=await inspectMediaArtifact({file:options.path,ffprobe});if(media.sha256!==download.artifact.sha256)throw Error('Artifact changed between reconciliation and probe');const video=media.info?.streams?.find(x=>x.codec_type==='video');if(video&&Number.isSafeInteger(video.width)&&Number.isSafeInteger(video.height)&&video.width>0&&video.height>0)actual={width:video.width,height:video.height};}
  return {kind:'media-download-reconciliation',download,media,dimensions:{...compareImageEvidence({preview,offered,actual}),provenance:{preview:'caller-supplied',offered:'caller-supplied',actual:actual?'local ffprobe metadata; file hash matched reconciliation':'not observed'}},action:'none',limits:'No download is started/replayed. Probe is explicit and local; attribution and transport gaps remain in original download evidence.'};
 }
};
const dim={type:'object',additionalProperties:false,required:['width','height'],properties:{width:{type:'integer',minimum:1,maximum:1000000},height:{type:'integer',minimum:1,maximum:1000000}}};
export {cssMedia058Runtime as cssMedia057Runtime};
const boundedString={type:'string',minLength:1,maxLength:512};
export const mining057Schemas={inspectCSSMedia:cssMedia058Schemas.inspectCSSMedia,checkTargetSyntax:{type:'object',additionalProperties:false,required:['body'],properties:{body:{type:'string',minLength:1,maxLength:1048576}}},reconcileMediaDownload:{type:'object',additionalProperties:false,required:['guid','path'],properties:{guid:{type:'string',minLength:1,maxLength:256},path:{type:'string',minLength:1},format:{type:'string',maxLength:128},expectedSha256:{type:'string',pattern:'^[a-fA-F0-9]{64}$'},maxBytes:{type:'integer',minimum:1,maximum:1073741824},preview:dim,offered:dim,inspectImage:{type:'boolean'},ffprobe:{type:'string',minLength:1}}}};
export const mining057OfflineSchemas={assessAccessOutcome:{type:'object',additionalProperties:false,required:['operation','representation'],properties:{operation:boundedString,representation:boundedString,expectedEntity:boundedString,observedEntity:boundedString,representationObserved:{type:'boolean'},markers:{type:'object',additionalProperties:false,properties:Object.fromEntries(states.map(k=>[k,{type:'boolean'}]))}}},compareImageEvidence:{type:'object',additionalProperties:false,properties:{preview:dim,offered:dim,actual:dim}},assessExtractionCoverage:{type:'object',additionalProperties:false,required:['observedIds'],properties:{observedIds:{type:'array',maxItems:10000,items:boundedString},previousIds:{type:'array',maxItems:10000,items:boundedString},declaredTotal:{anyOf:[{type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER},{type:'null'}]},sourceTruncated:{type:'boolean'}}}};
export const mining057OfflineDispatch={assessAccessOutcome,compareImageEvidence,assessExtractionCoverage};
