import {createRequire} from 'node:module';
import {inspectData066} from './data-boundary066.mjs';
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const url={type:'string',minLength:1,maxLength:8192};
const empty={type:'object',additionalProperties:false,properties:{}};
const object=properties=>({type:'object',additionalProperties:false,properties});
const observer={url,urlPrefix:url,method:{type:'string',pattern:'^[A-Z]{1,16}$'},resourceTypes:{type:'array',minItems:1,maxItems:32,items:{type:'string',pattern:'^[A-Za-z][A-Za-z0-9]{0,63}$'}},maxRequests:integer(1,1000),ttlMs:integer(100,3600000),includeWebSockets:{type:'boolean'},includeSubframes:{type:'boolean'},networkOnly:{type:'boolean'},urlDetail:{enum:['full','origin']}};
const ack={type:'boolean',description:'Deliberate AI invocation acknowledgment; not an additional human permission prompt.'};
// Expose existing methods without rewriting their provider contracts. These
// schemas are loaded on demand; the browser retains its actual scope/rights gates.
export const fieldPrimitive069Schemas={
 observeResponses:object(observer),
 readResponses:object({after:integer(0,Number.MAX_SAFE_INTEGER),limit:integer(1,1000),hostOnly:{type:'boolean'},ack:{type:'array',maxItems:1000,items:{type:'object',additionalProperties:false,required:['id','sequence'],properties:{id:{type:'string',minLength:1,maxLength:256},sequence:integer(1,Number.MAX_SAFE_INTEGER)}}}}),
 closeResponses:empty,
 exportObservedResponse:{...object({output:{type:'string',minLength:1,maxLength:4096},maxBytes:integer(1,67108864),acknowledgeCost:ack}),required:['output','acknowledgeCost']},
 prepareDownload:object({url,ttlMs:integer(1,86400000),capacity:integer(1,10000),maxBytes:integer(1,8388608)}),
 downloadStatus:object({deadline:{type:'number',minimum:0,maximum:Number.MAX_SAFE_INTEGER},maxBatches:integer(1,10000)}),
 waitDownload:object({timeoutMs:integer(0,3600000),intervalMs:integer(100,10000),maxBatches:integer(1,10000)}),
 closeDownload:empty,
 openNetworkScope:object({...observer,mode:{enum:['summary','full']},acknowledgeCost:ack}),
 networkSummary:object({maxGroups:integer(1,1000),maxBytes:integer(4096,262144)}),
 networkDetails:object({maxRecords:integer(1,1000),acknowledgeCost:ack}),
 closeNetworkScope:empty,
 openNetworkTrace:object({capacity:integer(1,10000),maxBytes:integer(1,8388608),ttlMs:integer(1,86400000),acknowledgeCost:ack,includePayloads:{type:'boolean'},allNetworkEvents:{type:'boolean'},maxEventNodes:integer(1,500000),maxEventDepth:integer(1,128)}),
 readNetworkTrace:object({after:integer(0,Number.MAX_SAFE_INTEGER),limit:integer(1,10000),acknowledgeCost:ack}),
 closeNetworkTrace:empty
};
// openNetworkScope deliberately doesn't accept urlDetail: its mode owns that choice.
delete fieldPrimitive069Schemas.openNetworkScope.properties.urlDetail;
const Ajv=createRequire(new URL('../runtime/package.json',import.meta.url))('ajv');
const ajv=new Ajv({strict:false});
const validators=new Map(Object.entries(fieldPrimitive069Schemas).map(([name,schema])=>[name,ajv.compile(schema)]));
export const fieldPrimitive069HandleNames=['readResponses','closeResponses','exportObservedResponse','downloadStatus','waitDownload','closeDownload','networkSummary','networkDetails','closeNetworkScope','readNetworkTrace','closeNetworkTrace'];
export const fieldPrimitive069TabNames=['observeResponses','prepareDownload','openNetworkScope','openNetworkTrace'];
export function validateFieldPrimitive069(name,options){
 const validate=validators.get(name);if(!validate)return;
 try{inspectData066(options,{maxBytes:262144,maxNodes:10000,phase:'input'});if(!validate(options))throw Error('Invalid options for '+name+'; consult its exact schema');}
 catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
}
