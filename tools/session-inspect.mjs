import {open,opendir,lstat} from 'node:fs/promises';
import path from 'node:path';
import {sessionPaths} from './platform-paths.mjs';
import {readOperation} from './operation-journal.mjs';
import {inspectSessionFlight,reconcileSessionFlight} from './session-flight.mjs';
import {inspectAttachFlight,reconcileAttachFlight} from './attach-collision.mjs';

// Local recovery inventory only: no attach, browser calls, replay, lock removal,
// or scan of other sessions. Files remain advisory data, never authority.
async function boundedJSON(file,maxBytes=262144){
 const s=await lstat(file);if(!s.isFile()||s.isSymbolicLink())throw new Error('Nonregular recovery file');
 const f=await open(file,'r');try{
  const buffer=Buffer.alloc(maxBytes+1);let used=0;
  while(used<buffer.length){const r=await f.read(buffer,used,buffer.length-used,null);if(!r.bytesRead)break;used+=r.bytesRead;}
  if(used>maxBytes)throw new Error('Recovery file exceeds budget');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,used)));
 }finally{await f.close();}
}
async function creationEvidence(dir,attachment){
 const items=[],scope=attachment?.pageBinding??attachment?.connectionDocument;
 let visited=0,unreadable=0,truncated=false;
 try{
  for await(const entry of await opendir(dir)){
   if(++visited>2048){truncated=true;break;}
   const m=/^open-([a-zA-Z0-9_-]{1,96})\.json$/.exec(entry.name);
   if(!m)continue;
   if(items.length>=128){truncated=true;break;}
   try{
    if(!entry.isFile())throw Error();
    const r=await boundedJSON(path.join(dir,entry.name),8192);
    if(!r||r.id!==m[1]||typeof r.connectionDocument!=='string'||!r.connectionDocument)throw Error();
    if(scope&&scope!==r.connectionDocument)continue;
    const valid=id=>Number.isSafeInteger(id)&&id>=0;
    const ref=r.reconciliationReference;
    const recorded=ref&&ref.tabId===r.tabId&&ref.creationId===r.id&&ref.historical===true;
    const paired=valid(r.pairedNativeTabId)&&(!ref||recorded&&ref.pairedNativeTabId===r.pairedNativeTabId);
    items.push({creationId:r.id,...(valid(r.tabId)?{tabId:r.tabId}:{}),
     ...(paired?{pairedNativeTabId:r.pairedNativeTabId}:{}),
     ...(r.providerCloseDispatch==='not-dispatched-page-already-closed'?{providerCloseDispatch:'skipped'}:{}),
     ...(recorded&&ref.childEvents?.withoutRemoval>0?{children:'check-independently'}:{}),
     closure:r.closureVerification==='absent-observed'&&(paired&&r.closureBasis==='paired-tab-witness'||!attachment?.pageBinding&&scope)?'absent-observed':
      r.closureVerification==='page-closure-observed'?'page-closure-observed':'unverified'});
   }catch{unreadable++;}
  }
 }catch{unreadable++;}
 return {items,truncated,unreadable,connection:scope?'matched-local-attachment':'unverified',historical:true,authority:'none',
  next:'Compare the original tab and same-profile native inventory. Never select or close by URL, title or a historical ID.'};
}

export async function inspectSession({root,session,stateRoot,env=process.env,maxOperations=50}={}){
 if(typeof root!=='string'||typeof session!=='string'||!/^[a-zA-Z0-9_-]{1,96}$/.test(session)||!Number.isSafeInteger(maxOperations)||maxOperations<1||maxOperations>1000)throw new Error('Invalid session inspection scope/budget');
 const paths=sessionPaths({root,session,stateRoot,env}),{dir,cwd}=paths,issues=[];
 const flights=[];
 let attachLockCoverage='inspected';
 try{
  const lock=await inspectAttachFlight({root,cwd,session,env});
  if(lock)flights.push(lock);
 }catch{attachLockCoverage='unavailable';}
 try{const s=await lstat(dir);if(!s.isDirectory()||s.isSymbolicLink())throw new Error('Nonregular session directory');}catch(e){if(e.code==='ENOENT')return {session,state:flights.length||attachLockCoverage==='unavailable'?'partial':'absent',browserChecked:false,operations:[],claims:[],flights,coverage:{claimsAvailable:0,claimsValid:0,claimsReturned:0,claimsInvalid:0,claimsTruncated:false,claimsInventory:'absent',operationsAvailable:0,operationsRead:0,operationsReturned:0,operationsTruncated:false,attachLock:attachLockCoverage,operationLocksAvailable:0,operationLocksTruncated:false,truncated:false},meaning:'No local session directory; the attach registry lock inventory is separate. No browser command or replay was run.'};throw e;}
 const inventories=new Map();async function optional(name){try{const value=await boundedJSON(path.join(dir,name));inventories.set(name,'read');return value;}catch(e){inventories.set(name,e.code==='ENOENT'?'absent':'unavailable');if(e.code!=='ENOENT')issues.push({file:name,state:'unverified',reason:'Unreadable, malformed or over-budget local evidence'});return null;}}
 const leases=await optional('claims.json'),last=await optional('last-open.json'),attachment=await optional('attachment.json');
 for(const kind of ['cli','transport','environment','claims','tab-lifecycle']){
  const lock=await inspectSessionFlight(dir,kind);
  if(lock)flights.push(lock);
 }
 const validClaims=Array.isArray(leases)?leases.filter(l=>Number.isSafeInteger(l?.tabId)&&l.tabId>=0):[];
 const claims=validClaims.slice(0,128).map(l=>({tabId:l.tabId,owned:l.owned===true,connectionDocument:l.connectionDocument,creationId:l.creationId}));
 const environment=[];
 for(const claim of claims.filter(value=>value.owned)){
  const marker=await optional('input-env-'+claim.tabId+'.json');
  if(marker?.status!=='restored'&&typeof marker?.generation==='string'){
   environment.push({tabId:claim.tabId,generation:marker.generation,applied:marker.handle?.applied??null,uncertainSetting:marker.handle?.uncertainSetting??null,recovery:marker.handle?'stored-scope':'legacy-handle-required'});
  }
 }
 const claimsCoverage={claimsAvailable:Array.isArray(leases)?leases.length:inventories.get('claims.json')==='absent'?0:null,claimsValid:validClaims.length,claimsReturned:claims.length,claimsInvalid:Array.isArray(leases)?leases.length-validClaims.length:0,claimsTruncated:validClaims.length>claims.length,claimsInventory:Array.isArray(leases)?'read':inventories.get('claims.json')==='read'?'invalid':inventories.get('claims.json')};
 if(claimsCoverage.claimsTruncated||claimsCoverage.claimsInvalid)issues.push({file:'claims.json',state:'partial',reason:'Claim inventory contains omitted or invalid entries',invalid:claimsCoverage.claimsInvalid,truncated:claimsCoverage.claimsTruncated});
 if(claimsCoverage.claimsInventory==='invalid')issues.push({file:'claims.json',state:'unverified',reason:'Expected lease array'});
 const creations=await creationEvidence(dir,attachment);
 if(creations.truncated||creations.unreadable)issues.push({kind:'creation-evidence',state:'partial'});
 const entries=[];let inventoryTruncated=false;
 const operationDir=path.join(dir,'operations');
 try{const s=await lstat(operationDir);if(!s.isDirectory()||s.isSymbolicLink())throw new Error('Nonregular operation directory');
  for await(const entry of await opendir(operationDir)){
   if(entries.length>=Math.max(1000,maxOperations*8)){inventoryTruncated=true;break;}
   entries.push(entry);
  }
 }catch(e){if(e.code!=='ENOENT')issues.push({file:'operations',state:'unverified',reason:'Unavailable operation inventory'});}
 if(inventoryTruncated)issues.push({file:'operations',state:'partial',reason:'Enumeration budget reached; reported counts are lower bounds'});
 const operationLocks=entries.map(e=>/^([a-zA-Z0-9_-]{1,128})\.(json|effect)\.lock$/.exec(e.name)).filter(Boolean).sort((a,b)=>a[0].localeCompare(b[0]));
 for(const [,id,type] of operationLocks.slice(0,maxOperations)){
  const lock=await inspectSessionFlight(operationDir,type==='effect'?'effect':'operation',id);
  if(lock)flights.push(lock);
 }
 const operationLocksTruncated=inventoryTruncated||operationLocks.length>maxOperations;
 for(const lock of flights)if(lock.state==='owner-unverified')issues.push({kind:lock.kind,operationId:lock.operationId,state:'unverified',reason:lock.recovery});
 const names=entries.filter(e=>e.isFile()&&/^[a-zA-Z0-9_-]{1,128}\.json$/.test(e.name)).map(e=>e.name).sort(),operations=[];
 for(const name of names.slice(0,maxOperations)){
  let op;
  try{if(!(await lstat(path.join(operationDir,name))).isFile())throw Error('Nonregular recovery file');op=await readOperation(operationDir,name.slice(0,-5));if(op.identity.session!==session)throw Error('Session mismatch');}catch{issues.push({file:name,state:'unverified',reason:'Invalid operation record or session mismatch'});continue;}
  operations.push({id:op.id,state:op.state,tab:op.identity.tab,revision:op.revision,updatedAt:op.updatedAt,next:op.state==='dispatched'||op.state==='unknown'?'Reconcile actual effects before any retry.':op.state==='prepared'?'Inspect preparation and actual effects; inspection does not authorize replay.':'No automatic action.'});
 }
 const operationsTruncated=inventoryTruncated||names.length>maxOperations;
 return {session,state:issues.length||operationLocksTruncated||operationsTruncated||attachLockCoverage==='unavailable'||attachment?.detachment?.complete===false?'partial':'inspected',browserChecked:false,claims,creations,environment,operations,flights,coverage:{...claimsCoverage,operationsAvailable:names.length,operationsRead:Math.min(names.length,maxOperations),operationsReturned:operations.length,operationsTruncated,inventoryTruncated,attachLock:attachLockCoverage,operationLocksAvailable:operationLocks.length,operationLocksTruncated,truncated:creations.truncated||!!creations.unreadable||operationsTruncated||claimsCoverage.claimsTruncated||operationLocksTruncated,checkpoints:'Not searched; use the task-owned checkpoint path.',observers:'Local files do not establish live watch availability or TTL.'},lastOpen:last?{id:last.id,tabId:last.tabId,state:last.state}:null,attachment:attachment?{state:attachment.state,phase:attachment.phase,updatedAt:attachment.updatedAt,detachment:attachment.detachment??null}:null,issues,meaning:'Local advisory evidence only; connection generation, live targets and effects are not verified. No actions replayed, locks removed or files changed.'};
}

export async function unlockSession({root,session,stateRoot,env=process.env},options={}){
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(key=>!['kind','token','operationId'].includes(key)))throw Error('Invalid session unlock request');
 const {kind,token,operationId}=options;
 if(!['operation','effect'].includes(kind)&&operationId!==undefined)throw Error('Operation ID only applies to an operation or effect lock');
 const {dir,cwd}=sessionPaths({root,session,stateRoot,env});
 if(kind==='attach')return reconcileAttachFlight({root,cwd,session,env},{token});
 const lockDir=['operation','effect'].includes(kind)?path.join(dir,'operations'):dir;
 if(!(await lstat(dir)).isDirectory()||!(await lstat(lockDir)).isDirectory())throw Error('Nonregular session recovery directory');
 return reconcileSessionFlight(lockDir,{kind,token,operationId});
}
