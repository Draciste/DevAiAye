// A recipe can be shared. The original observation and literal expected values
// stay with its owner. Read back the source journal for an actual comparison.
import {guardHash} from './workflow-guard.mjs';

const fail=(code,message)=>Object.assign(Error(message),{code,dispatch:'not-attempted'});
const field=k=>Number.isSafeInteger(k)&&k>=0||typeof k==='string'&&k.length>0&&k.length<=128 &&
 !/[\p{Cc}]/u.test(k)&&!['__proto__','constructor','prototype'].includes(k);

export const pathSchema={type:'array',maxItems:20,items:{anyOf:[{type:'string',minLength:1,maxLength:128},
 {type:'integer',minimum:0}]}};
export const expectationSchema={type:'array',minItems:1,maxItems:200,items:{type:'object',
 required:['stepId','path'],additionalProperties:false,properties:{stepId:{type:'string'},path:pathSchema,
 equals:{description:'Optional expected JSON value. Checked locally on export and never copied into the recipe.'}}}};

export function resultField(value,keys){
 if(!Array.isArray(keys)||keys.length>20||!keys.every(field))throw Error('Use an array of result keys or indices');
 for(const k of keys){
  if(!value||typeof value!=='object'||Array.isArray(value)!==Number.isSafeInteger(k)||!Object.hasOwn(value,k))
   return undefined;
  value=value[k];
 }
 return value;
}
export function expectationFields(plan,expectations){
 if(expectations===undefined){
  return plan.steps.filter(s=>s.method==='readPage' && s.kind==='read').slice(0,200)
   .map(s=>({stepId:s.id,path:['text'],automatic:true}));
 }
 if(!Array.isArray(expectations)||!expectations.length||expectations.length>200)
  throw Error('Provide 1 to 200 explicit expectations');
 const seen=new Set();
 return expectations.map(item=>{
  if(!item||Object.keys(item).some(k=>!['stepId','path','equals'].includes(k))||
     !plan.steps.some(s=>s.id===item.stepId))throw Error('Unknown expectation or step ID');
  resultField(null,item.path);
  const key=JSON.stringify([item.stepId,item.path]);
  if(seen.has(key))throw Error('Duplicate expectation');
  seen.add(key);
  return item;
 });
}

export function workflowSourceRef(state,selectors){
  const basis={run:state.runId,plan:state.digest,steps:state.steps.map(s=>
   [s.id,s.kind,s.method,s.attempt,s.status,s.resultProof??null,s.reconciliation??null])};
  return guardHash([basis,selectors]);
}

export function evidenceFor(state,values,fields) {
 const selectors=[];
 for(const test of fields){
  const step=state.steps.find(s=>s.id===test.stepId);
  let keys=test.path;
  if(test.automatic&&values.get(test.stepId)?.partialAcceptance)keys=['result','text'];
  const observed=resultField(values.get(test.stepId),keys);
  if(observed===undefined){
   if(test.automatic)continue;
   throw fail('WORKFLOW_EXPECTATION_UNAVAILABLE','Missing original result path for '+step.id);
  }
  if(Object.hasOwn(test,'equals')&&guardHash(observed)!==guardHash(test.equals))
   throw fail('WORKFLOW_EXPECTATION_MISMATCH','The original result does not match the specified expectation for '+step.id);
  selectors.push({stepId:test.stepId,path:keys});
 }
 return {kind:'local-workflow-observations',sourceRef:workflowSourceRef(state,selectors),expectations:selectors,
   mode:selectors.length?'compare-local-results':'template-only'};
}
export function compareFields(fields,first,second){
 return fields.map(({stepId,path})=>{
  const before=resultField(first.get(stepId),path),after=resultField(second.get(stepId),path);
  return {stepId,path,comparison:before===undefined||after===undefined?'missing':
     guardHash(before)===guardHash(after)?'same':'different'};
 });
}
