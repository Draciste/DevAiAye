import {dataProperty066} from './data-boundary066.mjs';
// Shared error projection leaf; no browser or registry imports.
// The command failure and its client projection must agree on safe reason
// codes. Never forward a provider-supplied diagnostic string verbatim.
const postconditionReasons=new Set([
 'file-bytes-unavailable','file-bytes-mismatch','file-metadata-mismatch','input-replaced','input-changed-or-disabled','file-selection-unverified',
 'url-not-matched','navigation-http-error','selector-not-found','selector-ambiguous','count-mismatch',
 'not-visible','text-not-matched','attribute-not-matched','value-not-matched',
 'source-changed','observation-failed','text-read-incomplete','visible-text-incomplete',
 'opaque-overlay','same-ink-and-background','negligible-opacity','clip-path-unverified',
 'mask-unverified','generated-text-unverified','label-conflict','list-style-unverified',
 'busy-indicator','embedded-value-unverified','visual-text-unverified','generated-marker-unverified',
 'label-budget','paint-depth','post-action-sample','predicate-not-matched','already-satisfied','baseline-unknown','observation-after-deadline',
 'observation-deadline','stability-window-incomplete','selection-changed',
]);
export function projectPostconditionReason(value,fallback){
 return postconditionReasons.has(value)?value:fallback;
}

// The transport is untrusted. Never copy a predicate value, selector or page message.
export function projectPredicateEvidence(check) {
 const get=k=>dataProperty066(check,k),out={};
 const complete=get('complete'),matched=get('matched');
 if(typeof complete==='boolean'){
  out.complete=complete && typeof matched==='boolean';
  out.matched=out.complete?matched:null;
 }
 for(const field of ['visible','propertyMatched','possibleReplacement','late','stabilityIncomplete']){
  const value=get(field);
  if(typeof value==='boolean')out[field]=value;
 }
 for(const field of ['sampledUnits','observedAfterMs']){
  const n=get(field);
  if(Number.isSafeInteger(n)&&n>=0&&n<=(field==='sampledUnits'?100000:120000))out[field]=n;
 }
 if(['characters','nodes-or-composition'].includes(get('textBound')))out.textBound=get('textBound');
 for(const field of ['sampleReason','baselineReason']){
  const reason=projectPostconditionReason(get(field));
  if(reason)out[field]=reason;
 }
 if(get('valueMode')==='dom-property')out.valueMode='dom-property';
 return out;
}

export function redactError(text,secret=''){
 let raw=typeof text==='string'?text:typeof text==='number'||typeof text==='boolean'?String(text):'Unspecified non-text error';if(raw.length>16384)raw='Error message exceeds safe reporting budget; raw message omitted';
 let s=raw.replace(/\b(?:https?|wss?|chrome-extension):\/\/[^\s"'<>]+/gi,value=>{try{const u=new URL(value);u.username='';u.password='';if(u.search)u.search='?<redacted>';if(u.hash)u.hash='#<redacted>';return u.href;}catch{return '<redacted-url>';}})
  .replace(/(Authorization|Cookie|Set-Cookie)\s*[:=]\s*[^\r\n]*/gi,'$1: <redacted>')
  .replace(/\bBearer\s+[^\s"']+/gi,'Bearer <redacted>')
  .replace(/(mcpRelayUrl|token|access_token|code)=([^&\s"\\]+)/gi,'$1=<redacted>');
 if(secret)s=s.split(secret).join('<redacted>');
 return s.slice(0,2500);
}

import {targetEvidence,projectContext} from './action-evidence.mjs';
export function projectFailedPreflight(value){
 const {url,origin:priorOrigin,candidates,...metadata}=value??{};
 let origin;
 if(typeof(url??priorOrigin)==='string'){
  try{const target=new URL(url??priorOrigin);if(['http:','https:'].includes(target.protocol))origin=target.origin;}catch{}
 }
 const rows=Array.isArray(candidates)?candidates.slice(0,20).map(candidate=>{
  if(!candidate||typeof candidate!=='object')return {};
  const picked=Object.fromEntries(['index','visible','enabled','disabled','editable','inViewport','centerHit']
   .filter(k=>typeof candidate[k]==='boolean'||Number.isSafeInteger(candidate[k])).map(k=>[k,candidate[k]]));
  const context=projectContext(candidate.context);
  if(context)picked.context=context;
  if(candidate.actionabilityFeedback?.state==='provider-enabled-check-unavailable'){
   picked.actionabilityFeedback={state:'provider-enabled-check-unavailable'};
  }
  return picked;
 }):[];
 return {kind:'preflight',targetEvidence:targetEvidence({...metadata,candidates:rows}),...(Number.isSafeInteger(metadata.count)?{count:metadata.count}:{}),
  ...(typeof metadata.truncated==='boolean'?{truncated:metadata.truncated}:{}),
  ...(typeof metadata.sourceChanged==='boolean'?{sourceChanged:metadata.sourceChanged}:{}),candidates:rows,...(origin?{origin}:{}),
  ...(Number.isSafeInteger(metadata.count)&&metadata.count>1&&!metadata.sourceChanged?{targetFeedback:{
   state:'ambiguous',matches:metadata.count,
   next:'Inspect current candidates with preflight and narrow the locator by independently confirmed context.',
   diagnostics:['browser.inspectDOMHazards','browser.observeAria']
  }}:{})};
}
