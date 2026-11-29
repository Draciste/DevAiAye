// Small explicit execution probe, not a model-inference benchmark or hardware certification.
import {scriptValue} from './script-data.mjs';
import {inspectData066} from './data-boundary066.mjs';
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function validateCompute071(options={}) {
 inspectData066(options,{maxBytes:4096,maxNodes:40,phase:'input'});
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['backend','powerPreference','workItems','iterations','warmup','timeoutMs','acknowledgeCost'].includes(k)))throw Error('Invalid compute options');
 const q={backend:'both',powerPreference:'default',workItems:4096,iterations:3,warmup:1,timeoutMs:10000,...options};
 if(!['cpu','webgpu','both'].includes(q.backend)||!['default','low-power','high-performance'].includes(q.powerPreference)||!integer(q.workItems,64,65536)||!integer(q.iterations,1,20)||!integer(q.warmup,0,5)||!integer(q.timeoutMs,100,30000))throw Error('Invalid compute bounds');
 if(q.acknowledgeCost!==true)throw Object.assign(Error('HIGH COST: allocates owned compute resources and executes bounded CPU/GPU work; acknowledgeCost:true required'),{code:'WARNING_ACK_REQUIRED'});
 return q;
}
// Serialized in the selected document; standard browser APIs only. Never fetches models/code.
export async function computeRuntime071(q) {
 const began=performance.now(),deadline=began+q.timeoutMs,resources=[];
 let closed=false,device=null,cleanupState='completed';
 const now=()=>performance.now(),remaining=()=>deadline-now();
 const timed=async(p,onLate)=>{let timer;const pending=Promise.resolve(p).then(value=>{if(closed){try{onLate?.(value);}catch{}throw Error('deadline');}return value;});try{if(remaining()<=0){closed=true;pending.catch(()=>{});throw Error('deadline');}return await Promise.race([pending,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('deadline')),remaining());})]);}finally{clearTimeout(timer);}};
 const expected=(i,seed=0)=>((Math.imul(i,17)+23)^0x5a5a5a5a^seed)>>>0;
 const summary=samples=>{const sorted=[...samples].sort((a,b)=>a-b),n=sorted.length;return {samplesMs:samples,minMs:n?sorted[0]:null,medianMs:n?(n%2?sorted[(n-1)/2]:sorted[n/2-1]/2+sorted[n/2]/2):null,maxMs:n?sorted[n-1]:null};};
 const env=()=>({document:String(performance.timeOrigin),secureContext:globalThis.isSecureContext===true,visibility:document.visibilityState,focused:document.hasFocus(),crossOriginIsolated:globalThis.crossOriginIsolated===true,clock:'performance.now; milliseconds relative to document timeOrigin'});
 const result={kind:'compute-probe071',source:env(),workload:{id:'u32-index-affine-xor-seeded-v2',workItems:q.workItems,iterations:q.iterations,warmup:q.warmup,bytesPerBuffer:q.workItems*4,gpuSeedBytes:4},wasm:{state:'unavailable'},cpu:{state:'not_requested'},webgpu:{state:'not_requested'},limits:['Compute/readback verifies this small fixed workload, not arbitrary models, renderer presentation, hardware acceleration, driver fitness or sustained-load stability.','CPU timings are host loops; GPU timings include dispatch and buffer readback. They are not equivalent throughput or a speedup ratio.','Page-realm APIs and metadata may be modified by the page. No models, libraries, remote code, browser flags or profile settings are loaded/changed.','Cooperative deadlines cannot interrupt a blocked browser main thread or broken GPU driver.']};
 try {
  try{if(typeof WebAssembly==='object') {const bytes=new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,127,3,2,1,0,7,10,1,6,97,110,115,119,101,114,0,0,10,6,1,4,0,65,42,11]);const w=await timed(WebAssembly.instantiate(bytes));result.wasm={state:w.instance.exports.answer()===42?'verified':'mismatch',expected:42,actual:w.instance.exports.answer()};}}catch(e){result.wasm={state:e.message==='deadline'?'timeout':'failed',reason:'Fixed Wasm compilation/execution did not complete successfully; underlying cause unknown.'};}
  if(q.backend!=='webgpu'){
   const setup=now(),output=new Uint32Array(q.workItems);result.cpu={state:'running',setupMs:now()-setup};const samples=[];
   for(let run=0;run<q.warmup+q.iterations;run++){
    if(remaining()<=0)throw Error('deadline');const start=now();for(let i=0;i<output.length;i++)output[i]=expected(i);const duration=now()-start;
    let mismatch=null;for(let i=0;i<output.length;i++)if(output[i]!==expected(i)){mismatch=i;break;}
    if(mismatch!==null){result.cpu={...result.cpu,state:'mismatch',index:mismatch,...summary(samples)};break;}
    if(run>=q.warmup)samples.push(duration);
   }
   if(result.cpu.state==='running')result.cpu={...result.cpu,state:'verified',...summary(samples),verification:'All output elements checked on every measured and warmup run'};
  }
  if(q.backend!=='cpu'){
   result.webgpu={state:'unavailable',apiPresent:!!navigator.gpu,requestedPowerPreference:q.powerPreference,adapter:'not_requested',device:'not_requested',compute:'not_requested',hardwareAcceleration:'unknown',selectionLimit:'Browser-selected adapter; preference is a hint, not physical GPU identity or a complete multi-GPU inventory.'};
   if(navigator.gpu){
    const start=now();const adapter=await timed(navigator.gpu.requestAdapter(q.powerPreference==='default'?{}:{powerPreference:q.powerPreference}));
    if(!adapter)result.webgpu={...result.webgpu,adapter:'unavailable'};
    else {
     const info=adapter.info??{},text=v=>typeof v==='string'?v.slice(0,256):null;
     result.webgpu={...result.webgpu,adapter:'available',adapterInfo:{vendor:text(info.vendor),architecture:text(info.architecture),device:text(info.device),description:text(info.description),fallback:typeof info.isFallbackAdapter==='boolean'?info.isFallbackAdapter:typeof adapter.isFallbackAdapter==='boolean'?adapter.isFallbackAdapter:null}};
     device=await timed(adapter.requestDevice(),d=>d?.destroy());result.webgpu.device='created';
     const gpu=device,bytes=q.workItems*4;
     const storage=gpu.createBuffer({size:bytes+4,usage:128|4|8});resources.push(storage);
     const read=gpu.createBuffer({size:bytes,usage:1|8});resources.push(read);
     const module=gpu.createShaderModule({code:'@group(0) @binding(0) var<storage,read_write> data:array<u32>; @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3<u32>) { let i=id.x; let count=arrayLength(&data)-1u; if (i<count) { data[i]=(i*17u+23u)^0x5a5a5a5au^data[count]; } }'});
     const pipeline=await timed(gpu.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}}));
     const binding=gpu.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:storage}}]});
     const setupMs=now()-start,samples=[];let mismatch=null;
     for(let run=0;run<q.warmup+q.iterations;run++){
      if(remaining()<=0)throw Error('deadline');const startRun=now();gpu.queue.writeBuffer(storage,bytes,Uint32Array.of(run));const encoder=gpu.createCommandEncoder(),pass=encoder.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,binding);pass.dispatchWorkgroups(Math.ceil(q.workItems/64));pass.end();encoder.copyBufferToBuffer(storage,0,read,0,bytes);gpu.queue.submit([encoder.finish()]);
      await timed(read.mapAsync(1));const values=new Uint32Array(read.getMappedRange());
      const duration=now()-startRun;if(values.length!==q.workItems)mismatch=values.length;for(let i=0;mismatch===null&&i<values.length;i++)if(values[i]!==expected(i,run)){mismatch=i;break;}read.unmap();
      if(mismatch!==null)break;if(run>=q.warmup)samples.push(duration);
     }
     result.webgpu={...result.webgpu,state:mismatch===null?'verified':'mismatch',compute:mismatch===null?'readback-verified':'readback-mismatch',setupMs,...summary(samples),...(mismatch===null?{}:{mismatchIndex:mismatch}),verification:'All returned u32 elements checked after each dispatch; buffer mapping awaited'};
    }
   }
  }
 } catch(e){result.failure={state:e?.message==='deadline'?'timeout':'failed',stage:result.webgpu.device==='created'?'gpu-execution':result.webgpu.adapter==='available'?'gpu-device':result.webgpu.apiPresent?'gpu-adapter':result.cpu.state==='running'?'cpu':'setup',reason:'Requested bounded probe did not complete; no automatic retry or hardware cause inferred.'};if(result.cpu.state==='running')result.cpu.state='incomplete';if(result.webgpu.device==='created'||result.webgpu.adapter==='available')result.webgpu.state=result.failure.state;}
 finally {closed=true;for(const r of resources){try{if(r.mapState==='mapped')r.unmap();}catch{cleanupState='partial';}try{r.destroy();}catch{cleanupState='partial';}}try{device?.destroy();}catch{cleanupState='partial';}result.cleanup={ownedBuffers:resources.length,device:device?'destroy-requested':'not-created',state:cleanupState,lateDevice:'If requestDevice resolves after deadline, destruction is requested then; a future cleanup failure cannot be observed in this returned snapshot.'};}
 result.finishedSource=env();result.elapsedMs=now()-began;result.state=result.failure||cleanupState!=='completed'?'incomplete':result.cpu.state==='mismatch'||result.webgpu.state==='mismatch'||result.wasm.state==='mismatch'?'mismatch':'completed';result.requestedBackends={cpu:q.backend==='webgpu'?'not-requested':result.cpu.state,webgpu:q.backend==='cpu'?'not-requested':result.webgpu.state,verified:(q.backend==='webgpu'||result.cpu.state==='verified')&&(q.backend==='cpu'||result.webgpu.state==='verified')};return result;
}
export const compute071Methods={
 async probeCompute071(tabId,options={}){
  const q=validateCompute071(options),lease=this.leases?.get(tabId);if(!lease)throw Error('Active claimed tab required');
  const before=await this.identity(tabId);
  const result=await this.run(await this.targetCode(tabId,`return target.evaluate(${computeRuntime071.toString()},${scriptValue(q)});`),{timeoutMs:q.timeoutMs+15000});
  const after=await this.identity(tabId);if(before.url!==after.url||before.document!==after.document||this.leases.get(tabId)!==lease||result?.source?.document!==before.document||result?.finishedSource?.document!==before.document)throw Error('Compute probe source changed; result unavailable; reconcile before repeating');
  inspectData066(result,{maxBytes:131072,maxNodes:1000,phase:'output'});return {...result,source:{tabId,...result.source}};
 },
 async probeComputeAdapters071(tabId,options={}){
  inspectData066(options,{maxBytes:4096,maxNodes:64,phase:'input'});
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['preferences','workItems','iterations','warmup','timeoutMs','acknowledgeCost'].includes(k)))throw Error('Invalid adapter probe options');
  const {preferences=['default','low-power','high-performance'],...rest}=options;
  if(!Array.isArray(preferences)||preferences.length<1||preferences.length>3||new Set(preferences).size!==preferences.length||preferences.some(p=>!['default','low-power','high-performance'].includes(p)))throw Error('Invalid adapter preferences');
  const requested=preferences.slice();for(const p of requested)validateCompute071({...rest,powerPreference:p,backend:'webgpu'});
  const lease=this.leases?.get(tabId);if(!lease)throw Error('Active claimed tab required');const source=await this.identity(tabId),results=[];
  if(this.leases.get(tabId)!==lease)throw Error('Adapter probe claim changed before dispatch');
  for(const preference of requested){const current=await this.identity(tabId);if(current.document!==source.document||current.url!==source.url||this.leases.get(tabId)!==lease)throw Error('Adapter probe source changed between preferences');results.push(await this.probeCompute071(tabId,{...rest,backend:'webgpu',powerPreference:preference}));}
  return {kind:'compute-adapter-preferences071',source:{tabId,document:source.document},preferences:requested,results,distinctPhysicalGPUs:'unknown',coverage:'Browser requests for selected power preferences, sequentially; not a GPU enumeration. Different preferences can select the same physical, virtual or software device. Adapter strings are neither stable nor unique identities. A VM can expose only a subset or virtual projection of host GPUs.',cost:'Up to three explicit compute probes; no parallel GPU workloads, automatic driver/flag changes or new host inventory.'};
 }
};
const computeProperties={workItems:{type:'integer',minimum:64,maximum:65536},iterations:{type:'integer',minimum:1,maximum:20},warmup:{type:'integer',minimum:0,maximum:5},timeoutMs:{type:'integer',minimum:100,maximum:30000},acknowledgeCost:{const:true}};
export const compute071Schemas={probeCompute071:{type:'object',additionalProperties:false,properties:{...computeProperties,backend:{enum:['cpu','webgpu','both']},powerPreference:{enum:['default','low-power','high-performance']}},required:['acknowledgeCost']},probeComputeAdapters071:{type:'object',additionalProperties:false,properties:{...computeProperties,preferences:{type:'array',minItems:1,maxItems:3,uniqueItems:true,items:{enum:['default','low-power','high-performance']}}},required:['acknowledgeCost']}};
