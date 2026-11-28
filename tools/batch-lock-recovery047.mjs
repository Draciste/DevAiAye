import {open,lstat,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {readBoundedJSON} from './bounded-json.mjs';
import {withLockRecovery} from './session-flight.mjs';

const limit=4096;
const same=(a,b)=>a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs;
function fileFor(directory,kind) { if(typeof directory!=='string'||!directory||!['run','profile'].includes(kind)) throw new TypeError('Invalid lock location'); return path.join(directory,kind==='run'?'batch.lock':'existing-chrome-batch.lock'); }
async function readLock(file) {
 const first=await lstat(file); if(!first.isFile()||first.isSymbolicLink()||first.size>limit) throw Error('Lock must be a regular file of at most 4096 bytes');
 const data=await readBoundedJSON(file,{maxBytes:limit});
 const handle=await open(file,'r'); try {
  const before=await handle.stat();if(!before.isFile()||!same(first,before))throw Error('Lock changed during inspection');
  const buffer=Buffer.alloc(limit+1); let count=0; while(count<buffer.length){const r=await handle.read(buffer,count,buffer.length-count,null);if(!r.bytesRead)break;count+=r.bytesRead;}
  const after=await handle.stat(),final=await lstat(file);if(count>limit||count!==before.size||!same(before,after)||!same(after,final)||final.isSymbolicLink())throw Error('Lock changed during inspection');
  const parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,count)));if(JSON.stringify(parsed)!==JSON.stringify(data))throw Error('Lock changed during inspection');
  return {file,stat:final,data:parsed,hash:createHash('sha256').update(buffer.subarray(0,count)).digest('hex')};
 } finally {await handle.close();}
}
export async function inspectBatchLock({directory,kind}={}) { const file=fileFor(directory,kind); let lock;try{lock=await readLock(file);}catch(e){if(e.code==='ENOENT')return {state:'missing',kind};throw e;} const d=lock.data;return {state:'present',kind,sha256:lock.hash,pid:Number.isSafeInteger(d?.pid)&&d.pid>0?d.pid:null,owner:typeof d?.owner==='string'?d.owner:null,createdAt:typeof d?.createdAt==='string'?d.createdAt:typeof d?.at==='string'?d.at:null,size:lock.stat.size,mtimeMs:lock.stat.mtimeMs,meaning:'Housekeeping only; browser effects and pending operations require reconciliation.'}; }
function processProbe(pid){try{process.kill(pid,0);return 'alive';}catch(e){return e.code==='ESRCH'?'dead':'unknown';}}
export async function recoverBatchLock({directory,kind,expectedHash,probe=processProbe}={}) {
 if(typeof expectedHash!=='string'||!/^[a-f0-9]{64}$/.test(expectedHash)||typeof probe!=='function')throw new TypeError('Expected SHA-256 and process probe required');
 const file=fileFor(directory,kind);let initial;try{initial=await readLock(file);}catch(e){if(e.code==='ENOENT')return {state:'missing',kind};throw e;}
 if(initial.hash!==expectedHash)return {state:'blocked',reason:'hash-changed',kind};
 const pid=initial.data?.pid;if(!Number.isSafeInteger(pid)||pid<=0)return {state:'blocked',reason:'unknown-owner',kind};
 const status=await probe(pid);if(status!=='dead')return {state:'blocked',reason:status==='alive'?'process-alive':'process-status-unknown',kind};
 return withLockRecovery(file,async()=>{
 let current;try{current=await readLock(file);}catch(e){if(e.code==='ENOENT')return {state:'missing',kind};throw e;}
 if(current.hash!==expectedHash||!same(initial.stat,current.stat))return {state:'blocked',reason:'lock-changed',kind};
 await unlink(file);return {state:'removed',kind,meaning:'Stale lock housekeeping only; browser effects were not checked. Reconcile pending effects before resuming.'};
 });
}
