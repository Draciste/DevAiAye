import {maskGeometry,inspectMaskPixels} from './mask-coverage.mjs';
import {scriptValue} from './script-data.mjs';
import {visualGeometry084,visualInputReceipt084} from './visual-input084.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {open,mkdir,lstat,unlink,mkdtemp,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {withArtifact,writeAll,captureBudget} from './browser-exports.mjs';
import {openLocalRegularFile,readableLocalOutputPath,sameLocalFileVersion} from './read061-diagnostic.mjs';
import {playwrightSelectorSyntaxError} from './feedback076.mjs';
import {captureRefusal,checkCaptureCancellation,preflightScreenshotOutput,publishScreenshot,screenshotByteLimit,screenshotPNG,missingScreenshotFrame,frameUnavailable} from './screenshot-output.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';
import {accessibilityOptions,accessibilityResult,axeAccessibilitySchema,collectAxeAccessibility,readAxeSource} from './axe-accessibility.mjs';
import {createRequire} from 'node:module';
const hash=b=>createHash('sha256').update(b).digest('hex');
const same=(a,b)=>a.document===b.document&&a.url===b.url;
const str=x=>typeof x==='string'&&x.length>0&&withinCodePoints(x,512);

// Runs in Playwright. Return anticipated refusals over the successful transport;
// thrown command errors cannot carry application-specific structured metadata.
async function capturePNG(target,o,document,measure,invalidSelector,missingFrame,geometry){
 const now=()=>globalThis.performance?.now()??Date.now();
 const until=now()+o.captureTimeoutMs;
 const remaining=()=>Math.max(1,Math.floor(until-now()));
 const expired=()=>now()>=until;
 const timedOut=error=>error?.name==='TimeoutError';
 async function checkLocator(locator,field){
  try{return {count:await locator.count()};}
  catch(error){if(invalidSelector(error.message))return {refused:'argument',field};throw error;}
 }
 let environment=await target.evaluate(measure,{fonts:o.fonts,mode:o.mode});
 if(environment.document!==document)return {refused:'document-changed'};
 if(environment.invalidFont!==undefined)return {refused:'argument',field:'fonts/'+environment.invalidFont};
 const initialVisibility=environment.visibility,initialFocus=environment.hasFocus;
const captureState=()=>({initialVisibility,initialFocus,visibility:environment.visibility,
  hasFocus:environment.hasFocus,focusTarget:o.focusTarget,focusRequestCompleted:o.focusTarget===true});
const deadline=phase=>({refused:'deadline',phase,...captureState()});
 if(o.focusTarget){
  await target.bringToFront();
  environment=await target.evaluate(measure,{fonts:o.fonts,mode:o.mode});
  if(environment.document!==document)return {refused:'document-changed'};
 }
 let subject=target;
 if(o.mode==='element'){
  subject=target.locator(o.selector);
  const result=await checkLocator(subject,'selector');
  if(result.refused)return result;
  if(result.count!==1)return {refused:'geometry',reason:'selector-not-unique',matches:result.count};
 }
 const masks=[];
 for(const [index,selector] of o.mask.entries()){
  if(expired())return deadline('preflight');
  const locator=target.locator(selector),result=await checkLocator(locator,'mask/'+index);
  if(result.refused)return result;
  masks.push(locator);
 }
 if(expired())return deadline('preflight');
 const sampleMasks=async()=>{
  let limit=128;
  const rows=[];
  for(const locator of masks){
   const sample=await locator.evaluateAll(geometry,limit);
   rows.push(sample);limit-=sample.boxes.length;
  }
  return rows;
 };
 if(masks.length&&o.mode==='element')await subject.scrollIntoViewIfNeeded({timeout:remaining()});
 const before=await sampleMasks();
 const shadowed=before.findIndex(v=>v.issues.includes('mask-provider-name-collision'));
 if(shadowed>=0)return {refused:'mask',phase:'preflight',index:shadowed,reason:'mask-provider-name-collision',count:before[shadowed].count};
 if(o.maskPolicy==='require-covered'){
  const bad=before.findIndex((v,i)=>!v.count||v.issues.length||o.maskCounts&&v.count!==o.maskCounts[i]);
  if(bad>=0)return {refused:'mask',phase:'preflight',index:bad,reason:before[bad].issues[0]??'count-mismatch',count:before[bad].count};
 }
 let box;
 try{box=o.mode==='clip'?o.clip:o.mode==='element'?await subject.boundingBox({timeout:remaining()}):
  o.mode==='fullPage'?environment.scroll:environment.viewport;}
 catch(error){if(timedOut(error))return deadline('preflight');throw error;}
 if(!box||!Number.isFinite(box.width)||!Number.isFinite(box.height)||box.width<=0||box.height<=0)
  return {refused:'geometry',reason:'no-positive-box'};
 const scale=o.scale==='css'?1:environment.dpr;
 const width=Math.ceil(box.width*scale),height=Math.ceil(box.height*scale);
 if(width*height>o.maxPixels)return {refused:'pixel-budget',width,height};
 if(o.mode==='clip'&&(o.clip.x+o.clip.width>environment.viewport.width||o.clip.y+o.clip.height>environment.viewport.height))
  return {refused:'geometry',reason:'clip-outside-viewport'};
 if(expired())return deadline('preflight');
 const options={type:'png',scale:o.scale,animations:o.animations,caret:o.caret,mask:masks,timeout:remaining()};
 if(o.mode==='fullPage')options.fullPage=true;
 if(o.mode==='clip')options.clip=o.clip;
 let bytes;
 try{bytes=await subject.screenshot(options);}
catch(error){
if(timedOut(error))return deadline('during-capture');
if(missingFrame(error))return expired()?deadline('during-capture'):{refused:'empty-frame',...captureState()};
throw error;
}
 if(expired())return deadline('during-capture');
 if(bytes.length>o.maxBytes)return {refused:'transfer-budget',measuredBytes:bytes.length};
 const later=await target.evaluate(measure,null);
 const viewport=o.mode==='viewport'||o.mode==='clip';
 if(later.document!==document||later.viewport.width!==environment.viewport.width||later.viewport.height!==environment.viewport.height||
    later.dpr!==environment.dpr||(o.mode!=='element'&&(later.position.x!==environment.position.x||later.position.y!==environment.position.y))||
    (viewport&&JSON.stringify(later.visualGeometry)!==JSON.stringify(environment.visualGeometry)))
  return {refused:'viewport-changed'};
 const after=await sampleMasks();
 const elementAfter=masks.length&&o.mode==='element'?await subject.boundingBox({timeout:remaining()}):undefined;
 if(expired())return deadline('during-capture');
 return {base64:bytes.toString('base64'),masks:{before,after,elementAfter},environment:{...environment,initialVisibility,initialFocus,visibilityAfter:later.visibility,focusAfter:later.hasFocus,capturePositionAfter:later.position},box};
}

export const parityBrowserMethods={
 async captureParityVisual(tabId,{output,mode='viewport',selector,clip,scale='device',mask=[],maskPolicy='report',maskCounts,animations='allow',caret='hide',fonts=[],maxPixels=16000000,maxBytes=8388608,captureTimeoutMs=15000,acknowledgeCost=false,focusTarget=false}={},{signal}={}){
  if(!this.leases.has(tabId))throw Error('Explicit claim required');if(!['viewport','fullPage','element','clip'].includes(mode)||!['css','device'].includes(scale)||mode==='element'&&!str(selector)||mode!=='element'&&selector!==undefined||!Array.isArray(mask)||mask.length>32||mask.some(x=>!str(x))||!Array.isArray(fonts)||fonts.length>32||fonts.some(x=>!str(x))||!['allow','disabled'].includes(animations)||!['hide','initial'].includes(caret)||!Number.isSafeInteger(maxPixels)||maxPixels<1||maxPixels>64000000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>16777216)throw Error('Invalid capture options');
  if((mode==='fullPage'||maxPixels>16000000)&&acknowledgeCost!==true){this.warn(['Full-page or high-resolution screenshot can consume substantial browser memory and may contain sensitive content.']);const e=Error('Full-page/high-resolution screenshot requires acknowledgeCost:true');e.code='WARNING_ACK_REQUIRED';throw e;}
  if(typeof focusTarget!=='boolean')throw captureRefusal('CAPTURE_INVALID_ARGUMENT','focusTarget must be a boolean','preflight',{field:'focusTarget'});
  if(typeof output!=='string'||!output||!Number.isSafeInteger(captureTimeoutMs)||captureTimeoutMs<1||captureTimeoutMs>50000)
   throw captureRefusal('CAPTURE_INVALID_ARGUMENT','Output path or captureTimeoutMs is invalid','preflight',{field:typeof output!=='string'||!output?'output':'captureTimeoutMs'});
  const validClip=clip&&['x','y','width','height'].every(k=>Number.isFinite(clip[k]))&&
   clip.x>=0&&clip.y>=0&&clip.width>0&&clip.height>0&&clip.width<=15360&&clip.height<=15360;
  if(mode==='clip'&&!validClip)throw captureRefusal('CAPTURE_INVALID_ARGUMENT','Capture requires a valid clip','preflight',{field:'clip'});
  checkCaptureCancellation(signal,'preflight');
  const destination=await preflightScreenshotOutput(output);
  checkCaptureCancellation(signal,'preflight');
  if(!['report','require-covered'].includes(maskPolicy)||maskPolicy==='require-covered'&&!mask.length||
    maskCounts!==undefined&&(!Array.isArray(maskCounts)||maskCounts.length!==mask.length||maskCounts.some(n=>!Number.isSafeInteger(n)||n<1||n>128)))
   throw captureRefusal('CAPTURE_INVALID_ARGUMENT','Provide at least one selector in strict mode and one positive count per selector when supplied','preflight',{field:'mask'});
  const before=await this.identity(tabId),lease=this.leases.get(tabId),startedAt=new Date().toISOString();
  checkCaptureCancellation(signal,'preflight');
   const params={mode,selector,clip,scale,mask,maskPolicy,maskCounts,animations,caret,fonts,maxPixels,maxBytes,captureTimeoutMs,focusTarget};
   const measure=`input=>{
    const fonts=[];
    for(const [index,font] of (input?.fonts??[]).entries()){
     try{fonts.push({font,available:document.fonts.check(font)});}
     catch(error){if(error.name==='SyntaxError')return {document:String(performance.timeOrigin),invalidFont:index};throw error;}
    }
    return {dpr:devicePixelRatio,viewport:{width:innerWidth,height:innerHeight},visibility:document.visibilityState,hasFocus:document.hasFocus(),
    document:String(performance.timeOrigin),position:{x:scrollX,y:scrollY},visualGeometry:(${visualGeometry084.toString()})(),
    ...(input?{userAgent:navigator.userAgent,fonts,mode:input.mode,
     scroll:{width:Math.max(innerWidth,document.documentElement.scrollWidth,document.body?.scrollWidth||0),
      height:Math.max(innerHeight,document.documentElement.scrollHeight,document.body?.scrollHeight||0)}}:{})};}`;
   const body=`return (${capturePNG.toString()})(target,${scriptValue(params)},${scriptValue(before.document)},${measure},(${playwrightSelectorSyntaxError.toString()}),(${missingScreenshotFrame.toString()}),(${maskGeometry.toString()}));`;
   const command=await this.targetCode(tabId,body);
   checkCaptureCancellation(signal,'preflight');
   const r=await this.run(command,{timeoutMs:captureTimeoutMs+8000});
   checkCaptureCancellation(signal,'after-capture');
   const maskFailure=(index,count,reason,phase)=>captureRefusal('CAPTURE_MASK_UNVERIFIED',
    'Required mask '+index+' could not be verified ('+reason+'). No screenshot was published.',phase,
    {field:'mask/'+index,count,reason,next:reason==='mask-provider-name-collision'?
     'A named control shadows a browser mask method. Select a verified enclosing container that covers the whole form and keep strict masking.':
     'Inspect visible target geometry, count and overflowing descendants. Keep strict masking for any sensitive content.'});
   if(r?.refused==='mask')throw maskFailure(r.index,r.count,r.reason,'preflight');
   if(r?.refused==='empty-frame')throw frameUnavailable(r);
   if(r?.refused==='argument')throw captureRefusal('CAPTURE_INVALID_ARGUMENT','Invalid screenshot selector or font','preflight',
    {field:r.field,next:'Correct the indicated selector or font before requesting another capture.'});
   if(r?.refused==='deadline')throw captureRefusal('CAPTURE_DEADLINE','Screenshot ran out of capture time',r.phase,
    {limit:captureTimeoutMs,unit:'milliseconds',...(r.phase==='during-capture'?{browserEffects:'capture-may-have-changed-scroll-or-animation'}:{}),
     ...Object.fromEntries(['initialVisibility','visibility'].filter(k=>['visible','hidden','prerender'].includes(r[k])).map(k=>[k,r[k]])),
     ...Object.fromEntries(['focusTarget','initialFocus','hasFocus','focusRequestCompleted'].filter(k=>typeof r[k]==='boolean').map(k=>[k,r[k]])),
     afterCapture:'unverified',
     next:(r.visibility==='hidden'||r.phase==='during-capture')&&!r.focusTarget?'Revalidate this exact target and check for dialogs. Even hasFocus:true does not guarantee capture readiness after switching tabs. With explicit permission use focusTarget:true and acknowledgeFocusChange:true and retry only the capture.':
      'Check the same target with preflight. Use a stable element, smaller capture or suitable captureTimeoutMs and caller deadline.'});
   if(r?.refused==='pixel-budget')throw captureRefusal('CAPTURE_PIXEL_LIMIT','Screenshot dimensions exceed maxPixels','preflight',
    {width:r.width,height:r.height,limit:maxPixels,unit:'pixels',next:'Choose a smaller element, clip or CSS scale, or explicitly increase maxPixels.'});
   if(r?.refused==='transfer-budget')throw screenshotByteLimit('CAPTURE_BYTE_LIMIT',r.measuredBytes,maxBytes);
   if(r?.refused==='geometry')throw captureRefusal('CAPTURE_GEOMETRY_UNAVAILABLE','Screenshot target is ambiguous, has no usable geometry, or lies outside the viewport','preflight',
    {reason:r.reason,matches:r.matches,next:'Find one visible target or choose a clip inside the current viewport.'});
   if(r?.refused==='document-changed')throw captureRefusal('CAPTURE_SOURCE_CHANGED','Document changed before screenshot','preflight',{next:'Verify the selected document before requesting a new screenshot.'});
   if(r?.refused==='viewport-changed')throw captureRefusal('CAPTURE_SOURCE_CHANGED','Viewport or scroll changed during capture','after-capture',{next:'Re-observe geometry before requesting a new screenshot.'});
   const verifySource=(phase,after)=>{
    const reason=this.leases.get(tabId)!==lease?'lease-changed':
     after&&!same(before,after)?before.document!==after.document?'document-changed':'url-changed':null;
    if(reason)throw captureRefusal('CAPTURE_SOURCE_CHANGED','Source changed during capture',phase,
     {reason,next:'Verify the selected document and claim before requesting a new screenshot.'});
   };
   const after=await this.identity(tabId);
   checkCaptureCancellation(signal,'after-capture');
   verifySource('after-capture',after);
   const {bytes,width,height}=screenshotPNG(r?.base64,{maxBytes,maxPixels});
   const {document,scroll,visualGeometry,...environment}=r.environment;
   const visualInput=['viewport','clip'].includes(mode)&&visualGeometry?visualInputReceipt084({tabId,identity:before,geometry:visualGeometry,clip:clip??{x:0,y:0,...environment.viewport},pixels:{width,height},units:scale}):null;
   const maskCheck=await inspectMaskPixels(r,params,bytes,width,height,()=>requireFromRuntime('sharp'));
   if(maskPolicy==='require-covered'&&!maskCheck.verified){
    const row=maskCheck.selectors.find(v=>!v.verified);
    throw maskFailure(row?.index??0,row?.count??null,row?.issues?.[0]??'unverified','after-capture');
   }
   if(mask.length)verifySource('before-publication',await this.identity(tabId));
   const moved=environment.position&&environment.capturePositionAfter?
    environment.position.x!==environment.capturePositionAfter.x||environment.position.y!==environment.capturePositionAfter.y:null;
   const artifact=await publishScreenshot(destination,bytes,{signal,checkSource:()=>verifySource('before-publication')});
   const visualInputStatus=visualInput?'available':!['viewport','clip'].includes(mode)?'unsupported-surface':
    !visualGeometry?'viewport-geometry-unavailable':'pixel-to-viewport-mapping-unverified';
   return {kind:'visual-capture',...artifact,captureTimeoutMs,maskCheck,scrollChanged:moved,...(moved?{next:'Reading or capturing this element moved the viewport. Re-observe before any geometric action.'}:{}),resourceBudget:captureBudget(maxBytes,{measuredBytes:bytes.length}),...(visualInput?{visualInput}:{}),visualInputStatus,identity:before,environment:{...environment,mask,animations,caret,scale,focusTarget},coverage:{surface:mode,scope:'Rendered page content only; excludes browser chrome and OS UI',fullPage:mode==='fullPage'?'Current scrollable document; not a crawl of lazy-loaded or virtualized content and not every nested scroll container':'selected visible surface',clipUnits:clip?'viewport CSS pixels':null},clip:clip??null,startedAt,finishedAt:new Date().toISOString(),clockDomain:'UTC wall clock',dimensions:{width,height},bytes:bytes.length,sha256:hash(bytes),warnings:['Screenshot dimensions and bytes are checked after capture; browser rendering can consume more memory.','Font availability checks do not identify exact installed fonts; pixel comparisons are not semantic verification.','Screenshot may contain sensitive content.']};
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
const requireFromRuntime=createRequire(new URL('../runtime/package.json',import.meta.url));
const costly=(client,ok,message)=>{client.warn([message]);if(ok!==true){const e=Error(message+' Set acknowledgeCost:true.');e.code='WARNING_ACK_REQUIRED';throw e;}};
const claimed=(c,id)=>{const lease=c.leases.get(id);if(!lease)throw Error('Explicit claim required');return lease;};
Object.assign(parityBrowserMethods,{
 async auditParityAccessibility(tabId,input={}){
  const lease=claimed(this,tabId);
  const options=accessibilityOptions(input);
  costly(this,input.acknowledgeCost,'AXE ACCESSIBILITY AUDIT: evaluates the selected page and eligible frames, can be expensive and may include sensitive content.');
  const engine=await readAxeSource();
  if(engine.failure)return engine.failure;
  options.version=engine.version;
  const before=await this.identity(tabId);
  if(this.leases.get(tabId)!==lease)throw Error('Document or lease changed before audit');
  const request={include:options.include,includeShadowPaths:options.includeShadowPaths,
   requireAllIncludes:options.requireAllIncludes,requireStableContent:options.requireStableContent,version:options.version,
   maxCollectionBytes:options.maxCollectionBytes,maxFrames:options.maxFrames,runOptions:options.runOptions};
  const body=`return await (${collectAxeAccessibility.toString()})(target,${scriptValue(engine.source)},${scriptValue(request)});`;
  const collected=await this.run(await this.targetCode(tabId,body),{timeoutMs:120000,sensitiveCode:true});
  const after=await this.identity(tabId);
  if(!same(before,after)||this.leases.get(tabId)!==lease)throw Error('Document or lease changed during audit');
  return accessibilityResult(collected,options,before);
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
 captureParityVisual:{type:'object',required:['output'],properties:{output:{type:'string',minLength:1},mode:{enum:['viewport','fullPage','element','clip']},scale:{enum:['css','device']},clip:{type:'object',additionalProperties:false,required:['x','y','width','height'],properties:{x:{type:'number',minimum:0},y:{type:'number',minimum:0},width:{type:'number',exclusiveMinimum:0,maximum:15360},height:{type:'number',exclusiveMinimum:0,maximum:15360}}},selector:{type:'string',minLength:1,maxLength:512},mask:{type:'array',maxItems:32,items:{type:'string',minLength:1,maxLength:512}},
 maskPolicy:{enum:['report','require-covered'],default:'report',description:'Require covered refuses publication unless all measured boxes have matching PNG pixels and stable geometry. No claim about other copies or surrounding content.'},
 maskCounts:{type:'array',minItems:1,maxItems:32,items:{type:'integer',minimum:1,maximum:128},description:'Expected positive match count for each mask, in order.'},animations:{enum:['allow','disabled']},caret:{enum:['hide','initial']},fonts:{type:'array',maxItems:32,items:{type:'string',minLength:1,maxLength:512}},maxPixels:{type:'integer',minimum:1,maximum:64000000},maxBytes:{type:'integer',minimum:1,maximum:16777216},captureTimeoutMs:{type:'integer',minimum:1,maximum:50000,default:15000,description:'Playwright capture budget. Leave additional time for transport, identity checks and publication in the caller deadline.'},acknowledgeCost:{type:'boolean'}}},
 auditParityAccessibility:axeAccessibilitySchema,
 captureParityHeap:{type:'object',required:['output'],properties:{output:{type:'string',minLength:1},acknowledgeCost:{type:'boolean'},maxBytes:{type:'integer',minimum:1,maximum:67108864}}},
 startParityActionTrace:{type:'object',properties:{acknowledgeCost:{type:'boolean'},screenshots:{type:'boolean'},snapshots:{type:'boolean'},sources:{type:'boolean'}}},
 stopParityActionTrace:{type:'object',required:['handle','output'],properties:{handle:{type:'object'},output:{type:'string',minLength:1},acknowledgeCost:{type:'boolean'},maxBytes:{type:'integer',minimum:1,maximum:536870912,description:'Published ZIP size, checked after Playwright creates a temporary ZIP.'},retainOversized:{type:'boolean',default:true,description:'Keep a confirmed oversized temporary trace for recovery. Uncertain stops retain recovery state regardless.'}}}
};

// Options schemas are shared by the library and command adapters. The stop
// handle remains a separate argument and is validated against the local registry.
parityBrowserSchemas.captureParityVisual.properties.focusTarget={type:'boolean',default:false,
 description:'Explicitly bring the authorized claimed page to the foreground before measuring and capturing it. May change the active tab.'};
parityBrowserSchemas.stopParityActionTrace.required=['output'];
delete parityBrowserSchemas.stopParityActionTrace.properties.handle;
for(const s of Object.values(parityBrowserSchemas))s.additionalProperties=false;
parityBrowserSchemas.captureParityVisual.allOf=[
 {if:{properties:{mode:{const:'element'}},required:['mode']},then:{required:['selector']},else:{properties:{selector:false}}},
 {if:{properties:{mode:{const:'clip'}},required:['mode']},then:{required:['clip']},else:{properties:{clip:false}}}
];
const AjvParity=requireFromRuntime('ajv');
const browserSchemaAjv=new AjvParity({allErrors:true,strict:true,strictRequired:false});
const browserValidators=Object.fromEntries(Object.entries(parityBrowserSchemas).map(([name,schema])=>[name,browserSchemaAjv.compile(schema)]));
export function parityBrowserValidate(name,options){
 const validate=browserValidators[name];
 if(!validate)throw Error('Unknown browser parity method');
 if(validate(options))return true;
 if(name==='captureParityVisual')
  throw schemaFailure082(validate.errors,{method:name,schemaId:'browser.captureParityVisual',code:'INVALID_REQUEST'});
 const e=Error('Invalid '+name+' options: '+browserSchemaAjv.errorsText(validate.errors));
 e.code='INVALID_REQUEST';e.validationErrors=structuredClone(validate.errors);throw e;
}
for(const name of Object.keys(parityBrowserSchemas)){
 const implementation=parityBrowserMethods[name];
 parityBrowserMethods[name]=function(target,options={},context){
  parityBrowserValidate(name,options);
  return implementation.call(this,target,options,context);
 };
}

