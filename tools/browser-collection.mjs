import {createHash,randomUUID} from 'node:crypto';
import {collectRows,collectionProvider} from './collection-runtime.mjs';
import {checkReadOptions} from './read-contract.mjs';
import {scriptValue} from './script-data.mjs';
import {runTargetRead,passiveReadGap} from './browser-read-failure.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {visibleTextSource} from './field-runtime.mjs';
import {projectPredicateEvidence,projectPostconditionReason} from './error-redaction.mjs';

const css={type:'string',minLength:1,maxLength:2048,pattern:'\\S'};
const natural=(minimum,maximum)=>({type:'integer',minimum,maximum});
const uuid='[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}';
const snapshot={type:'string',pattern:'^'+uuid+'$'};
const limit=natural(1,100);
import {indicatorNames} from './collection-feedback.mjs';
const indicators=Object.fromEntries(indicatorNames.map(name=>[name,css]));
const table={type:'object',additionalProperties:false,properties:{
 columns:{type:'array',items:natural(0,255),minItems:1,maxItems:8,uniqueItems:true},
 exact:{type:'object',additionalProperties:false,required:['column','text'],properties:{
  column:natural(0,255),text:{type:'string',minLength:1,maxLength:256,pattern:'\\S'}}}
},description:'Include DOM table coordinates, layout counts, optional zero-based columns and exact case-sensitive cell evidence. Preserve punctuation and source order. No row filtering.'};
const queryProperties={
 table,publicIdParameters:{type:'array',minItems:1,maxItems:4,uniqueItems:true,items:{enum:['documentId','documentid','documentID','id','record','item','page','year','book','image','p','vol']},
  description:'For public records only. Show single numeric values of these identifiers. Other query values remain omitted.'},
 selector:{...css,description:'One region in the light DOM of the main document. Native CSS.'},
 rows:{...css,description:'Native CSS relative to the selected region. Use the actual work, result row or suggestion, not every linked attachment.'},
 kind:{enum:['links','records','suggestions']},keyAttribute:{type:'string',pattern:'^(?:id|data-[A-Za-z0-9_.:-]{1,60})$'},
 labelSelector:css,linkSelector:css,input:css,context:{type:'boolean',description:'Include bounded section heading and enclosing text separately from each label.'},
 indicators:{type:'object',properties:indicators,additionalProperties:false,minProperties:1,
  description:'Native CSS for independent document-level readbacks. Use public text only. Counts and selected indicators are evidence, not inferred totals.'},
 maxRows:natural(1,5000),budgetMs:natural(10,1500)
};
export const observationSchema={
 type:'object',properties:{...queryProperties,limit,waitForChangeMs:natural(100,5000)},additionalProperties:false,
 required:['selector','rows'],description:'Read this collection before and after the command. Does not replace the required postcondition or authorize replay.'
};
import {inspectResearchSurface,researchSchema} from './research-surface.mjs';
export const collectionSchemas={
 inspectResearchSurface:researchSchema,
 observeCollection:{type:'object',additionalProperties:false,
  properties:{...queryProperties,limit,recheckAfterMs:{...natural(50,15000),description:'Wait once and repeat only this read. Preserve the first measurement. Not available on a cursor or compareTo call.'},compareTo:snapshot,cursor:{type:'string',pattern:'^'+uuid+'\\.[1-9][0-9]{0,3}$'}},
  oneOf:[{required:['selector','rows'],not:{anyOf:[{required:['cursor']},{required:['compareTo','recheckAfterMs']}]}},{required:['cursor'],maxProperties:2,
    not:{anyOf:[...Object.keys(queryProperties),'compareTo','recheckAfterMs'].map(k=>({required:[k]}))}}]},
 followCollectionLink:{type:'object',additionalProperties:false,required:['linkRef','expectedOrigin','confirmPublicNavigation','goal'],
  description:'Navigate the same claimed tab to an issued public HTTP(S) destination after revalidation. This navigates directly and never activates page handlers.',
  properties:{id:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,96}$'},linkRef:{type:'string',pattern:'^'+uuid+'\\.'+uuid+'$'},
   expectedOrigin:{type:'string',minLength:8,maxLength:1024},confirmPublicNavigation:{const:true},
   timeoutMs:natural(100,30000),
   goal:{type:'object',required:['selector','text'],additionalProperties:false,
    properties:{selector:css,text:{type:'string',minLength:1,maxLength:2048},textMode:{enum:['equals','rendered-equals']}},
    description:'One visible, exact content marker on the opened page. Confirm the document identity independently.'}}}
};
const binding=(guard,tabId)=>createHash('sha256').update(JSON.stringify([guard.session,guard.connection,guard.generation,tabId])).digest('hex');
// Query identity is independent of the order of object properties.
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?
 Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const queryOptions=o=>Object.fromEntries(Object.keys(queryProperties).filter(k=>o[k]!==undefined).map(k=>[k,canonical(o[k])]));
function providerCall(params,follow='undefined'){
 return `(${collectionProvider.toString()})(target,${scriptValue(params)},(${collectRows.toString()}),readTrustedTarget,${follow})`;
}
const refusal=(reason,code='COLLECTION_REFERENCE_UNAVAILABLE')=>Object.assign(
 Error('No navigation was issued. Inspect the original collection and the current document before selecting a public link.'),
 {code,dispatch:'not-attempted',effectUnknown:false,diagnostic:{kind:'collection',phase:'admission',reason}});
async function readCollection(tabId,options={},allowedOrigin){
  checkReadOptions('observeCollection',collectionSchemas.observeCollection,options);
  const guard=originalClaimGuard083(this,tabId);
  const {limit=24,cursor,compareTo}=options;
  const [reference,offset]=cursor?.split('.')??[];
  const p={...(allowedOrigin?{allowedOrigin}:{}),id:randomUUID(),linkIds:Array.from({length:limit},()=>randomUUID()),binding:binding(guard,tabId),limit,
   ...(reference?{reference,offset:Number(offset)}:{query:{kind:'records',maxRows:1000,budgetMs:400,context:false,...queryOptions(options)}}),
   ...(compareTo?{compareTo}:{})};
  const result=await runTargetRead(this,tabId,'return await '+providerCall(p)+';',
   {admissionGuard:guard.check,sensitiveCode:true,timeoutMs:8000},{trustedDocument:true});
  guard.check();
  if(!result||!['observed','missing-region','ambiguous-region','invalid-selector','document-or-route-changed','scope-changed',
   'reference-unavailable','source-unavailable','source-changed','cursor-out-of-range','collection-changed'].includes(result.state))
   throw refusal('unverified-output','COLLECTION_OBSERVATION_FAILED');
  return {kind:'collection-observation',tabId,...result,
   ...(result.state==='observed'?{references:'Only on this tab and claim, in this provider process, until replacement, navigation, eviction or ten minutes. Comparisons can cross documents of the same origin.'}:
    {next:'Inspect the same tab, selector and goal before taking a fresh sample. Missing, busy and invalid regions are not empty results.'})};
 }
export const collectionMethods={
 inspectResearchSurface,
 async observeCollection(tabId,options={}){
  if(!Object.hasOwn(options??{},'recheckAfterMs'))return readCollection.call(this,tabId,options);
  checkReadOptions('observeCollection',collectionSchemas.observeCollection,options);
  const {recheckAfterMs,...input}=structuredClone(options),guard=originalClaimGuard083(this,tabId);
  const first=await readCollection.call(this,tabId,input);
  if(first.state!=='observed')return first;
  const step=item=>({state:item.state,window:item.window,disposition:item.disposition,metrics:item.metrics,
    links:item.counts?.linkOccurrences,distinct:item.counts?.distinctExactTargets});
  const started=performance.now();
  await new Promise(resolve=>setTimeout(resolve,recheckAfterMs));
  const evidence={requestedDelayMs:recheckAfterMs,elapsedToRecheckMs:Math.round(performance.now()-started),
   first:step(first),action:'none',current:'unverified'};
  let after;
  try{
   guard.check();
   after=await readCollection.call(this,tabId,{...input,compareTo:first.snapshot});
   guard.check();
  }catch(error){
   Object.assign(evidence,passiveReadGap(error));
  }
  if(after?.state==='observed')return {...after,recheck:{...evidence,second:step(after),current:'second-sample',
    sameMountedSample:after.comparison?.sameSampledRows??null,serverComplete:'unverified'}};
  // Keep the readable prefix but never issue stale references as current.
  const items=first.items.map(({destination,...row})=>{
   if(!destination)return row;
   const {linkRef,...info}=destination;
   return {...row,destination:{...info,follow:'ineligible'}};
  });
  return {kind:first.kind,tabId,state:'recheck-unavailable',items:[],recheck:{...evidence,first:{...evidence.first,items},
   second:{state:after?.state??'unavailable'}},next:evidence.next??'First observation only. Reconcile this tab before a fresh read. Do not resubmit.'};
 },
 async followCollectionLink(tabId,options={}){
  checkReadOptions('followCollectionLink',collectionSchemas.followCollectionLink,options);
  const guard=originalClaimGuard083(this,tabId);
  const {expectedOrigin,linkRef,goal,timeoutMs=10000,id}=options;
  const parsed=URL.parse(expectedOrigin);
  if(!parsed||!['https:','http:'].includes(parsed.protocol)||parsed.origin!==expectedOrigin)throw refusal('invalid-origin','INVALID_ARGUMENT');
  const [reference,token]=linkRef.split('.');
  const params={binding:binding(guard,tabId),reference,token,expectedOrigin};
  const follow=`async (href,source)=>{
   const end=Date.now()+${timeoutMs};
   let response,dest;
   try{response=await target.goto(href,{waitUntil:'domcontentloaded',timeout:${timeoutMs}});}
   catch{return {verified:false,state:'navigation-interrupted',dispatch:'attempted-effect-unknown'};}
   const incomplete=reason=>({verified:false,state:'goal-unconfirmed',dispatch:'completed',
    reason,check:{matched:null,complete:false},destination:dest??null});
   try{
    const landed=await readTrustedTarget();
    if(!landed?.document||!landed?.url)return incomplete('observation-failed');
    const url=new URL(landed.url);
    const status=response?.status()??null;
    dest={origin:url.origin,exact:href===landed.url,status,documentChanged:landed.document!==source.document};
    if(url.origin!==${scriptValue(expectedOrigin)})return incomplete('url-not-matched');
    if(status!==null&&status>=400)return incomplete('navigation-http-error');
    const goal=${scriptValue({...goal,textMode:goal.textMode??'rendered-equals'})};
    const loc=target.locator(goal.selector);
    let sample,reason;
    do{
     const count=await loc.count();
     if(Date.now()>=end)return incomplete('observation-after-deadline');
     sample=count===1?await loc.evaluate(${visibleTextSource},goal,{timeout:Math.max(1,end-Date.now())})
       :{reason:count?'selector-ambiguous':'selector-not-found',matched:false};
     if(sample.matched===true||Date.now()>=end)break;
     await new Promise(resolve=>setTimeout(resolve,Math.min(100,Math.max(1,end-Date.now()))));
    }while(Date.now()<end);
    const current=await readTrustedTarget();
    if(landed.document!==current.document||landed.url!==current.url)return incomplete('source-changed');
    if(Date.now()>=end)reason='observation-after-deadline';
    else if(sample.incomplete||sample.matched!==true)reason=sample.reason||'predicate-not-matched';
    const complete=!sample.incomplete&&typeof sample.matched==='boolean';
    const check={complete,matched:complete?sample.matched:null,visible:sample.visible,
      sampledUnits:sample.sampledUnits,textBound:sample.textBound,sampleReason:sample.reason};
    return {verified:!reason,state:reason?'goal-unconfirmed':'goal-observed',dispatch:'completed',destination:dest,
     ...(reason?{reason,check}:{}),meaning:'Same-tab navigation and a scoped marker. No inference about file bytes, edition or server commit.'};
   }catch{return incomplete(Date.now()>=end?'observation-after-deadline':'observation-failed');}
  }`;
  const code=`async target=>await ${providerCall(params,follow)}`;
  return this.effect(tabId,{id,summary:'Follow a selected collection link',code,sensitiveCode:true,timeoutMs:timeoutMs+8000},guard,null,{
   checkActionResult:row=>{
    if(row?.dispatch==='not-attempted')throw refusal(row.state);
    if(row?.state==='goal-unconfirmed'&&row.dispatch==='completed'&&row.verified===false)throw Object.assign(Error('Navigation returned without a timely, confirmed match. Read the resulting document before any retry.'),{
     code:'ACTION_POSTCONDITION_NOT_OBSERVED',dispatch:'completed',stage:'application-verification',effectUnknown:false,
     applicationVerification:'not-observed',postconditionCheck:{mode:'state',baselineSatisfied:null,
      reason:projectPostconditionReason(row.reason,'predicate-not-matched'),...projectPredicateEvidence({...row.check,late:row.reason==='observation-after-deadline'})}});
    if(!row?.verified)throw Object.assign(Error('Navigation outcome unavailable. Check this tab and any transfer before continuing.'),{
     code:'COLLECTION_NAVIGATION_UNCERTAIN',effectUnknown:true});
   }
  });
 }
};

import {actionCollectionSummary} from './collection-feedback.mjs';
export async function beginCollectionObservation(client,tabId,options,guard,sourceURL){
 if(!options)return;
 const {waitForChangeMs=0,...query}=options;
 const source=URL.parse(sourceURL);
 if(!source||!['https:','http:'].includes(source.protocol))throw refusal('scope-changed','COLLECTION_BASELINE_UNAVAILABLE');
 const observe=input=>readCollection.call(client,tabId,input,source.origin);
 const before=await observe(query);
 guard.check();
 if(!['observed','missing-region'].includes(before.state))
  throw refusal(before.state,'COLLECTION_BASELINE_UNAVAILABLE');
 return async({unconfirmed=false}={})=>{
  const start=performance.now();
  let after={state:'unavailable'};
  // Lost transport replies can leave the provider busy. Keep the comparison
  // handle but do not dispatch another command while that is unresolved.
  if(!unconfirmed)try{
   do{
    guard.check();
    after=await observe({...query,...(before.snapshot?{compareTo:before.snapshot}:{})});
    guard.check();
    if(after.state==='observed'&&!after.busy&&(
     before.state!=='observed'||after.comparison?.sameSampledRows===false||after.comparison?.metricChanges?.length||after.comparison?.controlChanges?.length))break;
    if(!['observed','missing-region'].includes(after.state))break;
    const left=waitForChangeMs-(performance.now()-start);
    if(left<100)break;
    await new Promise(resolve=>setTimeout(resolve,100));
   }while(performance.now()-start<waitForChangeMs);
  }catch{after={state:'unavailable'};}
  const elapsed=Math.round(performance.now()-start);
  const summary=actionCollectionSummary({before,after,observationMs:elapsed});
  return {summary,observationMs:elapsed,before,after,meaning:'Separate reads, not an atomic action or evidence of causation. The optional wait bounds polling, not provider transport.'};
 };
}
