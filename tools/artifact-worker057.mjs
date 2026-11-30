import {sliceUTF16} from './utf16-slice.mjs';
import {parseJSON066} from './data-boundary066.mjs';
import {parentPort,workerData as p} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import {gunzipSync,inflateSync,inflateRawSync,brotliDecompressSync} from 'node:zlib';
import {parse,parseExpressionAt,version as acornVersion} from '../runtime/node_modules/acorn/dist/acorn.mjs';
import {decodeHTML,decodeHTMLAttribute} from '../runtime/node_modules/entities/dist/index.js';
const sha=b=>createHash('sha256').update(b).digest('hex');
const text=b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b);
const bounded=b=>{if(b.length>p.maxOutputBytes)throw Object.assign(Error('Layer exceeds maxOutputBytes'),{code:'OUTPUT_LIMIT'});return b;};
const encode=s=>bounded(Buffer.from(s,'utf8'));
function scalarString(s){if(!s.isWellFormed?.()&&/[\uD800-\uDFFF]/u.test(s)){for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const n=s.charCodeAt(++i);if(!(n>=0xdc00&&n<=0xdfff))throw Error('Invalid unpaired Unicode surrogate');}else if(c>=0xdc00&&c<=0xdfff)throw Error('Invalid unpaired Unicode surrogate');}}return s;}
function base64(s,url=false){const alphabet=url?/^[A-Za-z0-9_-]*={0,2}$/:/^[A-Za-z0-9+/]*={0,2}$/;if(!alphabet.test(s)||s.length%4===1||s.includes('=')&&s.length%4!==0)throw Error('Malformed base64 alphabet or padding');const b=Buffer.from(s,url?'base64url':'base64');if(b.toString(url?'base64url':'base64').replace(/=+$/,'')!==s.replace(/=+$/,''))throw Error('Noncanonical base64 trailing bits');return bounded(b);}
function decode(b,codec){
 if(['gzip','zlib','deflate-raw','brotli'].includes(codec))return bounded(({gzip:gunzipSync,zlib:inflateSync,'deflate-raw':inflateRawSync,brotli:brotliDecompressSync})[codec](b,{maxOutputLength:p.maxOutputBytes}));
 const s=text(b);
 if(codec==='base64'||codec==='base64url')return base64(s,codec==='base64url');
 if(codec==='hex'){if(!/^(?:[a-fA-F0-9]{2})*$/.test(s))throw Error('Malformed hexadecimal byte string');return bounded(Buffer.from(s,'hex'));}
 if(codec==='url-component')return encode(decodeURIComponent(s));
 if(codec==='html-text')return encode(decodeHTML(s));
 if(codec==='html-attribute')return encode(decodeHTMLAttribute(s));
 if(codec==='rot13')return encode(s.replace(/[a-zA-Z]/g,c=>String.fromCharCode(c.charCodeAt(0)+(c.toLowerCase()<='m'?13:-13))));
 if(codec==='json-string'){const v=JSON.parse(s);if(typeof v!=='string')throw Error('JSON string literal required');return encode(scalarString(v));}
 if(codec==='js-string'){const n=parseExpressionAt(s,0,{ecmaVersion:'latest'});if(n.type!=='Literal'||typeof n.value!=='string'||s.slice(n.end).trim())throw Error('One complete JS string literal required');return encode(scalarString(n.value));}
 throw Object.assign(Error('Unsupported transform'),{code:'UNSUPPORTED_TRANSFORM'});
}
function unicode(s){let index=0,total=0;const findings=[];for(const c of s){const cp=c.codePointAt(0);let type=null;if(/[\u202A-\u202E\u2066-\u2069\u200E\u200F\u061C]/u.test(c))type='bidi-control';else if(/\p{Default_Ignorable_Code_Point}/u.test(c))type='default-ignorable';if(type){total++;if(findings.length<p.maxItems)findings.push({utf16Index:index,codePoint:'U+'+cp.toString(16).toUpperCase().padStart(4,'0'),type});}index+=c.length;}return {findings,total,truncated:total>findings.length,meaning:'Annotations only; legitimate script controls are possible. No normalization or full UTS39 confusable analysis.'};}
function constant(n,depth=0){if(depth>24)return undefined;let v;
 if(n.type==='Literal'&&['string','number','boolean'].includes(typeof n.value))v=n.value;
 else if(n.type==='TemplateLiteral'&&!n.expressions.length)v=n.quasis[0].value.cooked;
 else if(n.type==='BinaryExpression'&&n.operator==='+'){const a=constant(n.left,depth+1),b=constant(n.right,depth+1);if(a!==undefined&&b!==undefined)v=a+b;}
 else if(n.type==='MemberExpression'&&n.computed&&n.object.type==='ArrayExpression'){const i=constant(n.property,depth+1);if(Number.isSafeInteger(i)&&i>=0&&i<n.object.elements.length&&n.object.elements[i])v=constant(n.object.elements[i],depth+1);}
 else if(n.type==='CallExpression'&&!n.optional){const args=n.arguments.map(a=>constant(a,depth+1));if(args.every(a=>a!==undefined)){
  if(n.callee.type==='Identifier'&&args.length===1&&typeof args[0]==='string'){if(n.callee.name==='atob')v=base64(args[0]).toString('latin1');if(n.callee.name==='decodeURIComponent')v=decodeURIComponent(args[0]);}
  else if(n.callee.type==='MemberExpression'&&!n.callee.computed&&n.callee.object.type==='Identifier'&&n.callee.object.name==='String'&&n.callee.property.name==='fromCharCode'&&args.length<=4096&&args.every(a=>Number.isSafeInteger(a)&&a>=0&&a<=65535))v=String.fromCharCode(...args);
 }}
 if(typeof v==='string'){scalarString(v);if(Buffer.byteLength(v)>Math.min(p.maxOutputBytes,262144))return undefined;}return v;
}
function javascript(s){
 const comments=[];let ast;try{ast=parse(s,{ecmaVersion:'latest',sourceType:p.sourceType,onComment:comments,locations:false});}catch(e){return {state:'parse-rejected',position:Number.isSafeInteger(e.pos)?e.pos:null,reason:'Unsupported or malformed selected JavaScript grammar; input was not executed',literals:[],coverage:{complete:false}};}
 const stack=[ast],literals=[],signals=[],mixed=[],sourceMaps=[];let nodes=0,strings=0,signalCount=0,mixedCount=0,totalLiteralBytes=0,truncated=false;const expanded=[];
 while(stack.length){const n=stack.pop();if(++nodes>100000){truncated=true;break;}
  if(n.type==='Identifier'){const scripts=['Latin','Cyrillic','Greek'].filter(x=>new RegExp('\\p{Script='+x+'}','u').test(n.name));if(scripts.length>1){mixedCount++;if(mixed.length<p.maxItems)mixed.push({start:n.start,end:n.end,scripts});}}
  if(n.type==='CallExpression'||n.type==='NewExpression'){const c=n.callee,name=c?.type==='Identifier'?c.name:c?.type==='MemberExpression'&&!c.computed?c.property.name:null;if(['eval','Function','atob','decodeURIComponent','write','fromCharCode'].includes(name)){signalCount++;if(signals.length<p.maxItems)signals.push({start:n.start,end:n.end,name,meaning:'Syntactic candidate; name resolution and runtime behavior not established'});}}
  let value;try{value=constant(n);}catch{value=undefined;}
  if(typeof value==='string'){strings++;const b=Buffer.from(value);totalLiteralBytes+=b.length;if(literals.length<p.maxItems&&totalLiteralBytes<=p.maxOutputBytes){const row={start:n.start,end:n.end,nodeType:n.type,bytes:b.length,sha256:sha(b),interpretation:'Whitelisted static syntax under builtin interpretation; shadowing/runtime equivalence not established',...(p.includePreviews?{preview:sliceUTF16(value,0,160),previewTruncated:value.length>160}:{})};literals.push(row);if(p.needOutput)expanded.push({...row,value});}else truncated=true;}
  for(const v of Object.values(n)){if(Array.isArray(v)){for(let i=v.length-1;i>=0;i--)if(v[i]&&typeof v[i].type==='string')stack.push(v[i]);}else if(v&&typeof v.type==='string')stack.push(v);}
 }
 let sourceMapCount=0;for(const c of comments){const m=/^\s*[@#]\s*sourceMappingURL\s*=\s*(\S+)\s*$/.exec(c.value);if(m){sourceMapCount++;if(sourceMaps.length<p.maxItems)sourceMaps.push({start:c.start,end:c.end,reference:sliceUTF16(m[1],0,160),referenceTruncated:m[1].length>160,inline:m[1].startsWith('data:')});}}
 const omissions={literals:strings>literals.length,signals:signalCount>signals.length,mixedScriptIdentifiers:mixedCount>mixed.length,sourceMaps:sourceMapCount>sourceMaps.length};truncated=truncated||Object.values(omissions).some(Boolean);
 return {state:truncated?'incomplete':'parsed',parser:{name:'acorn',version:acornVersion,sourceType:p.sourceType,ecmaVersion:'latest'},nodes,literals,signals,mixedScriptIdentifiers:mixed,sourceMaps,coverage:{complete:!truncated,omissions,grammar:'JavaScript only; no JSX/TypeScript plugins',strings,signalCount,mixedCount,sourceMapCount,nodesRemaining:stack.length,fullRuntimeBehavior:false},...(p.needOutput?{expanded}: {})};
}
try{
 let b=Buffer.from(p.bytes);const transforms=[];
 for(const [offset,codec] of p.steps.entries()){
  const parent={sha256:sha(b),bytes:b.length};
  try{b=decode(b,codec);}catch(error){
   const reason=['OUTPUT_LIMIT','ERR_BUFFER_TOO_LARGE'].includes(error?.code)?'output-limit':error?.code==='UNSUPPORTED_TRANSFORM'?'unsupported-transform':'invalid-input-for-transform';
   throw Object.assign(Error('Transform '+(offset+1)+' ('+codec+') failed: '+reason+'; no partial output saved'),{layerFailure:true});
  }
  transforms.push({codec,parent,derived:{sha256:sha(b),bytes:b.length}});
 }
 let decodedText=null;try{decodedText=text(b);}catch{}
 let analysis={state:decodedText===null?'binary':'text',unicode:decodedText===null?null:unicode(decodedText)},out=b;
 if(p.analyze==='javascript'){if(decodedText===null)throw Error('JavaScript input must be strict UTF-8');analysis={...javascript(decodedText),unicode:unicode(decodedText)};if(p.needOutput)out=bounded(Buffer.from(JSON.stringify(analysis,null,2)));delete analysis.expanded;}
 if(p.analyze==='html'){if(decodedText===null)throw Error('HTML input must be strict UTF-8');const {inspectHTMLSource058}=await import('./html-source058.mjs');analysis=inspectHTMLSource058(decodedText,{maxItems:p.maxItems,includePreviews:p.includePreviews});if(p.needOutput)out=bounded(Buffer.from(JSON.stringify(analysis,null,2)));}
 if(p.analyze==='source-map'){if(decodedText===null)throw Error('Source map must be strict UTF-8');const m=parseJSON066(decodedText,{maxBytes:Math.max(1,Buffer.byteLength(decodedText)),phase:'artifact'});if(m?.version!==3||!Array.isArray(m.sources)||m.sources.some(x=>x!==null&&typeof x!=='string')||m.sourcesContent!==undefined&&(!Array.isArray(m.sourcesContent)||m.sourcesContent.some(x=>x!==null&&typeof x!=='string')))throw Error('Unsupported source map; basic version 3 sources required');if(m.sections)throw Error('Indexed source maps require existing dedicated tooling');if(m.sourcesContent!==undefined&&m.sourcesContent.length!==m.sources.length)throw Error('Source map sources/content lengths disagree');if(p.sourceIndex!==undefined&&p.sourceIndex>=m.sources.length)throw Error('Selected source index is outside declared sources');const sources=m.sources.slice(0,p.maxItems).map((name,index)=>({index,name:name===null?null:sliceUTF16(name,0,512),nameTruncated:(name?.length??0)>512,embedded:typeof m.sourcesContent?.[index]==='string'}));analysis={state:'metadata-parsed',sources,sourceCount:m.sources.length,truncated:sources.length<m.sources.length,meaning:'Map-claimed source names/content; no network or filesystem source resolution, mapping correctness not verified'};if(p.sourceIndex!==undefined){const v=m.sourcesContent?.[p.sourceIndex];if(typeof v!=='string')throw Error('Selected embedded source unavailable');out=encode(scalarString(v));analysis.selectedSource=p.sourceIndex;}else if(p.needOutput)out=bounded(Buffer.from(JSON.stringify(analysis,null,2)));}
 const result={transforms,derived:{sha256:sha(b),bytes:b.length,strictUTF8:decodedText!==null},analysis,...(p.needOutput?{outputBytes:out}: {})};parentPort.postMessage({ok:true,result});
}catch(error){parentPort.postMessage({ok:false,error:error?.layerFailure===true?error.message:'Analysis rejected: malformed/unsupported input or exceeded resource/decoding bound; no partial output saved'});}
