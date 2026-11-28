import {inspectData066,stringifyData066,dataProperty066} from './data-boundary066.mjs';
import {summarizeWorkflowEvents,workflowLocal056Schemas} from './workflow-local056.mjs';
import {open,stat,lstat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {withArtifact,writeAll} from './browser-exports.mjs';
import {preflightPNG067} from './png-defense067.mjs';
const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const Ajv=require('ajv');
const {PNG}=require('pngjs');
const pixelmatch=(await import('../runtime/node_modules/pixelmatch/index.js')).default;
const hash=b=>createHash('sha256').update(b).digest('hex');
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const canonical=v=>Array.isArray(v)?Array.from({length:v.length},(_,i)=>canonical(dataProperty066(v,String(i)))):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(dataProperty066(v,k))])):v;
const stable=x=>stringifyData066(canonical(x),{maxBytes:65536,maxDepth:16,maxNodes:10000});
const bound=(n,max,name)=>{if(!Number.isSafeInteger(n)||n<1||n>max)throw Error('Invalid '+name)};
async function load(p,max){if(typeof p!=='string'||!p)throw Error('Input path required');const pre=await lstat(p),target=pre.isSymbolicLink()?await stat(p):pre;if(!target.isFile())throw Error('Regular input file required');const f=await open(p,constants.O_RDONLY|(constants.O_NONBLOCK||0));try{const before=await f.stat();if(!before.isFile()||before.size>max)throw Error('Input exceeds limit or is not a file');const parts=[];let total=0;for(;;){const b=Buffer.alloc(Math.min(65536,max+1-total)),r=await f.read(b,0,b.length,null);if(!r.bytesRead)break;total+=r.bytesRead;if(total>max)throw Error('Input changed or exceeds limit');parts.push(b.subarray(0,r.bytesRead));}const after=await f.stat();if(total!==before.size||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs||after.dev!==before.dev||after.ino!==before.ino)throw Error('Input changed or exceeds limit');return Buffer.concat(parts,total);}finally{await f.close();}}
export async function compareVisual({baseline,current,baselineEnvironment,currentEnvironment,output,threshold=0.1,includeAA=false,exactRGBA=false,baselineEvidence,currentEvidence,maxPixels=16000000,maxBytes=33554432}={}){
 inspectData066({baselineEnvironment,currentEnvironment},{maxBytes:65536,maxDepth:16,maxNodes:10000});
 if(!obj(baselineEnvironment)||!obj(currentEnvironment)||!['dpr','viewport','userAgent','fonts','mode'].every(k=>Object.hasOwn(baselineEnvironment,k)&&Object.hasOwn(currentEnvironment,k)))throw Error('Complete explicit capture environments required');
 if(stable(baselineEnvironment)!==stable(currentEnvironment))return {state:'environment-mismatch',baselineEnvironment,currentEnvironment};
 bound(maxPixels,64000000,'maxPixels');bound(maxBytes,67108864,'maxBytes');if(!Number.isFinite(threshold)||threshold<0||threshold>1||typeof includeAA!=='boolean'||typeof exactRGBA!=='boolean')throw Error('Invalid comparison options');
 const [a,b]=await Promise.all([load(baseline,maxBytes),load(current,maxBytes)]);

 for(const [capture,bytes] of [[baselineEvidence,a],[currentEvidence,b]]){
  if(capture&&(capture.bytes!==bytes.length||capture.sha256!==hash(bytes)))throw Error('Capture bytes do not match the audit receipt');
 }
 // Bound each actual IDAT expansion before invoking pngjs, including Adam7.
 const defenseA=await preflightPNG067(a,{maxPixels,maxBytes}),defenseB=await preflightPNG067(b,{maxPixels,maxBytes});
 const {width:w,height:h}=defenseA,{width:cw,height:ch}=defenseB;if(w!==cw||h!==ch)return {state:'dimension-mismatch',baseline:{width:w,height:h},current:{width:cw,height:ch},pngPreflight:{baseline:defenseA,current:defenseB}};
 const pa=PNG.sync.read(a),pb=PNG.sync.read(b),diff=new PNG({width:w,height:h});const changed=pixelmatch(pa.data,pb.data,diff.data,w,h,{threshold,includeAA});let exactChangedPixels=null;if(exactRGBA){exactChangedPixels=0;for(let i=0;i<pa.data.length;i+=4)if(pa.data[i]!==pb.data[i]||pa.data[i+1]!==pb.data[i+1]||pa.data[i+2]!==pb.data[i+2]||pa.data[i+3]!==pb.data[i+3])exactChangedPixels++;}const bytes=PNG.sync.write(diff);if(bytes.length>maxBytes)throw Error('Diff exceeds maxBytes');
 const artifact=await withArtifact(output,async fh=>{await writeAll(fh,bytes);return {bytes:bytes.length,sha256:hash(bytes)};});return {state:'compared',width:w,height:h,pixels:w*h,changedPixels:changed,changedFraction:changed/(w*h),threshold,includeAA,measurement:includeAA?'pixelmatch threshold, anti-aliased pixels included':'pixelmatch threshold, anti-aliased pixels excluded',...(exactRGBA?{exactChangedPixels,exactComparison:'any RGBA channel differs'}:{}),artifact,pngPreflight:{baseline:defenseA,current:defenseB},warnings:['Pixel differences do not establish semantic correctness or saved state.','Environment metadata is caller supplied and cannot establish exact font/rendering equivalence.']};
}
const draft7Ids=new Set(['http://json-schema.org/draft-07/schema','http://json-schema.org/schema']);
const extractionSchemaContract='Strict Ajv JSON Schema draft 7. Omit $schema or use http://json-schema.org/draft-07/schema or its Ajv alias http://json-schema.org/schema, with optional # at the root. Named formats are unsupported. Use pattern, type and other supported draft 7 keywords.';
const extractSchemaError=(code,reason,field,message,next)=>Object.assign(Error(message),{
 code,dispatch:'not-attempted',effectUnknown:false,
 diagnostic:{kind:'schema-validation082',state:'rejected',phase:'input',reason,field,next}
});
function compileExtractionSchema(schema){
 const pending=[schema];
 while(pending.length){
  const node=pending.pop();
  if(!obj(node))continue;
  if(Object.hasOwn(node,'$schema')&&(node!==schema||typeof node.$schema!=='string'||!draft7Ids.has(node.$schema.replace(/#$/,'')))){
   throw extractSchemaError('UNSUPPORTED_SCHEMA_DIALECT','unsupported-dialect','schema.$schema','Extraction validation supports JSON Schema draft 7.','Use draft 7 keywords and omit $schema or declare the draft 7 identifier at the root.');
  }
  if(typeof node.format==='string'){
   throw extractSchemaError('UNSUPPORTED_SCHEMA_FORMAT','unsupported-format','schema.format','Extraction validation does not support named JSON Schema formats.','Replace format with a draft 7 constraint such as pattern for lexical checks, or validate that format separately.');
  }
  if(node.$async===true){
   throw extractSchemaError('INVALID_EXTRACTION_SCHEMA','async-schema','schema.$async','Extraction validation requires a synchronous schema.','Remove the asynchronous validation declaration and use synchronous draft 7 constraints.');
  }
  // Walk schema positions only. Literals in examples, const, enum and defaults
  // can contain keys such as "format" or "$schema" without being declarations.
  for(const key of ['properties','patternProperties','definitions','$defs','dependencies']){
   if(obj(node[key]))for(const child of Object.values(node[key]))if(obj(child))pending.push(child);
  }
  for(const key of ['items','allOf','anyOf','oneOf']){
   if(Array.isArray(node[key]))for(const child of node[key])pending.push(child);
   else if(key==='items')pending.push(node[key]);
  }
  for(const key of ['additionalItems','additionalProperties','propertyNames','contains','not','if','then','else']){
   if(obj(node[key]))pending.push(node[key]);
  }
 }
 try{return new Ajv({allErrors:true,strict:true,validateFormats:true}).compile(schema);}
 catch{
  throw extractSchemaError('INVALID_EXTRACTION_SCHEMA','invalid-schema','schema','The extraction schema could not be compiled as strict JSON Schema draft 7.','Check keyword spelling, keyword value types and local references against the draft 7 contract.');
 }
}
export function validateExtracted({schema,records,source,truncated=false}={}){
 if(!obj(schema)||!Array.isArray(records)||records.length>10000||!obj(source)||typeof truncated!=='boolean')throw Error('Schema, records, source and valid truncation required');
 const schemaData=JSON.parse(stringifyData066(schema,{maxBytes:262144,phase:'input'}));
 if(Buffer.byteLength(JSON.stringify(records))>8388608)throw Error('Validation input exceeds limits');
 const validate=compileExtractionSchema(schemaData);
 const results=records.map((raw,index)=>{const valid=validate(raw);return {index,raw,valid,errors:(validate.errors||[]).map(e=>({path:e.instancePath,keyword:e.keyword,message:e.message,params:e.params}))};});
 return {kind:'schema-validation',source,truncated,state:truncated?'incomplete':results.every(r=>r.valid)?'valid':'invalid',results,warnings:['Validation does not prove source truth; raw values are preserved without conversion or guessing.']};
}
export async function writeRunManifest({output,runId,operations,artifacts,clockDomains,events,maxBytes=1048576}={}){
 if(typeof runId!=='string'||!runId||!Array.isArray(operations)||!Array.isArray(artifacts)||!Array.isArray(clockDomains)||operations.length>10000||artifacts.length>10000)throw Error('Invalid run manifest');bound(maxBytes,8388608,'maxBytes');
 const eventSummary=events===undefined?null:summarizeWorkflowEvents({events});
 const checked=[];for(const a of artifacts){if(!obj(a)||typeof a.path!=='string'||typeof a.kind!=='string'||typeof a.operationId!=='string')throw Error('Invalid artifact entry');try{const s=await stat(a.path);checked.push({...a,state:s.isFile()?'present':'not-file',bytes:s.size});}catch(e){if(e.code!=='ENOENT')throw e;checked.push({...a,state:'missing'});}}
 const manifest={version:1,kind:'run-manifest',runId,createdAt:new Date().toISOString(),clockDomains,operations,artifacts:checked,...(eventSummary?{events,eventSummary}:{}),warnings:['Artifact existence and sizes are observations, not integrity verification.','Clock domains may be incomparable; trace types are not interchangeable.','Traces and artifacts may contain private data.']};const bytes=Buffer.from(JSON.stringify(manifest,null,2));if(bytes.length>maxBytes)throw Error('Manifest exceeds maxBytes');const artifact=await withArtifact(output,async fh=>{await writeAll(fh,bytes);return {bytes:bytes.length,sha256:hash(bytes)};});return {manifest,artifact};
}
export const parityArtifactDispatch={compareVisual,validateExtracted,writeRunManifest};
export const parityArtifactDescriptions={compareVisual:'Compare two local PNGs using pixelmatch, requiring capture environment compatibility.',validateExtracted:'Validate extracted records while preserving raw values and source. '+extractionSchemaContract,writeRunManifest:'Write a local run manifest linking operations, clock domains and artifact availability.'};

// Adapter for callers that already hold an authorized Playwright Page. This is not
// wired to the CLI transport: constructing an unrelated browser connection is avoided.
export async function auditAccessibilityPage({page,output,include,acknowledgeCost=false,maxBytes=8388608}={}){
 if(acknowledgeCost!==true)throw Error('Accessibility audit requires acknowledgeCost:true; it runs injected analysis in the selected page and can be expensive.');
 if(!page||typeof page.evaluate!=='function'||(include!==undefined&&(!Array.isArray(include)||!include.length||include.length>32||include.some(x=>typeof x!=='string'||!x||x.length>512))))throw Error('Authorized Playwright page and valid scope required');bound(maxBytes,33554432,'maxBytes');
 const AxeBuilder=require('@axe-core/playwright').default;let builder=new AxeBuilder({page});if(include)for(const selector of include)builder=builder.include(selector);const result=await builder.analyze();const bytes=Buffer.from(JSON.stringify(result));if(bytes.length>maxBytes)throw Error('Accessibility audit exceeds maxBytes after collection');let artifact;if(output)artifact=await withArtifact(output,async fh=>{await writeAll(fh,bytes);return {bytes:bytes.length,sha256:hash(bytes)};});return {kind:'axe-accessibility-audit',violations:result.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,helpUrl:v.helpUrl,nodeCount:v.nodes.length})),incomplete:result.incomplete.length,passes:result.passes.length,artifact,warnings:['Automated checks are incomplete and do not certify accessibility.','Collection may consume substantial resources and include sensitive page data.','Page and frame coverage follow axe and Playwright capabilities.']};
}
export const parityArtifactSchemas={
 compareVisual:{type:'object',required:['baseline','current','baselineEnvironment','currentEnvironment','output'],properties:{baseline:{type:'string'},current:{type:'string'},baselineEnvironment:{type:'object'},currentEnvironment:{type:'object'},output:{type:'string'},threshold:{type:'number',minimum:0,maximum:1},includeAA:{type:'boolean'},exactRGBA:{type:'boolean'},maxPixels:{type:'integer',minimum:1,maximum:64000000},maxBytes:{type:'integer',minimum:1,maximum:67108864}},additionalProperties:false},
 validateExtracted:{type:'object',required:['schema','records','source'],properties:{schema:{type:'object',description:extractionSchemaContract},records:{type:'array',maxItems:10000},source:{type:'object'},truncated:{type:'boolean'}},additionalProperties:false},
 writeRunManifest:{type:'object',required:['output','runId','operations','artifacts','clockDomains'],properties:{output:{type:'string'},runId:{type:'string',minLength:1},operations:{type:'array',maxItems:10000},artifacts:{type:'array',maxItems:10000},clockDomains:{type:'array'},events:workflowLocal056Schemas.summarizeWorkflowEvents.properties.events,maxBytes:{type:'integer',minimum:1,maximum:8388608}},additionalProperties:false}
};

export async function openLocalTraceViewer({path:tracePath,acknowledgeCost=false}={}){
 if(acknowledgeCost!==true)throw Error('Trace viewer requires acknowledgeCost:true; it launches a local server and browser tab.');if(typeof tracePath!=='string'||!tracePath)throw Error('Local trace path required');const info=await stat(tracePath);if(!info.isFile())throw Error('Trace must be a regular local file');const {spawn}=await import('node:child_process');const {resolve}=await import('node:path');const cli=require.resolve('playwright/cli');const child=spawn(process.execPath,[cli,'show-trace','--host','127.0.0.1','--port','0',resolve(tracePath)],{windowsHide:true,stdio:'ignore',detached:true});await new Promise((ok,fail)=>{child.once('spawn',ok);child.once('error',fail)});child.unref();return {kind:'local-trace-viewer',pid:child.pid,state:'launched',warnings:['Process launch does not prove that the viewer opened successfully.','The viewer serves trace content on a local loopback port; the trace may contain private data.']};
}
parityArtifactDispatch.openLocalTraceViewer=openLocalTraceViewer;
parityArtifactDescriptions.openLocalTraceViewer='Launch installed Playwright trace viewer on loopback for a local trace; requires explicit cost acknowledgement.';
parityArtifactSchemas.openLocalTraceViewer={type:'object',required:['path','acknowledgeCost'],properties:{path:{type:'string',minLength:1},acknowledgeCost:{const:true}}};

// Compile the same request schemas used by the dispatcher; implementations then
// enforce bounds which require observing data, files, page state or other fields.
for(const s of Object.values(parityArtifactSchemas))s.additionalProperties=false;
parityArtifactSchemas.compareVisual.properties.baseline.minLength=1;
parityArtifactSchemas.compareVisual.properties.current.minLength=1;
parityArtifactSchemas.compareVisual.properties.output.minLength=1;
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
openLocalTraceViewer=wrapArtifact('openLocalTraceViewer',openLocalTraceViewer);
Object.assign(parityArtifactDispatch,{compareVisual,validateExtracted,writeRunManifest,openLocalTraceViewer});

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
