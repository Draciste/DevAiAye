import {Worker} from 'node:worker_threads';
import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
export async function inspectBrowserArtifact(request={}) {
 if(!request||typeof request!=='object'||Array.isArray(request))throw Error('Invalid bounded artifact inspection request');
 request=Object.assign(Object.create(null),request);
 const {path,kind='auto',sourceType='script',maxInputBytes=2097152,maxOutputBytes=262144,maxItems=100,timeoutMs=5000}=request;
 if(Object.keys(request).some(k=>!['path','kind','sourceType','maxInputBytes','maxOutputBytes','maxItems','timeoutMs'].includes(k))||typeof path!=='string'||!isAbsolute(path)||(process.platform==='win32'&&/^[\\/]{2}/.test(path))||!['auto','font','pdf','script','html'].includes(kind)||!['script','module'].includes(sourceType)||!integer(maxInputBytes,1,8388608)||!integer(maxOutputBytes,1024,1048576)||!integer(maxItems,1,1000)||!integer(timeoutMs,100,30000))throw Error('Invalid bounded artifact inspection request');
 const f=await open(path,constants.O_RDONLY | (constants.O_NONBLOCK || 0));let b;try{const a=await f.stat();if(!a.isFile()||a.size>maxInputBytes)throw Error('Regular artifact exceeds input bound');b=Buffer.allocUnsafeSlow(a.size+1).fill(0);let n=0;while(n<b.length){const r=await f.read(b,n,b.length-n,n);if(!r.bytesRead)break;n+=r.bytesRead;}const z=await f.stat();if(n!==a.size||z.size!==a.size||z.mtimeMs!==a.mtimeMs||z.ctimeMs!==a.ctimeMs)throw Error('Artifact changed during read');b=b.subarray(0,n);}finally{await f.close();}
 const source={path,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')};
 const worker=new Worker(new URL('./artifact-worker059.mjs',import.meta.url),{workerData:{bytes:b,kind,sourceType,maxItems,maxOutputBytes},transferList:[b.buffer],resourceLimits:{maxOldGenerationSizeMb:96,maxYoungGenerationSizeMb:16,stackSizeMb:2},execArgv:[]});
 const analysis=await new Promise((resolve,reject)=>{let settled=false;const done=(e,v)=>{if(settled)return;settled=true;clearTimeout(timer);void worker.terminate();e?reject(e):resolve(v);};const timer=setTimeout(()=>done(Object.assign(Error('Artifact inspection deadline exceeded'),{code:'ANALYSIS_DEADLINE'})),timeoutMs);worker.once('message',x=>x.ok?done(null,x.result):done(Object.assign(Error(x.error),{code:'ANALYSIS_REJECTED'})));worker.once('error',()=>done(Object.assign(Error('Artifact worker failed or exhausted its resource budget'),{code:'ANALYSIS_WORKER_FAILED'})));worker.once('exit',()=>done(Error('Artifact worker exited without a result')));});
 const result={kind:'local-browser-artifact-inspection',source,analysis,trust:'Untrusted source data; indicators are not verdicts. No source executed or network requested.',limits:'Offline static metadata only; worker resource limits and deadline are not an OS sandbox. Same-handle stat checks do not prove an atomic snapshot against all concurrent modifications.'};
 if(Buffer.byteLength(JSON.stringify(result))>maxOutputBytes)throw Object.assign(Error('Artifact inspection output exceeds configured bound'),{code:'ANALYSIS_REJECTED'});
 return result;
}
export const artifact059Schemas={inspectBrowserArtifact:{type:'object',additionalProperties:false,required:['path'],properties:{path:{type:'string',minLength:1},kind:{enum:['auto','font','pdf','script','html']},sourceType:{enum:['script','module']},maxInputBytes:{type:'integer',minimum:1,maximum:8388608},maxOutputBytes:{type:'integer',minimum:1024,maximum:1048576},maxItems:{type:'integer',minimum:1,maximum:1000},timeoutMs:{type:'integer',minimum:100,maximum:30000}}}};
export const artifact059Dispatch={inspectBrowserArtifact};
