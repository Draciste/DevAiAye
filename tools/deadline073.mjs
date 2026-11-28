import {performance} from 'node:perf_hooks';

export function deadline073(timeoutMs,{cleanupMs=0,clock=()=>performance.now()}={}) {
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>300000||!Number.isSafeInteger(cleanupMs)||cleanupMs<0||cleanupMs>=timeoutMs)throw Error('Invalid deadline');
 const end=clock()+timeoutMs;
 return {remaining:(cleanup=false)=>Math.max(0,Math.floor(end-clock()-(cleanup?0:cleanupMs))), elapsed:()=>Math.max(0,timeoutMs-(end-clock())), cleanupMs};
}
// The timeout ends the wait, not the underlying promise or browser action.
export async function within073(deadline,phase,fn,{cleanup=false}={}) {
 const ms=deadline.remaining(cleanup);if(ms<1)throw Object.assign(Error('Deadline exhausted'),{code:'DEADLINE_EXHAUSTED',phase,dispatch:'not-started',effectUnknown:false});
 let timer;try{return await Promise.race([Promise.resolve().then(()=>fn(ms)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error('Deadline expired; operation may still be running'),{code:'DEADLINE_EXPIRED',phase,dispatch:'started',effectUnknown:true})),ms);})]);}finally{clearTimeout(timer);}
}
