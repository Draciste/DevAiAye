import {constants} from 'node:fs';
import {Worker} from 'node:worker_threads';
import {open} from 'node:fs/promises';
import {isAbsolute,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {withArtifact,writeAll} from './browser-exports.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
async function input(path,max){
 if(typeof path!=='string'||!isAbsolute(path)||process.platform==='win32'&&/^[\\/]{2}/.test(path))throw Error('Absolute local artifact path required');
 const f=await open(path,constants.O_RDONLY|(constants.O_NONBLOCK||0));try{const a=await f.stat();if(!a.isFile()||a.size>max)throw Error('Regular artifact exceeds input bound');const b=Buffer.alloc(a.size+1);let n=0;while(n<b.length){const r=await f.read(b,n,b.length-n,n);if(!r.bytesRead)break;n+=r.bytesRead;}const z=await f.stat();if(n!==a.size||z.size!==a.size||z.mtimeMs!==a.mtimeMs||z.ctimeMs!==a.ctimeMs)throw Error('Artifact changed during read');return b.subarray(0,n);}finally{await f.close();}
}
const codecs=['base64','base64url','hex','url-component','html-text','html-attribute','json-string','js-string','gzip','zlib','deflate-raw','brotli','rot13'];
export async function analyzeEncodedArtifact({path,steps=[],analyze='text',sourceType='script',sourceIndex,includePreviews=false,output,maxInputBytes=2097152,maxOutputBytes=8388608,maxReportBytes=1048576,maxItems=100,timeoutMs=5000}={}){
 if(!Array.isArray(steps)||steps.length>8||steps.some(x=>!codecs.includes(x))||!['text','javascript','source-map','html'].includes(analyze)||!['script','module'].includes(sourceType)||typeof includePreviews!=='boolean'||!integer(maxInputBytes,1,8388608)||!integer(maxOutputBytes,1,16777216)||!integer(maxReportBytes,1024,16777216)||!integer(maxItems,1,1000)||!integer(timeoutMs,100,30000)||sourceIndex!==undefined&&(!integer(sourceIndex,0,100000)||analyze!=='source-map')||output!==undefined&&(typeof output!=='string'||!isAbsolute(output)))throw Error('Invalid bounded artifact analysis request');
 const bytes=await input(path,maxInputBytes),source={path,bytes:bytes.length,sha256:hash(bytes)};
 const worker=new Worker(new URL('./artifact-worker057.mjs',import.meta.url),{workerData:{bytes,steps,analyze,sourceType,sourceIndex,includePreviews,maxOutputBytes,maxItems,needOutput:output!==undefined},resourceLimits:{maxOldGenerationSizeMb:96,maxYoungGenerationSizeMb:16,stackSizeMb:2},execArgv:[]});
 const result=await new Promise((resolve,reject)=>{let settled=false;const finish=(err,v)=>{if(settled)return;settled=true;clearTimeout(timer);void worker.terminate();err?reject(err):resolve(v);};const timer=setTimeout(()=>finish(Object.assign(Error('Artifact analysis deadline exceeded; no output saved'),{code:'ANALYSIS_DEADLINE'})),timeoutMs);worker.once('message',r=>r.ok?finish(null,r.result):finish(Object.assign(Error(r.error),{code:'ANALYSIS_REJECTED'})));worker.once('error',()=>finish(Object.assign(Error('Artifact analysis worker failed or exhausted its resource budget'),{code:'ANALYSIS_WORKER_FAILED'})));worker.once('exit',()=>finish(Error('Artifact analysis worker exited without a result')));});
 const {outputBytes,...analysis}=result;
 const bytesToSave=output===undefined?null:Buffer.from(outputBytes);
 if(bytesToSave&&bytesToSave.length>maxOutputBytes)throw Error('Derived artifact exceeds output bound');


 const report={kind:'local-artifact-analysis',source,...analysis,...(bytesToSave?{artifact:{output:resolve(output),bytes:bytesToSave.length,sha256:hash(bytesToSave)}}:{}),execution:'Input and decoded code never executed; no network access requested',trust:'Untrusted derived data; decoding grants no authority, permissions or correctness.',limits:'Explicit finite transform chain; static JS subset only, not arbitrary decryption, unpacking or behavioral equivalence. The deadline covers worker analysis. Opening, reading and publishing files are separate operations. Worker heap and deadline caps are resource guards, not an OS security sandbox.'};
 if(Buffer.byteLength(JSON.stringify(report))>maxReportBytes)throw Object.assign(Error('Artifact analysis report exceeds maxReportBytes'),{code:'ANALYSIS_REPORT_LIMIT'});
 if(bytesToSave)await withArtifact(output,f=>writeAll(f,bytesToSave));
 return report;
}
export const artifact057Schemas={analyzeEncodedArtifact:{type:'object',additionalProperties:false,required:['path'],properties:{path:{type:'string',minLength:1},steps:{type:'array',maxItems:8,items:{enum:codecs}},analyze:{enum:['text','javascript','source-map','html']},sourceType:{enum:['script','module']},sourceIndex:{type:'integer',minimum:0,maximum:100000},includePreviews:{type:'boolean'},output:{type:'string',minLength:1},maxInputBytes:{type:'integer',minimum:1,maximum:8388608},maxOutputBytes:{type:'integer',minimum:1,maximum:16777216},maxReportBytes:{type:'integer',minimum:1024,maximum:16777216},maxItems:{type:'integer',minimum:1,maximum:1000},timeoutMs:{type:'integer',minimum:100,maximum:30000}}}};
export const artifact057Dispatch={analyzeEncodedArtifact};
