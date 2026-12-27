import {performance} from 'node:perf_hooks';

export function deadline073(timeoutMs,{cleanupMs=0,clock=()=>performance.now()}={}) {
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>300000||!Number.isSafeInteger(cleanupMs)||cleanupMs<0||cleanupMs>=timeoutMs)throw Error('Invalid deadline: use 1..300000 ms and a nonnegative cleanupMs smaller than timeoutMs');
 const end=clock()+timeoutMs;
 return {expired:(cleanup=false)=>clock()>=end-(cleanup?0:cleanupMs),remaining:(cleanup=false)=>Math.max(0,Math.floor(end-clock()-(cleanup?0:cleanupMs))), elapsed:()=>Math.max(0,timeoutMs-(end-clock())), cleanupMs};
}
// The timeout ends the wait, not the underlying promise or browser action.
export async function within073(deadline,phase,fn,{cleanup=false}={}) {
 const ms=deadline.remaining(cleanup);
 if(ms<1&&(deadline.expired?.(cleanup)??true))
  throw Object.assign(Error('Deadline exhausted'),{code:'DEADLINE_EXHAUSTED',phase,dispatch:'not-started',effectUnknown:false});
 const expired=()=>Object.assign(Error('Deadline expired; operation may still be running'),
  {code:'DEADLINE_EXPIRED',phase,dispatch:'started',effectUnknown:true});
 let timer;
 try{
  const result=await Promise.race([
   Promise.resolve().then(()=>fn(Math.max(1,ms))),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(expired()),Math.max(1,ms));})
  ]);
  // Synchronous work and delayed timer delivery must not manufacture on-time success.
  if(deadline.expired?.(cleanup)??deadline.remaining(cleanup)===0){
   const error=Object.assign(expired(),{dispatch:'returned-late',effectUnknown:false});
   Object.defineProperty(error,'lateResult',{value:result});
   throw error;
  }
  return result;
 }finally{clearTimeout(timer);}
}
