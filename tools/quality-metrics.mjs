// Exact requested-record comparison; byte counts are explicitly not billed tokens.
import {performance} from 'node:perf_hooks';
import {isDeepStrictEqual} from 'node:util';
import {assertFiniteJSON} from './value-contracts.mjs';
export function compareAcquisition(expected,actual,{key,fields}={}){
 if(!Array.isArray(expected)||!Array.isArray(actual)||typeof key!=='string'||!Array.isArray(fields)||!fields.length)throw Error('Records, key and fields required');
 const index=rows=>{const map=new Map();for(const r of rows){if(!r||!Object.hasOwn(r,key)||r[key]===null||!['string','number','boolean'].includes(typeof r[key])||typeof r[key]==='number'&&!Number.isFinite(r[key])||typeof r[key]==='string'&&!r[key]||map.has(JSON.stringify(r[key])))throw Error('Invalid, missing or duplicate source key');map.set(JSON.stringify(r[key]),r);}return map;};
 for(const row of [...expected,...actual])for(const field of fields)if(row&&Object.hasOwn(row,field)&&row[field]!==undefined)assertFiniteJSON(row[field]);
 const want=index(expected),got=index(actual),missing=[],extra=[],changed=[],missingFields=[];
 for(const [id,row] of want){if(!got.has(id)){missing.push(row[key]);continue;}for(const field of fields){const actualRow=got.get(id);for(const [side,entry] of [['expected',row],['actual',actualRow]])if(!Object.hasOwn(entry,field)||entry[field]===undefined)missingFields.push({key:row[key],field,side,reason:Object.hasOwn(entry,field)?'undefined':'absent'});if(Object.hasOwn(row,field)&&row[field]!==undefined&&Object.hasOwn(actualRow,field)&&actualRow[field]!==undefined&&!isDeepStrictEqual(row[field],actualRow[field]))changed.push({key:row[key],field,expected:row[field],actual:got.get(id)[field]});}}
 for(const [id,row] of got)if(!want.has(id))extra.push(row[key]);
 return {equal:!missing.length&&!extra.length&&!changed.length&&!missingFields.length,expected:want.size,actual:got.size,missing,extra,changed,missingFields,scope:'Exact supplied records and requested fields, not unseen source completeness'};
}
export async function measureAcquisition(run,{calls,usage}={}){
 const start=performance.now(),before=Array.isArray(calls)?calls.length:0;
 const value=await run();
 return {value,measurement:{durationMs:performance.now()-start,toolCalls:Array.isArray(calls)?calls.length-before:null,resultJSONBytes:Buffer.byteLength(JSON.stringify(value)),usage:usage??null,billedTokens:usage?'provided by caller; not independently verified':'unknown',limits:'JSON bytes are a transport proxy; include all inference, schemas and repair rounds in billing comparisons'}};
}
