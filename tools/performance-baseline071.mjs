import {realpath} from 'node:fs/promises';
import path from 'node:path';
import {compareLighthouseResults064} from './lighthouse-results064.mjs';
// Reuse the strict existing comparator; exclusions are explicit and never inferred.
export async function summarizePerformanceBaseline071(options) {
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['files','warmupCount','minSamples','metrics','budgets','stepIndex','maxBytes','acknowledgeCost'].includes(k)))throw Error('Invalid options');
 const {files,warmupCount=0,minSamples=3,...comparisonOptions}=options;
 if(!Array.isArray(files)||files.length<2||files.length>20||files.some(f=>typeof f!=='string'||!f.length||f.length>4096||f.includes('\0'))||!Number.isSafeInteger(warmupCount)||warmupCount<0||warmupCount>files.length-2||!Number.isSafeInteger(minSamples)||minSamples<2||minSamples>20)throw Error('Invalid files, warmupCount or minSamples');
 const identities=[];for(const file of files){try{identities.push(await realpath(file));}catch(e){if(e?.code!=='ENOENT')throw e;identities.push(path.resolve(file));}}
 if(new Set(identities).size!==identities.length)throw Error('Duplicate source path, including warmups');
 const included=files.slice(warmupCount),warmups=files.slice(0,warmupCount);
 const comparison=await compareLighthouseResults064({...comparisonOptions,files:included});
 const metrics=comparison.metrics.map(metric=>{
  if(!comparison.comparable||metric.state!=='comparable')return {...metric,distribution:null,eligibility:'unavailable_or_incomparable',budgetOutcome:metric.budget?'inconclusive':null};
  const values=metric.values.map(x=>x.value),sorted=[...values].sort((a,b)=>a-b),n=sorted.length;
  const medianOf=a=>{const mid=Math.floor(a.length/2);return a.length%2?a[mid]:a[mid-1]/2+a[mid]/2;};
  const median=medianOf(sorted),deviations=values.map(v=>Math.abs(v-median)),mad=medianOf([...deviations].sort((a,b)=>a-b));
  // MAD=0 does not establish an outlier threshold; preserve unknown rather than classify.
  const outliers=mad>0&&Number.isFinite(mad)?metric.values.filter((v,i)=>deviations[i]/mad>3.5).map(v=>v.file):null;
  const q=p=>{const pos=(n-1)*p,lo=Math.floor(pos),hi=Math.ceil(pos);return sorted[lo]*(1-(pos-lo))+sorted[hi]*(pos-lo);};
  const finite=x=>Number.isFinite(x)?x:null;
  return {...metric,eligibility:n>=minSamples?'eligible':'insufficient_samples',budgetOutcome:metric.budget?(n<minSamples?'inconclusive':metric.budget.state):null,distribution:{p25:finite(q(.25)),p75:finite(q(.75)),medianAbsoluteDeviation:finite(mad),outlierCandidates:outliers,outlierRule:'absolute deviation / MAD > 3.5; unknown when MAD is zero; candidates remain included'}};
 });
 return {kind:'performance-baseline-071',warmups:{count:warmupCount,files:warmups,excludedBy:'explicit caller selection; not inspected'},includedFiles:included,minSamples,comparable:comparison.comparable,eligibility:!comparison.comparable||metrics.some(m=>m.eligibility==='unavailable_or_incomparable')?'unavailable_or_incomparable':included.length<minSamples?'insufficient_samples':'eligible',reasons:comparison.reasons,failures:comparison.failures,benchmarkIndex:comparison.benchmarkIndex,targets:comparison.targets,metrics,limitation:`${comparison.limitation} Warmups are not inspected. Distinct paths do not prove independent executions. Outlier candidates remain in all statistics and budgets; small sample counts and MAD are descriptive, not statistical proof.`};
}
