import {inspectData066,stringifyData066} from './data-boundary066.mjs';
import {Worker} from 'node:worker_threads';

function runSchemaWorker(workerData,timeoutMs,limited){
 const deadline=performance.now()+timeoutMs;
 return new Promise((resolve,reject)=>{
  let worker;
  try{
   worker=new Worker(new URL('./schema-worker062.mjs',import.meta.url),{
    workerData,execArgv:[],resourceLimits:{maxOldGenerationSizeMb:128,maxYoungGenerationSizeMb:16}
   });
  }catch{return reject(limited('worker-start-failed'));}
  let settled=false;
  const finish=(error,result)=>{
   if(settled)return;
   settled=true;
   clearTimeout(timer);
   void worker.terminate().catch(()=>{});
   if(error)reject(error);else resolve(result);
  };
  const timer=setTimeout(()=>finish(limited('deadline')),Math.max(0,deadline-performance.now()));
  worker.once('message',result=>{
   if(performance.now()>=deadline)finish(limited('deadline'));
   else finish(null,result);
  });
  worker.once('error',()=>finish(limited('worker-failed')));
  worker.once('exit',()=>{if(!settled)finish(limited('worker-exited'));});
 });
}

const checkTimeout=timeoutMs=>{
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<10||timeoutMs>10000)throw Error('Schema validation budget exceeded');
};

export async function validatePageToolArgs062(schema,args,{timeoutMs=2000}={}){
 checkTimeout(timeoutMs);
 try{inspectData066({schema,args},{maxBytes:1048576,maxNodes:100000,phase:'input'});}catch(e){throw Object.assign(Error('Schema validation budget exceeded or data invalid; no action dispatched'),{code:'PAGE_TOOL_VALIDATION_LIMIT',diagnostic:e.diagnostic,dispatch:'not-attempted',effectUnknown:false});}
 const limited=()=>Object.assign(Error('Page tool schema validation unavailable or over resource/deadline budget; no action dispatched'),{code:'PAGE_TOOL_VALIDATION_LIMIT',dispatch:'not-attempted',effectUnknown:false});
 const result=await runSchemaWorker({mode:'page-tool',schema,args},timeoutMs,limited);
 if(result?.invalidSchema)throw Object.assign(Error('Page tool schema invalid or unsupported'),{code:'PAGE_TOOL_SCHEMA_INVALID',dispatch:'not-attempted',effectUnknown:false});
 return {valid:result?.valid===true};
}

export async function validateExtractedRecords062(schema,records,{timeoutMs=2000}={}){
 checkTimeout(timeoutMs);
 const schemaData=JSON.parse(stringifyData066(schema,{maxBytes:262144,phase:'input'}));
 inspectData066(records,{maxBytes:8388608,maxNodes:1000000,phase:'input'});
 const limited=reason=>Object.assign(Error('Extraction schema validation exceeded its budget or became unavailable'),{
  code:'EXTRACTION_VALIDATION_LIMIT',dispatch:'not-attempted',effectUnknown:false,
  diagnostic:{kind:'schema-validation082',state:'unavailable',phase:'output',reason,timeoutMs}
 });
 const result=await runSchemaWorker({mode:'extraction',schema:schemaData,records},timeoutMs,limited);
 if(result?.error){
  const {message,code,diagnostic}=result.error;
  throw Object.assign(Error(message),{code,diagnostic,dispatch:'not-attempted',effectUnknown:false});
 }
 if(!Array.isArray(result?.results))throw limited('invalid-worker-result');
 return result.results;
}
