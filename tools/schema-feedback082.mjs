export function schemaFailure082(errors,{method,schemaId,code='INVALID_ARGUMENT'}={}){
 const clip=(s,n=256)=>[...String(s??'')].slice(0,n).join('');
 const validationErrors=(errors??[]).slice(0,8).map(e=>({keyword:clip(e.keyword,64),instancePath:clip(e.instancePath),schemaPath:clip(e.schemaPath),...(typeof e.params?.additionalProperty==='string'?{field:clip(e.params.additionalProperty,96)}:{}),...(typeof e.params?.missingProperty==='string'?{missingField:clip(e.params.missingProperty,96)}:{}),...(Number.isFinite(e.params?.limit)?{limit:e.params.limit}:{})}));
 const missing=validationErrors.find(e=>e.keyword==='required'&&typeof e.missingField==='string');
 const simple=!validationErrors.some(e=>['anyOf','oneOf','not'].includes(e.keyword));
 const first=validationErrors[0],field=first?.field??first?.instancePath.slice(1);
 const range=Number.isFinite(first?.limit)&&['minimum','maximum','exclusiveMinimum','exclusiveMaximum'].includes(first.keyword);
 const longSelector=validationErrors.find(e=>e.keyword==='maxLength'&&/\/(?:\w*selector|selectorPath\/\d+)$/i.test(e.instancePath)&&Number.isSafeInteger(e.limit));
 const selectorHint=longSelector?`Selector exceeds ${longSelector.limit} characters. Use a shorter selector and verify it uniquely matches the same node in the original scope. Never truncate a path.`:null;
 const message=longSelector?selectorHint:simple&&missing?`Missing required field ${missing.missingField}. Inspect validationErrors and the exact method contract.`:
  simple&&range&&field?`Field ${field} violates its ${first.keyword} of ${first.limit}. Inspect the exact method contract.`:
  'Input does not match the published schema. Inspect validationErrors and the exact method contract.';
 const next=longSelector?selectorHint:schemaId?`Request schema ${schemaId} and correct the named field or path.`:'Correct the named field or path using the exact schema.';
 return Object.assign(Error(message),{code,dispatch:'not-attempted',effectUnknown:false,validationErrors,diagnostic:{kind:'schema-validation082',state:'rejected',phase:'input',reason:'schema-mismatch',field:missing?.missingField||(simple&&field)||method||'request',next}});
}
export const artifact082Schemas={writeArtifact:{type:'object',additionalProperties:false,required:['path','format','records','metadata','maxBytes'],properties:{path:{type:'string',minLength:1},format:{enum:['json','ndjson','csv']},records:{type:'array',items:{type:'object'}},metadata:{type:'object'},fields:{type:'array',items:{type:'string',minLength:1},uniqueItems:true},maxBytes:{type:'integer',minimum:1,maximum:100663296},spreadsheetSafe:{type:'boolean',description:'Derived CSV protects formula-like fields by default. Exact CSV with such fields requires an explicit false.'}}}};
