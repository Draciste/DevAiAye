import {resultModeSchema087} from './result-modes087.mjs';
import {parseJSON066,inspectData066} from './data-boundary066.mjs';
import {sliceUTF16,withinCodePoints} from './utf16-slice.mjs';
// Select inert JSON values only; no expressions, regular expressions or page code.
const pathOK=p=>Array.isArray(p)&&p.length<=24&&p.every(k=>typeof k==='string'&&withinCodePoints(k,256)||Number.isSafeInteger(k)&&k>=0);
const invalid=message=>Object.assign(new TypeError(message),{code:'INVALID_RETAINED_QUERY',dispatch:'not-attempted',effectUnknown:false});
function at(value,path){for(const key of path){if(value===null||typeof value!=='object'||!Object.hasOwn(value,key))return {found:false};value=value[key];}return {found:true,value};}
const size=(v,maxBytes=65536)=>{
 if(maxBytes<1)return Infinity;
 try{return inspectData066(v,{maxBytes,maxNodes:1000000,phase:'output'}).bytes;}
 catch(e){if(e.code==='DATA_LIMIT_EXCEEDED')return Infinity;throw e;}
};
function queryValue050(parsed,query={}){
 inspectData066(query,{maxBytes:393216,phase:'input'});
 if(!query||typeof query!=='object'||Array.isArray(query)||Object.keys(query).some(k=>!['path','fields','where','offset','limit','scanLimit'].includes(k)))throw invalid('Invalid retained query');
 const {path=[],fields,where,offset=0,limit=20,scanLimit=1000}=query;
 if(!pathOK(path)||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100||!Number.isSafeInteger(scanLimit)||scanLimit<1||scanLimit>10000)throw invalid('Invalid retained query bounds/path');
 if(fields!==undefined&&(!Array.isArray(fields)||!fields.length||fields.length>32||fields.some(k=>typeof k!=='string'||!withinCodePoints(k,256))||new Set(fields).size!==fields.length))throw invalid('Invalid fields');
 if(where!==undefined&&(!where||!pathOK(where.path)||!Object.hasOwn(where,'equals')||where.equals!==null&&!['string','number','boolean'].includes(typeof where.equals)||typeof where.equals==='string'&&!withinCodePoints(where.equals,1024)||Object.keys(where).some(k=>!['path','equals'].includes(k))))throw invalid('Invalid filter');
 const found=at(parsed,path);if(!found.found)return {state:'path-not-found',path,complete:false};const value=found.value;
 const project=v=>fields?Object.fromEntries(fields.filter(k=>v!==null&&typeof v==='object'&&Object.hasOwn(v,k)).map(k=>[k,v[k]])):v;
 if(!Array.isArray(value)){
  if(where||offset)throw invalid('Filter/offset require an array');const projected=project(value);if(size(projected)>65536)return {state:'selection-too-large',path,next:'Choose narrower fields/path or export the complete retained result.',complete:false};
  return {state:'selection',path,value:projected,complete:!fields,coverage:fields?'selected fields':'selected value'};
 }
 if(offset>value.length)throw invalid('Offset outside array');let position=offset,scanned=0,bytes=0;const rows=[];
 while(position<value.length&&scanned<scanLimit&&rows.length<limit){const sourceIndex=position++,row=value[sourceIndex];scanned++;if(where){const match=at(row,where.path);if(!match.found||match.value!==where.equals)continue;}const item={sourceIndex,value:project(row)},comma=rows.length?1:0,n=size(item,65536-bytes-comma);if(!Number.isFinite(n)){position--;return {state:'selection',path,rows,scanned,nextOffset:position,total:value.length,complete:false,blockedBy:'output-budget',coverage:'byte budget applies to encoded row entries; response metadata is separate',next:'Use narrower fields/path, smaller items, or complete export.'};}rows.push(item);bytes+=n+comma;}
 return {state:'selection',path,rows,scanned,nextOffset:position<value.length?position:null,total:value.length,complete:!where&&!fields&&offset===0&&position===value.length,coverage:'bounded selection from immutable retained JSON; nextOffset is source array index'};
}
function shapeValue050(value){const keys=value&&!Array.isArray(value)&&typeof value==='object'?Object.keys(value):[];return {type:value===null?'null':Array.isArray(value)?'array':typeof value,...(Array.isArray(value)?{length:value.length}:value&&typeof value==='object'?{keys:keys.slice(0,40).map(k=>sliceUTF16(k,0,256)),keyCount:keys.length,keysTruncated:keys.length>40||keys.slice(0,40).some(k=>k.length>256)}:{}),meaning:'Shape only; select by path/fields or read/export the original JSON.'};}

export function queryRetained(text,options,{maxBytes=16777216}={}){return queryValue050(parseJSON066(text,{maxBytes,maxNodes:1000000,phase:'artifact'}),options);}
export function inspectRetained(text){return shapeValue050(parseJSON066(text,{maxBytes:16777216,maxNodes:1000000,phase:'artifact'}));}
// One validated tree shared by shape and selected query, not three full parses.
export function analyzeRetainedJSON050(text,query,{maxBytes=16777216}={}){const parsed=parseJSON066(text,{maxBytes,maxNodes:1000000,phase:'artifact'});return {shape:shapeValue050(parsed),selection:query===undefined?null:queryValue050(parsed,query)};}

const nonNegativeSafeIntegerSchema={type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER};
const pathSchema={type:'array',maxItems:24,items:{anyOf:[{type:'string',maxLength:256},nonNegativeSafeIntegerSchema]}};
export const resultToolSchema={...resultModeSchema087,type:'object',properties:{handle:{type:'string',minLength:1},mode:{enum:['read','inspect','select','export','release','stats']},offset:nonNegativeSafeIntegerSchema,maxChars:{type:'integer',minimum:2,maximum:16384},release:{type:'boolean'},output:{type:'string',minLength:1},query:{type:'object',additionalProperties:false,properties:{path:pathSchema,fields:{type:'array',minItems:1,maxItems:32,uniqueItems:true,items:{type:'string',maxLength:256}},where:{type:'object',required:['path','equals'],properties:{path:pathSchema,equals:{type:['string','number','boolean','null'],maxLength:1024,minimum:Number.MIN_SAFE_INTEGER,maximum:Number.MAX_SAFE_INTEGER}},additionalProperties:false},offset:nonNegativeSafeIntegerSchema,limit:{type:'integer',minimum:1,maximum:100},scanLimit:{type:'integer',minimum:1,maximum:10000}}}},additionalProperties:false};
