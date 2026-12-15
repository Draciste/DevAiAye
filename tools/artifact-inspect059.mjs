import {Worker} from 'node:worker_threads';
import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const parseLimit=8388608,fingerprintLimit=134217728;
const artifactKinds=['auto','font','pdf','script','html','fingerprint','oai-pmh'];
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
export async function inspectBrowserArtifact(request={}) {
 if(!request||typeof request!=='object'||Array.isArray(request))throw Error('Invalid bounded artifact inspection request');
 request=Object.assign(Object.create(null),request);
 const {path,kind='auto',sourceType='script',maxInputBytes=2097152,maxOutputBytes=262144,maxItems=100,timeoutMs=5000}=request;
 if(Object.keys(request).some(k=>!['path','kind','sourceType','maxInputBytes','maxOutputBytes','maxItems','timeoutMs'].includes(k))||typeof path!=='string'||!isAbsolute(path)||(process.platform==='win32'&&/^[\\/]{2}/.test(path))||!artifactKinds.includes(kind)||!['script','module'].includes(sourceType)||!integer(maxInputBytes,1,kind==='fingerprint'?fingerprintLimit:parseLimit)||!integer(maxOutputBytes,1024,1048576)||!integer(maxItems,1,1000)||!integer(timeoutMs,100,30000))throw Error('Invalid bounded artifact inspection request');
 const deadline=performance.now()+timeoutMs;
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
  const {bytes,sha256,signature}=identity;
  return boundedOutput({kind:'local-browser-artifact-inspection',source:{path,bytes,sha256},
   analysis:{kind:'fingerprint',state:'observed',signature},
   limits:'Byte identity and a header hint only. Format validity and document content were not inspected. Same-handle stat checks do not prove an atomic snapshot.'},maxOutputBytes);
 }
 const source={path,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')};
 const remaining=deadline-performance.now();
 if(remaining<=0)throw analysisDeadline();
 const worker=new Worker(new URL('./artifact-worker059.mjs',import.meta.url),{workerData:{bytes:b,kind,sourceType,maxItems,maxOutputBytes},transferList:[b.buffer],resourceLimits:{maxOldGenerationSizeMb:96,maxYoungGenerationSizeMb:16,stackSizeMb:2},execArgv:[]});
 const analysis=await new Promise((resolve,reject)=>{let settled=false;const done=(e,v)=>{if(settled)return;settled=true;clearTimeout(timer);void worker.terminate();e?reject(e):resolve(v);};const timer=setTimeout(()=>done(analysisDeadline()),remaining);worker.once('message',x=>x.ok?done(null,x.result):done(Object.assign(Error(x.error),{code:'ANALYSIS_REJECTED'})));worker.once('error',()=>done(Object.assign(Error('Artifact worker failed or exhausted its resource budget'),{code:'ANALYSIS_WORKER_FAILED'})));worker.once('exit',()=>done(Error('Artifact worker exited without a result')));});
 const result={kind:'local-browser-artifact-inspection',source,analysis,trust:'Untrusted source data; indicators are not verdicts. No source executed or network requested.',limits:'Offline static metadata only; worker resource limits and deadline are not an OS sandbox. Same-handle stat checks do not prove an atomic snapshot against all concurrent modifications.'};
 return boundedOutput(result,maxOutputBytes);
}
function boundedOutput(result,maxOutputBytes){
 if(Buffer.byteLength(JSON.stringify(result))>maxOutputBytes)throw Object.assign(Error('Artifact inspection output exceeds configured bound'),{code:'ANALYSIS_REJECTED'});
 return result;
}
export const artifact059Schemas={inspectBrowserArtifact:{type:'object',additionalProperties:false,required:['path'],properties:{path:{type:'string',minLength:1},kind:{enum:artifactKinds},sourceType:{enum:['script','module']},maxInputBytes:{type:'integer',minimum:1,maximum:fingerprintLimit},maxOutputBytes:{type:'integer',minimum:1024,maximum:1048576},maxItems:{type:'integer',minimum:1,maximum:1000},timeoutMs:{type:'integer',minimum:100,maximum:30000}},
 allOf:[{if:{required:['kind'],properties:{kind:{const:'fingerprint'}}},else:{properties:{maxInputBytes:{maximum:parseLimit}}}}]}};
export const artifact059Dispatch={inspectBrowserArtifact};
