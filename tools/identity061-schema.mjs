import {createRequire} from 'node:module';
import {schemaFailure082} from './schema-feedback082.mjs';
const text={type:'string',minLength:1,maxLength:2048},digest={type:'string',pattern:'^[a-f0-9]{64}$'},integer={type:'integer',minimum:0};
const childSession={anyOf:[{type:'string',minLength:1,maxLength:512},{type:'null'}],description:'Null or absent selects the root CDP session. The legacy gateway cannot establish ownership of a child session for direct commands.'};
const origin={type:'object',additionalProperties:false,required:['scriptId','childSession','documentKey','startLine','startColumn','hash','binding'],
 properties:{scriptId:{type:'string',minLength:1,maxLength:256},childSession,documentKey:digest,startLine:integer,startColumn:integer,hash:{anyOf:[digest,{type:'null'}]},binding:digest},
 description:'The exact origin object from scriptSources for this tab, claim and CDP session. Otherwise a fresh inventory is attempted.'};
const properties={origin,coordinateSpace:{enum:['script','resource'],description:'Defaults to script. Select resource only if map positions already include the enclosing HTML offset.'},scriptId:{type:'string',minLength:1,maxLength:256},childSession,source:text,line:integer,column:integer,map:{type:'object'}};
export const identity061Schemas={
  scriptSources:{type:'object',additionalProperties:false,properties:{childSession:{...childSession,description:'Exact child session ID, or null to select root only. Omit to also keep observed forwarded events.'},observationMs:{type:'integer',minimum:0,maximum:10000,description:'Additional collection window after Debugger.enable, limited by the remaining watch lifetime. Defaults to zero.'},ttlMs:{type:'integer',minimum:100,maximum:10000,description:'Watch lifetime from creation, including Debugger.enable and any observation wait.'},maxScripts:{type:'integer',minimum:1,maximum:1000}}},
  sourceMapInfo:{type:'object',additionalProperties:false,allOf:[
    {if:{required:['mapURL']},then:{required:['output','acknowledgeCost'],properties:{acknowledgeCost:{const:true}},dependencies:{generatedLine:['generatedColumn'],generatedColumn:['generatedLine']}},
     else:{if:{required:['map']},then:{required:['generatedLine','generatedColumn']},else:{required:['scriptId']}}}
  ],properties:{scriptId:properties.scriptId,childSession,scriptURL:text,map:{type:'object'},mapURL:text,output:text,acknowledgeCost:{type:'boolean'},maxBytes:{type:'integer',minimum:1,maximum:5242880},generatedLine:integer,generatedColumn:integer}},
  resolveMappedLogpoint:{type:'object',additionalProperties:false,required:['scriptId','source','line'],properties},
  setMappedLogpoint:{type:'object',additionalProperties:false,required:['scriptId','source','line','scriptSha256','mapSha256','documentKey','expression','acknowledgeExpression'],properties:{...properties,scriptSha256:digest,mapSha256:digest,documentKey:digest,expression:{type:'string',minLength:1,maxLength:2048},ttlMs:{type:'integer',minimum:1000,maximum:120000},acknowledgeExpression:{const:true}}}
};

const validators=new Map();
let ajv;
export function validateIdentity061Options(method,options){
 if(!Object.hasOwn(identity061Schemas,method))return;
 if(!validators.has(method)){
  const Ajv=createRequire(new URL('../runtime/package.json',import.meta.url))('ajv');
  ajv??=new Ajv({strict:false});
  validators.set(method,ajv.compile(identity061Schemas[method]));
 }
 const check=validators.get(method);
 if(!check(options))throw schemaFailure082(check.errors,{method,code:'INVALID_DEVELOPER_REQUEST'});
}
