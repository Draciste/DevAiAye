import {awaitSample,sampleCondition} from '../condition-sample.mjs';
import {visibleTextSource} from '../field-runtime.mjs';
import {parentPort,workerData} from 'node:worker_threads';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {writeSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {platform,arch,freemem,totalmem,loadavg} from 'node:os';
import {readBounded061} from '../read061-diagnostic.mjs';
import {lighthouseConfig064,lighthouseFlagsForMode064,validateCapturedLighthouseFlags064,resolveLighthouseEndpoint064,lhFail064} from './plan.mjs';
import {summarizeLighthouse064,legacyLighthouseSummary064} from './results.mjs';

const {options:o,operation,endpoint,outputFiles}=workerData;
let browser,page,owned=false,flow,aborted=false,dispatched=false,activeTimespan=false;
let cursor=null;
const requestedDispatches=[];
function markDispatch(kind){
  dispatched=true;
  const receipt={kind,...cursor};
  requestedDispatches.push(receipt);
  sendEvent('dispatch',{receipt});
}
const outputs=[];const cleanup={};
parentPort.on('message',m=>{if(m.abort){aborted=true;flow?.dispose();if(owned&&page)page.close().catch(()=>{});}});
const checkAbort=()=>{if(aborted)throw lhFail064('LIGHTHOUSE_ABORTED','Lighthouse job aborted; reconcile effects before retry');};
const sendEvent=(event,extra={})=>parentPort.postMessage({event,...extra});
const sha=x=>createHash('sha256').update(x).digest('hex');
async function writeBounded(file,value,replacer){
  const bytes=typeof value==='string'?Buffer.from(value):Buffer.from(JSON.stringify(value,replacer));
  if(bytes.length>o.maxBytes)throw lhFail064('ARTIFACT_LIMIT','Lighthouse artifact exceeds byte limit after collection; acquisition cost already incurred');
  // Parent reserved all files before browser dispatch; never overwrite unrelated files.
  const descriptor=outputFiles.find(x=>x.file===file);
  if(!descriptor)throw lhFail064('ARTIFACT_INVALID','Output was not reserved by this job');
  let pos=0;while(pos<bytes.length){const n=writeSync(descriptor.fd,bytes,pos,bytes.length-pos,pos);if(!n)throw Error('Short artifact write');pos+=n;}
  outputs.push({file,bytes:bytes.length,sha256:sha(bytes),...(file===o.jsonOutput?{queryCompatibility:bytes.length>33554432?'exceeds-query-limit':bytes.length>8388608?'requires-explicit-maxBytes':'fits-default-query-budget'}:{})});
}
async function observeCondition(q){
  // Compile only the shipped predicate. All page and request data travel as
  // arguments, including selector strings and text containing markup.
  let predicate,holder;
  try{
    predicate=await page.evaluateHandle(visibleTextSource);
    holder=await page.evaluateHandle('('+sampleCondition.toString()+')');
    return await page.evaluate((q,visible,sample)=>sample(q.selector===undefined?[]:document.querySelectorAll(q.selector),q,visible),q,predicate,holder);
  }catch(e){
    if(/Execution context was destroyed|Cannot find context|different (?:frame|world)/i.test(e.message))return {matched:null,reason:'document-changed'};
    throw e;
  }finally{await holder?.dispose().catch(()=>{});await predicate?.dispose().catch(()=>{});}
}
async function checkBaseline(p){
  if(p?.requireChange&&(await observeCondition(p)).matched!==false)
    throw lhFail064('ACTION_PREFLIGHT_FAILED','The requested change lacks a clear unsatisfied baseline. Check the current page before acting.');
}
async function waitPostcondition(p,timeout){
  if(!p)return;
  const outcome=await awaitSample(()=>observeCondition(p),timeout,p.stabilityMs??0);
  if(!outcome.verified)throw lhFail064('ACTION_POSTCONDITION_NOT_OBSERVED','Postcondition not observed within the requested budget. Check the page before any retry.');
}
async function action(a){
  checkAbort();const timeout=a.timeoutMs??10000;
  await checkBaseline(a.postcondition);
  if(a.kind!=='wait'){
    const loc=page.locator(a.selector);const count=await page.$$eval(a.selector,els=>els.length);
    if(count!==1)throw lhFail064('ACTION_PREFLIGHT_FAILED','Flow action selector must identify exactly one element');
    markDispatch(a.kind);
    try{
      if(a.kind==='click')await loc.setTimeout(timeout).click();
      if(a.kind==='fill')await loc.setTimeout(timeout).fill(a.value);
      if(a.kind==='select')await page.select(a.selector,a.value);
      if(a.kind==='check'){
        const el=await page.$(a.selector);const type=await el.evaluate(e=>({type:e.type,checked:e.checked,tag:e.tagName}));
        if(type.tag!=='INPUT'||!['checkbox','radio'].includes(type.type))throw lhFail064('INVALID_ARGUMENT','Check requires a checkbox or radio input');
        if(!type.checked)await loc.setTimeout(timeout).click();
      }
      if(a.kind==='scroll')await (await page.$(a.selector)).scrollIntoView();
    }catch(e){e.effectUnknown=true;throw e;}
  }
  if(cursor)cursor.phase='action-postcondition';
  try{await waitPostcondition(a.postcondition,timeout);}catch(e){e.effectUnknown=a.kind!=='wait';e.applicationVerification='not-observed';throw e;}
}
function serializeCapture(flowArtifacts,c,metadata,replacer){
  const encoded=JSON.stringify(flowArtifacts,replacer);
  return {kind:'devaiaye-lighthouse-artifacts',format:1,providerVersion:c.version,profile:c.profile,flowArtifacts:JSON.parse(encoded),flowArtifactsSha256:sha(encoded),devaiaye:metadata,
    coverage:{steps:flowArtifacts.gatherSteps.map(s=>({mode:s.artifacts?.GatherContext?.gatherMode,availableArtifacts:Object.keys(s.artifacts??{})})),
      limits:'A point-in-time capture only. Replay does not contact or validate the current website; missing artifacts remain unavailable.'}};
}
async function main(){
  const c=await lighthouseConfig064(o),base=new URL('.',pathToFileURL(c.entry));
  // Keep this pinned codec adapter isolated from public operations. It preserves
  // provider Error states instead of silently serializing them to empty objects.
  const {stringifyReplacer}=await import(new URL('./lib/asset-saver.js',base));
  const {LighthouseError}=await import(new URL('./lib/lh-error.js',base));
  let metadata,captured,results;
  if(operation==='replay'){
    const bytes=await readBounded061(o.file,o.maxBytes);
    let input;try{input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw lhFail064('CAPTURE_INVALID','Invalid capture JSON or UTF-8');}
    if(input?.kind!=='devaiaye-lighthouse-artifacts'||input.format!==1||input.providerVersion!==c.version||!Array.isArray(input.flowArtifacts?.gatherSteps)||!input.flowArtifacts.gatherSteps.length||input.flowArtifacts.gatherSteps.length>30)throw lhFail064('CAPTURE_INCOMPATIBLE','Capture format or exact Lighthouse version is incompatible');
    if(sha(JSON.stringify(input.flowArtifacts))!==input.flowArtifactsSha256)throw lhFail064('CAPTURE_INVALID','Capture integrity mismatch');
    captured=JSON.parse(JSON.stringify(input.flowArtifacts),LighthouseError.parseReviver);
    metadata={...input.devaiaye,replayedAt:new Date().toISOString(),replayOnly:true};
    for(const step of captured.gatherSteps){
      if(!step.artifacts?.GatherContext||!['navigation','snapshot','timespan'].includes(step.artifacts.GatherContext.gatherMode))throw lhFail064('CAPTURE_INVALID','Invalid capture step');
      validateCapturedLighthouseFlags064(step.flags);
      step.flags={...step.flags};
      // Upstream requires exact capture settings, including filters. Preserve
      // them rather than bypassing its compatibility check. Replay selections
      // below are explicit post-analysis projections of the original result.
      // Config changes never pretend that missing raw artifacts were collected.
      // All original capture/emulation settings are retained in step flags.
    }
    const sourceConfig=input.profile==='mobile'?undefined:c.api.desktopConfig;
    checkAbort();results=await c.api.auditFlowArtifacts(captured,sourceConfig);
  }else{
    const req=createRequire(c.entry),{default:puppeteer}=await import(pathToFileURL(req.resolve('puppeteer-core')).href);
    browser=await puppeteer.connect({browserWSEndpoint:await resolveLighthouseEndpoint064(endpoint),defaultViewport:null,protocolTimeout:Math.min(o.timeoutMs??120000,60000)});
    const browserVersion=await browser.version();
    let gpu={state:'not_requested'};
    if(o.environmentDiagnostics){let session;try{session=await browser.target().createCDPSession();const info=await session.send('SystemInfo.getInfo');if(!Array.isArray(info.gpu?.devices))throw Error('GPU inventory unavailable');gpu={state:'observed',totalDevices:info.gpu.devices.length,returnedDevices:Math.min(info.gpu.devices.length,o.maxGPUDevices??32),devicesTruncated:info.gpu.devices.length>(o.maxGPUDevices??32),maxGPUDevices:o.maxGPUDevices??32,devices:info.gpu.devices.slice(0,o.maxGPUDevices??32).map(d=>Object.fromEntries(['vendorId','deviceId','vendorString','deviceString','driverVendor','driverVersion'].filter(k=>d[k]!==undefined).map(k=>[k,typeof d[k]==='string'?d[k].slice(0,200):d[k]]))),featureStatus:info.gpu?.featureStatus??null,meaning:'Browser-wide driver/device metadata; not proof of acceleration for the selected page.'};}catch{gpu={state:'unavailable',reason:'Provider does not expose usable SystemInfo metadata'};}finally{await session?.detach().catch(()=>{});}}
    if(o.pageURL){const matches=(await browser.pages()).filter(p=>p.url()===o.pageURL);if(matches.length!==1)throw lhFail064('TARGET_AMBIGUOUS','pageURL must identify exactly one authorized provider page');page=matches[0];}
    else {markDispatch('new-page');page=await browser.newPage();owned=true;const session=await page.createCDPSession();try{const {targetInfo}=await session.send('Target.getTargetInfo');sendEvent('owned-target',{targetId:targetInfo.targetId});}finally{await session.detach();}}
    page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(30000);
    metadata={captureId:randomUUID(),startedAt:new Date().toISOString(),selectedPageURL:o.pageURL??o.url??null,host:{platform:platform(),arch:arch(),node:process.version,freeMemoryBytes:freemem(),totalMemoryBytes:totalmem(),loadAverage:loadavg(),...(o.vmLabel?{vmLabel:o.vmLabel}:{})},provider:{browserVersion,endpointScope:'loopback',targetOwnership:owned?'owned':'borrowed',gpu},profile:c.profile,storage:c.storage,throttling:c.throttling,
      limitations:['Host metadata is observational, not proof of idle resources or comparable hardware. GPU/driver and VM acceleration are not inferred from host architecture.','Observed profile disables Lighthouse viewport emulation and uses provided conditions by default; actual user-agent and effective browser settings remain the evidence.']};
    // For non-navigation modes the caller may supply a URL to prepare an owned
    // page; this preliminary load is explicitly not part of the audited window.
    const steps=o.steps;
    if(o.url&&steps[0]?.type!=='navigation'){markDispatch('prepare-url');await page.goto(o.url,{waitUntil:'load',timeout:30000});}

    flow=await c.api.startFlow(page,{name:'DevAiAye diagnostic flow',config:c.config});
    for(const [index,s] of steps.entries()){
      cursor={stepIndex:index,phase:'preflight'};
      checkAbort();
      await checkBaseline(s.postcondition);
      if(s.type==='action')await action(s.action);
      else{
      markDispatch(s.type);
      const flags={...lighthouseFlagsForMode064(c,s.type),name:s.name??s.type};
      if(s.type==='navigation')await flow.navigate(s.url,flags);
      if(s.type==='snapshot')await flow.snapshot(flags);
      if(s.type==='timespan'){
        await flow.startTimespan(flags);activeTimespan=true;
        try{for(const [actionIndex,a] of s.actions.entries()){cursor={stepIndex:index,phase:'action',actionIndex};await action(a);}if(s.durationMs)await new Promise(r=>setTimeout(r,s.durationMs));checkAbort();}
        finally{await flow.endTimespan();activeTimespan=false;}
      }
      }
      cursor.phase='step-postcondition';
      try{await waitPostcondition(s.postcondition,10000);}
      catch(e){e.applicationVerification='not-observed';throw e;}
    }
    captured=flow.createArtifactsJson();
    if(o.artifactsOutput){await writeBounded(o.artifactsOutput,serializeCapture(captured,c,metadata,stringifyReplacer));}
    if(operation==='collect')return {kind:'lighthouse-capture',provider:{version:c.version},artifactPath:o.artifactsOutput,artifacts:outputs,coverage:{steps:captured.gatherSteps.length},effects:{dispatched:true},limits:'Captured raw artifacts only; no audit pass/fail inference. Capture may be reused offline with the exact compatible provider version.'};
    checkAbort();results=await flow.createFlowResult();
  }
  for(let i=0;i<results.steps.length;i++){
    const lhr=results.steps[i].lhr;lhr.gatherMode=captured.gatherSteps[i].artifacts.GatherContext.gatherMode;lhr.devaiaye={...metadata,captureStepIndex:i,selectedPageURL:lhr.finalDisplayedUrl??lhr.requestedUrl??metadata.selectedPageURL};
  }
  results.devaiaye=metadata;
  const json=results.steps.length===1?results.steps[0].lhr:results;
  await writeBounded(o.jsonOutput,json);
  const html=c.api.generateReport(results,'html');await writeBounded(o.output,html);
  const steps=results.steps.map((s,index)=>{
    const original=s.lhr;let selected=original,projection;
    if(operation==='replay'&&(o.categories||o.audits)){
      const categories=o.categories?Object.fromEntries(Object.entries(original.categories??{}).filter(([id])=>o.categories.includes(id))):original.categories;
      const ids=o.audits??Object.values(categories??{}).flatMap(c=>c.auditRefs.map(a=>a.id));
      selected={...original,categories,audits:Object.fromEntries(Object.entries(original.audits).filter(([id])=>ids.includes(id)))};
      projection={stage:'after-official-audit',originalAuditCount:Object.keys(original.audits).length,requestedAudits:o.audits??null,requestedCategories:o.categories??null,unavailableAudits:(o.audits??[]).filter(id=>!Object.hasOwn(original.audits,id)),unavailableCategories:(o.categories??[]).filter(id=>!Object.hasOwn(original.categories??{},id)),meaning:'Original capture settings and complete official audit preserved. Projection reduces returned data, not audit cost. Full JSON/HTML retains the original result.'};
    }
    return {index,name:s.name,...summarizeLighthouse064(selected,{maxAudits:o.maxAudits??30}),...(projection?{selection:projection}:{})};
  });
  let legacy;
  if(operation==='legacy'){
    legacy=legacyLighthouseSummary064(results.steps[0].lhr);
  }
  return {kind:operation==='replay'?'lighthouse-replay':'lighthouse-flow',provider:{version:c.version},steps,...(legacy?{legacy}:{}),artifacts:outputs,jsonPath:o.jsonOutput,reportPath:o.output,sourceCapture:operation==='replay'?o.file:null,
    coverage:{stepCount:steps.length,replayOnly:operation==='replay'},limits:['Lighthouse results are not correctness, security or accessibility certification.','Full local artifacts retain sensitive detail; compact output is deliberately bounded.','Unsupported, missing, manual and failed audits are not successful checks.']};
}
let result,error;
try{result=await main();}
catch(e){error={code:e.code??'LIGHTHOUSE_FAILED',message:String(e.message).slice(0,600),effectUnknown:dispatched||e.effectUnknown===true,step:cursor,requestedDispatches,applicationVerification:e.applicationVerification??null};}
finally{
  if(activeTimespan&&flow){try{await flow.endTimespan();cleanup.timespan='ended';}catch{cleanup.timespan='unconfirmed';}}
  flow?.dispose();
  if(owned&&page){try{await page.close();cleanup.ownedPage='closed';}catch{cleanup.ownedPage='unconfirmed';}}
  else if(page)cleanup.borrowedPage='preserved; provider instrumentation may have affected state; no claim of exact prior emulation restoration';
  if(browser){try{await browser.disconnect();cleanup.connection='detached';}catch{cleanup.connection='unconfirmed';}}
  if(error)parentPort.postMessage({error,cleanup,partialArtifacts:outputs});
  else parentPort.postMessage({result:{...result,cleanup}});
  parentPort.close();
}
