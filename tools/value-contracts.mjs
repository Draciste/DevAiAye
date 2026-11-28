import {types} from 'node:util';
// Small host-side contracts; data is never promoted to authority or executed.
export function assertFiniteJSON(value,{maxNodes=1000000,maxDepth=128}={}){
 if(!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>2000000||!Number.isSafeInteger(maxDepth)||maxDepth<0||maxDepth>256)throw Error('Invalid JSON work budget');
 const stack=[[value,0,false]],active=new Set();let nodes=0;
 while(stack.length){const [v,depth,exit]=stack.pop();if(exit){active.delete(v);continue;}if(++nodes>maxNodes||depth>maxDepth)throw Error('JSON work budget exceeded');
  if(v===null||typeof v==='string'||typeof v==='boolean')continue;
  if(typeof v==='number'){if(!Number.isFinite(v))throw Error('Finite JSON numbers required');continue;}
  if(!v||typeof v!=='object'||types.isProxy(v)||(Array.isArray(v)?Object.getPrototypeOf(v)!==Array.prototype:Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null))throw Error('Finite inert JSON data required');
  if(active.has(v))throw Error('Cyclic JSON objects unsupported');active.add(v);stack.push([v,depth,true]);
  const array=Array.isArray(v);
  if(array&&v.length>maxNodes-nodes)throw Error('JSON work budget exceeded');
  const keys=Reflect.ownKeys(v);
  if(keys.length-(array?1:0)>maxNodes-nodes)throw Error('JSON work budget exceeded');
  if(array&&(keys.length!==v.length+1||keys.at(-1)!=='length'))throw Error('Sparse or extended JSON arrays unsupported');
  for(const [index,key] of keys.entries()){
   if(array&&key==='length')continue;
   if(typeof key!=='string'||array&&key!==String(index))throw Error('Only JSON property keys supported');
   const d=Object.getOwnPropertyDescriptor(v,key);
   if(!d?.enumerable||!Object.hasOwn(d,'value'))throw Error('Only enumerable JSON data properties supported');
   stack.push([d.value,depth+1]);
  }
 }
 return value;
}
