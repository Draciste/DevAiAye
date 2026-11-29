import {scriptValue} from './script-data.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {semanticRuntime} from './browser-semantic.mjs';
import {domNative057} from './dom-native057.mjs';

// Runs inside the chosen main document. It retains the actual control across samples.
export async function popup068Runtime(p, semantic, access) {
 const {prop,attr,query,tree,contains,check,matches}=access;
 const fail=(code,message)=>{const e=Error(message);e.code=code;throw e;};
 const one=(selector,label)=>{const a=query(document,selector);if(a.length!==1)fail('POPUP_SCOPE',label+' must match exactly one element');return a[0];};
 const control=one(p.selector,'Control');
 if(prop(control,'tagName')==='SELECT') {
  if(p.rootSelector!==undefined||p.optionSelector!==undefined)fail('POPUP_SCOPE','Native select does not accept popup root or option selector overrides');
  const native=semantic({selector:p.selector,options:true,query:'',offset:p.offset,limit:p.limit,scanLimit:p.scanLimit,maxValueChars:p.maxValueChars,cursor:null},access);
  return {kind:'popup-options',type:'native-select',state:native.coverage.totalOptions?'observed':'empty',association:'native-select',popupVisibility:'not-observed',waitApplied:false,native};
 }
 if(p.optionSelector!==undefined)matches(control,p.optionSelector);
 const id=()=>{const raw=attr(control,'aria-controls');if(!raw||raw.length>4096)return null;const ids=raw.trim().split(/\s+/).filter(Boolean);return ids.length===1?ids[0]:null;};
 const visible=e=>{for(let n=e;n;n=prop(n,'parentElement')){const s=getComputedStyle(n);if(attr(n,'hidden')!==null||attr(n,'aria-hidden')==='true'||s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'||s.contentVisibility==='hidden'||(s.display!=='contents'&&!check(n)))return false;}return true;};
 const textPrefix=e=>{let n=prop(e,'firstChild'),seen=0,out='',clipped=false;while(n&&seen<128&&out.length<p.maxValueChars){seen++;if(prop(n,'nodeType')===3){const room=p.maxValueChars-out.length,part=n.substringData(0,room+1);if(part.length>room)clipped=true;out+=part.slice(0,room);}if(prop(n,'nodeType')===1&&(attr(n,'hidden')!==null||attr(n,'aria-hidden')==='true')){}else if(prop(n,'firstChild')){n=prop(n,'firstChild');continue;}while(n&&n!==e&&!prop(n,'nextSibling'))n=prop(n,'parentNode');n=n&&n!==e?prop(n,'nextSibling'):null;}return {text:out.trim(),truncated:clipped||!!n,visitedNodes:seen};};
 const aria=(e,k)=>{const v=attr(e,k);return v==='true'||v==='false'?v:null;};
 const start=performance.now();let samples=0,last;
 do {
  if(one(p.selector,'Control')!==control)fail('POPUP_SOURCE_CHANGED','Control element changed during observation');
  const expanded=aria(control,'aria-expanded'),busy=aria(control,'aria-busy');let root=null,association='unobserved';
  if(p.rootSelector!==undefined){const roots=query(document,p.rootSelector);if(roots.length>1)fail('POPUP_SCOPE','Popup root must match at most one element');root=roots[0]??null;association='caller-specified';}
  else {const targetId=id();if(targetId){const roots=query(document,'#'+CSS.escape(targetId));if(roots.length>1)fail('POPUP_SCOPE','aria-controls ID is ambiguous');root=roots[0]??null;association='aria-controls';}}
  let state='unobserved',rows=[],scanned=0,matched=0,skipped=0,truncated=false,rootVisible=null;
  if(root){rootVisible=visible(root);if(expanded==='false'||!rootVisible)state='closed';else if(busy==='true'||aria(root,'aria-busy')==='true')state='loading';else {
   const walker=tree(document,root);let n=root;while(n&&scanned<p.scanLimit){scanned++;const role=attr(n,'role');if((p.optionSelector!==undefined?matches(n,p.optionSelector):role&&role.length<=256&&role.trim().split(/\s+/)[0]==='option')&&visible(n)){matched++;if(skipped<p.offset){skipped++;n=walker.nextNode();continue;}if(rows.length>=p.limit){truncated=true;break;}const t=textPrefix(n);rows.push({text:t.text,textTruncated:t.truncated,selected:aria(n,'aria-selected'),disabled:aria(n,'aria-disabled')});}n=walker.nextNode();}if(n)truncated=true;
   state=rows.length?'observed':truncated?'unobserved':'no-matching-options';
  }} else if(expanded==='false')state='closed';else if(busy==='true')state='loading';
  last={kind:'popup-options',type:root?(contains(control,root)?'custom-descendant':'custom-external'):'custom-unresolved',state,association,control:{expanded,busy},root:{found:!!root,visible:rootVisible,busy:root?aria(root,'aria-busy'):null},options:rows,coverage:{optionSemantics:p.optionSelector===undefined?'explicit-role-option':'caller-declared-selector',optionSelector:p.optionSelector??null,scanned,truncated,offset:p.offset,skipped,totalMatches:truncated?null:matched,nextOffset:truncated&&rows.length?p.offset+rows.length:null,paging:'Each offset is a new live DOM sample, not an immutable cursor; changes can cause duplicates or gaps.',limit:p.limit,scanLimit:p.scanLimit,textLimit:p.maxValueChars,scope:'Visible matches in associated light-DOM root (including root) only; no frames, shadow DOM, aria-owns or virtualized unseen options',text:'Bounded descendant text-node prefix; not computed accessible name',visibility:'CSS and checkVisibility approximation; not occlusion or viewport'}};
  samples++;if(!p.waitMs||state==='observed'||performance.now()-start>=p.waitMs)break;
  await new Promise(r=>setTimeout(r,Math.min(p.intervalMs,Math.max(0,p.waitMs-(performance.now()-start)))));
 }while(true);
 return {...last,samples,elapsedMs:Math.round(performance.now()-start),waitMs:p.waitMs};
}
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const str=x=>typeof x==='string'&&x.trim()&&withinCodePoints(x,4096);
export const browserPopup068Methods={
 async probePopupOptions(tabId,options={}) {
  // The three bounded selectors may include escaped JSON characters or
  // four-byte code points. Keep a separate cap for the whole request.
  inspectData066(options,{maxBytes:65536,maxDepth:3,maxNodes:32,phase:'input'});
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['selector','rootSelector','optionSelector','limit','scanLimit','maxValueChars','waitMs','intervalMs','offset','acknowledgeCost'].includes(k)))throw Error('Invalid popup options');
  const {selector,rootSelector,optionSelector,limit=25,scanLimit=2000,maxValueChars=256,waitMs=0,intervalMs=100,offset=0,acknowledgeCost=false}=options;
  if(!str(selector)||rootSelector!==undefined&&!str(rootSelector)||optionSelector!==undefined&&(!str(optionSelector)||!withinCodePoints(optionSelector,512))||!int(limit,1,1000)||!int(scanLimit,1,100000)||!int(offset,0,10000)||typeof acknowledgeCost!=='boolean'||!int(maxValueChars,1,1024)||!int(waitMs,0,5000)||!int(intervalMs,25,1000))throw Error('Invalid popup options');
  if((limit>100||scanLimit>10000)&&!acknowledgeCost)throw Error('Larger popup read requires acknowledgeCost:true; HIGH OVERHEAD');
  const lease=this.leases?.get(tabId),session=this.session,connection=lease?.connectionDocument;if(!lease||!connection)throw Error('Active same-session tab lease required');
  const before=await this.identity(tabId);if(typeof before?.document!=='string'||!before.document||typeof before.url!=='string')throw Error('Source identity unavailable');
  const p={selector,...(rootSelector===undefined?{}:{rootSelector}),...(optionSelector===undefined?{}:{optionSelector}),limit,scanLimit,maxValueChars,waitMs,intervalMs,offset};
  const body=`return target.evaluate(p=>(${popup068Runtime.toString()})(p,(${semanticRuntime.toString()}),(${domNative057.toString()})()),${scriptValue(p)});`;
  const result=await this.run(await this.targetCode(tabId,body),{timeoutMs:Math.max(10000,waitMs+5000)});
  const after=await this.identity(tabId);if(this.leases?.get(tabId)!==lease||this.session!==session||lease.connectionDocument!==connection||after?.document!==before.document||after?.url!==before.url||result?.native&&result.native.identity?.document!==before.document)throw Error('Source or lease changed during popup observation');
  return {...result,identity:before,...(limit>100||scanLimit>10000?{warnings:['HIGH OVERHEAD: explicitly expanded popup acquisition; browser/transport bounds still apply.']}:{}),effectsDispatched:false,limits:'DOM observations are sampled; author-supplied ARIA and caller association can be incorrect. No-matching-options means no visible selector matches remain at this offset in the completely scanned root; option semantics and server inventory remain unknown. Wait does not open or interact with the popup.'};
 }
};
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum}),selector={type:'string',minLength:1,maxLength:4096,pattern:'\\S'};
export const browserPopup068Schemas={probePopupOptions:{type:'object',additionalProperties:false,required:['selector'],properties:{selector,rootSelector:{...selector,description:'Explicit caller-asserted association, including portal root. Omit to use a single aria-controls ID.'},optionSelector:{type:'string',minLength:1,maxLength:512,pattern:'\\S',description:'Caller-declared option semantics; scoped to associated light-DOM root. Default: explicit role=option.'},limit:integer(1,1000),scanLimit:integer(1,100000),offset:integer(0,10000),acknowledgeCost:{type:'boolean'},maxValueChars:integer(1,1024),waitMs:integer(0,5000),intervalMs:integer(25,1000)}}};
