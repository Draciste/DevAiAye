import {setTimeout as sleep} from 'node:timers/promises';
import {inspectData066,stringifyData066,dataProperty066,dataError066} from './data-boundary066.mjs';
import {resultIncompleteness086,resultAcquisitionIdentities087,acquisitionIdentityConflicts087,projectedReadSources} from './result-completeness086.mjs';
import {errorFeedback076,readFailureReceipt076,readLimitReceipt076} from './feedback076.mjs';
import {workflowMethods} from './browser-workflow.mjs';
import {projectFieldPathURL} from './field-runtime.mjs';

// Only routes classified as read by browser-batch047; readBatch has a different signature.
export const temporal084ReadMethods=Object.freeze(['readCompactBundle','runSiteAdapter','inspectCSSMedia','formSummary','semanticControls','extract','reader','readPage','pageHealth','loginSurface','sessionAuth','diagnoseRoutes','addonInventory']);
const int=(min,max)=>({type:'integer',minimum:min,maximum:max});
const common={timeoutMs:{...int(1,3600000),default:30000},callTimeoutMs:{...int(1,300000),default:10000},maxResultBytes:{...int(1024,16777216),default:4194304},sourcePolicy:{enum:['document','same-tab'],default:'document'}};
const readProps={method:{enum:temporal084ReadMethods,default:'readPage'},options:{type:'object'}};
export const temporal084Schemas={
 delayedRead:{type:'object',additionalProperties:false,required:['delayMs'],properties:{delayMs:{...int(0,3600000),description:'Caller/AI-selected delay in milliseconds; any integer in range, not a fixed timing preset.'},...readProps,...common}},
 timedObservations:{type:'object',additionalProperties:false,required:['schedule'],properties:{schedule:{type:'array',minItems:1,maxItems:100,items:{type:'object',additionalProperties:false,required:['atMs'],properties:{atMs:{...int(0,3600000),description:'Caller/AI-selected milliseconds: offset from run start, or delay after the preceding read according to timing. Each item is independent; examples are not presets.'},...readProps}}},timing:{enum:['offset','after-previous'],default:'offset',description:'Interpret caller-selected atMs values as run-start offsets or sequential delays; AI chooses the schedule and a sufficient timeoutMs.'},...common}},
 runTimedCommands:{type:'object',additionalProperties:false,required:['steps'],properties:{steps:{type:'array',minItems:1,maxItems:200,items:{oneOf:[{type:'object',additionalProperties:false,required:['kind','delayMs'],properties:{kind:{const:'wait'},delayMs:{...int(0,3600000),description:'Caller/AI-selected delay in milliseconds; any integer in range, not a fixed timing preset.'}}},{type:'object',additionalProperties:false,required:['kind'],properties:{kind:{const:'read'},...readProps}}]}},...common}}
};
const bad=message=>Object.assign(new TypeError(message),{code:'TEMPORAL_INVALID_INPUT',dispatch:'not-attempted'});
function plain(x,keys){if(!x||typeof x!=='object'||Array.isArray(x)||![Object.prototype,null].includes(Object.getPrototypeOf(x)))throw bad('Expected plain object');const d=Object.getOwnPropertyDescriptors(x);for(const [k,v] of Object.entries(d))if(!keys.includes(k)||!('value' in v)||!v.enumerable)throw bad('Unexpected or accessor property: '+k);if(Object.getOwnPropertySymbols(x).length)throw bad('Symbols are not accepted');}

function number(x,min,max){if(!Number.isSafeInteger(x)||x<min||x>max)throw bad('Invalid numeric bound');}
function read(s,keys){plain(s,keys);const method=s.method??'readPage';if(!temporal084ReadMethods.includes(method))throw bad('Unsupported read method');const options=s.options??{};inspectData066(options,{maxBytes:262144,maxNodes:30000,maxDepth:24,phase:'input'});if(!options||Array.isArray(options)||typeof options!=='object')throw bad('Read options must be an object');return {kind:'read',method,options};}
const active=new Set();
const defaults={now:()=>performance.now(),wall:()=>Date.now(),sleep:ms=>sleep(ms)};
const projected=step=>step.method==='readPage'&&step.options.urlMode==='path';
const visibleURL=(url,project)=>typeof url==='string'&&project?projectFieldPathURL(url):url;
export async function runTemporal084(client,tabId,input,mode,clock=defaults,{requiredOrigin}={}){
 inspectData066(input,{maxBytes:1048576,maxNodes:30000,maxDepth:24,phase:'input'});
 const keys=Object.keys(common), entry=mode==='delayedRead'?'delayMs':mode==='timedObservations'?'schedule':'steps';plain(input,[entry,...keys,...(mode==='timedObservations'?['timing']:[]),...(mode==='delayedRead'?['method','options']:[])]);
 const timeout=input.timeoutMs??30000,callTimeout=input.callTimeoutMs??10000,maxBytes=input.maxResultBytes??4194304,policy=input.sourcePolicy??'document';number(timeout,1,3600000);number(callTimeout,1,300000);number(maxBytes,1024,16777216);if(!['document','same-tab'].includes(policy))throw bad('Invalid source policy');
 let steps=[];if(mode==='delayedRead'){number(input.delayMs,0,3600000);steps=[{kind:'wait',delayMs:input.delayMs},read(input,['delayMs','method','options',...keys])];}
 else if(mode==='timedObservations'){if(!Array.isArray(input.schedule)||!input.schedule.length||input.schedule.length>100)throw bad('Invalid schedule');const timing=input.timing??'offset';if(!['offset','after-previous'].includes(timing))throw bad('Invalid timing');let prior=0;for(const item of input.schedule){const r=read(item,['atMs','method','options']);number(item.atMs,0,3600000);if(timing==='offset'&&item.atMs<prior)throw bad('Offsets must be nondecreasing');prior=item.atMs;steps.push({...r,atMs:item.atMs,timing});}}
 else if(mode==='runTimedCommands'){if(!Array.isArray(input.steps)||!input.steps.length||input.steps.length>200)throw bad('Invalid steps');for(const s of input.steps){if(!s||typeof s!=='object')throw bad('Invalid step');const kind=Object.getOwnPropertyDescriptor(s,'kind');if(!kind||!('value'in kind))throw bad('Invalid step kind');if(kind.value==='wait'){plain(s,['kind','delayMs']);number(s.delayMs,0,3600000);steps.push({kind:'wait',delayMs:s.delayMs});}else if(kind.value==='read')steps.push(read(s,['kind','method','options']));else throw bad('Only read and wait steps are supported');}}
 else throw bad('Unknown temporal mode');
 for(const s of steps)if(s.kind==='read'&&typeof client[s.method]!=='function')throw bad('Read route unavailable: '+s.method);
 if(!(client.leases instanceof Map)||!client.leases.get(tabId))throw Object.assign(Error('Explicit tab claim required'),{code:'TEMPORAL_CLAIM_REQUIRED',dispatch:'not-attempted'});
 const activeKey=client.session??client;if(active.has(activeKey))throw Object.assign(Error('Temporal operation already active on this session'),{code:'TEMPORAL_BUSY'});active.add(activeKey);
 const start=clock.now(),startedAt=new Date(clock.wall()).toISOString();
 const session=client.session,lease=client.leases.get(tabId);
 const connection=lease.connectionDocument,generation=lease.claimGeneration;
 let resultBytes=0,source,reason=null,nestedIncomplete=false;
 const records=[];
 const error=(code,message)=>Object.assign(Error(message),{code});
 const guard=()=>{
  if(clock.signal?.aborted)throw error('TEMPORAL_CANCELLED','Cancelled');
  if(client.session!==session||client.leases.get(tabId)!==lease||lease.connectionDocument!==connection||lease.claimGeneration!==generation)
   throw error('TEMPORAL_CLAIM_CHANGED','Original claim changed');
 };
 const same=(a,b)=>a.url===b.url&&a.document===b.document;
 const sourceAllowed=url=>{
  if(requiredOrigin===undefined)return true;
  try{return requiredOrigin!=='null'&&new URL(url).origin===requiredOrigin;}
  catch{return false;}
 };
 const sourceMismatch=()=>error('TEMPORAL_ORIGIN_CHANGED','Source is outside the enclosing batch origin');
 const remaining=()=>timeout-(clock.now()-start);
 async function invoke(fn){
  guard();
  if(remaining()<=0)throw error('TEMPORAL_BUDGET','Run budget exhausted');
  const before=clock.now(),value=await fn();
  guard();
  const duration=clock.now()-before;
  if(duration>callTimeout||remaining()<=0)throw error(remaining()<=0?'TEMPORAL_BUDGET':'TEMPORAL_CALL_TIMEOUT','Call completed after its budget');
  return value;
 }
 async function waitUntil(target){
  while(clock.now()<target){
   guard();
   if(remaining()<=0)throw error('TEMPORAL_BUDGET','Run budget exhausted');
   const delay=Math.min(100,target-clock.now(),remaining());
   if(delay>0)await clock.sleep(delay);
   guard();
  }
  if(remaining()<=0)throw error('TEMPORAL_BUDGET','Run budget exhausted');
 }
 function validIdentity(value){
  inspectData066(value,{maxBytes:16384,maxNodes:64,maxDepth:4,phase:'output'});
  if(!value||typeof value.url!=='string'||typeof value.document!=='string')throw error('TEMPORAL_IDENTITY_INVALID','Invalid target identity');
  if(!sourceAllowed(value.url))throw sourceMismatch();
  return value;
 }
 async function ident(){return validIdentity(await invoke(()=>client.identity(tabId)));}

 try{
  source=await ident();
  guard();
  for(let i=0;i<steps.length;i++){
   const step=steps[i];
   let readReturned=false;
   try{
    guard();
    if(step.kind==='wait'){
     const before=clock.now();
     await waitUntil(before+step.delayMs);
     records.push({index:i,kind:'wait',requestedDelayMs:step.delayMs,actualDelayMs:clock.now()-before});
     continue;
    }
    const target=step.timing==='offset'?start+step.atMs:step.timing==='after-previous'?clock.now()+step.atMs:clock.now();
    await waitUntil(target);
    const fusedRead=step.method==='readPage'&&client.readPage===workflowMethods.readPage;
    const project=projected(step);
    let before=fusedRead?source:await ident(),after,rendererCapture;
    if(policy==='document'&&!same(source,before))throw error('TEMPORAL_SOURCE_CHANGED','Document changed before read');
    const captureStart=clock.now(),captureStartedAt=new Date(clock.wall()).toISOString();
    let value;
    try{
     if(fusedRead){
      const read=await invoke(()=>client.readPage(tabId,step.options,{timing052:{expected:policy==='document'?source:null,requiredOrigin}}));
      readReturned=true;
      before=validIdentity(read.sources?.[0]);
      after=validIdentity(read.sources?.[1]);
      rendererCapture=read.rendererCapture;
      value=read.value;
     }else{
      value=await invoke(()=>client[step.method](tabId,step.options));
      readReturned=true;
     }
    }
    catch(e){
     const {readFailure,limitFailure}=errorFeedback076(e);
     const receipt=readFailureReceipt076(readFailure);
     records.push({index:i,kind:'read',method:step.method,status:'incomplete',reason:dataProperty066(e,'code',{inherit:true})??'TEMPORAL_READ_ERROR',captureStartedAt,captureStartMs:captureStart-start,epoch:before.document,url:visibleURL(before.url,project),
      ...(receipt?{readFailure:receipt}:{}),...(limitFailure?{limitFailure}:{})});
     throw e;
    }
    const captureEnd=clock.now(),captureEndedAt=new Date(clock.wall()).toISOString();
    if(!fusedRead)after=await ident();
    let snapshot,incompleteness=[],acquisitionIdentities=[],acquisitionConflict=false,captureIdentity=null,bytes=null,status='completed',delivery='available',limitFailure;
    try{
     const remainingBytes=maxBytes-resultBytes;
     if(remainingBytes<1)throw dataError066('bytes-budget',{phase:'output',field:'remainingResultBytes',limit:0});
     const raw=stringifyData066(value,{maxBytes:remainingBytes,maxNodes:200000,maxDepth:64,phase:'output'});
     snapshot=JSON.parse(raw);
     const rendererSources=projectedReadSources.get(value);
     if(rendererSources)projectedReadSources.set(snapshot,rendererSources);
     acquisitionIdentities=resultAcquisitionIdentities087(snapshot);
     if(acquisitionIdentities.some(({identity})=>identity?.url!==undefined&&!sourceAllowed(identity.url)))throw sourceMismatch();
     bytes=Buffer.byteLength(raw);
     resultBytes+=bytes;
     incompleteness=resultIncompleteness086(snapshot);
     acquisitionConflict=acquisitionIdentities.some(({identity})=>acquisitionIdentityConflicts087(identity,before));
     if(acquisitionConflict){
      const documents=[...new Set(acquisitionIdentities.map(({identity})=>typeof identity==='string'?identity:identity?.document).filter(x=>typeof x==='string'))];
      const urls=[...new Set(acquisitionIdentities.map(({identity})=>identity?.url).filter(x=>typeof x==='string'))];
      captureIdentity={document:documents.length===1?documents[0]:null,url:urls.length===1?urls[0]:null};
      incompleteness.push({path:'result',reason:'acquisition-source-conflict',blocking:true});
     }
     if(incompleteness.length){
      status='partial';
      nestedIncomplete=true;
     }
    }catch(e){
     const code=dataProperty066(e,'code',{inherit:true});
     if(code==='TEMPORAL_ORIGIN_CHANGED')throw e;
     status='partial';
     delivery='unavailable';
     reason=code==='DATA_LIMIT_EXCEEDED'?'result-budget':'result-unsafe';
     if(code==='DATA_LIMIT_EXCEEDED')limitFailure=readLimitReceipt076(dataProperty066(e,'diagnostic'));
    }
    const changed=!same(before,after);
    if(changed){
     status='partial';
     reason='document-changed-during-read';
    }
    if(acquisitionConflict){
     status='partial';
     reason='acquisition-source-conflict';
    }
    records.push({
     index:i,kind:'read',method:step.method,status,delivery,scheduledMs:step.timing==='offset'?step.atMs:null,
     captureStartedAt,captureEndedAt,captureStartMs:captureStart-start,captureEndMs:captureEnd-start,lateMs:Math.max(0,captureStart-target),
     ...(rendererCapture&&Number.isSafeInteger(rendererCapture.startedAt)&&Number.isSafeInteger(rendererCapture.endedAt)&&rendererCapture.endedAt>=rendererCapture.startedAt?{
      rendererCapture:{...rendererCapture,clock:'renderer Unix milliseconds',meaning:'DOM acquisition in the selected renderer. Host monotonic timing covers the complete command and transport.'}}:{}),
     epoch:acquisitionConflict?captureIdentity.document:before.document,url:visibleURL(acquisitionConflict?captureIdentity.url:before.url,project),
     ...(acquisitionConflict?{expectedEpoch:before.document,expectedUrl:visibleURL(before.url,project),...(!project?{acquisitionIdentities}:{})}:{}),
     ...(changed?{endEpoch:after.document,endUrl:visibleURL(after.url,project)}:{}),
     ...((reason||incompleteness.length)?{reason:reason??'underlying-result-incomplete',...(incompleteness.length?{incompleteness}:{})}:{}),
     ...(limitFailure?{limitFailure}:{}),
     ...(delivery==='available'?{result:snapshot}:{resultBytes:bytes})
    });
    if(reason)break;
   }catch(e){
    reason=dataProperty066(e,'code',{inherit:true})??'TEMPORAL_ERROR';
    if(!records.some(r=>r.index===i))records.push({index:i,kind:step.kind,status:'not-completed',reason,...(reason==='TEMPORAL_ORIGIN_CHANGED'?{sourceCheck:readReturned?'after-read':'before-read',delivery:'unavailable'}:{})});
    break;
   }
  }
 }catch(e){reason=dataProperty066(e,'code',{inherit:true})??'TEMPORAL_ERROR';}
 finally{active.delete(activeKey);}
 const projectSource=steps.some(projected);
 return {kind:'temporal084',status:reason||nestedIncomplete?'partial':'completed',batchIncomplete:!!reason||nestedIncomplete,reason:reason??(nestedIncomplete?'underlying-result-incomplete':null),startedAt,elapsedMs:clock.now()-start,sourcePolicy:policy,source:source?{...source,url:visibleURL(source.url,projectSource)}:null,steps:records,remainingSteps:steps.length-records.length,resultBytes,limits:{timeoutMs:timeout,callTimeoutMs:callTimeout,maxResultBytes:maxBytes},meaning:'Times use the host monotonic clock. Calls are awaited even after their budget so another temporal probe is not started while one remains in flight. Results are local observations, not server proof.'};
}
export const temporal084Methods={
 async delayedRead(tabId,o,control={}){return runTemporal084(this,tabId,o,'delayedRead',{...defaults,signal:control.signal},control);},
 async timedObservations(tabId,o,control={}){return runTemporal084(this,tabId,o,'timedObservations',{...defaults,signal:control.signal},control);},
 async runTimedCommands(tabId,o,control={}){return runTemporal084(this,tabId,o,'runTimedCommands',{...defaults,signal:control.signal},control);}
};
