import {parseJSON066,stringifyData066} from './data-boundary066.mjs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const cache=new Map(), alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const fail=m=>{throw Object.assign(Error(m),{code:'SOURCE_MAP_INVALID'});};
export function scriptTarget(childSession){
 if(childSession==null)return {};
 if(typeof childSession!=='string'||!childSession.length||childSession.length>512)throw Object.assign(Error('Expected an exact child session ID or null for the root session'),{code:'DEBUG_SESSION_INVALID'});
 return {childSession};
}
export function scriptDocumentKey(identity,childSession){
 const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
 const page=hash([identity?.document,identity?.url]);
 return childSession==null?page:hash([page,childSession]);
}
export function scanSourceMapDirective(script,{partial=false}={}){
 let directive=null, lexed=true;
 const {tokenizer}=require('acorn');
 try{
  const tokens=tokenizer(script,{ecmaVersion:'latest',sourceType:'module',onComment:(block,text,start,end)=>{
   const declared=/^\s*[@#]\s*sourceMappingURL\s*=\s*(\S+)\s*$/.exec(text);
   if(declared&&(!partial||block||end<script.length))directive={url:declared[1],offset:start};
  }});
  while(tokens.getToken().type.label!=='eof'){}
 }catch{lexed=false;}
 return {directive,lexed};
}
export function sourceMapDirective(script){
 const {directive,lexed}=scanSourceMapDirective(script);
 if(!lexed)fail('JavaScript could not be lexed for a source map directive');
 return directive?.url;
}

// Walk the encoded source in order. Only a single segment is in flight.
export function* mappingSegments(text,{maxLine=Infinity,strict=false}={}){
 let line=0,start=0,hasSegment=false;
 for(let i=0;i<=text.length;i++){
  const code=text.charCodeAt(i);
  if(i<text.length&&code!==44&&code!==59)continue;
  if(i>start){yield {line,start,end:i};hasSegment=true;}
  else if(strict&&(code===44||hasSegment))fail('Empty mapping segment');
  start=i+1;
  if(code===59){if(++line>maxLine)return;hasSegment=false;}
 }
}
export function inlineMappedLocations061(script,{source,line,column,map: suppliedMap}={}){
 if(typeof script!=='string'||script.length>10000000||typeof source!=='string'||!source||source.length>2048||!Number.isSafeInteger(line)||line<0||column!==undefined&&(!Number.isSafeInteger(column)||column<0))throw Error('Invalid source map request');
 const url=sourceMapDirective(script);
if(!url)throw Object.assign(Error('Script has no declared source map'),{code:'SOURCE_MAP_ABSENT'});
 const match=/^data:application\/json(?:;charset=utf-8)?;base64,([A-Za-z0-9+/]+={0,2})$/i.exec(url);
 if(!match&&suppliedMap===undefined)throw Object.assign(Error('External declared map requires caller-supplied map'),{code:'SOURCE_MAP_UNBOUND'});
 if(match&&match[1].length>Math.ceil(5*1024*1024/3)*4)fail('Oversized inline map');
 const bytes=match?Buffer.from(match[1],'base64'):Buffer.from(stringifyData066(suppliedMap,{maxBytes:5*1024*1024,phase:'artifact'}));
 if(bytes.length>5*1024*1024||match&&bytes.toString('base64')!==match[1])fail('Invalid or oversized inline map');
 const hash=createHash('sha256').update(bytes).digest('hex');
 const key=JSON.stringify([hash,source,line,column]);
 let positions=cache.get(key);
 if(!positions){
  let map;
  try{map=parseJSON066(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxBytes:5*1024*1024,phase:'artifact'});}
  catch{fail('Invalid map JSON or UTF-8');}
  if(!map||map.version!==3||map.sections!==undefined||!Array.isArray(map.sources)||map.sources.length>100000||
     map.sources.some(s=>typeof s!=='string'||s.length>2048)||!Array.isArray(map.names??[])||
     (map.names??[]).some(s=>typeof s!=='string')||typeof map.mappings!=='string'||map.mappings.length>5000000||
     map.sourceRoot!==undefined&&typeof map.sourceRoot!=='string')fail('Unsupported or malformed map');
  const sourceIndex=map.sources.indexOf(source);
  // Only the path resolver needs a TraceMap. No decoded mapping table is retained.
  const {TraceMap}=require('@jridgewell/trace-mapping');
  const resolvedSources=new TraceMap({version:3,names:[],sources:map.sources,sourceRoot:map.sourceRoot,mappings:''}).resolvedSources;
  const resolved=resolvedSources[sourceIndex];
  const duplicateSource=resolvedSources.indexOf(resolved)!==resolvedSources.lastIndexOf(resolved);
  positions=[];
  let src=0,ol=0,oc=0,name=0,count=0,gc=0,prev=-1,generatedLine=-1,matched=0;
  for(const {line:row,start,end} of mappingSegments(map.mappings,{strict:true})){
   if(++count>500000)fail('Segment limit');
   if(row!==generatedLine){generatedLine=row;gc=0;prev=-1;}
   const vals=[];let v=0,shift=0;
   for(let i=start;i<end;i++){
    const n=alphabet.indexOf(map.mappings[i]);
    if(n<0||shift>30||vals.length===5)fail('Invalid VLQ');
    v+=(n&31)*2**shift;
    if(n&32){shift+=5;continue;}
    vals.push((v%2?-1:1)*Math.floor(v/2));v=0;shift=0;
   }
   if(shift||![1,4,5].includes(vals.length))fail('Invalid segment');
   gc+=vals[0];
   if(gc<0||gc<=prev)fail('Invalid generated order');
   prev=gc;
   if(vals.length===1)continue;
   src+=vals[1];ol+=vals[2];oc+=vals[3];if(vals.length===5)name+=vals[4];
   if(src<0||src>=map.sources.length||ol<0||oc<0||name<0||vals.length===5&&name>=(map.names??[]).length)
    fail('Invalid original coordinates');
   if(src===sourceIndex&&ol===line&&(column===undefined||oc===column)){
    if(++matched<=20)positions.push({lineNumber:row,columnNumber:gc,originalColumn:oc});
   }
  }
  if(sourceIndex<0)throw Object.assign(Error('Source path not found; provide exact map source'),{code:'SOURCE_MAP_SOURCE_ABSENT'});
  if(duplicateSource)throw Object.assign(Error('Multiple map paths normalize to the same source'),{code:'SOURCE_MAP_AMBIGUOUS'});
  if(!positions.length)throw Object.assign(Error('No matching original location on requested line'),{code:'SOURCE_MAP_LOCATION_ABSENT'});
  if(matched>20)throw Object.assign(Error('More than 20 generated sites'),{code:'SOURCE_MAP_SITE_LIMIT'});
  cache.set(key,positions);
  if(cache.size>8)cache.delete(cache.keys().next().value);
 }
 return {mapSha256:hash,mapBinding:match?'inline embedded':'script declares external map; caller supplied map content, compiler provenance unverified',declaredMapURL:match?'[inline data map]':url.slice(0,4096),scriptSha256:createHash('sha256').update(script).digest('hex'),positions:positions.map(p=>({...p})),coverage:'Exact zero-based original line; omitted column selects every mapped segment on that line, explicit column matches exactly. Map content does not prove executed behavior.'};
}
