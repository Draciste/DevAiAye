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
export function sourceMapDirective(script){
 let url;
 const {tokenizer}=require('acorn');
 try{
  const tokens=tokenizer(script,{ecmaVersion:'latest',sourceType:'module',onComment:(_block,text)=>{
   const declared=/^\s*[@#]\s*sourceMappingURL\s*=\s*(\S+)\s*$/.exec(text);
   if(declared)url=declared[1];
  }});
  while(tokens.getToken().type.label!=='eof'){}
 }catch{fail('JavaScript could not be lexed for a source map directive');}
 return url;
}
export function inlineMappedLocations061(script,{source,line,column,map: suppliedMap}={}){
 if(typeof script!=='string'||script.length>10000000||typeof source!=='string'||!source||source.length>2048||!Number.isSafeInteger(line)||line<0||column!==undefined&&(!Number.isSafeInteger(column)||column<0))throw Error('Invalid source map request');
 const url=sourceMapDirective(script);
if(!url)throw Object.assign(Error('Script has no declared source map'),{code:'SOURCE_MAP_ABSENT'});
 const match=/^data:application\/json(?:;charset=utf-8)?;base64,([A-Za-z0-9+/]+={0,2})$/i.exec(url);
 if(!match&&suppliedMap===undefined)throw Object.assign(Error('External declared map requires caller-supplied map'),{code:'SOURCE_MAP_UNBOUND'});
 if(match&&match[1].length>Math.ceil(5*1024*1024/3)*4)fail('Oversized inline map');
 const bytes=match?Buffer.from(match[1],'base64'):Buffer.from(stringifyData066(suppliedMap,{maxBytes:5*1024*1024,phase:'artifact'}));if(bytes.length>5*1024*1024||match&&bytes.toString('base64')!==match[1])fail('Invalid or oversized inline map');const hash=createHash('sha256').update(bytes).digest('hex');let parsed=cache.get(hash);
 if(!parsed){let map;try{map=parseJSON066(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxBytes:5*1024*1024,phase:'artifact'});}catch{fail('Invalid map JSON or UTF-8');}
 if(!map||map.version!==3||map.sections!==undefined||!Array.isArray(map.sources)||map.sources.length>100000||map.sources.some(s=>typeof s!=='string'||s.length>2048)||!Array.isArray(map.names??[])||(map.names??[]).some(s=>typeof s!=='string')||typeof map.mappings!=='string'||map.mappings.length>5000000||map.sourceRoot!==undefined&&typeof map.sourceRoot!=='string')fail('Unsupported or malformed map');
 let src=0,ol=0,oc=0,name=0,count=0;for(const row of map.mappings.split(';')){let gc=0,prev=-1;if(!row)continue;for(const part of row.split(',')){if(!part)fail('Empty mapping segment');if(++count>500000)fail('Segment limit');let vals=[],v=0,shift=0;for(const c of part){const n=alphabet.indexOf(c);if(n<0||shift>30)fail('Invalid VLQ');v+=(n&31)*2**shift;if(n&32){shift+=5;continue;}vals.push((v%2?-1:1)*Math.floor(v/2));v=0;shift=0;}if(shift||![1,4,5].includes(vals.length))fail('Invalid segment');gc+=vals[0];if(gc<0||gc<=prev)fail('Invalid generated order');prev=gc;if(vals.length>1){src+=vals[1];ol+=vals[2];oc+=vals[3];if(vals.length===5)name+=vals[4];if(src<0||src>=map.sources.length||ol<0||oc<0||name<0||vals.length===5&&name>=(map.names??[]).length)fail('Invalid original coordinates');}}}
 const {TraceMap,eachMapping}=require('@jridgewell/trace-mapping');const trace=new TraceMap(map);const mappings=[];eachMapping(trace,m=>{if(m.source!==null)mappings.push(m);});parsed={map,mappings};cache.set(hash,parsed);if(cache.size>8)cache.delete(cache.keys().next().value);
 }
 const indexes=parsed.map.sources.flatMap((s,i)=>s===source?[i]:[]);if(indexes.length!==1)throw Object.assign(Error(indexes.length?'Duplicate source path in map':'Source path not found; provide exact map source'),{code:indexes.length?'SOURCE_MAP_AMBIGUOUS':'SOURCE_MAP_SOURCE_ABSENT'});
 // Resolve through eachMapping rather than nearest-neighbour fallback: only exact
 // original positions are accepted, avoiding silently selecting another statement.
 const {TraceMap}=require('@jridgewell/trace-mapping');const resolvedSources=new TraceMap(parsed.map).resolvedSources;const resolved=resolvedSources[indexes[0]];if(resolvedSources.filter(s=>s===resolved).length!==1)throw Object.assign(Error('Multiple map paths normalize to the same source'),{code:'SOURCE_MAP_AMBIGUOUS'});const positions=parsed.mappings.filter(m=>m.source===resolved&&m.originalLine===line+1&&(column===undefined||m.originalColumn===column)).map(m=>({lineNumber:m.generatedLine-1,columnNumber:m.generatedColumn,originalColumn:m.originalColumn}));
 if(!positions.length)throw Object.assign(Error('No matching original location on requested line'),{code:'SOURCE_MAP_LOCATION_ABSENT'});if(positions.length>20)throw Object.assign(Error('More than 20 generated sites'),{code:'SOURCE_MAP_SITE_LIMIT'});
 return {mapSha256:hash,mapBinding:match?'inline embedded':'script declares external map; caller supplied map content, compiler provenance unverified',declaredMapURL:match?'[inline data map]':url.slice(0,4096),scriptSha256:createHash('sha256').update(script).digest('hex'),positions,coverage:'Exact zero-based original line; omitted column selects every mapped segment on that line, explicit column matches exactly. Map content does not prove executed behavior.'};
}
