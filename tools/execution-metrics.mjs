import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {assertFiniteJSON} from './value-contracts.mjs';
export function createExecutionMetrics(){return {startedAt:new Date().toISOString(),started:performance.now(),calls:0,failedCalls:0,nativeMs:0,largestCallMs:0,observedMaxOwnRSSBytes:process.memoryUsage.rss()};}
export function recordExecution(m,{elapsedMs,failed=false}={}){if(!m)return;if(!Number.isFinite(elapsedMs)||elapsedMs<0)throw Error('Invalid elapsed time');m.calls++;m.failedCalls+=failed?1:0;m.nativeMs+=elapsedMs;m.largestCallMs=Math.max(m.largestCallMs,elapsedMs);m.observedMaxOwnRSSBytes=Math.max(m.observedMaxOwnRSSBytes,process.memoryUsage.rss());}
export function executionSnapshot(m){if(!m)return {kind:'execution-metrics',state:'disabled'};return {kind:'execution-metrics',state:'observed',startedAt:m.startedAt,wallMs:Math.max(0,performance.now()-m.started),nativeCalls:m.calls,failedCalls:m.failedCalls,nativeMs:m.nativeMs,largestCallMs:m.largestCallMs,ownProcess:{pid:process.pid,...process.memoryUsage()},billedTokens:null,modelTurns:null,limits:['Current client process only; browser/other-agent memory not measured','Concurrent native call durations overlap; summed nativeMs is not wallMs','No credentials, page output or command bodies retained']};}
const counters=['nativeCalls','failedCalls','observedMaxOwnRSSBytes','outputBytes'];
const usageKeys=['modelTurns','inputTokens','outputTokens','billedCredits'];
function checkedMetrics(receipt) {
 const {fixture,metrics:m,usageBasis:basis,usageEvidence}=receipt??{};
 if(receipt?.kind!=='accepted-run-measurement'||typeof fixture!=='string'||!fixture.trim()||
    fixture.length>256||receipt.accepted!==true||typeof receipt.resultHash!=='string'||
    !/^[a-f0-9]{64}$/.test(receipt.resultHash)||!m||typeof m!=='object'||Array.isArray(m))
   throw Error('Comparable accepted outcome receipts required');
 if(!['caller-supplied','tool-receipt','unmeasured'].includes(basis))throw Error('Explicit usage provenance required');
 for (const key of [...counters,'wallMs',...usageKeys]) {
   if (usageKeys.includes(key)&&m[key]==null)continue;
   if (!Number.isFinite(m[key])||m[key]<0||
       (!['wallMs','billedCredits'].includes(key)&&!Number.isSafeInteger(m[key])))throw Error('Invalid measured '+key);
 }
 if(m.failedCalls>m.nativeCalls)throw Error('Failure count exceeds calls');
 if(usageEvidence!==undefined&&(!usageEvidence||typeof usageEvidence!=='object'||Array.isArray(usageEvidence)||
      Object.keys(usageEvidence).some(k=>!usageKeys.includes(k))))throw Error('Invalid usage evidence');
 for (const k of usageKeys) {
   const used=m[k]!=null;
   if(used&&basis==='unmeasured')throw Error('Unmeasured usage cannot supply '+k);
   if(usageEvidence!==undefined&&(used!==Object.hasOwn(usageEvidence,k)||
      used&&(usageEvidence[k]?.value!==m[k]||usageEvidence[k]?.source!==basis)))throw Error('Inconsistent usage for '+k);
 }
 return receipt;
}
export function compareExecutionRuns(before,after){
 checkedMetrics(before);
 checkedMetrics(after);
 if(before.fixture!==after.fixture||before.resultHash!==after.resultHash)throw Error('Fixture or exact accepted output differs');
 const comparisons={};for(const key of ['wallMs','nativeCalls','failedCalls','modelTurns','inputTokens','outputTokens','billedCredits','observedMaxOwnRSSBytes','outputBytes']){const a=before.metrics[key],b=after.metrics[key];if(a===undefined||a===null||b===undefined||b===null){comparisons[key]={state:'unmeasured'};continue;}if(!Number.isFinite(a)||a<0||!Number.isFinite(b)||b<0)throw Error('Invalid measured '+key);comparisons[key]={state:'supplied-measurement',before:a,after:b,delta:b-a,ratio:a===0||!Number.isFinite(b/a)?null:b/a,
  ...(usageKeys.includes(key)?{origins:[before,after].map(r=>({source:r.usageBasis,scope:r.usageEvidence?'field':'legacy-receipt'}))}:{})};}
 return {kind:'execution-comparison',fixture:before.fixture,acceptedOutputHash:before.resultHash,comparisons,causality:'unverified',limits:['Caller supplied measurements are not authenticated billing receipts','Equal hash concerns the selected accepted output, not all possible effects','No token estimate inferred from bytes or tool counts']};
}
export function finishExecutionMeasurement(m,{fixture,acceptedOutput,accepted=false,usage}={}){
 if(!m||accepted!==true||typeof fixture!=='string'||!fixture||fixture.length>256||acceptedOutput===undefined)throw Error('Enabled metrics and explicit accepted output/fixture required');assertFiniteJSON(acceptedOutput);const serialized=JSON.stringify(acceptedOutput);if(!serialized||Buffer.byteLength(serialized)>1048576)throw Error('Accepted output exceeds local benchmark budget');
 const snapshot=executionSnapshot(m),metrics={wallMs:snapshot.wallMs,nativeCalls:snapshot.nativeCalls,failedCalls:snapshot.failedCalls,observedMaxOwnRSSBytes:m.observedMaxOwnRSSBytes,outputBytes:Buffer.byteLength(serialized),modelTurns:null,inputTokens:null,outputTokens:null,billedCredits:null};
 if(usage!==undefined){if(!usage||typeof usage!=='object'||!['caller-supplied','tool-receipt'].includes(usage.source))throw Error('Explicit usage provenance required');for(const k of ['modelTurns','inputTokens','outputTokens','billedCredits'])if(usage[k]!==undefined){if(!Number.isFinite(usage[k])||usage[k]<0)throw Error('Invalid usage measurement');metrics[k]=usage[k];}}
 const usageEvidence=Object.fromEntries(usageKeys.filter(k=>metrics[k]!=null).map(k=>[k,{source:usage.source,value:metrics[k]}]));
 return checkedMetrics({kind:'accepted-run-measurement',usageEvidence,fixture,accepted:true,resultHash:createHash('sha256').update(serialized).digest('hex'),metrics,usageBasis:usage?.source??'unmeasured',limits:['Acceptance concerns the explicitly selected output; caller is responsible for the task predicate','RSS maximum is sampled at native-call boundaries, not OS true peak','No billed tokens or credits inferred; supplied usage is unauthenticated']});
}
