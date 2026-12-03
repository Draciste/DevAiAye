import {parseJSON066,inspectData066} from './data-boundary066.mjs';
import {readableLocalOutputPath,readLocalRegularFile} from './read061-diagnostic.mjs';
import {open, unlink, lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
const hash=b=>createHash('sha256').update(b).digest('hex');
const stable=x=>JSON.stringify(x,(_k,v)=>v && typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0)):v);
const object=x=>x && typeof x==='object'&&!Array.isArray(x);
// Accept only canonical UTC timestamps with seconds or three millisecond digits.
const validTimestamp=x=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(x)) return false;const n=Date.parse(x);return Number.isFinite(n)&&new Date(n).toISOString()===(x.includes('.')?x:x.replace('Z','.000Z'));};
function metadataCheck(m) {
 if(!object(m)||!['original','derived'].includes(m.kind)||typeof m.source!=='string'||!m.source||typeof m.method!=='string'||!m.method||typeof m.fidelity!=='string'||!m.fidelity||!object(m.identity)||!object(m.schema)||!object(m.query)||!validTimestamp(m.capturedAt)||!Array.isArray(m.transformations)||!m.transformations.every(x=>typeof x==='string')|| (m.kind==='original' && m.transformations.length)) throw new TypeError('invalid artifact metadata');
}
function checkRecords(rows) {if(!Array.isArray(rows)||!rows.every(object)) throw new TypeError('records must be an array of objects');}
const spreadsheetMarker=value=>/^[\t\r\n]/.test(value)||/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(value);
function validateCsv(rows,fields){
 if(!Array.isArray(fields)||!fields.length||!fields.every(x=>typeof x==='string'&&x)||new Set(fields).size!==fields.length) throw new TypeError('CSV fields required');
 const keys=new Set(fields);
 for(const row of rows){
  if(Object.keys(row).some(k=>!keys.has(k))||fields.some(k=>!Object.hasOwn(row,k)))throw new TypeError('CSV row differs from fields');
  if(fields.some(field=>typeof row[field]!=='string'))throw new TypeError('CSV values must be strings');
 }
}
function csvEncode(rows,fields){
 const cell=value=>'"'+value.replaceAll('"','""')+'"';
 return [fields.map(cell).join(','),...rows.map(r=>fields.map(f=>cell(r[f])).join(','))].join('\r\n')+'\r\n';
}
function csvDecode(text, expectedFields) {
 const lines=[]; let row=[],s='',quoted=false,closed=false;
 for(let i=0;i<text.length;i++){const c=text[i]; if(quoted){if(c==='"'){if(text[i+1]==='"'){s+='"';i++;}else{quoted=false;closed=true;}}else s+=c;}else if(c==='"'&&!s&&!closed) quoted=true; else if(c===','){row.push(s);s='';closed=false;} else if(c==='\n'){row.push(s);lines.push(row);row=[];s='';closed=false;} else if(c==='\r'&&text[i+1]==='\n'){} else if(closed) throw new Error('invalid CSV'); else s+=c; }
 if(quoted||s||row.length) throw new Error('invalid CSV termination'); const fields=lines.shift(); if(!fields||!fields.length||new Set(fields).size!==fields.length||fields.some(x=>!x)) throw new Error('invalid CSV header');
 if(!Array.isArray(expectedFields)||fields.length!==expectedFields.length||fields.some((field,index)=>field!==expectedFields[index]))throw Error('CSV header differs from manifest fields');
 return lines.map(r=>{if(r.length!==fields.length) throw new Error('invalid CSV row'); return Object.fromEntries(fields.map((f,i)=>[f,r[i]]));});
}
export async function writeArtifact({path,format,records,metadata,fields,maxBytes,spreadsheetSafe}) {
 if(typeof path!=='string'||!path||!Number.isSafeInteger(maxBytes)||maxBytes<1||!['json','ndjson','csv'].includes(format)) throw new TypeError('invalid write options'); checkRecords(records);metadataCheck(metadata);inspectData066(records,{maxBytes,maxNodes:200000,phase:'output'});inspectData066(metadata,{maxBytes,maxNodes:200000,phase:'output'});
 if(spreadsheetSafe!==undefined&&typeof spreadsheetSafe!=='boolean'||spreadsheetSafe===true&&(format!=='csv'||metadata.kind!=='derived'))
  throw new TypeError('spreadsheetSafe requires derived CSV');
 let csvInterpretation;
 if(format==='csv'){
  validateCsv(records,fields);
  const formulaLike=fields.some(spreadsheetMarker)||records.some(row=>fields.some(field=>spreadsheetMarker(row[field])));
  const protect=spreadsheetSafe??metadata.kind==='derived';
  if(formulaLike&&!protect&&spreadsheetSafe!==false)
   throw Object.assign(Error('Exact CSV contains spreadsheet-sensitive fields. Select spreadsheetSafe:false explicitly for exact data, or export derived CSV.'),{code:'WARNING_ACK_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
  csvInterpretation={mode:protect?'spreadsheet-oriented':'exact-data',formulaLike,
   meaning:protect?'Formula-like cells are prefixed. Spreadsheet import and re-save behavior varies.':'CSV preserves cell values. Use a text or programmatic reader for untrusted data.'};
  if(protect&&formulaLike){const safe=value=>spreadsheetMarker(value)?"'"+value:value;
   const originalFields=fields;fields=originalFields.map(safe);
   if(new Set(fields).size!==fields.length)throw Error('spreadsheetSafe field collision');
   records=records.map(row=>Object.fromEntries(originalFields.map((field,i)=>[fields[i],safe(row[field])])));
   metadata={...metadata,transformations:[...metadata.transformations,'spreadsheetSafe: prefix formula-like headers and values with apostrophe; application behavior varies']};
  }
 }
 const content=format==='json'?JSON.stringify(records):format==='ndjson'?records.map(x=>JSON.stringify(x)).join('\n')+(records.length?'\n':''):csvEncode(records,fields);
 const bytes=Buffer.from(content,'utf8');if(bytes.length>maxBytes) throw new Error('artifact exceeds maxBytes');
 const manifest={version:1,format,storageRepresentation:'serialized-records; not original source bytes',bytes:bytes.length,sha256:hash(bytes),recordCount:records.length,metadata,...(format==='csv'?{fields,csvInterpretation}: {})};const mb=Buffer.from(JSON.stringify(manifest,null,2),'utf8');if(mb.length>maxBytes) throw new Error('manifest exceeds maxBytes');
 path=await readableLocalOutputPath(path);
 const mp=path+'.manifest.json';let a,b,identityA,identityB;
 const cleanup=async (name,identity)=>{if(!identity || !identity.ino) return;try {const current=await lstat(name);if(current.isFile() && current.ino===identity.ino && current.dev===identity.dev) await unlink(name);}catch{}};
 try {a=await open(path,'wx',0o600);identityA=await a.stat();b=await open(mp,'wx',0o600);identityB=await b.stat();await a.writeFile(bytes);await b.writeFile(mb);await a.close();a=null;await b.close();b=null;} catch(e){await a?.close();await b?.close();await cleanup(path,identityA);await cleanup(mp,identityB);throw e;}
 return {path:resolve(path),manifestPath:resolve(mp),manifest};
}
export async function readArtifact({path,maxBytes,expected,now,maxAgeMs}) {
 if(typeof path!=='string'||!path||!Number.isSafeInteger(maxBytes)||maxBytes<1) throw new TypeError('explicit path and positive maxBytes required');
 const mb=await readLocalRegularFile(path+'.manifest.json',maxBytes);const manifest=parseJSON066(new TextDecoder('utf-8',{fatal:true}).decode(mb),{maxBytes,phase:'artifact'});if(!object(manifest)||manifest.version!==1||!['json','ndjson','csv'].includes(manifest.format)||!Number.isSafeInteger(manifest.bytes)||!Number.isSafeInteger(manifest.recordCount)||typeof manifest.sha256!=='string') throw new Error('invalid manifest');metadataCheck(manifest.metadata);
 if(expected!==undefined){inspectData066(expected,{maxBytes,maxNodes:200000,phase:'input'});const allowed=new Set(['identity','schema','query','fidelity','kind','source','method','capturedAt','transformations']);if(!object(expected)||Object.keys(expected).some(k=>!allowed.has(k)))throw new TypeError('Invalid or unsupported artifact expectation');for(const k of Object.keys(expected)) if(stable(expected[k])!==stable(manifest.metadata[k])) throw new Error('artifact mismatch: '+k);}
 if(maxAgeMs!==undefined){if(!Number.isFinite(maxAgeMs)||maxAgeMs<0||!validTimestamp(now)) throw new TypeError('freshness requires now and maxAgeMs');const age=Date.parse(now)-Date.parse(manifest.metadata.capturedAt);if(age<0||age>maxAgeMs) throw new Error('artifact stale or future dated');}
 const data=await readLocalRegularFile(path,maxBytes);if(data.length!==manifest.bytes||hash(data)!==manifest.sha256) throw new Error('artifact integrity mismatch'); const text=new TextDecoder('utf-8',{fatal:true}).decode(data);let records;if(manifest.format==='json') records=parseJSON066(text,{maxBytes,phase:'artifact'});else if(manifest.format==='ndjson') records=text?text.trimEnd().split('\n').map(line=>parseJSON066(line,{maxBytes,phase:'artifact'})):[];else records=csvDecode(text,manifest.fields);checkRecords(records);if(records.length!==manifest.recordCount) throw new Error('record count mismatch');return {manifest,records};
}
function artifactInterpretation(artifact){
 const manifest=artifact.manifest;
 if(!manifest)return undefined;
 return {format:manifest.format,representation:manifest.storageRepresentation??'stored-records',
  transformations:manifest.metadata?.transformations??[],...(manifest.format==='csv'?{csvInterpretation:manifest.csvInterpretation??{mode:'unreported'}}:{})};
}
export function queryArtifact(artifact,{where={},fields,offset=0,limit=100}={}) {
 if(!object(artifact)||!Array.isArray(artifact.records)||!object(where)||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<0||limit>10000|| (fields!==undefined&&(!Array.isArray(fields)||!fields.every(x=>typeof x==='string')||new Set(fields).size!==fields.length))) throw new TypeError('invalid query');
 const matches=artifact.records.filter(r=>Object.entries(where).every(([k,v])=>Object.hasOwn(r,k)&&stable(r[k])===stable(v)));const selected=matches.slice(offset,offset+limit).map(r=>fields?Object.fromEntries(fields.filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]])):structuredClone(r));return {records:selected,total:matches.length,offset,limit,hasMore:offset+selected.length<matches.length,...(artifact.manifest?{interpretation:artifactInterpretation(artifact),matchBasis:'stored-values'}:{})};
}
export function diffArtifacts(before,after,{key,includeMoves=false}={}) {
 if(typeof includeMoves!=='boolean') throw new TypeError('invalid includeMoves');
 if(typeof key!=='string'||!key||!object(before)||!object(after)||!object(before.manifest?.metadata)||!object(after.manifest?.metadata)) throw new TypeError('invalid diff');
 for(const k of ['identity','schema','query']) if(stable(before.manifest.metadata[k])!==stable(after.manifest.metadata[k])) throw new Error('artifact mismatch: '+k);
 const index=rows=>{checkRecords(rows);const map=new Map();rows.forEach((r,i)=>{const v=r[key];if(!['string','number'].includes(typeof v)|| (typeof v==='number'&&!Number.isFinite(v))) throw new Error('missing or invalid key');const k=stable(v);if(map.has(k)) throw new Error('duplicate key');map.set(k,{row:r,index:i});});return map;};
 const a=index(before.records),b=index(after.records), added=[],removed=[],changed=[],moved=[];let moveCount=0;
 for(const [k,v] of a){const n=b.get(k);if(!n) removed.push({key:v.row[key],index:v.index,row:v.row});else {if(stable(v.row)!==stable(n.row)) changed.push({key:v.row[key],before:v.row,after:n.row});if(v.index!==n.index) {moveCount++;if(includeMoves) moved.push({key:v.row[key],from:v.index,to:n.index});}}}
 for(const [k,v] of b) if(!a.has(k)) added.push({key:v.row[key],index:v.index,row:v.row});return {added,removed,changed,moveCount,orderChanged:moveCount>0,comparisonBasis:'stored-values',interpretation:{before:artifactInterpretation(before),after:artifactInterpretation(after)},...(includeMoves?{moved}:{})};
}

