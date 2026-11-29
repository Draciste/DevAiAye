import {scriptValue} from './script-data.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
import {domNative057} from './dom-native057.mjs';
import {readBounded061} from './read061-diagnostic.mjs';
import {isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import {withArtifact,writeAll} from './browser-exports.mjs';

const normalize=(s,n)=>{if(n.lineEndings==='lf')s=s.replace(/\r\n|\r/g,'\n');if(n.trailingNewline==='ignore-one')s=s.replace(/(?:\r\n|\r|\n)$/,'');return s;};
const chars=s=>{let n=0;for(const _ of s)n++;return n;};
const summary=s=>({sha256:createHash('sha256').update(s,'utf8').digest('hex'),chars:chars(s),bytes:Buffer.byteLength(s,'utf8')});
function firstDiff(a,b,limit){const x=a[Symbol.iterator](),y=b[Symbol.iterator]();let index=0,prefix=[],p,q;while(true){p=x.next();q=y.next();if(p.done||q.done||p.value!==q.value)break;if(limit){prefix.push(p.value);if(prefix.length>limit)prefix.shift();}index++;}const context=(it,first)=>{let out=prefix.join('')+(first.done?'':first.value);for(let i=0;i<limit;i++){const v=it.next();if(v.done)break;out+=v.value;}return out;};return {index,unit:'Unicode code points',expected:context(x,p),actual:context(y,q)};}

// Serialized to the selected page. Only selector and options cross into page.
export async function text056Runtime(req,access){
 access??=domNative057();
 const before={document:String(performance.timeOrigin),url:location.href};
 let nodes;try{nodes=access.query(document,req.selector);}catch{return {error:'invalid_selector'};}
 if(nodes.length!==1)return {error:'selector_not_unique',matches:nodes.length};
 const value=access.prop(nodes[0],req.kind);if(typeof value!=='string')return {error:'source_unavailable'};
 if(value.length>req.maxBytes)return {error:'source_limit',rawCodeUnits:value.length};
 // Reject unpaired UTF-16 surrogates: TextEncoder would silently replace them.
 let wellFormed=true;if(typeof value.isWellFormed==='function')wellFormed=value.isWellFormed();else for(let i=0;i<value.length;i++){const c=value.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const next=value.charCodeAt(++i);if(!(next>=0xdc00&&next<=0xdfff)){wellFormed=false;break;}}else if(c>=0xdc00&&c<=0xdfff){wellFormed=false;break;}}
 if(!wellFormed)return {error:'source_invalid_unicode'};
 const rawBytes=new TextEncoder().encode(value);if(rawBytes.length>req.maxBytes)return {error:'source_limit',rawBytes:rawBytes.length};
 let normalized=value;if(req.normalization.lineEndings==='lf')normalized=normalized.replace(/\r\n|\r/g,'\n');if(req.normalization.trailingNewline==='ignore-one')normalized=normalized.replace(/(?:\r\n|\r|\n)$/,'');
 const encoded=new TextEncoder().encode(normalized);let digest=null;
 if(!req.forceHostHash&&globalThis.crypto?.subtle){try{const data=await globalThis.crypto.subtle.digest('SHA-256',encoded);digest=Array.from(new Uint8Array(data),x=>x.toString(16).padStart(2,'0')).join('');}catch{}}
 const after={document:String(performance.timeOrigin),url:location.href};if(before.document!==after.document||before.url!==after.url)return {error:'source_changed'};
 let characterCount=0;for(const _ of normalized)characterCount++;
 return {identity:after,rawBytes:rawBytes.length,actual:{sha256:digest,chars:characterCount,bytes:encoded.length},...(!digest||req.needText?{text:value}:{}),hashMethod:digest?'page-webcrypto':'host-fallback'};
}

async function readExpected(path,maxBytes){
 if(typeof path!=='string'||!isAbsolute(path))throw Error('Expected text path must be absolute');
 const bytes=await readBounded061(path,maxBytes);
 try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}catch{throw Error('Expected file is not strict UTF-8');}
}

export const text056Methods={
 async verifyText(tabId,{source,expected,normalization={},maxBytes=2_000_000,difference,output,hashAuthority='page'}={}){
  if(!['page','host'].includes(hashAuthority))throw Error('hashAuthority must be page or host');
  if(!source||typeof source.selector!=='string'||!source.selector.trim()||!withinCodePoints(source.selector,512)||!['value','textContent','innerText'].includes(source.kind))throw Error('Explicit source selector and kind required');
  if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>16_000_000)throw Error('maxBytes must be 1 to 16000000');
  if(!normalization||typeof normalization!=='object'||Array.isArray(normalization)||Object.keys(normalization).some(k=>!['lineEndings','trailingNewline'].includes(k)))throw Error('Invalid normalization');
  const norm={lineEndings:normalization.lineEndings??'exact',trailingNewline:normalization.trailingNewline??'preserve'};
  if(!['exact','lf'].includes(norm.lineEndings)||!['preserve','ignore-one'].includes(norm.trailingNewline))throw Error('Invalid normalization');
  if(!expected||typeof expected!=='object'||Array.isArray(expected))throw Error('Expected path or digest and lengths required');
  const isFile=typeof expected.path==='string';if(isFile?Object.keys(expected).some(k=>k!=='path'):Object.keys(expected).sort().join(',')!=='bytes,chars,sha256')throw Error('Expected must contain either path or sha256, chars and bytes');
  if(!isFile&&(!/^[a-f0-9]{64}$/i.test(expected.sha256)||!Number.isSafeInteger(expected.chars)||expected.chars<0||!Number.isSafeInteger(expected.bytes)||expected.bytes<0))throw Error('Invalid expected digest or lengths');
  if(difference!==undefined&&(!difference||difference.acknowledge!==true||!Number.isSafeInteger(difference.contextChars)||difference.contextChars<0||difference.contextChars>80||!isFile||Object.keys(difference).some(k=>!['acknowledge','contextChars'].includes(k))))throw Error('Difference requires expected path, acknowledge:true and contextChars 0 to 80');
  if(output!==undefined&&(typeof output!=='string'||!isAbsolute(output)))throw Error('Output must be an absolute fresh path');
  const expectedText=isFile?normalize(await readExpected(expected.path,maxBytes),norm):null;
  const expectedSummary=isFile?summary(expectedText):{sha256:expected.sha256.toLowerCase(),chars:expected.chars,bytes:expected.bytes};
  const lease=this.leases?.get(tabId),session=this.session,connection=lease?.connectionDocument;if(!lease||!session||!connection)throw Error('Active claimed tab lease required');
  const before=await this.identity(tabId);if(!before||typeof before.document!=='string'||typeof before.url!=='string')throw Error('Source identity unavailable');
  const request={selector:source.selector,kind:source.kind,maxBytes,normalization:norm,needText:hashAuthority==='host'||!!difference||output!==undefined,...(hashAuthority==='host'?{forceHostHash:true}:{})};
  const observed=await this.run(await this.targetCode(tabId,`return target.evaluate(req=>(${text056Runtime.toString()})(req,(${domNative057.toString()})()),${scriptValue(request)});`),{timeoutMs:15000});
  const after=await this.identity(tabId);if(this.leases?.get(tabId)!==lease||this.session!==session||lease.connectionDocument!==connection||!after||before.document!==after.document||before.url!==after.url)throw Error('Source or lease changed during read');
  if(observed?.error)throw Object.assign(Error('Text observation failed: '+observed.error),{code:observed.error});
  if(observed?.identity?.document!==before.document||observed?.identity?.url!==before.url||!observed.actual||!Number.isSafeInteger(observed.rawBytes)||observed.rawBytes<0||observed.rawBytes>maxBytes||!['page-webcrypto','host-fallback'].includes(observed.hashMethod))throw Error('Invalid or changed observed source');
  let actual=observed.actual;if(typeof observed.text==='string'){
   if(Buffer.byteLength(observed.text,'utf8')!==observed.rawBytes||observed.rawBytes>maxBytes)throw Error('Invalid bounded source text');const recalculated=summary(normalize(observed.text,norm));
   if(actual.sha256&&(actual.sha256!==recalculated.sha256||actual.chars!==recalculated.chars||actual.bytes!==recalculated.bytes))throw Error('Inconsistent text observation');actual=recalculated;
  }else if(request.needText||!/^[a-f0-9]{64}$/.test(actual.sha256??'')||!Number.isSafeInteger(actual.chars)||actual.chars<0||!Number.isSafeInteger(actual.bytes)||actual.bytes<0||actual.bytes>maxBytes)throw Error('Incomplete bounded text observation');
  const matched=actual.sha256===expectedSummary.sha256&&actual.chars===expectedSummary.chars&&actual.bytes===expectedSummary.bytes;
  let firstDifference;if(difference&&!matched)firstDifference=firstDiff(expectedText,normalize(observed.text,norm),difference.contextChars);
  const artifact=output===undefined?undefined:await withArtifact(output,async fh=>{const raw=Buffer.from(observed.text,'utf8');await writeAll(fh,raw);return {bytes:raw.length,sha256:createHash('sha256').update(raw).digest('hex')};});
  return {matched,expected:expectedSummary,actual,normalization:norm,source:{...source,document:before.document,url:before.url},coverage:{hashAuthority:hashAuthority==='host'?'host-selected':observed.hashMethod,acquisitionTrust:'page DOM/property observation; host hashing does not authenticate server content or untampered page APIs',scope:'one uniquely matched main-document element; current DOM property only',characterUnit:'Unicode code points',hashMethod:observed.hashMethod,rawBytes:observed.rawBytes,maxBytes,serverState:'not verified',pageTextMaterialized:true,...(observed.hashMethod==='host-fallback'?{fullTextTransferred:true}:{fullTextTransferred:request.needText})},...(firstDifference?{firstDifference}:{}),...(artifact?{artifact}: {})};
 }
};

export const text056Schemas={verifyText:{type:'object',additionalProperties:false,required:['source','expected'],properties:{hashAuthority:{enum:['page','host']},source:{type:'object',additionalProperties:false,required:['selector','kind'],properties:{selector:{type:'string',minLength:1,maxLength:512},kind:{enum:['value','textContent','innerText']}}},expected:{oneOf:[{type:'object',additionalProperties:false,required:['path'],properties:{path:{type:'string',minLength:1}}},{type:'object',additionalProperties:false,required:['sha256','chars','bytes'],properties:{sha256:{type:'string',pattern:'^[a-fA-F0-9]{64}$'},chars:{type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER},bytes:{type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER}}}]},normalization:{type:'object',additionalProperties:false,properties:{lineEndings:{enum:['exact','lf']},trailingNewline:{enum:['preserve','ignore-one']}}},maxBytes:{type:'integer',minimum:1,maximum:16000000},difference:{type:'object',additionalProperties:false,required:['acknowledge','contextChars'],properties:{acknowledge:{const:true},contextChars:{type:'integer',minimum:0,maximum:80}}},output:{type:'string',minLength:1}}}};
