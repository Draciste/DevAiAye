import { createHash, randomUUID } from 'node:crypto';
import {setTimeout as delayRetry} from 'node:timers/promises';
import {parseRetryAfterValue} from './retry-after.mjs';

export async function waitRetryInterval(ms,{signal,clock=()=>performance.now(),sleep=delayRetry}={}){
 if(!Number.isSafeInteger(ms)||ms<0)throw Error('Invalid Retry-After duration');
 const start=clock();
 for(let remaining=ms;remaining>0;remaining=ms-(clock()-start)){
  signal?.throwIfAborted();
  await sleep(Math.ceil(Math.min(remaining,2147483647)),undefined,{signal});
 }
 signal?.throwIfAborted();
}

const stable = value => {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${Array.from(value,stable).join(',')}]`;
  if (value && Object.getPrototypeOf(value) === Object.prototype) return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
  throw new TypeError('Fingerprint inputs must be finite JSON values');
};
export function fingerprint(value) { return createHash('sha256').update(stable(value)).digest('hex'); }
const validTime = n => Number.isFinite(n) && n >= 0;
const defaultClock = () => Date.now();

// Persist UTC timestamps, never persist monotonic timestamps across processes.
export function createAdaptiveCache({ ttlMs = 300000, maxEntries = 128, maxSamples = 64, clock = defaultClock, initialState } = {}) {
  if (!(ttlMs > 0) || !Number.isInteger(maxEntries) || maxEntries < 1 || !Number.isInteger(maxSamples) || maxSamples < 1) throw new TypeError('Invalid cache bounds');
  const entries = new Map();
  function now() { const n = clock(); if (!validTime(n)) throw new TypeError('Invalid clock'); return n; }
  function valid(e, t) { return e && validTime(e.updatedAt) && t >= e.updatedAt && t - e.updatedAt <= ttlMs; }
  function trim() { while (entries.size > maxEntries) entries.delete(entries.keys().next().value); }
  function load(state) {
    entries.clear(); const t = now();
    if (!state || state.version !== 1 || !Array.isArray(state.entries)) return;
    for (const e of state.entries.slice(-maxEntries)) {
      if (!e || typeof e.key !== 'string' || !/^[a-f0-9]{64}$/.test(e.key) || !valid(e, t)) continue;
      const capabilities = {};
      if (e.capabilities && typeof e.capabilities === 'object' && !Array.isArray(e.capabilities)) for (const [name, c] of Object.entries(e.capabilities)) {
        if (name !== '__proto__' && c && ['available','unavailable','unknown'].includes(c.status) && valid(c,t)) capabilities[name] = { status:c.status, updatedAt:c.updatedAt };
      }
      const samples = Array.isArray(e.samples) ? e.samples.filter(s => s && Number.isFinite(s.ms) && s.ms >= 0 && valid(s,t)).slice(-maxSamples).map(s => ({ms:s.ms,updatedAt:s.updatedAt})) : [];
      entries.set(e.key, {key:e.key, updatedAt:e.updatedAt, capabilities, samples});
    }
  }
  function entry(key, t) { if (typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key)) throw new TypeError('Expected fingerprint key'); let e = entries.get(key); if (!valid(e,t)) { entries.delete(key); e = {key,updatedAt:t,capabilities:{},samples:[]}; } entries.delete(key); entries.set(key,e); trim(); return e; }
  function putCapability(key, name, status) { if (typeof name !== 'string' || !name || name === '__proto__' || !['available','unavailable','unknown'].includes(status)) throw new TypeError('Invalid capability'); const t=now(), e=entry(key,t); e.capabilities[name]={status,updatedAt:t}; e.updatedAt=t; }
  function getCapability(key, name) { const t=now(), e=entries.get(key), c=e?.capabilities?.[name]; return valid(e,t) && valid(c,t) ? {status:c.status,updatedAt:c.updatedAt} : {status:'unknown',reason:'missing-or-stale'}; }
  function recordLatency(key, ms) { if (!Number.isFinite(ms) || ms < 0) throw new TypeError('Invalid latency'); const t=now(),e=entry(key,t); e.samples=e.samples.filter(s=>valid(s,t)); e.samples.push({ms,updatedAt:t}); e.samples=e.samples.slice(-maxSamples); e.updatedAt=t; }
  function estimateLatency(key, percentile = 0.95) { if (!(percentile > 0 && percentile <= 1)) throw new TypeError('Invalid percentile'); const t=now(),e=entries.get(key); const values=valid(e,t) ? e.samples.filter(s=>valid(s,t)).map(s=>s.ms).sort((a,b)=>a-b) : []; return values.length ? {status:'estimated',ms:values[Math.ceil(percentile*values.length)-1],percentile,samples:values.length} : {status:'unknown',reason:'no-current-successful-samples'}; }
  function suggestTimeout(key, {floorMs, ceilingMs, maxMs, percentile=0.95, multiplier=2}={}) { if (![floorMs,ceilingMs,maxMs].every(n=>Number.isFinite(n)&&n>0) || floorMs>ceilingMs || floorMs>maxMs || !Number.isFinite(multiplier) || multiplier<1) throw new TypeError('Invalid timeout bounds'); const estimate=estimateLatency(key,percentile); if (estimate.status==='unknown'||estimate.samples<3) return {status:'unknown',reason:'insufficient-current-successful-samples',samples:estimate.samples??0}; const upper=Math.min(ceilingMs,maxMs); return {status:'estimated',ms:Math.min(upper,Math.max(floorMs,Math.ceil(estimate.ms*multiplier))),samples:estimate.samples,percentile,observedMs:estimate.ms,multiplier,capped:estimate.ms*multiplier>upper}; }
  function snapshot() { const t=now(); return {version:1,entries:[...entries.values()].filter(e=>valid(e,t)).map(e=>({key:e.key,updatedAt:e.updatedAt,capabilities:Object.fromEntries(Object.entries(e.capabilities).filter(([,c])=>valid(c,t)).map(([k,c])=>[k,{...c}])),samples:e.samples.filter(s=>valid(s,t)).map(s=>({...s}))}))}; }
  if (initialState) load(initialState);
  return {putCapability,getCapability,recordLatency,estimateLatency,suggestTimeout,snapshot,load};
}

// Use the same HTTP-date grammar as acquisition and navigation.
export function parseRetryAfter(value, {now=Date.now(),maxDelayMs}={}) {
  if (!validTime(now)||!Number.isFinite(maxDelayMs)||maxDelayMs<0) throw new TypeError('Invalid Retry-After bounds');
  const parsed=parseRetryAfterValue(value,{now:Math.trunc(now),budgetMs:maxDelayMs});
  if(parsed.state==='above-budget'&&parsed.delayMs===undefined)
   return {state:'above-budget',format:parsed.format,reason:parsed.reason};
  if(!['valid','above-budget'].includes(parsed.state))return {state:'invalid'};
  return {state:'valid',delayMs:Math.min(parsed.delayMs,maxDelayMs),capped:parsed.state==='above-budget',format:parsed.format};
}

export function createCircuitBreaker({ threshold = 3, cooldownMs = 30000, clock = defaultClock, initialState } = {}) {
  if (!Number.isInteger(threshold) || threshold < 1 || !(cooldownMs > 0)) throw new TypeError('Invalid breaker bounds');
  const routes=new Map();
  const now=()=>{const t=clock(); if(!validTime(t)) throw new TypeError('Invalid clock'); return t;};
  function load(state) { routes.clear(); const t=now(); if(state?.version!==1 || !Array.isArray(state.routes)) return; for(const r of state.routes.slice(-256)) if(r && typeof r.route==='string' && r.route && typeof r.family==='string' && r.family && Number.isInteger(r.failures) && r.failures>0 && validTime(r.updatedAt)) { const rollback=r.updatedAt>t; routes.set(r.route,{family:r.family,failures:r.failures,updatedAt:rollback?t:r.updatedAt,openedAt:rollback?t:(validTime(r.openedAt)&&r.openedAt<=t?r.openedAt:(r.failures>=threshold?t:null)),probe:null}); } }
  function before(route) { if(typeof route!=='string'||!route) throw new TypeError('Invalid route'); const t=now(),r=routes.get(route); if(!r) return {allowed:true}; if(t<r.updatedAt) { r.updatedAt=t; r.openedAt=t; r.probe=null; return {allowed:false,reason:'clock-discontinuity',retryAfterMs:cooldownMs}; } if(r.openedAt===null) return {allowed:true}; if(t-r.openedAt<cooldownMs) return {allowed:false,reason:'open',retryAfterMs:cooldownMs-(t-r.openedAt)}; if(r.probe) return {allowed:false,reason:'probe-in-flight'}; r.probe=randomUUID(); return {allowed:true,probe:r.probe}; }
  function abandon(route, probe) { const r=routes.get(route); if(r?.probe && r.probe===probe) { r.probe=null; return true; } return false; }
  function success(route, probe) { const r=routes.get(route); if(r?.probe && r.probe!==probe) return false; routes.delete(route); return true; }
  function failure(route, family, probe) { if(typeof route!=='string'||!route||typeof family!=='string'||!family) throw new TypeError('Invalid route or family'); const t=now(); let r=routes.get(route); if(r?.probe && r.probe!==probe) return false; if(!r||t<r.updatedAt||r.family!==family) r={family,failures:0,openedAt:null,probe:null}; r.failures++; r.updatedAt=t; r.probe=null; if(r.failures>=threshold) r.openedAt=t; routes.delete(route); routes.set(route,r); while(routes.size>256) routes.delete(routes.keys().next().value); return true; }
  function snapshot() { return {version:1,routes:[...routes].map(([route,r])=>({route,family:r.family,failures:r.failures,updatedAt:r.updatedAt,openedAt:r.openedAt}))}; }
  if(initialState) load(initialState);
  return {before,success,failure,abandon,snapshot,load};
}

export function invalidateEvidence(items, changedKeys) { const changed=new Set(changedKeys); const retained=[],invalidated=[]; for(const item of items) (Array.isArray(item.dependencies) && item.dependencies.some(x=>changed.has(x)) ? invalidated : retained).push(item); return {retained,invalidated}; }
export function summarizeDelta(previous, current) { const old=new Map(previous.map(x=>[x.id,x])); return current.filter(x=>!old.has(x.id)||stable(old.get(x.id))!==stable(x)).map(x=>({...x})); }
export function estimatePlan({individualCalls, plannedCalls, roundtripLatencyMs, measuredTokens}={}) { if(!Number.isInteger(individualCalls)||individualCalls<0||!Number.isInteger(plannedCalls)||plannedCalls<0) throw new TypeError('Invalid call counts'); const result={individualCalls,plannedCalls,roundtripDifference:individualCalls-plannedCalls,tokens:Number.isFinite(measuredTokens)&&measuredTokens>=0?{status:'measured',value:measuredTokens}:{status:'unknown'}}; result.transportTimeDifference=Number.isFinite(roundtripLatencyMs)&&roundtripLatencyMs>=0?{status:'estimated',ms:(individualCalls-plannedCalls)*roundtripLatencyMs}:{status:'unknown'}; return result; }
