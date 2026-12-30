import {waitForReadInterval} from './read-contract.mjs';
import {scriptValue} from './script-data.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
import {resolveDisplayProfile,displayProfile051Schema} from './browser-display051.mjs';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

// Bounded main-document geometry; diagnostics, not universal usability certification.
export function responsiveLayout051({checks=[],queries=[],maxNodes=3000}={}){
 const root=document.documentElement,viewport={width:innerWidth,height:innerHeight,dpr:devicePixelRatio},w=root.clientWidth||innerWidth;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT),overflow=[];let e=walker.currentNode,scanned=0;
 while(e&&scanned<maxNodes){scanned++;const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'&&(r.left< -1||r.right>w+1)&&overflow.length<20)overflow.push({tag:e.tagName.toLowerCase(),id:(e.id||'').slice(0,128),left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width)});e=walker.nextNode();}
 const landmarks=checks.map(c=>{let nodes;try{nodes=document.querySelectorAll(c.selector);}catch{return {selector:c.selector,state:'invalid-selector'};}
  if(nodes.length!==1)return {selector:c.selector,count:nodes.length,state:nodes.length?'ambiguous':c.required===false?'optional-absent':'missing'};
  const el=nodes[0],r=el.getBoundingClientRect(),s=getComputedStyle(el),visible=typeof el.checkVisibility==='function'?el.checkVisibility({checkVisibilityCSS:true}):s.visibility!=='hidden'&&s.display!=='none'&&!!(r.width&&r.height);
  const fits=r.left>=-1&&r.right<=w+1;return {selector:c.selector,count:1,state:!visible?'hidden':c.mustFit!==false&&!fits?'outside-width':'observed',visible,fitsWidth:fits,box:{x:r.x,y:r.y,width:r.width,height:r.height},textClipped:el.clientWidth>0&&el.scrollWidth>el.clientWidth+1,touchTargetHint:r.width<24||r.height<24?'smaller-than-24-css-pixels':'not-small-by-box',note:'Geometry hint; not WCAG certification, hit testing or proof of intended layout'};});
 return {identity:{document:String(performance.timeOrigin),url:location.href},viewport,documentSize:{width:root.scrollWidth,height:root.scrollHeight},horizontalOverflow:root.scrollWidth>w+1,overflow,landmarks,media:queries.map(query=>({query,matches:matchMedia(query).matches})),coverage:{scanned,truncated:!!e,overflowCandidatesCapped:overflow.length===20,scope:'main light DOM; negative/translated elements and intentional scrollers can be false positives; shadow and child-frame layout not inspected'}};
}
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
export const responsive051Methods={
 async testResponsive(tabId,{profiles,checks=[],queries=[],screenshots,ready,settleMs=100,maxNodes=3000,acknowledge=false,acknowledgeReset=false,acknowledgeCost=false}={}){
  if(!this.leases.get(tabId)?.owned||acknowledge!==true||acknowledgeReset!==true)throw Error('Responsive testing requires owned tab, acknowledge:true and acknowledgeReset:true');
  if(!Array.isArray(profiles)||profiles.length<1||profiles.length>12||profiles.some(p=>!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['preset','width','height','dpr','mode','orientation','touch'].includes(k))))throw Error('Provide 1-12 explicit display profiles');
  if(!Array.isArray(checks)||checks.length>20||checks.some(c=>!c||typeof c.selector!=='string'||!c.selector.trim()||!withinCodePoints(c.selector,512)||Object.keys(c).some(k=>!['selector','required','mustFit'].includes(k))||['required','mustFit'].some(k=>c[k]!==undefined&&typeof c[k]!=='boolean')))throw Error('Invalid responsive checks');
  if(!Array.isArray(queries)||queries.length>20||queries.some(q=>typeof q!=='string'||!withinCodePoints(q,512))||!int(settleMs,0,3000)||!int(maxNodes,1,10000))throw Error('Invalid responsive bounds');
  if(ready!==undefined&&(typeof ready!=='string'||!ready.trim()||!withinCodePoints(ready,512)))throw Error('Invalid readiness selector');
  if(screenshots!==undefined&&(!screenshots||typeof screenshots.directory!=='string'||!screenshots.directory.trim()||!['viewport','fullPage'].includes(screenshots.mode??'viewport')||Object.keys(screenshots).some(k=>!['directory','mode'].includes(k))))throw Error('Invalid responsive screenshot options');
  if(screenshots?.mode==='fullPage'&&acknowledgeCost!==true)throw Error('Full-page sweep requires acknowledgeCost:true');
  const resolvedProfiles=profiles.map(p=>resolveDisplayProfile(p));if(screenshots&&resolvedProfiles.some(p=>p.width*p.height>16000000)&&acknowledgeCost!==true)throw Error('High-resolution responsive screenshots require acknowledgeCost:true');
  const source=await this.identity(tabId),runId=randomUUID(),samples=[];let handle=null,restore=null,failure=null;
  if(screenshots)await mkdir(path.resolve(screenshots.directory),{recursive:true});
  try{
   for(let index=0;index<profiles.length;index++){
    const current=await this.identity(tabId);if(current.document!==source.document||current.url!==source.url)throw Error('Responsive source changed');
    let applied;try{applied=await this.setDisplayProfile(tabId,{...profiles[index],acknowledge:true,acknowledgeReset:true,expectedDocument:source.document,...(handle?{replaceHandle:handle}:{})});}catch(e){if(e.environmentHandle)handle=e.environmentHandle;throw e;}
    handle=applied.handle;if(settleMs)await waitForReadInterval(settleMs);
    if(ready){const r=await this.waitForState(tabId,{ready,timeoutMs:5000});if(r.state!=='ready')throw Error('Responsive readiness: '+r.state);}
    const layout=await this.run(await this.targetCode(tabId,`return target.evaluate(${responsiveLayout051.toString()},${scriptValue({checks,queries,maxNodes})});`));
    if(layout.identity.document!==source.document||layout.identity.url!==source.url)throw Error('Responsive document changed during sample');
    const sample={index,requested:profiles[index],profile:applied.profile,layout};samples.push(sample);
    if(screenshots){const shot=await this.captureParityVisual(tabId,{output:path.resolve(screenshots.directory,runId+'-'+index+'.png'),mode:screenshots.mode??'viewport',scale:'css',maxPixels:acknowledgeCost?40000000:16000000,acknowledgeCost});sample.screenshot=shot;if(shot.identity.document!==source.document||shot.identity.url!==source.url){sample.screenshotMismatch=true;throw Error('Screenshot source differs from responsive layout');}}
   }
  }catch(e){failure={code:e.code??null,message:String(e.message).slice(0,1000)};}
  finally{if(handle)try{restore=await this.restoreEnvironment(handle,{acknowledgeUnknownReset:true});if(restore.state!=='reset')handle=restore.remainingHandle??handle;else handle=null;}catch(e){restore={state:'unknown',code:e.code??null,message:String(e.message).slice(0,1000)};}}
  const landmarkIssues=samples.flatMap(s=>s.layout.landmarks.filter(x=>!['observed','optional-absent'].includes(x.state)).map(x=>({index:s.index,selector:x.selector,state:x.state})));
  const measuredAll=!failure&&samples.length===profiles.length;
  const landmarksRequested=samples.some(s=>s.layout.landmarks.length);
  const assessment={landmarks:landmarkIssues.length?'failed':!measuredAll?'incomplete':!landmarksRequested?'not-requested':'passed',
    layoutOverflow:samples.some(s=>s.layout.horizontalOverflow)?'observed':measuredAll?'not-observed':'unverified',measuredAll};
  return {kind:'responsive-test',runId,assessment,state:failure?'incomplete':handle?'restore-incomplete':'completed',samples,requested:profiles.length,failure,restore,remainingHandle:handle,summary:{overflowAt:samples.filter(s=>s.layout.horizontalOverflow).map(s=>s.index),landmarkIssues},limits:['Bounded geometry and caller assertions; not complete usability, accessibility or cross-browser qualification.','No implicit reload, UA change or lazy-load crawl. Mobile layout is emulation, not a physical device.','Reset removes our overrides; unknown previous external overrides cannot be restored exactly.','Screenshots cover current rendered content, not every virtualized record.']};
 }
};
const selectorSchema={type:'string',minLength:1,maxLength:512,pattern:'\\S'};
const checkSchema={type:'object',additionalProperties:false,required:['selector'],properties:{selector:selectorSchema,required:{type:'boolean'},mustFit:{type:'boolean'}}};
const screenshotSchema={type:'object',additionalProperties:false,required:['directory'],properties:{directory:{type:'string',minLength:1,pattern:'\\S'},mode:{enum:['viewport','fullPage']}}};
export const responsive051Schemas={testResponsive:{
 type:'object',required:['profiles','acknowledge','acknowledgeReset'],additionalProperties:false,
 properties:{
  profiles:{type:'array',minItems:1,maxItems:12,items:displayProfile051Schema},
  checks:{type:'array',maxItems:20,items:checkSchema},queries:{type:'array',maxItems:20,items:{type:'string',maxLength:512}},
  screenshots:screenshotSchema,ready:selectorSchema,settleMs:{type:'integer',minimum:0,maximum:3000},maxNodes:{type:'integer',minimum:1,maximum:10000},
  acknowledge:{const:true},acknowledgeReset:{const:true},acknowledgeCost:{type:'boolean',description:'Required for full-page screenshots or a screenshot profile exceeding 16,000,000 CSS pixels.'}
 },
 allOf:[{
  if:{required:['screenshots'],properties:{screenshots:{required:['mode'],properties:{mode:{const:'fullPage'}}}}},
  then:{required:['acknowledgeCost'],properties:{acknowledgeCost:{const:true}}}
 }]
}};
