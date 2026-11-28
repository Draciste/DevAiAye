import {dataProperty066} from './data-boundary066.mjs';
const get=dataProperty066;
const isObservation=value=>get(value,'kind')==='content-observation084';
const hasCompactOriginal=value=>isObservation(value)&&get(value,'detail')==='compact'&&get(get(value,'original'),'retained')===true;

function portableObservation(value){
 if(!get(value,'continuation'))return value;
 return {...value,continuation:null,continuationCapability:{state:'unavailable-from-checkpoint',reason:'exact-client-process-local',next:'Start a new observation for the same claimed tab without reloading or replaying an action.'}};
}

async function materializeReadiness(browser,value){
 const handle=get(get(value,'original'),'handle');
 const saved=await browser.readObservation082({handle,action:'full',acknowledgeCost:true});
 if(get(saved,'kind')!=='retained-observation-full082'||!isObservation(get(saved,'value'))){
  throw Object.assign(Error('Retained readiness original unavailable'),{code:'READINESS_ORIGINAL_UNAVAILABLE',dispatch:'command-completed',effectUnknown:false});
 }
 return {handle,full:saved.value};
}

// A persisted workflow must carry the acquired evidence across clients. Keep
// the wrapper's dependence/completeness decision and never reobserve the page.
export async function checkpointReadiness089(browser,value){
 const wrapped=!isObservation(value)&&isObservation(get(value,'result'));
 const observation=wrapped?get(value,'result'):value;
 if(!isObservation(observation))return value;
 if(!hasCompactOriginal(observation))return wrapped?{...value,result:portableObservation(observation)}:portableObservation(observation);
 let materialized;
 try{materialized=await materializeReadiness(browser,observation);}catch{
  const result={...portableObservation(observation),original:{retained:false,reason:'checkpoint-original-unavailable'}};
  const prior=wrapped&&Array.isArray(value.incompleteness)?value.incompleteness:[];
  return {...(wrapped?value:{}),batchIncomplete:true,result,incompleteness:[...prior,{path:'result.original',reason:'checkpoint-original-unavailable',blocking:true}],
   stepDiagnostic:{phase:'readiness',state:'original-unavailable',reason:'checkpoint-original-unavailable',partialAccepted:false}};
 }
 const diagnostic=get(observation,'stepDiagnostic');
 const result={...portableObservation(materialized.full),...(diagnostic?{stepDiagnostic:diagnostic}:{}),compactDelivery:{state:'full-for-checkpoint',source:'original-acquisition',continuationScope:'process-local'}};
 // Failure to release an in-memory copy cannot invalidate the complete copy.
 await browser.readObservation082({handle:materialized.handle,action:'release'}).catch(()=>{});
 return wrapped?{...value,result}:result;
}

// Materialize process-local originals before a one-shot CLI exits. This changes
// delivery only, never reobserves the browser or retries an action.
export async function completeCliReadiness086(browser,result){
 const seen=new Set();
 async function visit(v){if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);
  if(get(v,'kind')==='content-observation084'){
   if(hasCompactOriginal(v)){
    const {handle,full}=await materializeReadiness(browser,v);
    const diagnostic=get(v,'stepDiagnostic');
    for(const k of Object.keys(v))delete v[k];Object.assign(v,full,{...(diagnostic?{stepDiagnostic:diagnostic}:{}),compactDelivery:{state:'full-returned-process-exits',reason:'Use a long-lived MCP/library client for compact output with a usable retained original; no browser recollection.'}});
    await browser.readObservation082({handle,action:'release'});
   }return;
  }
  await visit(get(v,'observation'));await visit(get(v,'result'));await visit(get(v,'full'));
  const steps=get(v,'steps');if(Array.isArray(steps))for(const step of steps)await visit(get(step,'result'));
 }
 await visit(result);return endCliReadiness084(result);
}
// A short-lived CLI process cannot export usable coordinator-local continuations.
// Inspect only known protocol envelopes; arbitrary page contents are not rewritten.
export function endCliReadiness084(result){
 const get=(v,k)=>dataProperty066(v,k),seen=new Set();
 function visit(v){if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);
  if(get(v,'kind')==='content-observation084'){
   if(get(v,'continuation')){v.continuation=null;v.continuationCapability={state:'unavailable-after-cli-exit',reason:'exact-client-process-local',next:'Use a long-lived MCP/library client for continuation, or start a new live observation of the same claimed tab. Do not reload/replay the original action.'};}
   return;
  }
  visit(get(v,'observation'));visit(get(v,'result'));
  const full=get(v,'full');if(full)visit(full);
  const steps=get(v,'steps');if(Array.isArray(steps))for(const step of steps)visit(get(step,'result'));
 }
 visit(result);return result;
}

export function endCliReadinessError084(error){
 if(dataProperty066(dataProperty066(error,'handle'),'kind')==='content-observation084'){
  delete error.handle;error.continuationCapability={state:'unavailable-after-cli-exit',reason:'exact-client-process-local'};
  error.recovery='Reconcile the retained original tab/navigation receipt. This CLI observer ends with the process; use a new live observation without reload/action replay, or a long-lived MCP/library client.';
 }
 return error;
}
