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
 const batch=(${extractionRuntime.toString()})(request);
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
const recipeOf=r=>{if(!r||typeof r!=='object'||Array.isArray(r))throw new Error('Invalid recipe');const rowSelector=selector(r.rowSelector,'rowSelector');const scope=selector(r.scope,'scope',true);if(!r.fields||typeof r.fields!=='object'||Array.isArray(r.fields))throw new Error('Invalid fields');const entries=Object.entries(r.fields);if(!entries.length||entries.length>24)throw new Error('Invalid fields count');const fields=Object.create(null);for(const [name,s] of entries){if(!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name)||name==='_key'||!s||typeof s!=='object'||Array.isArray(s))throw new Error('Invalid field');const kind=s.kind??'text';if(!['text','href','datetime','attr','value','visible'].includes(kind))throw new Error('Invalid field kind');const attribute=kind==='attr'?s.attribute:null;if(kind==='attr'&&(typeof attribute!=='string'||!/^[a-zA-Z_:][a-zA-Z0-9_.:-]{0,127}$/.test(attribute)))throw new Error('Invalid attribute');fields[name]={kind,selector:selector(s.selector,'field selector',true),attribute};}if(r.stableKey!==undefined&&(typeof r.stableKey!=='string'||!Object.hasOwn(fields,r.stableKey)))throw Object.assign(Error('stableKey must name a field'),{code:'INVALID_EXTRACTION_STABLE_KEY',dispatch:'not-attempted',effectUnknown:false,diagnostic:{field:'stableKey',reason:'unknown-field'}});return {scope,rowSelector,fields,stableKey:r.stableKey??null,maxRows:integer(r.maxRows,50,1,500,'maxRows')};};
function requestOf(items,opts={},internal){if(!Array.isArray(items)||!items.length||items.length>20)throw new Error('Batch requires 1-20 items');const ids=new Set();const prepared=items.map(item=>{if(!item||typeof item!=='object'||Array.isArray(item))throw new Error('Invalid batch item');if(item.id!==undefined){if(typeof item.id!=='string'||!/^[A-Za-z0-9_.-]{1,64}$/.test(item.id)||ids.has(item.id))throw new Error('Invalid or duplicate batch item id');ids.add(item.id);}const id=item.id===undefined?{}:{id:item.id};if(item.type==='extract')return {type:'extract',...id,recipe:recipeOf(item.recipe)};if(item.type==='discover')return {type:'discover',...id};if(item.type==='visible-state'&&internal===readTraversalState)return {type:'visible-state',...id,selector:selector(item.selector,'state selector')};if(item.type==='reader'){const scopeMode=item.options?.scopeMode??'native';if(!['native','bounded-scan'].includes(scopeMode))throw new Error('Invalid reader scopeMode');return {type:'reader',...id,options:{scope:selector(item.options?.scope,'scope',true),scopeMode}};}throw new Error('Unsupported batch item');});const maxBytes=integer(opts.maxBytes,65536,1024,262144,'maxBytes');const vector=prepared.map((item,index)=>({index,...(item.id===undefined?{}:{id:item.id}),status:'not_run',reason:'document_changed'}));const envelope={identity:'0'.repeat(64),identityAfter:'0'.repeat(64),results:[],itemStatuses:vector,coverage:{visited:100000,chars:200000,truncated:true,endReason:'document_changed',atomic:false,returned:20,requested:20,clock:'Date.now fallback',encodedBytes:262144}};if(new TextEncoder().encode(JSON.stringify(envelope)).length>maxBytes)throw new Error('maxBytes too small for batch status metadata');return {items:prepared,maxFieldChars:integer(opts.maxFieldChars,4096,1,200000,'maxFieldChars'),maxRows:integer(opts.maxRows,50,1,500,'maxRows'),maxChars:integer(opts.maxChars,12000,1,200000,'maxChars'),maxBytes,maxVisited:integer(opts.maxVisited,10000,1,100000,'maxVisited'),maxMs:integer(opts.maxMs,1000,1,5000,'maxMs')};}
function extractArguments(recipe){
 const {maxChars,maxBytes,maxVisited,maxMs,maxFieldChars,...spec}=recipe||{};
 return [[{type:'extract',recipe:spec}],{maxChars,maxBytes,maxVisited,maxMs,maxFieldChars}];
}
export function validateExtractOptions(recipe){requestOf(...extractArguments(recipe));}
export const extractionMethods={
 async readBatch(tabId,items,opts={},sourceTracking){
  const req=requestOf(items,opts,sourceTracking),withSources=sourceTracking===trackExtractionSource;
  const evaluate=withSources?extractWithSources:extractionRuntime.toString();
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
