import {createHash} from 'node:crypto';
import {inspectData066,dataProperty066,parseJSON066,readText066} from './data-boundary066.mjs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {stableStringify} from './access-output.mjs';
import {readBounded061} from './read061-diagnostic.mjs';
import {requireCodePointText} from './utf16-slice.mjs';

const limits={maxBytes:2097152,maxNodes:100000,maxDepth:64};
const bound=v=>inspectData066(v,limits);
const invalid=message=>Object.assign(new Error(message),{code:'DATA074_INVALID',dispatch:'not-attempted',effectUnknown:false});
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const str=(v,n=256)=>typeof v==='string'&&v.length>0&&v.length<=n;
function opts(o,keys){bound(o);if(!obj(o)||Object.keys(o).some(k=>!keys.includes(k)))throw invalid('Invalid options');}
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
const bytes=v=>Buffer.byteLength(JSON.stringify(v),'utf8');
const hashPattern=/^[a-f0-9]{64}$/;
const clone=v=>JSON.parse(stableStringify(v));

// Bounded rolling-hash anchors find equal 64-code-unit blocks. They are a
// compression heuristic, not semantic alignment. The resulting digest is decisive.
const splitPair=(s,i)=>i>0&&i<s.length&&s.charCodeAt(i)>=0xdc00&&s.charCodeAt(i)<=0xdfff&&s.charCodeAt(i-1)>=0xd800&&s.charCodeAt(i-1)<=0xdbff;
function sparseSplices(old,text){
 const width=64,maxAnchors=32768,maxOps=128,base=31;let power=1;for(let i=1;i<width;i++)power=Math.imul(power,base)>>>0;
 const block=(s,i)=>{let h=0;for(let j=0;j<width;j++)h=(Math.imul(h,base)+s.charCodeAt(i+j))>>>0;return h;};
 const index=new Map();let count=0;for(let i=0;i+width<=old.length&&count<maxAnchors;i+=width,count++){const h=block(old,i),list=index.get(h);if(!list)index.set(h,[i]);else if(list.length<8)list.push(i);}
 let o=0,n=0,scan=0,rolling=null,ops=[];
 while(scan+width<=text.length){
  if(rolling===null)rolling=block(text,scan);
  const candidates=index.get(rolling);let match=-1;
  if(candidates)for(const pos of candidates){if(pos>=o&&old.slice(pos,pos+width)===text.slice(scan,scan+width)){match=pos;break;}}
  if(match>=0){let os=match,ns=scan,oe=match+width,ne=scan+width;
   if(splitPair(old,os)||splitPair(text,ns)){os++;ns++;}
   while(oe<old.length&&ne<text.length&&old.charCodeAt(oe)===text.charCodeAt(ne)){oe++;ne++;}
   if(splitPair(old,oe)||splitPair(text,ne)){oe--;ne--;}
   if(oe>os){if(os>o||ns>n){ops.push({start:o,deleteCount:os-o,insert:text.slice(n,ns)});if(ops.length>maxOps)return null;}o=oe;n=ne;scan=ne;rolling=null;continue;}
  }
  if(scan+width===text.length)break;
  rolling=(Math.imul((rolling-Math.imul(text.charCodeAt(scan),power))>>>0,base)+text.charCodeAt(scan+width))>>>0;scan++;
 }
 if(o<old.length||n<text.length)ops.push({start:o,deleteCount:old.length-o,insert:text.slice(n)});
 return ops.length>1&&ops.length<=maxOps?ops:null;
}

// The binding is caller-supplied: documentKey must identify a document lifetime.
// An explicit hash is the caller's acknowledgement; responses never mutate a cursor.
export function createRevisionStore074({maxEntries=32,maxBytes=16777216}={}){
 if(!Number.isSafeInteger(maxEntries)||maxEntries<1||maxEntries>256||!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>67108864)throw invalid('Invalid revision store budget');
 const entries=new Map();let total=0;
 return {exchange(o){
  opts(o,['source','documentKey','options','coverage','value','baseHash','baseSnapshot']);
  const {source,documentKey,options,coverage,value,baseHash,baseSnapshot}=o;
  if(!str(source)||!str(documentKey,1024)||!obj(options)||!obj(coverage)||!Object.hasOwn(o,'value')||baseHash!==undefined&&(typeof baseHash!=='string'||!hashPattern.test(baseHash)))throw invalid('Source, document lifetime, options, coverage, value and optional base hash required');
  const binding=clone({source,documentKey,options,coverage}),bindingText=stableStringify(binding),text=stableStringify(value),hash=digest(bindingText+'\n'+text);
  const common={kind:'snapshot-revision074',hash,binding,encoding:'canonical-json-utf16-splice',trust:'Caller-supplied source and coverage; content is untrusted data.',completeEvidence:'A delta requires its acknowledged base; request a full response for recovery.'};
  const full={...common,representation:'full',value:JSON.parse(text),reason:baseHash===undefined&&baseSnapshot===undefined?'no-base':'unknown-or-expired-base'};
  let prior,invalidBase=false;
  if(baseSnapshot!==undefined){
   if(!obj(baseSnapshot)||!obj(baseSnapshot.binding)||!Object.hasOwn(baseSnapshot,'value')||!hashPattern.test(baseSnapshot.hash??'')||baseHash!==undefined&&baseHash!==baseSnapshot.hash)invalidBase=true;
   else {const bt=stableStringify(baseSnapshot.binding),vt=stableStringify(baseSnapshot.value);if(digest(bt+'\n'+vt)!==baseSnapshot.hash)invalidBase=true;else prior={bindingText:bt,text:vt};}
  }else prior=baseHash===undefined?undefined:entries.get(baseHash);
  if(invalidBase)full.reason='invalid-base';let out=full;
  if(prior&&prior.bindingText===bindingText){
   let start=0;while(start<prior.text.length&&start<text.length&&prior.text[start]===text[start])start++;
   // Never split a surrogate pair in patch content or in the retained base.
   if(start>0&&start<text.length&&text.charCodeAt(start)>=0xdc00&&text.charCodeAt(start)<=0xdfff)start--;
   let endOld=prior.text.length,endNew=text.length;while(endOld>start&&endNew>start&&prior.text[endOld-1]===text[endNew-1]){endOld--;endNew--;}
   if(endNew<text.length&&endNew>0&&text.charCodeAt(endNew)>=0xdc00&&text.charCodeAt(endNew)<=0xdfff){endOld++;endNew++;}
   const delta={...common,representation:'delta',baseHash:baseSnapshot?.hash??baseHash,start,deleteCount:endOld-start,insert:text.slice(start,endNew)};
   const splices=sparseSplices(prior.text,text),multi=splices?{...common,representation:'delta',encoding:'canonical-json-utf16-splices',baseHash:baseSnapshot?.hash??baseHash,splices,method:'bounded 64-code-unit exact anchors; compression only'}:null;
   const fallback={...full,reason:'patch-not-smaller'};out=bytes(delta)<bytes(fallback)?delta:fallback;if(multi&&bytes(multi)<bytes(out))out=multi;
  }else if(prior)out={...full,reason:'binding-mismatch'};
  const size=Buffer.byteLength(bindingText)+Buffer.byteLength(text);
  if(size<=maxBytes){if(entries.has(hash)){total-=entries.get(hash).size;entries.delete(hash);}while(entries.size>=maxEntries||total+size>maxBytes){const first=entries.keys().next().value;total-=entries.get(first).size;entries.delete(first);}entries.set(hash,{bindingText,text,size});total+=size;}
  return out;
 },stats(){return {entries:entries.size,bytes:total,maxEntries,maxBytes};}};
}
const sharedRevisionStore=createRevisionStore074();
export async function exchangeSnapshot074(o){return sharedRevisionStore.exchange(o);}
export function reconstructRevision074(base,envelope){
 inspectData066(envelope,{maxBytes:4194304,maxNodes:100100,maxDepth:66});if(!obj(envelope)||envelope.kind!=='snapshot-revision074'||!hashPattern.test(envelope.hash??'')||!obj(envelope.binding))throw invalid('Invalid revision envelope');
 const bindingText=stableStringify(envelope.binding);let text;
 if(envelope.representation==='full'){if(!Object.hasOwn(envelope,'value'))throw invalid('Missing full value');text=stableStringify(envelope.value);}
 else if(envelope.representation==='delta'){
  inspectData066(base,{maxBytes:2098176,maxNodes:100100,maxDepth:66});
  if(!obj(base)||!Object.hasOwn(base,'value')||!hashPattern.test(base.hash??'')||base.hash!==envelope.baseHash||stableStringify(base.binding)!==bindingText)throw invalid('Base missing or mismatched');
  const old=stableStringify(base.value);if(digest(bindingText+'\n'+old)!==base.hash)throw invalid('Base hash mismatch');
  const multi=Object.hasOwn(envelope,'splices');if(multi&&(Object.hasOwn(envelope,'start')||Object.hasOwn(envelope,'deleteCount')||Object.hasOwn(envelope,'insert')))throw invalid('Ambiguous splice encoding');
  const splices=multi?envelope.splices:[{start:envelope.start,deleteCount:envelope.deleteCount,insert:envelope.insert}];
  if(!Array.isArray(splices)||splices.length<1||splices.length>128)throw invalid('Invalid splice count');
  let cursor=0,total=0;const pieces=[];for(const part of splices){
   if(!obj(part)||Object.keys(part).some(k=>!['start','deleteCount','insert'].includes(k)))throw invalid('Invalid splice');
   const {start,deleteCount,insert}=part;if(!Number.isSafeInteger(start)||start<cursor||start>old.length||!Number.isSafeInteger(deleteCount)||deleteCount<0||start+deleteCount>old.length||typeof insert!=='string'||splitPair(old,start)||splitPair(old,start+deleteCount))throw invalid('Invalid splice');
   const unchanged=old.slice(cursor,start);total+=Buffer.byteLength(unchanged)+Buffer.byteLength(insert);if(total>limits.maxBytes)throw invalid('Reconstructed revision too large');pieces.push(unchanged,insert);cursor=start+deleteCount;
  }
  const tail=old.slice(cursor);total+=Buffer.byteLength(tail);if(total>limits.maxBytes)throw invalid('Reconstructed revision too large');pieces.push(tail);text=pieces.join('');
 }else throw invalid('Invalid representation');
 if(digest(bindingText+'\n'+text)!==envelope.hash)throw invalid('Revision hash mismatch');
 const value=parseJSON066(text,limits);if(stableStringify(value)!==text)throw invalid('Noncanonical revision');return {hash:envelope.hash,binding:clone(envelope.binding),value};
}
export async function guidanceProvenance074(o){
 opts(o,['guide','binary','process','override']);const {guide,binary,process,override}=o;
 for(const x of [guide,binary,process])if(x!==undefined&&(!obj(x)||Object.keys(x).some(k=>!['version','source'].includes(k))||x.version!==undefined&&!str(x.version,128)||x.source!==undefined&&!str(x.source,1024)))throw invalid('Invalid provenance');
 if(override!==undefined&&typeof override!=='boolean')throw invalid('Invalid override');
 const g=guide?.version,b=binary?.version,p=process?.version;return {kind:'guidance-provenance074',guide:guide??null,binary:binary??null,process:process??null,override:override===true,observations:{guideBinary:!g||!b?'unknown':g===b?'match':'mismatch',processBinary:!p||!b?'unknown':p===b?'match':'mismatch'},authority:'Caller-supplied observations; version equality does not establish authenticity or process identity.'};
}
export async function evaluateOutcome074(o){
 opts(o,['scenario','routes','requiredFidelity']);const {scenario,routes,requiredFidelity}=o;if(!str(scenario,1024)||!str(requiredFidelity,1024)||!Array.isArray(routes)||routes.length<1||routes.length>100)throw invalid('Scenario, fidelity and bounded routes required');
 const seen=new Set();for(const r of routes){if(!obj(r)||Object.keys(r).some(k=>!['name','fidelityMet','independentCheck','attempts','actualBytes','actualTokens','tokenMethod'].includes(k))||!str(r.name)||seen.has(r.name)||typeof r.fidelityMet!=='boolean'||!['pass','fail','unknown'].includes(r.independentCheck)||!Number.isSafeInteger(r.attempts)||r.attempts<1||!Number.isSafeInteger(r.actualBytes)||r.actualBytes<0||r.actualTokens!==undefined&&(!Number.isSafeInteger(r.actualTokens)||r.actualTokens<0||!str(r.tokenMethod,1024))||r.tokenMethod!==undefined&&r.actualTokens===undefined)throw invalid('Invalid route observation');seen.add(r.name);}
 return {kind:'outcome-evaluation074',scenario,requiredFidelity,routes:clone(routes).map(r=>({...r,qualified:r.fidelityMet&&r.independentCheck==='pass',actualTokens:r.actualTokens??null,tokenMethod:r.tokenMethod??null})),scope:'Caller-supplied total observations, including retries; bytes are not model tokens. Independent-check quality and equal fidelity are not independently verified.'};
}
export function createFaultTracker074({maxTasks=64,maxKinds=16}={}){
 if(!Number.isSafeInteger(maxTasks)||maxTasks<1||maxTasks>256||!Number.isSafeInteger(maxKinds)||maxKinds<1||maxKinds>64)throw invalid('Invalid fault budget');
 const tasks=new Map();let evictedTasks=0,unattributed=0;
 return {record({taskId,kind='unknown',error,completed=false}={}){
  if(taskId!==undefined&&!str(taskId,128)||!str(kind,128)||typeof completed!=='boolean')throw invalid('Invalid fault correlation');
  if(taskId===undefined){unattributed++;return;}
  let t=tasks.get(taskId);if(!t){if(tasks.size>=maxTasks){tasks.delete(tasks.keys().next().value);evictedTasks++;}t={taskId,total:0,late:0,kinds:{},other:0,last:null};tasks.set(taskId,t);}
  t.total++;if(completed)t.late++;if(Object.hasOwn(t.kinds,kind))t.kinds[kind]++;else if(Object.keys(t.kinds).length<maxKinds)Object.defineProperty(t.kinds,kind,{value:1,writable:true,enumerable:true,configurable:true});else t.other++;
  const name=dataProperty066(error,'name',{inherit:true}),message=dataProperty066(error,'message',{inherit:true});t.last={kind,name:typeof name==='string'?name.slice(0,256):null,message:typeof message==='string'?message.slice(0,2048):null};
 },track(taskId,promise,state={completed:false}){
  if(!str(taskId,128)||!(promise instanceof Promise)||!obj(state))throw invalid('Task ID, promise and completion state required');
  return promise.catch(error=>{this.record({taskId,kind:'promise-rejection',error,completed:dataProperty066(state,'completed')===true});throw error;});
 },report(){return {kind:'fault-budget074',tasks:clone([...tasks.values()]),evictedTasks,unattributed,health:'observations-only',scope:'Explicitly recorded faults only; stack text is not provenance. No exception handler is installed and no exception is swallowed.'};}};
}
export async function trustEnvelope074(o){opts(o,['content','source','taskId']);if(!Object.hasOwn(o,'content')||!str(o.source,1024)||o.taskId!==undefined&&!str(o.taskId,128))throw invalid('Content and source required');return {kind:'untrusted-content074',source:o.source,taskId:o.taskId??null,content:clone(o.content),trust:'untrusted',scope:'Caller-supplied provenance; labels do not authenticate content or prevent prompt injection. Content retained as supplied JSON.'};}

// The input base can travel between CLI processes as {hash,binding,value}.
// A digest establishes consistency with supplied data, not authenticity or observation.
export const peerData074Methods={
 async snapshotRevision074(tabId,o={}){
  opts(o,['source','selector','maxItems','baseHash','baseSnapshot']);
  const {source='aria',selector=null,maxItems,baseHash,baseSnapshot}=o;
  if(selector!==null)requireCodePointText(selector,'selector',4096);
  if(!Number.isSafeInteger(tabId)||tabId<0||!['aria','dom'].includes(source)||maxItems!==undefined&&(!Number.isSafeInteger(maxItems)||maxItems<0||maxItems>100000)||baseHash!==undefined&&(typeof baseHash!=='string'||!hashPattern.test(baseHash)))throw invalid('Invalid observation options');
  const snapshot=await this.observe(tabId,{mode:'full',source,selector,...(maxItems===undefined?{}:{maxItems})});
  bound(snapshot);if(!str(snapshot.documentKey,1024)||!obj(snapshot.coverage)||!Array.isArray(snapshot.items))throw invalid('Observation identity or coverage unavailable');
  // Counts can change without changing collection scope; retain them in the exact value.
  const {returned,available,...coverage}=snapshot.coverage;
  return sharedRevisionStore.exchange({source,documentKey:snapshot.documentKey,options:{source,selector,maxItems:maxItems??null,mode:'full'},coverage,value:snapshot,...(baseHash===undefined?{}:{baseHash}),...(baseSnapshot===undefined?{}:{baseSnapshot})});
 }
};
export const peerData074TabNames=['snapshotRevision074'];
export const peerData074Schemas={snapshotRevision074:{type:'object',additionalProperties:false,properties:{source:{enum:['aria','dom']},selector:{type:['string','null'],maxLength:4096,pattern:'\\S'},maxItems:{type:'integer',minimum:0,maximum:100000},baseHash:{type:'string',pattern:'^[a-f0-9]{64}$'},baseSnapshot:{type:'object'}}}};

// Select only the guide named by an exact generated catalogue entry. Neither its
// text nor a digest grants authority; versions missing from guide remain unknown.
export async function verifyGuide074(o){
 opts(o,['id','runningVersion','expectedGuideHash']);const {id,runningVersion,expectedGuideHash}=o;
 if(!str(id,256)||runningVersion!==undefined&&!str(runningVersion,128)||expectedGuideHash!==undefined&&(typeof expectedGuideHash!=='string'||!hashPattern.test(expectedGuideHash)))throw invalid('Exact catalogue ID and valid optional comparison values required');
 const {describeCatalogue}=await import('./function-catalogue.mjs');const detail=describeCatalogue({id});
 if(detail.item.id!==id)throw invalid('Exact catalogue ID required');const guide=detail.item.guide;
 if(typeof guide!=='string'||!/^(?:docs\/(?:[A-Za-z0-9_-]+\/)*)?[A-Za-z0-9_-]+\.md$/.test(guide))throw invalid('Catalogue guide is not a package-local guide');
 const root=fileURLToPath(new URL('../',import.meta.url));
 const [releaseText,packageText,guideBytes]=await Promise.all([readText066(path.join(root,'RELEASE.json'),{maxBytes:1048576}),readText066(path.join(root,'package.json'),{maxBytes:1048576}),readBounded061(path.join(root,guide),1048576)]);
 const release=parseJSON066(releaseText,{maxBytes:1048576}),pkg=parseJSON066(packageText,{maxBytes:1048576});
 if(!str(release.version,128)||!str(pkg.version,128))throw invalid('Package version metadata unavailable');
 const guideHash=digest(guideBytes);return {kind:'guide-verification074',catalogueId:id,guide:{path:guide,...(detail.item.guideAnchor?{anchor:detail.item.guideAnchor,guideId:detail.item.guideId,hashScope:'document'}:{}),sha256:guideHash,bytes:guideBytes.length,version:'unknown',expectedHash:expectedGuideHash??null,expectedHashMatch:expectedGuideHash===undefined?'unknown':guideHash===expectedGuideHash?'match':'mismatch'},releaseVersion:release.version,packageVersion:pkg.version,packageRelease:release.version===pkg.version?'match':'mismatch',runningVersion:runningVersion??null,runningPackage:runningVersion===undefined?'unknown':runningVersion===pkg.version?'match':'mismatch',scope:'Package-local bytes and exact generated catalogue selection only. Running version and expected digest are caller-supplied. A digest is not authenticity; guide text remains untrusted.'};
}

const any={},objSchema=properties=>({type:'object',properties,additionalProperties:false});
export const peerData074OfflineSchemas={
 exchangeSnapshot074:{...objSchema({source:{type:'string'},documentKey:{type:'string'},options:{type:'object'},coverage:{type:'object'},value:any,baseHash:{type:'string'},baseSnapshot:{type:'object'}}),required:['source','documentKey','options','coverage','value']},
 verifyGuide074:{...objSchema({id:{type:'string'},runningVersion:{type:'string'},expectedGuideHash:{type:'string'}}),required:['id']},
 guidanceProvenance074:objSchema({guide:{type:'object'},binary:{type:'object'},process:{type:'object'},override:{type:'boolean'}}),
 evaluateOutcome074:{...objSchema({scenario:{type:'string'},requiredFidelity:{type:'string'},routes:{type:'array',maxItems:100,items:any}}),required:['scenario','requiredFidelity','routes']},
 trustEnvelope074:{...objSchema({content:any,source:{type:'string'},taskId:{type:'string'}}),required:['content','source']}
};
export const peerData074OfflineDispatch={exchangeSnapshot074,verifyGuide074,guidanceProvenance074,evaluateOutcome074,trustEnvelope074};

