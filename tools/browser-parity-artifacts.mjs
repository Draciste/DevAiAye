import {scriptValue} from './script-data.mjs';
import {visualGeometry084,visualInputReceipt084} from './visual-input084.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {open,mkdir,lstat,link,realpath,unlink,mkdtemp,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {withArtifact,writeAll,captureBudget} from './browser-exports.mjs';
import {openLocalRegularFile,readableLocalOutputPath,sameLocalFileVersion} from './read061-diagnostic.mjs';
import {playwrightSelectorSyntaxError} from './feedback076.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const same=(a,b)=>a.document===b.document&&a.url===b.url;
const str=x=>typeof x==='string'&&x.length>0&&withinCodePoints(x,512);
function captureRefusal(code,message,phase,details){
 return Object.assign(Error(message),{code,dispatch:phase==='preflight'?'not-attempted':'completed',
  effectUnknown:false,diagnostic:{kind:'capture-result',phase,output:'not-published',...details}});
}

// Never expose a reserved or partially written PNG at the final name.
async function publishCapture(output,bytes,check){
 const destination=path.resolve(output),parent=path.dirname(destination);
 const directory=await realpath(parent);
 const temp=await mkdtemp(path.join(directory,'.devaiaye-capture-'));
 const source=path.join(temp,'capture.png');
 let linked=false,cleanup='removed';
 try{
  const file=await open(source,'wx',0o600);
  try{await writeAll(file,bytes);}finally{await file.close();}
  await check();
  if(await realpath(parent)!==directory)throw captureRefusal('CAPTURE_OUTPUT_UNAVAILABLE',
   'Screenshot destination directory changed','before-publication',{reason:'destination-changed'});
  const expected=await lstat(source);
  await check();
  try{await link(source,destination);linked=true;}catch(error){
   throw captureRefusal('CAPTURE_OUTPUT_UNAVAILABLE','Could not publish the complete screenshot at a new path',
    'before-publication',{reason:error.code==='EEXIST'?'destination-exists':'publication-unavailable',
     next:'Choose a fresh path on a local filesystem supporting hard links.'});
  }
  const actual=await lstat(destination).catch(()=>null);
  if(!actual?.isFile()||actual.ino!==expected.ino||actual.dev!==expected.dev||actual.size!==bytes.length)
   throw Object.assign(Error('Screenshot destination changed after publication'),{code:'CAPTURE_OUTPUT_CHANGED',effectUnknown:true});
 }finally{
  try{await unlink(source);}catch(error){if(error.code!=='ENOENT')cleanup='unconfirmed';}
  try{await rmdir(temp);}catch{cleanup='unconfirmed';}
 }
 return {output:destination,...(linked&&cleanup!=='removed'?{stagingCleanup:cleanup}:{})};
}

// Runs in Playwright. Return anticipated refusals over the successful transport;
// thrown command errors cannot carry application-specific structured metadata.
async function capturePNG(target,o,document,measure,invalidSelector){
 const now=()=>globalThis.performance?.now()??Date.now();
 const until=now()+o.captureTimeoutMs;
 const remaining=()=>Math.max(1,Math.floor(until-now()));
 const expired=()=>now()>=until;
 const timedOut=error=>error?.name==='TimeoutError';
 async function checkLocator(locator,field){
  try{return {count:await locator.count()};}
  catch(error){if(invalidSelector(error.message))return {refused:'argument',field};throw error;}
 }
 const environment=await target.evaluate(measure,{fonts:o.fonts,mode:o.mode});
 if(environment.document!==document)return {refused:'document-changed'};
 if(environment.invalidFont!==undefined)return {refused:'argument',field:'fonts/'+environment.invalidFont};
 let subject=target;
 if(o.mode==='element'){
  subject=target.locator(o.selector);
  const result=await checkLocator(subject,'selector');
  if(result.refused)return result;
  if(result.count!==1)return {refused:'geometry',reason:'selector-not-unique',matches:result.count};
 }
 const masks=[];
 for(const [index,selector] of o.mask.entries()){
  if(expired())return {refused:'deadline',phase:'preflight'};
  const locator=target.locator(selector),result=await checkLocator(locator,'mask/'+index);
  if(result.refused)return result;
  masks.push(locator);
 }
 if(expired())return {refused:'deadline',phase:'preflight'};
 let box;
 try{box=o.mode==='clip'?o.clip:o.mode==='element'?await subject.boundingBox({timeout:remaining()}):
  o.mode==='fullPage'?environment.scroll:environment.viewport;}
 catch(error){if(timedOut(error))return {refused:'deadline',phase:'preflight'};throw error;}
 if(!box||!Number.isFinite(box.width)||!Number.isFinite(box.height)||box.width<=0||box.height<=0)
  return {refused:'geometry',reason:'no-positive-box'};
 const scale=o.scale==='css'?1:environment.dpr;
 const width=Math.ceil(box.width*scale),height=Math.ceil(box.height*scale);
 if(width*height>o.maxPixels)return {refused:'pixel-budget',width,height};
 if(o.mode==='clip'&&(o.clip.x+o.clip.width>environment.viewport.width||o.clip.y+o.clip.height>environment.viewport.height))
  return {refused:'geometry',reason:'clip-outside-viewport'};
 if(expired())return {refused:'deadline',phase:'preflight'};
 const options={type:'png',scale:o.scale,animations:o.animations,caret:o.caret,mask:masks,timeout:remaining()};
 if(o.mode==='fullPage')options.fullPage=true;
 if(o.mode==='clip')options.clip=o.clip;
 let bytes;
 try{bytes=await subject.screenshot(options);}
 catch(error){if(timedOut(error))return {refused:'deadline',phase:'during-capture'};throw error;}
 if(bytes.length>o.maxBytes)return {refused:'transfer-budget',measuredBytes:bytes.length};
 const later=await target.evaluate(measure,null);
 const viewport=o.mode==='viewport'||o.mode==='clip';
 if(later.document!==document||later.viewport.width!==environment.viewport.width||later.viewport.height!==environment.viewport.height||
    later.dpr!==environment.dpr||(o.mode!=='element'&&(later.position.x!==environment.position.x||later.position.y!==environment.position.y))||
    (viewport&&JSON.stringify(later.visualGeometry)!==JSON.stringify(environment.visualGeometry)))
  return {refused:'viewport-changed'};
 return {base64:bytes.toString('base64'),environment:{...environment,capturePositionAfter:later.position},box};
}

export const parityBrowserMethods={
 async captureParityVisual(tabId,{output,mode='viewport',selector,clip,scale='device',mask=[],animations='allow',caret='hide',fonts=[],maxPixels=16000000,maxBytes=8388608,captureTimeoutMs=15000,acknowledgeCost=false}={},{signal}={}){
  if(!this.leases.has(tabId))throw Error('Explicit claim required');if(!['viewport','fullPage','element','clip'].includes(mode)||!['css','device'].includes(scale)||mode==='element'&&!str(selector)||mode!=='element'&&selector!==undefined||!Array.isArray(mask)||mask.length>32||mask.some(x=>!str(x))||!Array.isArray(fonts)||fonts.length>32||fonts.some(x=>!str(x))||!['allow','disabled'].includes(animations)||!['hide','initial'].includes(caret)||!Number.isSafeInteger(maxPixels)||maxPixels<1||maxPixels>64000000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>16777216)throw Error('Invalid capture options');
  if((mode==='fullPage'||maxPixels>16000000)&&acknowledgeCost!==true){this.warn(['Full-page or high-resolution screenshot can consume substantial browser memory and may contain sensitive content.']);const e=Error('Full-page/high-resolution screenshot requires acknowledgeCost:true');e.code='WARNING_ACK_REQUIRED';throw e;}
  if(typeof output!=='string'||!output||!Number.isSafeInteger(captureTimeoutMs)||captureTimeoutMs<1||captureTimeoutMs>50000)
   throw captureRefusal('CAPTURE_INVALID_ARGUMENT','Output path or captureTimeoutMs is invalid','preflight',{field:typeof output!=='string'||!output?'output':'captureTimeoutMs'});
  const validClip=clip&&['x','y','width','height'].every(k=>Number.isFinite(clip[k]))&&
   clip.x>=0&&clip.y>=0&&clip.width>0&&clip.height>0&&clip.width<=15360&&clip.height<=15360;
  if(mode==='clip'&&!validClip)throw captureRefusal('CAPTURE_INVALID_ARGUMENT','Capture requires a valid clip','preflight',{field:'clip'});
  const cancel=phase=>{
   if(signal?.aborted)throw captureRefusal('CAPTURE_CANCELLED','Capture was cancelled before publishing the PNG',phase,
    {reason:'caller-cancelled',...(phase==='preflight'?{}:{browserEffects:'capture-may-have-changed-scroll-or-animation'})});
  };
  cancel('preflight');
  const destination=path.resolve(output);
  try{await lstat(destination);throw captureRefusal('CAPTURE_OUTPUT_UNAVAILABLE','Screenshot destination already exists','preflight',{reason:'destination-exists'});}
  catch(error){if(error.code!=='ENOENT')throw error;}
  const before=await this.identity(tabId),lease=this.leases.get(tabId),startedAt=new Date().toISOString();
   const params={mode,selector,clip,scale,mask,animations,caret,fonts,maxPixels,maxBytes,captureTimeoutMs};
   const measure=`input=>{
    const fonts=[];
    for(const [index,font] of (input?.fonts??[]).entries()){
     try{fonts.push({font,available:document.fonts.check(font)});}
     catch(error){if(error.name==='SyntaxError')return {document:String(performance.timeOrigin),invalidFont:index};throw error;}
    }
    return {dpr:devicePixelRatio,viewport:{width:innerWidth,height:innerHeight},
    document:String(performance.timeOrigin),position:{x:scrollX,y:scrollY},visualGeometry:(${visualGeometry084.toString()})(),
    ...(input?{userAgent:navigator.userAgent,fonts,mode:input.mode,
     scroll:{width:Math.max(innerWidth,document.documentElement.scrollWidth,document.body?.scrollWidth||0),
      height:Math.max(innerHeight,document.documentElement.scrollHeight,document.body?.scrollHeight||0)}}:{})};}`;
   const body=`return (${capturePNG.toString()})(target,${scriptValue(params)},${scriptValue(before.document)},${measure},(${playwrightSelectorSyntaxError.toString()}));`;
   const r=await this.run(await this.targetCode(tabId,body),{timeoutMs:captureTimeoutMs+8000});
   if(r?.refused==='argument')throw captureRefusal('CAPTURE_INVALID_ARGUMENT','Invalid screenshot selector or font','preflight',
    {field:r.field,next:'Correct the indicated selector or font before requesting another capture.'});
   if(r?.refused==='deadline')throw captureRefusal('CAPTURE_DEADLINE','Screenshot ran out of capture time',r.phase,
    {limit:captureTimeoutMs,unit:'milliseconds',...(r.phase==='during-capture'?{browserEffects:'capture-may-have-changed-scroll-or-animation'}:{}),
     next:'Check target stability, use a smaller scope or select a suitable captureTimeoutMs and a longer caller deadline.'});
   if(r?.refused==='pixel-budget')throw captureRefusal('CAPTURE_PIXEL_LIMIT','Screenshot dimensions exceed maxPixels','preflight',
    {width:r.width,height:r.height,limit:maxPixels,unit:'pixels',next:'Choose a smaller element, clip or CSS scale, or explicitly increase maxPixels.'});
   if(r?.refused==='transfer-budget')throw captureRefusal('CAPTURE_BYTE_LIMIT','Screenshot exceeds maxBytes','after-capture',
    {measuredBytes:r.measuredBytes,limit:maxBytes,unit:'bytes',next:'Choose a smaller capture or explicitly increase maxBytes.'});
   if(r?.refused==='geometry')throw captureRefusal('CAPTURE_GEOMETRY_UNAVAILABLE','Screenshot target is ambiguous, has no usable geometry, or lies outside the viewport','preflight',
    {reason:r.reason,matches:r.matches,next:'Find one visible target or choose a clip inside the current viewport.'});
   if(r?.refused==='document-changed')throw captureRefusal('CAPTURE_SOURCE_CHANGED','Document changed before screenshot','preflight',{next:'Verify the selected document before requesting a new screenshot.'});
   if(r?.refused==='viewport-changed')throw captureRefusal('CAPTURE_SOURCE_CHANGED','Viewport or scroll changed during capture','after-capture',{next:'Re-observe geometry before requesting a new screenshot.'});
   const verifySource=async(phase,reobserve)=>{
    cancel(phase);
    const after=reobserve?await this.identity(tabId):null;
    const reason=this.leases.get(tabId)!==lease?'lease-changed':
     after&&!same(before,after)?before.document!==after.document?'document-changed':'url-changed':null;
    if(reason)throw captureRefusal('CAPTURE_SOURCE_CHANGED','Source changed during capture',phase,
     {reason,next:'Verify the selected document and claim before requesting a new screenshot.'});
    cancel(phase);
   };
   await verifySource('after-capture',true);
   if(typeof r?.base64!=='string')throw Error('Screenshot result unavailable');
   const bytes=Buffer.from(r.base64,'base64');
   if(bytes.length>maxBytes||bytes.length<24||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Invalid or oversized PNG');
   const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
   if(!width||!height||width*height>maxPixels)throw captureRefusal('CAPTURE_PIXEL_LIMIT','Captured PNG dimensions exceed maxPixels','after-capture',
    {width,height,limit:maxPixels,unit:'pixels',next:'Choose a smaller capture or explicitly increase maxPixels.'});
   const {document,scroll,visualGeometry,...environment}=r.environment;
   const visualInput=['viewport','clip'].includes(mode)&&visualGeometry?visualInputReceipt084({tabId,identity:before,geometry:visualGeometry,clip:clip??{x:0,y:0,...environment.viewport},pixels:{width,height},units:scale}):null;
   const artifact=await publishCapture(destination,bytes,()=>verifySource('before-publication',false));
   return {kind:'visual-capture',...artifact,captureTimeoutMs,resourceBudget:captureBudget(maxBytes,{measuredBytes:bytes.length}),...(visualInput?{visualInput}:{}),identity:before,environment:{...environment,mask,animations,caret,scale},coverage:{surface:mode,scope:'Rendered page content only; excludes browser chrome and OS UI',fullPage:mode==='fullPage'?'Current scrollable document; not a crawl of lazy-loaded or virtualized content and not every nested scroll container':'selected visible surface',clipUnits:clip?'viewport CSS pixels':null},clip:clip??null,startedAt,finishedAt:new Date().toISOString(),clockDomain:'UTC wall clock',dimensions:{width,height},bytes:bytes.length,sha256:hash(bytes),warnings:['Screenshot dimensions and bytes are checked after capture; browser rendering can consume more memory.','Font availability checks do not identify exact installed fonts; pixel comparisons are not semantic verification.','Screenshot may contain sensitive content.']};
 }
};

const traceRegistryPath=c=>{if(typeof c.dir!=='string'||!c.dir)throw Error('Persistent session directory required');return path.join(c.dir,'parity-action-trace.json');};
const traceRecord=async c=>{
 const {handle,stat}=await openLocalRegularFile(traceRegistryPath(c),16384);
 try{
  const bytes=Buffer.alloc(stat.size+1);
  let used=0;
  while(used<bytes.length){
   const {bytesRead}=await handle.read(bytes,used,bytes.length-used,used);
   if(!bytesRead)break;
   used+=bytesRead;
  }
  if(used!==stat.size||!sameLocalFileVersion(stat,await handle.stat()))throw Error('Trace ownership record changed');
  return {record:JSON.parse(bytes.subarray(0,used)),stat};
 }finally{await handle.close();}
};
const sameHandle=(a,b)=>a&&b&&['kind','id','tabId','session','connectionDocument'].every(k=>a[k]===b[k]);
const refusedBeforeDispatch=error=>error.effectUnknown!==true&&['not-attempted','not-dispatched'].includes(error.dispatch);
async function discardTraceReservation(file,owned){
 if(!owned)return 'unconfirmed';
 try{
  const current=await lstat(file);
  if(!current.isFile()||owned.dev!==current.dev||owned.ino!==current.ino||owned.birthtimeMs!==current.birthtimeMs)
   return 'changed';
  await unlink(file);
  return 'removed';
 }catch(error){return error.code==='ENOENT'?'absent':'unconfirmed';}
}
const elapsed=record=>{
 const start=Date.parse(record.startedAtUTC);
 return Number.isFinite(start)?Math.max(0,Date.now()-start):null;
};
async function finalizeTrace(client,handle,saved,{dir,file,retain}){
 let temporaryCleanup=retain?'retained':'removed',markerCleared=false,registryCleanup='retained';
 if(!retain){
  try{await unlink(file);await rmdir(dir);}catch{temporaryCleanup='unconfirmed';}
 }
 try{
  const body=`const h=${scriptValue(handle)},key='__devaiayeParityActionTrace045';return welcome.evaluate(({key,h})=>{const r=globalThis[key];if(!r||JSON.stringify(r.handle)!==JSON.stringify(h)||r.state!=='stopped')throw Error('Trace marker changed');delete globalThis[key];return true;},{key,h});`;
  markerCleared=await client.run(await client.targetCode(handle.tabId,body))===true;
 }catch{}
 if(markerCleared){
  try{
   const current=await lstat(traceRegistryPath(client));
   if(sameLocalFileVersion(saved.stat,current)){await unlink(traceRegistryPath(client));registryCleanup='removed';}
   else registryCleanup='changed';
  }catch{registryCleanup='unconfirmed';}
 }
 return {markerCleared,temporaryCleanup,registryCleanup,
  ...(temporaryCleanup==='removed'?{}:{temporaryPath:file,temporaryDirectory:dir})};
}
async function copyTrace(file,maxBytes,output){
 const {handle,stat}=await openLocalRegularFile(file,maxBytes);
 try{
  const digest=createHash('sha256'),buffer=Buffer.allocUnsafe(64*1024);
  let bytes=0;
  while(bytes<stat.size){
   const length=Math.min(buffer.length,stat.size-bytes);
   const {bytesRead}=await handle.read(buffer,0,length,bytes);
   if(!bytesRead)throw Error('Trace file ended during copy');
   const chunk=buffer.subarray(0,bytesRead);
   await writeAll(output,chunk);
   digest.update(chunk);
   bytes+=bytesRead;
  }
  if(!sameLocalFileVersion(stat,await handle.stat()))throw Error('Trace changed during copy');
  return {bytes,sha256:digest.digest('hex')};
 }finally{await handle.close();}
}
const requireFromRuntime=(await import('node:module')).createRequire(new URL('../runtime/package.json',import.meta.url));
const axeSource=requireFromRuntime.resolve('axe-core/axe.min.js');
const costly=(client,ok,message)=>{client.warn([message]);if(ok!==true){const e=Error(message+' Set acknowledgeCost:true.');e.code='WARNING_ACK_REQUIRED';throw e;}};
const claimed=(c,id)=>{const lease=c.leases.get(id);if(!lease)throw Error('Explicit claim required');return lease;};
Object.assign(parityBrowserMethods,{
 async auditParityAccessibility(tabId,{output,include=[],acknowledgeCost=false,maxBytes=8388608}={}){
  const lease=claimed(this,tabId);if(!Array.isArray(include)||include.length>32||include.some(x=>!str(x))||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>16777216)throw Error('Invalid audit options');costly(this,acknowledgeCost,'AXE ACCESSIBILITY AUDIT: injects analysis into the selected page, can be expensive and may include sensitive content.');
  const before=await this.identity(tabId);const body=`const include=${scriptValue(include)};if(await target.evaluate(()=>'axe' in window))throw Error('Page already has window.axe; refusing to replace it');const script=await target.addScriptTag({path:${scriptValue(axeSource)}});let result;try{result=await target.evaluate(async selectors=>{const axe=window.axe;if(!axe||typeof axe.run!=='function')throw Error('axe unavailable');try{return await axe.run(selectors.length?{include:selectors.map(s=>[s])}:document);}finally{if(window.axe===axe)delete window.axe;}},include);}finally{await script.evaluate(el=>el.remove()).catch(()=>{});}const text=JSON.stringify(result);if(Buffer.byteLength(text)>${maxBytes})throw Error('Audit result exceeds maxBytes after collection');return result;`;
  const result=await this.run(await this.targetCode(tabId,body),{timeoutMs:120000});const after=await this.identity(tabId);if(!same(before,after)||this.leases.get(tabId)!==lease)throw Error('Document or lease changed during audit');const bytes=Buffer.from(JSON.stringify(result));if(bytes.length>maxBytes||!Array.isArray(result?.violations)||!Array.isArray(result?.incomplete))throw Error('Invalid or oversized axe result');let artifact;if(output)artifact=await withArtifact(output,async f=>{await writeAll(f,bytes);return {bytes:bytes.length,sha256:hash(bytes)}});return {kind:'axe-accessibility-audit',resourceBudget:captureBudget(maxBytes,{measuredBytes:bytes.length}),identity:before,violations:result.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,helpUrl:v.helpUrl,nodeCount:v.nodes.length})),incomplete:result.incomplete.length,passes:result.passes?.length??null,artifact,warnings:['Automated findings are incomplete and not accessibility certification.','Analysis executes in the page; output can include sensitive content.','Frame coverage and availability follow axe and browser capabilities.']};
 },
 async captureParityHeap(tabId,{output,acknowledgeCost=false,maxBytes=16777216}={}){
  const lease=claimed(this,tabId);if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>67108864)throw Error('Invalid maxBytes');costly(this,acknowledgeCost,'HEAP SNAPSHOT: can pause the renderer, consume significant memory and expose sensitive data.');const before=await this.identity(tabId);
  return withArtifact(output,async f=>{const body=`return welcome.evaluate(async ({tabId,maxBytes,connectionDocument})=>{const self=await chrome.tabs.getCurrent(),contexts=await chrome.runtime.getContexts({contextTypes:['TAB'],documentIds:[connectionDocument]});if(!self||!contexts.some(c=>c.tabId===self.id))throw Error('Connection document changed');const status=await chrome.runtime.sendMessage({type:'getConnectionStatus'});const connections=(status?.connections||[]).filter(c=>c.connectedTabIds?.includes(self.id));if(connections.length!==1||!connections[0].connectedTabIds.includes(tabId))throw Error('Target not connected');const key='__devaiayeHeapCapture045';if(globalThis[key])throw Error('Heap capture already active in this connection');globalThis[key]=true;let parts=[],bytes=0,chunks=0,overflow=false,finished=false,progress=null;const encoder=new TextEncoder();const listener=(source,method,params)=>{if(source.tabId!==tabId||source.sessionId)return;if(method==='HeapProfiler.addHeapSnapshotChunk'){if(typeof params?.chunk!=='string'){overflow=true;parts=[];return;}chunks++;bytes+=encoder.encode(params.chunk).byteLength;if(bytes>maxBytes){overflow=true;parts=[];}else if(!overflow)parts.push(params.chunk);}else if(method==='HeapProfiler.reportHeapSnapshotProgress'&&params?.finished===true){finished=true;progress={done:params.done,total:params.total};}};chrome.debugger.onEvent.addListener(listener);try{try{await chrome.debugger.sendCommand({tabId},'HeapProfiler.enable',{});}catch(e){let code=e?.code;try{code??=JSON.parse(e?.message||String(e))?.code;}catch{}if(code===-32601)return {unsupported:true,protocolCode:-32601};throw e;}await chrome.debugger.sendCommand({tabId},'HeapProfiler.takeHeapSnapshot',{reportProgress:true});if(overflow)throw Error('Heap snapshot exceeded maxBytes or invalid chunk');if(!finished||chunks===0)throw Error('Heap snapshot completion or chunks not observed');const snapshot=parts.join('');return {snapshot,bytes:new TextEncoder().encode(snapshot).byteLength,chunks,progress};}finally{chrome.debugger.onEvent.removeListener(listener);delete globalThis[key];}},{tabId:${tabId},maxBytes:${maxBytes},connectionDocument:${scriptValue(lease.connectionDocument)}});`;
   const r=await this.run(await this.targetCode(tabId,body),{timeoutMs:180000});const after=await this.identity(tabId);if(!same(before,after)||this.leases.get(tabId)!==lease)throw Error('Document or lease changed during heap capture');if(r?.unsupported===true&&r.protocolCode===-32601){const e=Error('HeapProfiler is unavailable through this extension debugger connection; use a separately authorized portable Chromium Page if appropriate.');e.code='HEAP_PROFILER_UNSUPPORTED';e.protocolCode=-32601;throw e;}const bytes=Buffer.from(r.snapshot,'utf8');if(bytes.length!==r.bytes||bytes.length>maxBytes)throw Error('Invalid heap snapshot transport');const parsed=JSON.parse(r.snapshot),meta=parsed.snapshot?.meta;if(!Array.isArray(parsed.nodes)||!Array.isArray(meta?.node_fields)||!Array.isArray(meta?.node_types))throw Error('Unsupported heap snapshot structure');const fields=meta.node_fields,step=fields.length,ti=fields.indexOf('type'),si=fields.indexOf('self_size'),types=meta.node_types[ti];if(!step||ti<0||si<0||!Array.isArray(types)||parsed.nodes.length%step)throw Error('Malformed heap snapshot');const totals={};for(let i=0;i<parsed.nodes.length;i+=step){const name=types[parsed.nodes[i+ti]]??'unknown';const row=totals[name]??={count:0,selfSize:0};row.count++;row.selfSize+=parsed.nodes[i+si];}await writeAll(f,bytes);return {kind:'heap-snapshot',resourceBudget:captureBudget(maxBytes,{check:'while-collecting-chunks',measuredBytes:bytes.length}),identity:before,bytes:bytes.length,sha256:hash(bytes),summary:{nodeCount:parsed.nodes.length/step,byType:totals},chunks:r.chunks,progress:r.progress,warnings:['Heap snapshot summary reports recorded node counts and shallow sizes; it is not a dominator/retainer analysis or proof of a leak.','Collection and JSON parsing can use substantially more memory than the output limit.','Events are filtered by tab and connection, but another debugger on the same target could generate indistinguishable heap events.']};});
 },
 async startParityActionTrace(tabId,{acknowledgeCost=false,screenshots=true,snapshots=true,sources=false}={}){
  const lease=claimed(this,tabId);if([screenshots,snapshots,sources].some(x=>typeof x!=='boolean'))throw Error('Invalid trace options');costly(this,acknowledgeCost,'PLAYWRIGHT ACTION TRACE: context-wide, may include unrelated pages and private data and consume substantial resources.');
  const handle={kind:'parity-action-trace',id:randomUUID(),tabId,session:this.session,connectionDocument:lease.connectionDocument,startedAtUTC:new Date().toISOString()};
  const body=`const h=${scriptValue(handle)},key='__devaiayeParityActionTrace045';await welcome.evaluate(({key,h})=>{if(globalThis[key])throw Error('Trace marker already present');globalThis[key]={handle:h,state:'starting'};},{key,h});try{await target.context().tracing.start(${scriptValue({screenshots,snapshots,sources})});await welcome.evaluate(({key,h})=>{const r=globalThis[key];if(!r||JSON.stringify(r.handle)!==JSON.stringify(h)||r.state!=='starting')throw Error('Trace marker changed');r.state='active';},{key,h});return {started:true};}catch(e){await welcome.evaluate(({key,h})=>{const r=globalThis[key];if(r&&JSON.stringify(r.handle)===JSON.stringify(h)&&r.state==='starting')r.state='start-uncertain';},{key,h}).catch(()=>{});throw e;}`;
  const registryPath=traceRegistryPath(this);
  let reserved=false,reservation,attempted=false;
  try{
   const code=await this.targetCode(tabId,body);
   await mkdir(this.dir,{recursive:true,mode:0o700});
   const file=await open(registryPath,'wx',0o600);
   reserved=true;
   try{
    reservation=await file.stat();
    await file.writeFile(JSON.stringify(handle));
   }finally{await file.close();}
   attempted=true;
   const receipt=await this.run(code);
   if(receipt?.started!==true)throw Error('Trace start acknowledgement unavailable');
   return {handle,scope:'entire Playwright browser context',startedAtUTC:handle.startedAtUTC,
    recording:{screenshots,snapshots,sources},producerQuota:'unavailable',
    warnings:['Trace can contain other context pages and private data.']};
  }catch(error){
   error.phase='trace-start';
   if(!attempted||refusedBeforeDispatch(error)){
    error.dispatch='not-attempted';
    error.effectUnknown=false;
    if(reserved){
     error.registryCleanup=await discardTraceReservation(registryPath,reservation);
     if(['changed','unconfirmed'].includes(error.registryCleanup))error.registryPath=registryPath;
    }
   }else{
    Object.assign(error,{handle,effectUnknown:true,registryPath});
   }
   throw error;
  }
 },
 async stopParityActionTrace(handle,{output,acknowledgeCost=false,maxBytes=67108864,retainOversized=true}={}){
  if(!handle||handle.kind!=='parity-action-trace'||handle.session!==this.session)throw Error('Invalid trace handle');
  const lease=claimed(this,handle.tabId);
  if(lease.connectionDocument!==handle.connectionDocument)throw Error('Stale trace connection');
  const saved=await traceRecord(this);
  if(!sameHandle(saved.record,handle))throw Error('Unknown or foreign trace handle');
  if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>536870912||typeof retainOversized!=='boolean')throw Error('Invalid trace output limits');
  costly(this,acknowledgeCost,'STOP ACTION TRACE: writes a potentially private context-wide trace to temporary storage before checking maxBytes.');

  const dir=await mkdtemp(path.join(tmpdir(),'devaiaye-trace-'));
  const tmp=path.join(dir,'trace.zip');
  let stopped=false,dispatched=false,oversized=false,elapsedMs=null;
  try{
   const destination=await readableLocalOutputPath(output);
   const exported=await withArtifact(destination,async file=>{
    const body=`const h=${scriptValue(saved.record)},key='__devaiayeParityActionTrace045';await welcome.evaluate(({key,h})=>{const r=globalThis[key];if(!r||JSON.stringify(r.handle)!==JSON.stringify(h)||r.state!=='active')throw Error('Trace marker unavailable, foreign or uncertain');r.state='stopping';},{key,h});try{await target.context().tracing.stop({path:${scriptValue(tmp)}});await welcome.evaluate(({key,h})=>{const r=globalThis[key];if(!r||JSON.stringify(r.handle)!==JSON.stringify(h)||r.state!=='stopping')throw Error('Trace marker changed');r.state='stopped';},{key,h});return {stopped:true};}catch(e){await welcome.evaluate(({key,h})=>{const r=globalThis[key];if(r&&JSON.stringify(r.handle)===JSON.stringify(h)&&r.state==='stopping')r.state='stop-uncertain';},{key,h}).catch(()=>{});throw e;}`;
    const code=await this.targetCode(handle.tabId,body);
    dispatched=true;
    const receipt=await this.run(code,{timeoutMs:120000});
    if(receipt?.stopped!==true)throw Error('Trace stop acknowledgement unavailable');
    stopped=true;
    elapsedMs=elapsed(saved.record);
    const info=await lstat(tmp);
    if(!info.isFile())throw Error('Trace producer did not return a regular ZIP');
    if(info.size>maxBytes){
     oversized=true;
     throw Object.assign(Error('Generated trace ZIP exceeds maxBytes'),{code:'TRACE_OUTPUT_LIMIT',
      diagnostic:{kind:'data-boundary066',phase:'output',reason:'maxBytes',scope:'trace-zip-after-generation',
       observed:info.size,limit:maxBytes,next:'Use fewer trace sources or a shorter capture. Check cleanup or use the retained archive before repeating.'}});
    }
    const copied=await copyTrace(tmp,maxBytes,file);
    return {kind:'playwright-action-trace',...copied,scope:'browser context',
     resourceBudget:captureBudget(maxBytes,{check:'after-archive-generation',measuredBytes:copied.bytes})};
   });
   const cleanup=await finalizeTrace(this,saved.record,saved,{dir,file:tmp,retain:false});
   const {markerCleared,temporaryCleanup,registryCleanup}=cleanup;
   return {...exported,...cleanup,elapsedMs,warnings:[
    'Sensitive trace may include other context pages. Its network coverage depends on trace options.',
    ...(!markerCleared?['Trace was exported but marker cleanup is unconfirmed; ownership record retained.']:[]),
    ...(temporaryCleanup==='unconfirmed'?['Temporary trace cleanup is unconfirmed.']:[]),
    ...(['unconfirmed','changed'].includes(registryCleanup)?['Trace ownership record cleanup is unconfirmed.']:[])
   ]};
  }catch(error){
   if(!stopped&&refusedBeforeDispatch(error))dispatched=false;
   if(oversized){
    const cleanup=await finalizeTrace(this,saved.record,saved,{dir,file:tmp,retain:retainOversized});
    Object.assign(error,cleanup);
   }else if(dispatched){error.temporaryPath=tmp;error.temporaryDirectory=dir;}
   else{try{await rmdir(dir);}catch{error.temporaryDirectory=dir;}}
   Object.assign(error,{handle:saved.record,traceStopped:stopped,effectUnknown:dispatched&&!stopped,
    ...(!dispatched?{dispatch:'not-attempted'}:{})});
   throw error;
  }
 },
 async parityTraceDetachStatus(){
  try{
   const {record}=await traceRecord(this);
   return {state:'pending-or-unknown',handle:record,elapsedMs:elapsed(record),producerQuota:'unavailable',
    meaning:'An owned trace is recorded locally. Detaching can end collection. Current browser and temporary disk state are unobserved.'};
  }catch(error){
   if(error.code==='ENOENT')return {state:'none-recorded'};
   return {state:'unknown',meaning:'Trace ownership record could not be read; trace state is unknown.'};
  }
 }

});


export const parityBrowserSchemas={
 captureParityVisual:{type:'object',required:['output'],properties:{output:{type:'string',minLength:1},mode:{enum:['viewport','fullPage','element','clip']},scale:{enum:['css','device']},clip:{type:'object',additionalProperties:false,required:['x','y','width','height'],properties:{x:{type:'number',minimum:0},y:{type:'number',minimum:0},width:{type:'number',exclusiveMinimum:0,maximum:15360},height:{type:'number',exclusiveMinimum:0,maximum:15360}}},selector:{type:'string',minLength:1,maxLength:512},mask:{type:'array',maxItems:32,items:{type:'string',minLength:1,maxLength:512}},animations:{enum:['allow','disabled']},caret:{enum:['hide','initial']},fonts:{type:'array',maxItems:32,items:{type:'string',minLength:1,maxLength:512}},maxPixels:{type:'integer',minimum:1,maximum:64000000},maxBytes:{type:'integer',minimum:1,maximum:16777216},captureTimeoutMs:{type:'integer',minimum:1,maximum:50000,default:15000,description:'Playwright capture budget. Leave additional time for transport, identity checks and publication in the caller deadline.'},acknowledgeCost:{type:'boolean'}}},
 auditParityAccessibility:{type:'object',properties:{output:{type:'string',minLength:1},include:{type:'array',maxItems:32,items:{type:'string',minLength:1,maxLength:512}},acknowledgeCost:{type:'boolean'},maxBytes:{type:'integer',minimum:1,maximum:16777216}}},
 captureParityHeap:{type:'object',required:['output'],properties:{output:{type:'string',minLength:1},acknowledgeCost:{type:'boolean'},maxBytes:{type:'integer',minimum:1,maximum:67108864}}},
 startParityActionTrace:{type:'object',properties:{acknowledgeCost:{type:'boolean'},screenshots:{type:'boolean'},snapshots:{type:'boolean'},sources:{type:'boolean'}}},
 stopParityActionTrace:{type:'object',required:['handle','output'],properties:{handle:{type:'object'},output:{type:'string',minLength:1},acknowledgeCost:{type:'boolean'},maxBytes:{type:'integer',minimum:1,maximum:536870912,description:'Published ZIP size, checked after Playwright creates a temporary ZIP.'},retainOversized:{type:'boolean',default:true,description:'Keep a confirmed oversized temporary trace for recovery. Uncertain stops retain recovery state regardless.'}}}
};

// Options schemas are shared by the library and command adapters. The stop
// handle remains a separate argument and is validated against the local registry.
parityBrowserSchemas.stopParityActionTrace.required=['output'];
delete parityBrowserSchemas.stopParityActionTrace.properties.handle;
for(const s of Object.values(parityBrowserSchemas))s.additionalProperties=false;
parityBrowserSchemas.captureParityVisual.allOf=[{if:{properties:{mode:{const:'element'}},required:['mode']},then:{required:['selector']},else:{not:{required:['selector']}}},{if:{properties:{mode:{const:'clip'}},required:['mode']},then:{required:['clip']},else:{not:{required:['clip']}}}];
const AjvParity=requireFromRuntime('ajv');
const browserSchemaAjv=new AjvParity({allErrors:true,strict:true,strictRequired:false});
const browserValidators=Object.fromEntries(Object.entries(parityBrowserSchemas).map(([name,schema])=>[name,browserSchemaAjv.compile(schema)]));
export function parityBrowserValidate(name,options){const validate=browserValidators[name];if(!validate)throw Error('Unknown browser parity method');if(!validate(options)){const e=Error('Invalid '+name+' options: '+browserSchemaAjv.errorsText(validate.errors));e.code='INVALID_REQUEST';e.validationErrors=structuredClone(validate.errors);throw e;}return true;}
for(const name of Object.keys(parityBrowserSchemas)){
 const implementation=parityBrowserMethods[name];
 parityBrowserMethods[name]=function(target,options={},context){
  parityBrowserValidate(name,options);
  return implementation.call(this,target,options,context);
 };
}

