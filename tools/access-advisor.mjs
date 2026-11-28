import {defaultCatalogue, validateCatalogue, validateCost} from './method-catalogue.mjs';
const keys=['output','permission','stopped','scope','fidelity','complete','allowedEffects','facts','methods','budgets'];
const validObject=x=>x && typeof x==='object' && !Array.isArray(x);
export function adviseAccess(request,{catalogue=defaultCatalogue}={}) {
 validateCatalogue(catalogue);
 if (!validObject(request)||Object.keys(request).some(k=>!keys.includes(k))||typeof request.output!=='string'||!request.output||typeof request.permission!=='boolean'||typeof request.stopped!=='boolean'||typeof request.scope!=='string'||!request.scope||typeof request.fidelity!=='string'||!request.fidelity||typeof request.complete!=='boolean'||!Array.isArray(request.allowedEffects)||!request.allowedEffects.every(x=>typeof x==='string')||!validObject(request.facts)||!validObject(request.methods)||!validObject(request.budgets)) throw new TypeError('invalid request');
 for (const [k,v] of Object.entries(request.budgets)) if (!k||typeof v!=='number'||!Number.isFinite(v)||v<0) throw new TypeError('invalid budget');
 if (request.stopped||!request.permission) return {state:request.stopped?'stopped':'unsatisfied',candidates:[],rejected:[],unsatisfied:[request.stopped?'active-stop':'permission-not-granted'],dispatch:false};
 const candidates=[], rejected=[];
 for (const m of catalogue) {
  const fact=request.methods[m.id]??{}; if (!validObject(fact)) throw new TypeError('invalid method facts');
  const reasons=[];
  if(!['current','conditional'].includes(m.status)) reasons.push('not-current:'+m.status);
  if(!m.outputs.includes(request.output)) reasons.push('output-mismatch');
  if(!m.effects.every(x=>request.allowedEffects.includes(x))) reasons.push('effect-not-permitted');
  if(!m.needs.every(x=>request.facts[x]===true)) reasons.push('precondition-unverified');
  if(fact.available!==true) reasons.push('availability-unverified');
  if(fact.scope!==request.scope) reasons.push('scope-unverified');
  if(fact.fidelity!==request.fidelity) reasons.push('fidelity-unverified');
  if(request.complete && fact.complete!==true) reasons.push('completeness-unverified');
  const tc=fact.tokenCost??m.tokenCost, rc=fact.resourceCosts??m.resourceCosts;
  if(!validObject(tc)||Object.keys(tc).some(k=>!['schema','context','output','repeats'].includes(k))||!validObject(rc)) throw new TypeError('invalid cost override');
  for (const k of ['schema','context','output','repeats']) validateCost(tc[k]);
  for (const v of Object.values(rc)) validateCost(v);
  const parts=['schema','context','output','repeats'].map(k=>tc[k]);
  const total=parts.some(x=>x===null)?null:{value:parts.reduce((a,b)=>a+b.value,0),kind:parts.every(x=>x.kind==='measured')?'measured':'estimated'};
  for (const [unit,max] of Object.entries(request.budgets)) { const v=unit==='aiTokens'?total:Object.hasOwn(rc,unit)?rc[unit]:null; if (!v || !Number.isFinite(v.value) || v.value>max) reasons.push('budget-unverified-or-exceeded:'+unit); }
  if(reasons.length) rejected.push({id:m.id,reasons}); else candidates.push({id:m.id,family:m.family,status:m.status,qualification:m.status==='conditional'?'caller-supplied-conditions-satisfied':'current-with-caller-evidence',conditions:m.needs,full:m.full,limits:m.limits,tokenCost:tc,expectedTotalTokens:total,resourceCosts:rc});
 }
 candidates.sort((a,b)=>(a.expectedTotalTokens?.value??Infinity)-(b.expectedTotalTokens?.value??Infinity)||(a.id<b.id?-1:a.id>b.id?1:0));
 return {state:candidates.length?'advisory':'unsatisfied',candidates,rejected,unsatisfied:candidates.length?[]:[...new Set(rejected.flatMap(x=>x.reasons))],dispatch:false,meaning:'Caller supplied task-specific evidence and estimates; unknown is not zero. No execution, authorization, retry or price calculation.'};
}
