import {parentPort,workerData} from 'node:worker_threads';
import {createRequire} from 'node:module';
import {inspectData066} from './data-boundary066.mjs';
const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const Ajv=require('ajv');
const obj=value=>value&&typeof value==='object'&&!Array.isArray(value);

const draft7Ids=new Set(['http://json-schema.org/draft-07/schema','http://json-schema.org/schema']);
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

function validateExtractedRecords(schema,records){
 let validate;
 try{validate=compileExtractionSchema(schema);}
 catch(error){
  return {error:{message:error.message,code:error.code,diagnostic:error.diagnostic}};
 }
 const results=records.map((raw,index)=>{
  const valid=validate(raw);
  const errors=(validate.errors||[]).map(e=>({path:e.instancePath,keyword:e.keyword,message:e.message,params:e.params}));
  return {index,raw,valid,errors};
 });
 inspectData066(results,{maxBytes:16777216,maxDepth:66,maxNodes:1000000,phase:'output'});
 return {results};
}

const {mode,schema,args,records}=workerData;
if(mode==='extraction'){
 parentPort.postMessage(validateExtractedRecords(schema,records));
}else{
 try{
  const validate=new Ajv({strict:false,allErrors:false}).compile(schema);
  parentPort.postMessage({valid:validate(args)===true});
 }catch{parentPort.postMessage({invalidSchema:true});}
}
