import { Worker } from 'node:worker_threads';
import { inspectData066 } from './data-boundary066.mjs';
import { stableHash } from './access-output.mjs';
import { createHash } from 'node:crypto';
import {createRequire} from 'node:module';
import {isDeepStrictEqual} from 'node:util';
const cap=(v,d,max)=>{if(v===undefined)return d;if(!Number.isSafeInteger(v)||v<1||v>max)throw TypeError('invalid bound');return v;};
const safe=(v)=>inspectData066(v,{maxDepth:128,maxNodes:200000,maxBytes:16777216});
const get=(v,path)=>{if(!Array.isArray(path)||path.length>128||path.some(k=>typeof k!=='string'&&(!Number.isSafeInteger(k)||k<0)))throw TypeError('path must be a bounded literal path array');for(const key of path){if(v===null||typeof v!=='object'||!Object.hasOwn(v,key))return {present:false};v=Object.getOwnPropertyDescriptor(v,key).value;}return {present:true,value:v};};
const canonicalURL=(s,base)=>{try{return new URL(s,base).href;}catch{return null;}};
async function analyzeEndpointsImpl073({scriptText,baseURL,observed=[],limits={}}={}) {
 if(typeof scriptText!=='string')throw TypeError('scriptText required');safe(observed);safe(limits);if(baseURL!==undefined&&typeof baseURL!=='string')throw TypeError('baseURL must be a string');
 const maxBytes=cap(limits.maxBytes,1048576,4194304),timeoutMs=cap(limits.timeoutMs,3000,10000),maxCandidates=cap(limits.maxCandidates,1000,5000);const bytes=Buffer.byteLength(scriptText,'utf8'),sha256=createHash('sha256').update(scriptText).digest('hex');
 if(bytes>maxBytes)return {state:'unavailable',reason:'source-byte-limit',bytes,sha256,candidates:[]};
 const result=await new Promise(resolve=>{const worker=new Worker(new URL('./endpoint-worker073.mjs',import.meta.url),{workerData:{scriptText,baseURL,maxCandidates},resourceLimits:{maxOldGenerationSizeMb:128,maxYoungGenerationSizeMb:32,stackSizeMb:4}});let done=false;const finish=r=>{if(done)return;done=true;clearTimeout(timer);worker.terminate().catch(()=>{});resolve(r);};const timer=setTimeout(()=>finish({state:'unavailable',reason:'worker-timeout',candidates:[]}),timeoutMs);worker.once('message',finish);worker.once('error',()=>finish({state:'unavailable',reason:'worker-error',candidates:[]}));worker.once('exit',code=>{if(code!==0)finish({state:'unavailable',reason:'worker-exit',candidates:[]});});});
 const byURL=new Map();for(let i=0;i<observed.length;i++){const o=observed[i],url=canonicalURL(o.url,baseURL);if(url){if(!byURL.has(url))byURL.set(url,[]);byURL.get(url).push(i);}}
 let relationWork=0,relationsComplete=true;for(const c of result.candidates){const matches=[],url=c.url&&canonicalURL(c.url,baseURL);for(const i of byURL.get(url)??[]){if(++relationWork>200000){relationsComplete=false;break;}const o=observed[i],method=typeof o.method==='string'?o.method.toUpperCase():null;if(method&&c.method!=='UNKNOWN'&&method!==c.method)continue;const op=o.graphqlOperation??null,explicit=c.graphql?.operationSource==='literal-operationName';if(explicit&&op&&c.graphql.operation!==op)continue;matches.push({index:i,relation:method&&c.method!=='UNKNOWN'&&explicit&&op===c.graphql.operation?'same-url-method-and-literal-operation-name':method&&c.method!=='UNKNOWN'&&!c.graphql?'same-url-and-method':'ambiguous',verifiedCall:false});}c.observedRelations=matches;if(matches.length>1)for(const m of matches)m.relation='ambiguous';if(!relationsComplete)break;}
 const report={...result,bytes,sha256,method:'inert-acorn-ast',execution:false,relationCoverage:{state:relationsComplete?'complete':'partial',comparisons:Math.min(relationWork,200000),limit:200000}};
 const maxResultBytes=cap(limits.maxResultBytes,1048576,16777216);try{inspectData066(report,{maxBytes:maxResultBytes,maxNodes:1000000,maxDepth:64,phase:'output'});}catch{return {state:'unavailable',reason:'result-budget',bytes,sha256,candidates:[],relationCoverage:{state:'unknown'}};}return report;
}
function indexResponseStructureImpl073({value,maxNodes=1000,maxDepth=32,maxBytes=1048576,continuation=0,sourceId=null,sourceDigest=null,traversalDigest=null,selection=null}={}) {
 safe(value);if(sourceId!==null&&typeof sourceId!=='string')throw TypeError('sourceId must be a string');maxNodes=cap(maxNodes,1000,200000);maxDepth=cap(maxDepth,32,128);maxBytes=cap(maxBytes,1048576,16777216);if(sourceId!==null&&Buffer.byteLength(sourceId,'utf8')>4096)throw TypeError('sourceId too large');if(!Number.isSafeInteger(continuation)||continuation<0)throw TypeError('invalid continuation');
 const digest=stableHash(value),traversal=stableHash({maxDepth,selection,sourceId});if(continuation>0&&(sourceDigest!==digest||traversalDigest!==traversal))throw TypeError('continuation requires matching sourceDigest and traversalDigest');
 const selected=[],stack=[{value,path:[],depth:0}],entries=[],checkpoints=[];let visited=0,depthOmitted=0,outputBytes=0,selectionWork=0,blocked=null;
 const sizeOf=v=>inspectData066(v,{maxBytes:134217728,maxNodes:1000000,maxDepth:256,phase:'output'}).bytes;
 const target=selection?get(value,selection.arrayPath):null;
 const reportFor=(next,rows=selected,items=entries,end=visited,omitted=depthOmitted,pageStart=continuation)=>{
  const complete=pageStart===0&&next===null&&!omitted,state=complete?'complete':'partial';
  return {sourceId,sha256:digest,traversalDigest:traversal,entries:items,...(target?{selection:{target:!target.present?'missing':Array.isArray(target.value)?'array':'not-array',rows,scope:'this page of visited rows',state,absence:complete?'exact within requested source':'unknown outside returned rows'}}:{}),coverage:{state,scope:'returned page only',pageStart,pageEndExclusive:end,traversalExhausted:next===null,visited:end,depthOmitted:omitted,continuation:next,progress:end>pageStart,method:'depth-first literal paths',sourceDigestMustMatch:true}};
 };
 const fits=report=>{
  try{inspectData066(report,{maxBytes,maxNodes:1000000,maxDepth:256,phase:'output'});return true;}
  catch{return false;}
 };
 while(stack.length){
  const f=stack.pop();if(visited>=continuation+maxNodes){stack.push(f);break;}
  const ordinal=visited++,v=f.value,type=v===null?'null':Array.isArray(v)?'array':typeof v;
  if(ordinal>=continuation){
   const entry={path:f.path,type,...(type==='array'?{length:v.length}:{})};let row=null,cost=0;
   if(selection&&f.path.length===selection.arrayPath.length+1&&selection.arrayPath.every((x,i)=>x===f.path[i])&&Number.isSafeInteger(f.path.at(-1))){
    cost=selection.fields.reduce((n,p)=>n+p.length+1,0);
    if(selectionWork+cost>200000){visited--;stack.push(f);blocked={blockedBy:'selection-work-budget',next:'Use a narrower field selection or a smaller page.'};break;}
    const checks=selection.fields.map(path=>{const x=get(v,path);return {path,present:x.present,...(x.present?{value:x.value}:{})};});
    row={path:f.path,match:checks.every(c=>c.present),fields:checks};
   }
   let size;try{size=sizeOf(entry)+1+(row?sizeOf(row)+1:0);}catch{size=Infinity;}
   if(outputBytes+size>maxBytes){
    visited--;blocked={blockedBy:'item-byte-budget',next:'Explicitly choose a larger maxBytes or narrower fields. The continuation has not skipped this item.'};
    // Exact size of a one-item continuation page with ordinals through this
    // entry, including the normal receipt envelope.
    if(Number.isFinite(size))try{
     const childCount=Array.isArray(v)?v.length:v&&typeof v==='object'?Object.keys(v).length:0;
     const omitted=f.depth>=maxDepth?childCount:0,end=visited+1;
     const next=stack.length||childCount>omitted?end:null;
     blocked.requiredBytes=sizeOf(reportFor(next,row?[row]:[],[entry],end,depthOmitted+omitted,visited));
     blocked.requiredBytesScope='one-item-page';
    }catch{}
    stack.push(f);
    break;
   }
   outputBytes+=size;selectionWork+=cost;entries.push(entry);if(row)selected.push(row);
  }
  if(v&&typeof v==='object'){
   const keys=Array.isArray(v)?Array.from({length:v.length},(_,i)=>i):Object.keys(v).sort();
   if(f.depth>=maxDepth)depthOmitted+=keys.length;
   else for(let i=keys.length-1;i>=0;i--){const k=keys[i];if(!Object.hasOwn(v,k))throw TypeError('sparse arrays are not inert JSON');stack.push({value:Object.getOwnPropertyDescriptor(v,k).value,path:[...f.path,k],depth:f.depth+1});}
  }
  if(ordinal>=continuation)checkpoints.push({selected:selected.length,depthOmitted});
 }
 if(continuation>visited)throw Object.assign(RangeError('Continuation is beyond the end of this traversal'),{
  code:'STRUCTURE_CONTINUATION_OUT_OF_RANGE',dispatch:'not-attempted',effectUnknown:false
 });
 const report=reportFor(stack.length?visited:null);if(blocked)Object.assign(report.coverage,blocked);
 if(fits(report))return report;
 // Account for the full envelope without repeatedly measuring large output
 // during traversal. Find a fitting prefix and leave its successor unread.
 let first=1,last=entries.length,prefix=null;
 while(first<=last){
  const count=Math.floor((first+last)/2),end=continuation+count,checkpoint=checkpoints[count-1];
  const next=count===entries.length?report.coverage.continuation:end;
  const candidate=reportFor(next,selected.slice(0,checkpoint.selected),entries.slice(0,count),end,checkpoint.depthOmitted);
  if(fits(candidate)){prefix=candidate;first=count+1;}else last=count-1;
 }
 if(prefix)return prefix;
 let requiredBytes;try{requiredBytes=sizeOf(report);}catch{}
 return {state:'unavailable',reason:'result-budget',sha256:digest,traversalDigest:traversal,entries:[],coverage:{state:'partial',pageStart:continuation,pageEndExclusive:continuation,continuation,progress:false,traversalExhausted:false,blockedBy:'result-byte-budget',...(requiredBytes?{requiredBytes}:{}),next:'Explicitly choose a larger maxBytes, smaller maxNodes, shorter sourceId or narrower selection. The cursor has not advanced.'}};
}
function validateOutputContractImpl073({value,contract}={}){
 safe(value);safe(contract);if(!contract||typeof contract!=='object'||Array.isArray(contract))throw TypeError('contract required');let comparisonBytes=0;const compare=(a,b)=>{for(const x of [a,b]){const r=inspectData066(x,{maxBytes:16777216,maxNodes:200000,maxDepth:128});comparisonBytes+=r.bytes;if(comparisonBytes>33554432)throw RangeError('contract comparison byte budget exceeded');}return isDeepStrictEqual(a,b);};const issues=[],unknown=[];const rowsPath=contract.rowsPath??[];const target=get(value,rowsPath);if(!target.present||!Array.isArray(target.value))issues.push({rule:'rowsPath',state:'failed',path:rowsPath});const rows=Array.isArray(target.value)?target.value:[];if(!Array.isArray(contract.fields??[])||!Array.isArray(contract.relationships??[])||!Array.isArray(contract.metadata??[]))throw TypeError('contract rules must be arrays');if(rows.length*((contract.fields?.length??0)+(contract.relationships?.length??0)+(contract.contamination?.reduce((n,x)=>n+x.forbidden.length,0)??0))>200000)throw RangeError('contract check budget exceeded');
 const evaluated={rowRules:0,metadata:0,structure:0};
 if(contract.nonempty===true)evaluated.structure++;
 if(Number.isSafeInteger(contract.expectedCount))evaluated.structure++;
 if(contract.nonempty===true&&rows.length===0)issues.push({rule:'nonempty'});
 if(Number.isSafeInteger(contract.expectedCount)&&rows.length!==contract.expectedCount)issues.push({rule:'expectedCount',expected:contract.expectedCount,actual:rows.length});
 if(contract.coveragePath){evaluated.structure++;const x=get(value,contract.coveragePath);if(!x.present||x.value!==true)unknown.push({rule:'coverage',path:contract.coveragePath});}
 for(let i=0;i<rows.length;i++){const row=rows[i];for(const field of contract.fields??[]){const x=get(row,field.path);if(x.present||field.required!==false)evaluated.rowRules++;if(!x.present){if(field.required!==false)issues.push({rule:'required',row:i,path:field.path});continue;}if(x.value===null&&!field.allowNull&&field.type!=='null')issues.push({rule:'null',row:i,path:field.path});if((x.value!==null||field.type==='null')&&field.type&&(x.value===null?'null':Array.isArray(x.value)?'array':typeof x.value)!==field.type)issues.push({rule:'type',row:i,path:field.path,expected:field.type});if(Object.hasOwn(field,'equals')&&!compare(x.value,field.equals))issues.push({rule:'equals',row:i,path:field.path});if(field.allowed&&!field.allowed.some(y=>compare(y,x.value)))issues.push({rule:'allowed',row:i,path:field.path});}
  for(const rel of contract.relationships??[]){const a=get(row,rel.left),b=get(row,rel.right);if(a.present&&b.present)evaluated.rowRules++;if(!a.present||!b.present)unknown.push({rule:'relationship',row:i});else if(rel.operator==='equal'&&!compare(a.value,b.value)||rel.operator==='notEqual'&&compare(a.value,b.value))issues.push({rule:'relationship',row:i});else if(!['equal','notEqual'].includes(rel.operator))throw TypeError('unsupported relationship');}
 }
 for(const check of contract.contamination??[]){for(let i=0;i<rows.length;i++){const x=get(rows[i],check.path);if(x.present)evaluated.rowRules++;if(x.present&&check.forbidden.some(v=>compare(v,x.value)))issues.push({rule:'contamination',row:i,path:check.path});}}
 for(const check of contract.metadata??[]){evaluated.metadata++;const x=get(value,check.path);if(!x.present||!compare(x.value,check.equals))issues.push({rule:'metadata',path:check.path,expected:check.equals});}
 const explicitEmpty=contract.expectedCount===0&&rows.length===0&&target.present&&Array.isArray(target.value);
 const hasRowRules=Boolean(contract.fields?.length||contract.relationships?.length||contract.contamination?.length);
 if(hasRowRules&&!evaluated.rowRules&&!explicitEmpty)unknown.push({rule:'no-applicable-row-sample'});
 if(!hasRowRules&&!evaluated.metadata&&!explicitEmpty)unknown.push({rule:'no-semantic-rules'});
 const state=issues.length?'failed':unknown.length?'unknown':'passed';
 return {state,issues,unknown,rowsChecked:rows.length,evaluated,explicitEmpty,
   evaluatedCount:evaluated.rowRules+evaluated.metadata+evaluated.structure,original:value,scope:'only declared rules; no server or task-completion proof'};
}


const literalPath073={type:'array',maxItems:128,items:{anyOf:[{type:'string'},{type:'integer',minimum:0}]}};
const object073=(properties,required=[])=>({type:'object',additionalProperties:false,properties,required});
const field073=object073({path:literalPath073,required:{type:'boolean'},allowNull:{type:'boolean'},type:{enum:['string','number','boolean','object','array','null']},equals:{},allowed:{type:'array',maxItems:1000,items:{}}},['path']);
const digest073={type:'string',pattern:'^[a-f0-9]{64}$'};
export const data073OfflineSchemas={
 analyzeEndpoints073:object073({scriptText:{type:'string'},baseURL:{type:'string'},observed:{type:'array',maxItems:200000,items:object073({url:{type:'string'},method:{type:'string'},graphqlOperation:{type:'string'}},['url'])},limits:object073({maxBytes:{type:'integer',minimum:1,maximum:4194304},timeoutMs:{type:'integer',minimum:1,maximum:10000},maxCandidates:{type:'integer',minimum:1,maximum:5000},maxResultBytes:{type:'integer',minimum:1024,maximum:16777216}})},['scriptText']),
 indexResponseStructure073:{
  ...object073({value:{},maxNodes:{type:'integer',minimum:1,maximum:200000},maxDepth:{type:'integer',minimum:1,maximum:128},maxBytes:{type:'integer',minimum:1024,maximum:16777216},continuation:{type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER,description:'Use the continuation returned with the matching sourceDigest and traversalDigest. The position must be valid for that source and traversal.'},sourceDigest:{anyOf:[{type:'null'},digest073]},traversalDigest:{anyOf:[{type:'null'},digest073]},selection:{anyOf:[{type:'null'},object073({arrayPath:literalPath073,fields:{type:'array',minItems:1,maxItems:100,items:literalPath073}},['arrayPath','fields'])]},sourceId:{anyOf:[{type:'null'},{type:'string',maxLength:4096}]}},['value']),
  allOf:[{if:{required:['continuation'],properties:{continuation:{minimum:1}}},then:{required:['sourceDigest','traversalDigest'],properties:{sourceDigest:digest073,traversalDigest:digest073}}}]
 },
 validateOutputContract073:object073({value:{},contract:object073({rowsPath:literalPath073,expectedCount:{type:'integer',minimum:0},coveragePath:literalPath073,nonempty:{type:'boolean'},contamination:{type:'array',maxItems:1000,items:object073({path:literalPath073,forbidden:{type:'array',minItems:1,maxItems:100,items:{}}},['path','forbidden'])},fields:{type:'array',maxItems:200000,items:field073},relationships:{type:'array',maxItems:200000,items:object073({left:literalPath073,right:literalPath073,operator:{enum:['equal','notEqual']}},['left','right','operator'])},metadata:{type:'array',maxItems:200000,items:object073({path:literalPath073,equals:{}},['path','equals'])}})},['value','contract'])
};
const require073=createRequire(new URL('../runtime/package.json',import.meta.url));
const Ajv073=require073('ajv');const ajv073=new Ajv073({strict:false});
const validators073=Object.fromEntries(Object.entries(data073OfflineSchemas).map(([name,schema])=>[name,ajv073.compile(schema)]));
function input073(name,input){safe(input);if(!validators073[name](input))throw Object.assign(TypeError('Invalid '+name+' input'),{code:'INVALID_REQUEST',dispatch:'not-attempted'});}
export async function analyzeEndpoints073(input){input073('analyzeEndpoints073',input);return analyzeEndpointsImpl073(input);}
export function indexResponseStructure073(input){input073('indexResponseStructure073',input);return indexResponseStructureImpl073(input);}
export function validateOutputContract073(input){input073('validateOutputContract073',input);return validateOutputContractImpl073(input);}
export const data073OfflineDispatch={analyzeEndpoints073,indexResponseStructure073,validateOutputContract073};
