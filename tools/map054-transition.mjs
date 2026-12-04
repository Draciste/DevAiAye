import {withinCodePoints} from './utf16-slice.mjs';

const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
export function validateMapTransition(o){
 if(o===undefined)return;
 if(!object(o)||Object.keys(o).some(k=>!['hash','queryKeys','guard'].includes(k))||o.hash!==undefined&&typeof o.hash!=='boolean')throw Error('Invalid bounded expected URL transition');
 const {queryKeys=[]}=o;
 if(!Array.isArray(queryKeys)||queryKeys.length>16||queryKeys.some(k=>typeof k!=='string'||!k.length||!withinCodePoints(k,128))||new Set(queryKeys).size!==queryKeys.length)throw Error('Invalid bounded expected URL transition query keys');
 const g=o.guard;
 if(!object(g)||Object.keys(g).some(k=>!['selector','read','attribute','value'].includes(k))||typeof g.selector!=='string'||!withinCodePoints(g.selector,1024)||!g.selector.trim()||!['text','attribute'].includes(g.read)||typeof g.value!=='string'||!g.value.length||!withinCodePoints(g.value,1024)||g.read==='attribute'&&(typeof g.attribute!=='string'||!/^[A-Za-z_:][A-Za-z0-9_.:-]{0,127}$/.test(g.attribute))||g.read==='text'&&g.attribute!==undefined)throw Error('Expected URL transition requires an explicit application guard');
}
export function permitsMapURL(before,after,policy){
 if(before===after)return true;if(!policy)return false;
 try{
  const a=new URL(before),b=new URL(after);
  if(!['http:','https:'].includes(a.protocol)||a.origin!==b.origin||a.pathname!==b.pathname||a.username!==b.username||a.password!==b.password||!policy.hash&&a.hash!==b.hash)return false;
  const allowed=new Set(policy.queryKeys??[]);
  for(const key of new Set([...a.searchParams.keys(),...b.searchParams.keys()]))if(!allowed.has(key)&&JSON.stringify(a.searchParams.getAll(key))!==JSON.stringify(b.searchParams.getAll(key)))return false;
  return true;
 }catch{return false;}
}
// Serialized into the page. A matched guard is a caller-selected observation,
// not a guarantee of semantic app identity or atomicity across separate calls.
export function map054GuardRuntime(g){
 const source={document:String(performance.timeOrigin),url:location.href};
 try{
  const matches=document.querySelectorAll(g.selector);if(matches.length!==1)return {...source,matched:false,reason:'guard-not-unique'};
  const e=matches[0],r=e.getBoundingClientRect(),s=getComputedStyle(e);
  if(r.width<=0||r.height<=0||s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse')return {...source,matched:false,reason:'guard-not-visible'};
  const visibleText=e.innerText??(e.children.length===0?e.textContent:undefined);
  const value=g.read==='attribute'?e.getAttribute(g.attribute):visibleText?.trim();
  return {...source,matched:value===g.value,reason:'guard-value-check'};
 }catch{return {...source,matched:false,reason:'guard-unavailable'};}
}
export const mapTransitionSchema={type:'object',additionalProperties:false,required:['guard'],properties:{hash:{type:'boolean'},queryKeys:{type:'array',maxItems:16,uniqueItems:true,items:{type:'string',minLength:1,maxLength:128}},guard:{type:'object',additionalProperties:false,required:['selector','read','value'],properties:{selector:{type:'string',minLength:1,maxLength:1024,pattern:'\\S'},read:{enum:['text','attribute']},attribute:{type:'string',pattern:'^[A-Za-z_:][A-Za-z0-9_.:-]{0,127}$'},value:{type:'string',minLength:1,maxLength:1024}},if:{properties:{read:{const:'attribute'}}},then:{required:['attribute']},else:{not:{required:['attribute']}}}}};
