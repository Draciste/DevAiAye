import {createResultDelivery,resultDeliveryPolicySchema,validateResultDeliveryPolicy} from './result-delivery049.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {resultToolSchema} from './result-query050.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';
import {createRequire} from 'node:module';
const states=new WeakMap(),get=c=>{let store=states.get(c);if(!store){store=createResultDelivery();states.set(c,store);}return store;};
export const observationUsage082=client=>states.get(client)?.usage()??{entries:0,serializationBytes:0};
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const handleSchema={type:'string',pattern:'^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$'};
export const observationSelectionSchemas={
 selection:{enum:['unique','first'],description:'Defaults to unique. Use first explicitly to read the first of several matches.'},
 selectorWaitMs:{...integer(0,10000),description:'Wait for attachment only if requested. Defaults to zero. Ambiguity is reported immediately.'},
 previousHandle:{...handleSchema,description:'Use an original retained by this session as the diff base, without sending its bytes again.'}
};
export const observation082Schemas={
 observeAria:{type:'object',additionalProperties:false,required:['selector'],properties:{
  selector:{type:'string',minLength:1,maxLength:4096,pattern:'\\S'},maxItems:integer(1,100),
  selectorWaitMs:observationSelectionSchemas.selectorWaitMs
 }},
 observeRetained082:{type:'object',additionalProperties:false,properties:{mode:{enum:['compact','full','diff']},source:{enum:['aria','dom']},selector:{type:'string',minLength:1,maxLength:4096,pattern:'\\S'},maxItems:integer(1,100000),previous:{type:'object'},artifact:{type:'string'},retention:resultDeliveryPolicySchema,...observationSelectionSchemas}},
 readObservation082:{type:'object',additionalProperties:false,required:['handle'],properties:{handle:{type:'string',pattern:'^[0-9a-f-]{36}$'},action:{enum:['metadata','read','query','export','release','full']},offset:integer(0,100000000),maxChars:integer(2,16384),query:resultToolSchema.properties.query,output:{type:'string'},acknowledgeCost:{type:'boolean'}}}
};
const Ajv=createRequire(new URL('../runtime/package.json',import.meta.url))('ajv'),ajv=new Ajv({strict:false,allErrors:true});const validators=Object.fromEntries(Object.entries(observation082Schemas).map(([k,s])=>[k,ajv.compile(s)]));
function validate(name,o){inspectData066(o,{maxBytes:1048576,phase:'input'});const schema=validators[name];if(!schema(o))throw schemaFailure082(schema.errors,{method:name,schemaId:'browser.'+name});}
export function retainObservation082(c,full,policy){validateResultDeliveryPolicy(policy);const response=get(c).retain(full,policy),receipt=JSON.parse(response.content[0].text);return {...receipt,kind:'observation-retention082',source:'same acquired full representation; no second browser read',owner:'this BrowserAccess instance / MCP session',next:receipt.retained?{method:'readObservation082',options:{handle:receipt.handle,action:'metadata'}}:null};}
export function retainedObservationValue082(client,handle){
 const store=get(client);
 let offset=0;
 const parts=[];
 do{
  const part=store.read({handle,offset,maxChars:16384});
  parts.push(part.text);
  offset=part.nextOffset;
 }while(offset!==null);
 return JSON.parse(parts.join(''));
}
export function releaseObservation082(client,handle){return get(client).read({handle,release:true});}
export const observation082Methods={
 async observeAria(tabId,o={}){
  validate('observeAria',o);
  return this.observe(tabId,{...o,source:'aria',mode:'compact'});
 },
 async observeRetained082(tabId,o={}){validate('observeRetained082',o);return this.observe(tabId,{...o,retainOriginal:true});},
 async readObservation082(o={}){
  validate('readObservation082',o);const {handle,action='metadata'}=o,store=get(this);
  if(action==='release')return releaseObservation082(this,handle);
  if(action==='metadata')return store.inspect({handle});
  if(action==='read')return store.read({handle,offset:o.offset??0,maxChars:o.maxChars??16384});
  if(action==='query'){if(!o.query)throw Error('Explicit query required');return store.select({handle,query:o.query});}
  if(action==='export'){if(!o.output)throw Error('Explicit fresh output required');return store.export({handle,output:o.output});}
  if(o.acknowledgeCost!==true)throw Object.assign(Error('Full retained observation requires acknowledgeCost:true; HIGH OUTPUT, no recollection'),{code:'OUTPUT_COST_ACK_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
  this.warn?.('HIGH OUTPUT: complete retained observation JSON; same acquired source, no new browser read.');return {kind:'retained-observation-full082',...store.inspect({handle}),value:retainedObservationValue082(this,handle),currentPageState:'not-reobserved'};
 }
};
