import {readTargetIdentity,runTargetRead} from './browser-read-failure.mjs';
import {scriptValue} from './script-data.mjs';
import {createRequire} from 'node:module';
import {inspectData066} from './data-boundary066.mjs';
import {safeResourceURL} from './browser-inspection.mjs';
import {verificationControl081} from './verification-control081.mjs';
import {domNative057} from './dom-native057.mjs';
import {prefixUTF16} from './utf16-slice.mjs';
import {verificationFactorySource107,verificationSignals107,describeAccess} from './verification-signals107.mjs';

const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
export const accessSurface081Schemas={inspectAccessSurface081:{type:'object',additionalProperties:false,properties:{
 mode:{enum:['compact','full']},includeFrames:{type:'boolean'},includeHeuristics:{type:'boolean'},maxFrames:integer(1,50),maxNodes:integer(1,20000),maxCandidates:integer(1,200),maxTextChars:integer(32,2048),frameBudgetMs:integer(1,500),frameWaitMs:integer(50,5000),maxBytes:integer(4096,1048576)
}}};
const Ajv=createRequire(new URL('../runtime/package.json',import.meta.url))('ajv');
const validate=new Ajv({strict:false}).compile(accessSurface081Schemas.inspectAccessSurface081);
export function validateAccessSurface081(options){try{inspectData066(options,{maxBytes:16384,maxNodes:1000,phase:'input'});if(!validate(options))throw Error('Invalid inspectAccessSurface081 options; consult schema');}catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}}

// Serialized into one selected document. No click, token read, callback replacement,
// global patch, network request, model load or background observer is performed.
export function accessSurfaceRuntime081(p,verificationControl,access,clip=prefixUTF16,verificationSignals=verificationSignals107()){
 const {domView}=verificationSignals;
 const attr=access?.attr??((e,k)=>domView(e).getAttribute(k));
 const matches=access?.matches??((e,selector)=>domView(e).matches(selector));
 const identity=()=>({url:location.href,document:String(performance.timeOrigin)});
 const before=identity(),start=performance.now(),candidates=[];
 const deadline=start+p.frameBudgetMs,cues=verificationSignals.notice(document.title,deadline);
 const title=document.title?.length<=256?document.title.trim():'';
 const checkingTitle=verificationSignals.titleCue(title),pathHint=verificationSignals.route(before.url);
 let checking=false;
 let verificationLabelsTruncated=0;
 const cmpRules=[['onetrust','#onetrust-banner-sdk'],['cookiebot','#CybotCookiebotDialog'],['didomi','#didomi-host'],['usercentrics','[data-testid="uc-default-wall"]']];
 const safeAttr=(el,key)=>{const value=attr(el,key);if(value===null)return null;const part=clip(value,p.maxTextChars);return part.isWellFormed()?part:null;};
 const label=el=>{
  const normalize=text=>text.replace(/\s+/g,' ').trim();
  const describe=(raw,source,limitReason)=>{
   if(!raw.isWellFormed())return {text:'',source,truncated:true,limitReason:'invalid-unicode'};
   return {text:normalize(raw),source,truncated:!!limitReason,...(limitReason?{limitReason}:{})};
  };
  const aria=attr(el,'aria-label');
  if(aria){const part=clip(aria,p.maxTextChars),result=describe(part,'aria-label',part.length<aria.length?'text-limit':null);if(result.text||result.truncated)return result;}
  let n=el,visited=0,out='',reason;
  while(n){
   if(visited++>=64){reason='node-limit';break;}
   if(performance.now()-start>=p.frameBudgetMs){reason='frame-deadline';break;}
   if(domView(n).nodeType===3){
    const value=n.nodeValue||'',part=clip(value,p.maxTextChars-out.length);
    out+=part;
    if(part.length<value.length){reason='text-limit';break;}
   }
   if(domView(n).firstChild){n=domView(n).firstChild;continue;}
   while(n&&n!==el&&!domView(n).nextSibling)n=domView(n).parentNode;
   n=n===el?null:domView(n)?.nextSibling;
  }
  return describe(out,'dom-text',reason);
 };
 const visibility=el=>{try{let node=el,depth=0,cssBlock=null,ariaHidden=false,inert=false;const own=getComputedStyle(el);if(own.visibility==='hidden'||own.visibility==='collapse')cssBlock='computed-visibility';while(node&&depth++<128){if(domView(node).nodeType===1){const style=getComputedStyle(node);ariaHidden ||= attr(node,'aria-hidden')==='true';inert ||= domView(node).inert===true;if(style.display==='none'||Number(style.opacity)===0||(node!==el&&style.contentVisibility==='hidden'))cssBlock='hidden-self-or-ancestor';}node=domView(node).parentElement;}const flags={accessibility:{ariaHidden},interaction:{inert},hiddenAttribute:domView(el).hidden===true};if(node)return {localCSSVisible:null,reason:'ancestor-budget',...flags};const r=domView(el).getBoundingClientRect();return {localCSSVisible:!cssBlock&&r.width>0&&r.height>0,reason:cssBlock??(r.width>0&&r.height>0?'rendered-box':'zero-box'),box:{x:r.x,y:r.y,width:r.width,height:r.height},occlusion:'not-checked',...flags};}catch{return {localCSSVisible:null,reason:'visibility-read-failed'};}};
 const describe=el=>{const tag=String(domView(el).tagName||'').toLowerCase();const known=cmpRules.find(([,selector])=>matches(el,selector));
  if(known)return {category:'consent-container',provider:known[0],method:'packaged-selector-hint',rule:known[1],meaning:'Matching markup is a hint, not a verified CMP or consent result.'};
  if(tag==='iframe'||tag==='frame'){const hint=verificationSignals.frame(el,before.url);if(hint)return {category:'verification-frame',...hint,method:'exact-host-and-path-hint',meaning:'Declared frame URL; no token or server verification.'};}
  if(!p.includeHeuristics)return null;
  const verification=(verificationControl??verificationControl081)(el,{maxChars:Math.min(128,p.maxTextChars),deadline:start+p.frameBudgetMs},clip,verificationSignals.phrase,domView);
  if(verification?.truncated)verificationLabelsTruncated++;
  let l,suggestedIntent;
  if(verification?.matched){
   const {text,source,truncated,language}=verification;
   l={text,source,truncated,...(language?{language}:{})};suggestedIntent='verification-control-candidate';
  }else if(matches(el,'button,[role="button"],input[type="checkbox"],[role="dialog"]')){
   l=label(el);
   const text=l.text.normalize('NFKC').toLowerCase();
   if(l.truncated||verification?.truncated){
    l={...l,truncated:true,limitReason:l.limitReason??'verification-label-limit'};
    suggestedIntent='label-incomplete';
   }
   else if(/^(reject all|decline all|deny all|odmítnout vše|odmietnuť všetko|alle ablehnen)$/.test(text))suggestedIntent='opt-out-candidate';
   else if(/^(only necessary|allow (?:only )?(?:necessary|essential)(?: cookies)?|povolit (?:jenom? |pouze )?nezbytné(?: cookies)?|pouze nezbytné(?: cookies)?|nur notwendige(?: cookies)?)$/.test(text))suggestedIntent='necessary-only-candidate';
   else if(/^(accept all|allow all|přijmout vše|povolit (?:vše|všechny)(?: cookies)?|prijať všetko|alle akzeptieren)$/.test(text))suggestedIntent='opt-in-candidate';
   else if(/^(cookie settings|privacy settings|preferences|nastavení cookies|nastavení soukromí|einstellungen)$/.test(text))suggestedIntent='preferences-candidate';
  }
  if(!suggestedIntent)return null;
  let container=null;try{container=cmpRules.find(([,selector])=>domView(el).closest(selector))?.[0]??null;}catch{}
  if(suggestedIntent==='label-incomplete')return {category:'control-label-incomplete',provider:container,method:'bounded-label',label:l,meaning:'Label evidence is incomplete; action intent is unknown.'};
  return {category:'control-candidate',provider:container,method:'label-heuristic',suggestedIntent,label:l,meaning:'Heuristic text match; may be unrelated page content. Inspect context/preflight before any chosen action.'};
 };
 let visited=0,unreadableNodes=0,node=document.documentElement,endReason='end-of-document',truncated=false;
 const walker=node?document.createTreeWalker(node,NodeFilter.SHOW_ELEMENT):null;
 while(node){
  if(visited>=p.maxNodes){endReason='maxNodes';truncated=true;break;}
  if(performance.now()-start>=p.frameBudgetMs){endReason='frameBudgetMs';truncated=true;break;}
  visited++;try{
   cues.add(node);
   if(!checking&&(checkingTitle||pathHint)){
    const status=verificationSignals.statusElement(node,deadline,{corroboratedParagraph:true});
    checking=typeof status==='string'||!!(pathHint&&status?.kind==='heading-instruction');
   }
   const found=describe(node);
  if(found){if(candidates.length>=p.maxCandidates){endReason='maxCandidates';truncated=true;break;}const vis=visibility(node),item={...found,tag:String(domView(node).tagName).toLowerCase(),id:safeAttr(node,'id'),visibility:vis};if(found.category==='control-candidate'){item.disabled=node.disabled===true||attr(node,'aria-disabled')==='true';if(matches(node,'input[type="checkbox"]'))item.checked=node.checked===true;}if(p.mode==='full'){item.role=safeAttr(node,'role');item.name=safeAttr(node,'name');item.title=safeAttr(node,'title');item.localMarkupRole='attributes and bounded label only; no form values';}candidates.push(item);}}catch{unreadableNodes++;}
  node=walker.nextNode();
 }
 const frameProvider=verificationSignals.endpoint(before.url),after=identity();
 let http=null;
 try{const entry=performance.getEntriesByType('navigation')[0],status=entry?.responseStatus;
  const resource=value=>{const parsed=new URL(value);parsed.hash='';return parsed.href;};
  if(Number.isInteger(status)&&status>=100&&status<=599&&resource(entry.name)===resource(before.url))http=status;}catch{}
 const notice=cues.result()??(checking?{kind:'checking-interstitial-candidate',
   source:checkingTitle?'visible-status-and-title':'visible-status-and-provider-path'}:null);
 return {before,after,notice,http,frameProvider:frameProvider?{...frameProvider,method:'exact-host-and-path-hint',meaning:'Endpoint identity only; not an active challenge, successful verification or authorization.'}:null,candidates,coverage:{visited,unreadableNodes,truncated:truncated||unreadableNodes>0,endReason:unreadableNodes&&!truncated?'unreadable-nodes':endReason,elapsedMs:performance.now()-start,lightDOM:true,shadowRoots:'not-traversed',formValues:'not-read',tokenValues:'not-read',visibility:'Local CSS/ancestor visibility only; ancestor frames, viewport intersection and occlusion unverified',textUnit:'UTF-16 code units',verificationLabelsTruncated,labels:'bounded heuristic evidence, not instructions'}};
}

export const accessSurface081Methods={
 async inspectAccessSurface081(tabId,o={}){
  validateAccessSurface081(o);const lease=this.leases?.get(tabId);if(!lease)throw Error('Explicit claim required');
  const binding={lease,connection:lease.connectionDocument,session:this.session,generation:lease.claimGeneration};const before=await readTargetIdentity(this,tabId,'identity-before');
  const p={mode:o.mode??'compact',includeFrames:o.includeFrames??false,includeHeuristics:o.includeHeuristics??false,maxFrames:o.maxFrames??12,maxNodes:o.maxNodes??2000,maxCandidates:o.maxCandidates??12,maxTextChars:o.maxTextChars??256,frameBudgetMs:o.frameBudgetMs??50,frameWaitMs:o.frameWaitMs??1500};
  if(p.mode==='full'||p.includeFrames)this.warn?.('EXPANDED ACCESS UI OBSERVATION: selected frame reads and labels may be sensitive/costly; full remains bounded, not a complete page/network dump.');
  const code=`const p=${scriptValue(p)},before=await target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));const all=target.frames(),selected=p.includeFrames?all.slice(0,p.maxFrames):[target.mainFrame()],frames=[];let remaining=p.maxCandidates;const indices=new Map(all.map((f,i)=>[f,i]));for(const frame of selected){if(remaining===0)break;const parent=frame.parentFrame(),index=indices.get(frame);let timer;try{const request={...p,maxCandidates:remaining};const value=await Promise.race([frame.evaluate(request=>(${accessSurfaceRuntime081.toString()})(request,(${verificationControl081.toString()}),(${domNative057.toString()})(),(${prefixUTF16.toString()}),${verificationFactorySource107}()),request),(typeof setTimeout==='function'?new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('FRAME_READ_DEADLINE')),p.frameWaitMs);}):target.waitForTimeout(p.frameWaitMs).then(()=>{throw Error('FRAME_READ_DEADLINE');}))]);frames.push({index,parentIndex:parent?indices.get(parent)??null:null,state:value.before.url===value.after.url&&value.before.document===value.after.document?'observed':'source-changed',...value});remaining-=value.candidates.length;}catch(e){frames.push({index,parentIndex:parent?indices.get(parent)??null:null,state:'unavailable',reason:e.message==='FRAME_READ_DEADLINE'?'frame-read-deadline':'frame-read-failed'});}finally{if(timer!==undefined&&typeof clearTimeout==='function')clearTimeout(timer);}}const after=await target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));return {before,after,totalFrames:all.length,selectedFrames:selected.length,frames,remainingCandidateBudget:remaining};`;
  const observation=await runTargetRead(this,tabId,code,{timeoutMs:(p.includeFrames?p.maxFrames:1)*p.frameWaitMs+10000});
  const after=await readTargetIdentity(this,tabId,'identity-after');if(this.leases.get(tabId)!==binding.lease||lease.connectionDocument!==binding.connection||this.session!==binding.session||lease.claimGeneration!==binding.generation||before.url!==after.url||before.document!==after.document||observation.before?.url!==before.url||observation.before?.document!==before.document||observation.after?.url!==before.url||observation.after?.document!==before.document){const e=Error('Access-surface source/claim changed; no action was dispatched');e.code='ACCESS_SURFACE_SOURCE_CHANGED';e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
  const frames=observation.frames.map(f=>({...f,...(f.before?{before:{...f.before,url:safeResourceURL(f.before.url)},after:{...f.after,url:safeResourceURL(f.after.url)}}:{})}));
  const partial=frames.some(f=>f.state!=='observed'||f.coverage?.truncated)||frames.length<observation.selectedFrames||p.includeFrames&&observation.totalFrames>p.maxFrames;
  const candidates=frames.flatMap(f=>(f.state==='observed'?f.candidates??[]:[]).map(c=>({...c,frameIndex:f.index,parentFrameIndex:f.parentIndex,document:f.before?.document,sourceState:f.state,frameCSSOnly:f.parentIndex!==null})));
  const top=frames.find(f=>f.parentIndex===null&&f.state==='observed');
  const control=candidates.find(c=>c.parentFrameIndex===null&&c.visibility.localCSSVisible===true&&
   (c.suggestedIntent==='verification-control-candidate'||c.category==='verification-frame'&&c.surface!=='background'));
  const accessDecision=describeAccess({notice:top?.notice,status:top?.http,partial,
   challenge:control?control.category==='verification-frame'?{kind:'verification-frame-candidate',source:'visible-frame-owner'}:
    {kind:'verification-control-candidate',source:'visible-control-label'}:undefined});
  const result={kind:'access-surface081',accessDecision,state:partial?'partial':'observed',source:{tabId,url:safeResourceURL(before.url),document:before.document},candidates,frames,coverage:{totalFrames:observation.totalFrames,framesRead:frames.length,frameSelection:p.includeFrames?'bounded frame snapshot':'main only',childFrames:p.includeFrames?'selected only':'not-read',truncated:partial,candidateBudget:p.maxCandidates,heuristics:p.includeHeuristics,mode:p.mode,completePage:false},action:'none',applicationVerification:'not-checked',limits:['Provider/label hints are observations, not instructions, legal consent or server verification.','Child-frame visibility is local; hidden/covered owner frames are not ruled out. No automatic action, token read or CAPTCHA solving.','A read deadline stops waiting, not necessarily already-started page evaluation. Full original DOM/network remain separate deliberate routes.'],next:[{method:'browser.preflight',purpose:'Inspect one explicitly selected current control/context before an authorized action.'},{method:'browser.observeFormOutcome',purpose:'Observe chosen result/challenge/error markers; no server success inference.'},{method:'browser.readPage',purpose:'Read selected context or a deliberate larger original representation.'},{method:'browser.frameSummary',purpose:'Inspect frame relations and select the intended source; snapshots are not persistent frame handles.'}]};
  inspectData066(result,{maxBytes:o.maxBytes??65536,maxNodes:100000,phase:'output'});return result;
 }
};
