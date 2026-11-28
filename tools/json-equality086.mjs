import {inspectData066,stringifyData066,dataError066} from './data-boundary066.mjs';

// Validate inert JSON before reading fields. Unlike JSON.stringify, comparison
// must not silently erase undefined/functions, holes, accessors or extra keys.
export function jsonSnapshot086(value,options={}){
 inspectData066(value,options);
 const stack=[value];
 while(stack.length){const v=stack.pop();if(v===null)continue;if(typeof v!=='object'){if(!['string','number','boolean'].includes(typeof v))throw dataError066('non-json-value');continue;}
  const array=Array.isArray(v),keys=Reflect.ownKeys(v);if(array&&keys.length!==v.length+1)throw dataError066('non-json-array');
  for(const key of keys){if(array&&key==='length')continue;const d=Object.getOwnPropertyDescriptor(v,key);if(typeof key!=='string'||!d||!Object.hasOwn(d,'value')||!d.enumerable||array&&!/^(0|[1-9]\d*)$/.test(key))throw dataError066('non-json-property');stack.push(d.value);}
 }
 return JSON.parse(stringifyData066(value,options));
}
// Inputs are snapshots obtained through jsonSnapshot086, so reflection and
// property reads cannot execute user code. Object member order is immaterial.
export function equalJSONSnapshots086(a,b){
 const stack=[[a,b]];
 while(stack.length){const [x,y]=stack.pop();if(x===y)continue;if(x===null||y===null||typeof x!=='object'||typeof y!=='object'||Array.isArray(x)!==Array.isArray(y))return false;
  const keys=Object.keys(x);if(keys.length!==Object.keys(y).length)return false;for(const key of keys){if(!Object.hasOwn(y,key))return false;stack.push([x[key],y[key]]);}
 }
 return true;
}
