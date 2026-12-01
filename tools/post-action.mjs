import {scriptValue} from './script-data.mjs';
import {fieldRuntimeSource} from './field-runtime.mjs';
export function postActionCode(options){
 if(options===undefined)return 'undefined';
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['selector','exclude','maxNodes','maxChars','maxItems','collectControls','full','acknowledgeCost'].includes(k)))throw Error('Invalid post-action observation');
 const selector=options.selector??'body',exclude=options.exclude??[];if(typeof selector!=='string'||!selector.trim()||selector.length>4096||!Array.isArray(exclude)||exclude.length>30||exclude.some(x=>typeof x!=='string'||!x||x.length>4096))throw Error('Invalid post-action scope');
 const req={selector,exclude,maxNodes:options.maxNodes??(options.full?50000:2000),maxChars:options.maxChars??(options.full?64000:2000),maxItems:options.maxItems??(options.full?500:25),collectControls:options.collectControls??false,includeFormValues:false};
 for(const [key,max]of [['maxNodes',100000],['maxChars',100000],['maxItems',1000]])if(!Number.isSafeInteger(req[key])||req[key]<1||req[key]>max)throw Error('Invalid post-action '+key);
 if(typeof req.collectControls!=='boolean'||options.full!==undefined&&typeof options.full!=='boolean')throw Error('Invalid post-action options');if(options.full===true&&options.acknowledgeCost!==true)throw Error('Full post-action observation requires acknowledgeCost:true');
 return `await (async()=>{try{return await target.evaluate(req=>{const roots=document.querySelectorAll(req.selector);if(roots.length!==1)return {state:'unavailable',reason:roots.length?'scope_ambiguous':'scope_missing'};const result=${fieldRuntimeSource}(req,roots[0]);if(result.error)return {state:'unavailable',reason:result.error};if(result.coverage?.endReason==='scope-excluded')return {state:'unavailable',reason:'scope-excluded',result};return {state:'observed',result};},${scriptValue(req)});}catch{return {state:'unavailable',reason:'observation_failed_after_confirmed_action'};}})()`;
}
