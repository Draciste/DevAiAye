import {randomUUID,createHash} from 'node:crypto';
import {mkdir,writeFile,unlink,link} from 'node:fs/promises';
import path from 'node:path';
import {stringifyData066} from './data-boundary066.mjs';
import {atomicReplace} from './atomic-replace.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {readiness084Schemas,armContentObservation084,validateReadinessRequest084} from './browser-readiness084.mjs';
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
export const progressive084Schemas={openProgressive:{type:'object',additionalProperties:false,required:['url'],properties:{url:{type:'string',minLength:1,maxLength:8192},id:{type:'string',pattern:'^[A-Za-z0-9_-]{1,96}$'},background:{type:'boolean'},setupTimeoutMs:integer(1,300000),dispatchBudgetMs:integer(1,180000),readiness:readiness084Schemas.observeContent}}};
function validate(o){if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!Object.hasOwn(progressive084Schemas.openProgressive.properties,k)))throw Error('Invalid progressive open options');if(typeof o.url!=='string'||o.url.length>8192)throw Error('HTTP(S) URL required');const u=new URL(o.url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('HTTP(S) URL without embedded credentials required');if(o.id!==undefined&&(typeof o.id!=='string'||!/^[A-Za-z0-9_-]{1,96}$/.test(o.id)))throw Error('Invalid creation id');if(o.background!==undefined&&typeof o.background!=='boolean')throw Error('Invalid background');for(const [k,max] of [['setupTimeoutMs',300000],['dispatchBudgetMs',180000]])if(o[k]!==undefined&&(!Number.isSafeInteger(o[k])||o[k]<1||o[k]>max))throw Error('Invalid '+k);if(o.readiness!==undefined&&(!o.readiness||typeof o.readiness!=='object'||Array.isArray(o.readiness)))throw Error('Invalid readiness options');validateReadinessRequest084(o.readiness??{});return o;}
export async function persistOpenReceipt(file,data,{reserve=false}={}){
 const tmp=file+'.'+randomUUID()+'.tmp';
 try{
  await writeFile(tmp,JSON.stringify(data)+'\n',{flag:'wx',mode:0o600});
  if(reserve)await link(tmp,file);
  else await atomicReplace(tmp,file);
 }finally{await unlink(tmp).catch(()=>{});}
}
export const progressive084Methods={async openProgressive(input={}){
 let o;try{o=validate(JSON.parse(stringifyData066(input,{maxBytes:262144,maxNodes:5000,phase:'input'})));}catch(e){e.code??='INVALID_PROGRESSIVE_INPUT';e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
 if(await this.pageProviderBinding092?.())throw Object.assign(Error('Native progressive navigation is unavailable on this provider. Use ordinary open with waitUntil: commit and inspect the same page.'),{code:'PROVIDER_CAPABILITY_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false});
 const started=performance.now(),id=o.id??randomUUID(),session=this.session;
 const file=path.join(this.dir,'progressive-open-'+id+'.json');
 let created,armed,guard,attempted=false,returned=false,accepted=false,lastSavedState=null;
 let record={kind:'progressive-navigation084',version:1,id,requestedOrigin:new URL(o.url).origin,requestedURLHash:createHash('sha256').update(new URL(o.url).href).digest('hex'),startedAtUTC:new Date().toISOString(),state:'reserved',navigationFinality:'not-established',meaning:'Native navigation request receipt, not task/server completion. Initial about:blank receipt remains historical setup evidence.'};
 const save=async options=>{await persistOpenReceipt(file,record,options);lastSavedState=record.state;};
 const persistence=state=>({state,path:file,lastSavedState});
 const checkClaim=()=>{
  guard?.check();
  if(!guard||this.session!==session||['creationId','connectionDocument','claimGeneration'].some(key=>created[key]!==undefined&&created[key]!==guard.lease[key])){
   throw Object.assign(Error('Original progressive open claim changed'),{code:'CLAIM_CHANGED',dispatch:'not-attempted',effectUnknown:false});
  }
 };
 try{
  await this.ensureSessionOrigin?.();
  await mkdir(this.dir,{recursive:true,mode:0o700});
  await save({reserve:true});
 }catch(e){
  if(e.code==='EEXIST')e=Object.assign(Error('Progressive navigation ID already has a local receipt; reconcile it before proceeding'),{code:'OPEN_PROGRESSIVE_ID_EXISTS'});
  e.phase='progressive-receipt-reservation';e.dispatch='not-attempted';e.effectUnknown=false;e.creationId=id;
  e.progressiveNavigationPersistence=persistence('not-saved');
  throw e;
 }
 try{
  // Existing own-tab enrollment/creation reconciliation remains authoritative.
  created=await this.open('about:blank',{id,background:o.background??false,timeoutMs:o.setupTimeoutMs??10000,waitUntil:'load'});
  record={...record,tabId:created.tabId,connectionDocument:created.connectionDocument,claimGeneration:created.claimGeneration};
  guard=originalClaimGuard083(this,created.tabId);checkClaim();
  record={...record,connectionDocument:guard.connection,claimGeneration:guard.generation};
  armed=await armContentObservation084(this,created.tabId,o.readiness??{});checkClaim();
  record={...record,state:'prepared'};
  await save();checkClaim();
  record={...record,state:'dispatching'};await save();checkClaim();attempted=true;
  const native=await this.bridgeCall('native.call',{tabId:created.tabId,method:'tabs.update',args:[created.tabId,{url:o.url}],mode:'promise',acknowledgeImpact:true},{timeoutMs:o.dispatchBudgetMs??10000,admissionGuard:checkClaim});
  returned=true;
  accepted=native?.id===created.tabId;
  if(accepted)record={...record,state:'request-accepted',acknowledgedAtUTC:new Date().toISOString(),nativeStatus:typeof native.status==='string'?native.status:null};
  checkClaim();if(!accepted)throw Error('Native navigation acknowledgement target mismatch');await save();checkClaim();
  const observation=await this.continueContent(armed.handle,{callBudgetMs:o.readiness?.callBudgetMs??30000,capture:o.readiness?.capture??false});checkClaim();
  const current=observation.source?.identityState==='current-coherent-sample'?observation.source.identity:null;
  const requestedURLMatched=current?current.url===new URL(o.url).href:null;
  const expectedURLPredicate=observation.task?.navigationPredicate??'unknown';
  const routeState=!current?'unknown':expectedURLPredicate==='matched'?'expected-url-matched':expectedURLPredicate==='not-matched'?'expected-url-not-matched':requestedURLMatched?'requested-url-matched':'candidate-route';
  const observationReadiness={state:observation.state??'unknown',reason:observation.stopReason??null};
  const taskPostcondition=observation.state==='usable'&&['expected-url-matched','requested-url-matched'].includes(routeState)
   ?observation.task?.state??'unknown':'unconfirmed';
  return {kind:'progressive-open084',...created,navigation:'request-accepted',taskPostcondition,observationReadiness,
   observedRoute:{state:routeState,requestedURLMatched,expectedURLPredicate},taskPredicateAtSample:observation.task?.state??'unknown',
   setupNavigationReceipt:created.navigationReceipt,setupNavigationReceiptPersistence:created.navigationReceiptPersistence,navigationReceipt:record,navigationReceiptPersistence:persistence('saved'),progressiveNavigation:record,progressiveNavigationPersistence:persistence('saved'),observation,setupAndObservationElapsedMs:performance.now()-started,provider:{navigation:'existing scoped chrome.tabs.update through authorized bridge',preCommitObservation:armed.coverage??'see-observation',noTargetGotoWait:true},meaning:'Requested URL was sent once to this owned tab; browser progression is observed without another goto/reload. Request acknowledgement is not final navigation or task completion.'};
 }catch(e){
  const setupFailure=!created;
  const setupEffects=setupFailure?{dispatch:e.dispatch??'unknown',effectUnknown:e.effectUnknown??true,tabId:e.tabId??null,creationId:e.creationId??id,navigation:e.navigation??'unknown'}:{dispatch:'command-completed',effectUnknown:false,tabId:created.tabId,creationId:id};
  const noDispatch=!accepted&&(!attempted||!returned&&['not-attempted','not-dispatched'].includes(e.dispatch));
  e.setupNavigationReceipt=created?.navigationReceipt??e.navigationReceipt;
  e.setupNavigationReceiptPersistence=created?.navigationReceiptPersistence??e.navigationReceiptPersistence;
  record={...record,setupEffects,state:accepted?'request-accepted-observation-unavailable':noDispatch?'not-dispatched':'dispatch-unknown',errorCode:typeof e.code==='string'?e.code:'UNAVAILABLE'};
  let claimChanged=e.code==='OPEN_CLAIM_CHANGED_AFTER_NAVIGATION'||e.code==='CLAIM_CHANGED';
  const updateClaim=()=>{
   if(created)try{checkClaim();}catch{claimChanged=true;}
   else if(e.lease&&this.leases?.get(e.tabId)!==e.lease)claimChanged=true;
  };
  updateClaim();
  if(claimChanged)record.claimState='changed';
  let finalSaved=false;
  try{
   await save();finalSaved=true;
  }catch{}
  updateClaim();
  if(claimChanged)e.progressiveClaimState='changed';
  e.progressiveNavigationPersistence=persistence(finalSaved?'saved':'not-saved');
  if(created){e.tabId=created.tabId;e.creationId=id;e.navigation=accepted?'request-accepted':noDispatch?'not-dispatched':'failed-or-unknown';}
  if(claimChanged){delete e.lease;delete e.handle;delete e.recoveryHandle;delete e.observerHandle;}
  else if(created){e.lease=guard.lease;if(armed?.handle)e.handle=armed.handle;}
  e.code=accepted?'OPEN_PROGRESSIVE_OBSERVATION_UNAVAILABLE':e.code??'OPEN_PROGRESSIVE_UNCERTAIN';
  e.setupEffects=setupEffects;
  e.targetNavigationDispatch=noDispatch?'not-attempted':accepted?'command-completed':'attempted-effect-unknown';
  e.dispatch=setupFailure?setupEffects.dispatch:e.targetNavigationDispatch;
  e.effectUnknown=setupFailure?setupEffects.effectUnknown:!noDispatch;
  e.progressiveNavigation=record;throw e;
 }
}};
