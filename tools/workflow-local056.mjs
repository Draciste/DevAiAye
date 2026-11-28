import {Script} from 'node:vm';
import {readBounded061} from './read061-diagnostic.mjs';
import {isAbsolute} from 'node:path';
import {withinCodePoints} from './utf16-slice.mjs';
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const sourceByteLimit=1048576;
const utcInstant='^\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d(?:\\.\\d{3})?Z$';
const utcPattern=new RegExp(utcInstant);
const syntaxInputError=(message,diagnostic)=>Object.assign(Error(message),{code:'INVALID_SYNTAX_INPUT',dispatch:'not-attempted',effectUnknown:false,diagnostic});
export async function checkRawSyntax({code,path,mode='callback'}={}){
 if((typeof code==='string')===(typeof path==='string')||!['callback','body'].includes(mode))throw Error('Select code or absolute local path and callback/body mode');
 const field=path===undefined?'code':'path';
 if(path!==undefined){
  if(!isAbsolute(path))throw syntaxInputError('Absolute local source path required',{field,reason:'absolute-path-required'});
  const b=await readBounded061(path,sourceByteLimit);
  code=new TextDecoder('utf-8',{fatal:true}).decode(b);
 }
 if(typeof code!=='string'||!code.trim())throw syntaxInputError('Nonempty JavaScript up to 1 MiB required',{field,reason:'blank-source'});
 const observed=Buffer.byteLength(code,'utf8');
 if(observed>sourceByteLimit)throw syntaxInputError('Nonempty JavaScript up to 1 MiB required',{field,unit:'utf8-bytes',limit:sourceByteLimit,observed});
 let valid=true;try{new Script(mode==='callback'?'('+code+'\n)':'(async function(target){\n'+code+'\n})',{filename:'devaiaye-caller.js'});}catch(e){if(!(e instanceof SyntaxError))throw e;valid=false;}
 return {kind:'raw-syntax-check',valid,phase:'parse',execution:'not-attempted',mode,...(!valid?{error:{code:'JS_SYNTAX_INVALID',message:'JavaScript syntax rejected; source was not executed'}}:{}),limits:'Syntax only; no callback type, runtime semantics, safety, read-only status or browser effect established.'};
}
const phases=['prepared','parse-rejected','dispatch-attempted','observed','verified'];
export function summarizeWorkflowEvents({events}={}){
 if(!Array.isArray(events)||events.length>500||Buffer.byteLength(JSON.stringify(events))>1048576)throw Error('At most 500 bounded workflow events required');
 let last=-1,lastObservation=null;
 for(const e of events){
  if(!obj(e)||Object.keys(e).some(k=>!['sequence','phase','at','state','url','title','operationId','artifact','coverage'].includes(k))||!Number.isSafeInteger(e.sequence)||e.sequence<=last||!phases.includes(e.phase))throw Error('Ordered unique event sequence and known phase required');
  for(const k of ['at','state','url','title','operationId','artifact'])if(e[k]!==undefined&&!withinCodePoints(e[k],4096))throw Error('Invalid bounded event field');
  if(e.at!==undefined&&(!utcPattern.test(e.at)||!Number.isFinite(Date.parse(e.at))||new Date(Date.parse(e.at)).toISOString()!==e.at.replace(/Z$/,e.at.includes('.')?'Z':'.000Z')))throw Error('Event time requires a valid unambiguous UTC ISO instant');
  if(e.coverage!==undefined&&(!obj(e.coverage)||Object.keys(e.coverage).some(k=>!['returned','available','truncated','unit'].includes(k))||typeof e.coverage.truncated!=='boolean'||!Number.isSafeInteger(e.coverage.returned)||e.coverage.returned<0||e.coverage.available!==null&&(!Number.isSafeInteger(e.coverage.available)||e.coverage.available<e.coverage.returned)||(e.coverage.available!==null&&e.coverage.available>e.coverage.returned&&!e.coverage.truncated)||!['chars','bytes','items'].includes(e.coverage.unit)))throw Error('Explicit partial coverage requires returned/available/truncated/unit');
  if(['observed','verified'].includes(e.phase))lastObservation=structuredClone(e);
  last=e.sequence;
 }
 return {kind:'workflow-event-summary',events:events.length,current:events.length?structuredClone(events.at(-1)):null,lastObservation,ordering:'Caller event sequence, not a comparison of wall-clock domains',meaning:'Caller-supplied history; prepared/dispatch-attempted do not establish execution, and verified is not independent server attestation. No journal changed.'};
}
const str={type:'string',maxLength:4096};
const safeCount={type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER};
const coverageSchema={type:'object',description:'When available is known, it must be at least returned. A larger available count requires truncated:true.',additionalProperties:false,required:['returned','available','truncated','unit'],properties:{returned:safeCount,available:{anyOf:[safeCount,{type:'null'}]},truncated:{type:'boolean'},unit:{enum:['chars','bytes','items']}}};
const eventSchema={type:'object',additionalProperties:false,required:['sequence','phase'],properties:{sequence:safeCount,phase:{enum:phases},at:{...str,pattern:utcInstant,description:'UTC ISO instant with a literal Z, with optional millisecond precision.'},state:str,url:str,title:str,operationId:str,artifact:str,coverage:coverageSchema}};
export const workflowLocal056Schemas={
 checkRawSyntax:{type:'object',additionalProperties:false,properties:{code:{type:'string',minLength:1,maxLength:sourceByteLimit,pattern:'\\S',description:'Nonblank JavaScript. Separate input limit of 1,048,576 UTF-8 bytes.'},path:{type:'string',minLength:1,pattern:'\\S',description:'Absolute local file path on the host, containing nonblank UTF-8 JavaScript. File limit 1,048,576 bytes.'},mode:{enum:['callback','body']}},oneOf:[{required:['code'],not:{required:['path']}},{required:['path'],not:{required:['code']}}]},
 summarizeWorkflowEvents:{type:'object',additionalProperties:false,required:['events'],properties:{events:{type:'array',maxItems:500,items:eventSchema,description:'Events in strictly increasing sequence order. Encoded event array limited to 1,048,576 UTF-8 bytes.'}}}
};
export const workflowLocal056Dispatch={checkRawSyntax,summarizeWorkflowEvents};
