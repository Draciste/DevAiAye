import {lighthouseAuditSchema064} from './lighthouse/provider.mjs';
import {withArtifact,writeAll} from './browser-exports.mjs';
import {deadline073,within073} from './deadline073.mjs';
import {readBounded061} from './read061-diagnostic.mjs';
import { Worker } from 'node:worker_threads';

const fail=(code,msg)=>Object.assign(new Error(msg),{code});
const requireCost=o=>{if(o?.acknowledgeCost!==true)throw fail('WARNING_ACK_REQUIRED','Explicit acknowledgeCost:true required');};
const cap=(n,def,max)=>{n??=def;if(!Number.isSafeInteger(n)||n<1||n>max)throw fail('INVALID_ARGUMENT','Invalid limit');return n;};
export const diagnostic061Schemas={
 trace:{type:'object',additionalProperties:false,required:['file','acknowledgeCost'],properties:{file:{type:'string',minLength:1},acknowledgeCost:{const:true},maxEvents:{type:'integer',minimum:1,maximum:200000},maxFindings:{type:'integer',minimum:1,maximum:500}}},
 heap:{type:'object',additionalProperties:false,required:['file','acknowledgeCost'],properties:{file:{type:'string',minLength:1},compareFile:{type:'string',minLength:1},acknowledgeCost:{const:true},nodeId:{type:'integer',minimum:0},maxResults:{type:'integer',minimum:1,maximum:100},includeNames:{type:'boolean'},maxNodes:{type:'integer',minimum:1,maximum:250000},maxEdges:{type:'integer',minimum:1,maximum:2000000},maxBytes:{type:'integer',minimum:1,maximum:134217728}}},
 lighthouse:lighthouseAuditSchema064
};
async function boundedJson(file,limit){if(typeof file!=='string'||!file)throw fail('INVALID_ARGUMENT','File required');let b;try{b=await readBounded061(file,limit)}catch{throw fail('FILE_LIMIT','Unable to read bounded regular file')};try{return JSON.parse(b.toString('utf8'));}catch{throw fail('INVALID_FORMAT','Invalid JSON');}}
export async function analyzeTrace061(o){requireCost(o);const max=cap(o.maxEvents,100000,200000),limit=cap(o.maxFindings,100,500);const d=await boundedJson(o.file,32*1024*1024);const events=Array.isArray(d)?d:d?.traceEvents;if(!Array.isArray(events))throw fail('INVALID_FORMAT','Expected Chrome JSON traceEvents');if(events.length>max)throw fail('EVENT_LIMIT','Trace event count exceeds limit');let invalid=0,matched=0;const findings=[],counts={longTasks:0,layouts:0,network:0},threads=new Map(),requests=new Map();for(let i=0;i<events.length;i++){const e=events[i];if(!e||typeof e!=='object'||typeof e.name!=='string'||(!Number.isSafeInteger(e.ts)||e.ts<0)){invalid++;continue;}let kind=null;if(e.ph==='X'&&['RunTask','ThreadControllerImpl::RunTask'].includes(e.name)&&Number.isSafeInteger(e.dur)&&e.dur>=50000){kind='long-task';counts.longTasks++;}else if(e.ph==='X'&&e.name==='Layout'&&Number.isSafeInteger(e.dur)&&e.dur>=0){kind='layout';counts.layouts++;}else if(['ResourceSendRequest','ResourceReceiveResponse','ResourceFinish'].includes(e.name)){kind='loading-event';counts.network++;}if(e.ph==='X'&&['RunTask','ThreadControllerImpl::RunTask','Layout'].includes(e.name)&&Number.isSafeInteger(e.dur)&&e.dur>=0&&Number.isSafeInteger(e.pid)&&Number.isSafeInteger(e.tid)){const k=`${e.pid}:${e.tid}`,v=threads.get(k)??{pid:e.pid,tid:e.tid,taskDurationUs:0,layoutDurationUs:0,taskEvents:0,layoutEvents:0};if(e.name!=='Layout'){v.taskDurationUs+=e.dur;v.taskEvents++;if(!Number.isSafeInteger(v.taskDurationUs))throw fail('TRACE_LIMIT','Duration sum exceeds safe integer')}else{v.layoutDurationUs+=e.dur;v.layoutEvents++;if(!Number.isSafeInteger(v.layoutDurationUs))throw fail('TRACE_LIMIT','Duration sum exceeds safe integer')}threads.set(k,v)}if(kind==='loading-event'&&Number.isSafeInteger(e.pid)&&typeof e.args?.data?.requestId==='string'&&e.args.data.requestId.length<=256){const k=JSON.stringify([e.pid,e.args.data.requestId]),v=requests.get(k)??{pid:e.pid,events:[]};v.events.push({name:e.name,ts:e.ts,index:i});requests.set(k,v)}if(kind){matched++;if(findings.length<limit)findings.push({kind,eventIndex:i,name:e.name,phase:e.ph,tsUs:e.ts,durationUs:Number.isSafeInteger(e.dur)?e.dur:null,pid:Number.isSafeInteger(e.pid)?e.pid:null,tid:Number.isSafeInteger(e.tid)?e.tid:null});}}
const matchedRequests=[];let ambiguousRequests=0,completeRequests=0;for(const v of requests.values()){const a=v.events.filter(x=>x.name==='ResourceSendRequest'),b=v.events.filter(x=>x.name==='ResourceReceiveResponse'),c=v.events.filter(x=>x.name==='ResourceFinish');if(a.length===1&&b.length===1&&c.length===1&&a[0].ts<=b[0].ts&&b[0].ts<=c[0].ts){completeRequests++;if(matchedRequests.length<limit)matchedRequests.push({pid:v.pid,sendEventIndex:a[0].index,responseEventIndex:b[0].index,finishEventIndex:c[0].index,sendToResponseUs:b[0].ts-a[0].ts,sendToFinishUs:c[0].ts-a[0].ts})}else ambiguousRequests++}return {kind:'trace-insights061',counts,findings,threadSummary:[...threads.values()].slice(0,limit),matchedRequests,coverage:{events:events.length,invalid,matched,threadGroups:threads.size,requestGroups:requests.size,completeRequests,ambiguousRequests,outputTruncated:matched>findings.length||threads.size>limit||completeRequests>matchedRequests.length,dataLossOccurred:typeof d?.dataLossOccurred==='boolean'?d.dataLossOccurred:null},limits:'Only complete X RunTask or ThreadControllerImpl::RunTask >= 50 ms, X Layout, and named Resource events. ThreadControllerImpl tasks are observed on any thread and are not automatically main-thread long tasks. Timestamps/durations are trace microseconds, not wall time. Thread totals include overlapping slices and are not exclusive. Request pairing requires one send, response and finish with the same process and exact request ID in timestamp order; redirects and reused IDs are excluded as ambiguous, and cross-process/clock correlation is not attempted. No cause, completeness or absence inference. Event indices point to raw input, which may contain secrets.'};}
export async function analyzeHeap061(o){requireCost(o);const maxResults=cap(o.maxResults,30,100),maxNodes=cap(o.maxNodes,100000,250000),maxEdges=cap(o.maxEdges,1000000,2000000),maxBytes=cap(o.maxBytes,64*1024*1024,128*1024*1024);if(o.includeNames!==undefined&&typeof o.includeNames!=='boolean')throw fail('INVALID_ARGUMENT','Invalid includeNames');if(typeof o.file!=='string'||!o.file||o.compareFile!==undefined&&typeof o.compareFile!=='string'||o.nodeId!==undefined&&(!Number.isSafeInteger(o.nodeId)||o.nodeId<0))throw fail('INVALID_ARGUMENT','Invalid heap options');return await new Promise((resolve,reject)=>{const w=new Worker(new URL('./heap-worker061-diagnostic.mjs',import.meta.url),{workerData:{file:o.file,compareFile:o.compareFile,nodeId:o.nodeId,maxResults,maxNodes,maxEdges,maxBytes,includeNames:o.includeNames===true},resourceLimits:{maxOldGenerationSizeMb:1024,maxYoungGenerationSizeMb:32,stackSizeMb:4}});let settled=false;const t=setTimeout(()=>{if(!settled){settled=true;w.terminate();reject(fail('HEAP_TIMEOUT','Heap worker exceeded 60 seconds'));}},60000);w.on('message',m=>{if(settled)return;settled=true;clearTimeout(t);m.error?reject(fail(m.code||'HEAP_ERROR',m.error)):resolve(m);});w.on('error',()=>{if(!settled){settled=true;clearTimeout(t);reject(fail('HEAP_WORKER_FAILED','Heap worker failed or exhausted resources'));}});w.on('exit',()=>{if(!settled){settled=true;clearTimeout(t);reject(fail('HEAP_WORKER_FAILED','Heap worker exited without result'));}});});}
export {runLighthouseAudit064 as lighthouse061} from './lighthouse/provider.mjs';
export async function captureHeap061(page,o){
 requireCost(o);
 if(!page||typeof page.context!=='function'||typeof o.output!=='string'||!o.output)throw fail('INVALID_ARGUMENT','Caller-owned Playwright Chromium Page and output path required');
 const maxBytes=cap(o.maxBytes,32*1024*1024,64*1024*1024);
 return withArtifact(o.output,async file=>{
  const deadline=deadline073(60000);
  let attached=true,c,result,failure;
  try{
   c=await within073(deadline,'heap-session',async()=>{
    const session=await page.context().newCDPSession(page);
    if(!attached){await session.detach().catch(()=>{});throw Error('Heap session arrived after deadline');}
    return session;
   });
   let chunks=[],size=0,overflow=false;
   const listener=({chunk})=>{if(typeof chunk!=='string'){overflow=true;chunks=[];return;}size+=Buffer.byteLength(chunk);if(size>maxBytes){overflow=true;chunks=[];}else if(!overflow)chunks.push(chunk);};
   c.on('HeapProfiler.addHeapSnapshotChunk',listener);
   try{
    await within073(deadline,'heap-enable',()=>c.send('HeapProfiler.enable'));
    await within073(deadline,'heap-capture',()=>c.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false}));
   }finally{c.off('HeapProfiler.addHeapSnapshotChunk',listener);}
   if(overflow)throw fail('HEAP_LIMIT','Capture exceeded byte limit; browser-side cost already incurred');
   if(!chunks.length)throw fail('HEAP_CAPTURE_FAILED','No snapshot chunks');
   const bytes=Buffer.from(chunks.join(''));
   if(bytes.length>maxBytes)throw fail('HEAP_LIMIT','Capture exceeded byte limit; browser-side cost already incurred');
   await writeAll(file,bytes);
   result={kind:'heap-capture061',bytes:bytes.length,provider:'caller-owned Playwright Chromium CDP session',limits:'Capture can pause the target and consume browser memory before the byte cap. A 60 s observation deadline bounds waiting for CDP. Detach has a separate 5 s deadline. Raw heap data may contain secrets.'};
  }catch(e){
   if(e.phase==='heap-session'&&e.dispatch==='returned-late')c=e.lateResult;
   failure=e;
  }
  finally{attached=false;}
  let cleanup={state:c?'detached':'unverified-session'};
  if(c)try{await within073(deadline073(5000),'heap-detach',()=>c.detach());}catch{cleanup={state:'detach-unconfirmed'};}
  if(failure){failure.cleanup=cleanup;throw failure;}
  return {...result,cleanup};
 });
}
