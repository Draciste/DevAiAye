import {hasIdentityText,withinCodePoints} from './utf16-slice.mjs';

const labels={
 type:'array',minItems:2,maxItems:32,uniqueItems:true,
 items:{type:'string',minLength:1,maxLength:160,pattern:'\\S'}
};
export const orderCheckSchema={
 type:'object',additionalProperties:false,required:['selector','before','after'],
 description:'For drag only. Require a changed permutation of distinct rendered labels in main-document CSS order. Checks every label and the exact count before moving, before pressing and after release. Does not verify persistent storage.',
 properties:{selector:{type:'string',minLength:1,maxLength:4096,pattern:'\\S'},before:labels,after:labels}
};

export function validateOrderCheck(kind,check){
 if(check===undefined)return;
 const valid=xs=>Array.isArray(xs)&&xs.length>=2&&xs.length<=32&&new Set(xs).size===xs.length&&
  Array.from(xs).every(s=>hasIdentityText(s)&&s.trim()===s&&withinCodePoints(s,160));
 if(kind!=='drag'||!check||typeof check!=='object'||Array.isArray(check)||
    Object.keys(check).some(key=>!Object.hasOwn(orderCheckSchema.properties,key))||
    !orderCheckSchema.required.every(key=>Object.hasOwn(check,key))||
    !hasIdentityText(check.selector)||!withinCodePoints(check.selector,4096)||
    !valid(check.before)||!valid(check.after)||check.before.length!==check.after.length||
    check.after.some(s=>!check.before.includes(s))||check.after.every((s,i)=>check.before[i]===s)){
  throw Object.assign(Error('orderCheck requires drag, a CSS selector and a changed permutation of 2 to 32 distinct nonblank rendered labels without outer whitespace.'),{
   code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false
  });
 }
}

// One synchronous sample in the page. Return positions and counts only.
// A text match on the first column can survive the loss of the second.
export function sampleOrder({selector,expected,documentId,url},readVisible){
 const same=()=>documentId===String(performance.timeOrigin)&&url===location.href;
 if(!same())return {matched:null,reason:'source-changed'};
 let nodes;
 try{nodes=Document.prototype.querySelectorAll.call(document,selector);}
 catch{return {matched:null,reason:'invalid-selector'};}
 const count=nodes.length;
 if(count!==expected.length)return {matched:false,count,reason:'count-mismatch'};
 for(let i=0;i<count;i++){
  const value=readVisible(nodes[i],expected[i],'rendered-equals');
  if(value?.incomplete||value?.matched===null)return {matched:null,count,index:i,reason:'item-unverified'};
  if(value?.matched!==true||value.visible!==true)return {matched:false,count,index:i,reason:'item-mismatch'};
 }
 return same()?{matched:true,count}:{matched:null,reason:'source-changed'};
}
