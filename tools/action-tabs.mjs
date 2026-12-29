import {documentMarkerSource,markerSchema} from './document-marker.mjs';
import {randomUUID} from 'node:crypto';
import {rememberScopedPopups092} from './extension-page-provider092.mjs';
import {targetClock} from './target-clock.mjs';
import {scriptValue} from './script-data.mjs';
import {dataProperty066 as get} from './data-boundary066.mjs';

export const popupObservationSchema={type:'object',additionalProperties:false,
 properties:{windowMs:{type:'integer',minimum:50,maximum:3000},expectedOrigin:{type:'string',minLength:8,maxLength:1024},
  marker:markerSchema},
 if:{required:['marker']},then:{required:['expectedOrigin']},
 description:'Observe popup events from this Page only. Optional marker on the expected HTTP(S) origin. No automatic claim or close.'};

async function watchAction(target,perform,register,options,nonce,expected,sampleDocument,now,pause){
 const children=[],windowMs=options.windowMs??300;
 let armed=false,count=0,openedAt;
 const onPopup=p=>{
  // A pending postcondition can outlive the observation and keep this listener
  // attached. Count only events observed inside the original command window.
  if(!armed||now()-openedAt>=windowMs)return;
  count=Math.min(1000,count+1);
  if(children.length<8)children.push(p);
 };
 const begin=()=>{armed=true;openedAt=now();};
 target.on('popup',onPopup);
 let result;
 try{
  result=await perform(begin);
  if(!armed||!result)return result;
  const wait=windowMs-(now()-openedAt);
  if(wait>0)await pause(wait);
 }finally{target.off('popup',onPopup);}
 const bounded=async fn=>{
  let timer;
  try{return await Promise.race([fn(),new Promise(done=>{timer=setTimeout(()=>done(null),400);})]);}
  catch{return null;}finally{clearTimeout(timer);}
 };
 try{
 const observed=await Promise.all(children.map(async child=>{
  if(child.isClosed())return {source:'popup-event',state:'closed'};
  if(child.context()!==target.context()||await bounded(()=>child.opener())!==target)
   return {source:'popup-event',state:'opener-unverified'};
  const url=child.url(),origin=new URL(url).origin;
  const matched=options.expectedOrigin&&origin===options.expectedOrigin&&/^https?:/.test(url);
  const marker=matched&&options.marker?await bounded(async()=>
    (await child.evaluate(sampleDocument,options)).marker):'not-checked';
  if(child.isClosed()||child.url()!==url)return {source:'popup-event',state:'changed'};
  return {source:'popup-event',state:'opener-matched',origin:!options.expectedOrigin?'not-checked':matched?'matched':'different',
   marker:marker??'unavailable'};
 }));
 const permit=children.filter((_,index)=>observed[index].state==='opener-matched');
 const references=register(target,permit,nonce,expected);
 for(const ref of references){
  const child=permit[Number(ref.ref.split(':')[1])];
  if(child)observed[children.indexOf(child)].reference=ref;
 }
 return {...result,actionTabs:{count,children:observed}};
 }catch{return {...result,actionTabs:{count,state:'sampling-unavailable'}};}
}

export function popupCommand(code,o,guard,tabId){
 if(!o)return code;
 if(o.expectedOrigin!==undefined){
  let origin;
  try{origin=new URL(o.expectedOrigin).origin;}catch{}
  if(!origin||o.expectedOrigin!==origin||!/^https?:/.test(origin))
   throw Object.assign(Error('Expected origin must be an HTTP(S) origin without path or parameters'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 }
 const expected=typeof guard.generation==='string'?{binding:guard.connection,tabId,generation:guard.generation}:null;
 return `async target=>{${targetClock}return await (${watchAction.toString()})(target,async begin=>(${code})(target,begin),(${rememberScopedPopups092.toString()}),${scriptValue(o)},${scriptValue(randomUUID())},${scriptValue(expected)},${documentMarkerSource},now,pause);}`;
}

export function projectActionTabs(raw){
 const count=get(raw,'count'),rows=get(raw,'children'),n=get(rows,'length');
 if(get(raw,'state')==='sampling-unavailable'&&Number.isInteger(count)&&count>=0&&count<=1000)
  return {kind:'action-popup-observation',count,state:'sampling-unavailable',automaticReplay:false};
 if(!Number.isInteger(count)||count<0||count>1000||!Array.isArray(rows)||n!==Math.min(8,count))return;
 const children=[];
 for(let i=0;i<n;i++){
  const item=get(rows,i),state=get(item,'state');
  if(!['opener-matched','closed','changed','opener-unverified'].includes(state))return;
  const out={state,source:'popup-event'};
  if(state==='opener-matched'){
   const v=get(item,'reference'),ref=get(v,'ref'),expiresAtUTC=get(v,'expiresAtUTC');
   if(typeof ref==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}:[0-7]$/.test(ref)&&
     typeof expiresAtUTC==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(expiresAtUTC))
    out.reference={ref,expiresAtUTC};
   const origin=get(item,'origin'),marker=get(item,'marker');
   out.origin=['matched','different'].includes(origin)?origin:'not-checked';
   out.marker=out.origin==='matched'&&['observed','missing','hidden','mismatch','ambiguous','changed','invalid-selector','unavailable'].includes(marker)?marker:'not-checked';
  }
  children.push(out);
 }
 return {kind:'action-popup-observation',count,children,truncated:count>n,causality:'unverified',
  next:'Check claimScopedPopup on the original opener with its short-lived reference. A popup does not verify the opener postcondition or authorize closing a tab.',
  automaticReplay:false};
}

export function formRoute(c){
 const kind=get(c,'formRoute');
 if(!['https-to-http','http','https','other'].includes(kind))return;
 return {formRoute:kind,source:'declared form target only',dispatch:'unverified',
  ...(kind==='https-to-http'?{next:'Potential insecure form transition. Inspect the browser warning. Do not send again or continue past a warning.'}:{})};
}
