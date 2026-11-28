import {parseJSON066} from './data-boundary066.mjs';
import {sliceUTF16} from './utf16-slice.mjs';
import {open} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const MAX_FILE_BYTES=4*1024*1024;
const utf8Size=value=>Buffer.byteLength(JSON.stringify(value));
const pointerKey=key=>key.replace(/~/g,'~0').replace(/\//g,'~1');
const isIntegerIn=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;

// Property names can themselves contain sensitive content, even without values.
export function inspectStructuredJSON(value,{maxDepth=5,maxNodes=300,maxBytes=32768,includeValues=false,acknowledgeContent=false,maxValueChars=120}={}){
 if(!isIntegerIn(maxDepth,0,30)||!isIntegerIn(maxNodes,1,10000)||!isIntegerIn(maxBytes,512,262144)||!isIntegerIn(maxValueChars,0,4096)||typeof includeValues!=='boolean'||typeof acknowledgeContent!=='boolean')throw new TypeError('Invalid inspection options');
 if(includeValues&&!acknowledgeContent)throw new Error('Scalar values require acknowledgeContent');
 const out={kind:'structured-json',warning:includeValues?'Property names and scalar values may contain sensitive content.':'Property names may contain sensitive content.',complete:true,truncation:[],nodes:[]};
 let nodeBytes=0;
 const stack=[{value,path:'',depth:0,ancestors:new Set()}];
 while(stack.length){
  if(out.nodes.length>=maxNodes){out.complete=false;if(!out.truncation.includes('nodes'))out.truncation.push('nodes');break;}
  const current=stack.pop(),v=current.value;
  let type=v===null?'null':Array.isArray(v)?'array':typeof v;
  if(!['null','array','object','string','number','boolean'].includes(type)||type==='number'&&!Number.isFinite(v))throw new TypeError('Input must contain only JSON values');
  const entry={path:current.path,type};let children=[];
  if(type==='array'||type==='object'){
   if(current.ancestors.has(v))throw new TypeError('Input must not contain cycles');
   const proto=Object.getPrototypeOf(v);
   if(type==='object'&&proto!==Object.prototype&&proto!==null||type==='array'&&proto!==Array.prototype)throw new TypeError('Input must contain only plain JSON containers');
   const descriptors=Object.getOwnPropertyDescriptors(v), keys=Object.keys(v);
   if(Reflect.ownKeys(v).some(k=>typeof k==='symbol')||keys.some(k=>!Object.hasOwn(descriptors[k],'value'))||type==='array'&&(Reflect.ownKeys(v).length!==keys.length+1||keys.length!==v.length||keys.some((k,i)=>k!==String(i))))throw new TypeError('Input must contain only plain JSON properties');
   if(type==='object'&&Reflect.ownKeys(v).length!==keys.length)throw new TypeError('Input must contain only enumerable JSON properties');
   entry.count=keys.length;
   if(keys.length&&current.depth>=maxDepth){out.complete=false;if(!out.truncation.includes('depth'))out.truncation.push('depth');}
   else{const ancestors=new Set(current.ancestors);ancestors.add(v);const remaining=Math.max(0,maxNodes-out.nodes.length-1);if(keys.length>remaining){out.complete=false;if(!out.truncation.includes('nodes'))out.truncation.push('nodes');}children=keys.slice(0,remaining).map(k=>({value:descriptors[k].value,path:current.path+'/'+pointerKey(k),depth:current.depth+1,ancestors}));}
  }else if(includeValues){
   if(type==='string'&&v.length>maxValueChars){entry.value=sliceUTF16(v,0,maxValueChars);entry.valueTruncated=true;out.complete=false;if(!out.truncation.includes('value'))out.truncation.push('value');}
   else entry.value=v;
  }
  const bytes=utf8Size(entry)+(out.nodes.length?1:0);
  const probe={...out,complete:false,truncation:[...new Set([...out.truncation,'bytes'])],nodes:[]};
  if(utf8Size(probe)+nodeBytes+bytes>maxBytes){out.complete=false;if(!out.truncation.includes('bytes'))out.truncation.push('bytes');break;}
  out.nodes.push(entry);
  nodeBytes+=bytes;
  for(let i=children.length-1;i>=0;i--)stack.push(children[i]);
 }
 // A rejected node can add extra truncation reasons after earlier byte checks.
 while(utf8Size(out)>maxBytes&&out.nodes.length)out.nodes.pop();
 return out;
}

export async function inspectJSONFile(file,options={}){
 let handle;
 try{
  handle=await open(file,'r');const info=await handle.stat();
  if(!info.isFile()||info.size>MAX_FILE_BYTES)throw new Error('JSON file unavailable or exceeds 4 MiB');
  const buffer=Buffer.alloc(MAX_FILE_BYTES+1);let count=0;
  while(count<buffer.length){const {bytesRead}=await handle.read(buffer,count,buffer.length-count,count);if(!bytesRead)break;count+=bytesRead;}
  if(count>MAX_FILE_BYTES)throw new Error('JSON file exceeds 4 MiB');
  const after=await handle.stat();if(info.size!==after.size||info.mtimeMs!==after.mtimeMs||info.ctimeMs!==after.ctimeMs||count!==after.size)throw new Error('JSON file changed while reading');
  const bytes=buffer.subarray(0,count),text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  const parsed=parseJSON066(text,{maxBytes:MAX_FILE_BYTES,maxNodes:1000000,maxDepth:256,phase:'artifact'}),sha256=createHash('sha256').update(bytes).digest('hex');
  // The file wrapper is included in the same byte budget as the inspection.
  const budget=options.maxBytes??32768;
  if(!isIntegerIn(budget,512,262144))throw new TypeError('Invalid inspection options');
  const envelope={kind:'structured-json-file',bytes:count,sha256,inspection:null};
  const overhead=utf8Size(envelope)-4;
  const innerBudget=budget-overhead;
  if(innerBudget<512)throw new TypeError('File inspection byte budget too small');
  envelope.inspection=inspectStructuredJSON(parsed,{...options,maxBytes:innerBudget});
  return envelope;
 }finally{await handle?.close();}
}
