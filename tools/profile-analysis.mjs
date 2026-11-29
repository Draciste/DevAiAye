import {mappingSegments} from './source-map061-identity.mjs';
import {sliceUTF16} from './utf16-slice.mjs';
// Profile display fields also replace already malformed input characters.
const clip075=(value,limit)=>sliceUTF16(String(value??''),0,limit).toWellFormed();
function invalidProfile(message,problemNode){
 const error=Object.assign(Error(message),{code:'CPU_PROFILE_MALFORMED'});
 return Object.defineProperty(error,'problemNode',{value:problemNode});
}
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
function validFrame(frame,trace){
 if(!record(frame))return false;
 const {scriptId}=frame;
 return (scriptId===undefined||typeof scriptId==='string'||trace&&Number.isSafeInteger(scriptId)&&scriptId>=0)&&
  (typeof frame.functionName==='string'||trace&&frame.functionName===undefined)&&
  (frame.url===undefined||typeof frame.url==='string')&&
  ['lineNumber','columnNumber'].every(key=>frame[key]===undefined||Number.isSafeInteger(frame[key]));
}
function summarizeTraceProfiles(events,limit,maxSamples,allowPartial) {
 if(events.length>2000000)throw Error('Trace event limit');
 const groups=new Map();
 let samplesRemaining=maxSamples,deltasRemaining=maxSamples;
 for(const event of events){
  if(!['CpuProfile','Profile','ProfileChunk'].includes(event?.name))continue;
  const payload=event.args?.data;
  const data=record(payload)?payload:{};
  const source=Object.hasOwn(data,'cpuProfile')?data.cpuProfile:data;
  const malformedPayload=!record(source)||!record(payload)&&(payload!==undefined||event.name!=='Profile');
  const profileData=record(source)?source:{};
  const pid=event.pid??null,tid=event.tid??null,id=event.id??event.id2??null;
  // CpuProfile carries a full standalone profile. A chunk's emitting thread
  // can be different from the thread sampled by its Profile header.
  const key=event.name==='CpuProfile'?Symbol():JSON.stringify([pid,id,id===null?tid:null]);
  let group=groups.get(key);
  if(!group){
   if(groups.size>=1000)throw Error('Trace profile limit');
   group={pid,id,owner:null,ownership:'unknown',nodes:[],nodeCount:0,samples:[],timeDeltas:[],
    sampleCount:0,deltaCount:0,unpairedSamples:0,unpairedDeltas:0,chunkCount:0,mismatchedChunks:0,firstTimingGap:null,
    nodeChunks:allowPartial?[]:null,standalone:event.name==='CpuProfile'};
   if(event.name==='CpuProfile'){
    group.startTime=profileData.startTime;
    group.endTime=profileData.endTime;
   }
   groups.set(key,group);
  }
  if(event.name!=='ProfileChunk'&&tid!==null){
   if(group.ownership!=='unknown'&&group.owner!==tid){
    if(!allowPartial)throw invalidProfile('Conflicting sampled threads for trace profile');
    group.ownerConflict=true;
   }else{
    group.owner=tid;
    group.ownership=event.name;
   }
  }
  const rawDeltas=data.timeDeltas!==undefined?data.timeDeltas:profileData.timeDeltas;
  const malformedFields=[profileData.nodes,profileData.samples,profileData.timeDeltas,rawDeltas].some(field=>field!==undefined&&!Array.isArray(field));
  const nodes=Array.isArray(profileData.nodes)?profileData.nodes:[];
  const samples=Array.isArray(profileData.samples)?profileData.samples:[];
  const deltas=Array.isArray(rawDeltas)?rawDeltas:[];
  if(nodes.length>1000000-group.nodeCount||samples.length>samplesRemaining||deltas.length>deltasRemaining)
   throw Error('Trace profile exceeds bounds');
  group.nodeCount+=nodes.length;
  samplesRemaining-=samples.length;
  deltasRemaining-=deltas.length;
  if(event.name!=='Profile'||nodes.length||samples.length||deltas.length||malformedPayload||malformedFields)group.chunkCount++;
  group.sampleCount+=samples.length;
  group.deltaCount+=deltas.length;
  if(malformedPayload||malformedFields){
   const reason=malformedPayload?'malformed-trace-profile-payload':'malformed-trace-chunk-fields';
   if(!allowPartial)throw invalidProfile(`Invalid trace CPU profile chunk ${group.chunkCount} (${reason})`);
   group.firstTimingGap??={chunk:group.chunkCount,reason};
   group.chunkCountsIncomplete=true;
  }
  if(!group.chunkCountsIncomplete){
   if(allowPartial&&nodes.length)group.nodeChunks.push({
    ordinal:group.chunkCount,firstNode:group.nodes.length,endNode:group.nodes.length+nodes.length,pairedSamples:group.samples.length
   });
   for(const node of nodes)group.nodes.push(node);
  }
  if(samples.length!==deltas.length){
   group.unpairedSamples+=Math.max(0,samples.length-deltas.length);
   group.unpairedDeltas+=Math.max(0,deltas.length-samples.length);
   group.mismatchedChunks++;
   group.firstTimingGap??={chunk:group.chunkCount,samples:samples.length,deltas:deltas.length};
  }
  // An unmatched chunk leaves the subsequent clock origin uncertain.
  if(group.firstTimingGap===null){
   for(const sample of samples)group.samples.push(sample);
   for(const delta of deltas)group.timeDeltas.push(delta);
  }
 }
 const profiles=[];
 for(const group of groups.values()){
  let summary,firstTreeGap;
  try{
   if(group.ownerConflict)throw invalidProfile('Conflicting sampled threads for trace profile');
   summary=summarizeNativeCPUProfile(group,limit,maxSamples,allowPartial,{trace:true,firstNodeIsRoot:group.standalone});
  }catch(e){
   if(!allowPartial||e.code!=='CPU_PROFILE_MALFORMED')throw e;
   const badNode=group.nodes.indexOf(e.problemNode);
   const cutoff=badNode<0?null:group.nodeChunks.find(chunk=>badNode<chunk.endNode);
   if(cutoff?.pairedSamples){
    try{
     summary=summarizeNativeCPUProfile({...group,nodes:group.nodes.slice(0,cutoff.firstNode),
      samples:group.samples.slice(0,cutoff.pairedSamples),timeDeltas:group.timeDeltas.slice(0,cutoff.pairedSamples)},limit,maxSamples,true,{trace:true,firstNodeIsRoot:group.standalone});
     firstTreeGap={chunk:cutoff.ordinal,reason:e.message};
    }catch(prefixError){if(prefixError.code!=='CPU_PROFILE_MALFORMED')throw prefixError;}
   }
   if(!summary){
    profiles.push({traceIdentity:[group.pid,group.ownerConflict?null:group.owner,group.id],kind:'cpu-profile-summary-unavailable',
     reason:e.message,coverage:{complete:false}});
    continue;
   }
  }
  const {sampleCount,deltaCount,unpairedSamples,unpairedDeltas,chunkCount,mismatchedChunks,firstTimingGap}=group;
  Object.assign(summary,{sampleCount,deltaCount});
  Object.assign(summary.coverage,{complete:summary.coverage.complete&&firstTimingGap===null&&group.ownership!=='unknown',
   threadOwnership:group.ownership,missingSamples:unpairedSamples+unpairedDeltas,unpairedSamples,unpairedDeltas,
   chunkCount,mismatchedChunks,firstTimingGap,unattributedSamples:sampleCount-summary.samplesProcessed});
  if(firstTimingGap!==null){
   summary.timing.state=summary.samplesProcessed?'prefix-before-gap':'unavailable-after-gap';
   if(group.chunkCountsIncomplete)summary.coverage.countsIncomplete=true;
  }
  if(firstTreeGap){
   summary.coverage.complete=false;
   summary.coverage.firstTreeGap=firstTreeGap;
   summary.timing.state=summary.samplesProcessed?'prefix-before-tree-error':'unavailable-tree-error';
  }
  profiles.push({traceIdentity:[group.pid,group.owner,group.id],...summary});
 }
 return {kind:'trace-cpu-profile-summary',profiles,
  coverage:'Process and profile ID bind chunks. The Profile header identifies the sampled thread. Timing uses the contiguous prefix before the first timing gap. Coverage describes the supplied events.'};
}

export function summarizeCPUProfile(profile,{limit=20,maxSamples=1000000,allowPartial=false}={}) {
 if(!Number.isSafeInteger(limit)||limit<1||limit>500||!Number.isSafeInteger(maxSamples)||maxSamples<1||maxSamples>2000000||typeof allowPartial!=='boolean')throw Error('Invalid profile limits or partial-analysis option');
 const events=Array.isArray(profile)?profile:profile?.traceEvents;
 return Array.isArray(events)?summarizeTraceProfiles(events,limit,maxSamples,allowPartial):summarizeNativeCPUProfile(profile,limit,maxSamples);
}

function profileTree(rawNodes,trace){
 const nodes=new Map(),parents=new Map(),childCounts=new Map();
 for(const node of rawNodes){
  if(!Number.isSafeInteger(node?.id)||nodes.has(node.id)||!validFrame(node.callFrame,trace)||!Array.isArray(node.children??[]))throw invalidProfile('Malformed profile node',node);
  nodes.set(node.id,node);
  childCounts.set(node.id,0);
 }
 function link(parent,child,node){
  if(!nodes.has(child)||!nodes.has(parent))throw invalidProfile('Invalid profile tree edge',node);
  if(parents.has(child)){
   if(parents.get(child)!==parent)throw invalidProfile('Conflicting profile parents',node);
   return;
  }
  parents.set(child,parent);
  childCounts.set(parent,childCounts.get(parent)+1);
 }
 for(const node of nodes.values()){
  if(node.parent!==undefined&&node.parent!==null)link(node.parent,node.id,node);
  const children=node.children??[];
  if(children.length===0)continue;
  if(children.length>nodes.size)throw invalidProfile('Invalid profile tree children',node);
  const seen=new Set();
  for(const child of children){
   if(seen.has(child))throw invalidProfile('Duplicate profile child',node);
   seen.add(child);
   link(node.id,child,node);
  }
 }
 for(const node of nodes.values()){
  if(Array.isArray(node.children)&&childCounts.get(node.id)!==node.children.length)
   throw invalidProfile('Conflicting profile parent and children declarations',node);
 }
 return {nodes,parents,childCounts};
}

// Each reported sample owns the elapsed interval ending at its timestamp.
// Preserve the raw IDs (including system samples) and the observed duration.
function sampleTimeline(timeDeltas,count,allowPartial){
 const offsets=new Float64Array(count);
 let offset=0,backsteps=0,i=0;
 for(;i<count;i++){
  const delta=timeDeltas[i];
  const next=Number.isFinite(delta)?offset+delta:NaN;
  if(!Number.isFinite(next)||next<0){
   if(!allowPartial)throw invalidProfile('Invalid sampling interval');
   break;
  }
  offset=next;
  offsets[i]=offset;
  if(delta<0)backsteps++;
 }
 let order=null;
 if(backsteps){
  order=Uint32Array.from({length:i},(_,index)=>index);
  order.sort((a,b)=>offsets[a]-offsets[b]||a-b);
 }
 return {offsets,order,backsteps,sampleCount:i,firstInvalidSample:i<count?i:null};
}

function profileWindow(start,end,lastSample){
 if(start===undefined&&end===undefined)return {state:'unavailable-undeclared'};
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||!Number.isFinite(end-start))return {state:'invalid-bounds'};
 const durationUs=end-start;
 const state=lastSample===null?'no-observed-samples':lastSample>durationUs?'sample-outside-window':'within-window';
 return {state,startTimeUs:start,endTimeUs:end,durationUs};
}

function summarizeNativeCPUProfile(profile,limit,maxSamples,allowPartial=false,{trace=false,firstNodeIsRoot=true}={}) {
 const {nodes:rawNodes,samples=[],timeDeltas=[],startTime,endTime}=profile??{};
 if(!Array.isArray(rawNodes)||!Array.isArray(samples)||!Array.isArray(timeDeltas))
  throw Error('Expected native CDP CPU profile with nodes and optional samples and timeDeltas arrays');
 if(rawNodes.length>1000000||samples.length>maxSamples||timeDeltas.length>maxSamples)throw Error('Profile exceeds analysis bounds');
 const {nodes,parents,childCounts}=profileTree(rawNodes,trace);
 const pairedCount=Math.min(samples.length,timeDeltas.length);
 const {offsets,order,backsteps,sampleCount:count,firstInvalidSample}=sampleTimeline(timeDeltas,pairedCount,allowPartial);
 const accum=new Map();
 function times(id){
  let value=accum.get(id);
  if(!value){value={selfUs:0,totalUs:0};accum.set(id,value);}
  return value;
 }
 let total=0,unknown=0,unknownCount=0;
 for(let i=0;i<count;i++){
  const original=order?order[i]:i,id=samples[original],end=offsets[original];
  const elapsed=end-total;
  total=end;
  if(!nodes.has(id)){unknown+=elapsed;unknownCount++;continue;}
  const value=times(id);
  value.selfUs+=elapsed;
  value.totalUs+=elapsed;
 }
 const queue=[];
 for(const [id,children] of childCounts)if(children===0)queue.push(id);
 for(let head=0;head<queue.length;head++){
  const id=queue[head],parent=parents.get(id);
  if(parent===undefined)continue;
  const value=accum.get(id);
  if(value)times(parent).totalUs+=value.totalUs;
  const remaining=childCounts.get(parent)-1;
  childCounts.set(parent,remaining);
  if(remaining===0)queue.push(parent);
 }
 if(queue.length!==nodes.size){
  // The leaf reduction leaves only cycle members. Point to the latest one in
  // source order so a later chunk can be excluded before revalidating a prefix.
  let problemNode;
  for(const node of rawNodes)if(childCounts.get(node.id)>0)problemNode=node;
  throw invalidProfile('Cyclic profile',problemNode);
 }
 const firstNode=rawNodes[0];
 let root;
 for(const node of rawNodes){
  if(parents.has(node.id))continue;
  if(root)throw invalidProfile('Disconnected profile tree',node);
  root=node;
 }
 if(firstNodeIsRoot&&firstNode&&root!==firstNode)throw invalidProfile('First profile node is not the root',firstNode);
 const frames=[...accum].map(([nodeId,value])=>{
  const f=nodes.get(nodeId).callFrame;
  return {nodeId,functionName:clip075(f.functionName,512),url:clip075(f.url,2048),scriptId:clip075(f.scriptId,2048),
   lineNumber:f.lineNumber??null,columnNumber:f.columnNumber??null,...value};
 });
 const timingState=firstInvalidSample!==null?(count?'prefix-before-invalid-interval':'unavailable-invalid-interval'):
  count?(samples.length===timeDeltas.length?'observed':'observed-paired-prefix'):
  samples.length?'unavailable-missing-deltas':'no-samples';
 const window=profileWindow(startTime,endTime,count?total:null);
 return {kind:'cpu-profile-summary',unit:'microseconds',samplesProcessed:count,sampleCount:samples.length,
  deltaCount:timeDeltas.length,totalSampledUs:total,unknownSampleUs:unknown,unknownSampleCount:unknownCount,
  timing:{state:timingState,profileWindow:window,firstInvalidSample,firstSampleOffsetUs:count?offsets[order?order[0]:0]:null,lastSampleOffsetUs:count?total:null,negativeDeltas:backsteps,
   attribution:'Elapsed time from profile start or previous timestamp to the current sample, in chronological order.'},
  topSelf:[...frames].sort((a,b)=>b.selfUs-a.selfUs).slice(0,limit),topTotal:[...frames].sort((a,b)=>b.totalUs-a.totalUs).slice(0,limit),
  coverage:{complete:count>0&&count===samples.length&&samples.length===timeDeltas.length&&unknownCount===0&&['within-window','unavailable-undeclared'].includes(window.state),
   missingSamples:Math.abs(samples.length-timeDeltas.length),
   unpairedSamples:samples.length-pairedCount,unpairedDeltas:timeDeltas.length-pairedCount},
  limitations:['Sampling estimate, not exact CPU time; recursion is attributed once per node path. GPU time and wall-clock responsiveness are not measured.','Function names and URLs originate in the untrusted profile and may be incomplete or sensitive.']};
}
import {createRequire} from 'node:module';
const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const {TraceMap}=require('@jridgewell/trace-mapping');
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function lookupSourceMap(map,{line,column,maxSegments=500000,mapURL}={}){
 if(!map||map.version!==3||typeof map.mappings!=='string'||!Array.isArray(map.sources)||map.mappings.length>5000000||map.sources.length>100000||map.sections)throw Error('Unsupported or malformed source map');
 if(!Number.isSafeInteger(line)||line<0||!Number.isSafeInteger(column)||column<0||!Number.isSafeInteger(maxSegments)||maxSegments<1||maxSegments>1000000)throw Error('Invalid lookup coordinates');
 let source=0,originalLine=0,originalColumn=0,name=0,best=null,segments=0,generated=0,previousLine=-1;
 for(const {line:row,start,end} of mappingSegments(map.mappings,{maxLine:line})){if(row!==previousLine){previousLine=row;generated=0;}if(++segments>maxSegments)throw Error('Source map segment limit');let vals=[],v=0,shift=0;for(let i=start;i<end;i++){const n=alphabet.indexOf(map.mappings[i]);if(n<0||shift>30||vals.length===5)throw Error('Malformed VLQ');v+=(n&31)*2**shift;if(n&32){shift+=5;continue;}let sign=v%2;vals.push((sign?-1:1)*Math.floor(v/2));v=0;shift=0;}if(shift||![1,4,5].includes(vals.length))throw Error('Malformed mapping segment');generated+=vals[0];if(generated<0)throw Error('Invalid generated column');if(vals.length>1){source+=vals[1];originalLine+=vals[2];originalColumn+=vals[3];if(vals.length===5)name+=vals[4];if(source<0||source>=map.sources.length||originalLine<0||originalColumn<0||name<0||(vals.length===5&&name>=(map.names??[]).length))throw Error('Invalid source map index');}if(row===line&&generated<=column&&(best===null||generated>=best.generated.column))best=vals.length>1?{generated:{line:row,column:generated},original:{sourceIndex:source,line:originalLine,column:originalColumn,name:vals.length===5?clip075(map.names[name],512):null}}:{generated:{line:row,column:generated},unmapped:true};}
 if(best?.unmapped)best=null;
 if(best){const raw=map.sources[best.original.sourceIndex],root=map.sourceRoot??null,base=mapURL??null;if(typeof raw!=='string'||root!==null&&typeof root!=='string'||base!==null&&typeof base!=='string')throw Error('Invalid source map resolution context');const bound=4096,rawView=clip075(raw,2048),rootView=root===null?null:clip075(root,2048),baseView=base===null?null:clip075(base,2048);let resolved=null,resolution='unavailable-input-limit';if(raw.length+ (root?.length??0)+(base?.length??0)<=bound){const malformed=/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;if([raw,root,base].some(x=>x!==null&&malformed.test(x)))resolution='unavailable-invalid-unicode';else{const clean={version:3,sources:[raw],names:[],mappings:'',...(root!==null?{sourceRoot:root}:{})};const candidate=new TraceMap(clean,base??undefined).resolvedSources[0];if(typeof candidate==='string'&&candidate.length<=8192){resolved=clip075(candidate,8192);resolution=/^[A-Za-z][A-Za-z0-9+.-]*:/.test(resolved)?'resolved-absolute':'relative-or-unresolved';}else resolution='unavailable-output-limit';}}best.original={...best.original,source:resolved,rawSource:rawView,sourceRoot:rootView,mapURL:baseView,resolution,identityLimits:{inputCharacters:bound,outputCharacters:8192,rawSourceTruncated:raw.length>rawView.length,sourceRootTruncated:root!==null&&root.length>rootView.length,mapURLTruncated:base!==null&&base.length>baseView.length}};}
 return {kind:'source-map-lookup',match:best,meaning:'Nearest preceding segment on the same generated line; paths are untrusted map contents. Coordinates are zero-based; no sources fetched.'};
}
