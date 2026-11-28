// Trusted caller functions only, in the existing named isolated world. Not a sandbox.
export function jobRuntime(req,fn){
 const key=Symbol.for('DevAiAye.jobs.v1'),jobs=globalThis[key]??=new Map(),now=Date.now(),identity={url:location.href,document:String(performance.timeOrigin)};
 if(req.expectedIdentity&&(identity.document!==req.expectedIdentity.document||identity.url!==req.expectedIdentity.url))return {error:'source_changed_before_dispatch',identity};
 const copy=(value,max)=>{const text=JSON.stringify(value??null);if(new TextEncoder().encode(text).length>max)return {truncated:true,value:null};return {truncated:false,value:JSON.parse(text)};};
 const view=j=>({id:j.id,state:j.state,startedAt:j.startedAt,endedAt:j.endedAt??null,expiresAt:j.expiresAt,cancellation:j.controller.signal.aborted?'requested':'not-requested',stopConfirmed:j.state==='stopped',progress:j.progress,result:j.result??null,resultTruncated:j.resultTruncated??false,error:j.error??null,contract:j.contract??null,identity,limits:['Cooperative cancellation does not roll back effects or prove spawned work stopped','Browser timers may be throttled; synchronous work can block before yielding','A selected predicate transition does not prove causation or all effects']});
 for(const [id,j]of jobs)if(j.endedAt&&now-j.endedAt>300000)jobs.delete(id);
 if(req.op==='start'){
  if(jobs.has(req.id))return {error:'job_already_exists',identity};if(jobs.size>=8)return {error:'job_registry_full',identity};if(typeof fn!=='function')return {error:'function_required',identity};
  let contract=null;if(req.postcondition){try{const nodes=document.querySelectorAll(req.postcondition.selector);if(nodes.length!==1)return {error:'postcondition_scope_not_unique',identity};contract={selector:req.postcondition.selector,text:req.postcondition.text,before:String(nodes[0].textContent??'').includes(req.postcondition.text)};}catch{return {error:'postcondition_baseline_unavailable',identity};}}
  const j={id:req.id,state:'running',startedAt:now,expiresAt:now+req.ttlMs,controller:new AbortController(),progress:null,contract};jobs.set(j.id,j);
  const abort=reason=>{if(!j.endedAt){j.controller.abort(reason);j.state='stop-requested';}};
  j.timer=setTimeout(()=>abort('deadline'),req.ttlMs);
  Promise.resolve().then(()=>{if(j.controller.signal.aborted)throw Object.assign(new Error('Cancelled before caller dispatch'),{name:'AbortError'});return fn({signal:j.controller.signal,report:value=>{if(!j.endedAt){const p=copy(value,4096);j.progress=p.truncated?{truncated:true}:p.value;}}});}).then(value=>{const r=copy(value,req.maxResultBytes);j.result=r.value;j.resultTruncated=r.truncated;j.state='completed';},e=>{j.error={name:String(e?.name||'Error').slice(0,80)};j.state=j.controller.signal.aborted&&e?.name==='AbortError'?'stopped':'failed';}).catch(()=>{j.state='failed';j.error={name:'SerializationError'};}).finally(()=>{j.endedAt=Date.now();clearTimeout(j.timer);});
  return view(j);
 }
 const j=jobs.get(req.id);if(!j)return {error:'job_unavailable',identity};
 if(now>=j.expiresAt&&!j.endedAt&&!j.controller.signal.aborted){j.controller.abort('deadline');j.state='stop-requested';}
 if(req.op==='cancel'&&!j.endedAt){j.controller.abort('caller');j.state='stop-requested';}
 if(req.op==='close'){if(!j.endedAt){j.controller.abort('close');j.state='stop-requested';return {...view(j),closed:false};}jobs.delete(j.id);return {...view(j),closed:true};}
 return view(j);
}
