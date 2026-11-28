import {isAbsolute} from 'node:path';
import {inspectData066} from './data-boundary066.mjs';
import {validateArtifact} from './source-adapters.mjs';
import {routineSchemas,routineValidate} from './browser-routine.mjs';
import {watchSetupFailure} from './browser-diagnostics.mjs';
const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const check=(o,keys)=>{inspectData066(o,{maxBytes:1048576,maxDepth:20,maxNodes:20000,phase:'input'});if(!isObj(o)||Object.keys(o).some(k=>!keys.includes(k)))throw Error('Invalid field download options');};
const str=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n;
const handle={type:'object',description:'Original handle returned by the existing observer; session-bound and mutable.'};
const artifact={type:'object',additionalProperties:false,required:['path'],properties:{path:{type:'string',minLength:1,maxLength:4096},format:{type:'string',maxLength:128},expectedSha256:{type:'string',pattern:'^[a-fA-F0-9]{64}$'},
 expectedBytes:{type:'integer',minimum:1,maximum:1073741824},modifiedSinceUTC:{type:'string',format:'date-time',maxLength:24,
  pattern:'^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{3})?Z$',
  description:'Optional lower bound for the measured local file modification timestamp in UTC. This is not download attribution.'},
 maxBytes:{type:'integer',minimum:1,maximum:1073741824}}};
const action={...routineSchemas.routineAction,properties:{...routineSchemas.routineAction.properties,kind:{const:'click'}},required:['id','kind','target']};
export const fieldDownload069Schemas={
 prepareFieldDownload069:{type:'object',additionalProperties:false,properties:{url:{type:'string',minLength:1,maxLength:8192},ttlMs:{type:'integer',minimum:1,maximum:3600000},watchPopups:{type:'boolean'}}},
 activateFieldDownload069:{type:'object',additionalProperties:false,required:['downloadHandle','action'],properties:{downloadHandle:handle,popupHandle:handle,action}},
 inspectFieldDownload069:{type:'object',additionalProperties:false,properties:{downloadHandle:handle,popupHandle:handle,popupBaseline:{type:'integer',minimum:0},relatedTabIds:{type:'array',maxItems:20,uniqueItems:true,items:{type:'integer',minimum:0}},artifact,actionId:{type:'string',pattern:'^[A-Za-z0-9_-]{1,96}$'}}},
 diagnoseFieldAction069:{type:'object',additionalProperties:false,properties:{selector:{type:'string',minLength:1,maxLength:4096},body:{type:'string',minLength:1,maxLength:1048576}}}
};
function dlCheck(c,id,h){const lease=c.leases?.get(id);return !!lease&&h?.kind==='page-download'&&h.tabId===id&&h.subscription?.connectionDocument===lease.connectionDocument;}
function popCheck(c,id,h){const lease=c.leases?.get(id);return !!lease&&h?.kind==='routine-popup-watch'&&h.tabId===id&&h.connectionDocument===lease.connectionDocument&&h.watch?.connectionDocument===lease.connectionDocument;}
const expiry=h=>!Number.isFinite(h?.expiresAt)?'unknown':Date.now()>=h.expiresAt?'expired':'within-declared-ttl';
async function download(c,id,h){if(!h)return {state:'not-requested'};if(!dlCheck(c,id,h))return {state:'unavailable',reason:'foreign-or-missing-lease'};const e=expiry(h);if(e==='expired'||h.closed||h.observationLost)return {state:'unavailable',reason:e==='expired'?'declared-expired':'closed-or-lost',expiresAt:h.expiresAt??null};try{return {state:'observed',value:await c.downloadStatus(h),expiresAt:h.expiresAt??null};}catch{return {state:'unavailable',reason:'watch-unavailable',expiresAt:h.expiresAt??null};}}
async function popups(c,id,h,baseline=0){if(!h)return {state:'not-requested',candidates:[]};if(!popCheck(c,id,h))return {state:'unavailable',reason:'foreign-or-missing-lease',candidates:[]};if(expiry(h)==='expired')return {state:'unavailable',reason:'declared-expired',expiresAt:h.expiresAt,candidates:[]};try{const r=await c.readWatch(h.watch,{after:baseline,limit:64});const entries=Array.isArray(r.entries)?r.entries:[];const complete=!r.closed&&!r.reset&&!r.dropped&&!r.rejected&&!r.next&&Array.isArray(r.entries);const candidates=entries.flatMap(e=>{const t=e.params?.[0];return t?.openerTabId===id&&Number.isSafeInteger(t.id)&&Number.isSafeInteger(e.seq)?[{seq:e.seq,tabId:t.id,openerTabId:id}]:[];});return {state:complete?'observed':'partial',candidates,cursor:r.cursor??baseline,expiresAt:h.expiresAt,coverage:{closed:!!r.closed,reset:!!r.reset,dropped:r.dropped??null,rejected:r.rejected??null,backlog:!!r.next},meaning:'Opener and timing only; not action causality or ownership.'};}catch{return {state:'unavailable',reason:'watch-unavailable',expiresAt:h.expiresAt??null,candidates:[]};}}
function utcTime(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value))return NaN;
 const ms=Date.parse(value);
 return Number.isFinite(ms)&&new Date(ms).toISOString()===(value.length===20?value.slice(0,-1)+'.000Z':value)?ms:NaN;
}
async function fileCheck(x){
 if(x===undefined)return {state:'not-requested'};
 check(x,Object.keys(artifact.properties));
 const maxBytes=x.maxBytes??1073741824,lowerBound=x.modifiedSinceUTC===undefined?null:utcTime(x.modifiedSinceUTC);
 if(!str(x.path,4096)||!isAbsolute(x.path)||x.format!==undefined&&(typeof x.format!=='string'||x.format.length>128)||
    x.expectedSha256!==undefined&&!/^[a-f0-9]{64}$/i.test(x.expectedSha256)||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>1073741824||
    x.expectedBytes!==undefined&&(!Number.isSafeInteger(x.expectedBytes)||x.expectedBytes<1||x.expectedBytes>maxBytes)||
    (lowerBound!==null&&!Number.isFinite(lowerBound)))throw Error('Explicit absolute path and bounded artifact options required');
 try{
  const v=await validateArtifact({path:x.path,format:x.format,expectedBytes:x.expectedBytes,maxBytes,observeMtime:lowerBound!==null});
  const hashMatches=x.expectedSha256===undefined||!v.sha256?null:v.sha256.toLowerCase()===x.expectedSha256.toLowerCase();
  const modifiedAt=v.modifiedAtUTC===undefined||v.modifiedAtUTC===null?null:Date.parse(v.modifiedAtUTC);
  const timeMatches=lowerBound===null||modifiedAt===null?null:modifiedAt>=lowerBound;
  const mismatch=hashMatches===false||timeMatches===false||v.reasons?.some(reason=>['expected_size_mismatch','format_mismatch'].includes(reason));
  return {state:mismatch?'mismatch':v.valid&&(lowerBound===null||timeMatches===true)?'checked':'unverified',
   path:x.path,value:v,hashMatches,...(lowerBound===null?{}:{timeCheck:{modifiedSinceUTC:x.modifiedSinceUTC,modifiedAtUTC:v.modifiedAtUTC??null,matches:timeMatches}}),
   attribution:'Caller-selected file. Format, size, hash and filesystem time do not establish which action created it.'};
 }catch(e){return {state:'unavailable',path:x.path,reason:typeof e?.code==='string'?e.code:'validation-unavailable'};}
}
export const fieldDownload069Methods={
 async prepareFieldDownload069(tabId,o={}){
  check(o,['url','ttlMs','watchPopups']);
  if(o.url!==undefined&&!str(o.url,8192)||o.ttlMs!==undefined&&(!Number.isSafeInteger(o.ttlMs)||o.ttlMs<1||o.ttlMs>3600000)||o.watchPopups!==undefined&&typeof o.watchPopups!=='boolean')
   throw Error('Invalid preparation bounds');
  const d=await this.prepareDownload(tabId,{...(o.url?{url:o.url}:{}),...(o.ttlMs?{ttlMs:o.ttlMs}:{})});
  let p;
  try{if(o.watchPopups)p=await this.armPopups(tabId,{...(o.ttlMs?{ttlMs:o.ttlMs}:{})});}
  catch(e){
   throw await watchSetupFailure(e,{stage:'popup-setup',observer:'prepareDownload',tabId,watch:d.subscription,expiresAt:d.expiresAt},
    ()=>this.closeDownload(d));
  }
  return {kind:'field-download-prepare069',downloadHandle:d,popupHandle:p??null,action:{state:'not-attempted'},meaning:'Persist original handles; preparation does not activate a download. Popup observer is profile-scoped for tab creation metadata, filtered by opener on read.'};
 },
 async activateFieldDownload069(tabId,o={}){check(o,['downloadHandle','popupHandle','action']);if(!dlCheck(this,tabId,o.downloadHandle)||expiry(o.downloadHandle)!=='within-declared-ttl'||o.downloadHandle.closed||o.downloadHandle.observationLost)throw Error('Active matching download observation required; no action attempted');if(!isObj(o.action)||o.action.kind!=='click'||!str(o.action.id,96))throw Error('One explicit click and operation id required');routineValidate('routineAction',o.action);const d=await download(this,tabId,o.downloadHandle);if(d.state!=='observed'||d.value.state==='unknown'||d.value.observation?.backlog)throw Error('Download observation unavailable or incomplete; no action attempted');const p=await popups(this,tabId,o.popupHandle);if(o.popupHandle&&p.state!=='observed')throw Error('Popup observation unavailable or incomplete; no action attempted');const baseline=p.cursor??0,downloadCursor=o.downloadHandle.cursor,knownGuids=new Set((d.value.items??[]).map(x=>x.guid));if(expiry(o.downloadHandle)!=='within-declared-ttl'||o.popupHandle&&expiry(o.popupHandle)!=='within-declared-ttl')throw Error('Observation expired before action; no action attempted');let actionResult;try{const r=await this.routineAction(tabId,o.action);actionResult={state:'returned',value:r};}catch(e){actionResult={state:'error',code:typeof e?.code==='string'?e.code.slice(0,200):null,operationId:typeof e?.operationId==='string'?e.operationId.slice(0,96):o.action.id,dispatch:e?.dispatch??'unknown',effectUnknown:e?.effectUnknown??true,message:typeof e?.message==='string'?e.message.slice(0,500):null};}const browserObservation=await download(this,tabId,o.downloadHandle),relatedTargets=await popups(this,tabId,o.popupHandle,baseline);browserObservation.baseline={cursor:downloadCursor,knownGuids:[...knownGuids]};browserObservation.candidates=browserObservation.state==='observed'?(browserObservation.value.items??[]).filter(x=>!knownGuids.has(x.guid)):[];browserObservation.candidateMeaning='Newly observed since pre-action sample; neither timing nor URL proves cause. Candidate coverage depends on the observer and is not exhaustive when events are missed.';return {kind:'field-download-action069',downloadHandle:o.downloadHandle,action:actionResult,browserObservation,relatedTargets:{...relatedTargets,baseline},artifact:{state:'not-requested'},attribution:'Source observer and opener events are temporal observations, not proof of causation or saved file identity.',needsReconciliation:true,replay:'No automatic retry. Reconcile journal, browser and explicit local artifact before another activation.'};},
 async inspectFieldDownload069(tabId,o={}){
  check(o,['downloadHandle','popupHandle','popupBaseline','relatedTabIds','artifact','actionId']);
  if(o.popupBaseline!==undefined&&(!Number.isSafeInteger(o.popupBaseline)||o.popupBaseline<0)||
     o.actionId!==undefined&&!/^[A-Za-z0-9_-]{1,96}$/.test(o.actionId)||
     o.relatedTabIds!==undefined&&(!Array.isArray(o.relatedTabIds)||o.relatedTabIds.length>20||
      new Set(o.relatedTabIds).size!==o.relatedTabIds.length||o.relatedTabIds.some(x=>!Number.isSafeInteger(x)||x<0)))
   throw Error('Invalid reconciliation bounds');
  const browserObservation=await download(this,tabId,o.downloadHandle);
  const relatedTargets=await popups(this,tabId,o.popupHandle,o.popupBaseline??0);
  relatedTargets.selected=(o.relatedTabIds??[]).map(id=>{
   const candidate=relatedTargets.candidates.find(x=>x.tabId===id),lease=this.leases?.get(id);
   return {tabId:id,state:candidate&&lease?.owned===true&&lease.connectionDocument===this.leases?.get(tabId)?.connectionDocument?'owned-associated':'unverified',
    association:candidate?'observed-opener':'not-observed',ownership:lease?.owned===true?'owned-lease':'not-established'};
  });
  const result=await fileCheck(o.artifact),observed=browserObservation.value;
  const count=Array.isArray(observed?.items)?observed.items.length:null;
  const browserEvent=browserObservation.state!=='observed'?browserObservation.state:
   observed?.state==='unknown'||observed?.state==='partial'||count===null?'observation-incomplete':count?'items-observed':'not-seen';
  const jsonSyntax=result.value?.jsonSyntax;
  const xmlSyntax=result.value?.xmlSyntax;
  const mediaSubtype=result.value?.mediaSubtype;
  const summary={fileCheck:result.state,browserEvent,sourceToFile:'unverified',...(jsonSyntax?{jsonSyntax}:{}),
   ...(xmlSyntax?{xmlSyntax}:{}),...(mediaSubtype?{mediaSubtype}:{}),
   next:result.state==='checked'&&xmlSyntax?.state==='valid'?'The file passed the XML syntax check. Use a domain-specific reader to verify any required namespaces or schema.':
    result.state==='checked'?'Use the checked file for content work. Inspect matching Chrome evidence only if origin or completion attribution matters.':
    result.state==='mismatch'?'Inspect the mismatch and select the expected file before drawing a conclusion.':
    xmlSyntax?.state==='invalid'?'Inspect the XML syntax error before using the file for content work.':
    xmlSyntax?.state==='unverified'||mediaSubtype?.expected.endsWith('+xml')?'Inspect the XML verification status and use a reader that supports the required encoding, syntax or subtype.':
    'Inspect the available browser observation and verify the specific local file if needed.'};
  return {kind:'field-download-inspection069',summary,...(o.downloadHandle?{downloadHandle:o.downloadHandle}:{}),
   action:{state:'not-inspected',operationId:o.actionId??null},browserObservation,relatedTargets,artifact:result,
   attribution:'Caller-selected local file and observed candidate targets are separate evidence; no causal attribution is inferred.',
   needsReconciliation:true,replay:'No action executed or retried.',
   lifecycle:{download:browserObservation.state,popup:relatedTargets.state,artifact:result.state,meaning:'Observer availability and local artifact availability are independent.'}};
 },
 async diagnoseFieldAction069(tabId,o={}){check(o,['selector','body']);if(o.selector!==undefined&&(!str(o.selector,4096)||!o.selector.trim())||o.body!==undefined&&!str(o.body,1048576)||o.selector===undefined&&o.body===undefined)throw Error('Selector or trusted body required');const get=async f=>{try{return {state:'observed',value:await f()};}catch(e){return {state:'unavailable',code:typeof e?.code==='string'?e.code.slice(0,200):null};}};const source=await get(()=>this.identity(tabId)),focus=await get(()=>this.focusInfo(tabId)),preflight=o.selector?await get(()=>this.preflight(tabId,{selector:o.selector,maxCandidates:3})):{state:'not-requested'},syntax=o.body?await get(()=>this.checkTargetSyntax(tabId,{body:o.body})):{state:'not-requested'};return {kind:'field-action-context069',source,focus,preflight,syntax,effectsDispatched:false,meaning:'Sampled context cannot determine a prior action failure or prove its dispatch state. No focus changed.'};}
};
