import {inspectData066} from './data-boundary066.mjs';
export const resultModes087=Object.freeze({stats:{allowed:['mode'],required:[]},read:{allowed:['handle','mode','offset','maxChars','release'],required:['handle']},inspect:{allowed:['handle','mode'],required:['handle']},select:{allowed:['handle','mode','query'],required:['handle','query']},export:{allowed:['handle','mode','output'],required:['handle','output']},release:{allowed:['handle','mode'],required:['handle']}});
const keys=['handle','mode','offset','maxChars','release','query','output'];
export const resultModeSchema087={allOf:[
 ...Object.entries(resultModes087).map(([mode,c])=>({if:mode==='read'?{anyOf:[{not:{required:['mode']}},{required:['mode'],properties:{mode:{const:mode}}}]}:{required:['mode'],properties:{mode:{const:mode}}},then:{required:c.required,not:{anyOf:keys.filter(k=>!c.allowed.includes(k)).map(k=>({required:[k]}))}}})),
 {if:{required:['release'],properties:{release:{const:true}}},then:{not:{anyOf:[{required:['offset']},{required:['maxChars']}]}}}
]};
export function validateResultMode087(a){
 inspectData066(a,{maxBytes:262144,maxNodes:10000,maxDepth:32,phase:'input'});
 const invalid=(field,message)=>Object.assign(Error(message),{code:'INVALID_MCP_INPUT',dispatch:'not-attempted',effectUnknown:false,diagnostic:{kind:'result-mode087',phase:'input',reason:'invalid-mode-options',field,next:'Use the selected result mode schema; no retained result was consumed or released.'}});
 if(!a||typeof a!=='object'||Array.isArray(a))throw invalid('request','Result request must be an object');
 const mode=a.mode===undefined?'read':a.mode,c=Object.hasOwn(resultModes087,mode)?resultModes087[mode]:null;if(!c)throw invalid('mode','Unknown result mode');
 for(const key of Object.keys(a))if(!c.allowed.includes(key))throw invalid(key,'Invalid option '+key+' for result mode '+mode);
 for(const key of c.required)if(a[key]===undefined)throw invalid(key,'Result mode '+mode+' requires '+key);
 if(a.release===true&&(Object.hasOwn(a,'offset')||Object.hasOwn(a,'maxChars')))
  throw invalid('release','Read a result page or release the result in a separate request');
 return mode;
}
