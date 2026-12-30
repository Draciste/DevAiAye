import {withDOMReader} from './dom-native057.mjs';
import {scriptValue} from './script-data.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
import {extractionRuntime} from './extraction-runtime.mjs';
import {dataProperty066} from './data-boundary066.mjs';

// Keep acquisition observations outside the public extract/readBatch result.
export const extractionSources=new WeakMap();
export const trackExtractionSource=Symbol('track extraction source');
export const readTraversalState=Symbol('read traversal state');
const maxSourceEnvelopeBytes=16512;
const extractWithSources=`request=>{
 const source=()=>{
  const url=globalThis.location?.href,document=String(performance.timeOrigin);
  return {url:typeof url==='string'&&url.length<=8192?url:null,document};
 };
 const before=source();
 const batch=(${withDOMReader(extractionRuntime,1)})(request);
 const after=source();
 const sources=before.url===after.url&&before.document===after.document?[before]:[before,after];
 // Measure the UTF-8 JSON overhead independently of the bounded public batch.
 const extraBytes=new TextEncoder().encode(JSON.stringify({batch:null,sources})).length-4;
 return extraBytes<=${maxSourceEnvelopeBytes}?{batch,sources}:batch;
}`;

const integer=(v,def,min,max,name)=>{v=v??def;if(!Number.isSafeInteger(v)||v<min||v>max)throw new Error(`Invalid ${name}`);return v;};
const selector=(v,name,optional=false)=>{
 if(optional&&(v===undefined||v===null))return null;
 const relational=typeof v==='string'&&withinCodePoints(v,512)&&/:has\s*\(/i.test(v);
 if(typeof v!=='string'||!v.trim()||!withinCodePoints(v,512)||relational){
  throw Object.assign(Error(`Invalid ${name}; use bounded DOM CSS for extraction${relational?' without :has()':''}`),{
   code:'INVALID_EXTRACTION_SELECTOR',dispatch:'not-attempted',effectUnknown:false,
   diagnostic:{kind:'selector090',state:'rejected',field:name,reason:relational?'relational-selector-unsupported':'invalid-bounded-selector',
    next:'Select an observed ID, class or attribute as a narrower scope, then select descendants; use readPage or preflight for a separate Playwright locator check.'}
  });
 }
 return v;
};
function checkKeys(object, allowed, location) {
 if(!object||typeof object!=='object'||Array.isArray(object))throw Error('Invalid '+location);
 for(const key of Object.keys(object))if(!allowed.includes(key)){
  const field=key.slice(0,128);
  throw Object.assign(Error('Unknown '+location+' option '+field+'. Allowed: '+allowed.join(', ')),{
   code:'INVALID_EXTRACTION_OPTION',dispatch:'not-attempted',effectUnknown:false,
   diagnostic:{field,location,reason:'unknown-option',allowed}
  });
 }
}
function recipeOf(recipe){
 checkKeys(recipe,['rowSelector','scope','fields','stableKey','maxRows'],'recipe');
 const rowSelector=selector(recipe.rowSelector,'rowSelector');
 const scope=selector(recipe.scope,'scope',true);
 if(!recipe.fields||typeof recipe.fields!=='object'||Array.isArray(recipe.fields))throw Error('Invalid fields');
 const entries=Object.entries(recipe.fields);
 if(!entries.length||entries.length>24)throw Error('Invalid fields count');
 const fields=Object.create(null);
 for(const [name,spec] of entries){
  if(!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name))throw Error('Invalid field');
  checkKeys(spec,['kind','selector','attribute'],'field '+name);
  const kind=spec.kind??'text';
  if(!['text','href','datetime','attr','value','visible'].includes(kind))throw Error('Invalid field kind');
  if(spec.attribute!=null&&kind!=='attr')throw Error('attribute requires field kind attr');
  const attribute=kind==='attr'?spec.attribute:null;
  if(kind==='attr'&&(typeof attribute!=='string'||!/^[a-zA-Z_:][a-zA-Z0-9_.:-]{0,127}$/.test(attribute)))throw Error('Invalid attribute');
  fields[name]={kind,selector:selector(spec.selector,'field selector',true),attribute};
 }
 if(recipe.stableKey!==undefined&&(typeof recipe.stableKey!=='string'||!Object.hasOwn(fields,recipe.stableKey)))
  throw Object.assign(Error('stableKey must name a field'),{code:'INVALID_EXTRACTION_STABLE_KEY',dispatch:'not-attempted',effectUnknown:false,diagnostic:{field:'stableKey',reason:'unknown-field'}});
 return {scope,rowSelector,fields,stableKey:recipe.stableKey??null,maxRows:integer(recipe.maxRows,50,1,500,'maxRows')};
}
export function batchEnvelope(request){
 checkKeys(request,['items','options'],'batch');
 if(request.options!==undefined)checkKeys(request.options,batchLimits,'batch limits');
 return request;
}
const batchLimits=['maxBytes','maxFieldChars','maxRows','maxChars','maxVisited','maxMs'];
function requestOf(items,opts={},internal){
 if(!Array.isArray(items)||!items.length||items.length>20)throw Error('Batch requires 1-20 items');
 checkKeys(opts,batchLimits,'batch limits');
 const ids=new Set();
 const itemKeys={extract:['recipe'],reader:['options'],'visible-state':['selector']};
 const prepared=items.map(item=>{
  if(!item||typeof item!=='object'||Array.isArray(item))throw Error('Invalid batch item');
  checkKeys(item,['type','id',...(Object.hasOwn(itemKeys,item.type)?itemKeys[item.type]:[])],'batch item');
  if(item.id!==undefined){
   if(typeof item.id!=='string'||!/^[A-Za-z0-9_.-]{1,64}$/.test(item.id)||ids.has(item.id))throw Error('Invalid or duplicate batch item id');
   ids.add(item.id);
  }
  const id=item.id===undefined?{}:{id:item.id};
  if(item.type==='extract')return {type:'extract',...id,recipe:recipeOf(item.recipe)};
  if(item.type==='discover')return {type:'discover',...id};
  if(item.type==='visible-state'&&internal===readTraversalState)return {type:'visible-state',...id,selector:selector(item.selector,'state selector')};
  if(item.type==='reader'){
   if(item.options!==undefined)checkKeys(item.options,['scopeMode','scope'],'reader');
   const scopeMode=item.options?.scopeMode??'native';
   if(!['native','bounded-scan'].includes(scopeMode))throw Error('Invalid reader scopeMode');
   return {type:'reader',...id,options:{scope:selector(item.options?.scope,'scope',true),scopeMode}};
  }
  throw Error('Unsupported batch item');
 });
 const maxBytes=integer(opts.maxBytes,65536,1024,262144,'maxBytes');const vector=prepared.map((item,index)=>({index,...(item.id===undefined?{}:{id:item.id}),status:'not_run',reason:'document_changed'}));const envelope={identity:'0'.repeat(64),identityAfter:'0'.repeat(64),results:[],itemStatuses:vector,coverage:{visited:100000,chars:200000,truncated:true,endReason:'document_changed',atomic:false,returned:20,requested:20,clock:'Date.now fallback',encodedBytes:262144}};if(new TextEncoder().encode(JSON.stringify(envelope)).length>maxBytes)throw new Error('maxBytes too small for batch status metadata');return {items:prepared,maxFieldChars:integer(opts.maxFieldChars,4096,1,200000,'maxFieldChars'),maxRows:integer(opts.maxRows,50,1,500,'maxRows'),maxChars:integer(opts.maxChars,12000,1,200000,'maxChars'),maxBytes,maxVisited:integer(opts.maxVisited,10000,1,100000,'maxVisited'),maxMs:integer(opts.maxMs,1000,1,5000,'maxMs')};}
export function validateBatchEnvelope(input){const {items,options}=batchEnvelope(input);requestOf(items,options);}
function extractArguments(recipe){
 const {maxChars,maxBytes,maxVisited,maxMs,maxFieldChars,...spec}=recipe||{};
 return [[{type:'extract',recipe:spec}],{maxChars,maxBytes,maxVisited,maxMs,maxFieldChars}];
}
export function validateExtractOptions(recipe){requestOf(...extractArguments(recipe));}
export const extractionMethods={
 async readBatch(tabId,items,opts={},sourceTracking){
  const req=requestOf(items,opts,sourceTracking),withSources=sourceTracking===trackExtractionSource;
  const evaluate=withSources?extractWithSources:withDOMReader(extractionRuntime,1);
  const body=`return target.evaluate(${evaluate},${scriptValue(req)});`;
  const result=await this.run(await this.targetCode(tabId,body),{timeoutMs:Math.max(10000,req.maxMs+5000)});
  if(!withSources)return result;
  const batch=dataProperty066(result,'batch'),sources=dataProperty066(result,'sources');
  if(!batch||typeof batch!=='object')return result;
  const count=Array.isArray(sources)?dataProperty066(sources,'length'):0;
  if(count===1){
   const source=dataProperty066(sources,'0');
   extractionSources.set(batch,[source,source]);
  }else if(count===2)extractionSources.set(batch,sources);
  return batch;
 },
 async extract(tabId,recipe,sourceTracking){
  const args=extractArguments(recipe);
  return sourceTracking===trackExtractionSource?this.readBatch(tabId,...args,sourceTracking):this.readBatch(tabId,...args);
 },
 async reader(tabId,opts={}){const {scope,scopeMode,...limits}=opts;return this.readBatch(tabId,[{type:'reader',options:{scope,scopeMode}}],limits);},
 async discoverRepresentations(tabId,opts={}){return this.readBatch(tabId,[{type:'discover'}],opts);}
};
