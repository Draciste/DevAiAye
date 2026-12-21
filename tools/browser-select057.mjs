// Shared select argument and point-in-time receipt for simple actions.
import {scriptValue} from './script-data.mjs';
export function select057(value, by){
 const mode=by??'valueOrLabel';
 if(!['valueOrLabel','value','label','index'].includes(mode))throw Error('Invalid select mode');
 if(mode==='index' ? !Number.isSafeInteger(value)||value<0||value>100000 : typeof value!=='string'||value.length>100000)throw Error('Invalid select value');
 return {mode,argument:mode==='valueOrLabel'?value:{[mode]:value}};
}
export const selectBySchema057={enum:['valueOrLabel','value','label','index']};
export const selectValueSchema057={anyOf:[{type:'string',maxLength:100000},{type:'integer',minimum:0,maximum:100000}]};
// Compares only complete, single-option observations; this is not an application or server verdict.
export function selectMatch057(mode,requested,state){
 if(requested===undefined||!state||state.truncated!==false||state.stringsTruncated!==false||state.stringsAdjusted===true||state.count!==1||!Array.isArray(state.selected)||state.selected.length!==1)return 'unavailable';
 const selected=state.selected[0];
 if(!selected||typeof selected.value!=='string'||typeof selected.label!=='string'||!Number.isSafeInteger(selected.index))return 'unavailable';
 if(mode==='index')return Number.isSafeInteger(requested)?(selected.index===requested?'match':'mismatch'):'unavailable';
 if(typeof requested!=='string')return 'unavailable';
 if(mode==='value')return selected.value===requested?'match':'mismatch';
 if(mode==='label')return selected.label===requested?'match':'mismatch';
 if(mode==='valueOrLabel')return selected.value===requested||selected.label===requested?'match':'mismatch';
 return 'unavailable';
}
export function selectedOptions057(node,requireConnected){
 const el=node.tagName==='SELECT'?node:node.closest('label')?.control;
 if(!el||el.tagName!=='SELECT'||requireConnected&&(node.isConnected!==true||el.isConnected!==true))return null;
 const all=el.selectedOptions;
 let stringsTruncated=false,stringsAdjusted=false;
 const clip=text=>{
  let out='';
  for(const cp of text){if(out.length+cp.length>10000){stringsTruncated=true;break;}out+=cp;}
  const well=out.toWellFormed();
  if(well!==out)stringsAdjusted=true;
  return well;
 };
 const selected=Array.from({length:Math.min(100,all.length)},(_,i)=>({value:clip(String(all[i].value)),label:clip(String(all[i].label)),index:all[i].index}));
 return {count:all.length,selected,truncated:all.length>100,stringsTruncated,stringsAdjusted,stringsTruncatedTo:10000,stringLimitUnit:'UTF-16 code units without splitting code points'};
}
// A failed observation must not turn completed dispatch into an unknown effect.
export const selectReceiptCode057=(element,mode,requested,{requireConnected=false,stateExpression}={})=>`let selection={mode:${scriptValue(mode)},observation:'unavailable',match:'unavailable',matchMeaning:'Point-in-time selected option comparison only; application and server acceptance not checked.',applicationPostcondition:'not-checked'};try{const state=${stateExpression??`await ${element}.evaluate((${selectedOptions057.toString()}),${requireConnected})`};if(state)selection={...selection,observation:'observed-after-dispatch',...state,match:(${selectMatch057.toString()})(${scriptValue(mode)},${scriptValue({requested})}.requested,state)};}catch{}`;

// Runs against the same select as the action. Duplicate labels and a value
// colliding with another label must not silently resolve by document order.
export function unambiguousOption(node,{mode,value,selected=false,inspect=false}){
 if(node?.localName!=='select'||!node.isConnected)return false;
 let found=0,disabled=false;
 for(const o of node.options){
  if(mode==='index'?o.index===value:mode==='value'?o.value===value:mode==='label'?o.label===value:o.value===value||o.label===value){
   if(inspect)disabled=node.matches(':disabled')||o.matches(':disabled');
   if(++found>1||selected&&!o.selected)return false;
  }
 }
 return found===1&&disabled?'disabled':found===1;
}
