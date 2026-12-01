// Selected result-envelope paths only; arbitrary acquired rows/text/fields are data,
// not control metadata. Caller supplies an already validated inert result.
const incomplete=new Set(['partial','incomplete','unavailable','failed','not-completed','source-changed','source-unknown','drift','cancelled','canceled','stopped']);
const blocking=reason=>typeof reason==='string'&&/source|document[_. -]?changed|claim|cancel|auth(?:entication)?[_. -]?(?:changed|unavailable|expired)|focus|drift/i.test(reason);
const dataDrift=v=>v.kind==='site-adapter061'&&Array.isArray(v.issues)&&v.issues.length>0&&v.issues.every(x=>typeof x==='string'&&(['recipe-drift','incomplete','duplicate-or-missing-record-key'].includes(x)||x.startsWith('field:')))||v.kind==='source-recipe-result'&&v.validation?.valid===false&&v.sourceBinding?.state==='matching-acquisition';
const documentEnvelope=new Set(['page-health','login-surface046','session-auth-observation046','css-media-candidates']);
const observationKinds=new Set(['content-observation084','progressive-open084']);
const activeOptionReasons=new Set(['multiple-active-option-owners','active-option-sources-incomplete',
 'active-option-not-in-returned-rows','active-option-reference-unresolved','active-option-value-unavailable','active-option-id-ambiguous','active-option-id-unverified']);
export function activeSourceAdvice({reason,sourceStates}={}){
 if(reason==='active-option-id-unverified')
  return 'The active node was observed but the ID could not be verified in the consuming locator scope. Inspect the intended owner and use a verified scoped locator or label.';
 if(reason==='active-option-id-ambiguous')
  return 'The active node was observed but its ID matches several elements. Inspect the intended listbox with a scoped locator and independently verify a usable label or element reference.';
 if(reason==='active-option-sources-incomplete'){
  const states=Array.isArray(sourceStates)?sourceStates:[];
  if(states.includes('not-found'))return 'A declared source was not found. If it is still loading, re-observe the same control after it appears, or select a listbox independently verified for this task.';
  if(states.includes('outside-tree'))return 'A source lies outside the selected tree. Inspect the intended source independently before using it.';
  return 'A source is ambiguous or incompletely observed. Inspect the returned source states and select the intended listbox or increase only the relevant read budget.';
 }
 return null;
}
// Raw renderer receipts stay process-local. Public URL projections never act as
// source witnesses, and serialized data cannot opt into this registry.
export const projectedReadSources=new WeakMap();
function scopedReadGaps(v,path,gaps){
 for(const name of ['description','widget','active-option']){
  const required=v.coverage?.required?.[name];
  if(required?.state!=='unresolved')continue;
  const advice=name==='active-option'?activeSourceAdvice(required):null;
  gaps.push({path:path+'.coverage.required.'+name,reason:'required-'+name+'-unresolved',
   ...(name==='active-option'&&activeOptionReasons.has(required.reason)?{detail:required.reason}:{}),...(advice?{next:advice}:{})});
 }
 if(v.coverage?.endReason==='scope-excluded'){
  const excluded=Object.entries(v.coverage.representations??{}).filter(([,scope])=>scope?.state==='excluded');
  if(excluded.length)for(const [name] of excluded)gaps.push({path:path+'.coverage.representations.'+name,reason:'scope-excluded'});
  else gaps.push({path,reason:'scope-excluded'}); // Older retained reads.
 }
 if(v.visualInventory?.complete===false)gaps.push({path:path+'.visualInventory',reason:'visual-inventory-incomplete'});
 if(v.widget?.refsOmitted===true)gaps.push({path:path+'.widget',reason:'widget-references-omitted'});
 if(v.widget?.valueTruncated===true)gaps.push({path:path+'.widget',reason:'widget-value-truncated'});
 for(const [i,control] of (Array.isArray(v.widget?.controls)?v.widget.controls:[]).entries())
  if(control?.coverage?.truncated===true||control?.state==='id-over-limit')
   gaps.push({path:path+'.widget.controls/'+i,reason:'widget-control-incomplete'});
}
function* children(v,path){
 if(v.kind==='progressive-open084'&&observationKinds.has(v.observation?.kind))yield {value:v.observation,path:path+'.observation'};
 // Untagged rows are traversed only in the known top-level projected result
 // collections. A typed record must opt into a recognized protocol shape.
 const wrap=v.kind==='temporal084'||v.kind==='article-view'||path==='result'&&!v.kind||typeof v.kind==='string'&&/^(batch-|temporal-|source-recipe-|content-observation|site-adapter|field-|snapshot|page-read|subtree)/.test(v.kind);
 if(wrap){
  if(v.result&&typeof v.result==='object')yield {value:v.result,path:path+'.result'};
  for(const key of ['results','steps','sections'])if(Array.isArray(v[key]))for(const [i,value] of v[key].entries())yield {value,path:path+'.'+key+'/'+i};
  if(v.relatedContext&&typeof v.relatedContext==='object')yield {value:v.relatedContext,path:path+'.relatedContext'};
 }else if((!v.kind||v.kind==='read')&&/\.(steps|results)\/\d+$/.test(path)&&v.result&&typeof v.result==='object')yield {value:v.result,path:path+'.result'};
}
export function resultIncompleteness086(result){
 const gaps=[],stack=[{value:result,path:'result'}];
 while(stack.length){const {value:v,path}=stack.pop();if(!v||typeof v!=='object'||Array.isArray(v))continue;
  const guarded=blocking(v.reason)||blocking(v.code)||blocking(v.coverage?.endReason);
  const add=(reason,guard=guarded)=>gaps.push({path,reason,...(guard?{blocking:true}:{})});
  if(v.batchIncomplete===true)add('batch-incomplete');
  if(v.truncated===true||v.coverage?.truncated===true)add('truncated');
  if(v.kind==='page-read')scopedReadGaps(v,path,gaps);
  if(v.kind==='frame-read050'){
   if(['scope-not-found','scope-ambiguous'].includes(v.state))add(v.reason??v.state);
   if(v.read){
    if(v.read.coverage?.truncated===true)gaps.push({path:path+'.read',reason:'truncated'});
    scopedReadGaps(v.read,path+'.read',gaps);
   }
  }
  for(const key of ['state','status'])if(incomplete.has(v[key]))add(v[key],guarded||(v[key]==='drift'?!dataDrift(v):blocking(v[key])));
  if(v.kind==='site-adapter061'&&Array.isArray(v.issues))for(const issue of v.issues)if(blocking(issue)&&issue!=='recipe-drift')add(issue,true);
  if(v.kind==='source-recipe-result'&&['changed','unknown'].includes(v.sourceBinding?.state))add('source-binding-'+v.sourceBinding.state,true);
  if(v.kind==='source-read068'){
   if(['unknown','timeout','ambiguous'].includes(v.state))add(v.reason??v.state,v.state==='unknown'||v.bodyWithheld===true);
   else if(v.timing?.disposition==='verified-after-deadline')add('observation-after-deadline');
  }
  if(v.kind==='page-health'&&v.memory?.state==='unavailable')gaps.push({path:path+'.memory',reason:'requested-heap-unavailable'});
  if(v.kind==='content-observation084'){
   const sourceFailure=[v.stopReason,v.failure?.code].find(blocking);
   if(sourceFailure)add(sourceFailure,true);
   if(v.diagnostics?.sourceBindingMismatch||v.sourceContinuity==='crossed-probe')add('source-binding-mismatch',true);
   const capture=v.content;
   if(capture?.state==='source-changed'||capture?.state==='source-unavailable')gaps.push({path:path+'.content',reason:capture.reason??capture.state,blocking:true});
   else if(capture?.state==='not-attempted'||capture?.completeness==='unavailable')gaps.push({path:path+'.content',reason:'requested-capture-unavailable'});
   else if(capture?.completeness==='partial'||capture?.content?.coverage?.truncated===true||capture?.readCoverage?.truncated===true)gaps.push({path:path+'.content',reason:'requested-capture-truncated'});
   if(capture?.provisional===true)gaps.push({path:path+'.content',reason:'requested-capture-provisional'});
  }
  if(Array.isArray(v.itemStatuses))for(const [i,item] of v.itemStatuses.entries())if(item?.status!=='completed')gaps.push({path:path+'.itemStatuses/'+i,reason:item?.status??'unknown-item-status',...(blocking(item?.reason)||blocking(item?.status)?{blocking:true}:{})});
  for(const child of children(v,path))stack.push(child);
 }
 return gaps;
}
// Only known acquisition-envelope paths. Missing or unrelated identity metadata
// is not invented; acquired row identity fields remain ordinary data.
export function resultAcquisitionIdentities087(result){
 const identities=[],stack=[{value:result,path:'result'}];
 while(stack.length){const {value:v,path}=stack.pop();if(!v||typeof v!=='object'||Array.isArray(v))continue;
  const rendererSources=projectedReadSources.get(v);
  if(rendererSources){
   for(const [i,identity] of rendererSources.entries())
    identities.push({path:path+(i===0?'.identity':'.identityAfter'),identity});
  }else for(const key of ['identity','identityAfter']){const i=v[key];if(typeof i==='string'&&i||i&&typeof i==='object'&&!Array.isArray(i)&&(typeof i.document==='string'||typeof i.url==='string'))identities.push({path:path+'.'+key,identity:i});}
  if(documentEnvelope.has(v.kind)&&typeof v.document==='string')identities.push({path:path+'.document',identity:typeof v.url==='string'?{document:v.document,url:v.url}:v.document});
  if(v.kind==='content-observation084'){
   if(v.source?.identityState==='current-coherent-sample'&&v.source.identity)identities.push({path:path+'.source.identity',identity:v.source.identity});
   if(v.content?.acquiredIdentity)identities.push({path:path+'.content.acquiredIdentity',identity:v.content.acquiredIdentity});
  }
  if(v.kind==='source-recipe-result'&&Array.isArray(v.sourceBinding?.acquired))for(const [i,identity] of v.sourceBinding.acquired.entries())identities.push({path:path+'.sourceBinding.acquired/'+i,identity});
  if(v.kind==='source-read068'){
   for(const [suffix,identity] of [['source.identity',v.source?.identity],['read.identity',v.read?.identity],
    ['sourceBinding.rendererIdentity',v.sourceBinding?.rendererIdentity],['sourceBinding.acquiredIdentity',v.sourceBinding?.acquiredIdentity]]){
    if(identity&&typeof identity==='object')identities.push({path:path+'.'+suffix,identity});
   }
  }
  for(const child of children(v,path))stack.push(child);
 }
 return identities;
}
export function acquisitionIdentityConflicts087(identity,expected){
 if(typeof identity==='string')return !!identity&&identity!==expected.document;
 return !!identity&&typeof identity==='object'&&(typeof identity.document==='string'&&identity.document!==expected.document||identity.url===null||typeof identity.url==='string'&&identity.url!==expected.url);
}
