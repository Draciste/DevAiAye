import {scriptValue} from './script-data.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {dataProperty066,inspectData066} from './data-boundary066.mjs';
import {peerWebMCPRuntime074} from './peer-webmcp-runtime074.mjs';
import {validatePageToolArgs062} from './schema-validation062.mjs';
import {validateWaitForState} from './browser-workflow.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {sliceUTF16} from './utf16-slice.mjs';
const fail=(code,message,extra={})=>Object.assign(Error(message),{code,...extra});
const bound=o=>inspectData066(o,{maxBytes:1048576,maxNodes:30000,maxDepth:32});
const num=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const str=(s,n=2048)=>typeof s==='string'&&s.length>0&&s.length<=n;
function options(o,keys){bound(o);if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k)))throw fail('WEBMCP074_INPUT','Invalid or unknown options',{dispatch:'not-attempted',effectUnknown:false});}
function claim(c,id){const b=c.leases?.get(id);if(!num(id,0,Number.MAX_SAFE_INTEGER)||!b||!str(c.session)||!str(b.connectionDocument))throw fail('WEBMCP074_CLAIM','Current claimed tab required');return b;}
function handle(c,h){
 bound(h);
 if(!h||h.kind!=='cdp-tools074'||!str(h.id,128)||h.session!==c.session||!str(h.source?.document)||!str(h.source?.url,32768))
  throw fail('WEBMCP074_HANDLE','Same-session current-connection handle required');
 const lease=claim(c,h.tabId);
 if(h.connectionDocument!==lease.connectionDocument||h.claimGeneration!==lease.claimGeneration)
  throw fail('WEBMCP074_HANDLE','Same-session current-claim handle required');
 return h;
}
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const same=(a,b)=>a?.document===b?.document&&a?.url===b?.url;
async function runtime(c,h,action,extra={}){
 handle(c,h);
 const guard=originalClaimGuard083(c,h.tabId);
 const q={...extra,action,id:h.id,session:h.session,tabId:h.tabId,connectionDocument:h.connectionDocument,claimGeneration:h.claimGeneration,source:h.source};
 let result;
 try{result=await c.run(String.raw`async page=>{const candidates=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html')&&new URL(p.url()).pathname==='/connect.html');const matches=[];for(const p of candidates){try{if(await p.evaluate(async doc=>{const self=await chrome.tabs.getCurrent();const contexts=await chrome.runtime.getContexts({contextTypes:['TAB'],documentIds:[doc]});return !!self&&contexts.some(c=>c.tabId===self.id&&c.documentId===doc);},${scriptValue(h.connectionDocument)}))matches.push(p);}catch{}}if(matches.length!==1||!matches[0].url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html')||new URL(matches[0].url()).pathname!=='/connect.html')throw Error('Exact extension connection unavailable or ambiguous');return matches[0].evaluate(${peerWebMCPRuntime074.toString()},${scriptValue(q)});}`,{admissionGuard:guard.check});}
 catch(cause){
  const notAttempted=dataProperty066(cause,'dispatch')==='not-attempted';
  throw fail('WEBMCP074_TRANSPORT','Connection transport failed; reconcile retained handle and operation before replay',{
   effectUnknown:action==='cancel'||!notAttempted&&['open','invoke'].includes(action),...(notAttempted?{dispatch:'not-attempted'}:{}),
   ...(action==='cancel'?{phase:'webmcp-transport',cancellation:notAttempted?'not-attempted':'unknown',cancellationEffectUnknown:!notAttempted,originalInvocation:'unknown'}:{}),handle:h,...(extra.operationId?{operationId:extra.operationId}:{}),cause
  });
 }
 if(action==='invocation')guard.check();
 if(!result?.ok){
  const error=result?.error;
  throw fail(error?.code??'WEBMCP074_UNAVAILABLE',error?.message??'WebMCP provider unavailable',{
   effectUnknown:error?.effectUnknown??['open','invoke','cancel'].includes(action),
   ...(error?.dispatch?{dispatch:error.dispatch}:{}),...(error?.phase?{phase:error.phase}:{}),
   ...(action==='cancel'?{cancellation:error?.cancellation??'unknown',cancellationEffectUnknown:error?.cancellationEffectUnknown??true,
    originalInvocation:error?.originalInvocation??'unknown',...(error?.priorCancellation?{priorCancellation:error.priorCancellation}:{})}:{}),
   handle:h,...(extra.operationId?{operationId:extra.operationId}:{})
  });
 }
 return result.result;
}
async function current(c,h){handle(c,h);if(!same(await c.identity(h.tabId),h.source))throw fail('WEBMCP074_SOURCE_CHANGED','Document changed; reference is stale',{dispatch:'not-attempted',effectUnknown:false,handle:h});}
function referenceOf(h,row,frame,epoch,registrationRevision){return {kind:'cdp-tool-ref074',watchId:h.id,session:h.session,tabId:h.tabId,connectionDocument:h.connectionDocument,source:h.source,toolId:row.toolId,frameId:row.frameId,loaderId:frame?.loaderId??null,epoch,registrationRevision:registrationRevision??null,descriptorSha256:hash(row)};}
async function selected(c,h,r){
 bound(r);
 if(!r||r.kind!=='cdp-tool-ref074'||r.watchId!==h.id||r.session!==h.session||r.tabId!==h.tabId||
  r.connectionDocument!==h.connectionDocument||!same(r.source,h.source)||!str(r.toolId)||!str(r.frameId)||!str(r.loaderId)||
  !num(r.epoch,0,Number.MAX_SAFE_INTEGER)||!num(r.registrationRevision,1,Number.MAX_SAFE_INTEGER)||
  typeof r.descriptorSha256!=='string'||!/^[a-f0-9]{64}$/.test(r.descriptorSha256))
  throw fail('WEBMCP074_REFERENCE','Exact current registration reference with known frame identity and revision required',{dispatch:'not-attempted',effectUnknown:false});
 await current(c,h);
 const state=await runtime(c,h,'read');
 if(state.state==='unsupported-protocol')throw fail('WEBMCP074_PROTOCOL','Observed registration dialect cannot bind an exact invocation',{dispatch:'not-attempted',effectUnknown:false});
 const matches=state.tools.filter(t=>t.toolId===r.toolId&&t.frameId===r.frameId);
 const frame=state.frames.find(f=>f.frameId===r.frameId);
 const revision=new Map(state.registrations??[]).get(r.toolId);
 if(state.toolLoss||matches.length!==1||state.epoch!==r.epoch||frame?.loaderId!==r.loaderId||
  revision!==r.registrationRevision||hash(matches[0])!==r.descriptorSha256)
  throw fail('WEBMCP074_REGISTRATION_CHANGED','Registration, descriptor or frame changed; invocation not sent',{dispatch:'not-attempted',effectUnknown:false});
 return matches[0];
}
const limits='Experimental capability-probed CDP provider, root debugger session only. No new flags, profile, extension or permissions. Page metadata/results are untrusted; annotations are not authorization.';
export const peerWebMCP074Methods={
 async openCDPTools074(tabId,o={}){
  options(o,['ttlMs','maxBytes','maxEventBytes','discoveryMs']);const ttlMs=o.ttlMs??120000,maxBytes=o.maxBytes??2097152,maxEventBytes=o.maxEventBytes??Math.min(1048576,maxBytes),discoveryMs=o.discoveryMs??100;
  if(!num(ttlMs,1000,900000)||!num(maxBytes,4096,8388608)||!num(maxEventBytes,1024,maxBytes)||!num(discoveryMs,0,2000))throw fail('WEBMCP074_INPUT','Invalid capture limits');
  const b=claim(this,tabId),session=this.session,generation=b.claimGeneration,document=b.connectionDocument;
  const source=await this.identity(tabId);
  if(this.session!==session||claim(this,tabId)!==b||b.claimGeneration!==generation||b.connectionDocument!==document)
   throw fail('WEBMCP074_CLAIM','Original claim changed before opening a watch',{dispatch:'not-attempted',effectUnknown:false});
  const h={kind:'cdp-tools074',id:randomUUID(),session,tabId,connectionDocument:document,...(generation!==undefined?{claimGeneration:generation}:{}),source};
  (this.peerWebMCP074Handles??=new Map()).set(h.id,h);
  let result;try{result=await runtime(this,h,'open',{ttlMs,maxBytes,maxEventBytes,discoveryMs});}catch(e){e.handle=h;throw e;}
  if(result.available!==true){
   if(result.cleanup==='own-listeners-removed')this.peerWebMCP074Handles.delete(h.id);
   if(result.state==='unsupported-protocol')return {kind:'cdp-page-tools074',handle:h,state:result.state,available:false,
    domainAvailable:result.domainAvailable,protocol:result.protocol,exactInvocationAvailable:false,
    observedNameOnlyRegistrations:result.observedNameOnlyRegistrations,coverage:{complete:false,dropped:result.dropped,toolLoss:result.toolLoss},
    limits,next:'readCDPTools074 for bounded, historical registration names; closeCDPTools074 to release this watch'};
   return {kind:'cdp-page-tools074',...result,handle:h,limits};
  }
  return {kind:'cdp-page-tools074',state:result.state,available:true,domainAvailable:result.domainAvailable,protocol:result.protocol,exactInvocationAvailable:result.exactInvocationAvailable,handle:h,toolCount:result.tools.length,coverage:{complete:false,dropped:result.dropped,toolLoss:result.toolLoss,rootSessionOnly:true},expiresAt:result.expiresAt,limits,next:'readCDPTools074; exact registration references before invocation'};
 },
 async readCDPTools074(h,o={}){
  handle(this,h);options(o,['maxTools','maxBytes','includeSchemas']);
  const maxTools=o.maxTools??50,maxBytes=o.maxBytes??65536,includeSchemas=o.includeSchemas??false;
  if(!num(maxTools,1,512)||!num(maxBytes,2048,8388608)||typeof includeSchemas!=='boolean')throw fail('WEBMCP074_INPUT','Invalid catalogue limits');
  await current(this,h);
  const state=await runtime(this,h,'read'),rows=[],revisions=new Map(state.registrations??[]);
  const result={kind:'cdp-page-tools074',handle:h,state:state.state,...(state.protocol==='name-only-registration-observed'?{observedNameOnlyRegistrations:state.observedNameOnlyRegistrations,meaning:state.meaning}:{}),domainAvailable:state.domainAvailable,protocol:state.protocol,exactInvocationAvailable:state.exactInvocationAvailable,tools:rows,coverage:{returned:Math.min(maxTools,state.tools.length),
   observed:state.tools.length,truncated:false,dropped:state.dropped,toolLoss:state.toolLoss,complete:false},
   limits,next:'includeSchemas:true for retained original descriptors; increasing output bounds does not recover rejected capture events'};
  const catalogueBytes=()=>Buffer.byteLength(JSON.stringify(result));
  let examples;
  if(state.protocol==='name-only-registration-observed'){
   result.next='Increase maxTools or maxBytes for retained name examples; neither recovers omitted capture events or supplies exact invocation identities.';
   examples=state.nameOnlyExamples??[];
   const observed=state.observedNameOnlyRegistrations??examples.length;
   result.coverage.nameOnly={observed,retained:examples.length,returned:0,truncated:observed>0};
   result.nameOnlyExamples=[];
  }
  let bytes=catalogueBytes();
  for(const row of state.tools){
   const description=typeof row.description==='string'?row.description:'';
   const conciseDescription=sliceUTF16(description,0,160).toWellFormed();
   const frame=state.frames.find(f=>f.frameId===row.frameId),entry={name:row.name,frameId:row.frameId,origin:frame?.origin??null,
    reference:referenceOf(h,row,frame,state.epoch,revisions.get(row.toolId)),
    ...(includeSchemas?{descriptor:row}:{description:conciseDescription,descriptionTruncated:conciseDescription.length<description.length})};
   const size=Buffer.byteLength(JSON.stringify(entry))+(rows.length?1:0);
   if(rows.length>=maxTools||bytes+size>maxBytes)break;
   rows.push(entry);bytes+=size;
  }
  result.coverage.returned=rows.length;
  if(examples){
   const evidence=result.coverage.nameOnly;
   for(const entry of examples.slice(0,maxTools-rows.length)){
    result.nameOnlyExamples.push(entry);
    evidence.returned++;
    evidence.truncated=evidence.returned<evidence.observed;
    if(catalogueBytes()>maxBytes){
     result.nameOnlyExamples.pop();evidence.returned--;evidence.truncated=true;break;
    }
   }
  }
  result.coverage.truncated=rows.length<state.tools.length||result.coverage.nameOnly?.truncated===true;
  if(Buffer.byteLength(JSON.stringify(result))>maxBytes)throw fail('WEBMCP074_CATALOGUE_BUDGET','Catalogue envelope exceeds maxBytes. Retained watch data remains available.');
  await current(this,h);
  return result;
 },
 async invokeCDPTool074(h,o={}){
  handle(this,h);options(o,['reference','args','postcondition','acknowledge','operationId']);if(o.acknowledge!==true||!str(o.operationId,128)||!o.args||typeof o.args!=='object'||Array.isArray(o.args))throw fail('WEBMCP074_INPUT','Explicit impact acknowledgement, unique operation ID and object args required');validateWaitForState(o.postcondition);if(!o.postcondition?.selector||!['text','value','attribute','count'].some(k=>Object.hasOwn(o.postcondition,k)))throw fail('WEBMCP074_INPUT','Independent main-document postcondition required');const tool=await selected(this,h,o.reference);if(!(await validatePageToolArgs062(tool.inputSchema??{type:'object'},o.args)).valid)throw fail('WEBMCP074_ARGS','Arguments do not match selected schema',{dispatch:'not-attempted',effectUnknown:false});
  const result=await runtime(this,h,'invoke',{reference:o.reference,descriptorJSON:JSON.stringify(tool),args:o.args,operationId:o.operationId});let postcondition;
  try{postcondition=await this.waitForState(h.tabId,o.postcondition);}catch(e){postcondition={state:'unavailable',code:typeof e?.code==='string'?e.code:'POSTCONDITION_UNAVAILABLE'};}
  let sourceStable=false;try{sourceStable=same(await this.identity(h.tabId),h.source);}catch{}
  return {kind:'cdp-tool-invocation074',handle:h,...result,postcondition,sourceStable,verification:'Selected main-document predicate is a separate observation, not causation, tool trust or durable server commit.',next:'readCDPInvocation074 using same operationId before considering any further action'};
 },
 async readCDPInvocation074(h,o={}){
  handle(this,h);options(o,['operationId']);
  if(!str(o.operationId,128))throw fail('WEBMCP074_INPUT','Operation ID required');
  const result=await runtime(this,h,'invocation',{operationId:o.operationId});
  handle(this,h);
  return {kind:'cdp-tool-result074',handle:h,...result};
 },
 async cancelCDPInvocation074(h,o={}){handle(this,h);options(o,['operationId','acknowledge']);if(!str(o.operationId,128)||o.acknowledge!==true)throw fail('WEBMCP074_INPUT','Own operation and explicit cancellation acknowledgement required');return {kind:'cdp-tool-cancel074',handle:h,...await runtime(this,h,'cancel',{operationId:o.operationId})};},
 async closeCDPTools074(h,o={}){handle(this,h);options(o,[]);let r;try{r=await runtime(this,h,'close');}catch(e){if(e.code!=='WEBMCP074_HANDLE')throw e;r={state:'no-retained-watch',invocationsCanceled:false,meaning:'Watch record unavailable in the provider. Earlier invocation effects remain unknown.'};}this.peerWebMCP074Handles?.delete(h.id);return {kind:'cdp-tools-closed074',...r};},
 async closeOwnCDPTools074(){const result=[];for(const h of this.peerWebMCP074Handles?.values()??[])try{result.push(await this.closeCDPTools074(h));}catch(e){result.push({handle:h,state:'cleanup-unknown',code:e.code??'UNAVAILABLE'});}return result;}
};
const obj=(properties,required=[])=>({type:'object',additionalProperties:false,properties,required});
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});const operationId={type:'string',minLength:1,maxLength:128};
export const peerWebMCP074Schemas={
 openCDPTools074:obj({ttlMs:integer(1000,900000),maxBytes:integer(4096,8388608),maxEventBytes:integer(1024,8388608),discoveryMs:integer(0,2000)}),
 readCDPTools074:obj({maxTools:integer(1,512),maxBytes:integer(2048,8388608),includeSchemas:{type:'boolean'}}),
 invokeCDPTool074:obj({reference:{type:'object'},args:{type:'object'},postcondition:{type:'object'},acknowledge:{const:true},operationId},['reference','args','postcondition','acknowledge','operationId']),
 readCDPInvocation074:obj({operationId},['operationId']),cancelCDPInvocation074:obj({operationId,acknowledge:{const:true}},['operationId','acknowledge']),closeCDPTools074:obj({})
};
export const peerWebMCP074TabNames=['openCDPTools074'];
export const peerWebMCP074HandleNames=['readCDPTools074','invokeCDPTool074','readCDPInvocation074','cancelCDPInvocation074','closeCDPTools074'];
