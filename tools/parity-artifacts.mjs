import {inspectData066,stringifyData066,dataProperty066} from './data-boundary066.mjs';
import {summarizeWorkflowEvents,workflowLocal056Schemas} from './workflow-local056.mjs';
import {stat} from 'node:fs/promises';
import {openLocalTraceViewer,closeLocalTraceViewer} from './local-trace-viewer.mjs';
import {Worker} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {withArtifact,writeAll} from './browser-exports.mjs';
import {validateExtractedRecords062} from './schema-validation062.mjs';
import {accessibilityOptions,accessibilityResult,collectAxeAccessibility,readAxeSource} from './axe-accessibility.mjs';
const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const Ajv=require('ajv');
const hash=b=>createHash('sha256').update(b).digest('hex');
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const canonical=v=>Array.isArray(v)?Array.from({length:v.length},(_,i)=>canonical(dataProperty066(v,String(i)))):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(dataProperty066(v,k))])):v;
const stable=x=>stringifyData066(canonical(x),{maxBytes:65536,maxDepth:16,maxNodes:10000});
const bound=(n,max,name)=>{if(!Number.isSafeInteger(n)||n<1||n>max)throw Error('Invalid '+name)};
let visualQueue=Promise.resolve(),visualJobs=0;
async function runVisualComparison(options){
 if(visualJobs>=4)throw Object.assign(Error('Visual comparison queue is full; retry after a pending comparison completes'),{code:'VISUAL_COMPARISON_BUSY'});
 visualJobs++;
 const run=visualQueue.then(async()=>{
  const worker=new Worker(new URL('./visual-comparison-worker.mjs',import.meta.url),{
   workerData:options,resourceLimits:{maxOldGenerationSizeMb:96,maxYoungGenerationSizeMb:16,stackSizeMb:4},execArgv:[]
  });
  let timer;
  try{return await new Promise((resolve,reject)=>{
   const fail=(message,code)=>reject(Object.assign(Error(message),{code}));
   timer=setTimeout(()=>fail('Visual comparison exceeded its processing deadline','VISUAL_COMPARISON_DEADLINE'),45000);
   worker.once('message',value=>value.ok?resolve(value.result):reject(Object.assign(Error(value.message),value.details)));
   worker.once('error',()=>fail('Visual comparison worker failed','VISUAL_COMPARISON_WORKER_FAILED'));
   worker.once('exit',()=>fail('Visual comparison worker exited without a result','VISUAL_COMPARISON_WORKER_FAILED'));
  });}finally{clearTimeout(timer);await worker.terminate();}
 });
 visualQueue=run.catch(()=>{});
 try{return await run;}finally{visualJobs--;}
}
export async function compareVisual({baseline,current,baselineEnvironment,currentEnvironment,output,threshold=0.1,includeAA=false,exactRGBA=false,stability,baselineEvidence,currentEvidence,maxPixels=16000000,maxBytes=33554432}={}){
 inspectData066({baselineEnvironment,currentEnvironment},{maxBytes:65536,maxDepth:16,maxNodes:10000});
 if(!obj(baselineEnvironment)||!obj(currentEnvironment)||!['dpr','viewport','userAgent','fonts','mode'].every(k=>Object.hasOwn(baselineEnvironment,k)&&Object.hasOwn(currentEnvironment,k)))throw Error('Complete explicit capture environments required');
 if(stable(baselineEnvironment)!==stable(currentEnvironment))return {state:'environment-mismatch',baselineEnvironment,currentEnvironment};
 bound(maxPixels,64000000,'maxPixels');bound(maxBytes,67108864,'maxBytes');if(!Number.isFinite(threshold)||threshold<0||threshold>1||typeof includeAA!=='boolean'||typeof exactRGBA!=='boolean')throw Error('Invalid comparison options');
 if(stability!==undefined){
  inspectData066(stability,{maxBytes:32768,maxNodes:24,maxDepth:4});
  if(!obj(stability)||Object.keys(stability).some(k=>!['baselineRepeat','currentRepeat','region'].includes(k)))
   throw Error('Expected repeat captures and an optional region');
  const files=[baseline,current,stability.baselineRepeat,stability.currentRepeat];
  if(files.some(p=>typeof p!=='string'||!p.trim()))throw Error('Four local PNG paths required');
  const samples=await Promise.all(files.map(p=>stat(p,{bigint:true})));
  if(samples.some(s=>!s.isFile())||new Set(samples.map(s=>s.dev+'/'+s.ino)).size!==4)
   throw Error('Use four distinct regular capture files');
  const box=stability.region;
  if(box!==undefined&&(!obj(box)||Object.keys(box).length!==4||
    ['x','y','width','height'].some(k=>!Number.isSafeInteger(box[k])||box[k]<(['x','y'].includes(k)?0:1))))
   throw Error('Invalid comparison region');
 }
 const job=await runVisualComparison({baseline,current,baselineEvidence,currentEvidence,maxPixels,maxBytes,threshold,includeAA,exactRGBA,stability});
 if(job.state==='dimension-mismatch')return job;
 const {width:w,height:h,changedPixels:changed,exactChangedPixels,pngPreflight}=job;
 const bytes=Buffer.from(job.bytes.buffer,job.bytes.byteOffset,job.bytes.byteLength);
 const artifact=await withArtifact(output,async fh=>{await writeAll(fh,bytes);return {bytes:bytes.length,sha256:hash(bytes)};});return {state:'compared',...(job.stability?{stability:job.stability}:{}),width:w,height:h,pixels:w*h,changedPixels:changed,changedFraction:changed/(w*h),threshold,includeAA,measurement:includeAA?'pixelmatch threshold, anti-aliased pixels included':'pixelmatch threshold, anti-aliased pixels excluded',...(exactRGBA?{exactChangedPixels,exactComparison:'any RGBA channel differs'}:{}),artifact,pngPreflight,warnings:['Pixel differences do not establish semantic correctness or saved state.','Environment metadata is caller supplied and cannot establish exact font/rendering equivalence.']};
}
const extractionSchemaContract='Strict Ajv JSON Schema draft 7. Omit $schema or use http://json-schema.org/draft-07/schema or its Ajv alias http://json-schema.org/schema, with optional # at the root. Named formats are unsupported. Use pattern, type and other supported draft 7 keywords. Caller-provided schema compilation and validation run in a bounded worker.';
export async function validateExtracted({schema,records,source,truncated=false,minRecords}={}){
 if(!obj(schema)||!Array.isArray(records)||records.length>10000||!obj(source)||typeof truncated!=='boolean'||
  minRecords!==undefined&&(!Number.isSafeInteger(minRecords)||minRecords<0||minRecords>10000))throw Error('Schema, records, source and valid coverage requirements expected');
 const results=await validateExtractedRecords062(schema,records);
 const belowMinimum=minRecords!==undefined&&records.length<minRecords;
 return {kind:'schema-validation',source,truncated,state:truncated||belowMinimum?'incomplete':results.every(r=>r.valid)?'valid':'invalid',
  recordCount:records.length,...(minRecords!==undefined?{minRecords}:{}),...(belowMinimum?{reason:'minimum-records-not-met'}:{}),
  results,warnings:['Validation does not prove source truth; raw values are preserved without conversion or guessing.']};
}
export async function writeRunManifest({output,runId,operations,artifacts,clockDomains,events,maxBytes=1048576}={}){
 if(typeof runId!=='string'||!runId||!Array.isArray(operations)||!Array.isArray(artifacts)||!Array.isArray(clockDomains)||operations.length>10000||artifacts.length>10000)throw Error('Invalid run manifest');bound(maxBytes,8388608,'maxBytes');
 const eventSummary=events===undefined?null:summarizeWorkflowEvents({events});
 const checked=[];for(const a of artifacts){if(!obj(a)||typeof a.path!=='string'||typeof a.kind!=='string'||typeof a.operationId!=='string')throw Error('Invalid artifact entry');try{const s=await stat(a.path);checked.push({...a,state:s.isFile()?'present':'not-file',bytes:s.size});}catch(e){if(e.code!=='ENOENT')throw e;checked.push({...a,state:'missing'});}}
 const manifest={version:1,kind:'run-manifest',runId,createdAt:new Date().toISOString(),clockDomains,operations,artifacts:checked,...(eventSummary?{events,eventSummary}:{}),warnings:['Artifact existence and sizes are observations, not integrity verification.','Clock domains may be incomparable; trace types are not interchangeable.','Traces and artifacts may contain private data.']};const bytes=Buffer.from(JSON.stringify(manifest,null,2));if(bytes.length>maxBytes)throw Error('Manifest exceeds maxBytes');const artifact=await withArtifact(output,async fh=>{await writeAll(fh,bytes);return {bytes:bytes.length,sha256:hash(bytes)};});return {manifest,artifact};
}
export const parityArtifactDispatch={compareVisual,validateExtracted,writeRunManifest};
export const parityArtifactDescriptions={compareVisual:'Compare local PNGs using pixelmatch with optional repeated frames to isolate stable changes, requiring capture environment compatibility.',validateExtracted:'Validate extracted records while preserving raw values and source. '+extractionSchemaContract,writeRunManifest:'Write a local run manifest linking operations, clock domains and artifact availability.'};

// Adapter for callers that already hold an authorized Playwright Page. This is not
// wired to the CLI transport: constructing an unrelated browser connection is avoided.
export async function auditAccessibilityPage({page,...input}={}){
 if(input.acknowledgeCost!==true)throw Error('Accessibility audit requires acknowledgeCost:true. It evaluates the selected page and eligible frames and can be expensive.');
 if(!page||typeof page.mainFrame!=='function'||typeof page.frames!=='function')throw Error('Authorized Playwright Page required');
 const options=accessibilityOptions(input,33554432);
 const engine=await readAxeSource();
 if(engine.failure)return engine.failure;
 options.version=engine.version;
 const collected=await collectAxeAccessibility(page,engine.source,options);
 const top=collected.frames[0];
 return accessibilityResult(collected,options,top?.document?{document:top.document,url:top.url}:undefined);
}
export const parityArtifactSchemas={
 compareVisual:{type:'object',required:['baseline','current','baselineEnvironment','currentEnvironment','output'],properties:{baseline:{type:'string'},current:{type:'string'},baselineEnvironment:{type:'object'},currentEnvironment:{type:'object'},output:{type:'string'},threshold:{type:'number',minimum:0,maximum:1},includeAA:{type:'boolean'},exactRGBA:{type:'boolean'},maxPixels:{type:'integer',minimum:1,maximum:64000000},maxBytes:{type:'integer',minimum:1,maximum:67108864}},additionalProperties:false},
 validateExtracted:{type:'object',required:['schema','records','source'],properties:{schema:{type:'object',description:extractionSchemaContract},records:{type:'array',maxItems:10000},source:{type:'object'},truncated:{type:'boolean'},minRecords:{type:'integer',minimum:0,maximum:10000,description:'Optional minimum number of extracted rows needed for the task.'}},additionalProperties:false},
 writeRunManifest:{type:'object',required:['output','runId','operations','artifacts','clockDomains'],properties:{output:{type:'string'},runId:{type:'string',minLength:1},operations:{type:'array',maxItems:10000},artifacts:{type:'array',maxItems:10000},clockDomains:{type:'array'},events:workflowLocal056Schemas.summarizeWorkflowEvents.properties.events,maxBytes:{type:'integer',minimum:1,maximum:8388608}},additionalProperties:false}
};

export {openLocalTraceViewer,closeLocalTraceViewer};
parityArtifactDescriptions.openLocalTraceViewer='Validate one local Playwright ZIP under compressed and decoded byte budgets, then serve it with the installed viewer on a loopback URL. Explicit cost acknowledgement and finite lifetime. Browser rendering has separate memory costs. CLI stays in the foreground.';
parityArtifactDescriptions.closeLocalTraceViewer='Close a viewer owned by the current process, using the viewer ID returned by openLocalTraceViewer.';
parityArtifactSchemas.openLocalTraceViewer={type:'object',required:['path','acknowledgeCost'],properties:{path:{type:'string',minLength:1},acknowledgeCost:{const:true},ttlMs:{type:'integer',minimum:100,maximum:3600000},maxBytes:{type:'integer',minimum:1,maximum:4294967296},maxDecodedBytes:{type:'integer',minimum:1,maximum:1073741824,description:'Aggregate decoded ZIP bytes checked before serving. Each entry also has a 128 MiB ceiling.'}},additionalProperties:false};
parityArtifactSchemas.closeLocalTraceViewer={type:'object',required:['viewerId'],properties:{viewerId:{type:'string',pattern:'^[a-f0-9]{48}$'}},additionalProperties:false};

// Compile the same request schemas used by the dispatcher; implementations then
// enforce bounds which require observing data, files, page state or other fields.
for(const s of Object.values(parityArtifactSchemas))s.additionalProperties=false;
parityArtifactSchemas.compareVisual.properties.baseline.minLength=1;
parityArtifactSchemas.compareVisual.properties.current.minLength=1;
parityArtifactSchemas.compareVisual.properties.output.minLength=1;
parityArtifactSchemas.compareVisual.properties.stability={
 type:'object',additionalProperties:false,required:['baselineRepeat','currentRepeat'],
 description:'Separate PNG samples taken before and after the action, in the same environment as their originals. Exact RGBA in the optional region, independent of the full diff threshold.',
 properties:{baselineRepeat:{type:'string',minLength:1},currentRepeat:{type:'string',minLength:1},
  region:{type:'object',additionalProperties:false,required:['x','y','width','height'],properties:{
   x:{type:'integer',minimum:0},y:{type:'integer',minimum:0},width:{type:'integer',minimum:1},height:{type:'integer',minimum:1}
  }}
 }
};
const captureEvidence={type:'object',additionalProperties:false,required:['bytes','sha256'],properties:{bytes:{type:'integer',minimum:1,maximum:67108864},sha256:{type:'string',pattern:'^[a-f0-9]{64}$'}}};
Object.assign(parityArtifactSchemas.compareVisual.properties,{baselineEvidence:captureEvidence,currentEvidence:captureEvidence});
parityArtifactSchemas.writeRunManifest.properties.output.minLength=1;
const artifactSchemaAjv=new Ajv({allErrors:true,strict:true});
const artifactValidators=Object.fromEntries(Object.entries(parityArtifactSchemas).map(([name,schema])=>[name,artifactSchemaAjv.compile(schema)]));
export function parityArtifactValidate(name,request){const validate=artifactValidators[name];if(!validate)throw Error('Unknown artifact method');if(!validate(request)){const e=Error('Invalid '+name+' request: '+artifactSchemaAjv.errorsText(validate.errors));e.code='INVALID_REQUEST';e.validationErrors=structuredClone(validate.errors);throw e;}return true;}
const wrapArtifact=(name,fn)=>function(request){parityArtifactValidate(name,request);return fn(request);};
compareVisual=wrapArtifact('compareVisual',compareVisual);
validateExtracted=wrapArtifact('validateExtracted',validateExtracted);
writeRunManifest=wrapArtifact('writeRunManifest',writeRunManifest);

Object.assign(parityArtifactDispatch,{compareVisual,validateExtracted,writeRunManifest,openLocalTraceViewer:wrapArtifact('openLocalTraceViewer',openLocalTraceViewer),closeLocalTraceViewer:wrapArtifact('closeLocalTraceViewer',closeLocalTraceViewer)});

// Caller supplies an already-authorized Playwright Chromium page. This does not
// connect to, discover, or copy data from the user's existing browser profile.
export async function capturePortableHeap({page,output,acknowledgeCost=false,maxBytes=16777216}={}){
 if(acknowledgeCost!==true)throw Error('Heap capture requires acknowledgeCost:true; it may pause the page and expose sensitive data.');
 if(!page||typeof page.context!=='function'||typeof output!=='string'||!output)throw Error('Caller-owned Playwright Page and output path required');bound(maxBytes,67108864,'maxBytes');
 return withArtifact(output,async file=>{const session=await page.context().newCDPSession(page);let parts=[],bytes=0,chunks=0,overflow=false,finished=false,progress=null;
 const onChunk=p=>{if(typeof p?.chunk!=='string'){overflow=true;parts=[];return;}chunks++;bytes+=Buffer.byteLength(p.chunk);if(bytes>maxBytes){overflow=true;parts=[];}else if(!overflow)parts.push(p.chunk);};
 const onProgress=p=>{if(p?.finished===true){finished=true;progress={done:p.done,total:p.total};}};
 session.on('HeapProfiler.addHeapSnapshotChunk',onChunk);session.on('HeapProfiler.reportHeapSnapshotProgress',onProgress);
 try{await session.send('HeapProfiler.enable');await session.send('HeapProfiler.takeHeapSnapshot',{reportProgress:true});if(overflow)throw Error('Heap snapshot exceeded maxBytes or contained an invalid chunk');if(!finished||chunks===0)throw Error('Heap snapshot completion or chunks not observed');const b=Buffer.from(parts.join(''));if(b.length>maxBytes)throw Error('Heap snapshot exceeds maxBytes');const parsed=JSON.parse(b.toString('utf8')),meta=parsed.snapshot?.meta,fields=meta?.node_fields,typesByField=meta?.node_types;if(!Array.isArray(parsed.nodes)||!Array.isArray(fields)||!Array.isArray(typesByField))throw Error('Unsupported heap snapshot');const step=fields.length,ti=fields.indexOf('type'),si=fields.indexOf('self_size'),types=typesByField[ti];if(!step||ti<0||si<0||!Array.isArray(types)||parsed.nodes.length%step)throw Error('Malformed heap snapshot');const byType={};for(let i=0;i<parsed.nodes.length;i+=step){const name=types[parsed.nodes[i+ti]]??'unknown';const row=byType[name]??={count:0,selfSize:0};row.count++;row.selfSize+=parsed.nodes[i+si];}await writeAll(file,b);return {kind:'portable-heap-snapshot',bytes:b.length,sha256:hash(b),chunks,progress,summary:{nodeCount:parsed.nodes.length/step,byType},warnings:['A heap snapshot may include private data and may pause the page.','Summary reports shallow sizes, not retainers or proof of a leak.','This adapter requires a supported Chromium CDP session; caller controls the page and its isolation.']};}
 finally{session.off('HeapProfiler.addHeapSnapshotChunk',onChunk);session.off('HeapProfiler.reportHeapSnapshotProgress',onProgress);await session.detach().catch(()=>{});}
 });
}
