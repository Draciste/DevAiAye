import {mkdir,open,lstat,unlink,link,rmdir,readdir} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {hostname} from 'node:os';
import {readBoundedJSON} from './bounded-json.mjs';
import {atomicReplace} from './atomic-replace.mjs';

const sessionKinds=['cli','transport','environment','attach','claims','tab-lifecycle'];
const operationIdOK=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id);
const recipeOwnerFile='owner.json';
const recipeLinkFallback=new Set(['ENOTSUP','EOPNOTSUPP','ENOSYS','EXDEV','EINVAL','EPERM','EACCES','EMLINK','EISDIR']);
const sameNode=(a,b)=>a.dev===b.dev&&a.ino===b.ino;
const sameStamp=(a,b)=>sameNode(a,b)&&a.size===b.size&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs;

function recipeBusy(file){
 return Object.assign(Error('Recipe busy. Use recipe lock-status to inspect the owner and recipe status to verify the current revision.'),{code:'RECIPE_BUSY',dispatch:'not-attempted',effectUnknown:false,lock:file});
}

async function publishRecipeDirectory(file,tmp){
 // mkdir competes with both hard-link publication and old directory-only writers.
 try{await mkdir(file,{mode:0o700});}catch(e){if(e.code==='EEXIST')throw recipeBusy(file);throw e;}
 const stat=await lstat(file),ownerFile=path.join(file,recipeOwnerFile);
 try{await atomicReplace(tmp,ownerFile);}
 catch(e){
  const current=await lstat(file).catch(()=>null);
  if(current?.isDirectory()&&sameNode(stat,current))await rmdir(file).catch(()=>{});
  throw e;
 }
 return {stat,ownerStat:await lstat(ownerFile)};
}

async function removeOwnedFlight(file,observed){
 if(!observed.directory){await unlink(file);return;}
 const entries=await readdir(file);
 if(entries.length!==1||entries[0]!==recipeOwnerFile)throw Object.assign(Error('Recipe directory lock contains unexpected entries'),{code:'RECIPE_LOCK_CHANGED'});
 // Retire the complete directory in one rename. A failed rename leaves the
 // owner readable, and a failed cleanup after the rename cannot block writers.
 const retired=file+'.released-'+randomUUID();
 await atomicReplace(file,retired);
 try{
  await unlink(path.join(retired,recipeOwnerFile));
  await rmdir(retired);
 }catch(e){
  return {state:'released-cleanup-incomplete',code:e.code??'RECIPE_LOCK_CLEANUP_FAILED',path:retired};
 }
}

function lockPath(directory,kind,operationId){
 if(kind==='operation'||kind==='effect'||kind==='recipe'){
  if(!operationIdOK(operationId))throw Error('Exact operation ID required');
  const suffix={effect:'.effect.lock',operation:'.json.lock',recipe:'.lock'}[kind];
  return path.join(directory,operationId+suffix);
 }
 if(!sessionKinds.includes(kind))throw Error('Invalid session flight kind');
 // The attach lock has this filename in existing installations.
 return path.join(directory,(kind==='attach'?'cli':kind)+'-flight.json');
}
const recoveryPath=file=>file+'.recovery';

export async function inspectRecipeRecoveryMarker(directory,operationId){
 const marker=path.resolve(recoveryPath(lockPath(directory,'recipe',operationId)));
 let stat;
 try{stat=await lstat(marker);}
 catch(e){return e.code==='ENOENT'?null:{state:'unverified',path:marker,code:e.code??'RECOVERY_MARKER_UNAVAILABLE'};}
 try{
  if(!stat.isFile())throw Error('Recovery marker is not a regular file');
  const record=await readBoundedJSON(marker,{maxBytes:4096});
  if(!sameStamp(stat,await lstat(marker))||!Number.isSafeInteger(record?.pid)||record.pid<1||
    typeof record.at!=='string'||record.at.length>64||!Number.isFinite(Date.parse(record.at)))throw Error('Recovery marker identity unavailable');
  const state=record.hostname===hostname()?'local-record-not-live-verified':typeof record.hostname==='string'?'foreign-host-record':'host-unverified';
  return {state,path:marker,pid:record.pid,startedAt:record.at};
 }catch(e){
  return {state:'unverified',path:marker,code:e.code??'RECOVERY_MARKER_UNAVAILABLE'};
 }
}

// Publish a complete record in one step where hard links are supported.
// The recipe-only fallback holds the same path while publishing the owner.
export async function acquireSessionFlight(directory,kind='transport',operationId){
 const file=lockPath(directory,kind,operationId);
 await mkdir(path.dirname(file),{recursive:true,mode:0o700});
 const token=randomUUID(),tmp=file+'.'+token+'.tmp';
 const record={kind,pid:process.pid,token,startedAt:new Date().toISOString(),...(operationId===undefined?{}:{operationId}),...(kind==='recipe'?{hostname:hostname()}:{})};
 const handle=await open(tmp,'wx',0o600);
 let original,recipeDirectory;
 try{
  try{
   await handle.writeFile(JSON.stringify(record));
   original=await handle.stat();
  }finally{await handle.close();}
  try{await link(tmp,file);}catch(e){
   if(kind==='recipe'&&e.code==='EEXIST')throw recipeBusy(file);
   if(kind==='recipe'&&recipeLinkFallback.has(e.code))recipeDirectory=await publishRecipeDirectory(file,tmp);
   else if(e.code==='EEXIST'&&kind!=='operation')throw Object.assign(Error('Session already has a caller in flight; reconcile before replaying an uncertain operation'),{code:'SESSION_BUSY',dispatch:'not-attempted',effectUnknown:false,lock:file});
   else throw e;
  }
 }finally{await unlink(tmp).catch(()=>{});}
 return {file,async release(){
  const latest=await readFlight(file,kind,operationId);
  const sameDirectory=Boolean(recipeDirectory)===latest.directory&&(!recipeDirectory||sameNode(recipeDirectory.stat,latest.stat));
  if(latest.record.token!==token||!sameNode(latest.ownerStat,recipeDirectory?.ownerStat??original)||!sameDirectory)throw Object.assign(Error('Session flight record changed; replacement preserved'),{code:kind==='recipe'?'RECIPE_LOCK_CHANGED':'SESSION_LOCK_CHANGED'});
  return removeOwnedFlight(file,latest);
 }};
}

async function readFlight(file,kind,operationId){
 const stat=await lstat(file);
 const directory=kind==='recipe'&&stat.isDirectory();
 const ownerFile=directory?path.join(file,recipeOwnerFile):file;
 let ownerStat,record;
 try{
  ownerStat=directory?await lstat(ownerFile):stat;
  if(!ownerStat.isFile())throw Error('Nonregular flight record');
  record=await readBoundedJSON(ownerFile,{maxBytes:4096});
 }catch(e){if(directory&&e.code==='ENOENT')throw Error('Recipe directory lock owner unavailable');throw e;}
 if(!record || (record.kind!==kind && !(kind==='attach'&&record.kind==='cli')) || !Number.isSafeInteger(record.pid)|| record.pid<1||typeof record.token!=='string'||!record.token||record.token.length>128||record.operationId!==operationId)throw Error('Flight identity unavailable');
 if(kind==='recipe'){
  if(typeof record.hostname!=='string'||!record.hostname||record.hostname.length>255||typeof record.startedAt!=='string'||!Number.isFinite(Date.parse(record.startedAt)))throw Error('Recipe lock owner unavailable');
  const after=await lstat(file),ownerAfter=directory?await lstat(ownerFile):after;
  if(!sameStamp(after,stat)||!ownerAfter.isFile()||!sameStamp(ownerAfter,ownerStat))throw Error('Recipe lock changed during inspection');
 }
 return {stat,record,directory,ownerStat};
}

export async function inspectSessionFlight(directory,kind,operationId){
 const file=lockPath(directory,kind,operationId);
 try{
  const {record}=await readFlight(file,kind,operationId);
  if(kind==='recipe')return {kind,id:operationId,pid:record.pid,token:record.token,startedAt:record.startedAt,
   state:record.hostname===hostname()?'local-record-not-live-verified':'foreign-host-record'};
  return {kind,pid:record.pid,token:record.token,startedAt:record.startedAt,state:'local-record-not-live-verified',...(operationId===undefined?{}:{operationId}),recovery:'Session unlock requires the exact kind, token and operation ID where applicable, plus an absent owner PID.'};
 }catch(e){
  if(e.code==='ENOENT')return null;
  return {kind,state:'owner-unverified',...(operationId===undefined?{}:{operationId}),recovery:'An ownerless, unreadable or malformed lock cannot be unlocked automatically.'};
 }
}

export async function reconcileSessionFlight(directory,{kind,token,operationId}={}){
 if(typeof token!=='string'||!token||token.length>128||(!['operation','effect','recipe'].includes(kind)&&operationId!==undefined))throw Error('Explicit flight kind and token required');
 const file=lockPath(directory,kind,operationId),before=await readFlight(file,kind,operationId);
 if(before.record.token!==token)throw Error('Flight identity mismatch');
 if(kind==='recipe'&&before.record.hostname!==hostname())return {state:'foreign-host-record',removed:false};
 try{process.kill(before.record.pid,0);return {state:'owner-process-present',removed:false,meaning:'No PID reuse or original caller identity proof; record retained.'};}catch(e){if(e.code!=='ESRCH')return {state:'owner-status-unknown',removed:false};}
 return withLockRecovery(file,async()=>{
 const after=await readFlight(file,kind,operationId);
 if(after.record.token!==token||!sameNode(after.stat,before.stat)||after.stat.size!==before.stat.size||after.stat.mtimeMs!==before.stat.mtimeMs||
    kind==='recipe'&&(after.directory!==before.directory||!sameStamp(after.ownerStat,before.ownerStat)||after.record.hostname!==before.record.hostname||after.record.pid!==before.record.pid||after.record.startedAt!==before.record.startedAt))throw Error('Flight changed during reconciliation');
 const lockCleanup=await removeOwnedFlight(file,after);
 if(kind==='recipe')return {state:'dead-owner-record-removed',removed:true,id:operationId,...(lockCleanup?{lockCleanup}:{})};
 return {state:'dead-owner-record-removed',removed:true,browserEffects:'not-checked',meaning:'Bookkeeping only; reconcile operation journal and actual browser effects before any replay.'};
 },{preserveOutcome:kind==='recipe'});
}

// Serialize the compare-and-remove section of cooperating recovery clients.
// New owners can link only once the original path is absent; the losing
// recovery client never unlinks a replacement. A stranded recovery marker
// requires inspection rather than time-based removal.
export async function withLockRecovery(file,work,{preserveOutcome=false}={}){
 const marker=recoveryPath(file);
 let handle;
 try{handle=await open(marker,'wx',0o600);}
 catch(e){if(e.code==='EEXIST')throw Object.assign(Error('Lock recovery already active or needs review'),{code:'RECOVERY_BUSY',dispatch:'not-attempted',effectUnknown:false,...(preserveOutcome?{lock:path.resolve(marker)}:{})});throw e;}
 const owner=JSON.stringify({pid:process.pid,at:new Date().toISOString(),...(preserveOutcome?{hostname:hostname()}:{})});
 if(!preserveOutcome){
  try{await handle.writeFile(owner);return await work();}
  finally{await handle.close();await unlink(marker);}
 }
 let result,primaryError,failed=false,closeCode,unlinkCode;
 try{
  await handle.writeFile(owner);
  result=await work();
 }catch(e){primaryError=e;failed=true;}
 try{await handle.close();}catch(e){closeCode=e.code??'RECOVERY_MARKER_CLOSE_FAILED';}
 try{await unlink(marker);}catch(e){if(e.code!=='ENOENT')unlinkCode=e.code??'RECOVERY_MARKER_UNLINK_FAILED';}
 const recoveryCleanup=closeCode||unlinkCode?{
  state:'cleanup-unconfirmed',path:path.resolve(marker),marker:unlinkCode?'removal-unconfirmed':'removed',
  ...(closeCode?{closeCode}:{}),...(unlinkCode?{unlinkCode}:{})
 }:null;
 if(failed){
  if(recoveryCleanup&&primaryError instanceof Error)primaryError.recoveryCleanup=recoveryCleanup;
  throw primaryError;
 }
 return recoveryCleanup?{...result,recoveryCleanup}:result;
}
