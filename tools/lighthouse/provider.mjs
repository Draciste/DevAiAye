import {Worker} from 'node:worker_threads';
import {open,unlink,lstat} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {readBoundedJSON} from '../bounded-json.mjs';
import {lighthouseLocation064,planLighthouseAudit064,validateLighthouseOptions064,lhFail064,lighthouseSelectionProperties064,lighthousePlanSchema064} from './plan.mjs';
import {summarizeLighthouse064,queryLighthouseResult064,compareLighthouseResults064,lighthouseQuerySchema064,lighthouseCompareSchema064} from './results.mjs';

const positive=(n,d,max)=>{n??=d;if(!Number.isSafeInteger(n)||n<1||n>max)throw lhFail064('INVALID_ARGUMENT','Invalid Lighthouse limit');return n;};
function httpURL(value){let u;try{u=new URL(value);}catch{throw lhFail064('INVALID_ARGUMENT','An explicit HTTP(S) URL is required');}if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw lhFail064('INVALID_ARGUMENT','An explicit credential-free HTTP(S) URL is required');return u.href;}
function endpoint(o){if(!Number.isSafeInteger(o.port)||o.port<1||o.port>65535)throw lhFail064('INVALID_ARGUMENT','Explicit loopback debugging port required');return `http://127.0.0.1:${o.port}`;}
function postcondition(p){
  if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['selector','text','url','count','value','textMode','stabilityMs','requireChange'].includes(k))||!Object.keys(p).length)throw lhFail064('INVALID_ARGUMENT','Action requires an explicit supported postcondition');
  if(p.url===undefined&&p.selector===undefined||
     p.textMode!==undefined&&(p.text===undefined||!['rendered-equals','dom-contains'].includes(p.textMode))||
     p.text!==undefined&&(typeof p.text!=='string'||!p.text.trim())||
     p.requireChange!==undefined&&typeof p.requireChange!=='boolean'||
     p.stabilityMs!==undefined&&(!Number.isSafeInteger(p.stabilityMs)||p.stabilityMs<0||p.stabilityMs>29999))
    throw lhFail064('INVALID_ARGUMENT','Invalid Lighthouse postcondition mode, stability or target');
  if(p.url!==undefined)httpURL(p.url);
  if(p.selector!==undefined&&(typeof p.selector!=='string'||!p.selector||p.selector.length>2000))throw lhFail064('INVALID_ARGUMENT','Invalid postcondition selector');
  if(p.text!==undefined&&(typeof p.text!=='string'||p.text.length>10000)||p.value!==undefined&&(typeof p.value!=='string'||p.value.length>10000)||p.count!==undefined&&(!Number.isSafeInteger(p.count)||p.count<0||p.count>1000))throw lhFail064('INVALID_ARGUMENT','Invalid postcondition value');
  if(p.count!==undefined&&(p.text!==undefined||p.value!==undefined))throw lhFail064('INVALID_ARGUMENT','Count cannot be combined with text or value');
  if((p.text!==undefined||p.value!==undefined||p.count!==undefined)&&p.selector===undefined)throw lhFail064('INVALID_ARGUMENT','Postcondition fields require a selector');
}
export function validateLighthouseSteps064(steps){
  if(!Array.isArray(steps)||!steps.length||steps.length>30)throw lhFail064('INVALID_ARGUMENT','Provide 1..30 Lighthouse flow steps');
  let reports=0;
  for(const s of steps){
    if(!s||typeof s!=='object'||Array.isArray(s)||!['navigation','snapshot','timespan','action'].includes(s.type)||Object.keys(s).some(k=>!['type','url','name','actions','action','durationMs','postcondition'].includes(k)))throw lhFail064('INVALID_ARGUMENT','Invalid flow step');
    if(s.name!==undefined&&(typeof s.name!=='string'||s.name.length>120))throw lhFail064('INVALID_ARGUMENT','Invalid flow step name');
    if(s.type==='navigation'){httpURL(s.url);reports++;}
    else if(s.url!==undefined)throw lhFail064('INVALID_ARGUMENT','Only navigation steps accept a URL');
    if(s.type==='snapshot')reports++;
    if(s.durationMs!==undefined&&s.type!=='timespan')throw lhFail064('INVALID_ARGUMENT','durationMs applies only to timespan');
    if(s.type==='timespan'){
      positive(s.durationMs,100,30000);reports++;
      if(!Array.isArray(s.actions)||s.actions.length>30)throw lhFail064('INVALID_ARGUMENT','Timespan requires an actions array (possibly empty)');
    }
    const actions=s.type==='action'?[s.action]:(s.actions??[]);
    if(s.type!=='timespan'&&s.actions!==undefined||s.type!=='action'&&s.action!==undefined)throw lhFail064('INVALID_ARGUMENT','Invalid action placement');
    for(const a of actions){
      if(!a||!['click','fill','select','check','scroll','wait'].includes(a.kind)||Object.keys(a).some(k=>!['kind','selector','value','timeoutMs','postcondition'].includes(k)))throw lhFail064('INVALID_ARGUMENT','Unsupported flow action; arbitrary code is not accepted');
      const budget=positive(a.timeoutMs,10000,30000);postcondition(a.postcondition);
      if(a.timeoutMs===null||a.postcondition.stabilityMs>=budget)throw lhFail064('INVALID_ARGUMENT','Provide time for repeated postcondition checks');
      if(a.kind!=='wait'&&(typeof a.selector!=='string'||!a.selector||a.selector.length>2000))throw lhFail064('INVALID_ARGUMENT','Action selector required');
      if(['fill','select'].includes(a.kind)&&(typeof a.value!=='string'||a.value.length>10000))throw lhFail064('INVALID_ARGUMENT','Action string value required');
      if(!['fill','select'].includes(a.kind)&&a.value!==undefined)throw lhFail064('INVALID_ARGUMENT','Value unsupported by selected action');
    }
    if(s.postcondition!==undefined){
      postcondition(s.postcondition);
      if(s.postcondition.stabilityMs>=10000)throw lhFail064('INVALID_ARGUMENT','Step stability must be below ten seconds');
    }
  }
  if(!reports)throw lhFail064('INVALID_ARGUMENT','Flow must contain at least one audit/capture step');
  return steps;
}
async function acquireEndpoint(endpoint){
  const file=path.join(tmpdir(),'devaiaye-lighthouse-'+createHash('sha256').update(endpoint).digest('hex')+'.lock');
  const token=randomUUID();let h;
  for(let attempt=0;attempt<1;attempt++){
    try{h=await open(file,'wx',0o600);await h.writeFile(JSON.stringify({pid:process.pid,token}));break;}
    catch(e){if(h){await releaseReservation(file,h).catch(()=>{});throw e;}if(e.code!=='EEXIST')throw e;let old;try{old=await readBoundedJSON(file,{maxBytes:4096});}catch{throw lhFail064('PROVIDER_BUSY','Lighthouse endpoint lock exists and cannot safely be reconciled');}
      if(!Number.isSafeInteger(old.pid)||old.pid<1)throw lhFail064('PROVIDER_BUSY','Malformed endpoint reservation; manual reconciliation required');
      try{process.kill(old.pid,0);throw lhFail064('PROVIDER_BUSY','Another Lighthouse job owns this browser endpoint');}catch(err){if(err.code!=='ESRCH')throw err;}
      const stale=lhFail064('PROVIDER_STALE_LOCK','Dead owner reservation requires explicit reconciliation; automatic takeover could race another process');stale.reservationPath=file;throw stale;
    }
  }
  if(!h)throw lhFail064('PROVIDER_BUSY','Unable to reserve browser endpoint');
  return ()=>releaseReservation(file,h,token);
}
async function releaseReservation(file,handle,token){
 let original;
 try{original=await handle.stat();}finally{await handle.close();}
 try{
  const current=await lstat(file);
  if(!current.isFile()||current.dev!==original.dev||current.ino!==original.ino||
    (token&&(await readBoundedJSON(file,{maxBytes:4096})).token!==token))throw lhFail064('RESERVATION_CHANGED','Replacement reservation preserved');
  await unlink(file);
 }catch(e){if(e.code!=='ENOENT')throw e;}
}
async function reserveOutputs(paths){
  const out=[];const unique=new Set();
  try{for(const file of paths.filter(Boolean)){
    if(typeof file!=='string'||!file)throw lhFail064('INVALID_ARGUMENT','Output paths must be nonempty strings');
    const key=path.resolve(file);if(unique.has(process.platform==='win32'?key.toLowerCase():key))throw lhFail064('INVALID_ARGUMENT','Output paths must be distinct');unique.add(process.platform==='win32'?key.toLowerCase():key);
    const h=await open(file,'wx',0o600);out.push({file,handle:h});
  }return out;}catch(e){await Promise.allSettled(out.map(p=>releaseReservation(p.file,p.handle)));throw e;}
}
async function runWorker(request,{timeoutMs,endpoint:localEndpoint}={}){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./worker.mjs',import.meta.url),{workerData:request,resourceLimits:{maxOldGenerationSizeMb:1536}});
    let settled=false,finishing=false,deadlineExpired=false,targetId,dispatched=false,cleanup=null,timer,forceTimer;
    const closeOwned=async()=>{if(targetId&&localEndpoint){try{const res=await fetch(`${localEndpoint}/json/close/${encodeURIComponent(targetId)}`,{signal:AbortSignal.timeout(3000)});return {ownedPageClose:res.ok?'requested':'unconfirmed'};}catch{return {ownedPageClose:'unconfirmed'};}}return null;};
    const done=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);clearTimeout(forceTimer);error?reject(error):resolve(value);};
    timer=setTimeout(()=>{deadlineExpired=true;worker.postMessage({abort:true});forceTimer=setTimeout(async()=>{
      await worker.terminate();
      cleanup=await closeOwned();
      const e=lhFail064('LIGHTHOUSE_TIMEOUT','Lighthouse deadline exceeded; reconcile provider/page state before retry');e.effectUnknown=dispatched;e.cleanup=cleanup;done(e);
    },4000);},timeoutMs);
    worker.on('message',m=>{
      if(m.event==='owned-target')targetId=m.targetId;
      if(m.event==='dispatch')dispatched=true;
      if(m.error){const e=lhFail064(deadlineExpired?'LIGHTHOUSE_TIMEOUT':m.error.code??'LIGHTHOUSE_FAILED',m.error.message);Object.assign(e,{effectUnknown:dispatched||m.error.effectUnknown===true,step:m.error.step??null,requestedDispatches:m.error.requestedDispatches??[],applicationVerification:m.error.applicationVerification??null,cleanup:m.cleanup??null,partialArtifacts:m.partialArtifacts??[]});done(e);}
      if(m.result){
        if(!deadlineExpired)done(null,m.result);
        else{
          const e=lhFail064('LIGHTHOUSE_TIMEOUT','Lighthouse returned a result after its deadline');
          Object.assign(e,{effectUnknown:false,cleanup:m.result.cleanup??null,partialArtifacts:m.result.artifacts??[],lateResult:true});
          done(e);
        }
      }
    });
    const failed=async e=>{if(settled||finishing||deadlineExpired)return;finishing=true;e.effectUnknown=dispatched;e.cleanup=await closeOwned();done(e);};
    worker.on('error',e=>{void failed(lhFail064('LIGHTHOUSE_WORKER_FAILED',String(e.message).slice(0,400)));});
    worker.on('exit',code=>{void failed(lhFail064('LIGHTHOUSE_WORKER_FAILED',`Lighthouse worker exited (${code}) without a result`));});
  });
}
async function dispatch(o={},operation){
  if(!o||typeof o!=='object'||Array.isArray(o))throw lhFail064('INVALID_ARGUMENT','Lighthouse options object required');
  const allowed=operation==='replay'?offlineSchema.properties:activeSchema.properties;
  if(Object.keys(o).some(k=>!Object.hasOwn(allowed,k)))throw lhFail064('INVALID_ARGUMENT','Unknown Lighthouse option');
  if(operation==='collect'&&(o.jsonOutput!==undefined||o.artifactsOutput!==undefined))throw lhFail064('INVALID_ARGUMENT','Collect-only uses output for its capture; separate report paths are not applicable');
  positive(o.maxAudits,30,200);
  const selection=validateLighthouseOptions064(o),timeoutMs=positive(o.timeoutMs,120000,600000),maxBytes=positive(o.maxBytes,64*1024**2,256*1024**2);
  if(o.acknowledgeCost!==true)throw lhFail064('WARNING_ACK_REQUIRED','HIGH COST / SENSITIVE: acknowledgeCost:true required');
  if(selection.storage==='clear'&&o.acknowledgeStorageReset!==true)throw lhFail064('WARNING_ACK_REQUIRED','Storage reset requires acknowledgeStorageReset:true');
  if(o.vmLabel!==undefined&&(typeof o.vmLabel!=='string'||o.vmLabel.length>120))throw lhFail064('INVALID_ARGUMENT','Invalid VM label');
  if(o.environmentDiagnostics!==undefined&&typeof o.environmentDiagnostics!=='boolean')throw lhFail064('INVALID_ARGUMENT','Invalid environmentDiagnostics');
  if(o.maxGPUDevices!==undefined&&(!Number.isSafeInteger(o.maxGPUDevices)||o.maxGPUDevices<1||o.maxGPUDevices>1024||o.environmentDiagnostics!==true))throw lhFail064('INVALID_ARGUMENT','maxGPUDevices requires environmentDiagnostics and1..1024');
  if(typeof o.output!=='string'||!o.output)throw lhFail064('INVALID_ARGUMENT','Fresh output path required');
  const offline=operation==='replay';let localEndpoint,steps;
  if(offline){if(typeof o.file!=='string'||!o.file)throw lhFail064('INVALID_ARGUMENT','Capture file required');if(['port','pageURL','url','steps','profile','storage','throttling','cpuSlowdownMultiplier','artifactsOutput','environmentDiagnostics'].some(k=>o[k]!==undefined))throw lhFail064('INVALID_ARGUMENT','Replay retains original capture settings; only audit/category result projections may be selected');}
  else{
    localEndpoint=endpoint(o);
    if(o.url!==undefined)httpURL(o.url);
    if(o.pageURL!==undefined)httpURL(o.pageURL);
    if(o.url!==undefined&&o.pageURL!==undefined)throw lhFail064('INVALID_ARGUMENT','Choose a preparation URL or an exact existing page, not both');
    steps=o.steps??[{type:selection.mode,name:selection.mode,
      ...(selection.mode==='navigation'?{url:o.url??o.pageURL}:{}),
      ...(selection.mode==='timespan'?{actions:[],durationMs:100}:{})}];
    validateLighthouseSteps064(steps);
    if(!o.pageURL&&!o.url&&steps[0].type!=='navigation')
      throw lhFail064('INVALID_ARGUMENT','An owned page must begin with a navigation or preparation URL');

    if(o.pageURL&&o.acknowledgeBrowserScope!==true)throw lhFail064('WARNING_ACK_REQUIRED','Auditing an existing exact page requires acknowledgeBrowserScope:true');
  }
  const p=lighthouseLocation064();if(!p.available)throw lhFail064('PROVIDER_UNAVAILABLE',p.reason);
  if(!offline){const modes=new Set(steps.filter(s=>s.type!=='action').map(s=>s.type));for(const mode of modes)await planLighthouseAudit064({...o,mode});}
  const output=o.output,jsonOutput=operation==='collect'?undefined:(o.jsonOutput??`${output}.json`),artifactsOutput=operation==='collect'?output:o.artifactsOutput;
  if(offline&&[output,jsonOutput,artifactsOutput].filter(Boolean).some(f=>path.resolve(f)===path.resolve(o.file)))throw lhFail064('INVALID_ARGUMENT','Output may not replace input capture');
  const release=localEndpoint?await acquireEndpoint(localEndpoint):async()=>{};let reserved,delivered,error;
  try{
    reserved=await reserveOutputs([operation==='collect'?null:output,jsonOutput,artifactsOutput]);
    const result=await runWorker({operation,options:{...o,steps,mode:selection.mode,output,jsonOutput,artifactsOutput,maxBytes},outputFiles:reserved.map(x=>({file:x.file,fd:x.handle.fd})),endpoint:localEndpoint},{timeoutMs,endpoint:localEndpoint});
    if(result.flow){const steps=result.flow.steps.map((step,i)=>({index:i,name:step.name,...summarizeLighthouse064(step.lhr,{maxAudits:o.maxAudits??30})}));delivered={...result,flow:undefined,steps};}
    else delivered=result;
  }catch(e){error=e;if(reserved){e.reservedOutputs=reserved.map(x=>x.file);e.providerRecovery={kind:'lighthouse-job',reservedOutputs:e.reservedOutputs,completedArtifacts:(e.partialArtifacts??[]).map(x=>typeof x==='string'?x:x.file).filter(x=>typeof x==='string').slice(0,3),step:e.step??null,requestedDispatches:e.requestedDispatches??[],applicationVerification:e.applicationVerification??null,cleanup:e.cleanup??null,lateResult:e.lateResult===true,meaning:'Reserved files may be empty or partial. Inspect before retry; no automatic action replay.'};}}
  const cleanup=await Promise.allSettled([...(reserved??[]).map(x=>x.handle.close()),release()]);
  const problems=cleanup.flatMap((r,i)=>r.status==='rejected'?[{resource:i===(reserved??[]).length?'endpoint':'output',code:r.reason?.code??'RELEASE_FAILED'}]:[]);
  if(error){if(problems.length)error.providerRecovery={...error.providerRecovery,cleanupWarnings:problems};throw error;}
  return problems.length?{...delivered,cleanupWarnings:problems}:delivered;
}
export const runLighthouseFlow064=o=>dispatch(o,'audit');
export const collectLighthouseArtifacts064=o=>dispatch(o,'collect');
export const auditLighthouseArtifacts064=o=>dispatch(o,'replay');
export const analyzeLighthouseTrace064=o=>dispatch({...o,categories:['performance']},'replay');
export async function runLighthouseAudit064(o){
  const r=await dispatch(o,'legacy');
  return {...r,legacy:undefined,...r.legacy,kind:'lighthouse061',reportPath:o.output,limits:'Optional Chromium provider. See steps/coverage and JSON for all states, not only legacy issues. Provider requests and page effects may occur; no security/correctness certification.'};
}
const postSchema={type:'object',additionalProperties:false,minProperties:1,
 anyOf:[{required:['selector']},{required:['url']}],dependencies:{count:['selector'],text:['selector'],value:['selector'],textMode:['text']},
 not:{required:['count'],anyOf:[{required:['text']},{required:['value']}]},properties:{selector:{type:'string',minLength:1,maxLength:2000},text:{type:'string',minLength:1,maxLength:10000},textMode:{enum:['rendered-equals','dom-contains'],default:'rendered-equals'},stabilityMs:{type:'integer',minimum:0,maximum:29999},requireChange:{type:'boolean',description:'Require an unsatisfied baseline before dispatch.'},url:{type:'string'},count:{type:'integer',minimum:0,maximum:1000},value:{type:'string',maxLength:10000}}};
const actionSchema={type:'object',additionalProperties:false,required:['kind','postcondition'],properties:{kind:{enum:['click','fill','select','check','scroll','wait']},selector:{type:'string',minLength:1,maxLength:2000},value:{type:'string',maxLength:10000},timeoutMs:{type:'integer',minimum:1,maximum:30000},postcondition:postSchema}};
const properties={...lighthouseSelectionProperties064,url:{type:'string'},pageURL:{type:'string'},port:{type:'integer',minimum:1,maximum:65535},output:{type:'string',minLength:1},jsonOutput:{type:'string',minLength:1},artifactsOutput:{type:'string',minLength:1},file:{type:'string',minLength:1},acknowledgeCost:{const:true},acknowledgeBrowserScope:{const:true},acknowledgeStorageReset:{const:true},environmentDiagnostics:{type:'boolean'},maxGPUDevices:{type:'integer',minimum:1,maximum:1024},timeoutMs:{type:'integer',minimum:1,maximum:600000},maxBytes:{type:'integer',minimum:1,maximum:268435456},vmLabel:{type:'string',maxLength:120},steps:{type:'array',minItems:1,maxItems:30,items:{type:'object',additionalProperties:false,required:['type'],properties:{type:{enum:['navigation','snapshot','timespan','action']},url:{type:'string'},name:{type:'string',maxLength:120},durationMs:{type:'integer',minimum:1,maximum:30000},actions:{type:'array',maxItems:30,items:actionSchema},action:actionSchema,postcondition:postSchema}}}};
const activeSchema={type:'object',additionalProperties:false,required:['output','port','acknowledgeCost'],properties:Object.fromEntries(Object.entries(properties).filter(([k])=>k!=='file'))};
const offlineSchema={type:'object',additionalProperties:false,required:['file','output','acknowledgeCost'],properties:Object.fromEntries(Object.entries(properties).filter(([k])=>['file','output','jsonOutput','acknowledgeCost','timeoutMs','maxBytes','maxAudits','audits','categories'].includes(k)))};
export const lighthouse064Dispatch={planLighthouseAudit:planLighthouseAudit064,runLighthouseFlow:runLighthouseFlow064,collectLighthouseArtifacts:collectLighthouseArtifacts064,auditLighthouseArtifacts:auditLighthouseArtifacts064,analyzeLighthouseTrace:analyzeLighthouseTrace064,queryLighthouseResult:queryLighthouseResult064,compareLighthouseResults:compareLighthouseResults064};
export const lighthouse064Schemas={planLighthouseAudit:lighthousePlanSchema064,runLighthouseFlow:activeSchema,collectLighthouseArtifacts:activeSchema,auditLighthouseArtifacts:offlineSchema,analyzeLighthouseTrace:offlineSchema,queryLighthouseResult:lighthouseQuerySchema064,compareLighthouseResults:lighthouseCompareSchema064};
export {activeSchema as lighthouseAuditSchema064};
