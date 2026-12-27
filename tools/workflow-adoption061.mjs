import {expectationSchema,expectationFields,evidenceFor,compareFields,workflowSourceRef} from './workflow-test-evidence.mjs';
import {scriptValue} from './script-data.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {usableRecordKey,verifyGuardSpec,observeGuard as guard,requireValidation,sameGuard} from './workflow-guard.mjs';
import {mkdir,writeFile,unlink} from 'node:fs/promises';
import path from 'node:path';
import {acquireBatchProfile} from './browser-batch047.mjs';
import {readBoundedJSON} from './bounded-json.mjs';
import {atomicReplace} from './atomic-replace.mjs';
import {compileBatchPlan,inspectBatch,validateBatchStoredArtifacts} from './batch-runner047.mjs';
import {observeRetryAfter,projectRetryAfter} from './retry-after.mjs';
import {checkStoredSourceRecipe,checkSourceRecipeStrategy} from './source-recipes.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {parseJSON066} from './data-boundary066.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const valueType=x=>x===null?'null':Array.isArray(x)?'array':typeof x;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(x);
const bounded=x=>{const s=JSON.stringify(x);if(!s||Buffer.byteLength(s)>1048576)throw Error('Expected bounded JSON');return JSON.parse(s);};
const fail=(code,message)=>Object.assign(Error(message),{code});
const origin=s=>{const u=new URL(s);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('HTTP(S) origin required');return u.origin;};
const stateBudget={maxBytes:4*1024*1024,maxNodes:200000};
const queuePageBytes=65536;
const queueRecordBinding='url-and-document';
const recordIndexVersion=2;
const queueJournalVersion=2;
const queueIssues=issues=>Array.isArray(issues)?issues.filter(s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9:-]{0,127}$/.test(s)).slice(0,32):[];
const unresolvedRetry=hint=>hint&&hint.state!=='missing'&&hint.notBeforeUTC===undefined;
const originBackoff=p=>({
 retryAt:p.nextAt===Number.MAX_SAFE_INTEGER?null:p.nextAt,
 ...(p.retryAfter?{retryAfter:p.retryAfter}:{})
});
function queueReadSource(source,expectedOrigin){
 if(!source||typeof source.document!=='string'||!source.document||source.document.length>128||
    typeof source.url!=='string'||!source.url||source.url.length>4096)return false;
 try{return origin(source.url)===expectedOrigin;}catch{return false;}
}
function validateQueue(q){
 if(q?.version!==1&&q?.version!==queueJournalVersion)
  throw fail('QUEUE_JOURNAL_VERSION_UNSUPPORTED','Unsupported acquisition queue journal. Use a compatible DevAiAye release for this directory.');
 validateQueueStructure(q);
 for(const [key,state] of Object.entries(q.origins)){
  if(state.retryAfter===undefined)continue;
  const hint=projectRetryAfter(state.retryAfter);
  if(hint?.origin!==key||(unresolvedRetry(hint)?state.nextAt!==Number.MAX_SAFE_INTEGER:Date.parse(hint.notBeforeUTC)>state.nextAt))
   throw Error('Corrupt origin Retry-After state');
  state.retryAfter=hint;
 }
 if(q.recordBinding!==undefined&&q.recordBinding!==queueRecordBinding)throw Error('Corrupt queue record binding');
 if(q.recordIndexVersion!==undefined&&(q.recordIndexVersion!==recordIndexVersion||q.recordBinding!==queueRecordBinding))
  throw Error('Corrupt queue record index version');
 for(const item of q.items){
  if(item.retryAfter!==undefined){
   const hint=projectRetryAfter(item.retryAfter);
   if(hint?.origin!==item.adapter.sourceOrigin)throw Error('Corrupt item Retry-After evidence');
   item.retryAfter=hint;
  }
  if(item.provisional!==undefined&&(item.provisional!==true||item.state!=='partial'||
      item.reason!=='unstable-record-key'||item.duplicates!==0||!Array.isArray(item.result)||
      item.result.length>500||!item.result.some(r=>!usableRecordKey(r?.[item.adapter.recordKey]))))
    throw Error('Corrupt provisional result');
  if(item.recordBinding!==undefined&&(item.state!=='completed'||q.recordBinding!==queueRecordBinding||item.recordBinding!==queueRecordBinding))
   throw Error('Corrupt completed result binding');
 }
 if(q.version===queueJournalVersion&&q.recordIndexVersion===undefined&&Object.keys(q.records).length)
  throw Error('Corrupt queue record index version');
 return q;
}
function queueRecordKey(item,row){
 const adapter=item.adapter;
 const scope=item.shareRecords?['shared']:['queue',item.queueId];
 return hash([recordIndexVersion,queueRecordBinding,adapter.sourceOrigin,adapter.id,adapter.revision,
  adapter.dataScope,scope,row[adapter.recordKey]]);
}
function upgradeQueue(q){
 if(q.version===queueJournalVersion)return q;
 const records={};
 if(q.recordIndexVersion===recordIndexVersion){
  // A version 1 journal could have mixed v1 and v2 fingerprints after a downgrade.
  // Every v2 entry was committed with its row, and completed items are retained.
  for(const item of q.items){
   if(item.state!=='completed'||item.recordBinding!==queueRecordBinding)continue;
   for(const row of item.result){
    if(!row||typeof row!=='object'||!Object.hasOwn(row,item.adapter.recordKey)||!usableRecordKey(row[item.adapter.recordKey]))continue;
    const key=queueRecordKey(item,row);
    if(q.records[key]!==undefined&&q.records[key]===hash(row))records[key]=q.records[key];
   }
  }
 }
 return {...q,version:queueJournalVersion,records};
}
// Leave room for a bounded redirect chain and terminal metadata before dispatch.
const dispatchBudget={maxBytes:stateBudget.maxBytes-256*1024,maxNodes:stateBudget.maxNodes-1000};
function serializeState(value,budget=stateBudget){
 const text=JSON.stringify(value);
 parseJSON066(text,{...budget,phase:'artifact'});
 return text;
}
async function save(file,obj,budget){const s=serializeState(obj,budget);const tmp=file+'.'+randomUUID()+'.tmp';try{await writeFile(tmp,s,{flag:'wx',mode:0o600});await atomicReplace(tmp,file);}finally{await unlink(tmp).catch(()=>{});}}
async function locked(dir,fn){const lock=await acquireBatchProfile({directory:dir,owner:'workflow061',queueTimeoutMs:30000});try{return await fn();}finally{await lock.release();}}
function adapterStatus(adapter){
 try{checkSourceRecipeStrategy(adapter.recipe);}
 catch(e){return {state:'invalid-strategy',issue:e.message};}
 return {state:Date.parse(adapter.recipe.expiresAt)<=Date.now()?'expired':'available'};
}
function adapterCheck(adapter,{stored=false}={}){
 bounded(adapter);
 if(!adapter||adapter.version!==1||!id(adapter.id)||!Number.isSafeInteger(adapter.revision)||adapter.revision<1||
    !adapter.recipe||typeof adapter.dataScope!=='string'||!adapter.dataScope.trim()||adapter.dataScope.length>256||
    !adapter.fields||typeof adapter.fields!=='object'||!Object.keys(adapter.fields).length||
    !adapter.pagination||!['single','explicit'].includes(adapter.pagination.kind)||!adapter.auth||
    !['public','indicator'].includes(adapter.auth.kind)||(adapter.auth.kind==='indicator'&&!adapter.auth.selectors)||
    typeof adapter.recordKey!=='string'||!Object.hasOwn(adapter.fields,adapter.recordKey))throw Error('Invalid adapter');
 const source=new URL(adapter.sourceOrigin);
 if(origin(adapter.sourceOrigin)!==adapter.sourceOrigin)throw Error('Adapter requires exact origin and records recipe');
 try{checkStoredSourceRecipe(adapter.recipe,source.host);}
 catch(e){throw Error('Invalid adapter recipe: '+e.message);}
 if(adapter.recipe.strategy.kind!=='records')throw Error('Adapter requires exact origin and records recipe');
 for(const [name,type] of Object.entries(adapter.fields)){
  if(!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name)||!['string','number','boolean'].includes(type))throw Error('Invalid field schema');
 }
 if(!stored){
  const status=adapterStatus(adapter);
  if(status.state!=='available')throw fail(status.state==='expired'?'SITE_ADAPTER_EXPIRED':'SITE_ADAPTER_INVALID_STRATEGY','Invalid adapter recipe: '+(status.issue??status.state));
 }
 return adapter;
}
function queueAdapterIssue(item){
 const status=adapterStatus(item.adapter);
 if(status.state==='invalid-strategy')return {adapterState:status.state,adapterIssue:status.issue};
 if(status.state==='expired')return {adapterState:status.state,adapterExpiresAt:item.adapter.recipe.expiresAt};
 return {};
}
function rowsFrom(r){const b=r?.result;return b?.results?.[0]?.result;}
const canonical=x=>JSON.stringify(x,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
async function verifiedCheckpoint(state,compiled,directory,retain=[]){const plan=compiled.plan;if(state?.version!==1||state.status!=='completed'||state.digest!==compiled.digest||state.source!==plan.source||!Array.isArray(state.steps)||state.steps.length!==plan.steps.length)throw Error('Completed matching workflow checkpoint required');for(let i=0;i<plan.steps.length;i++){const a=state.steps[i],b=plan.steps[i];if(!a||a.id!==b.id||a.kind!==b.kind||a.method!==b.method||canonical(a.dependsOn)!==canonical(b.dependsOn??[])||!(b.kind==='action'?['effect-confirmed','state-observed'].includes(a.status):a.status==='completed')||a.evidenceInvalidated||a.delivery==='unavailable'||(a.delivery===undefined&&(a.result?.truncated===true||a.result?.unserializable===true)))throw Error('Checkpoint step mismatch or unavailable evidence');}return validateBatchStoredArtifacts(directory,state,{retain});}
function workflowOptionsCheck(o,guard,plan){const allowed=['persist','full','queueTimeoutMs','sourcePolicy','focusSteps','auth','resources','minIntervalMs','environmentRevision','acceptPartialSteps','adaptiveTiming','resetAdaptive'];if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(x=>!allowed.includes(x)))throw Error('Explicit workflowOptions required without plan, runId or resume');if(!o.auth||canonical(o.auth)!==canonical(guard?.auth)||o.auth.expected!=='logged-in-indicator'||!o.auth.selectors||typeof o.auth.selectors!=='object')throw Error('Workflow auth must match the guard and require logged-in indicator');if(o.persist!==true&&plan.preset!=='durable')throw Error('Cached workflow requires durable journal');return bounded(o);}
function validateQueueStructure(q){const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);if(!obj(q)||!Array.isArray(q.items)||q.items.length>200||!obj(q.origins)||Object.keys(q.origins).length>200||!obj(q.records)||Object.keys(q.records).length>50000)throw Error('Corrupt queue state');for(const [k,v] of Object.entries(q.origins)){if(origin(k)!==k||!obj(v)||!Number.isSafeInteger(v.nextAt)||v.nextAt<0||!Number.isSafeInteger(v.delayMs)||v.delayMs<0||v.delayMs>300000)throw Error('Corrupt origin pacing state');}for(const [k,v] of Object.entries(q.records))if(!hex(k)||!hex(v))throw Error('Corrupt record fingerprints');const seen=new Set();for(const x of q.items){if(!obj(x)||!id(x.queueId)||!id(x.id)||!hex(x.digest)||!obj(x.request)||hash(x.request)!==x.digest||x.request.id!==x.id||canonical(x.adapter)!==canonical(x.request.adapter)||!['pending','dispatched','completed','partial','unknown','blocked','abandoned'].includes(x.state))throw Error('Corrupt queue item');adapterCheck(x.adapter,{stored:true});if(x.request.shareRecords!==undefined&&typeof x.request.shareRecords!=='boolean')throw Error('Corrupt record-sharing setting');if(x.request.url!==undefined){if(typeof x.request.url!=='string'||x.request.url.length>4096||origin(x.request.url)!==x.adapter.sourceOrigin||new URL(x.request.url).hash||x.request.acknowledgeNavigation!==true||!['normal','strict'].includes(x.request.navigationMode??'normal'))throw Error('Corrupt navigation request');}else if(x.request.acknowledgeNavigation!==undefined||x.request.navigationMode!==undefined)throw Error('Corrupt navigation options');if(x.url!==x.request.url||x.acknowledgeNavigation!==x.request.acknowledgeNavigation||(x.navigationMode??'normal')!==(x.request.navigationMode??'normal')||x.shareRecords!==(x.request.shareRecords??false))throw Error('Queue request mismatch');const key=x.queueId+':'+x.id;if(seen.has(key))throw Error('Duplicate queue item');seen.add(key);if(x.dispatchedAt!==undefined&&(!Number.isSafeInteger(x.dispatchedAt)||x.dispatchedAt<0))throw Error('Corrupt dispatch time');if(x.state==='completed'&&(!Array.isArray(x.result)||x.result.length>500||!Number.isSafeInteger(x.duplicates)||x.duplicates<0||x.duplicates>500))throw Error('Corrupt completed result');if(x.reason!==undefined&&(typeof x.reason!=='string'||x.reason.length>128))throw Error('Corrupt reason');if(x.reconciliation!==undefined&&(!obj(x.reconciliation)||!['retry-read','abandon'].includes(x.reconciliation.outcome)||typeof x.reconciliation.evidence!=='string'||!x.reconciliation.evidence.trim()||x.reconciliation.evidence.length>1000||typeof x.reconciliation.at!=='string'||!Number.isFinite(Date.parse(x.reconciliation.at))))throw Error('Corrupt reconciliation');if(x.reconciliation?.prior!==undefined&&!obj(x.reconciliation.prior))throw Error('Corrupt prior attempt');if(x.navigation!==undefined&&(!obj(x.navigation)||typeof x.navigation.url!=='string'||x.navigation.url.length>4096||(x.navigation.document!==undefined&&(typeof x.navigation.document!=='string'||!x.navigation.document||x.navigation.document.length>128))||!['normal','strict'].includes(x.navigation.mode)||(x.navigation.status!==null&&(!Number.isInteger(x.navigation.status)||x.navigation.status<100||x.navigation.status>599))||(x.navigation.redirectCount!==null&&(!Number.isSafeInteger(x.navigation.redirectCount)||x.navigation.redirectCount<0||x.navigation.redirectCount>100))||![true,false,null].includes(x.navigation.serviceWorker)||x.navigation.cache!=='not-observed'||(x.navigation.redirectOrigins!==undefined&&(!Array.isArray(x.navigation.redirectOrigins)||x.navigation.redirectOrigins.length>101||x.navigation.redirectOrigins.some(a=>typeof a!=='string'||a.length>2048)))))throw Error('Corrupt navigation receipt');}return q;}
async function navigateQueue(client,tabId,item){
 const lease=client.leases?.get(tabId);if(!lease?.owned||item.acknowledgeNavigation!==true)throw fail('QUEUE_NAVIGATION_NOT_AUTHORIZED','Explicit navigation acknowledgement and task-owned claimed tab required');
 const destination=new URL(item.url);if(origin(destination.href)!==item.adapter.sourceOrigin||destination.hash||destination.username||destination.password)throw fail('QUEUE_NAVIGATION_INVALID','Exact same-origin HTTP(S) URL without credentials or fragment required');
 const guard=originalClaimGuard083(client,tabId,{requireOwned:true});
 const expected=destination.href;
 const normal=`const response=await target.goto(${scriptValue(expected)},{waitUntil:'domcontentloaded',timeout:30000});let redirects=0,request=response?.request(),redirectOrigins=[];while(request&&redirectOrigins.length<101){try{redirectOrigins.push(new URL(request.url()).origin)}catch{redirectOrigins.push('unknown')}const previous=request.redirectedFrom();if(!previous)break;redirects++;request=previous;}return {redirectOrigins,status:response?.status()??null,retryAfter:response?.headers()?.['retry-after']??null,url:target.url(),responseURL:response?.url()??null,serviceWorker:response?.fromServiceWorker()??null,redirectCount:response?redirects:null,redirectCountTruncated:redirects===100,cache:'not-observed'};`;
 const strict=`const expected=${scriptValue(expected)};let rejected=null;const route=async r=>{const req=r.request();if(!req.isNavigationRequest()||req.frame()!==target.mainFrame())return r.continue();if(req.url()!==expected)return r.abort('blockedbyclient');const response=await r.fetch({maxRedirects:0,timeout:30000});const status=response.status();if(status>=300&&status<400){rejected={status,retryAfter:response.headers()['retry-after']??null,url:expected,responseURL:expected,redirectBlocked:true,redirectCount:0,serviceWorker:null,cache:'not-observed'};return r.abort('blockedbyclient');}return r.fulfill({response});};await target.route('**/*',route);try{let response;try{response=await target.goto(expected,{waitUntil:'domcontentloaded',timeout:30000});}catch(e){if(rejected)return rejected;throw e;}return {status:response?.status()??null,retryAfter:response?.headers()?.['retry-after']??null,url:target.url(),responseURL:response?.url()??null,serviceWorker:response?.fromServiceWorker()??null,redirectCount:0,cache:'not-observed'};}finally{await target.unroute('**/*',route);}`;
 const mode=item.navigationMode??'normal';
 const navigation=mode==='strict'?strict:normal;
 const code=await client.targetCode(tabId,`const result=await (async()=>{${navigation}})();if(!result.redirectBlocked&&(result.status==null||result.status>=200&&result.status<300)){result.source=await target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)})).catch(()=>null);}return result;`);
 guard.check();
 const r=await client.run(code,{timeoutMs:33000,admissionGuard:guard.check});
 try{guard.check();}
 catch{throw fail('QUEUE_NAVIGATION_CLAIM_CHANGED','Claim changed after the navigation command returned');}
 if(!r||typeof r.url!=='string'||r.url.length>4096)throw fail('QUEUE_NAVIGATION_UNKNOWN','Navigation result unavailable');
 const redirects=Array.isArray(r.redirectOrigins)&&r.redirectOrigins.length<=101&&r.redirectOrigins.every(x=>typeof x==='string'&&x.length<=2048)?r.redirectOrigins:null;
 const observation={mode,url:r.url,status:r.status??null,redirectCount:r.redirectCount??null,redirectCountTruncated:r.redirectCountTruncated===true,serviceWorker:r.serviceWorker??null,cache:'not-observed',...(redirects?{redirectOrigins:redirects}:{}),...(r.redirectBlocked?{redirectBlocked:true}:{})};
 if((()=>{try{return r.redirectCountTruncated===true||(r.redirectOrigins!==undefined&&!redirects)||redirects?.some(x=>x!==item.adapter.sourceOrigin)||origin(r.url)!==item.adapter.sourceOrigin||(r.responseURL&&origin(r.responseURL)!==item.adapter.sourceOrigin);}catch{return true;}})())
  throw Object.assign(fail('QUEUE_SOURCE_MISMATCH','Navigation ended outside adapter source origin'),{navigation:observation});
 if(r.status===429||r.status===503||r.redirectBlocked&&r.retryAfter!=null)
  throw Object.assign(Error('Navigation HTTP backoff'),{status:r.status,
   retryAfter:observeRetryAfter(r.retryAfter,{status:r.status,origin:item.adapter.sourceOrigin}),navigation:observation});
 if(Number.isInteger(r.status)&&(r.status<200||r.status>=300))throw Object.assign(Error('Navigation HTTP error'),{code:'QUEUE_HTTP_ERROR',status:r.status,navigation:observation});
 if(r.source?.url!==r.url||typeof r.source.document!=='string'||!r.source.document||r.source.document.length>128||(r.responseURL&&r.responseURL!==r.url))
  throw Object.assign(fail('QUEUE_SOURCE_MISMATCH','Navigation document does not match the returned source'),{navigation:observation});
 return {observation:{...observation,document:r.source.document},checkClaim:guard.check};
}
export const workflow061Methods={
 async runSiteAdapter(tabId,{adapter},{expectedSource,checkClaim=()=>{}}={}){
  adapterCheck(adapter);
  const sameSource=(a,b)=>a?.url===b.url&&a?.document===b.document;
  const drift=issues=>({kind:'site-adapter061',id:adapter.id,revision:adapter.revision,state:'drift',issues,result:null});
  const before=await this.identity(tabId);
  checkClaim();
  if(expectedSource&&!sameSource(before,expectedSource))return drift(['source-changed']);
  if(origin(before.url)!==adapter.sourceOrigin)throw Error('Adapter source mismatch');
  if(adapter.auth.kind==='indicator'){
   if((await this.sessionAuth(tabId,{selectors:adapter.auth.selectors})).state!=='logged-in-indicator')return drift(['authentication-unavailable']);
   if(expectedSource&&!sameSource(await this.identity(tabId),expectedSource))return drift(['source-changed']);
  }
  checkClaim();
  const r=await this.runSourceRecipe(tabId,adapter.recipe);
  const after=await this.identity(tabId);
  checkClaim();
  const data=rowsFrom(r),issues=[];
  const source=expectedSource??before,binding=r?.sourceBinding;
  const acquired=binding?.acquiredSources;
  const sourceProved=binding?.state==='matching-acquisition'&&sameSource(binding.original,source)&&sameSource(binding.current,source)&&
   Array.isArray(acquired)&&acquired.length===2&&acquired.every(observation=>sameSource(observation,source));
  if(!sameSource(after,source)||!sourceProved){
   if(expectedSource)return drift(['source-changed-or-unverified']);
   issues.push('source-changed-or-unverified');
  }
  if(r?.state!=='verified-sample')issues.push('recipe-drift');
  if(!sameSource(before,after))issues.push('source-changed');
  if(!data||data.error||!Array.isArray(data.rows)||r.result?.coverage?.truncated||data.coverage?.truncated)issues.push('incomplete');
  const seen=new Set();
  for(const row of Array.isArray(data?.rows)?data.rows:[]){
   if(!row||typeof row!=='object'||Array.isArray(row)){issues.push('invalid-row');continue;}
   for(const [k,t] of Object.entries(adapter.fields))if(typeof row[k]!==t)issues.push('field:'+k);
   const key=row[adapter.recordKey];
   if(!usableRecordKey(key)){issues.push('unstable-record-key');continue;}
    if(seen.has(String(key)))issues.push('duplicate-or-missing-record-key');
   seen.add(String(key));
  }
  return {kind:'site-adapter061',id:adapter.id,revision:adapter.revision,state:issues.length?'drift':'verified-sample',issues:[...new Set(issues)],result:r,coverage:'Current bounded page only; pagination is explicit and not automatically followed.'};
 },
 async saveValidatedPlan(tabId,{plan,checkpointDirectory,guard:guards,workflowOptions}){
  const state=await inspectBatch(checkpointDirectory),compiled=compileBatchPlan(plan);
  await verifiedCheckpoint(state,compiled,checkpointDirectory);
  if(plan.steps.some(s=>s.kind==='action'&&!s.postcondition))throw Error('Every action requires a postcondition');
  const options=workflowOptionsCheck(workflowOptions,guards,plan);
  verifyGuardSpec(guards,options.auth);
  if(!state.validation)throw fail('WORKFLOW_VALIDATION_MISSING','Capture validationGuard during the original run or use a portable template.');
  const checkClaim=this.leases?originalClaimGuard083(this,tabId).check:()=>{};
  const pre=await this.batchPreflight(tabId,{...options,validationGuard:guards,runId:'cache-validation',plan});
  if(pre.digest!==compiled.digest)throw Error('Workflow options do not match recorded source');
  checkClaim();
  const observed=await guard(this,tabId,guards);
  checkClaim();
  requireValidation(state,guards,observed);
  return {kind:'validated-plan061',version:1,plan:bounded(plan),guard:bounded(guards),workflowOptions:options,
    optionsDigest:hash(canonical(options)),observed,validation:state.validation,checkpointDigest:state.digest,
    createdAt:new Date().toISOString(),meaning:'Local evidence at the recorded checks. A recipe cannot authenticate the server or prove continuous identity.'};
 },
  async runValidatedPlan(tabId,{cache,runId}){
  if(cache?.kind!=='validated-plan061'||cache.version!==1||!id(runId))throw Error('Invalid cache or runId');
  const compiled=compileBatchPlan(cache.plan);
  if(compiled.digest!==cache.checkpointDigest)throw Error('Cache plan changed');
  const guards=bounded(cache.guard), observed=bounded(cache.observed??null);
  const options=workflowOptionsCheck(cache.workflowOptions,guards,compiled.plan);
  if(hash(canonical(options))!==cache.optionsDigest)throw Error('Cached workflow options changed');
  verifyGuardSpec(guards,options.auth);
  requireValidation({validation:cache.validation,runId:cache.validation?.runId,digest:compiled.digest},guards,observed);
  const checkClaim=this.leases?originalClaimGuard083(this,tabId).check:()=>{};
  const checkValidatedPlan=async({afterAction=false}={})=>{
   checkClaim();
   const actual=await guard(this,tabId,guards,{checkCondition:!afterAction});
   checkClaim();
   // A planned action may change the original row or initial predicate. The
   // original document, account and unique record key must still agree.
   sameGuard(actual,observed,{afterAction});
  };
  await checkValidatedPlan();
  return this.runWorkflow(tabId,{...options,validationGuard:guards,runId,plan:compiled.plan,resume:false},{checkValidatedPlan});
 },
 async processAcquisitionQueue(tabId,{directory,queueId,items=[],limit=1,minIntervalMs=1000},{onlySubmittedItem=false}={}){
  if(!id(queueId)||typeof directory!=='string'||!Array.isArray(items)||items.length>200||
   (onlySubmittedItem&&items.length!==1)||!Number.isSafeInteger(limit)||limit<1||limit>20||
   !Number.isSafeInteger(minIntervalMs)||minIntervalMs<0||minIntervalMs>300000)throw Error('Invalid queue options');
  await mkdir(directory,{recursive:true,mode:0o700});
  return locked(directory,async()=>{
   const file=path.join(directory,'acquisition-coordination061.json');
   let q;
   try{q=await readBoundedJSON(file,stateBudget);}
   catch(e){if(e.code!=='ENOENT')throw e;q={version:queueJournalVersion,items:[],origins:{},records:{}};}
   q=upgradeQueue(validateQueue(q));
   for(const item of items){
    const request=bounded(item);
    if(!id(request.id))throw Error('Invalid queue item');
    const digest=hash(request);
    const old=q.items.find(x=>x.queueId===queueId&&x.id===request.id);
    if(old){
     if(old.digest!==digest)throw Error('Queue item ID conflict');
     continue;
    }
    adapterCheck(request.adapter);
    if(request.shareRecords!==undefined&&typeof request.shareRecords!=='boolean')throw Error('Invalid shareRecords');
    if(request.url!==undefined){
     if((request.navigationMode!==undefined&&!['normal','strict'].includes(request.navigationMode))||typeof request.url!=='string'||
      request.url.length>4096||request.acknowledgeNavigation!==true||origin(request.url)!==request.adapter.sourceOrigin||new URL(request.url).hash)
      throw Error('Explicit acknowledged same-origin URL required');
    }else if(request.acknowledgeNavigation!==undefined||request.navigationMode!==undefined)throw Error('Navigation options require URL');
    if(q.items.length>=200)throw Error('Queue capacity reached');
    q.items.push({queueId,id:request.id,digest,request,adapter:request.adapter,shareRecords:request.shareRecords??false,
      ...(request.url!==undefined?{url:request.url,acknowledgeNavigation:true,navigationMode:request.navigationMode??'normal'}:{}),state:'pending'});
   }
   const eligible=onlySubmittedItem?q.items.filter(item=>item.queueId===queueId&&item.id===items[0].id&&item.digest===hash(items[0])):q.items;
   await save(file,q);
   const output=[];
   let dispatched=0;
   for(const item of eligible){
    if(dispatched>=limit)break;
    if(item.queueId!==queueId||item.state!=='pending')continue;
    const adapter=adapterStatus(item.adapter);
    if(adapter.state!=='available'){
     item.state='blocked';item.reason=adapter.state==='expired'?'adapter-expired':'adapter-invalid-strategy';
     output.push({id:item.id,state:item.state,reason:item.reason,adapterState:adapter.state,
      ...(adapter.issue?{adapterIssue:adapter.issue}:{adapterExpiresAt:item.adapter.recipe.expiresAt})});
     await save(file,q);
     continue;
    }
    const o=item.adapter.sourceOrigin,now=Date.now(),p=q.origins[o]??{nextAt:0,delayMs:minIntervalMs};
    if(now<p.nextAt){output.push({id:item.id,state:'deferred',...originBackoff(p)});continue;}
    const retryRead=item.reconciliation?.outcome==='retry-read'&&item.url!==undefined;
    const retrySource=retryRead?item.reconciliation.prior?.navigation:null;
    const navigate=item.url!==undefined&&!retryRead;
    if(retryRead&&!queueReadSource(retrySource,o)){
     item.state='blocked';item.reason='retry-read-source-unverified';
     output.push({id:item.id,state:item.state,reason:item.reason});
     await save(file,q);
     continue;
    }
    if(!navigate){
     const current=await this.identity(tabId);
     if(origin(current.url)!==o||retryRead&&(retrySource.url!==current.url||retrySource.document!==current.document)){
      output.push({id:item.id,state:'source-mismatch'});continue;
     }
    }
    delete item.reason;
    delete item.diagnostic;
    delete item.navigation;
    delete item.retryAfter;
    delete p.retryAfter;
    item.state='dispatched';
    item.dispatchedAt=now;
    p.nextAt=now+Math.max(minIntervalMs,p.delayMs);
    q.origins[o]=p;
    await save(file,q,dispatchBudget);
    dispatched++;
    try{
     let expectedSource=retrySource,checkClaim;
     if(navigate){
      const navigation=await navigateQueue(this,tabId,item);
      item.navigation=navigation.observation;
      expectedSource=item.navigation;
      checkClaim=navigation.checkClaim;
     }
     const result=await this.runSiteAdapter(tabId,{adapter:item.adapter},{expectedSource,checkClaim});
     const keyOnly=result.issues?.length===1&&result.issues[0]==='unstable-record-key';
     if(result.state!=='verified-sample'&&!keyOnly){
      item.state='partial';
      item.diagnostic=queueIssues(result.issues);
     }else{
      const rows=rowsFrom(result.result).rows;
      if(rows.length>500||rows.some(row=>Buffer.byteLength(JSON.stringify([row]))>queuePageBytes))
       throw fail('QUEUE_RESULT_PAGE_BUDGET','A queue result cannot be represented within the result page bounds');
      const provisional=keyOnly||rows.some(r=>!usableRecordKey(r?.[item.adapter.recordKey]));
      const index=q.records;
      const unique=[],updates={};
      for(const row of rows){
       // A provisional page never reads or advances the shared record index.
       if(provisional){unique.push(row);continue;}
       const key=queueRecordKey(item,row);
       const value=hash(row);
       if(index[key]!==value){updates[key]=value;unique.push(row);}
      }
      if(Object.keys(index).length+Object.keys(updates).filter(k=>!Object.hasOwn(index,k)).length>50000)
       throw fail('QUEUE_RECORD_CAPACITY','Record fingerprint capacity exceeded');
      const completed={...item,result:unique,duplicates:rows.length-unique.length,...(provisional?
        {state:'partial',provisional:true,diagnostic:['unstable-record-key'],reason:'unstable-record-key'}:
        {state:'completed',recordBinding:queueRecordBinding})};
      const records={...index,...updates};
      // Check the entire reader contract before committing either rows or fingerprint updates.
      try{serializeState({...q,items:q.items.map(x=>x===item?completed:x),recordBinding:queueRecordBinding,recordIndexVersion,records});}
      catch{throw fail('QUEUE_RESULT_STATE_BUDGET','The completed result would exceed the readable queue state');}
      Object.assign(item,completed);
      q.recordBinding=queueRecordBinding;
      q.recordIndexVersion=recordIndexVersion;
      q.records=records;
      p.delayMs=Math.min(300000,Math.max(minIntervalMs,Date.now()-now>5000?Math.max(1000,p.delayMs*2):Math.floor(p.delayMs*.8)));
     }
    }catch(e){
     if(e.navigation)item.navigation=e.navigation;
     const status=e.status??e.acquisition?.status;
     const retry=e.retryAfter??e.acquisition?.retryAfter??e.acquisition?.headers?.retryAfter??e.acquisition?.headers?.['retry-after'];
     if(status===429||status===503||e.code==='ASSET_REDIRECT_DEFERRED'||e.navigation?.redirectBlocked&&retry!=null){
      const at=Date.now(),observed=projectRetryAfter(retry);
      const parsed=observed?.origin===o&&observed.status===status?observed:
       observeRetryAfter(retry,{status,origin:o,now:at,budgetMs:86400000,unavailable:observed!==undefined});
      const unresolved=unresolvedRetry(parsed);
      const longWait=parsed.state==='above-budget'||parsed.delayMs>86400000;
      p.delayMs=Math.min(300000,Math.max(minIntervalMs,1000,p.delayMs*2));
      p.nextAt=unresolved?Number.MAX_SAFE_INTEGER:Math.max(p.nextAt,at+p.delayMs,Date.parse(parsed.notBeforeUTC)||0);
      p.retryAfter=parsed;
      item.retryAfter=parsed;
      item.state=unresolved||longWait||navigate?'blocked':'pending';
      item.reason=unresolved?'retry-after-review-required':longWait?'retry-after-exceeds-budget':navigate?'http-backoff-review-required':'http-backoff';
     }else if(e.code==='QUEUE_HTTP_ERROR'){item.state='partial';item.reason='http-error-'+status;}
     else if(e.code==='QUEUE_SOURCE_MISMATCH'){item.state='partial';item.reason='source-mismatch';}
     else if(['QUEUE_NAVIGATION_NOT_AUTHORIZED','QUEUE_NAVIGATION_INVALID'].includes(e.code)||
        (e.code==='CLAIM_CHANGED'&&e.dispatch==='not-attempted'&&!item.navigation)){
      item.state='blocked';item.reason=e.code;
     }
     else if(['QUEUE_RESULT_PAGE_BUDGET','QUEUE_RESULT_STATE_BUDGET','QUEUE_RECORD_CAPACITY'].includes(e.code)){
      item.state='partial';item.reason=e.code;
     }else{item.state='unknown';item.reason='dispatch-outcome-unknown';}
    }
    await save(file,q);
    output.push({id:item.id,state:item.state,rows:item.result??[],issues:item.diagnostic??[],
     ...(item.provisional?{provisional:true}:{}),
     ...(item.recordBinding?{recordBinding:item.recordBinding}:{}),
     ...(item.reason?{reason:item.reason,...originBackoff(p)}:{}),...(item.navigation?{navigation:item.navigation}:{})});
   }
   return {kind:'acquisition-queue061',items:output,dispatched,
    remaining:q.items.filter(x=>x.queueId===queueId&&x.state==='pending').length,
    unresolved:q.items.filter(x=>x.queueId===queueId&&['dispatched','unknown','blocked','partial'].includes(x.state)).map(x=>({id:x.id,state:x.state,...queueAdapterIssue(x)})),
    scope:'Participating jobs sharing this directory only. Navigation requires an explicit URL, acknowledgement and task-owned tab. Unknown outcomes are never replayed.'};
  });
 }
};

// Export templates contain no recorded argument, condition, URL, value or evidence text.
function portablePlan(plan){
 const slots={};let n=0;
 const slot=(v,label)=>{const name='value'+(++n);slots[name]={label,type:valueType(v)};return {$placeholder:name};};
 const template=bounded(plan);
 template.source=slot(plan.source,'Current source from batchPreflight');
 for(const step of template.steps)
  for(const key of ['args','precondition','postcondition'])
   if(step[key]!==undefined)step[key]=slot(step[key],step.id+'.'+key);
 return {template,slots};
}
export async function exportWorkflow061({plan,checkpointDirectory,expectations}){
 const compiled=compileBatchPlan(plan),state=await inspectBatch(checkpointDirectory);
 if(compiled.plan.steps.some(x=>x.kind==='action'&&!x.postcondition))throw Error('Action postconditions required');
 const fields=expectationFields(compiled.plan,expectations);
 const values=await verifiedCheckpoint(state,compiled,checkpointDirectory,fields.map(x=>x.stepId));
 return {kind:'workflow-export061',version:2,...portablePlan(compiled.plan),sourceDigest:compiled.digest,
   test:evidenceFor(state,values,fields),
   prerequisites:['Claim the intended source and authenticate separately','Supply reviewed placeholders including source and postconditions',
    'Use a new run ID. Compare against the original local checkpoint.'],
   evidence:'The reference binds local results and selected paths. No directory, raw result or expected literal is exported.',
   redaction:'Inspect step IDs, field paths and method names before sharing. All argument objects, conditions and source are placeholders.'};
}
export function bindWorkflow061({recipe,values,approveChangedValues=false}){if(recipe?.kind!=='workflow-export061'||![1,2].includes(recipe.version)||!recipe.template||!recipe.slots||!values||typeof values!=='object')throw Error('Invalid export or values');const names=Object.keys(recipe.slots);if(names.some(n=>!Object.hasOwn(values,n))||Object.keys(values).some(n=>!names.includes(n)))throw Error('Exact placeholder values required');function replace(x){if(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===1&&typeof x.$placeholder==='string'){const v=values[x.$placeholder];if(!Object.hasOwn(recipe.slots,x.$placeholder)||valueType(v)!==recipe.slots[x.$placeholder].type||(typeof v==='number'&&!Number.isFinite(v)))throw Error('Invalid placeholder');return bounded(v);}if(Array.isArray(x))return x.map(replace);if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,replace(v)]));return x;}const compiled=compileBatchPlan(replace(recipe.template));
 const changed=compiled.digest!==recipe.sourceDigest;
 if(changed&&approveChangedValues!==true)
  throw fail('WORKFLOW_VALUES_REVIEW_REQUIRED','Review changed placeholders before binding and set approveChangedValues only after approval.');
 const expectations=recipe.version===2&&recipe.test?.mode==='compare-local-results'&&Array.isArray(recipe.test.expectations)
  ?recipe.test.expectations.length:0;
 return {...compiled,review:{changed:recipe.sourceDigest?changed:null,expectations,
  state:'not-run',next:expectations?'Compare an independent completed run with compareWorkflow061':'No result expectation. This is a template only.'}};
}

export async function compareWorkflow061({recipe,baselinePlan,baselineDirectory,currentPlan,currentDirectory,approveChangedValues=false}){
 if(recipe?.version!==2||recipe.kind!=='workflow-export061'||recipe.test?.mode!=='compare-local-results')
   throw fail('WORKFLOW_EXPECTATIONS_REQUIRED','Export a test with explicit result paths or readPage text.');
 const a=compileBatchPlan(baselinePlan),b=compileBatchPlan(currentPlan);
 const fields=expectationFields(a.plan,recipe.test.expectations);
 const ids=fields.map(f=>f.stepId);
 const expected=canonical({template:recipe.template,slots:recipe.slots});
 if(a.digest!==recipe.sourceDigest||canonical(portablePlan(a.plan))!==expected||canonical(portablePlan(b.plan))!==expected)
   throw fail('WORKFLOW_TEST_PLAN_MISMATCH','Use the source plan and an equivalent bound plan.');
 if(a.digest!==b.digest&&approveChangedValues!==true)
   throw fail('WORKFLOW_VALUES_REVIEW_REQUIRED','Review changed placeholders before comparing.');
 const original=await inspectBatch(baselineDirectory),current=await inspectBatch(currentDirectory);
 if(original.runId===current.runId)
   throw fail('WORKFLOW_RERUN_REQUIRED','Use an independent run. Copying a journal is not a replay.');
 const first=await verifiedCheckpoint(original,a,baselineDirectory,ids);
 const baseline=evidenceFor(original,first,fields);
 if(canonical(baseline)!==canonical(recipe.test))throw fail('WORKFLOW_TEST_SOURCE_MISMATCH','Different original test evidence.');
 const second=await verifiedCheckpoint(current,b,currentDirectory,ids);
 const checks=compareFields(fields,first,second);
 const partial=[original,current].some(s=>s.steps.some(x=>ids.includes(x.id)&&x.resultCompleteness?.state==='partial-accepted'));
 return {kind:'workflow-comparison061',baseline:baseline.sourceRef,current:workflowSourceRef(current,baseline.expectations),
  state:checks.some(c=>c.comparison==='different')?'different':partial||checks.some(c=>c.comparison==='missing')?'unverified':'matched',
  changedValues:a.digest!==b.digest,partial,checks,limits:'Only selected values in local evidence. No dispatch or server attestation.'};
}
export async function resolveQueue061({directory,queueId,itemId,outcome,evidence,retryAfterResolution}){
 if(!id(queueId)||!id(itemId)||!['retry-read','abandon'].includes(outcome)||typeof evidence!=='string'||!evidence.trim()||evidence.length>1000||
    retryAfterResolution!==undefined&&retryAfterResolution!=='use-backoff')
  throw Error('Explicit outcome and reconciliation evidence required');
 return locked(directory,async()=>{
  const file=path.join(directory,'acquisition-coordination061.json');
  const q=validateQueue(await readBoundedJSON(file,stateBudget));
  const item=q.items.find(x=>x.queueId===queueId&&x.id===itemId);
  if(!item)throw Error('Item is not unresolved');
  const issue=queueAdapterIssue(item);
  const unresolved=['unknown','dispatched','partial','blocked'].includes(item.state);
  const inadmissiblePending=item.state==='pending'&&issue.adapterState!==undefined;
  if(!unresolved&&!inadmissiblePending)throw Error('Item is not unresolved');
  if(outcome==='retry-read'&&issue.adapterState==='expired')
   throw fail('SITE_ADAPTER_EXPIRED','Use abandon for this expired item. Submit an available adapter revision with a new item ID.');
  if(outcome==='retry-read'&&issue.adapterState==='invalid-strategy')
   throw fail('SITE_ADAPTER_INVALID_STRATEGY','Use abandon for this historical item. Submit a corrected adapter with a new item ID. '+issue.adapterIssue);
  const navigation=item.navigation??item.reconciliation?.prior?.navigation;
  if(outcome==='retry-read'&&item.url!==undefined&&!queueReadSource(navigation,item.adapter.sourceOrigin))
   throw fail('QUEUE_RETRY_READ_SOURCE_UNVERIFIED','Read-only retry needs a recorded navigation document. Use a separately reviewed request to navigate.');
  const pacing=q.origins[item.adapter.sourceOrigin];
  if(retryAfterResolution!==undefined){
   if(item.reason!=='retry-after-review-required'||!unresolvedRetry(pacing?.retryAfter)||pacing.retryAfter.state==='above-budget')
    throw fail('QUEUE_RETRY_AFTER_RESOLUTION_UNAVAILABLE','Fallback requires an unresolved missing-visibility or malformed Retry-After. A known server delay is retained.');
   pacing.nextAt=Date.now()+pacing.delayMs;
   delete pacing.retryAfter;
  }
  const prior={state:item.state,...(item.dispatchedAt!==undefined?{dispatchedAt:item.dispatchedAt}:{}),
   ...(item.reason?{reason:item.reason}:{}),...(navigation?{navigation}:{}),...(item.retryAfter?{retryAfter:item.retryAfter}:{})};
  for(const key of ['reason','diagnostic','navigation','dispatchedAt','result','provisional','duplicates','retryAfter'])delete item[key];
  item.state=outcome==='retry-read'?'pending':'abandoned';
  item.reconciliation={outcome,evidence,at:new Date().toISOString(),prior,...(retryAfterResolution?{retryAfterResolution}:{})};
  await save(file,upgradeQueue(q));
  return {id:itemId,state:item.state};
 });
}
const obj={type:'object'};
export const workflow061Schemas={runSiteAdapter:{type:'object',properties:{adapter:obj},required:['adapter'],additionalProperties:false},saveValidatedPlan:{type:'object',properties:{plan:obj,checkpointDirectory:{type:'string'},guard:obj,workflowOptions:obj},required:['plan','checkpointDirectory','guard','workflowOptions'],additionalProperties:false},runValidatedPlan:{type:'object',properties:{cache:obj,runId:{type:'string'}},required:['cache','runId'],additionalProperties:false},processAcquisitionQueue:{type:'object',properties:{directory:{type:'string'},queueId:{type:'string'},items:{type:'array',items:{type:'object',properties:{id:{type:'string'},adapter:obj,url:{type:'string'},acknowledgeNavigation:{type:'boolean'},navigationMode:{enum:['normal','strict']},shareRecords:{type:'boolean'}},required:['id','adapter'],additionalProperties:false},maxItems:200},limit:{type:'integer',minimum:1,maximum:20},minIntervalMs:{type:'integer',minimum:0,maximum:300000}},required:['directory','queueId'],additionalProperties:false}};
export const workflow061OfflineSchemas={exportWorkflow061:{type:'object',properties:{plan:obj,checkpointDirectory:{type:'string'},expectations:expectationSchema},required:['plan','checkpointDirectory'],additionalProperties:false},bindWorkflow061:{type:'object',properties:{recipe:obj,values:obj,approveChangedValues:{type:'boolean'}},required:['recipe','values'],additionalProperties:false},resolveQueue061:{type:'object',properties:{directory:{type:'string'},queueId:{type:'string'},itemId:{type:'string'},outcome:{enum:['retry-read','abandon']},evidence:{type:'string'},retryAfterResolution:{enum:['use-backoff']}},required:['directory','queueId','itemId','outcome','evidence'],additionalProperties:false}};
workflow061OfflineSchemas.compareWorkflow061={type:'object',additionalProperties:false,
 properties:{recipe:obj,baselinePlan:obj,baselineDirectory:{type:'string'},currentPlan:obj,currentDirectory:{type:'string'},approveChangedValues:{type:'boolean'}},
 required:['recipe','baselinePlan','baselineDirectory','currentPlan','currentDirectory']};
export const workflow061OfflineDispatch={exportWorkflow061,bindWorkflow061,compareWorkflow061,resolveQueue061};
export async function readQueue061({directory,queueId,itemId,offset=0,limit=50}){if(!id(queueId)||!id(itemId)||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('Invalid result cursor');return locked(directory,async()=>{const q=validateQueue(await readBoundedJSON(path.join(directory,'acquisition-coordination061.json'),stateBudget)),item=q.items.find(x=>x.queueId===queueId&&x.id===itemId);if(!item)throw Error('Unknown queue item');const adapterIssue=queueAdapterIssue(item);if(item.state!=='completed'&&!item.provisional)return {id:itemId,state:item.state,rows:[],nextOffset:null,...adapterIssue,...(item.reason?{reason:item.reason}:{}),...(item.diagnostic?{issues:queueIssues(item.diagnostic)}:{}),...(item.navigation?{navigation:item.navigation}:{}),...(item.retryAfter?{retryAfter:item.retryAfter}:{})};const rows=[];for(const row of item.result.slice(offset,offset+limit)){if(Buffer.byteLength(JSON.stringify([...rows,row]))>queuePageBytes){if(!rows.length)return {id:itemId,state:'partial',reason:'QUEUE_RESULT_PAGE_BUDGET',rows:[],omittedOffset:offset,nextOffset:offset+1<item.result.length?offset+1:null};break;}rows.push(row);}const next=offset+rows.length;return {id:itemId,state:item.state,rows,nextOffset:next<item.result.length?next:null,total:item.result.length,duplicates:item.duplicates,...(item.provisional?{provisional:true,reason:'unstable-record-key',issues:['unstable-record-key']}:{recordBinding:item.recordBinding??'historical-unverified'}),...adapterIssue,...(item.navigation?{navigation:item.navigation}:{})};});}
workflow061OfflineSchemas.readQueue061={type:'object',properties:{directory:{type:'string'},queueId:{type:'string'},itemId:{type:'string'},offset:{type:'integer',minimum:0},limit:{type:'integer',minimum:1,maximum:100}},required:['directory','queueId','itemId'],additionalProperties:false};
workflow061OfflineDispatch.readQueue061=readQueue061;

const registryFile=d=>path.join(d,'site-adapters061.json');
function registryDirectory(d){if(typeof d!=='string'||!d.trim()||d.length>4096)throw Error('Explicit registry directory required');return d;}
async function readAdapterRegistry(directory){let r;try{r=await readBoundedJSON(registryFile(directory),{maxBytes:4*1024*1024});}catch(e){if(e.code==='ENOENT')return {version:1,entries:[]};throw e;}if(!r||r.version!==1||!Array.isArray(r.entries)||r.entries.length>200)throw Error('Corrupt site adapter registry');const seen=new Set();for(const entry of r.entries){if(!entry||typeof entry!=='object'||!entry.adapter||typeof entry.digest!=='string'||entry.digest!==hash(canonical(entry.adapter)))throw Error('Corrupt adapter registry entry');adapterCheck(entry.adapter,{stored:true});const key=entry.adapter.id+':'+entry.adapter.revision;if(seen.has(key))throw Error('Duplicate adapter revision');seen.add(key);}return r;}
export async function saveSiteAdapter({directory,adapter}){registryDirectory(directory);adapterCheck(adapter);const clean=bounded(adapter);return locked(directory,async()=>{const r=await readAdapterRegistry(directory),old=r.entries.find(e=>e.adapter.id===clean.id&&e.adapter.revision===clean.revision),digest=hash(canonical(clean));if(old){if(old.digest!==digest)throw fail('SITE_ADAPTER_REVISION_CONFLICT','Existing adapter revision is immutable');return {id:clean.id,revision:clean.revision,state:'already-saved'};}if(r.entries.length>=200)throw Error('Adapter registry capacity reached');r.entries.push({adapter:clean,digest});await save(registryFile(directory),r);return {id:clean.id,revision:clean.revision,state:'saved'};});}
export async function loadSiteAdapter({directory,id:adapterId,revision}){registryDirectory(directory);if(!id(adapterId)||!Number.isSafeInteger(revision)||revision<1)throw Error('Exact adapter ID and revision required');return locked(directory,async()=>{const r=await readAdapterRegistry(directory),entry=r.entries.find(e=>e.adapter.id===adapterId&&e.adapter.revision===revision);if(!entry)return {state:'missing',id:adapterId,revision};return {...adapterStatus(entry.adapter),adapter:entry.adapter};});}
export async function listSiteAdapters({directory,offset=0,limit=50,origin:originFilter}){registryDirectory(directory);if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('Invalid adapter list cursor');if(originFilter!==undefined&&(typeof originFilter!=='string'||origin(originFilter)!==originFilter))throw Error('Exact origin filter required');return locked(directory,async()=>{const r=await readAdapterRegistry(directory),matching=r.entries.map(x=>x.adapter).filter(a=>originFilter===undefined||a.sourceOrigin===originFilter).sort((a,b)=>a.id.localeCompare(b.id)||a.revision-b.revision),items=[];for(const a of matching.slice(offset,offset+limit)){const item={id:a.id,revision:a.revision,sourceOrigin:a.sourceOrigin,pagination:a.pagination.kind,authentication:a.auth.kind,...adapterStatus(a)};if(Buffer.byteLength(JSON.stringify([...items,item]))>65536){if(!items.length)throw Error('Adapter metadata exceeds page budget');break;}items.push(item);}const next=offset+items.length;return {kind:'site-adapter-list061',items,nextOffset:next<matching.length?next:null,total:matching.length};});}
const registryDirectorySchema={type:'string',minLength:1,maxLength:4096};
workflow061OfflineSchemas.saveSiteAdapter={type:'object',properties:{directory:registryDirectorySchema,adapter:obj},required:['directory','adapter'],additionalProperties:false};
workflow061OfflineSchemas.loadSiteAdapter={type:'object',properties:{directory:registryDirectorySchema,id:{type:'string'},revision:{type:'integer',minimum:1}},required:['directory','id','revision'],additionalProperties:false};
workflow061OfflineSchemas.listSiteAdapters={type:'object',properties:{directory:registryDirectorySchema,offset:{type:'integer',minimum:0},limit:{type:'integer',minimum:1,maximum:100},origin:{type:'string'}},required:['directory'],additionalProperties:false};
Object.assign(workflow061OfflineDispatch,{saveSiteAdapter,loadSiteAdapter,listSiteAdapters});
