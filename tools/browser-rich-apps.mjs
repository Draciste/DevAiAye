import {withDOMReader} from './dom-native057.mjs';
import {hasIdentityText} from './utf16-slice.mjs';
import {scriptValue} from './script-data.mjs';
import {jsonSnapshot086,equalJSONSnapshots086} from './json-equality086.mjs';
import {richAppRuntime,traverseVirtualRuntime,richObserverRuntime} from './rich-app-runtime.mjs';
import {withArtifact,writeAll} from './browser-exports.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {withinCodePoints} from './utf16-slice.mjs';
const J=JSON.stringify;
const pathOK=p=>Array.isArray(p)&&p.length>0&&p.length<=12&&p.every(k=>typeof k==='string'&&/^[$A-Z_a-z][$\w]*$/.test(k)&&!['__proto__','prototype','constructor'].includes(k));
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const bounded=(maxLength,description)=>({type:'string',minLength:1,maxLength,description});
export const virtualTraversalSchema={
 type:'object',additionalProperties:false,
 required:['containerSelector','rowSelector','idAttribute','versionPath','expectedDocument','expectedVersion','acknowledgeScroll'],
 properties:{
  containerSelector:bounded(512,'Unique scroll container.'),rowSelector:bounded(512,'Rows in the container DOM, including offscreen rows.'),
  idAttribute:bounded(512,'Stable nonblank DOM identity.'),valueAttribute:bounded(128,'Optional value attribute.'),
  endSelector:bounded(512,'End marker inside the scroll container, checked at scroll end.'),
  endMarkerMode:{enum:['visible','dom'],default:'visible',description:'Require one visible matching marker, or explicitly require one DOM match even when hidden.'},
  versionPath:{type:'array',minItems:1,maxItems:12,items:{type:'string',pattern:'^[$A-Z_a-z][$\\w]*$',not:{enum:['__proto__','prototype','constructor']}}},
  expectedDocument:{type:'string',minLength:1},expectedVersion:{anyOf:[{type:'null'},{type:'boolean'},{type:'number'},{type:'string',maxLength:4096}]},
  acknowledgeScroll:{const:true},includeText:{type:'boolean',default:true},maxTextChars:{...integer(0,10000),default:2000,description:'Returned text prefix in UTF-16 code units.'},
  recheckWindows:{...integer(0,8),default:0,description:'Revisit up to this many representative windows including the first, in reverse order. Uses the same maxWindows and timeoutMs. Does not prove a simultaneous snapshot.'},
  maxWindows:{...integer(1,1000),default:50},maxRows:{...integer(1,100000),default:5000},
  timeoutMs:{...integer(1,120000),default:30000},settleMs:{...integer(0,5000),default:100},stepFraction:{type:'number',exclusiveMinimum:0,maximum:1,default:0.8},
  rowMode:{enum:['dom','visible'],description:'Count DOM matches or only CSS-visible rows. Visibility does not require viewport intersection.'},
  expectedCount:{...integer(0,100000),description:'Caller-observed count of distinct DOM IDs, at most maxRows.'},
  requireStableContent:{type:'boolean',description:'Require full row text without changes in overlapping windows. This alone cannot verify unseen or consistently wrong values.'},
  requireOrder:{type:'boolean',default:false,description:'Require expectedIds or expectedRows in observed DOM order, including each overlapping window. No visual or unobserved order is inferred.'},
  expectedRows:{type:'array',maxItems:2000,description:'Independent export, exact DOM text and optional valueAttribute per public id. Implies stable content and expected IDs. Host only, up to 1 MiB.',
   items:{type:'object',additionalProperties:false,required:['id','text'],properties:{
    id:{type:'string',minLength:1,maxLength:256,pattern:'\\S'},text:{type:'string',maxLength:10000},value:{type:'string',maxLength:10000}
   }}},
  expectedIds:{type:'array',maxItems:2000,uniqueItems:true,items:{type:'string',minLength:1,maxLength:256,pattern:'\\S'},
   description:'Independent public row IDs in any order, up to 64 KiB of UTF-8 keys. Implies expectedCount and requires reaching the scroll end.'},
  output:{type:'string',minLength:1},maxBytes:integer(1,67108864),id:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,96}$'}
 },
 allOf:[{if:{required:['output']},then:{required:['maxBytes']}}]
};
const virtualOptions=new Set(Object.keys(virtualTraversalSchema.properties));
function validate(o){if(!o||!pathOK(o.path))throw Error('Explicit object path required');for(const k of ['versionPath','selectionPath','cameraPath','conditionPath'])if(o[k]!==undefined&&!pathOK(o[k]))throw Error('Invalid '+k);if(!Number.isSafeInteger(o.limit)||o.limit<1||o.limit>100000)throw Error('limit must be 1..100000');if(o.limit>10000&&(!['cytoscape','plotly'].includes(o.kind)||!o.output||o.acknowledgeCost!==true))throw Error('Large graph projection requires output and acknowledgeCost:true');if(o.matrixLimit!==undefined&&(!Number.isSafeInteger(o.matrixLimit)||o.matrixLimit<1||o.matrixLimit>16))throw Error('matrixLimit must be 1..16');if(o.fields!==undefined&&(!o.fields||typeof o.fields!=='object'||Array.isArray(o.fields)||Object.keys(o.fields).length>30||Object.entries(o.fields).some(([k,p])=>!/^[$A-Z_a-z][$\w]*$/.test(k)||!pathOK(p))))throw Error('Invalid field paths');if(o.maxNodes!==undefined&&(!Number.isSafeInteger(o.maxNodes)||o.maxNodes<1||o.maxNodes>1000000)||o.maxStringChars!==undefined&&(!Number.isSafeInteger(o.maxStringChars)||o.maxStringChars<1||o.maxStringChars>16777216))throw Error('Invalid global serialization budget');if(((o.maxNodes??5000)>5000||(o.maxStringChars??1048576)>1048576)&&(!o.output||o.acknowledgeCost!==true))throw Error('Larger serialization budget requires output and acknowledgeCost:true');if(JSON.stringify(o).length>100000)throw Error('Options too large');}
const same=(a,b)=>a?.document===b?.document&&a?.url===b?.url;
const sameSource=(a,b)=>same(a,b)&&a?.frameIndex===b?.frameIndex&&a?.frameDocument===b?.frameDocument&&a?.frameURL===b?.frameURL;
const snapshotOptions=new Set(['kind','path','versionPath','selectionPath','cameraPath','conditionPath','limit','matrixLimit','fields','maxNodes','maxStringChars','output','maxBytes','acknowledgeCost','acknowledgeData','coordinate','point','rendered','source','crs','filter','pick','acknowledgePickCall','frameIndex','expectedFrameDocument']);
const actionOptions=new Set(['path','versionPath','conditionPath','expectedVersion','expectedBefore','expectedAfter','expectedDocument','method','args','acknowledgeAction','id','maxNodes','maxStringChars','output','acknowledgeCost','frameIndex','expectedFrameDocument']);
function knownOptions(o,allowed){if(!o||typeof o!=='object'||Array.isArray(o))throw Error('Options object required');const unknown=Object.keys(o).filter(k=>!allowed.has(k));if(unknown.length)throw Error('Unknown rich app option: '+unknown.join(', '));}
function frameOptions(o){if(o.frameIndex!==undefined&&(!Number.isSafeInteger(o.frameIndex)||o.frameIndex<0||o.frameIndex>99))throw Error('frameIndex must be 0..99');if(o.expectedFrameDocument!==undefined&&(typeof o.expectedFrameDocument!=='string'||!o.expectedFrameDocument||o.expectedFrameDocument.length>256))throw Error('expectedFrameDocument must be a nonempty document identity');}

function matchesProjection(actual,expected,arrayPaths,path){
 if(actual===expected)return true;
 if(actual===null||expected===null||typeof actual!=='object'||typeof expected!=='object')return false;
 const keys=Object.keys(actual);
 if(Array.isArray(expected)&&arrayPaths.has(path)){
  if(actual.truncated||actual.indexCoverage.sampledHoles!==0)return false;
  return matchesProjection(actual.items,expected,arrayPaths,path+'/'+keys.indexOf('items'));
 }
 if(Array.isArray(actual)!==Array.isArray(expected)||keys.length!==Object.keys(expected).length)return false;
 return keys.every((key,index)=>Object.hasOwn(expected,key)&&
  matchesProjection(actual[key],expected[key],arrayPaths,path+'/'+index));
}

const observerEvents=new Set(['error','idle','load','sourcedata','render','afterplot']);
const observerHandle=(c,h)=>{if(!h||h.kind!=='rich-observer-handle'||typeof h.id!=='string'||!/^[a-f0-9-]{36}$/.test(h.id)||h.session!==c.session||!Number.isSafeInteger(h.tabId)||typeof h.document!=='string'||typeof h.connectionDocument!=='string'||c.leases?.get(h.tabId)?.connectionDocument!==h.connectionDocument)throw Error('Foreign or stale observer handle');};
async function observerCall(c,tabId,q){return c.run(await c.targetCode(tabId,`return target.evaluate(${richObserverRuntime.toString()},${scriptValue(q)});`));}
export const richAppMethods={
 async openRichAppObserver(tabId,{path,versionPath,events,capacity=100,ttlMs=30000,acknowledgeObserver=false}={}){
  const lease=this.leases?.get(tabId);if(!lease||!this.session)throw Error('Claim required');if(acknowledgeObserver!==true)throw Error('acknowledgeObserver:true required');if(!pathOK(path)||versionPath!==undefined&&!pathOK(versionPath)||!Array.isArray(events)||!events.length||events.length>6||new Set(events).size!==events.length||events.some(x=>!observerEvents.has(x))||!Number.isSafeInteger(capacity)||capacity<1||capacity>5000||!Number.isSafeInteger(ttlMs)||ttlMs<100||ttlMs>120000)throw Error('Invalid bounded observer');
  const before=await this.identity(tabId),id=randomUUID(),handle={kind:'rich-observer-handle',id,session:this.session,tabId,connectionDocument:lease.connectionDocument,document:before.document,url:before.url};let result;try{result=await observerCall(this,tabId,{action:'open',id,path,versionPath,events,capacity,ttlMs});const after=await this.identity(tabId);if(!same(before,after)||this.leases.get(tabId)!==lease)throw Error('Source changed during observer registration');}catch(e){e.observerHandle=handle;e.effectUnknown=true;throw e;}return {kind:'rich-observer-open',handle,...result,meaning:'Listeners registered on the explicit page object. TTL cleanup is best effort while this document remains alive.'};
 },
 async readRichAppObserver(handle,{after=0,limit=100}={}){
  observerHandle(this,handle);if(!Number.isSafeInteger(after)||after<0||!Number.isSafeInteger(limit)||limit<1||limit>5000)throw Error('Invalid cursor/limit');const before=await this.identity(handle.tabId);if(!same(before,handle))return {kind:'rich-observer-read',state:'partial',reason:'document-changed',entries:[]};const result=await observerCall(this,handle.tabId,{action:'read',id:handle.id,after,limit});const post=await this.identity(handle.tabId);const stable=same(before,post)&&this.leases.get(handle.tabId)?.connectionDocument===handle.connectionDocument;if(result.invalidCursor)return {kind:'rich-observer-read',state:'partial',reason:stable?'invalid-cursor':'document-changed',entries:[],cursorCoverage:'Numeric cursors are not bound to a handle or generation; equal in-range values from another observer cannot be detected.'};const versionUnavailable=result.versionCoverage==='explicit-field'&&(result.initialVersion?.state==='unavailable'||result.currentVersion?.state==='unavailable');const versionChanged=result.versionCoverage==='explicit-field'&&J(result.initialVersion)!==J(result.currentVersion);return {kind:'rich-observer-read',state:stable&&!result.gap&&!result.callbackLoss&&!versionChanged&&!versionUnavailable?'observed':'partial',reason:!stable?'document-changed':result.callbackLoss?'callback-loss':result.gap?'ring-gap':versionUnavailable?'version-unavailable':versionChanged?'version-changed':null,...result,versionChanged,cursorCoverage:'Numeric cursors are not bound to a handle or generation; equal in-range values from another observer cannot be detected.',meaning:'Page-reported events only; no event does not establish successful rendering or absence of errors.'};
 },
 async closeRichAppObserver(handle){observerHandle(this,handle);const before=await this.identity(handle.tabId);if(!same(before,handle))return {kind:'rich-observer-close',state:'partial',reason:'document-changed'};const r=await observerCall(this,handle.tabId,{action:'close',id:handle.id});return {kind:'rich-observer-close',state:r.cleanupErrors?'partial':'closed',...r};},
 async richAppSnapshot(tabId,options={},trackFieldArrays=false){
  knownOptions(options,snapshotOptions);frameOptions(options);const o={limit:100,...options};if(!['map','scene','cytoscape','plotly','model','job','virtual'].includes(o.kind))throw Error('Unknown adapter');validate(o);if(o.acknowledgeData!==true)throw Error('acknowledgeData:true required: page model may contain sensitive data');if(!this.leases?.has(tabId))throw Error('Claim required');
  if(o.output!==undefined&&(!Number.isSafeInteger(o.maxBytes)||o.maxBytes<1||o.maxBytes>67108864))throw Error('output requires maxBytes 1..67108864');
  const input=trackFieldArrays?{...o,trackFieldArrays:true}:o;
  const before=await this.identity(tabId),lease=this.leases.get(tabId),frameIndex=o.frameIndex??0;const observation=await this.run(await this.targetCode(tabId,`const i=${scriptValue(frameIndex)},f=target.frames()[i];if(!f)throw Error('Selected frame unavailable');const identity=()=>f.evaluate(()=>({document:String(performance.timeOrigin),url:location.href}));const before=await identity();if(${scriptValue(o.expectedFrameDocument??null)}!==null&&before.document!==${scriptValue(o.expectedFrameDocument??null)})throw Error('Selected frame document does not match expectedFrameDocument');const result=await f.evaluate(${richAppRuntime.toString()},${scriptValue(input)});const after=await identity();if(target.frames()[i]!==f||before.document!==after.document||before.url!==after.url)throw Error('Selected frame changed during observation');return {result,frame:before};`));const after=await this.identity(tabId);if(!same(before,after)||this.leases.get(tabId)!==lease)throw Error('Source changed during observation');const r=observation.result;
  const result={...r,source:{tabId,document:before.document,url:before.url,frameIndex,frameDocument:observation.frame.document,frameURL:observation.frame.url},sourceContinuity:'main and selected frame document and URL stable across observation',limitations:['Explicit page API calls can allocate before output bounds; adapter cannot prove dataset completeness.','Version metadata is caller-selected; missing version does not prove stable app data.']};
  if(o.output){const b=Buffer.from(J(result));if(b.length>o.maxBytes)throw Error('Artifact exceeds maxBytes');const artifact=await withArtifact(o.output,async f=>{await writeAll(f,b);return {bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')};});return {kind:'rich-app-artifact',adapter:o.kind,artifact,source:result.source,sourceVersionBefore:r.sourceVersionBefore,sourceVersionAfter:r.sourceVersionAfter,versionStable:r.versionStable,serialization:r.serialization,coverage:'Serialized bounded adapter result, not raw source or full dataset'};}
  return result;
 },
 async waitRichAppState(tabId,options={}){
  options=jsonSnapshot086(options);
  const {ready,error:failure,timeoutMs=10000,pollMs=250,expectedVersion,...snapshot}=options;knownOptions(snapshot,snapshotOptions);frameOptions(snapshot);
  if(!ready||typeof ready!=='object'||Array.isArray(ready)||!Object.keys(ready).length||!snapshot.fields||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>120000||!Number.isSafeInteger(pollMs)||pollMs<20||pollMs>10000||!snapshot.versionPath||snapshot.output!==undefined||expectedVersion===undefined)throw Error('Explicit field predicates, version, and bounded timing required');
  const predicates=[ready,...(failure===undefined?[]:[failure])];if(predicates.some(p=>!p||typeof p!=='object'||Array.isArray(p)||!Object.keys(p).length||Object.keys(p).some(k=>!Object.hasOwn(snapshot.fields,k))))throw Error('Predicates must reference selected fields');
  const start=performance.now();let samples=0,first=null,last=null;
  while(true){
   try{
    const {fieldArrayPaths,...observation}=jsonSnapshot086(await this.richAppSnapshot(tabId,{...snapshot,limit:snapshot.limit??100},true));
    last=observation;samples++;if(!first)first=last.source;
    if(last.serialization?.truncated)return {kind:'rich-app-wait',state:'partial',reason:'serialization-truncated',samples,last};
    if(!sameSource(first,last.source)||last.versionStable!==true||
      !equalJSONSnapshots086(last.sourceVersionBefore,expectedVersion)||!equalJSONSnapshots086(last.sourceVersionAfter,expectedVersion)){
     return {kind:'rich-app-wait',state:'partial',reason:'source-or-version-changed',samples,last};
    }
    const fields=last.result?.fields;
    if(!fields||Object.keys(snapshot.fields).some(k=>!Object.hasOwn(fields,k)))return {kind:'rich-app-wait',state:'partial',reason:'field-projection-unavailable',samples,last};
    const arrayPaths=new Set(fieldArrayPaths),fieldKeys=Object.keys(fields);
    const matches=p=>p&&Object.entries(p).every(([key,expected])=>Object.hasOwn(fields,key)&&
     matchesProjection(fields[key],expected,arrayPaths,'/'+fieldKeys.indexOf(key)));
    if(matches(failure))return {kind:'rich-app-wait',state:'error',reason:'explicit-error-predicate',samples,last};
    if(matches(ready))return {kind:'rich-app-wait',state:'ready',reason:'explicit-ready-predicate',samples,last,meaning:'Observed app fields only; render and persistence require explicit predicates'};
   }catch(e){return {kind:'rich-app-wait',state:'partial',reason:'observation-unavailable',samples,error:String(e.message).slice(0,500)};}
   if(performance.now()-start>=timeoutMs)return {kind:'rich-app-wait',state:'partial',reason:'timeout',samples,last};
   await new Promise(r=>setTimeout(r,Math.min(pollMs,Math.max(0,timeoutMs-(performance.now()-start)))));
  }
 },
 async traverseVirtualList(tabId,options={}){
  knownOptions(options,virtualOptions);
  const q={recheckWindows:0,maxWindows:50,maxRows:5000,timeoutMs:30000,settleMs:100,stepFraction:0.8,maxTextChars:2000,includeText:true,endMarkerMode:'visible',...options};
  if(!this.leases?.get(tabId)?.owned||q.acknowledgeScroll!==true)throw Error('Owned target and acknowledgeScroll:true required');
  if(!['visible','dom'].includes(q.endMarkerMode)||!['visible','dom'].includes(q.rowMode??'dom')||typeof q.includeText!=='boolean')throw Error('Invalid virtual visibility options');
  const versionValid=q.expectedVersion===null||typeof q.expectedVersion==='boolean'||Number.isFinite(q.expectedVersion)||withinCodePoints(q.expectedVersion,4096);
  const validText=(value,max)=>withinCodePoints(value,max)&&value.length>0;
  if(!pathOK(q.versionPath)||!versionValid||typeof q.expectedDocument!=='string'||!q.expectedDocument||!['containerSelector','rowSelector','idAttribute'].every(k=>validText(q[k],512))||q.endSelector!==undefined&&!validText(q.endSelector,512)||q.valueAttribute!==undefined&&!validText(q.valueAttribute,128)||!Number.isSafeInteger(q.maxWindows)||q.maxWindows<1||q.maxWindows>1000||!Number.isSafeInteger(q.maxRows)||q.maxRows<1||q.maxRows>100000||!Number.isSafeInteger(q.timeoutMs)||q.timeoutMs<1||q.timeoutMs>120000||!Number.isSafeInteger(q.settleMs)||q.settleMs<0||q.settleMs>5000||!Number.isFinite(q.stepFraction)||q.stepFraction<=0||q.stepFraction>1||!Number.isSafeInteger(q.maxTextChars)||q.maxTextChars<0||q.maxTextChars>10000||q.expectedCount!==undefined&&(!Number.isSafeInteger(q.expectedCount)||q.expectedCount<0||q.expectedCount>q.maxRows))throw Error('Invalid bounded virtual traversal');
  if(!Number.isSafeInteger(q.recheckWindows)||q.recheckWindows<0||q.recheckWindows>8)throw Error('recheckWindows must be an integer from 0 to 8');
  if(q.requireStableContent!==undefined&&typeof q.requireStableContent!=='boolean')throw Error('Invalid requireStableContent');
  if(q.requireOrder!==undefined&&typeof q.requireOrder!=='boolean')throw Error('Invalid requireOrder');
  if(q.requireOrder&&q.expectedRows===undefined&&q.expectedIds===undefined)
   throw Error('requireOrder needs an independent expectedRows or expectedIds sequence');
  const strict=q.requireStableContent===true||q.expectedRows!==undefined;
  if(strict&&!q.includeText)throw Error('Stable content requires includeText');
  let expected,reference;
  if(q.expectedRows!==undefined){
   if(q.expectedIds!==undefined||!Array.isArray(q.expectedRows)||q.expectedRows.length>2000)
    throw Error('Use expectedRows alone with up to 2000 reference rows');
   reference=new Map();
   let bytes=0;
   for(const row of q.expectedRows){
    const valueRequired=q.valueAttribute!==undefined;
    if(!row||typeof row!=='object'||Array.isArray(row)||!Object.hasOwn(row,'text')||!Object.hasOwn(row,'id')||
       Object.keys(row).some(k=>!['text','id','value'].includes(k))||Object.hasOwn(row,'value')!==valueRequired||
       !validText(row.id,256)||reference.has(row.id))throw Error('Invalid or duplicate expectedRows reference');
    for(const s of valueRequired?[row.id,row.text,row.value]:[row.id,row.text]){
     if(typeof s!=='string'||s.length>10000||!s.isWellFormed()||(bytes+=Buffer.byteLength(s))>1048576)
      throw Error('Invalid or oversized expectedRows value');
    }
    reference.set(row.id,{text:row.text,value:valueRequired?row.value:undefined});
   }
   q.expectedIds=[...reference.keys()];
   delete q.expectedRows;
  }
  delete q.requireStableContent;
  if(strict)q.requireScrollEnd=true;
  if(q.expectedIds!==undefined){
   const ids=q.expectedIds;
   if(!Array.isArray(ids)||ids.length>2000||ids.length>q.maxRows||
      q.expectedCount!==undefined&&ids.length!==q.expectedCount)
    throw Error('expectedIds must fit maxRows and match expectedCount');
   expected=new Set();
   let bytes=0;
   for(const id of ids){
    if(!validText(id,256)||!hasIdentityText(id)||expected.has(id)||(bytes+=Buffer.byteLength(id))>65536)
     throw Error('expectedIds must be unique nonblank keys within the byte limit');
    expected.add(id);
   }
   delete q.expectedIds; // The reference export stays on the host.
   q.expectedCount=expected.size;
   q.requireScrollEnd=true;
  }
  if(q.output!==undefined&&(!Number.isSafeInteger(q.maxBytes)||q.maxBytes<1||q.maxBytes>67108864))throw Error('output requires maxBytes 1..67108864');
  const refused=(reason,count)=>Object.assign(Error('Virtual list not scrolled: '+reason+'. Read the current document, revision and container before trying again.'),{
   code:'SCROLL_PRECONDITION_FAILED',dispatch:'not-attempted',effectUnknown:false,
   targetDiagnostic:{stage:'target-before-action',reason,...(Number.isSafeInteger(count)?{count}:{})}
  });
  if((await this.identity(tabId)).document!==q.expectedDocument)throw refused('source-changed');
  const receipt=randomUUID();
  const code=`async target=>target.evaluate(${withDOMReader(traverseVirtualRuntime,1)},${scriptValue({...q,preScrollReceipt:receipt})})`;
  const run=await this.effect(tabId,{...(q.id?{id:q.id}:{}),summary:'Bounded virtual list scroll and extraction',code},undefined,undefined,{
   checkActionResult:result=>{
    if(result?.preScrollReceipt===receipt&&['source-changed','version-changed','version-unavailable','container-ambiguous','container-not-found','invalid-selector'].includes(result.reason))
     throw refused(result.reason,result.count);
   }
  });
  if(expected){
   const observed=run.result.rows.map(row=>row.id),ids=new Set(observed);
   let matched=0;
   for(const id of ids)if(expected.has(id))matched++;
   const missing=expected.size-matched,unexpected=ids.size-matched,duplicates=observed.length-ids.size;
   const state=unexpected||duplicates?'mismatch':!run.result.complete?'incomplete':missing?'mismatch':'matched';
   const keyCheck={state,matched,missing,unexpected,...(duplicates?{duplicates}:{})};
   let orderCheck;
   if(q.requireOrder){
    const sequence=[...expected];
    const first=observed.findIndex((id,n)=>sequence[n]!==id);
    const order=run.result.orderChanges;
    const verified=Number.isSafeInteger(order)&&order>=0;
    orderCheck={state:first>=0||order>0?'mismatch':state!=='matched'||!verified?'incomplete':'matched',
     firstMismatchIndex:first<0?null:first,windowDisagreements:verified?order:null,basis:'observed-dom-order'};
   }
   run.result={...run.result,keyCheck,...(orderCheck?{orderCheck}:{}),
    complete:run.result.complete&&state==='matched'&&(!orderCheck||orderCheck.state==='matched')};
  }
  const result=run.result;
  if(strict){
   const changed=result.contentChanges??0;
   const truncated=result.rows.some(r=>r.textTruncated||typeof r.text!=='string');
   let mismatches=0;
   if(reference)for(const item of result.rows){
    const ref=reference.get(item.id);
    if(!ref||(!item.textTruncated&&ref.text!==item.text)||ref.value!==item.value)mismatches++;
   }
   const state=changed?'changed':mismatches?'mismatch':truncated||!result.complete?'incomplete':
    reference?'matched':'stable-observations';
   const contentCheck={state,changed,truncated,mismatches,reference:reference?'independent-rows':'none'};
   run.result={...result,contentCheck,complete:result.complete&&['matched','stable-observations'].includes(state)};
  }else if(result.contentChanges||expected){
   run.result={...result,contentCheck:{state:result.contentChanges?'changed':'not-checked',changed:result.contentChanges??0,reference:'none'}};
  }
  if(!q.output)return run;const b=Buffer.from(J(run));if(b.length>q.maxBytes){const e=Error('Traversal completed but artifact exceeds maxBytes; reconcile operation before retry');e.operationId=run.operation.id;e.failurePhase='artifact-publication';e.diagnostic={phase:'artifact-publication',traversal:'observed',reason:'output-byte-budget',bytes:b.length};throw e;}let artifact;try{artifact=await withArtifact(q.output,async f=>{await writeAll(f,b);return {bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')};});}catch(e){e.operationId=run.operation.id;e.failurePhase='artifact-publication';e.diagnostic={...e.diagnostic,phase:'artifact-publication',traversal:'observed',reason:e.code??'output-unavailable'};throw e;}return {operation:run.operation,artifact,stop:run.result.stop,complete:run.result.complete,...(expected?{keyCheck:run.result.keyCheck}:{}),...(run.result.orderCheck?{orderCheck:run.result.orderCheck}:{}),...(run.result.contentCheck?{contentCheck:run.result.contentCheck}:{}),restoration:run.result.restoration,rows:run.result.rows.length,windows:run.result.windows,scrollEvidence:run.result.scrollEvidence,textFidelity:run.result.textFidelity,rowMode:run.result.rowMode};
 },
 async richAppAction(tabId,options={}){
  knownOptions(options,actionOptions);frameOptions(options);if((options.frameIndex??0)!==0)throw Error('richAppAction supports only the main frame; child-frame actions are unsupported');if(options.expectedFrameDocument!==undefined&&options.expectedFrameDocument!==options.expectedDocument)throw Error('Main-frame expectedFrameDocument must match expectedDocument');const o={...options,kind:'action',limit:100};validate(o);if(o.acknowledgeAction!==true)throw Error('acknowledgeAction:true required');if(!this.leases?.get(tabId)?.owned)throw Error('Owned target required');if(typeof o.expectedDocument!=='string'||!o.expectedDocument||!pathOK(o.conditionPath)||!pathOK(o.versionPath)||!Object.hasOwn(o,'expectedVersion')||!Object.hasOwn(o,'expectedBefore')||!Object.hasOwn(o,'expectedAfter')||typeof o.method!=='string'||!/^[$A-Z_a-z][$\w]*$/.test(o.method)||['__proto__','prototype','constructor'].includes(o.method)||!Array.isArray(o.args))throw Error('Explicit version, method, args, prior and postcondition required');if((await this.identity(tabId)).document!==o.expectedDocument)throw Error('Document changed');
  const code=`async target=>{const x=await target.evaluate(${richAppRuntime.toString()},${scriptValue(o)});return {...x,verified:x.result.verified===true};}`;return this.effect(tabId,{...(o.id?{id:o.id}:{}),summary:'Explicit application model action',code});
 },
 compareNumericValues(expected,actual,options){return compareNumericValues(expected,actual,options);},
 analyzeVirtualWindows(windows,options){return analyzeVirtualWindows(windows,options);}
};
function numericOptions(options,keys){
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!keys.includes(k)))
  throw Error('Invalid numeric options. Supported keys: '+keys.join(', '));
}
function validateOperand(value){
 let count=0;
 function visit(x,depth){
  if(++count>200000||depth>64)throw Error('Numeric operand exceeds traversal budget');
  if(Array.isArray(x)){
   if(!x.length||x.length>200000)throw Error('Nonempty bounded numeric arrays required');
   for(let i=0;i<x.length;i++){
    if(!Object.hasOwn(x,i))throw Error('Sparse numeric operand');
    visit(x[i],depth+1);
   }
  }else if(!['number','bigint'].includes(typeof x)&&!(typeof x==='string'&&x.trim()))
   throw Error('Expected numeric values or explicit nonempty string identifiers');
 }
 visit(value,0);
}
// Decimal arithmetic on the canonical JSON spelling of each finite number.
// This cannot restore precision lost by an upstream parser.
function outsideTolerance(a,b,abs,rel){
 const values=[a,b,abs,rel].map(n=>{
  const [digits,exponent='0']=String(n).split('e');
  return [BigInt(digits.replace('.','')),Number(exponent)-(digits.split('.')[1]?.length??0)];
 });
 const scale=Math.max(0,...values.map(([,e])=>-e));
 const [x,y,t,r]=values.map(([d,e])=>d*10n**BigInt(e+scale));
 const magnitude=n=>n<0n?-n:n;
 const unit=10n**BigInt(scale);
 return magnitude(x-y)*unit>t*unit+r*(magnitude(x)>magnitude(y)?magnitude(x):magnitude(y));
}
export function compareNumericValues(expected,actual,options={}){
 numericOptions(options,['absolute','relative','expectedUnits','actualUnits']);
 const {absolute=0,relative=0,expectedUnits=null,actualUnits=null}=options;
 if([expectedUnits,actualUnits].some(unit=>unit!==null&&(typeof unit!=='string'||!unit.trim())))throw Error('Invalid units');
 validateOperand(expected);
 validateOperand(actual);
 if(!Number.isFinite(absolute)||absolute<0||!Number.isFinite(relative)||relative<0)throw Error('Invalid tolerances');const differences=[];const walk=(a,b,p)=>{if(Array.isArray(a)||Array.isArray(b)){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length){differences.push({path:p,reason:'dimension mismatch'});return;}for(let i=0;i<a.length;i++)walk(a[i],b[i],p+'['+i+']');return;}if(typeof a!==typeof b){differences.push({path:p,reason:'type mismatch'});return;}if(typeof a==='number'){if(Number.isNaN(a)&&Number.isNaN(b))return;if(!Number.isFinite(a)||!Number.isFinite(b)){if(!Object.is(a,b))differences.push({path:p,reason:'nonfinite mismatch'});return;}if(Number.isInteger(a)&&!Number.isSafeInteger(a)||Number.isInteger(b)&&!Number.isSafeInteger(b)){differences.push({path:p,reason:'unsafe integer; use bigint or decimal strings'});return;}const delta=Math.abs(a-b),threshold=absolute+relative*Math.max(Math.abs(a),Math.abs(b));if(a!==b&&outsideTolerance(a,b,absolute,relative))differences.push({path:p,reason:'outside tolerance',delta,threshold,approximate:true});return;}if(!Object.is(a,b))differences.push({path:p,reason:'exact mismatch'});};walk(expected,actual,'$');if(expectedUnits!==actualUnits)differences.push({path:'units',reason:'unit mismatch'});return {equal:differences.length===0,precision:'decimal-of-JS-number',differences,absolute,relative,units:{expected:expectedUnits,actual:actualUnits},meaning:'Comparison only; no independent scientific correctness or implicit unit conversion'};
}
export function analyzeVirtualWindows(windows,options={}){
 numericOptions(options,['idKey','revisionKey','boundsMode']);
 const {boundsMode='contiguous'}=options;
 if(!['contiguous','sparse'].includes(boundsMode))throw Error('Invalid virtual bounds mode');
 const {idKey='id',revisionKey='revision'}=options;
 if([idKey,revisionKey].some(k=>typeof k!=='string'||!k.trim()))throw Error('Invalid virtual window key');
 if(!Array.isArray(windows)||windows.length>1000)throw Error('Bounded windows required');
 let revision,revisionSet=false,previousIds=null;
 const revisions=new Map();
 const ids=new Set(),issues=[],seenWindows=new Map();
 if(!windows.length)issues.push({reason:'no windows'});
 for(let i=0;i<windows.length;i++){
  const w=windows[i];
  if(!w||!Array.isArray(w.rows)||w.rows.length>10000)throw Error('Invalid window');
  const rev=Object.hasOwn(w,revisionKey)?w[revisionKey]:null;
  const validRevision=typeof rev==='string'?/[^\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}]/u.test(rev):Number.isSafeInteger(rev);
  if(!validRevision)issues.push({window:i,reason:'revision unavailable'});
  else if(!revisionSet){revision=rev;revisionSet=true;}
  else if(revision!==rev)issues.push({window:i,reason:'revision changed'});
  if(validRevision&&!revisions.has(rev))revisions.set(rev,{positions:new Map(),byId:new Map(),intervals:[]});
  const group=revisions.get(rev);
  const indexed=group&&boundsMode==='contiguous'&&Number.isSafeInteger(w.start)&&w.start>=0&&Number.isSafeInteger(w.end)&&w.end>=w.start&&w.end-w.start===w.rows.length-1;
  if(indexed)group.intervals.push({start:w.start,end:w.end,window:i});
  const now=new Set();
  for(const [index,row] of w.rows.entries()){
   const id=row&&Object.hasOwn(row,idKey)?row[idKey]:undefined;
   if(typeof id==='string'?!/[^\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}]/u.test(id):!Number.isSafeInteger(id)){
    issues.push({window:i,index,reason:'missing or unsafe stable id'});
    continue;
   }
   const key=J([typeof id,id]);
   if(indexed){
    const {positions,byId}=group;
    if(byId.has(key)&&byId.get(key)!==w.start+index)issues.push({window:i,index,reason:'stable id moved',from:byId.get(key),to:w.start+index});
    else byId.set(key,w.start+index);
    const position=w.start+index;
    if(positions.has(position)&&positions.get(position)!==key)issues.push({window:i,index,position,reason:'stable id changed at index'});
    else positions.set(position,key);
   }
   if(now.has(key))issues.push({window:i,index,reason:'duplicate stable id'});
   now.add(key);
   ids.add(key);
  }
  const signature=createHash('sha256').update(J([validRevision?rev:null,...now])).digest('hex');
  if(previousIds===signature)issues.push({window:i,reason:'no progress'});
  else if(seenWindows.has(signature))issues.push({window:i,reason:'revisited window',previous:seenWindows.get(signature)});
  seenWindows.set(signature,i);
  const validIndex=v=>Number.isSafeInteger(v)&&v>=0;
  if(['start','end'].some(k=>Object.hasOwn(w,k)&&!validIndex(w[k]))||validIndex(w.start)&&validIndex(w.end)&&w.start>w.end)
   issues.push({window:i,reason:'invalid window bounds'});
  else if(validIndex(w.start)&&validIndex(w.end)&&(boundsMode==='contiguous'?w.end-w.start!==w.rows.length-1:w.end-w.start<w.rows.length-1))
   issues.push({window:i,reason:'row count differs from inclusive bounds',rows:w.rows.length});
  previousIds=signature;
 }
 for(const {intervals} of revisions.values()){
  let last=null;
  for(const span of intervals.sort((a,b)=>a.start-b.start)){
   if(last!==null&&span.start>last+1)issues.push({window:span.window,reason:'index gap',start:last+1,end:span.start-1});
   last=last===null?span.end:Math.max(last,span.end);
  }
 }
 return {uniqueCount:ids.size,windows:windows.length,issues,coverage:'Only supplied windows; overlap, end, row order and server completeness require independent evidence',complete:false};
}
