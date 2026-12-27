// Cooperative batch locks. Retry the exclusive create, never the work behind it.
import {open,lstat,unlink} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {randomUUID} from 'node:crypto';

const issue=(code,message)=>Object.assign(Error(message),{code});
const cancelled=()=>issue('BATCH_CANCELLED','Queue wait cancelled');
const changed=()=>issue('BATCH_LOCK_CHANGED','Batch lock ownership changed. Replacement preserved.');
const transientCodes=new Set(['EPERM','EACCES','EBUSY']);

// Kept separate from release to exercise Windows delete-pending timing on any host.
export async function awaitCreation(create,{queueTimeoutMs=0,signal}={},
 {platform=process.platform,now=()=>performance.now(),sleep=delay}={}){
 if(!Number.isSafeInteger(queueTimeoutMs)||queueTimeoutMs<0||queueTimeoutMs>300000)throw RangeError('Invalid lock wait');
 const start=now();
 let conflict,denials=0;
 for(;;){
  if(signal?.aborted)throw cancelled();
  if(conflict&&now()-start>=queueTimeoutMs)throw conflict;
  try{return await create();}
  catch(error){
   let interval=100;
   if(error.code==='EEXIST'){
    conflict=issue('BATCH_PROFILE_BUSY','Another local batch owns the browser coordinator. No lock stealing.');
    denials=0;
   }else if(platform==='win32'&&transientCodes.has(error.code)&&denials<5){
    // Windows may briefly deny creation until the last deleted handle closes.
    // Preserve the actual access error if this is a permission restriction.
    conflict=error;
    interval=Math.min(100,8*2**denials++);
   }else throw error;
   const left=queueTimeoutMs-(now()-start);
   if(left<=0)throw conflict;
   try{await sleep(Math.max(1,Math.min(interval,left)),undefined,{signal});}
   catch(e){if(signal?.aborted)throw cancelled();throw e;}
  }
 }
}

export async function ownBatchFile(filename,record,options){
 const f=await awaitCreation(()=>open(filename,'wx+',0o600),options);
 let original,release,bytes;
 const verifyPath=async()=>{
  const current=await lstat(filename,{bigint:true});
  if(!original||!current.isFile()||original.dev!==current.dev||original.ino!==current.ino)throw changed();
 };
 async function dispose(written){
  try{
   if(written){
    const snapshot=Buffer.alloc(bytes.length+1);
    let read=0;
    while(read<snapshot.length){
     const n=(await f.read(snapshot,read,snapshot.length-read,read)).bytesRead;
     if(!n)break;
     read+=n;
    }
    if(read!==bytes.length||!snapshot.subarray(0,read).equals(bytes))throw changed();
   }
   await verifyPath();
  }finally{await f.close();}
  // Close the writing handle before clearing a path used by cooperating waiters.
  await verifyPath();
  await unlink(filename);
 }
 try{
  original=await f.stat({bigint:true});
  bytes=Buffer.from(JSON.stringify({...record(),token:randomUUID()}));
  if(bytes.length>4096)throw RangeError('Batch lock identity exceeds the inspection limit');
  await f.writeFile(bytes);
 }catch(e){
  try{await dispose(false);}catch(cleanup){throw new AggregateError([e,cleanup],'Could not initialize and release the batch lock',{cause:e});}
  throw e;
 }
 if(options?.signal?.aborted){await dispose(true);throw cancelled();}
 return {release(){return release??=dispose(true);}};
}
