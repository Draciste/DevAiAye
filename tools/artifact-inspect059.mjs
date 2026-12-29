import {Worker} from 'node:worker_threads';
import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const parseLimit=8388608,fingerprintLimit=134217728;
const artifactKinds=['auto','font','pdf','pdf-text','pdf-image','local-image','map-image','script','html','fingerprint','oai-pmh'];
const analysisDeadline=()=>Object.assign(Error('Artifact inspection deadline exceeded'),{code:'ANALYSIS_DEADLINE'});
function unchanged(before,after,bytes){
 if(bytes!==before.size||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs)
  throw Error('Artifact changed during read');
}
async function fingerprint(file,before,deadline){
 const buffer=Buffer.allocUnsafe(65536), hash=createHash('sha256');
 let position=0,signature='unknown';
 while(position<before.size){
  if(performance.now()>=deadline)throw analysisDeadline();
  const {bytesRead}=await file.read(buffer,0,Math.min(buffer.length,before.size-position),position);
  if(!bytesRead)break;
  const part=buffer.subarray(0,bytesRead);
  if(position===0&&part.subarray(0,5).equals(Buffer.from('%PDF-')))signature='pdf-header';
  hash.update(part);position+=bytesRead;
 }
 unchanged(before,await file.stat(),position);
 if(performance.now()>=deadline)throw analysisDeadline();
 return {bytes:position,sha256:hash.digest('hex'),signature};
}
const mediaTypes=['image/jpeg','image/webp','image/png','application/octet-stream','text/html','application/xml','text/xml','other'];
const label={type:'string',minLength:1,maxLength:96};
const size={type:'integer',minimum:1,maximum:12000000};
const origin={type:'integer',minimum:0,maximum:11999999};
const dimensionFields={width:size,height:size};
const regionFields={...dimensionFields,x:origin,y:origin};
const geometry=properties=>({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
const imageFields={
 region:geometry(regionFields),dimensions:geometry(dimensionFields),
 languages:{type:'array',minItems:1,maxItems:2,uniqueItems:true,items:{enum:['eng','ces']},description:'Opt in to offline OCR of these pixels using preinstalled models.'},
 includeImage:{type:'boolean',description:'Include a PNG crop only if it fits the output cap.'}
};
const referenceFields={
 printedLabel:label,viewerIndex:{type:'integer',minimum:0,maximum:10000000},imageId:label
};
const requestFacts={requestedType:{enum:mediaTypes},responseType:{enum:mediaTypes},suffix:{enum:['png','jpg','jpeg','webp','none','other']}};
function validMetadata(data,fields){
 if(!data||typeof data!=='object'||Array.isArray(data))return false;
 return Object.entries(data).every(([k,v])=>{
  if(!Object.hasOwn(fields,k))return false;
  const f=fields[k];
  return f.enum?f.enum.includes(v):f===label?typeof v==='string'&&v.trim()&&v.length<=96&&v.isWellFormed()&&!/\p{Cc}/u.test(v):
   integer(v,f.minimum,f.maximum);
 });
}
export async function inspectBrowserArtifact(request={}) {
 if(!request||typeof request!=='object'||Array.isArray(request))throw Error('Invalid bounded artifact inspection request');
 request=Object.assign(Object.create(null),request);
 const {path,kind='auto',region,dimensions,languages,includeImage,scale,page,reference,continuation,requestFacts:mapFacts,expectedSha256,sourceType='script',maxInputBytes=2097152,maxOutputBytes=262144,maxItems=100,timeoutMs=kind==='pdf-text'||kind==='pdf-image'||languages?24000:5000}=request;
 if(Object.keys(request).some(k=>!['path','kind',...Object.keys(imageFields),'scale','page','reference','continuation','requestFacts','expectedSha256','sourceType','maxInputBytes','maxOutputBytes','maxItems','timeoutMs'].includes(k))||typeof path!=='string'||!isAbsolute(path)||(process.platform==='win32'&&/^[\\/]{2}/.test(path))||!artifactKinds.includes(kind)||!['script','module'].includes(sourceType)||!integer(maxInputBytes,1,kind==='fingerprint'?fingerprintLimit:parseLimit)||!integer(maxOutputBytes,1024,1048576)||!integer(maxItems,1,1000)||!integer(timeoutMs,100,30000))throw Error('Invalid bounded artifact inspection request');
 const pdf=kind==='pdf-text'||kind==='pdf-image',image=kind==='pdf-image'||kind==='local-image';
 if(scale!==undefined&&(kind!=='pdf-image'||!Number.isFinite(scale)||scale<0.25||scale>4)||
    Object.keys(imageFields).some(k=>request[k]!==undefined&&!image)||
    includeImage!==undefined&&typeof includeImage!=='boolean'||
    languages!==undefined&&(!Array.isArray(languages)||languages.length<1||languages.length>2||
     new Set(languages).size!==languages.length||![...languages].every(k=>['eng','ces'].includes(k)))||
    region!==undefined&&(!validMetadata(region,regionFields)||Object.keys(region).length!==4)||
    dimensions!==undefined&&(!validMetadata(dimensions,dimensionFields)||Object.keys(dimensions).length!==2))
  throw Error('Invalid local image request');
 if(mapFacts!==undefined&&(kind!=='map-image'||!validMetadata(mapFacts,requestFacts)))
  throw Error('Map facts apply only to map-image. Use normalized media types.');
 if(reference!==undefined&&(!pdf||!validMetadata(reference,referenceFields)))
  throw Error('PDF printed and viewer references require kind pdf-text or pdf-image');
 if(continuation!==undefined&&(kind!=='pdf-text'||!continuation||typeof continuation!=='object'||Array.isArray(continuation)||
    Object.keys(continuation).sort().join(',')!=='item,page,reader,sha256'||!integer(continuation.item,1,1000000)||
    continuation.page!==(page??1)||typeof continuation.sha256!=='string'||!/^[a-f0-9]{64}$/.test(continuation.sha256)||
    typeof continuation.reader!=='string'||!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(continuation.reader)))
  throw Error('PDF continuation requires the original page, reader and file');
 if(page!==undefined&&(!pdf||!integer(page,1,100000))||
    expectedSha256!==undefined&&(typeof expectedSha256!=='string'||!/^[a-f\d]{64}$/i.test(expectedSha256)))
  throw Error('Invalid PDF page or expected SHA-256');
 const checkHash=sha=>{if(expectedSha256&&expectedSha256.toLowerCase()!==sha)
  throw Object.assign(Error('Artifact SHA-256 differs from the selected source'),{code:'ARTIFACT_IDENTITY_MISMATCH'});};
 const deadline=performance.now()+timeoutMs;
 const publish=result=>{
  const output=boundedOutput(result,maxOutputBytes);
  if(performance.now()>=deadline)throw analysisDeadline();
  return output;
 };
 const f=await open(path,constants.O_RDONLY | (constants.O_NONBLOCK || 0));
 let b,identity;
 try{
  const stat=await f.stat();
  if(!stat.isFile())throw Error('Artifact must be a regular file');
  if(stat.size>maxInputBytes)throw Error(`Regular artifact exceeds input bound (${stat.size} observed bytes; ${maxInputBytes} allowed). For large-file identity, use kind:fingerprint with an explicit byte allowance up to ${fingerprintLimit}.`);
  if(kind==='fingerprint')identity=await fingerprint(f,stat,deadline);
  else{
   b=Buffer.allocUnsafeSlow(stat.size+1);let n=0;
   while(n<b.length){
    if(performance.now()>=deadline)throw analysisDeadline();
    const {bytesRead}=await f.read(b,n,b.length-n,n);
    if(!bytesRead)break;
    n+=bytesRead;
   }
   unchanged(stat,await f.stat(),n);b=b.subarray(0,n);
  }
 }finally{await f.close();}
 if(identity){
  const {bytes,sha256,signature}=identity;checkHash(sha256);
  return publish({kind:'local-browser-artifact-inspection',source:{path,bytes,sha256},
   analysis:{kind:'fingerprint',state:'observed',signature},
   limits:'Byte identity and a header hint only. Format validity and document content were not inspected. Same-handle stat checks do not prove an atomic snapshot.'});
 }
 const source={path,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')};
 checkHash(source.sha256);
 if(continuation&&continuation.sha256!==source.sha256)
  throw Object.assign(Error('PDF continuation belongs to another file'),{code:'ARTIFACT_IDENTITY_MISMATCH'});
 const envelope=analysis=>({kind:'local-browser-artifact-inspection',source,analysis,trust:'Untrusted source data; indicators are not verdicts. No source executed or network requested.',limits:(kind==='pdf-text'?'Single-page text analysis. ':kind==='map-image'||image?'Local raster decode. ':'Offline static metadata only. ')+'Worker resource limits and deadline are not an OS sandbox. Same-handle stat checks do not prove an atomic snapshot against all concurrent modifications.'});
 // The PDF reader can shorten the list of text items, but it does not
 // have the path or other envelope fields. Budget their actual JSON cost.
 const overhead=pdf||image?Buffer.byteLength(JSON.stringify(envelope(null)))-4:0;
 const readerBudget=maxOutputBytes-overhead;
 if(readerBudget<2)throw Object.assign(Error('Source metadata exceeds the configured output bound'),{code:'ANALYSIS_REJECTED'});
 const remaining=deadline-performance.now();
 if(remaining<=0)throw analysisDeadline();
 const worker=new Worker(new URL('./artifact-worker059.mjs',import.meta.url),{stdout:true,stderr:true,workerData:{bytes:b,kind,region,dimensions,languages,includeImage,scale,page,reference,continuation,mapFacts,fileHash:source.sha256,sourceType,maxItems,maxOutputBytes:readerBudget},transferList:[b.buffer],resourceLimits:{maxOldGenerationSizeMb:image?192:96,maxYoungGenerationSizeMb:16,stackSizeMb:2},execArgv:[]});
 worker.stdout.resume();worker.stderr.resume();
 const analysis=await new Promise((resolve,reject)=>{
  let settled=false;
  const done=(error,value)=>{
   if(settled)return;
   settled=true;
   clearTimeout(timer);
   void worker.terminate();
   if(error)return reject(error);
   // A busy event loop can dispatch a message before an overdue timer.
   if(performance.now()>=deadline)return reject(analysisDeadline());
   resolve(value);
  };
  const timeLeft=deadline-performance.now();
  const timer=setTimeout(()=>done(analysisDeadline()),Math.max(1,Math.ceil(timeLeft)));
  worker.once('message',x=>x.ok?done(null,x.result):done(Object.assign(Error(x.error),{code:'ANALYSIS_REJECTED'})));
  worker.once('error',()=>done(Object.assign(Error('Artifact worker failed or exhausted its resource budget'),{code:'ANALYSIS_WORKER_FAILED'})));
  worker.once('exit',()=>done(Error('Artifact worker exited without a result')));
  if(timeLeft<=0)done(analysisDeadline());
 });
 return publish(envelope(analysis));
}
function boundedOutput(result,maxOutputBytes){
 if(Buffer.byteLength(JSON.stringify(result))>maxOutputBytes)throw Object.assign(Error('Artifact inspection output exceeds configured bound'),{code:'ANALYSIS_REJECTED'});
 return result;
}
export const artifact059Schemas={inspectBrowserArtifact:{type:'object',additionalProperties:false,required:['path'],properties:{path:{type:'string',minLength:1},kind:{enum:artifactKinds,description:'pdf checks metadata. pdf-text reads embedded text on one page. Use local-image or pdf-image with languages for optional offline OCR.'},page:{type:'integer',minimum:1,maximum:100000,default:1},
 ...imageFields,scale:{type:'number',minimum:0.25,maximum:4},
 reference:{type:'object',additionalProperties:false,properties:referenceFields,description:'Request citation context. Printed labels, image ID and viewer index are caller observations only.'},
 continuation:{type:'object',additionalProperties:false,required:['reader','page','item','sha256'],properties:{
  reader:{type:'string',maxLength:17},page:{type:'integer',minimum:1,maximum:100000},item:{type:'integer',minimum:1,maximum:1000000},sha256:{type:'string',pattern:'^[a-f0-9]{64}$'}}},
 requestFacts:{type:'object',additionalProperties:false,properties:requestFacts,description:'Caller-observed suffix, map request format and response type. Raster decoding is independent.'},
 expectedSha256:{type:'string',pattern:'^[a-fA-F0-9]{64}$'},sourceType:{enum:['script','module']},maxInputBytes:{type:'integer',minimum:1,maximum:fingerprintLimit},maxOutputBytes:{type:'integer',minimum:1024,maximum:1048576},maxItems:{type:'integer',minimum:1,maximum:1000},timeoutMs:{type:'integer',minimum:100,maximum:30000,description:'Total deadline in ms. Defaults to 24000 for PDF text, PDF rendering or OCR, 5000 otherwise.'}},
 allOf:[{if:{required:['requestFacts']},then:{required:['kind'],properties:{kind:{const:'map-image'}}}},
 {if:{anyOf:[{required:['page']},{required:['reference']}]},then:{required:['kind'],properties:{kind:{enum:['pdf-text','pdf-image']}}}},
 {if:{required:['continuation']},then:{required:['kind'],properties:{kind:{const:'pdf-text'}}}},
 {if:{required:['scale']},then:{required:['kind'],properties:{kind:{const:'pdf-image'}}}},
 {if:{anyOf:Object.keys(imageFields).map(k=>({required:[k]}))},then:{required:['kind'],properties:{kind:{enum:['local-image','pdf-image']}}}},{if:{required:['kind'],properties:{kind:{const:'fingerprint'}}},else:{properties:{maxInputBytes:{maximum:parseLimit}}}}]}};
export const artifact059Dispatch={inspectBrowserArtifact};
