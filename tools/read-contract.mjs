import {createRequire} from 'node:module';
import {inspectData066} from './data-boundary066.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';

const requireRuntime=createRequire(new URL('../runtime/package.json',import.meta.url));
const checks=new WeakMap();
let ajv;
export function checkReadOptions(method,schema,options){
 try{inspectData066(options,{phase:'input'});}
 catch(error){throw Object.assign(error,{dispatch:'not-attempted',effectUnknown:false});}
 if(!checks.has(schema)){
  const Ajv=requireRuntime('ajv');
  ajv??=new Ajv({strict:false,ownProperties:true,allErrors:true});
  checks.set(schema,ajv.compile(schema));
 }
 const check=checks.get(schema);
 if(check(options))return;
 const error=schemaFailure082(check.errors,{method,schemaId:'browser.'+method});
 const key=error.validationErrors[0]?.field;
 const hint=method==='frameSummary'?key==='limit'?'maxFrames':key==='selector'?'ownerSelector':null:
  method==='controlCandidates'&&key==='limit'?'maxRows':null;
 if(hint){
  error.message+=' Use '+hint+' for browser.'+method+'.';
  error.diagnostic.next='Use '+hint+'. '+error.diagnostic.next;
 }
 throw error;
}
