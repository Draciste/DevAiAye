import {createHash} from 'node:crypto';
import {readBounded061} from '../read061-diagnostic.mjs';

const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const integer = (x, min, max, name) => {if (!Number.isSafeInteger(x) || x < min || x > max) throw Error(`Invalid ${name}`); return x;};
const clip = (x, n) => typeof x === 'string' ? x.slice(0,n) : null;
const number = x => typeof x === 'number' && Number.isFinite(x) ? x : null;
const project = (x,n,depth=0) => {
 if (typeof x === 'string') return clip(x,n);
 if (typeof x === 'number') return number(x);
 if (typeof x === 'boolean' || x === null) return x;
 if (depth>=4) return '[depth limit]';
 if (Array.isArray(x)) return x.slice(0,20).map(v=>project(v,n,depth+1));
 if (obj(x)) return Object.fromEntries(Object.entries(x).slice(0,40).map(([k,v])=>[clip(k,100),project(v,n,depth+1)]));
 return null;
};
const warnings = (x,n) => Array.isArray(x) ? x.slice(0,20).map(v=>project(v,n)) : [];
const evidenceItem = (x,n) => {
 if (!obj(x)) return project(x,n);
 const out = {};
 for (const k of ['type','url','source','sourceLocation','node','selector','snippet','nodeLabel','explanation','label','text','description','value','wastedMs','wastedBytes','items','headings','subItems','statistics']) if (Object.hasOwn(x,k)) out[k]=project(x[k],n);
 return out;
};
function state(a) {const m=a?.scoreDisplayMode;if(['error','manual','informative','notApplicable'].includes(m))return m;const v=number(a?.score);if((m==='numeric'||m==='metricSavings')&&v!==null&&v>=0&&v<=1)return 'scored';if(m==='binary'&&v===1)return 'pass';if(m==='binary'&&v===0)return 'fail';return 'unknown';}
const priority={error:0,unknown:1,manual:2,fail:3,informative:4,scored:5,notApplicable:6,pass:7};
function audit(id,a,n,offset=0,limit=3) {
 a=obj(a)?a:{}; const items=Array.isArray(a.details?.items)?a.details.items:[];
 return {id:clip(id,200),title:clip(a.title,n),description:clip(a.description,n),explanation:clip(a.explanation,n),numericValue:number(a.numericValue),numericUnit:clip(a.numericUnit,n),state:state(a),score:number(a.score),scoreDisplayMode:clip(a.scoreDisplayMode,80),displayValue:clip(a.displayValue,n),errorMessage:clip(a.errorMessage,n),warnings:warnings(a.warnings,n),evidence:{total:items.length,offset,items:items.slice(offset,offset+limit).map(x=>evidenceItem(x,n)),truncated:offset+limit<items.length}};
}
function checkLhr(lhr) {if(!obj(lhr)||!obj(lhr.audits)) throw Error('Invalid Lighthouse result: audits object required');}
export function legacyLighthouseSummary064(lhr){
 checkLhr(lhr);const issues=Object.entries(lhr.audits).filter(([,a])=>typeof a?.score==='number'&&a.score<0.9);
 return {scores:Object.fromEntries(Object.entries(lhr.categories??{}).map(([id,c])=>[id,c.score])),issues:issues.slice(0,100).map(([id,a])=>({id,score:a.score,scoreDisplayMode:a.scoreDisplayMode})),runtimeError:!!lhr.runtimeError,legacyIssueCoverage:{total:issues.length,returned:Math.min(100,issues.length),truncated:issues.length>100}};
}
function target(lhr){const mode=lhr.gatherMode??lhr.configSettings?.gatherMode;const choices=(mode==='snapshot'||mode==='timespan')?[['finalDisplayedUrl',lhr.finalDisplayedUrl],['finalUrl',lhr.finalUrl],['devaiaye.selectedPageURL',lhr.devaiaye?.selectedPageURL],['requestedUrl',lhr.requestedUrl]]:[['requestedUrl',lhr.requestedUrl],['devaiaye.selectedPageURL',lhr.devaiaye?.selectedPageURL],['finalDisplayedUrl',lhr.finalDisplayedUrl],['finalUrl',lhr.finalUrl]];for(const [source,value] of choices)if(typeof value==='string'&&value)return {source,value};return {source:null,value:null};}
function provenance(lhr,n) {return {target:{source:target(lhr).source,value:clip(target(lhr).value,n)},lighthouseVersion:clip(lhr.lighthouseVersion,n),requestedUrl:clip(lhr.requestedUrl,n),finalUrl:clip(lhr.finalDisplayedUrl??lhr.finalUrl,n),mode:clip(lhr.gatherMode??lhr.configSettings?.gatherMode,n),settings:obj(lhr.configSettings)?project(lhr.configSettings,n):null,environment:obj(lhr.environment)?project(lhr.environment,n):null,userAgent:clip(lhr.userAgent,n),fetchTime:clip(lhr.fetchTime,n),devaiaye:obj(lhr.devaiaye)?{...project(lhr.devaiaye,n),...(obj(lhr.devaiaye.provider?.gpu)?{provider:{...project(lhr.devaiaye.provider,n),gpu:{...project(lhr.devaiaye.provider.gpu,n),summaryDeviceProjection:{sourceReturnedDevices:Array.isArray(lhr.devaiaye.provider.gpu.devices)?lhr.devaiaye.provider.gpu.devices.length:null,returnedDevices:Array.isArray(lhr.devaiaye.provider.gpu.devices)?Math.min(8,lhr.devaiaye.provider.gpu.devices.length):0,truncated:Array.isArray(lhr.devaiaye.provider.gpu.devices)&&lhr.devaiaye.provider.gpu.devices.length>8,full:'Original report artifact; query a selected device path or inspect the explicit original.'},devices:Array.isArray(lhr.devaiaye.provider.gpu.devices)?lhr.devaiaye.provider.gpu.devices.slice(0,8).map(d=>project(d,n)):[]}}}:{})}:null};}
export function summarizeLighthouse064(lhr,{maxAudits=30,maxText=500}={}) {
 checkLhr(lhr);integer(maxAudits,0,200,'maxAudits');integer(maxText,1,4000,'maxText');
 const entries=Object.entries(lhr.audits), counts=Object.create(null);const ordered=[...entries].sort((a,b)=>priority[state(a[1])]-priority[state(b[1])]);const categories=Object.entries(obj(lhr.categories)?lhr.categories:{});const boundedCategories=Object.fromEntries(categories.slice(0,30).map(([id,c])=>[clip(id,200),{score:number(c?.score),title:clip(c?.title,maxText),scoreDisplayMode:clip(c?.scoreDisplayMode,80)}]));
 for(const [,a] of entries){const mode=typeof a?.scoreDisplayMode==='string'?a.scoreDisplayMode:'unknown';counts[mode]=(counts[mode]||0)+1;}
 return {kind:'lighthouse-summary-064',provenance:provenance(lhr,maxText),runtimeError:lhr.runtimeError==null?null:project(lhr.runtimeError,maxText),warnings:warnings(lhr.runWarnings,maxText),categories:boundedCategories,auditCounts:{total:entries.length,byScoreDisplayMode:counts},coverage:{total:entries.length,returned:Math.min(entries.length,maxAudits),truncated:entries.length>maxAudits,warningCount:Array.isArray(lhr.runWarnings)?lhr.runWarnings.length:0,warningLimit:20,maxText,evidenceLimitPerAudit:3,categoriesTotal:categories.length,categoriesReturned:Math.min(categories.length,30),categoriesTruncated:categories.length>30,ordering:'error, unknown, manual, binary fail, informative, scored, notApplicable, binary pass; scores do not certify overall success',projection:'Text, nested data and warnings are bounded; consult the local source artifact for full data.'},audits:ordered.slice(0,maxAudits).map(([id,a])=>audit(id,a,maxText))};
}
const maxBytesSchema={type:'integer',minimum:1,maximum:33554432,default:8388608};
export const lighthouseQuerySchema064={type:'object',additionalProperties:false,required:['file','acknowledgeCost'],properties:{file:{type:'string',minLength:1,maxLength:4096},auditId:{type:'string',minLength:1,maxLength:200},nodeIndex:{type:'integer',minimum:0,maximum:1000000},stepIndex:{type:'integer',minimum:0,maximum:1000},offset:{type:'integer',minimum:0,maximum:1000000},limit:{type:'integer',minimum:1,maximum:100,default:20},maxBytes:maxBytesSchema,acknowledgeCost:{const:true}}};
export const lighthouseCompareSchema064={type:'object',additionalProperties:false,required:['files','acknowledgeCost'],properties:{files:{type:'array',minItems:2,maxItems:20,items:{type:'string',minLength:1,maxLength:4096}},metrics:{type:'array',minItems:1,maxItems:30,items:{type:'string',minLength:1,maxLength:200}},budgets:{type:'object',maxProperties:30,additionalProperties:{type:'object',additionalProperties:false,required:['maximum','unit'],properties:{maximum:{type:'number'},unit:{type:'string',minLength:1,maxLength:80}}}},stepIndex:{type:'integer',minimum:0,maximum:1000},maxBytes:maxBytesSchema,acknowledgeCost:{const:true}}};
function validateFile(f) {if(typeof f!=='string'||!f.length||f.length>4096||f.includes('\0'))throw Error('Invalid file');}
async function load(file,maxBytes) {validateFile(file); const b=await readBounded061(file,maxBytes);let x;try{x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));}catch{throw Error('Invalid UTF-8 or JSON');}return x;}
function select(x,index) {if(Array.isArray(x?.steps)){if(index===undefined)throw Error('stepIndex required for flow result');integer(index,0,1000,'stepIndex');if(!obj(x.steps[index]?.lhr))throw Error('Flow step or LHR unavailable');const step=x.steps[index],metadata={...(obj(x.devaiaye)?x.devaiaye:{}),...(obj(step.lhr.devaiaye)?step.lhr.devaiaye:{}),...(obj(step.devaiaye)?step.devaiaye:{})};return {...step.lhr,...(Object.keys(metadata).length?{devaiaye:metadata}:{})};}if(index!==undefined)throw Error('stepIndex only applies to flow results');if(obj(x?.lhr)){const metadata={...(obj(x.devaiaye)?x.devaiaye:{}),...(obj(x.lhr.devaiaye)?x.lhr.devaiaye:{})};return {...x.lhr,...(Object.keys(metadata).length?{devaiaye:metadata}:{})};}return x;}
function options(o,allowed){if(!obj(o)||Object.keys(o).some(k=>!allowed.includes(k)))throw Error('Invalid options');if(o.acknowledgeCost!==true)throw Error('acknowledgeCost:true required');integer(o.maxBytes??8388608,1,33554432,'maxBytes');}
export async function queryLighthouseResult064(o) {
 options(o,['file','auditId','nodeIndex','stepIndex','offset','limit','maxBytes','acknowledgeCost']);const {file,auditId,nodeIndex,stepIndex,offset=0,limit=20,maxBytes=8388608}=o;integer(offset,0,1000000,'offset');integer(limit,1,100,'limit');if(auditId!==undefined&&(typeof auditId!=='string'||!auditId.length||auditId.length>200))throw Error('Invalid auditId');if(nodeIndex!==undefined){integer(nodeIndex,0,1000000,'nodeIndex');if(auditId===undefined)throw Error('nodeIndex requires auditId');}
 const lhr=select(await load(file,maxBytes),stepIndex);checkLhr(lhr);const summary=summarizeLighthouse064(lhr,{maxAudits:0});
 if(auditId!==undefined){if(!Object.hasOwn(lhr.audits,auditId))return {...summary,query:{auditId,state:'not_found'}};const a=lhr.audits[auditId],items=Array.isArray(a?.details?.items)?a.details.items:[];if(nodeIndex!==undefined)return {...summary,query:{auditId,nodeIndex,state:nodeIndex<items.length?'found':'not_found',item:nodeIndex<items.length?evidenceItem(items[nodeIndex],500):null}};return {...summary,query:{auditId,state:'found',audit:audit(auditId,a,500,offset,limit)}};}
 const entries=Object.entries(lhr.audits);return {...summary,query:{offset,limit,total:entries.length,truncated:offset+limit<entries.length,audits:entries.slice(offset,offset+limit).map(([id,a])=>audit(id,a,500))}};
}
// Canonicalize the complete inputs, not truncated projections. Missing comparability
// metadata is unknown rather than evidence of an equal environment.
function stable(x,depth=0){if(depth>40)throw Error('metadata nesting exceeds limit');if(Array.isArray(x))return `[${x.map(v=>stable(v,depth+1)).join(',')}]`;if(obj(x))return `{${Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k],depth+1)).join(',')}}`;return JSON.stringify(x);}
function acquisition(lhr,stepIndex=0) {
 const m=lhr.devaiaye??{},id=m.captureId;
 const identified=typeof id==='string' && /^[A-Za-z0-9._:-]{1,160}$/.test(id);
 if(m.captureStepIndex!==undefined&&m.captureStepIndex!==stepIndex)throw Error('Capture step differs from selected step');
 if(m.replayOnly!==undefined&&typeof m.replayOnly!=='boolean')throw Error('Invalid replay indicator');
 return {captureId:identified?id:null,stepIndex,replayOnly:m.replayOnly===true};
}
function sampleRuns(rows,reasons) {
 const seen=new Map(),entries=[];
 for(const [index,row] of rows.entries()){
   const a=row.acquisition;
   const entry={file:row.file,...a,counted:false};
   entries.push(entry);
   if(a.captureId===null){reasons.push('unverified capture identity');continue;}
   const prior=seen.get(a.captureId);
   if(prior!==undefined){
     const old=rows[prior];
     // Differing direct observations cannot both represent one physical capture.
     if(a.replayOnly===old.acquisition.replayOnly&&
       (stable(row.lhr.audits)!==stable(old.lhr.audits)||
        row.lhr.environment.benchmarkIndex!==old.lhr.environment.benchmarkIndex))reasons.push('conflicting copies of one capture');
     if(a.replayOnly||!old.acquisition.replayOnly)continue;
     entries[prior].counted=false;
   }
   entry.counted=true;
   seen.set(a.captureId,index);
 }
 if(seen.size<2)reasons.push('fewer than two identified captures');
 const samples=[...seen.values()].map(index=>rows[index]);
 return {samples,acquisitions:{captures:seen.size,replays:entries.filter(e=>e.replayOnly).length,
    unidentified:entries.filter(e=>e.captureId===null).length,entries,
    basis:'one per supplied capture and step, original preferred to replay, first occurrence order; not independent attestation'}};
}
function keys(lhr){return {lighthouseVersion:lhr.lighthouseVersion,mode:lhr.gatherMode??lhr.configSettings?.gatherMode,target:target(lhr).value,settings:lhr.configSettings,hostUserAgent:lhr.environment?.hostUserAgent,networkUserAgent:lhr.environment?.networkUserAgent,hostPlatform:lhr.devaiaye?.host?.platform,hostArch:lhr.devaiaye?.host?.arch,hostVmLabel:lhr.devaiaye?.host?.vmLabel,browserVersion:lhr.devaiaye?.provider?.browserVersion,profile:lhr.devaiaye?.profile,gpuDevices:lhr.devaiaye?.provider?.gpu?.state==='observed'?{devices:lhr.devaiaye.provider.gpu.devices,featureStatus:lhr.devaiaye.provider.gpu.featureStatus}:undefined};}
export async function compareLighthouseResults064(o) {
 options(o,['files','metrics','budgets','stepIndex','maxBytes','acknowledgeCost']);const {files,stepIndex,metrics=['first-contentful-paint','largest-contentful-paint','speed-index','total-blocking-time','cumulative-layout-shift'],budgets={},maxBytes=8388608}=o;if(!Array.isArray(files)||files.length<2||files.length>20)throw Error('files requires 2-20 paths');files.forEach(validateFile);if(!Array.isArray(metrics)||!metrics.length||metrics.length>30||metrics.some(x=>typeof x!=='string'||!x.length||x.length>200)||new Set(metrics).size!==metrics.length)throw Error('Invalid metrics');if(!obj(budgets)||Object.keys(budgets).length>30||Object.entries(budgets).some(([k,v])=>!metrics.includes(k)||!obj(v)||Object.keys(v).some(x=>!['maximum','unit'].includes(x))||!Number.isFinite(v.maximum)||typeof v.unit!=='string'||!v.unit.length||v.unit.length>80))throw Error('Invalid budgets');
 if(stepIndex!==undefined)integer(stepIndex,0,1000,'stepIndex');
 const runs=[],gpuCoverageReasons=[];
 for(const file of files){
  try{
   const lhr=select(await load(file,maxBytes),stepIndex);checkLhr(lhr);
   const compatibility=Object.fromEntries(Object.entries(keys(lhr)).map(([key,value])=>{
    if(value===undefined)return [key,{state:'absent'}];
    if(value===null||value===''||obj(value)&&!Object.keys(value).length)return [key,{state:'missing'}];
    try{return [key,{state:'observed',hash:createHash('sha256').update(stable(value)).digest('hex')}];}
    catch{return [key,{state:'invalid'}];}
   }));
   const gpu=lhr.devaiaye?.provider?.gpu;
   if(gpu&&gpu.state!=='not_requested'){
    if(gpu.state!=='observed'||!Array.isArray(gpu.devices)||!gpu.devices.length)gpuCoverageReasons.push('GPU inventory unavailable or empty');
    else if(gpu.devicesTruncated===true)gpuCoverageReasons.push('GPU inventory truncated');
   }
   const audits=Object.fromEntries(metrics.map(id=>{
    const audit=lhr.audits[id];
    return [id,{scoreDisplayMode:audit?.scoreDisplayMode,numericValue:audit?.numericValue,numericUnit:audit?.numericUnit}];
   }));
   runs.push({file,acquisition:acquisition(lhr,stepIndex),compatibility,lhr:{audits,gatherMode:lhr.gatherMode??lhr.configSettings?.gatherMode,
    runtimeError:!!lhr.runtimeError,environment:{benchmarkIndex:lhr.environment?.benchmarkIndex},devaiaye:{selectedPageURL:lhr.devaiaye?.selectedPageURL},
    requestedUrl:lhr.requestedUrl,finalDisplayedUrl:lhr.finalDisplayedUrl,finalUrl:lhr.finalUrl,mainDocumentUrl:lhr.mainDocumentUrl}});
  }catch(e){runs.push({file,error:clip(e.message,500)});}
 }

 const failures=runs.filter(r=>r.error).map(({file,error})=>({file,error}));const reasons=[...new Set(gpuCoverageReasons)];if(failures.length)reasons.push('one or more results could not be read');const valid=runs.filter(r=>r.lhr);for(const r of valid)if(r.lhr.runtimeError)reasons.push(`runtime error: ${r.file}`);
 if(valid.length){
  const base=valid[0].compatibility;
  for(const key of Object.keys(base)){
   const values=valid.map(r=>r.compatibility[key]);
   if(['hostPlatform','hostArch','hostVmLabel','browserVersion','profile','gpuDevices'].includes(key)&&values.every(v=>v.state==='absent'))continue;
   if(values.some(v=>['absent','missing'].includes(v.state)))reasons.push(`missing ${key}`);
   else if(values.some(v=>v.state==='invalid'))reasons.push(`invalid or excessively nested ${key}`);
   else if(values.some(v=>v.hash!==base[key].hash))reasons.push(`different ${key}`);
  }
 }
 // The displayed URL and last document request are distinct Lighthouse fields.
 // Check complete untruncated identities, without requiring these fields to agree.
 if(valid.length){
  const modes=valid.map(r=>r.lhr.gatherMode??r.lhr.configSettings?.gatherMode);
  if(modes.some(m=>!['navigation','snapshot','timespan'].includes(m)))reasons.push('unknown gather mode');
  const compareField=(name,required)=>{
   const values=valid.map(r=>r.lhr[name]);
   const present=v=>typeof v==='string'&&v.length>0;
   if((required||values.some(v=>v!==undefined&&v!==null))&&values.some(v=>!present(v)))reasons.push(`missing ${name}`);
   else if(values.every(present)&&values.some(v=>v!==values[0]))reasons.push(`different ${name}`);
  };
  compareField('finalDisplayedUrl',true);
  if(modes.every(m=>m==='navigation'))compareField('requestedUrl',true);
  for(const name of ['finalUrl','mainDocumentUrl'])compareField(name,false);
  for(const {lhr} of valid)if(typeof lhr.finalUrl==='string'&&lhr.finalUrl&&typeof lhr.mainDocumentUrl==='string'&&lhr.mainDocumentUrl&&lhr.finalUrl!==lhr.mainDocumentUrl)reasons.push('conflicting finalUrl and mainDocumentUrl');
 }
 const {samples,acquisitions}=sampleRuns(valid,reasons);
 const comparable=reasons.length===0&&valid.length===files.length;const results=metrics.map(id=>{const values=samples.map(r=>({file:r.file,...r.acquisition,value:['numeric','metricSavings'].includes(r.lhr.audits[id]?.scoreDisplayMode)?number(r.lhr.audits[id]?.numericValue):null,unit:typeof r.lhr.audits[id]?.numericUnit==='string'?r.lhr.audits[id].numericUnit:null}));const units=new Set(values.map(x=>x.unit));const available=comparable&&values.every(v=>v.value!==null&&v.unit!==null)&&units.size===1;let stats=null;if(available){const s=values.map(x=>x.value).sort((a,b)=>a-b),mid=Math.floor(s.length/2);stats={min:s[0],median:s.length%2?s[mid]:(s[mid-1]+s[mid])/2,max:s.at(-1),spread:s.at(-1)-s[0],lastMinusFirst:values.at(-1).value-values[0].value,lastMinusFirstPercent:values[0].value!==0?100*(values.at(-1).value-values[0].value)/Math.abs(values[0].value):null};}return {id,values,unit:available?values[0].unit:null,state:available?'comparable':'unavailable_or_incomparable',stats,budget:Object.hasOwn(budgets,id)?{maximum:budgets[id].maximum,unit:budgets[id].unit,state:!stats?'unavailable':values[0].unit!==budgets[id].unit?'unit_mismatch':stats.max<=budgets[id].maximum?'within':'exceeded'}:null};});
 const benchmarkValues=samples.map(r=>({file:r.file,value:number(r.lhr.environment?.benchmarkIndex)}));const availableBenchmarks=benchmarkValues.map(x=>x.value).filter(x=>x!==null);const benchmarkIndex={values:benchmarkValues,min:availableBenchmarks.length?Math.min(...availableBenchmarks):null,max:availableBenchmarks.length?Math.max(...availableBenchmarks):null,complete:comparable&&availableBenchmarks.length===samples.length};return {kind:'lighthouse-comparison-064',comparable,acquisitions:{files:files.length,...acquisitions},targets:valid.map(r=>({file:r.file,source:target(r.lhr).source,value:clip(target(r.lhr).value,4000),requestedUrl:clip(r.lhr.requestedUrl,4000),finalDisplayedUrl:clip(r.lhr.finalDisplayedUrl,4000),finalUrl:clip(r.lhr.finalUrl,4000),mainDocumentUrl:clip(r.lhr.mainDocumentUrl,4000)})),benchmarkIndex,reasons:[...new Set(reasons)],failures,metrics:results,limitation:'Compatibility checks cannot prove equal cache, host contention, or page state; benchmarkIndex is reported but not required to match. Only the selected flow step is checked, not the preceding or remaining flow. URL equality does not prove equal page content or state. Statistics do not establish cause.'};
}
