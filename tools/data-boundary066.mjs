import {types} from 'node:util';
import {readBounded061} from './read061-diagnostic.mjs';
// Structural bounds for inert JSON data. No page getter, toJSON or implicit cast.
// Node Proxy values are rejected before reflection; this is not a native/OS sandbox.
const defaults={maxDepth:64,maxNodes:200000,maxBytes:16777216,phase:'input'};
const ownErrors=new WeakSet();
export function dataError066(reason,{phase='input',limit,observed,field}={}){
 const budget=/budget|depth|nodes|bytes/.test(reason),e=Object.assign(Error(budget?'Data exceeds selected structural/resource budget':'Data is not safely representable as inert JSON'),{code:budget?'DATA_LIMIT_EXCEEDED':'DATA_INVALID'});
 e.diagnostic={kind:'data-boundary066',state:'rejected',phase,reason,...(typeof field==='string'&&/^[A-Za-z0-9_.-]{1,80}$/.test(field)?{field}:{}),...(Number.isFinite(limit)?{limit}:{}),...(Number.isFinite(observed)?{observed}:{}),next:['decimal-precision-loss','number-underflow','unsafe-json-integer'].includes(reason)
 ?'Use a decimal string in a field that accepts text, or preserve the original bytes as an artifact. Previously rounded values cannot be recovered.'
 :'Inspect source/format or choose a smaller selection. An explicit bounded larger budget may be appropriate; reconcile any uncertain effects before replay.'};e.defense={state:'processing-stopped',control:'inert-data-boundary',scope:phase,reason,maliciousIntent:'not-established'};ownErrors.add(e);return e;
}
function options(input={},phase='input'){if(input===null||typeof input!=='object'||types.isProxy(input)||Array.isArray(input))throw dataError066('invalid-options',{phase:'validation'});const proto=Object.getPrototypeOf(input);if(proto!==Object.prototype&&proto!==null)throw dataError066('invalid-options',{phase:'validation'});const o={...defaults,phase};for(const key of Reflect.ownKeys(input)){const d=Object.getOwnPropertyDescriptor(input,key);if(!['maxDepth','maxNodes','maxBytes','phase','decimalRoundTrip'].includes(key)||!d||!Object.hasOwn(d,'value'))throw dataError066('invalid-options',{phase:'validation'});if(key==='decimalRoundTrip'&&typeof d.value!=='boolean')throw dataError066('invalid-options',{phase:'validation'});o[key]=d.value;}for(const [key,max]of [['maxDepth',256],['maxNodes',2000000],['maxBytes',134217728]])if(!Number.isSafeInteger(o[key])||o[key]<1||o[key]>max)throw dataError066('invalid-budget',{phase:'validation'});if(!['input','output','parse','transport','artifact'].includes(o.phase))throw dataError066('invalid-phase',{phase:'validation'});return o;}
function quotedBytes(s,o){if(s.length>o.maxBytes)throw dataError066('bytes-budget',{phase:o.phase,limit:o.maxBytes,observed:s.length});let n=2;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const d=s.charCodeAt(++i);if(!(d>=0xdc00&&d<=0xdfff))throw dataError066('unpaired-surrogate',o);n+=4;}else if(c>=0xdc00&&c<=0xdfff)throw dataError066('unpaired-surrogate',o);else n+=c===34||c===92?2:c<32?[8,9,10,12,13].includes(c)?2:6:c<128?1:c<2048?2:3;if(n>o.maxBytes)throw dataError066('bytes-budget',{phase:o.phase,limit:o.maxBytes,observed:n});}return n;}
function traverse(value,input,produce){const o=options(input),chunks=produce?[]:null,ancestors=new Set(),stack=[{type:'value',value,depth:0,array:false}];let bytes=0,nodes=0,depth=0;
 const emit=(s,n=s.length)=>{bytes+=n;if(bytes>o.maxBytes)throw dataError066('bytes-budget',{phase:o.phase,limit:o.maxBytes,observed:bytes});if(produce)chunks.push(s);};
 const quote=s=>{const n=quotedBytes(s,o);if(bytes+n>o.maxBytes)throw dataError066('bytes-budget',{phase:o.phase,limit:o.maxBytes,observed:bytes+n});emit(produce?JSON.stringify(s):'',n);};
 try{while(stack.length){const f=stack.pop();if(f.type==='container'){
   let key,d;while(f.index<f.length){key=f.array?String(f.index):f.keys[f.index];f.index++;d=Object.getOwnPropertyDescriptor(f.value,key);if(!d){if(f.array){d={value:undefined};break;}throw dataError066('object-changed',o);}if(!Object.hasOwn(d,'value'))throw dataError066('accessor-property',o);if(f.array||d.value!==undefined)break;d=null;}
   if(!d){emit(f.array?']':'}');ancestors.delete(f.value);continue;}
   if(f.emitted++)emit(',');if(!f.array){quote(key);emit(':');}stack.push(f,{type:'value',value:d.value,depth:f.depth+1,array:f.array});continue;
  }
  nodes++;depth=Math.max(depth,f.depth);if(nodes>o.maxNodes)throw dataError066('nodes-budget',{phase:o.phase,limit:o.maxNodes,observed:nodes});if(f.depth>o.maxDepth)throw dataError066('depth-budget',{phase:o.phase,limit:o.maxDepth,observed:f.depth});
  const v=f.value;if(v===null||v===undefined&&f.array){emit('null');continue;}if(typeof v==='string'){quote(v);continue;}if(typeof v==='boolean'){emit(v?'true':'false');continue;}if(typeof v==='number'){if(!Number.isFinite(v))throw dataError066('nonfinite-number',o);if(Math.abs(v)>Number.MAX_SAFE_INTEGER)throw dataError066('unsafe-json-integer',o);const s=String(v);emit(s);continue;}if(typeof v!=='object')throw dataError066('unsupported-type',o);
  if(types.isProxy(v))throw dataError066('proxy-object',o);if(ancestors.has(v))throw dataError066('cyclic-data',o);const array=Array.isArray(v),proto=Object.getPrototypeOf(v);if(!array&&proto!==Object.prototype&&proto!==null)throw dataError066('non-json-object',o);
  let keys,length;if(array){length=Object.getOwnPropertyDescriptor(v,'length')?.value;if(!Number.isSafeInteger(length)||length<0)throw dataError066('invalid-array-length',o);}else{keys=Reflect.ownKeys(v);if(keys.some(k=>typeof k!=='string'))throw dataError066('symbol-key',o);keys=keys.filter(k=>Object.getOwnPropertyDescriptor(v,k)?.enumerable);length=keys.length;}
  if(length>o.maxNodes-nodes)throw dataError066('nodes-budget',{phase:o.phase,limit:o.maxNodes,observed:nodes+length});ancestors.add(v);emit(array?'[':'{');stack.push({type:'container',value:v,depth:f.depth,array,keys,index:0,length,emitted:0});
 }}catch(e){if(ownErrors.has(e))throw e;throw dataError066('reflection-failed',o);}
 return produce?chunks.join(''):{ok:true,bytes,nodes,depth};
}
export function inspectData066(value,o={}){return traverse(value,o,false);}
export function stringifyData066(value,o={}){return traverse(value,o,true);}
// Read selected metadata without invoking getters or Proxy traps, including
// hostile objects thrown during failure reporting. Prototype lookup is bounded.
export function dataProperty066(value,key,{inherit=false}={}){try{let v=value;for(let n=0;n<(inherit?8:1);n++){if(v===null||!['object','function'].includes(typeof v)||types.isProxy(v))return undefined;const d=Object.getOwnPropertyDescriptor(v,key);if(d)return Object.hasOwn(d,'value')?d.value:undefined;v=Object.getPrototypeOf(v);}return undefined;}catch{return undefined;}}
// Compare decimal magnitude without first rounding it to binary64. Exponents are capped
// before conversion; the input byte budget bounds the coefficient scan.
function checkNumberLexeme066(raw,o){
 const m=/^-?(0|[1-9]\d*)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(raw);if(!m)return;
 const digits=(m[1]+(m[2]||'')).replace(/^0+/,''),ex=m[3]||'0';if(!digits)return;
 // A long coefficient may cancel even a seven-digit exponent. Saturate
 // only beyond the entire token plus the binary64 underflow range.
 const sign=ex[0]==='-'?-1:1,trim=ex.replace(/^[+-]?0*/,'');
 const cap=raw.length+400;
 const exp=sign*(trim.length>String(cap).length?cap:Math.min(Number(trim),cap));
 const point=digits.length-(m[2]?.length||0)+exp,limit='9007199254740991';
 if(point>limit.length||point===limit.length&&(digits.slice(0,point).padEnd(point,'0')>limit||digits.slice(0,point).padEnd(point,'0')===limit&&/[1-9]/.test(digits.slice(point))))throw dataError066('unsafe-json-integer',o);
 if(Number(raw)===0)throw dataError066('number-underflow',o);
 // Compare decimal significand and position, not the spelling or binary expansion.
 if(o.decimalRoundTrip){
  const [mantissa,e='0']=String(Math.abs(Number(raw))).split('e');
  const [whole,fraction='']=mantissa.split('.');
  const coeff=(whole+fraction).replace(/^0+/,'');
  const significant=s=>{let i=s.length;while(i&&s[i-1]==='0')i--;return s.slice(0,i);};
  if(coeff.length-fraction.length+Number(e)!==point||significant(coeff)!==significant(digits))
   throw dataError066('decimal-precision-loss',o);
 }
}
export function checkJSONText066(text,input={}){const o=options(input,'parse');if(typeof text!=='string')throw dataError066('text-required',o);if(text.length>o.maxBytes||Buffer.byteLength(text,'utf8')>o.maxBytes)throw dataError066('bytes-budget',{phase:o.phase,limit:o.maxBytes});
 // Bound nesting before native JSON.parse allocates the object tree. String
 // content is never treated as brackets; JSON.parse validates exact grammar.
 const frames=[];let inString=false,escape=false,start=0,tokens=0,primitive=false;
 const token=()=>{if(++tokens>o.maxNodes*2)throw dataError066('nodes-budget',{phase:o.phase,limit:o.maxNodes});};
 for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const d=text.charCodeAt(++i);if(!(d>=0xdc00&&d<=0xdfff))throw dataError066('unpaired-surrogate',o);continue;}if(c>=0xdc00&&c<=0xdfff)throw dataError066('unpaired-surrogate',o);
  if(inString){if(escape)escape=false;else if(c===92)escape=true;else if(c===34){inString=false;const top=frames.at(-1);if(top?.keys&&top.expectKey){let key;try{key=JSON.parse(text.slice(start,i+1));}catch{throw dataError066('invalid-json',o);}if(top.keys.has(key))throw dataError066('duplicate-json-key',o);top.keys.add(key);top.expectKey=false;}}continue;}
  if(c===34){inString=true;start=i;token();primitive=false;}else if(c===123||c===91){token();frames.push(c===123?{keys:new Set(),expectKey:true}:{});if(frames.length>o.maxDepth+1)throw dataError066('depth-budget',{phase:o.phase,limit:o.maxDepth});primitive=false;}else if(c===125||c===93){frames.pop();primitive=false;}else if(c===44||c===58||c<=32){if(c===44&&frames.at(-1)?.keys)frames.at(-1).expectKey=true;primitive=false;}else if(!primitive){primitive=true;token();if(c===45||c>=48&&c<=57){let end=i+1;while(end<text.length&&!/[\s,\]}:]/.test(text[end]))end++;const raw=text.slice(i,end);checkNumberLexeme066(raw,o);}}
 }
 return {checked:true};
}
export function parseJSON066(text,input={}){const o=options(input,'parse');checkJSONText066(text,o);let result;try{result=JSON.parse(text);}catch{throw dataError066('invalid-json',o);}inspectData066(result,o);return result;
}
export async function readText066(file,input={}){
 const {maxBytes}=options(input);
 let bytes;
 try{bytes=await readBounded061(file,maxBytes);}
 catch(e){
  if(e.code==='LOCAL_INPUT_REJECTED'||e.code==='ELOOP')
   {
    const error=dataError066(e.reason??'regular-file-required',{phase:'artifact',...(e.reason==='bytes-budget'?{limit:maxBytes}:{})});
    if(e.fileIdentity)error.fileIdentity=e.fileIdentity;
    if(e.closeCode)error.closeCode=e.closeCode;
    throw error;
   }
  throw e;
 }
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
 catch{throw dataError066('invalid-utf8',{phase:'artifact'});}
}
