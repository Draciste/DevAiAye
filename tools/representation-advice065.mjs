import {withinCodePoints} from './utf16-slice.mjs';
import {createHash} from 'node:crypto';

const fail=message=>{throw new Error(message)};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const allowed=(x,names)=>{if(!object(x)||Object.keys(x).some(k=>!names.includes(k)))fail('Invalid options');};
const dimension=x=>x===undefined||x===null?null:Number.isSafeInteger(x)&&x>0&&x<=100000000?x:fail('Invalid dimension');
function boundedValue(value){
 if(value===undefined)return {value:null,truncated:false};
 let encoded;
 try{encoded=JSON.stringify(value)}catch{fail('Metadata must be JSON serializable')}
 if(encoded===undefined)fail('Metadata must be JSON serializable');
 if(Buffer.byteLength(encoded,'utf8')>4096)return {value:null,truncated:true};
 return {value:JSON.parse(encoded),truncated:false};
}
function representation(input,index){
 allowed(input,['id','url','width','height','role','metadata','provenance','evidenceState']);
 if(typeof input.id!=='string'||!input.id||!withinCodePoints(input.id,128))fail('Invalid representation id');
 const role=input.role??'unknown',evidenceState=input.evidenceState??'unknown';
 if(!['preview','original','variant','unknown'].includes(role)||!['declared','observed','verified','unknown'].includes(evidenceState))fail('Invalid role or evidence state');
 let safeUrl=null,urlFingerprint=null;
 if(input.url!==undefined&&input.url!==null){
  if(typeof input.url!=='string'||!withinCodePoints(input.url,8192))fail('Invalid URL');
  let u;try{u=new URL(input.url)}catch{fail('Invalid URL')}
  if(!['http:','https:'].includes(u.protocol))fail('HTTP(S) URL required');
  urlFingerprint=createHash('sha256').update(input.url,'utf8').digest('hex');
  u.username='';u.password='';u.search='';u.hash='';safeUrl=u.href;
 }
 const metadata=boundedValue(input.metadata),provenance=boundedValue(input.provenance);
 return {id:input.id,inputIndex:index,url:safeUrl,urlFingerprint,width:dimension(input.width),height:dimension(input.height),role,evidenceState,metadata:metadata.value,provenance:provenance.value,metadataTruncated:metadata.truncated,provenanceTruncated:provenance.truncated};
}
function canonical(value){if(Array.isArray(value))return value.map(canonical);if(object(value))return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value;}
function compare(current,candidate){
 const c=current.width!==null&&current.height!==null&&candidate.width!==null&&candidate.height!==null;
 const dimensions=!c?'unknown':candidate.width>=current.width&&candidate.height>=current.height&&(candidate.width>current.width||candidate.height>current.height)?'larger-or-equal':candidate.width<=current.width&&candidate.height<=current.height&&(candidate.width<current.width||candidate.height<current.height)?'smaller-or-equal':candidate.width===current.width&&candidate.height===current.height?'equal':'mixed';
 const ar=current.metadata?.region,br=candidate.metadata?.region;
 const region=ar===undefined||br===undefined?'not-established':JSON.stringify(canonical(ar))===JSON.stringify(canonical(br))?'matching-declarations':'conflicting-declarations';
 const kind=typeof candidate.metadata?.kind==='string'?candidate.metadata.kind.toLowerCase():'';
 const manifest=['manifest','iiif','dzi','zoomify'].includes(kind);
 const reasons=[];
 if(dimensions==='larger-or-equal')reasons.push('larger-declared-dimensions');
 if(candidate.role==='original')reasons.push('role-original-asserted');
 if(manifest)reasons.push('manifest-kind-asserted');
 const recommendation=reasons.length&&region!=='conflicting-declarations'?'consider-after-content-and-quality-check':region==='conflicting-declarations'?'compare-region-before-selection':'no-quality-preference-established';
 return {dimensions,region,recommendation,reasons,conditions:'Dimensions, role, manifest kind and evidence state are caller-supplied; verify the same content, region, frame, actual pixels, encoding and access before selecting. Larger dimensions alone do not establish quality.'};
}
export function assessRepresentations065(options={}){
 allowed(options,['current','candidates','limit']);
 const {current,candidates,limit=20}=options;
 if(!Array.isArray(candidates)||candidates.length>100||!Number.isSafeInteger(limit)||limit<1||limit>100)fail('Candidates and limit must be bounded to 100');
 const reference=representation(current,'current');
 // Validate the entire submitted list, even when the output is limited.
 const all=candidates.map((x,i)=>representation(x,i));
 const entries=all.slice(0,limit).map(candidate=>({candidate,comparison:compare(reference,candidate)}));
 return {kind:'representation-advice065',current:reference,candidates:entries,coverage:{provided:all.length,returned:entries.length,truncated:entries.length<all.length,metadataTruncated:reference.metadataTruncated||reference.provenanceTruncated||all.some(x=>x.metadataTruncated||x.provenanceTruncated)},networkRequests:0,limits:'Explicit inputs only; no fetching, probing, image decoding, proof of common content, rights, source authenticity or quality. URL fingerprints hash exact supplied strings and are not anonymization. Caller-supplied metadata and provenance are returned and may contain sensitive information.'};
}
const representationSchema={type:'object',required:['id'],properties:{id:{type:'string',minLength:1,maxLength:128},url:{type:['string','null'],maxLength:8192},width:{type:['integer','null'],minimum:1,maximum:100000000},height:{type:['integer','null'],minimum:1,maximum:100000000},role:{enum:['preview','original','variant','unknown']},metadata:{},provenance:{},evidenceState:{enum:['declared','observed','verified','unknown']}},additionalProperties:false};
export const representationAdvice065OfflineDispatch={assessRepresentations065};
export const representationAdvice065OfflineSchemas={assessRepresentations065:{type:'object',required:['current','candidates'],properties:{current:representationSchema,candidates:{type:'array',maxItems:100,items:representationSchema},limit:{type:'integer',minimum:1,maximum:100}},additionalProperties:false}};
