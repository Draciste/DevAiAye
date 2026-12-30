import {ownBatchFile} from './batch-coordinator.mjs';
import {browserReadResultShape,browserWaitResultShape,browserActionResultShape} from './workflow-result-contract.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, lstat, readdir, unlink, writeFile, link, constants } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { atomicReplace } from './atomic-replace.mjs';
import { readBoundedJSON } from './bounded-json.mjs';
import { dataProperty066, inspectData066, parseJSON066, stringifyData066 } from './data-boundary066.mjs';
import { readLimitReceipt076, findTimedFailure076, timedFailureReceipt076, hasUnresolvedWorkflowCleanup,
  projectOfferBlockers, projectReadinessAccessCandidate, projectReadinessStatusText,
  workflowActionFailure076, workflowReadRecovery076, workflowResultCompleteness076 } from './feedback076.mjs';
import { projectDiagnosticsCleanup, unverifiedFocusRelease } from './browser-diagnostics.mjs';
import { projectOperationVerification } from './operation-journal.mjs';

const allowedPlan = new Set(['preset','source','steps','timeoutMs','idleTimeoutMs','maxArtifactBytes']);
const allowedStep = new Set(['id','kind','method','args','dependsOn','requiresEvidence','precondition','postcondition','timeoutMs','idleTimeoutMs']);
const successful = new Set(['completed','effect-confirmed','state-observed']);
const idPattern = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/;
export const isBatchStepId = value => typeof value === 'string' && idPattern.test(value);
const maxMs = 24 * 60 * 60 * 1000;
function plain(value) { return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype; }
function keys(value, allowed, label) { if (!plain(value)) throw new Error(`${label} must be an object`); for (const k of Object.keys(value)) if (!allowed.has(k)) throw new Error(`unknown ${label} field: ${k}`); }
function duration(v, label) { if (v !== undefined && (!Number.isSafeInteger(v) || v < 1 || v > maxMs)) throw new Error(`invalid ${label}`); }
function jsonCopy(v) { return JSON.parse(stringifyData066(v, {maxBytes:1024 * 1024,phase:'input'})); }
function stable(v) { if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`; if (plain(v)) return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`; return JSON.stringify(v); }
function digest(v) { return createHash('sha256').update(stable(v)).digest('hex'); }
export function compileBatchPlan(input) {
  const p = jsonCopy(input); keys(p, allowedPlan, 'plan');
  if (!['read','guarded','durable'].includes(p.preset)) throw new Error('invalid preset');
  if (typeof p.source !== 'string' || !p.source.trim() || p.source.length > 2048) throw new Error('source is required');
  if (p.maxArtifactBytes!==undefined && (!Number.isSafeInteger(p.maxArtifactBytes) || p.maxArtifactBytes<1 || p.maxArtifactBytes>128*1024*1024)) throw new Error('invalid maxArtifactBytes');
  duration(p.timeoutMs, 'timeoutMs'); duration(p.idleTimeoutMs, 'idleTimeoutMs');
  if (!Array.isArray(p.steps) || !p.steps.length || p.steps.length > 200) throw new Error('steps must contain 1-200 entries');
  const seen = new Set();
  for (const s of p.steps) {
    keys(s, allowedStep, 'step');
    if (!isBatchStepId(s.id) || seen.has(s.id)) throw new Error('invalid or duplicate step id');
    if (!['read','action','wait'].includes(s.kind) || typeof s.method !== 'string' || !idPattern.test(s.method)) throw new Error(`invalid method or kind for ${s.id}`);
    if (p.preset === 'read' && s.kind === 'action') throw new Error('read preset cannot contain actions');
    if (s.args !== undefined && !plain(s.args)) throw new Error('args must be an object');
    for (const k of ['precondition','postcondition']) if (s[k] !== undefined && !plain(s[k])) throw new Error(`${k} must be an object`);
    if (s.dependsOn !== undefined && (!Array.isArray(s.dependsOn) || new Set(s.dependsOn).size !== s.dependsOn.length || s.dependsOn.some(d => !seen.has(d)))) throw new Error(`dependencies of ${s.id} must refer to earlier steps`);
    if(s.requiresEvidence!==undefined&&(!plain(s.requiresEvidence)||Object.entries(s.requiresEvidence).some(([id,value])=>!s.dependsOn?.includes(id)||!['state','transition'].includes(value))))throw new Error(`invalid dependency evidence for ${s.id}`);
    duration(s.timeoutMs, 'step timeoutMs'); duration(s.idleTimeoutMs, 'step idleTimeoutMs'); seen.add(s.id);
  }
  return { plan: p, digest: digest(p), steps: p.steps.map(({id,kind,method,dependsOn=[]}) => ({id,kind,method,dependsOn})) };
}
const checkpoint = d => path.join(d, 'batch-checkpoint.json');
const lockfile = d => path.join(d, 'batch.lock');
const checkpointReadLimit=8*1024*1024, checkpointWriteLimit=7*1024*1024;
const checkpointBounds={maxBytes:checkpointReadLimit,maxNodes:2000000,maxDepth:64,decimalRoundTrip:true};
const attemptMetadata=['operationId','dispatchedAt','completedAt','error','errorCode','dispatch',
  'applicationVerification','stepPostcondition','stepDiagnostic','conditionObservations','readFailure','readRecovery','actionFailure',
  'resultCompleteness','limitFailure','timedFailure','bodyWithheld','diagnosticsCleanup','actionEvidence','focusCleanup','pauseScope','pauseReason','reconciliation','operationVerification'];
const attemptResult=['result','resultStorage','delivery','resultProof','completionProof','dependencyUnavailable'];
const attemptFields=[...attemptMetadata,...attemptResult];
function clearAttempt(step) {
  for(const key of attemptFields)delete step[key];
}
function archiveAttempt(step, previous, {trimOrdinary=false}={}) {
  const history=step.attemptHistory??=[];
  history.push(previous);
  if(!trimOrdinary)return;
  // Earlier cleanup remains actionable even after enough new attempts to age
  // ordinary history out. The checkpoint budget bounds the complete journal.
  const ordinary=history.flatMap((attempt,index)=>hasUnresolvedWorkflowCleanup(attempt)?[]:[index]);
  for(const index of ordinary.slice(0,Math.max(0,ordinary.length-8)).reverse()){
    history.splice(index,1);
    step.attemptHistoryDropped=(step.attemptHistoryDropped??0)+1;
  }
}
function resetInvalidatedRead(step,invalidation,priorStatus=step.status) {
  const present=attemptMetadata.filter(key=>Object.hasOwn(step,key));
  if(present.length){
    const previous={status:priorStatus,invalidation};
    if(step.attempt!==undefined)previous.attempt=step.attempt;
    for(const key of present)previous[key]=step[key];
    archiveAttempt(step,previous,{trimOrdinary:true});
  }
  clearAttempt(step);
  step.status='not-started';
}
async function readState(d) {
  const state=await readBoundedJSON(checkpoint(d),checkpointBounds);
  // Older checkpoints reset the status and result but left the attempt fields.
  if(Array.isArray(state?.steps))for(const step of state.steps){
    if(['read','wait'].includes(step?.kind)&&step.status==='not-started'&&step.invalidation)
      resetInvalidatedRead(step,step.invalidation,step.completedAt?'completed':'not-started');
    if(step?.kind==='action'&&step.reconciliation?.outcome==='not-applied'){
      if(!step.attemptHistory?.some(entry=>entry.reconciliation?.outcome==='not-applied'&&entry.reconciliation.at===step.reconciliation.at))
        archiveAttempt(step,{reconciliation:step.reconciliation},{trimOrdinary:true});
      delete step.reconciliation;
    }
  }
  return state;
}
async function save(d, state) {
  if (!d) return; state.updatedAt = new Date().toISOString();
  let serialized=JSON.stringify(state);
  // Reserve headroom for future statuses, evidence and timestamps, including after effects.
  if(Buffer.byteLength(serialized)>checkpointWriteLimit) {
    const candidates=state.steps.filter(s=>s.result!==undefined && s.delivery!=='unavailable' && s.resultStorage!=='artifact' && !(s.resultStorage===undefined&&artifactReference(s.result))).map(s=>({s,raw:encodeResult(s.result)})).filter(x=>x.raw!==null).sort((a,b)=>Buffer.byteLength(b.raw)-Buffer.byteLength(a.raw));
    for(const {s,raw} of candidates) {
      if(Buffer.byteLength(serialized)<=checkpointWriteLimit) break;
      const bytes=Buffer.byteLength(raw),limit=state.artifactLimit??16*1024*1024;
      if(bytes<=4*1024*1024 && state.artifactBytes+bytes<=limit) {
        // A relocation changes the storage descriptor, not the observation.
        // Transfer each proof only if its previous input still verifies. In
        // particular a maintenance write must never bless altered user data.
        const verified=s.resultStorage==='inline'&&s.resultProof===bindResult(state,s,raw);
        const completed=verified&&successful.has(s.status)&&s.completionProof===bindCompletion(state,s);
        const name=`result-${s.id}-${s.attempt??1}-${randomUUID()}.json`;
        await writeFile(path.join(d,name),raw,{flag:'wx',mode:0o600});
        s.result={artifact:name,bytes,sha256:createHash('sha256').update(raw).digest('hex')}; s.resultStorage='artifact'; state.artifactBytes+=bytes;
        if(verified)s.resultProof=bindResult(state,s,raw);
        if(completed)s.completionProof=bindCompletion(state,s);
      } else {
        s.result={truncated:true,bytes,reason:bytes>4*1024*1024?'artifact-size-limit':'total-artifact-budget'};s.delivery='unavailable';s.resultStorage='unavailable';
        if(s.kind!=='action' && s.status==='completed') {s.status='partial';s.error='result unavailable';}
        if(state.status==='completed')state.status='partial';
      }
      serialized=JSON.stringify(state);
    }
  }
  if(Buffer.byteLength(serialized)>checkpointWriteLimit)throw Object.assign(new Error('Checkpoint metadata exceeds safe write budget; prior checkpoint preserved'),{code:'BATCH_CHECKPOINT_BUDGET'});
  parseJSON066(serialized,{...checkpointBounds,phase:'artifact'});
  const tmp = path.join(d, `.batch-${randomUUID()}.tmp`); try { await writeFile(tmp,serialized,{flag:'wx',mode:0o600}); await atomicReplace(tmp, checkpoint(d)); } finally { await unlink(tmp).catch(() => {}); }
}
async function acquire(d){
 await mkdir(d,{recursive:true,mode:0o700});
 try{return await ownBatchFile(lockfile(d),()=>({pid:process.pid,createdAt:new Date().toISOString()}));}
 catch(e){
  if(e.code==='BATCH_PROFILE_BUSY')throw new Error('batch directory is locked; ownership is never stolen automatically');
  throw e;
 }
}
async function withBatchLock(directory,phase,work){
  if(!directory)return work();
  const handle=await acquire(directory);
  let result, primary, failed=false;
  try{result=await work();}
  catch(error){primary=error;failed=true;}
  try{await handle.release();}
  catch(error){
    const observed=result??await readState(directory).catch(()=>null);
    const receipt={kind:'batch-lock-cleanup',state:'unconfirmed',phase,
      lockPath:path.resolve(lockfile(directory)),checkpoint:path.resolve(checkpoint(directory)),
      code:typeof error?.code==='string'?error.code:'BATCH_LOCK_RELEASE_FAILED',
      checkpointPersistence:result?'saved':'inspect-checkpoint',
      ...(observed?{runId:observed.runId,checkpointStatus:observed.status}:{}),
      recovery:'Inspect this checkpoint and lock path. Reconcile any recorded action before replay and preserve a replacement lock.'};
    if(result)result.batchLockCleanup=receipt;
    if(primary instanceof Error)primary.batchLockCleanup=receipt;
  }
  if(failed)throw primary;
  return result;
}
export async function inspectBatch(directory) { return readState(directory); }
export async function requestBatchControl(directory, {action}) {
  if (!['pause','cancel','resume'].includes(action)) throw new Error('invalid control action');
  const state = await readState(directory);
  if (state.status === 'completed') return {action, requested:false, state:'already-completed'};
  const name = `control-${Date.now()}-${randomUUID()}.json`;
  const file=path.join(directory,name), temp=file+'.tmp';
  try {
    await writeFile(temp, JSON.stringify({action,at:new Date().toISOString()}), {flag:'wx',mode:0o600});
    await link(temp,file);
  } finally { await unlink(temp).catch(() => {}); }
  const latest=await readState(directory);
  if(latest.status==='completed'){
    const removed=await unlink(file).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;});
    if(removed)return {action,requested:false,state:'already-completed',requestId:name};
  }
  return {action, requested:true, state:'queued', requestId:name};
}
async function controls(directory, processed=[]) {
  if (!directory) return {action:null, files:[]};
  const files=(await readdir(directory)).filter(n=>/^control-\d+-[a-f0-9-]{36}\.json$/.test(n)).sort();
  if(files.length>128)throw Error('Too many pending batch controls');
  const priority={resume:1,pause:2,cancel:3};
  let action=null;
  for(const file of files){
    if(processed.includes(file))continue;
    const control=await readBoundedJSON(path.join(directory,file),{maxBytes:4096}).catch(e=>{
      if(e.code==='ENOENT')return null;
      throw e;
    });
    if(!control)continue;
    if(!Object.hasOwn(priority, control.action))throw Error('Invalid queued batch control');
    if(priority[control.action]>(priority[action]??0))action=control.action;
  }
  return {action, files};
}
export async function reconcileBatch(directory, {stepId,outcome,evidence}) {
  if (!['confirmed','not-applied','state-observed'].includes(outcome) || typeof evidence !== 'string' || !evidence.trim() || evidence.length > 4096) throw new Error('reconciliation requires outcome and bounded evidence');
  return withBatchLock(directory,'reconcile',async()=>{ const state = await readState(directory); const s = state.steps.find(x=>x.id===stepId); if (!s || s.kind !== 'action' || (outcome==='state-observed'?!(s.status==='state-observed'&&s.evidenceInvalidated):!(['uncertain','dispatched','command-returned'].includes(s.status) || (s.status==='effect-confirmed' && s.evidenceInvalidated && outcome==='confirmed')))) throw new Error('step is not an unresolved action eligible for that evidence');
    const reconciliation={outcome,evidence,at:new Date().toISOString(),...(s.operationId?{operationId:s.operationId}:{})};
    if(outcome==='not-applied'){
      // A fresh admission has not dispatched yet. Preserve the reconciled
      // attempt, while clearing only its current-attempt execution metadata.
      const previous={};for(const key of ['attempt','status',...attemptFields])if(Object.hasOwn(s,key))previous[key]=s[key];
      archiveAttempt(s,{...previous,reconciliation});clearAttempt(s);
    }else{
      s.reconciliation=reconciliation;
    }
    s.status = outcome === 'confirmed' ? 'effect-confirmed' : outcome==='state-observed'?'state-observed':'not-started'; s.evidenceInvalidated=false;
    if(outcome!=='not-applied')s.completionProof=bindCompletion(state,s);
    await save(directory,state); return state;
  });
}
export async function invalidateBatch(directory,{stepIds,reason}) {
  if(!Array.isArray(stepIds) || !stepIds.length || new Set(stepIds).size!==stepIds.length || typeof reason!=='string' || !reason.trim() || reason.length>4096) throw new Error('invalidation requires step IDs and reason');
  return withBatchLock(directory,'invalidate',async()=>{
    const state=await readState(directory);
    if(state.version!==1 || !Array.isArray(state.steps) || state.steps.length>200 || state.steps.some(s=>!s || !idPattern.test(s.id) || !Array.isArray(s.dependsOn)))throw new Error('invalid checkpoint');
    const affected=new Set(stepIds);
    const ids=new Set(state.steps.map(s=>s.id));
    if(ids.size!==state.steps.length || stepIds.some(id=>!ids.has(id)))throw new Error('unknown step ID');
    for(const s of state.steps)if(s.dependsOn.some(id=>affected.has(id)))affected.add(s.id);
    const invalidation={reason,at:new Date().toISOString()};
    for(const s of state.steps)if(affected.has(s.id)){
      if(s.kind==='action'){
        if(successful.has(s.status))s.evidenceInvalidated=true;
      }else if(s.status==='completed'||s.status==='skipped-dependency')resetInvalidatedRead(s,invalidation);
      s.invalidation=invalidation;
    }
    state.status='partial';
    await save(directory,state);
    return state;
  });
}
async function artifactTotal(d) { let total=0; const names=(await readdir(d)).filter(n=>/^result-[A-Za-z0-9_.-]+-[0-9]+-[a-f0-9-]{36}\.json$/.test(n)); if(names.length>10000) throw new Error('too many result artifacts'); for(const n of names) {const entry=await lstat(path.join(d,n)); if(!entry.isFile() || entry.isSymbolicLink()) throw new Error('invalid result artifact'); total+=entry.size; if(!Number.isSafeInteger(total)) throw new Error('invalid artifact accounting');} return total; }
function unavailableResult(s) { const r=s.result; return s.delivery==='unavailable' || (s.delivery===undefined && plain(r) && ((r.truncated===true && Number.isSafeInteger(r.bytes) && Object.keys(r).every(k=>['truncated','bytes','reason'].includes(k))) || (r.unserializable===true && Object.keys(r).length===1))); }
function encodeResult(value) {
  try{return stringifyData066(value,{maxBytes:16*1024*1024,maxNodes:200000,phase:'artifact'});}
  catch{return null;}
}
function fitsInline(raw){
  if(Buffer.byteLength(raw)>16384)return false;
  try{inspectData066(JSON.parse(raw),{maxDepth:58,phase:'artifact'});return true;}
  catch{return false;}
}
async function retainStepResult(record,value,state,plan,directory){
  const raw=encodeResult(value),bytes=raw===null?null:Buffer.byteLength(raw);
  record.delivery='available';record.resultStorage='inline';
  if(raw===null){record.result={unserializable:true};record.delivery='unavailable';}
  else if(record.kind!=='action' && state.resultPolicy==='browser-v1' &&
          value?.batchIncomplete!==true && !resultShape(record,JSON.parse(raw),state.resultPolicy)){
    record.result={unverified:true,reason:'unexpected-browser-result'};
    record.delivery='unavailable';record.errorCode='BATCH_RESULT_UNVERIFIED';
  }
  else if((!directory&&bytes<=16384)||fitsInline(raw))record.result=JSON.parse(raw);
  else if(bytes>4*1024*1024){record.result={truncated:true,bytes,reason:'artifact-size-limit'};record.delivery='unavailable';}
  else if(state.artifactBytes+bytes>(plan.maxArtifactBytes??16*1024*1024)){record.result={truncated:true,bytes,reason:'total-artifact-budget'};record.delivery='unavailable';}
  else if(directory){
    const name=`result-${record.id}-${record.attempt}-${randomUUID()}.json`;
    try{await writeFile(path.join(directory,name),raw,{flag:'wx',mode:0o600});record.result={artifact:name,bytes,sha256:createHash('sha256').update(raw).digest('hex')};record.resultStorage='artifact';state.artifactBytes+=bytes;}
    catch{record.result={truncated:true,bytes,reason:'artifact-write-unavailable'};record.delivery='unavailable';}
  }else{record.result=JSON.parse(raw);state.artifactBytes+=bytes;}
  if(record.delivery==='unavailable')record.resultStorage='unavailable';
  else if(directory)record.resultProof=bindResult(state,record,raw);
}
function satisfiesDependency(record,required){
  if(record.dependencyUnavailable||!successful.has(record.status)||record.evidenceInvalidated||unavailableResult(record))return false;
  if(required==='transition')return record.actionEvidence?.transitionObserved===true;
  if(required==='state')return record.actionEvidence?.stateObserved===true;
  return true;
}
const artifactName=/^result-[A-Za-z0-9_.-]+-[0-9]+-[a-f0-9-]{36}\.json$/;
function artifactReference(value){
  return plain(value)&&Object.keys(value).length===3&&artifactName.test(value.artifact??'')&&
    Number.isSafeInteger(value.bytes)&&value.bytes>=0&&value.bytes<=4*1024*1024&&
    typeof value.sha256==='string'&&/^[a-f0-9]{64}$/.test(value.sha256);
}
export function storedBatchResultArtifact(step){
  if(step.resultStorage!==undefined&&step.resultStorage!=='artifact')return null;
  if(!artifactReference(step.result))return null;
  if(step.resultStorage==='artifact'||step.result.artifact.startsWith('result-'+step.id+'-'+step.attempt+'-'))return step.result;
  return null;
}
async function verifyResultArtifact(directory,reference,{decode=false}={}){
  const name=path.join(directory,reference.artifact);
  let file;
  try{
    const entry=await lstat(name);
    if(!entry.isFile()||entry.size!==reference.bytes)return null;
    file=await open(name,constants.O_RDONLY|(constants.O_NONBLOCK??0)|(constants.O_NOFOLLOW??0));
    const head=await file.stat();
    if(head.dev!==entry.dev||head.ino!==entry.ino||head.size!==entry.size)return null;
    const hash=createHash('sha256'),block=Buffer.alloc(65536);
    const raw=decode?Buffer.alloc(reference.bytes):null;
    let bytes=0;
    while(bytes<reference.bytes){
      const {bytesRead}=await file.read(block,0,Math.min(block.length,reference.bytes-bytes),null);
      if(!bytesRead)return null;
      if(raw)block.copy(raw,bytes,0,bytesRead);
      hash.update(block.subarray(0,bytesRead));
      bytes+=bytesRead;
    }
    const tail=await file.stat();
    if(tail.size!==head.size||tail.mtimeMs!==head.mtimeMs||tail.ctimeMs!==head.ctimeMs||hash.digest('hex')!==reference.sha256)return null;
    if(!raw)return {};
    return {value:parseJSON066(new TextDecoder('utf-8',{fatal:true}).decode(raw),{
      maxBytes:4*1024*1024,decimalRoundTrip:true,phase:'artifact'
    })};
  }catch{return null;}
  finally{await file?.close();}
}
// Bind the actual payload to the run, plan and attempt. This detects a
// misplaced or damaged result. A local journal is not a trusted signature.
function bindResult(state,step,raw){
  const payload=createHash('sha256').update(raw).digest('hex');
  return digest(['result-v1',state.runId,state.digest,step.id,step.kind,step.method,step.attempt,step.operationId,
    state.resultPolicy??null,step.resultStorage,step.resultStorage==='artifact'?step.result:null,payload]);
}
// Preserve what actually authorized a dependency. A result returned before
// checking the postcondition must not be promoted by just changing its status.
function bindCompletion(state,step){
  return digest(['completion-v1',state.runId,state.digest,step.id,step.attempt,step.operationId,
    step.status,step.resultProof??null,step.actionEvidence??null,step.stepPostcondition??null,
    step.reconciliation??null,step.resultCompleteness??null,step.invalidation??null]);
}
function resultShape(step,raw,policy,args){
  if(policy!=='browser-v1')return true;
  const v=step.kind==='read'&&raw?.partialAcceptance==='explicit acceptPartialSteps'&&raw.batchIncomplete===false?raw.result:raw;
  if(!plain(v)&&!Array.isArray(v))return false;
  if(step.kind==='wait')return browserWaitResultShape(step.method,v);
  if(step.kind==='read')return browserReadResultShape(step.method,v);
  // An operator may have independently confirmed an uncertain command.
  // In that case the stored body can be the original failure receipt.
  return browserActionResultShape(step.method,v,args,step.operationId)||
   (step.reconciliation?.outcome==='confirmed'&&step.reconciliation.operationId===step.operationId&&
    typeof step.reconciliation.evidence==='string'&&step.reconciliation.evidence.trim().length>0);
}
export function batchRetryable(step){
  if(step.kind==='action'&&['dispatched','command-returned','uncertain'].includes(step.status))return false;
  return ['not-started','stopped-by-budget','cancelled','skipped-dependency','paused'].includes(step.status)
    ||(step.kind!=='action'&&['partial','failed','dispatched','command-returned'].includes(step.status))
    ||(step.status==='failed'&&!step.dispatchedAt);
}
async function resultInspection(directory,state,step,args){
  const failure=code=>({ok:false,code});
  const ref=storedBatchResultArtifact(step);
  const external=step.resultStorage==='artifact'||Boolean(ref);
  const code=external?'BATCH_ARTIFACT_UNVERIFIED':'BATCH_RESULT_UNVERIFIED';
  if(!Number.isSafeInteger(step.attempt)||step.attempt<1||
     step.operationId!=='batch-'+digest([state.runId,step.id,step.attempt]).slice(0,48)||
     step.completionProof!==bindCompletion(state,step))return failure(code);
  if(step.kind==='action' && !Object.hasOwn(step,'result') && !step.resultProof &&
      ['confirmed','state-observed'].includes(step.reconciliation?.outcome) &&
      typeof step.reconciliation.evidence==='string' && step.reconciliation.evidence.trim() &&
      step.operationId && step.operationId===step.reconciliation.operationId)
    return {ok:true,reconciled:true};
  if((step.delivery!=='available' && !(step.delivery==='unavailable' && step.errorCode===code)) ||
    !['inline','artifact'].includes(step.resultStorage)||!Object.hasOwn(step,'result')||
    typeof step.resultProof!=='string')return failure(code);
  let value=step.result;
  if(external){
    if(!ref||!ref.artifact.startsWith('result-'+step.id+'-'+step.attempt+'-'))return failure(code);
    const decoded=await verifyResultArtifact(directory,ref,{decode:true});
    if(!decoded)return failure(code);
    value=decoded.value;
  }
  const raw=encodeResult(value);
  if(raw===null || !resultShape(step,value,state.resultPolicy,args) ||
      bindResult(state,step,raw)!==step.resultProof)return failure(code);
  return {ok:true,value};
}

export async function validateBatchStoredArtifacts(directory,state,{retain=[]}={}){
  const values=new Map();
  for(const step of state.steps){
    const checked=await resultInspection(directory,state,step);
    if(!checked.ok) throw Object.assign(Error('Checkpoint result unavailable, changed or not bound to this attempt. Read the source again.'),{
      code:checked.code==='BATCH_ARTIFACT_UNVERIFIED'?'BATCH_RESULT_ARTIFACT_UNAVAILABLE':checked.code,stepId:step.id});
    if(retain.includes(step.id))values.set(step.id,checked.value);
  }
  return values;
}

async function validateResumedResults(directory,state,adapter,plan){
  const requested=new Map(plan.steps.map(step=>[step.id,step]));
  const unavailable=new Set();
  const values=new Map();
  for(const step of state.steps){
    if(!successful.has(step.status))continue;
    const expected=requested.get(step.id);
    const checked=await resultInspection(directory,state,step,expected?.args);
    if(!checked.ok){
      step.delivery='unavailable';
      step.error='Checkpoint result missing, changed or unbound. Invalidate the affected read and reobserve. Do not retry an uncertain action.';
      step.errorCode=checked.code;
    }else{
      if(['BATCH_ARTIFACT_UNVERIFIED','BATCH_RESULT_UNVERIFIED'].includes(step.errorCode)){
        step.delivery='available';delete step.error;delete step.errorCode;
      }
      if(adapter.validateResume && (!adapter.needsStoredResult||adapter.needsStoredResult(step)))
        values.set(step,checked.value);
    }
    const blocked=step.dependsOn.filter(id=>unavailable.has(id));
    if(blocked.length)step.dependencyUnavailable=blocked;
    else delete step.dependencyUnavailable;
    if(!checked.ok||blocked.length||step.evidenceInvalidated)unavailable.add(step.id);
  }
  await adapter.validateResume?.(state,async step=>values.get(step));
}
function message(e) { return String(e?.message ?? e).slice(0,2000); }
const identifier=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(value);
function stepDiagnostic(record,phase,state,reason,partialAccepted) {
  if(identifier(state))record.stepDiagnostic={phase,state,...(identifier(reason)?{reason}:{}),...(typeof partialAccepted==='boolean'?{partialAccepted}:{})};
}

function conditionSample(sample){
  if(!sample||typeof sample!=='object')return undefined;
  const result={};
  for(const key of ['selected','textIncomplete','markerIncomplete']){
    const value=dataProperty066(sample,key);
    if(typeof value==='boolean')result[key]=value;
  }
  const count=dataProperty066(sample,'selectedCount');
  if(Number.isSafeInteger(count)&&count>=0)result.selectedCount=count;
  const marker=dataProperty066(sample,'marker');
  const markers={};
  for(const key of ['ready','empty','error','login','challenge','loading']){
    const value=dataProperty066(marker,key);
    if(typeof value==='boolean')markers[key]=value;
  }
  if(Object.keys(markers).length)result.marker=markers;
  const relation=dataProperty066(sample,'sourceRelation');
  if(['same-url-and-document','source-changed'].includes(relation))result.sourceRelation=relation;
  return Object.keys(result).length?result:undefined;
}
function retainCondition(record,phase,check){
  const observation=dataProperty066(check,'observation');
  const state=dataProperty066(observation,'state');
  if(dataProperty066(observation,'kind')!=='state'||!identifier(state))return;
  const receipt={state};
  const reason=dataProperty066(observation,'reason');
  if(identifier(reason))receipt.reason=reason;
  const sourceCheck=dataProperty066(check,'sourceCheck');
  if(['matched-policy','source-changed','unverified'].includes(sourceCheck))receipt.sourceCheck=sourceCheck;
  const timing=dataProperty066(observation,'observationTiming');
  const stage=dataProperty066(timing,'stage');
  if(dataProperty066(timing,'state')==='received-after-deadline'&&identifier(stage)){
    receipt.observationTiming={state:'received-after-deadline',stage};
    for(const key of ['elapsedMs','timeoutMs']){
      const duration=dataProperty066(timing,key);
      if(Number.isFinite(duration)&&duration>=0)receipt.observationTiming[key]=duration;
    }
  }
  for(const key of ['observed','lateObservation']){
    const sample=conditionSample(dataProperty066(observation,key));
    if(sample)receipt[key]=sample;
  }
  (record.conditionObservations??={})[phase]=receipt;
  return receipt.reason;
}

function preserveActionCommand(record,proof) {
  if(!['completed','command-completed'].includes(dataProperty066(proof,'dispatch')))return;
  record.dispatch='completed';
  const verification=dataProperty066(proof,'applicationVerification');
  if(['observed','not-checked','not-observed','transition-baseline-unknown'].includes(verification))
    record.applicationVerification=verification;
}

// A timed-out adapter call remains owned until its promise settles. Abort is cooperative.
async function invoke(fn, {signal,checkDeadline,onProgress}) {
  const controller=new AbortController();
  let reason=null;
  const check=()=>{
    const at=performance.now();
    reason ||= signal?.aborted?'cancelled':checkDeadline(at);
    if(reason&&!controller.signal.aborted)controller.abort();
    return at;
  };
  const progress=()=>{const at=check();if(!reason)onProgress(at);};
  signal?.addEventListener('abort',check,{once:true});
  const timer=setInterval(check,20);
  try{
    check();if(reason)return {reason,notInvoked:true};
    const value=await fn({signal:controller.signal,progress});
    check();return {value,reason};
  }catch(error){check();return {error,reason};}
  finally{clearInterval(timer);signal?.removeEventListener('abort',check);}
}
export async function runBatch(input, {adapter,directory,resume=false,signal} = {}) {
  const compiled=compileBatchPlan(input), plan=compiled.plan;
  if (!adapter || !plain(adapter.methods) || typeof adapter.execute !== 'function') throw new Error('adapter methods and execute required');
  for (const s of plan.steps) { if (!Object.hasOwn(adapter.methods,s.method) || adapter.methods[s.method] !== s.kind) throw new Error(`adapter method not allowed: ${s.method}`); if ((s.precondition || s.postcondition) && typeof adapter.check !== 'function') throw new Error('adapter.check required for conditions'); }
  if (resume && !directory) throw new Error('resume requires a directory');
  return withBatchLock(directory,'run',async()=>{
    let state;
    if (resume) {
      state=await readState(directory); if(state.version!==1 || typeof state.runId!=='string' || !/^[a-f0-9-]{36}$/.test(state.runId) || state.digest!==compiled.digest || state.source!==plan.source || !Array.isArray(state.steps) || state.steps.length!==plan.steps.length || state.steps.some((s,i)=>!s || s.id!==plan.steps[i].id || s.kind!==plan.steps[i].kind || s.method!==plan.steps[i].method || stable(s.dependsOn)!==stable(plan.steps[i].dependsOn||[]) || !['not-started','dispatched','command-returned','effect-confirmed','state-observed','completed','partial','failed','uncertain','skipped-dependency','cancelled','stopped-by-budget','paused'].includes(s.status) || (s.kind==='action' && ['completed','partial'].includes(s.status)) || (s.kind!=='action' && ['effect-confirmed','state-observed'].includes(s.status)) || (s.attempt!==undefined && (!Number.isSafeInteger(s.attempt) || s.attempt<1)))) throw new Error('checkpoint or plan identity mismatch');
      if(adapter.resultPolicy&&state.resultPolicy&&state.resultPolicy!==adapter.resultPolicy)
        throw Error('Incompatible checkpoint result policy');
      if(adapter.resultPolicy)state.resultPolicy=adapter.resultPolicy;
      await adapter.prepareValidation?.(state,true);
      await validateResumedResults(directory,state,adapter,plan);
    for(const s of state.steps) {
        if(s.kind==='action' && ['dispatched','command-returned'].includes(s.status)){
          s.status='uncertain';
          continue;
        }
        const retryable=batchRetryable(s)&&s.status!=='not-started';
      if(!retryable)continue;
        if(hasUnresolvedWorkflowCleanup(s)){
          const previous={status:s.status};
          for(const key of ['attempt',...attemptMetadata])if(Object.hasOwn(s,key))previous[key]=s[key];
          archiveAttempt(s,previous);
        }
        s.status='not-started';
        clearAttempt(s);
      }
    } else {
      if(directory) { try { await readState(directory); throw new Error('batch checkpoint already exists; use resume or a new directory'); } catch(e) { if(e.code!=='ENOENT') throw e; } }
      state={version:1,runId:randomUUID(),digest:compiled.digest,source:plan.source,preset:plan.preset,createdAt:new Date().toISOString(),status:'running',steps:plan.steps.map(s=>({id:s.id,kind:s.kind,method:s.method,dependsOn:s.dependsOn||[],status:'not-started'}))};
    }
    if(!resume){
      if(adapter.resultPolicy)state.resultPolicy=adapter.resultPolicy;
      await adapter.prepareValidation?.(state,false);
    }
    state.artifactLimit=plan.maxArtifactBytes??16*1024*1024;
    state.artifactBytes??=0;
    if (!Number.isSafeInteger(state.artifactBytes)||state.artifactBytes<0||state.artifactBytes>state.artifactLimit)throw Error('invalid artifact accounting');
    if(directory){
      let actual;
      try{actual=await artifactTotal(directory);}
      catch(e){
        state.artifactAccounting={state:'unverified',reason:'directory-inventory-unavailable'};
        state.status='stopped-by-budget';
        await save(directory,state);
        return state;
      }
      if(actual>state.artifactLimit){
        state.artifactAccounting={state:'over-budget',observedBytes:actual,limitBytes:state.artifactLimit};
        state.status='stopped-by-budget';
        await save(directory,state);
        return state;
      }
      state.artifactBytes=Math.max(state.artifactBytes,actual);
    }
    delete state.artifactAccounting;
    state.status='running';await save(directory,state);
    const start=performance.now(); let lastProgress=start; let stop=null; const setStop=reason=>{const priority={pause:1,budget:2,cancel:3};if((priority[reason]??0)>(priority[stop]??0))stop=reason;};
    let actionsPaused=false;
    const checkControls=async({terminal=false}={})=>{
      const {action,files}=await controls(directory,state.lastControl?.requests??[]);
      if(action){
        state.lastControl={action,requests:files,processedAt:new Date().toISOString(),
          disposition:terminal?'no-further-dispatch':'recorded-before-next-step'};
        await save(directory,state);
      }
      for(const file of files)await unlink(path.join(directory,file)).catch(e=>{if(e.code!=='ENOENT')throw e;});
      if(!terminal&&(action==='pause'||action==='cancel'))setStop(action);
    };
    const byId=new Map(state.steps.map(record=>[record.id,record]));
    for (let i=0;i<plan.steps.length;i++) {
      const step=plan.steps[i], record=state.steps[i];
      if (record.status!=='not-started') continue;
      await checkControls();
      if(signal?.aborted) setStop('cancel');
      const now=performance.now(); if(plan.timeoutMs && now-start>=plan.timeoutMs) setStop('budget');
      if(plan.idleTimeoutMs && now-lastProgress>=plan.idleTimeoutMs) setStop('budget');
      if(stop) { record.status=stop==='cancel'?'cancelled':stop==='budget'?'stopped-by-budget':'not-started'; continue; }
      if((step.dependsOn||[]).some(id=>!satisfiesDependency(byId.get(id),step.requiresEvidence?.[id]))) { record.status='skipped-dependency'; await save(directory,state); continue; }
      if(step.kind==='action'&&actionsPaused){
        record.status='paused';
        record.error='a previous admission paused further actions';
        record.pauseScope='actions';
        record.dispatch='not-attempted';
        await save(directory,state);
        continue;
      }
      if(step.kind==='action' && state.steps.slice(0,i).some(x=>x.kind==='action' && ['uncertain','dispatched','command-returned'].includes(x.status))) { record.status='skipped-dependency'; record.error='earlier action outcome uncertain'; await save(directory,state); continue; }
      delete record.stepDiagnostic;
      const stepStart=performance.now();
      let stepProgress=stepStart;
      const checkDeadline=at=>{
        if(plan.timeoutMs&&at-start>=plan.timeoutMs)return 'run-budget';
        if(step.timeoutMs&&at-stepStart>=step.timeoutMs)return 'step-timeout';
        if((plan.idleTimeoutMs&&at-lastProgress>=plan.idleTimeoutMs)||(step.idleTimeoutMs&&at-stepProgress>=step.idleTimeoutMs))return 'idle-timeout';
        return null;
      };
      const runCall=async fn=>{
        const result=await invoke(fn,{signal,checkDeadline,onProgress:at=>{stepProgress=at;lastProgress=at;}});
        if(result.reason==='cancelled')setStop('cancel');
        if(result.reason==='run-budget')setStop('budget');
        return result;
      };
      if(adapter.beforeStep) {
        const r=await runCall(ctx=>adapter.beforeStep(step,ctx));
        if(r.reason || r.error || (r.value!==true&&r.value?.ready!==true)){
          record.status=r.reason==='cancelled'?'cancelled':r.value?.pause?'paused':'failed';
          if(record.status==='paused'){
            actionsPaused=true;
            record.pauseScope='actions';
            if(r.value?.reason==='foreground-unavailable')record.pauseReason='foreground-unavailable';
            if(step.kind==='action')record.dispatch='not-attempted';
          }
          record.error=r.reason || (r.error ? message(r.error) : String(r.value?.reason || 'admission denied').slice(0,2000));
          await save(directory,state);
          continue;
        }
      }
      if (step.timeoutMs && performance.now()-stepStart>=step.timeoutMs) { record.status='failed'; record.error='step-timeout'; await save(directory,state); continue; }
      if(step.precondition) {
        const r=await runCall(ctx=>adapter.check(step.precondition,{...ctx,step,phase:'precondition'}));
        const observationReason=retainCondition(record,'precondition',r.value);
        if(r.reason || r.error || (r.value!==true&&r.value?.ready!==true)){
          record.status=r.reason==='cancelled'?'cancelled':r.value?.pause?'paused':'failed';
          if(record.status==='paused'){
            actionsPaused=true;
            record.pauseScope='actions';
            if(step.kind==='action')record.dispatch='not-attempted';
          }
          record.error=r.reason || (r.error ? message(r.error) : String(r.value?.reason || 'precondition not satisfied').slice(0,2000));
          stepDiagnostic(record,'precondition',r.reason??dataProperty066(r.value,'reason'),observationReason);
          await save(directory,state);
          continue;
        }
      }
      await checkControls();
      if(stop){record.status=stop==='cancel'?'cancelled':'not-started';await save(directory,state);continue;}
      if (signal?.aborted) { record.status='cancelled'; setStop('cancel'); await save(directory,state); continue; }
      if ((plan.timeoutMs && performance.now()-start>=plan.timeoutMs) || (plan.idleTimeoutMs && performance.now()-lastProgress>=plan.idleTimeoutMs)) { record.status='stopped-by-budget'; setStop('budget'); await save(directory,state); continue; }
      if (step.timeoutMs && performance.now()-stepStart>=step.timeoutMs) { record.status='failed'; record.error='step-timeout'; await save(directory,state); continue; }
      delete record.error; delete record.errorCode; delete record.actionEvidence; delete record.readFailure; delete record.limitFailure; delete record.timedFailure;
      delete record.bodyWithheld; delete record.diagnosticsCleanup;
      delete record.readRecovery; delete record.actionFailure; delete record.resultCompleteness;
      delete record.dispatch; delete record.applicationVerification; delete record.stepPostcondition;
      record.attempt=(record.attempt || 0)+1; const operationId='batch-'+digest([state.runId,step.id,record.attempt]).slice(0,48);
      record.operationId=operationId; record.status='dispatched'; record.dispatchedAt=new Date().toISOString(); if(step.kind==='action') await save(directory,state);
      const r=await runCall(ctx=>adapter.execute(step,{...ctx,attempt:record.attempt,runId:state.runId,operationId}));
      if(!r.reason&&!r.error&&state.resultPolicy==='browser-v1'&&step.kind==='action'){
        const bytes=encodeResult(r.value);
        if(bytes===null||!browserActionResultShape(step.method,JSON.parse(bytes),step.args,operationId)){
          delete r.value;
          r.error=Object.assign(Error('Missing or inconsistent command receipt. Reconcile this action before continuing.'),{
            code:'BATCH_RESULT_UNVERIFIED',effectUnknown:true});
        }
      }
      if(adapter.releaseStepFocus){
        try{
          const receipt=await adapter.releaseStepFocus();
          if(receipt)record.focusCleanup=receipt;
        }catch(error){
          record.focusCleanup=unverifiedFocusRelease(undefined,error);
        }
      }
      if(r.reason || r.error) {
        const notAttempted=r.notInvoked||r.error?.dispatch==='not-attempted'&&r.error?.effectUnknown!==true;
        const pauseActions=notAttempted&&dataProperty066(r.error,'pauseActions')===true;
        record.status=pauseActions?'paused':step.kind==='action'?(notAttempted?'paused':'uncertain'):'failed';
        if(record.status==='paused')record.pauseScope=pauseActions?'actions':'step';
        if(pauseActions)actionsPaused=true;
        if((step.kind==='action'||pauseActions)&&notAttempted)delete record.dispatchedAt;
        if(step.kind==='action'){
          if(notAttempted) record.dispatch='not-attempted';
          else preserveActionCommand(record,r.value??r.error);
          const actionFailure=record.status==='uncertain'&&workflowActionFailure076(dataProperty066(r.error,'actionFailure'));
          if(actionFailure){
            record.actionFailure=actionFailure;
            record.dispatch='attempted-effect-unknown';
          }
          if(record.dispatch==='completed'&&step.postcondition)record.stepPostcondition='not-checked';
          const verification=projectOperationVerification(dataProperty066(r.error,'operationVerification'));
          if(verification)record.operationVerification=verification;
        }
        record.error=r.reason || message(r.error);
        if(typeof r.error?.code==='string'&&/^[A-Z0-9_]{1,96}$/.test(r.error.code))record.errorCode=r.error.code;
        if(record.errorCode==='BATCH_OFFER_INVALIDATION_REQUIRED'){
          const observation=dataProperty066(r.error,'offerRecheck'),reason=dataProperty066(observation,'reason');
          if(['stored-unverified','current-unverified','offer-changed'].includes(reason)){
            stepDiagnostic(record,'offer',reason==='offer-changed'?'changed':'needs-evidence',reason);
            Object.assign(record.stepDiagnostic,projectOfferBlockers(dataProperty066(observation,'blockers'),dataProperty066(observation,'sourceLimits')));
          }
        }
        if(step.kind==='read'&&record.errorCode==='READ_OPERATION_FAILED'){
          const failure=dataProperty066(r.error,'readFailure');
          try{
            if(dataProperty066(failure,'phase')==='read-operation')
              record.readFailure=JSON.parse(stringifyData066(failure,{maxBytes:8192,maxNodes:64,phase:'artifact'}));
          }catch{/* Keep the primary error if a custom adapter supplies an invalid projection. */}
        }
        if(step.kind==='read'&&record.errorCode==='DATA_LIMIT_EXCEEDED'){
          const limitFailure=readLimitReceipt076(dataProperty066(r.error,'limitFailure'));
          if(limitFailure)record.limitFailure=limitFailure;
        }
        const setupCleanup=projectDiagnosticsCleanup(dataProperty066(r.error,'diagnosticsCleanup'));
        if(setupCleanup)record.diagnosticsCleanup=setupCleanup;
        if(step.kind==='wait')stepDiagnostic(record,'wait',r.reason??dataProperty066(r.error,'waitState'),dataProperty066(r.error,'waitReason'));
        if(step.method==='fillForm'){
          stepDiagnostic(record,'form',dataProperty066(r.error,'formState'),dataProperty066(r.error,'formReason'));
          const fieldOperationId=dataProperty066(r.error,'operationId');
          if(record.stepDiagnostic?.phase==='form'&&typeof fieldOperationId==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(fieldOperationId))
            record.stepDiagnostic.fieldOperationId=fieldOperationId;
        }
        const retained=r.value!==undefined?r.value:dataProperty066(r.error,'failureReceipt');
        if(retained!==undefined)await retainStepResult(record,retained,state,plan,directory);
        await save(directory,state);
        continue;
      }
      record.status='command-returned';
      const diagnostic=dataProperty066(r.value,'stepDiagnostic');
      if(step.kind==='read'&&dataProperty066(diagnostic,'phase')==='readiness'){
        stepDiagnostic(record,'readiness',dataProperty066(diagnostic,'state'),dataProperty066(diagnostic,'reason'),dataProperty066(diagnostic,'partialAccepted'));
        if(record.stepDiagnostic)Object.assign(record.stepDiagnostic,projectReadinessAccessCandidate(dataProperty066(diagnostic,'accessCandidate')),
          projectReadinessStatusText(dataProperty066(diagnostic,'verificationStatusText')));
        const timing=dataProperty066(diagnostic,'observationTiming');
        if(record.stepDiagnostic&&['within-call-deadline','received-after-call-deadline','received-after-total-deadline'].includes(timing))
          record.stepDiagnostic.observationTiming=timing;
      }
      if(step.kind==='read'&&step.method==='readProductOffer'&&dataProperty066(diagnostic,'phase')==='offer'){
        stepDiagnostic(record,'offer',dataProperty066(diagnostic,'state'),dataProperty066(diagnostic,'reason'));
        if(record.stepDiagnostic)Object.assign(record.stepDiagnostic,projectOfferBlockers(dataProperty066(diagnostic,'blockers'),dataProperty066(diagnostic,'sourceLimits')));
      }
      const bodyWithheld=dataProperty066(r.value,'bodyWithheld')==='source-not-verified';
      if(step.kind==='read'&&bodyWithheld)record.bodyWithheld='source-not-verified';
      if(step.kind==='read'&&!bodyWithheld){
        const readRecovery=workflowReadRecovery076(dataProperty066(r.value,'readRecovery'));
        if(readRecovery)record.readRecovery=readRecovery;
        const resultCompleteness=workflowResultCompleteness076(dataProperty066(r.value,'resultCompleteness'));
        if(resultCompleteness&&dataProperty066(r.value,'batchIncomplete')===false)
          record.resultCompleteness=resultCompleteness;
      }
      if(step.kind==='read'&&['delayedRead','timedObservations','runTimedCommands'].includes(step.method)){
        const temporal=dataProperty066(r.value,'kind')==='temporal084'?r.value:dataProperty066(r.value,'result');
        const failure=bodyWithheld?timedFailureReceipt076(dataProperty066(r.value,'timedFailure')):findTimedFailure076(temporal);
        if(failure)record.timedFailure=failure;
      }
      await retainStepResult(record,r.value,state,plan,directory);
      const evidence=dataProperty066(r.value,'actionEvidence');
      if(step.kind==='action'){
        if(evidence)record.actionEvidence={stateObserved:dataProperty066(evidence,'stateObserved')===true,transitionObserved:dataProperty066(evidence,'transitionObserved')===true};
        preserveActionCommand(record,r.value);
        if(step.postcondition)record.stepPostcondition='not-checked';
      }
      if(step.kind==='action') await save(directory,state);
      if(step.kind!=='action' && (record.delivery==='unavailable' || r.value?.batchIncomplete===true)) { record.status='partial'; record.error=record.delivery==='unavailable'?'result unavailable':'incomplete result'; await save(directory,state); continue; }
      if(step.postcondition) {
        const c=await runCall(ctx=>adapter.check(step.postcondition,{...ctx,step,phase:'postcondition',result:r.value}));
        const observationReason=retainCondition(record,'postcondition',c.value);
        const verified=!c.reason&&!c.error&&(c.value===true||c.value?.ready===true);
        if(step.kind==='action'&&!c.notInvoked)record.stepPostcondition=verified?'observed':'not-observed';
        if(!verified){
          record.status=step.kind==='action'?'uncertain':'failed';
          record.error=c.reason || (c.error ? message(c.error) : 'postcondition not satisfied');
          stepDiagnostic(record,'postcondition',c.reason??dataProperty066(c.value,'reason'),observationReason);
          await save(directory,state);
          continue;
        }
      }
      else if(step.kind==='action' && r.value?.effectConfirmed !== true && !record.actionEvidence?.stateObserved) { record.status='uncertain'; record.error='action returned without effect or state confirmation'; await save(directory,state); continue; }
      if(step.kind==='action'&&step.postcondition)record.actionEvidence={...record.actionEvidence,stateObserved:true};
      record.status=step.kind!=='action'?'completed':record.actionEvidence?.stateObserved&&!record.actionEvidence?.transitionObserved?'state-observed':'effect-confirmed';
      if(directory)record.completionProof=bindCompletion(state,record);
      record.completedAt=new Date().toISOString(); lastProgress=performance.now(); await save(directory,state);
    }
    state.status=stop==='pause'?'paused':stop==='cancel'?'cancelled':stop==='budget'?'stopped-by-budget':state.steps.some(s=>s.status==='uncertain' || s.evidenceInvalidated)?'uncertain':state.steps.some(s=>s.status==='paused')?'paused':state.steps.some(s=>!successful.has(s.status) || unavailableResult(s))?'partial':'completed';
    await save(directory,state);
    await checkControls({terminal:true});
    return state;
  });
}
