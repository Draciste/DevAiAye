import path from 'node:path';
import {mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {inspectData066} from './data-boundary066.mjs';
import {stableStringify} from './access-output.mjs';
import {writeArtifact,readArtifact} from './local-artifacts.mjs';
import {analyzeRetainedJSON050} from './result-query050.mjs';

const bound=v=>inspectData066(v,{maxBytes:100663296,maxNodes:300000,maxDepth:64});
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const fail=(code,message)=>Object.assign(Error(message),{code,dispatch:'not-attempted',effectUnknown:false});
function options(o,keys){bound(o);if(!object(o)||Object.keys(o).some(k=>!keys.includes(k)))throw fail('INPUT073_INVALID','Unknown or invalid options');}
function text(s,n=4096){return typeof s==='string'&&s.length>0&&s.length<=n;}
function at(value,p){if(!Array.isArray(p)||p.length>32||p.some(k=>!(typeof k==='string'&&k.length<=256||Number.isSafeInteger(k)&&k>=0)))throw fail('INPUT073_INVALID','Literal bounded path required');for(const k of p){if(!object(value)&&!Array.isArray(value)||!Object.hasOwn(value,k))return {found:false};value=value[k];}return {found:true,value};}
const equal=(a,b)=>stableStringify(a)===stableStringify(b);

// Actual supplied data checks and source-code hints deliberately have different evidence.
export async function auditConformance073(o={}){
 options(o,['samples','sources','includeRegistry']);const {samples=[],sources=[],includeRegistry=true}=o;
 if(!Array.isArray(samples)||samples.length>100||!Array.isArray(sources)||sources.length>10||typeof includeRegistry!=='boolean')throw fail('INPUT073_INVALID','Conformance bounds exceeded');
 const findings=[],checks=[],sampleIds=new Set();
 const add=(id,rule,details,method='exact supplied contract comparison')=>findings.push({id,rule,details,method,certainty:method.startsWith('heuristic')?'review-needed':'observed-mismatch'});
 for(const sample of samples){
  if(!object(sample)||!text(sample.id,128)||!Object.hasOwn(sample,'actual')||!Array.isArray(sample.expectations)||sample.expectations.length>100||Object.keys(sample).some(k=>!['id','actual','expectations','passedOptions','consumedOptions'].includes(k)))throw fail('INPUT073_INVALID','Invalid conformance sample');
  if(sampleIds.has(sample.id))throw fail('INPUT073_INVALID','Duplicate conformance sample ID');
  sampleIds.add(sample.id);
  let evaluatedFields=0;
  for(const e of sample.expectations){if(!object(e)||!Array.isArray(e.path)||Object.keys(e).some(k=>!['path','equals','required'].includes(k))||e.required!==undefined&&typeof e.required!=='boolean')throw fail('INPUT073_INVALID','Invalid conformance expectation');const value=at(sample.actual,e.path);if(value.found||e.required!==false||Object.hasOwn(e,'equals'))evaluatedFields++;if(!value.found&&(e.required!==false||Object.hasOwn(e,'equals')))add(sample.id,'missing-projected-field',{path:e.path});else if(value.found&&Object.hasOwn(e,'equals')&&!equal(value.value,e.equals))add(sample.id,'value-changed',{path:e.path,expected:e.equals,actual:value.value});}
  if(sample.passedOptions!==undefined||sample.consumedOptions!==undefined){if(!Array.isArray(sample.passedOptions)||!Array.isArray(sample.consumedOptions)||[...sample.passedOptions,...sample.consumedOptions].some(x=>!text(x,128)))throw fail('INPUT073_INVALID','Option names required');for(const name of sample.passedOptions)if(!sample.consumedOptions.includes(name))add(sample.id,'option-not-consumed',{option:name,scope:'caller-supplied execution observation; declaration alone is not proof'});}
  const evaluatedOptions=sample.passedOptions?.length??0;
  const evaluatedCount=evaluatedFields+evaluatedOptions;
  const state=findings.some(f=>f.id===sample.id)?'mismatch':evaluatedCount?'matched':'unverified';
  checks.push({id:sample.id,method:'supplied contract/data comparison',state,evaluatedFields,evaluatedOptions,evaluatedCount,
    scope:evaluatedFields?evaluatedOptions?'fields-and-options':'fields-only':evaluatedOptions?'options-only':'no-applicable-expectation'});
 }
 for(const s of sources){if(!object(s)||!text(s.name,256)||typeof s.text!=='string'||Buffer.byteLength(s.text)>262144||Object.keys(s).some(k=>!['name','text'].includes(k)))throw fail('INPUT073_INVALID','Bounded source text required');const patterns=[['possible-silent-clamp',/Math\.(?:min|max)\s*\(/g],['possible-empty-error-fallback',/catch\b[^\n]{0,200}\breturn\s*(?:\[\]|\{\}|null)/g],['possible-zero-fallback',/\|\|\s*(?:0|false)\b/g]];for(const [rule,re]of patterns){let count=0;for(const m of s.text.matchAll(re)){if(count++>=20)break;add(s.name,rule,{offset:m.index,line:s.text.slice(0,m.index).split('\n').length},'heuristic bounded source pattern; legitimate uses and false negatives exist');}}
 }
 let registry={state:'not-requested'};
 if(includeRegistry){const [{developerRegistry},{BrowserAccess},{describeParityContract}]=await Promise.all([import('./developer-features.mjs'),import('./browser-access.mjs'),import('./parity-contract.mjs')]);const names=Object.keys(developerRegistry);for(const name of names){const row=developerRegistry[name];if(typeof BrowserAccess.prototype[name]!=='function')add(name,'missing-library-implementation',{registered:true});if(row.inputSchema){try{const c=describeParityContract('browser.'+name);if(!equal(c.inputSchema,row.inputSchema))add(name,'schema-surface-mismatch',{});}catch{add(name,'missing-typed-contract',{});}}}registry={state:'inspected',registered:names.length,scope:'Actual current registration, prototype presence and two projections of declared schema; actual method option consumption and browser behavior require independent tests.'};}
 return {kind:'conformance-audit073',registry,checks,findings,evaluatedCount:checks.reduce((n,c)=>n+c.evaluatedCount,0),
   matchedSuppliedContracts:checks.some(c=>c.state==='mismatch')?false:
    checks.length&&checks.every(c=>c.state==='matched')?true:null,heuristics:{method:'bounded lexical hints only',mayBeInaccurate:true},coverage:{samples:samples.length,sources:sources.length,runtimeBrowser:'not-exercised'},action:'No browser operation, source modification or repair was performed. Findings are on-demand diagnostics, not automatic policy gates.'};
}

function qualityCheck(q){if(!object(q)||!['observed','derived','estimated','heuristic'].includes(q.kind)||!text(q.method,2048)||!text(q.scope,4096)||!Array.isArray(q.limits)||q.limits.length>30||q.limits.some(x=>!text(x,2048))||Object.keys(q).some(k=>!['kind','method','scope','limits','uncertainty'].includes(k))||q.uncertainty!==undefined&&!text(q.uncertainty,4096)||['estimated','heuristic'].includes(q.kind)&&!text(q.uncertainty,4096))throw fail('HANDOFF073_INVALID','Quality method/scope/limits required; heuristics and estimates also require uncertainty disclosure');}
export async function saveEvidenceHandoff073(o){
 options(o,['directory','id','value','source','identity','quality','capturedAtUTC','maxBytes']);
 const {directory,id,value,source,identity,quality,capturedAtUTC=new Date().toISOString(),maxBytes=16777216}=o;
 if(!path.isAbsolute(directory??'')||!text(id,128)||!text(source)||!object(identity)||!Object.hasOwn(o,'value')||!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>100663296)throw fail('HANDOFF073_INVALID','Absolute directory, bounded ID/source/identity/value and byte limit required');qualityCheck(quality);
 const binding={kind:'evidence-handoff073',id,source,identity},name=createHash('sha256').update(stableStringify(binding)).digest('hex');
 const metadata={kind:'derived',source,method:quality.method,fidelity:'Serialized supplied JSON retained without field selection; original transport bytes and metadata authenticity not established.',identity:binding,schema:{version:1,record:'value'},query:{quality},capturedAt:capturedAtUTC,transformations:['JSON serialization into explicit retained handoff artifact']};
 // Validate source data and all metadata before creating any filesystem entry.
 if(typeof capturedAtUTC!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(capturedAtUTC)||!Number.isFinite(Date.parse(capturedAtUTC))||new Date(capturedAtUTC).toISOString()!==capturedAtUTC)throw fail('HANDOFF073_INVALID','Canonical UTC timestamp required');
 stableStringify(value);bound({value,metadata});if(Buffer.byteLength(JSON.stringify([{value}]))>maxBytes)throw fail('HANDOFF073_LIMIT','Value exceeds handoff budget');
 await mkdir(directory,{recursive:true,mode:0o700});
 const saved=await writeArtifact({path:path.join(directory,name+'.json'),format:'json',records:[{value}],metadata,maxBytes});
 return {kind:'saved-evidence-handoff073',...saved,quality,sourceAuthority:'Caller-supplied provenance; file digest verifies retained bytes, not browser/server truth.',next:'loadEvidenceHandoff073 with path and expectedIdentity/expectedSource; no browser recollection required.'};
}
export async function loadEvidenceHandoff073(o){
 options(o,['path','expectedIdentity','expectedSource','nowUTC','maxAgeMs','maxBytes','includeValue','query']);
 const {path:filename,expectedIdentity,expectedSource,nowUTC=new Date().toISOString(),maxAgeMs=86400000,maxBytes=16777216,includeValue=false,query}=o;
 if(!path.isAbsolute(filename??'')||!object(expectedIdentity)||!text(expectedSource)||typeof includeValue!=='boolean'||!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>100663296||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<0)throw fail('HANDOFF073_INVALID','Expected source/identity and bounded explicit file required');
 const data=await readArtifact({path:filename,maxBytes,now:nowUTC,maxAgeMs});
 const m=data.manifest.metadata,b=m.identity;
 if(b.kind!=='evidence-handoff073'||b.source!==expectedSource||!equal(b.identity,expectedIdentity)||data.records.length!==1||!Object.hasOwn(data.records[0],'value'))throw fail('HANDOFF073_MISMATCH','Handoff source/identity/shape mismatch');qualityCheck(m.query.quality);
 const value=data.records[0].value;bound(value);
 const analysis=analyzeRetainedJSON050(JSON.stringify(value),query,{maxBytes});
 return {kind:'retained-evidence-handoff073',source:expectedSource,identity:expectedIdentity,capturedAtUTC:m.capturedAt,quality:m.query.quality,integrity:{sha256:data.manifest.sha256,representation:data.manifest.storageRepresentation},shape:analysis.shape,...(query===undefined?{}:{selection:analysis.selection}),...(includeValue?{value}:{}),coverage:{valueReturned:includeValue,source:'bounded file bytes checked against manifest digest and metadata at read time',browserCurrentState:'not-observed'},meaning:'Recovered retained evidence, not a new browser observation. Quality metadata is caller-supplied; estimates and heuristics remain qualified.'};
}

const any={};const obj=properties=>({type:'object',properties,additionalProperties:false});
export const workflows073OfflineSchemas={
 auditConformance073:obj({includeRegistry:{type:'boolean'},samples:{type:'array',maxItems:100,items:any},sources:{type:'array',maxItems:10,items:any}}),
 saveEvidenceHandoff073:{...obj({directory:{type:'string'},id:{type:'string'},value:any,source:{type:'string'},identity:{type:'object'},quality:{type:'object'},capturedAtUTC:{type:'string'},maxBytes:{type:'integer'}}),required:['directory','id','value','source','identity','quality']},
 loadEvidenceHandoff073:{...obj({path:{type:'string'},expectedIdentity:{type:'object'},expectedSource:{type:'string'},nowUTC:{type:'string'},maxAgeMs:{type:'integer'},maxBytes:{type:'integer'},includeValue:{type:'boolean'},query:{type:'object'}}),required:['path','expectedIdentity','expectedSource']}
};
export const workflows073OfflineDispatch={auditConformance073,saveEvidenceHandoff073,loadEvidenceHandoff073};
