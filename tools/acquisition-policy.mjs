import {parseRetryAfterValue} from './retry-after.mjs';
const abortError=()=>Object.assign(new Error('operation aborted'),{name:'AbortError'});
const clock=v=>{if(!Number.isSafeInteger(v)||v<0)throw Error('invalid clock milliseconds');return v;};
const add=(a,b)=>{const result=a+b;if(!Number.isSafeInteger(result))throw Error('time arithmetic outside safe range');return result;};
export function parseRetryAfter(value,now=Date.now()){
 if(value==null)return null;
 clock(now);
 return parseRetryAfterValue(typeof value==='number'?String(value):value,{now}).delayMs??null;
}
function delay(ms,signal){return new Promise((resolve,reject)=>{if(signal?.aborted)return reject(abortError());const timer=setTimeout(done,ms);function done(){signal?.removeEventListener('abort',abort);resolve();}function abort(){clearTimeout(timer);signal?.removeEventListener('abort',abort);reject(abortError());}signal?.addEventListener('abort',abort,{once:true});});}
export function createOriginPacer({minIntervalMs=0,maxBackoffMs=60000,now=Date.now,sleep=delay}={}){
 if(!Number.isSafeInteger(minIntervalMs)||minIntervalMs<0||!Number.isSafeInteger(maxBackoffMs)||maxBackoffMs<0)throw Error('invalid pacing bounds');const origins=new Map();
 const origin=u=>new URL(u).origin;return {async beforeRequest(url,{signal,timeoutMs=30000}={}){
  if(signal?.aborted)throw abortError();if(!Number.isSafeInteger(timeoutMs)||timeoutMs<0)throw Error('invalid timeout');const key=origin(url),s=origins.get(key)||{next:0,blockedUntil:0,failures:0};origins.set(key,s);const start=clock(now());
  while(true){if(signal?.aborted)throw abortError();if(s.unresolvedRetryAfter)throw Object.assign(Error('Retry-After requires explicit reconciliation'),{code:'PACING_RETRY_AFTER_INVALID',diagnostic:{
   reason:s.unresolvedRetryAfter,next:'The library owner must review this origin before explicitly choosing the fallback.'
  }});const at=clock(now()),target=Math.max(s.next,s.blockedUntil);if(at<start)throw Object.assign(Error('pacing clock moved backwards'),{code:'PACING_CLOCK_CHANGED'});if(at-start>timeoutMs||target-start>timeoutMs)throw Object.assign(Error('pacing timeout'),{code:'PACING_TIMEOUT'});if(at>=target){s.next=add(at,minIntervalMs);return {origin:key,waitMs:at-start};}await sleep(Math.min(target-at,2147483647),signal);}
 },resolveRetryAfter(url,{action}={}){const key=origin(url),s=origins.get(key);if(action!=='use-backoff'||!s?.unresolvedRetryAfter)throw Error('No unresolved Retry-After or invalid resolution');const at=clock(now()),backoff=Math.min(maxBackoffMs,1000*2**Math.min(s.failures-1,20));s.blockedUntil=Math.max(s.blockedUntil,add(at,backoff));s.unresolvedRetryAfter=false;return {origin:key,action,delayMs:backoff,retryAutomatically:false,reason:'explicit-fallback-for-unparsed-retry-after'};},afterResponse(url,{status,retryAfter,now:at=now()}={}){
  clock(at);const key=origin(url),s=origins.get(key)||{next:0,blockedUntil:0,failures:0};
  origins.set(key,s);
  if(status!==429&&status!==503){
   if(status>=200&&status<400)s.failures=0;
   return {delayMs:0,retryAutomatically:false};
  }
  s.failures++;
  const parsed=parseRetryAfterValue(typeof retryAfter==='number'?String(retryAfter):retryAfter,{now:at});
  const block=reason=>{s.unresolvedRetryAfter=reason;return {delayMs:null,retryAutomatically:false,reason};};
  if(parsed.state==='above-budget')return block('retry-after-time-outside-safe-range');
  if(parsed.state==='invalid')return block('invalid-or-unsupported-retry-after');
  const backoff=parsed.delayMs??Math.min(maxBackoffMs,1000*2**Math.min(s.failures-1,20));
  let until;
  try{until=add(at,backoff);}catch{return block('retry-after-time-outside-safe-range');}
  s.blockedUntil=Math.max(s.blockedUntil,until);
  return {delayMs:backoff,retryAutomatically:false};
 }};
}
export function createReuseCache({maxEntries=100,now=Date.now}={}){if(!Number.isSafeInteger(maxEntries)||maxEntries<1||maxEntries>10000)throw Error('invalid cache size');const m=new Map();function key(k){if(!k||typeof k.identity!=='string'||!k.identity||typeof k.query!=='string'||typeof k.rights!=='string'||!k.rights)throw Error('identity, query and rights required');return JSON.stringify([k.identity,k.query,k.rights]);}return {get(k){const id=key(k),v=m.get(id);if(!v)return null;if(clock(now())>=v.expiresAt){m.delete(id);return null;}m.delete(id);m.set(id,v);return {value:v.value,expiresAt:v.expiresAt};},set(k,value,{ttlMs}={}){const id=key(k);if(!Number.isSafeInteger(ttlMs)||ttlMs<=0)throw Error('positive safe integer ttlMs required');const expiresAt=add(clock(now()),ttlMs);m.delete(id);m.set(id,{value,expiresAt});while(m.size>maxEntries)m.delete(m.keys().next().value);},clear(){m.clear();}};}

