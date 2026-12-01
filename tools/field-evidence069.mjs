import {inspectData066} from './data-boundary066.mjs';
import {analyzeRetainedJSON050,resultToolSchema} from './result-query050.mjs';
import {validateArtifact} from './source-adapters.mjs';
import {compareImageEvidence} from './datamining057.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
import {createHash} from 'node:crypto';
import {loadSharp} from './sharp-runtime.mjs';
import {open,stat,lstat} from 'node:fs/promises';
import {constants} from 'node:fs';
import path from 'node:path';

const MB=1024*1024,sha=b=>createHash('sha256').update(b).digest('hex');
const check=o=>inspectData066(o,{maxBytes:4*MB,maxNodes:150000,maxDepth:32,phase:'input'});
const obj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const only=(o,keys)=>{if(!obj(o)||Object.keys(o).some(k=>!keys.includes(k)))throw Error('Invalid fields');};
const str=(s,max=512)=>typeof s==='string'&&s.length>0&&withinCodePoints(s,max);
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const file=s=>str(s,4096)&&path.isAbsolute(s);
const key=(v)=>typeof v==='string'&&str(v,512)||Number.isSafeInteger(v);
const idKey=v=>JSON.stringify([typeof v,v]);
// Bounded read from one open file descriptor; metadata checks detect ordinary changes, not hostile races.
async function localBytes(name,maxBytes){
 const pre=await lstat(name),target=pre.isSymbolicLink()?await stat(name):pre;if(!target.isFile())throw Error('Local artifact must be a regular file');const f=await open(name,constants.O_RDONLY|(constants.O_NONBLOCK??0));try{const before=await f.stat();if(!before.isFile()||before.size>maxBytes)throw Error('Local artifact is not a bounded regular file');const chunks=[];let n=0;for(;;){const buf=Buffer.alloc(Math.min(65536,maxBytes+1-n));const r=await f.read(buf,0,buf.length,null);if(!r.bytesRead)break;n+=r.bytesRead;if(n>maxBytes)throw Error('Local artifact exceeds byte budget');chunks.push(buf.subarray(0,r.bytesRead));}const after=await f.stat();if(n!==before.size||before.size!==after.size||before.mtimeMs!==after.mtimeMs||before.ctimeMs!==after.ctimeMs)throw Error('Local artifact changed during read');return Buffer.concat(chunks,n);}finally{await f.close();}
}
export async function inspectFieldArtifact069(input){
 check(input);only(input,['path','maxBytes','query','sourceCoverage']);const {path:filename,maxBytes=16*MB,query,sourceCoverage=null}=input;
 if(!file(filename)||!int(maxBytes,1,128*MB)||query!==undefined&&(!obj(query)||Object.keys(query).some(k=>!['path','fields','where','offset','limit','scanLimit'].includes(k)))||sourceCoverage!==null&&!obj(sourceCoverage))throw Error('Explicit absolute local JSON artifact and bounded query required');
 const bytes=await localBytes(filename,maxBytes),text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 const analysis=analyzeRetainedJSON050(text,query,{maxBytes});
 return {kind:'field-artifact069',artifactRef:{kind:'local-file',path:filename,bytes:bytes.length,sha256:sha(bytes)},shape:analysis.shape,selection:analysis.selection,sourceCoverage,networkRequests:0,...(maxBytes>32*MB?{warning:'HIGH OVERHEAD: full file read and validated JSON parsing may consume substantial memory and time.'}:{}),limits:'Existing file read and complete JSON parse; SHA-256 is for bytes read. Source coverage is caller-supplied and remains unverified. Query is a bounded projection; no web acquisition, change, export or implicit retry. The original file is unchanged. File change checks do not defeat hostile races.'};
}
export function assessFieldCoverage069(input){
 check(input);only(input,['sets']);if(!Array.isArray(input.sets)||input.sets.length>40)throw Error('Bounded sets required');let total=0;
 const sets=input.sets.map(s=>{only(s,['namespace','type','keySource','section','observedIds','expectedIds','declaredTotal','continuation','sourceTruncated','gaps']);
  const {namespace,type,keySource,section=null,observedIds,expectedIds,declaredTotal=null,continuation='unknown',sourceTruncated=null,gaps=[]}=s;
  if(!str(namespace)||!str(type)||!str(keySource)||section!==null&&!str(section)||!Array.isArray(observedIds)||observedIds.length>10000||observedIds.some(x=>!key(x))||expectedIds!==undefined&&(!Array.isArray(expectedIds)||expectedIds.length>10000||expectedIds.some(x=>!key(x)))||declaredTotal!==null&&!int(declaredTotal,0,100000000)||!['unknown','more','end','unavailable'].includes(continuation)||sourceTruncated!==null&&typeof sourceTruncated!=='boolean'||!Array.isArray(gaps)||gaps.length>100||gaps.some(x=>!str(x,512)))throw Error('Invalid set evidence');
  total+=observedIds.length+(expectedIds?.length??0);if(total>20000)throw Error('Set identity budget exceeded');
  const counts=new Map();for(const id of observedIds){const k=idKey(id),v=counts.get(k);if(v)v.count++;else counts.set(k,{id,count:1});}
  const expected=expectedIds===undefined?null:new Map(expectedIds.map(id=>[idKey(id),id]));
  const missing=expected?[...expected].filter(([k])=>!counts.has(k)).map(([,id])=>id):null;
  const unexpected=expected?[...counts].filter(([k])=>!expected.has(k)).map(([,v])=>v.id):null;
  return {namespace,type,keySource,section,observedRows:observedIds.length,observedUnique:counts.size,duplicates:[...counts.values()].filter(v=>v.count>1),expectedUnique:expected?.size??null,expectedDuplicateCount:expectedIds?expectedIds.length-expected.size:null,missingIds:missing,unexpectedIds:unexpected,declaredTotal,countMatchesDeclaration:declaredTotal===null?null:counts.size===declaredTotal,continuation,sourceTruncated,gaps,complete:'unknown'};
 });
 return {kind:'field-coverage069',sets,complete:'unknown',networkRequests:0,limits:'Independent caller-defined namespaces/types and typed IDs; equal counts do not establish equal sets or completeness. Missing IDs compare only against supplied expected IDs. Sections, continuation, gaps and key provenance are caller observations; no unseen records inferred.'};
}
export function summarizeFieldRoutes069(input){
 check(input);only(input,['observations']);if(!Array.isArray(input.observations)||input.observations.length>500)throw Error('Bounded observations required');
 const observations=input.observations.map(o=>{only(o,['namespace','type','id','representation','route','outcome','context','observedAt','evidence']);
  if(!str(o.namespace)||!str(o.type)||!key(o.id)||!str(o.representation)||!str(o.route,2048)||!str(o.outcome)||!str(o.observedAt,128)||!obj(o.context)||o.evidence!==undefined&&!obj(o.evidence))throw Error('Explicit route observation, object, context and time required');return {...o};});
 return {kind:'field-routes069',observations,networkRequests:0,limits:'Caller-supplied observations only. Context and time distinguish route attempts; no global website verdict, cause, entitlement, discovery, URL invention or access request. Object and route values may be sensitive.'};
}
function countColour(counts,colour){
 counts.set(colour,(counts.get(colour)??0)+1);
}
function colourStats(counts){
 let most=0,total=0;
 for(const count of counts.values()){total+=count;most=Math.max(most,count);}
 return {distinctRGBA:counts.size,samplePoints:total,dominantColourShare:most/total};
}
function summarizePixels(data,{width,height},pixelRegions){
 const colours=new Map(),regions=new Map();
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const index=(y*width+x)*4;
  const colour=data[index+3]===0?0:data.readUInt32BE(index);
  countColour(colours,colour);
  if(pixelRegions){
   const region=(y*2<height?'top':'bottom')+'-'+(x*2<width?'left':'right');
   if(!regions.has(region))regions.set(region,new Map());
   countColour(regions.get(region),colour);
  }
 }
 return {state:colours.size>1?'varied-sample':'uniform-sample',...colourStats(colours),
  ...(pixelRegions?{regions:[...regions].map(([region,counts])=>({region,...colourStats(counts)}))}:{}),
  dimensions:{width,height},basis:'Resampled local pixels. Variation and uniformity do not identify the intended content.'};
}
export async function summarizeFieldImages069(input){
 check(input);only(input,['variants','minWidth','minHeight','maxFileBytes','maxAggregateBytes','pixelSample','pixelRegions']);const {variants,minWidth,minHeight,maxFileBytes=64*MB,maxAggregateBytes=512*MB,pixelSample=false,pixelRegions=false}=input;
 if(!Array.isArray(variants)||variants.length>100||typeof pixelSample!=='boolean'||typeof pixelRegions!=='boolean'||pixelRegions&&!pixelSample||!int(maxFileBytes,1,1024*MB)||!int(maxAggregateBytes,1,4096*MB)||minWidth!==undefined&&!int(minWidth,1,1000000)||minHeight!==undefined&&!int(minHeight,1,1000000))throw Error('Invalid image evidence/budget');
 // Validate all input before file access.
 for(const v of variants){only(v,['namespace','type','id','variant','path','source','metadata','offeredDimensions']);if(!str(v.namespace)||!str(v.type)||!key(v.id)||!str(v.variant)||!file(v.path)||!str(v.source,2048)||v.metadata!==undefined&&!obj(v.metadata))throw Error('Invalid image relationship');if(v.offeredDimensions!==undefined)compareImageEvidence({offered:v.offeredDimensions});}
 let sharp;try{sharp=loadSharp();}catch{}
 const same=(a,b)=>a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs;
 const rows=[],groups=new Map();
 const samplePixelLimit=16000000,sampleAggregateLimit=32000000;
 let chargedBytes=0,chargedPixels=0;
 for(const v of variants){
  const row={...v,local:null,assessment:'unverified'};rows.push(row);
  try{
   const before=await stat(v.path);if(!before.isFile()){row.local={state:'unavailable',reason:'not-regular-file'};continue;}
   if(before.size>maxFileBytes){row.local={state:'unavailable',reason:'file-byte-budget',fileBytes:before.size,limit:maxFileBytes};continue;}
   if(before.size>maxAggregateBytes-chargedBytes){row.local={state:'unavailable',reason:'aggregate-byte-budget',fileBytes:before.size,remainingBytes:maxAggregateBytes-chargedBytes};continue;}
   // Charge before I/O, even on later failure, so repeated failures cannot evade the budget.
   const remaining=maxAggregateBytes-chargedBytes;chargedBytes+=before.size;
   let validation;try{validation=await validateArtifact({path:v.path,maxBytes:Math.min(maxFileBytes,remaining)});}catch(e){chargedBytes=maxAggregateBytes;throw e;}
   if(Number.isSafeInteger(validation.bytes)&&validation.bytes>before.size)chargedBytes+=validation.bytes-before.size;
   const afterHash=await stat(v.path);
   if(!validation.sha256||validation.reasons.includes('file_changed')||!same(before,afterHash)){row.local={state:'unavailable',reason:validation.reasons.includes('maxBytes')?'file-byte-budget':'changed-or-unverified-during-hash'};continue;}
   let dims=null,format=null,probe='not-run';
   const canProbe=['png','jpeg'].includes(validation.detected);
   if(canProbe&&sharp){try{const m=await sharp(v.path,{limitInputPixels:100000000,failOn:'error'}).metadata();if(int(m.width,1,1000000)&&int(m.height,1,1000000)){dims={width:m.width,height:m.height};format=m.format;probe='metadata-read';}else probe='invalid-or-unsupported';}catch{probe='invalid-or-unsupported';}}
   let pixels;
   if(pixelSample){
    const area=dims?dims.width*dims.height:null;
    if(!area||!validation.valid)pixels={state:'unavailable',reason:'supported-image-metadata-required'};
    else if(area>samplePixelLimit||area>sampleAggregateLimit-chargedPixels)pixels={state:'unavailable',reason:'pixel-sample-budget',
     budgetKind:area>samplePixelLimit?'single-image':'aggregate',observedPixels:area};
    else{
     chargedPixels+=area;
     try{
      const {data,info}=await sharp(v.path,{limitInputPixels:samplePixelLimit,failOn:'error'})
       .resize(16,16,{fit:'inside',withoutEnlargement:true}).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
      if(info.channels!==4||data.length!==info.width*info.height*4)throw Error('Unexpected image sample layout');
      pixels=summarizePixels(data,info,pixelRegions);
     }catch{pixels={state:'unavailable',reason:'pixel-decode-failed'};}
    }
   }
   const after=await stat(v.path);if(!same(afterHash,after)){row.local={state:'unavailable',reason:'changed-during-metadata'};continue;}
   const flags=[];if(validation.detected==='html')flags.push('html-not-image');if(dims?.width===1&&dims?.height===1)flags.push('one-by-one-suspicious-for-image-task');if(dims&&((minWidth!==undefined&&dims.width<minWidth)||(minHeight!==undefined&&dims.height<minHeight)))flags.push('below-caller-dimensions');
   const digest=validation.sha256;row.local={bytes:validation.bytes,sha256:digest,validation,dimensions:dims,dimensionSource:probe,...(canProbe&&!sharp?{dimensionReason:'image-codec-unavailable'}:{}),decoderFormat:format,fullDecode:'not-performed',...(pixels?{pixelSample:pixels}:{}),comparison:compareImageEvidence({offered:v.offeredDimensions,actual:dims??undefined}),flags};
   row.assessment=flags.length?'review':validation.valid&&dims?'metadata-observed':'unverified';if(!groups.has(digest))groups.set(digest,[]);groups.get(digest).push(rows.length-1);
  }catch{row.local={state:'unavailable',reason:'file-or-inspection-error'};}
 }
 const pending=rows.map((r,i)=>r.local?.reason==='file-byte-budget'||r.local?.reason==='aggregate-byte-budget'?i:null).filter(i=>i!==null);
 const sampleSkips=pixelSample?rows.flatMap((row,index)=>{
  const sample=row.local?.pixelSample;
  return sample?.state==='unavailable'||!sample?[{index,reason:sample?.reason??row.local?.reason??'sample-unavailable',
   ...(sample?.budgetKind?{budgetKind:sample.budgetKind}:{})}]:[];
 }):[];
 const continuation=[
  ...(pending.length?['Review and explicitly resubmit selected file-budget records with suitable budgets.']:[]),
  ...(sampleSkips.some(row=>row.budgetKind==='aggregate')?['For aggregate pixel exhaustion, resubmit only the selected unsampled records in smaller batches.']:[]),
  ...(sampleSkips.some(row=>row.budgetKind==='single-image')?['For an oversized image, use a verified crop or smaller copy. Repeating the same file will not change this limit.']:[])
 ];
 return {kind:'field-images069',variants:rows,duplicateBytes:[...groups].filter(([,indices])=>indices.length>1).map(([sha256,indices])=>({sha256,variantIndices:indices})),budget:{maxFileBytes,maxAggregateBytes,chargedBytes,pendingIndices:pending,continuation:continuation.join(' ')||'no-budget-skips',...(pixelSample?{samplePixelLimit,sampleAggregateLimit,chargedPixels,pixelSampling:{requested:rows.length,sampled:rows.length-sampleSkips.length,unavailable:sampleSkips}}:{})},...(pixelSample||maxFileBytes>64*MB||maxAggregateBytes>512*MB?{warning:'HIGH OVERHEAD: explicit pixel sampling adds decoding work; increased file or aggregate budgets can require substantial I/O.'}:{}),networkRequests:0,limits:'Explicit local files only; metadata and source are caller supplied. HTML and 1x1 are review signals, not HTTP results or established causes. Signature/hash use a streaming local inspection; PNG/JPEG dimensions come from separate path-based metadata read. File identity/stat checks detect ordinary changes but cannot guarantee against adversarial races. Optional pixel sampling decodes input for a reduced image; it does not certify full-resolution integrity or intended contents. Equal hashes retain every object relationship.'};
}
const s={type:'string',minLength:1,maxLength:512},id={anyOf:[s,{type:'integer',minimum:Number.MIN_SAFE_INTEGER,maximum:Number.MAX_SAFE_INTEGER}]},p={type:'string',minLength:1,maxLength:4096},meta={type:'object'},dim={type:'object',additionalProperties:false,required:['width','height'],properties:{width:{type:'integer',minimum:1,maximum:1000000},height:{type:'integer',minimum:1,maximum:1000000}}};
const set={type:'object',additionalProperties:false,required:['namespace','type','keySource','observedIds'],properties:{namespace:s,type:s,keySource:s,section:{type:['string','null'],minLength:1,maxLength:512},observedIds:{type:'array',maxItems:10000,items:id},expectedIds:{type:'array',maxItems:10000,items:id},declaredTotal:{type:['integer','null'],minimum:0,maximum:100000000},continuation:{enum:['unknown','more','end','unavailable']},sourceTruncated:{type:['boolean','null']},gaps:{type:'array',maxItems:100,items:s}}};
const route={type:'object',additionalProperties:false,required:['namespace','type','id','representation','route','outcome','context','observedAt'],properties:{namespace:s,type:s,id,representation:s,route:{type:'string',minLength:1,maxLength:2048},outcome:s,context:meta,observedAt:{type:'string',minLength:1,maxLength:128},evidence:meta}};
const variant={type:'object',additionalProperties:false,required:['namespace','type','id','variant','path','source'],properties:{namespace:s,type:s,id,variant:s,path:p,source:{type:'string',minLength:1,maxLength:2048},metadata:meta,offeredDimensions:dim}};
export const fieldEvidence069Schemas={
 inspectFieldArtifact069:{type:'object',additionalProperties:false,required:['path'],properties:{path:p,maxBytes:{type:'integer',minimum:1,maximum:128*MB},query:resultToolSchema.properties.query,sourceCoverage:{type:['object','null']}}},
 assessFieldCoverage069:{type:'object',additionalProperties:false,required:['sets'],properties:{sets:{type:'array',maxItems:40,items:set}}},
 summarizeFieldRoutes069:{type:'object',additionalProperties:false,required:['observations'],properties:{observations:{type:'array',maxItems:500,items:route}}},
 summarizeFieldImages069:{type:'object',additionalProperties:false,required:['variants'],properties:{variants:{type:'array',maxItems:100,items:variant},pixelSample:{type:'boolean',description:'Opt-in local pixel decoding for a reduced variation cue. Adds decoding overhead and does not identify image content.'},pixelRegions:{type:'boolean',description:'Summarize nonempty quadrants of the same reduced sample. Requires pixelSample:true.'},minWidth:{type:'integer',minimum:1,maximum:1000000},minHeight:{type:'integer',minimum:1,maximum:1000000},maxFileBytes:{type:'integer',minimum:1,maximum:1024*MB},maxAggregateBytes:{type:'integer',minimum:1,maximum:4096*MB}},
  if:{required:['pixelRegions'],properties:{pixelRegions:{const:true}}},then:{required:['pixelSample'],properties:{pixelSample:{const:true}}}}
};
export const fieldEvidence069Dispatch={inspectFieldArtifact069,assessFieldCoverage069,summarizeFieldRoutes069,summarizeFieldImages069};
