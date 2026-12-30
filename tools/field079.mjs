import {domReader,withDOMReader} from './dom-native057.mjs';
import {scriptValue} from './script-data.mjs';
import {declaredAnchorHref,imageRuntime,referenceLength} from './browser-pipeline.mjs';
import {createRequire} from 'node:module';
import {inspectData066} from './data-boundary066.mjs';
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const selector={type:'string',minLength:1,maxLength:4096,pattern:'\\S'};
const object=properties=>({type:'object',additionalProperties:false,properties});
export const field079Schemas={
 observeElement079:{...object({selector,durationMs:integer(100,5000),intervalMs:integer(25,1000)}),required:['selector']},
 visualSourceBundle079:{...object({selector,collection:{enum:['combined','separate']},maxNodes:integer(1,10000),maxItems:integer(1,100),maxChars:integer(1,16000),maxBytes:integer(4096,262144)}),required:['selector']}
};
const Ajv=createRequire(new URL('../runtime/package.json',import.meta.url))('ajv');
const ajv=new Ajv({strict:false});const validators=Object.fromEntries(Object.entries(field079Schemas).map(([k,v])=>[k,ajv.compile(v)]));
export function validateField079(name,options){try{inspectData066(options,{maxBytes:262144,maxNodes:10000,phase:'input'});if(!validators[name]?.(options))throw Error('Invalid options for '+name+'; consult its schema');}catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}}
function binding(c,id){const lease=c.leases?.get(id);if(!lease)throw Error('Explicit claim required');return {lease,session:c.session,connection:lease.connectionDocument};}
async function finish(c,id,b,before){const after=await c.identity(id);if(c.leases.get(id)!==b.lease||c.session!==b.session||b.lease.connectionDocument!==b.connection||before.url!==after.url||before.document!==after.document)throw Error('Source or claim changed');}

// Runs in the selected main document. Timer sampling continues independently of rAF.
export async function observeElementRuntime079(p){
 const started=performance.now(),nodes=document.querySelectorAll(p.selector);
 if(nodes.length!==1)return {state:nodes.length?'ambiguous':'inaccessible',matches:nodes.length,samples:[],raf:{state:'unknown',callbacks:0},elapsedMs:performance.now()-started};
 const el=nodes[0],samples=[];let rafId=null,callbacks=0,closed=false,rafError=false;
 const frame=()=>{if(closed)return;callbacks++;try{rafId=requestAnimationFrame(frame);}catch{rafError=true;}};
 if(typeof requestAnimationFrame==='function')try{rafId=requestAnimationFrame(frame);}catch{rafError=true;}
 const sample=()=>{const atMs=performance.now()-started;try{if(!el.isConnected){samples.push({atMs,state:'inaccessible'});return;}const r=el.getBoundingClientRect(),style=getComputedStyle(el);samples.push({atMs,state:'observed',box:{x:r.x,y:r.y,width:r.width,height:r.height},focus:document.activeElement===el,documentFocus:typeof document.hasFocus==='function'?document.hasFocus():null,documentVisibility:document.visibilityState??null,cssVisibility:{display:style.display,visibility:style.visibility,opacity:style.opacity},checkVisibility:typeof el.checkVisibility==='function'?el.checkVisibility():null});}catch{samples.push({atMs,state:'inaccessible'});}};
 try{sample();await new Promise(resolve=>{const tick=()=>{if(performance.now()-started>=p.durationMs){sample();resolve();return;}sample();setTimeout(tick,Math.min(p.intervalMs,Math.max(1,p.durationMs-(performance.now()-started))));};setTimeout(tick,Math.min(p.intervalMs,p.durationMs));});}finally{closed=true;if(rafId!==null&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(rafId);}
 const observed=samples.filter(s=>s.state==='observed');const changed=observed.some(s=>JSON.stringify(s.box)!==JSON.stringify(observed[0].box));
 return {state:observed.length!==samples.length?'inaccessible':observed.length<2?'unknown':changed?'changing-geometry':'unchanged-observed-geometry',matches:1,samples,raf:{state:typeof requestAnimationFrame!=='function'?'unavailable':rafError?'unknown':callbacks?'callbacks-observed':'no-callbacks',callbacks},elapsedMs:performance.now()-started};
}

// Bounded light-DOM traversal; labels identify declarations, never original quality.
export function visualDetailsRuntime079(p,anchorHref=declaredAnchorHref,lengthOf=referenceLength,domView=domReader()){
 const roots=document.querySelectorAll(p.selector);if(roots.length!==1)return {state:roots.length?'ambiguous':'inaccessible',matches:roots.length};
 let node=roots[0],visited=0,chars=0,truncated=false,labelsClipped=0;
 const canvases=[],links=[];
 const boundedText=root=>{
  let current=root,examined=0,text='',clipped=false;
  while(current){
   if(examined>=256||text.length>=2048){clipped=true;break;}
   examined++;
   if(domView(current).nodeType===3){
    const value=domView(current).nodeValue??'',remaining=2048-text.length;
    text+=value.slice(0,remaining);
    if(value.length>remaining){clipped=true;break;}
   }
   if(domView(current).firstChild){current=domView(current).firstChild;continue;}
   while(current!==root&&!domView(current).nextSibling)current=domView(current).parentNode;
   current=current===root?null:domView(current).nextSibling;
  }
  if(clipped){
   if(/[\uD800-\uDBFF]$/.test(text))text=text.slice(0,-1);
   labelsClipped++;truncated=true;
  }
  return {text,clipped};
 };
 const clip=v=>{const s=String(v??'');let out=s.slice(0,Math.max(0,Math.min(2048,p.maxChars-chars)));
  if(out.length<s.length&&/[\uD800-\uDBFF]$/.test(out)&&/[\uDC00-\uDFFF]/.test(s.charAt(out.length)))out=out.slice(0,-1);chars+=out.length;if(out.length<s.length)truncated=true;return out;};
 while(node&&visited<p.maxNodes){visited++;if(domView(node).nodeType===1){const tag=domView(node).tagName?.toLowerCase();if(tag==='canvas'&&canvases.length>=p.maxItems){truncated=true;}else if(tag==='canvas'){const r=domView(node).getBoundingClientRect();canvases.push({backing:{width:node.width,height:node.height},cssBox:{width:r.width,height:r.height},meaning:'Canvas contents and rendered source unknown'});}else if(tag==='a'){const href=domView(node).getAttribute('href')||domView(node).getAttribute('xlink:href')||'',rel=domView(node).getAttribute('rel')||'',download=domView(node).getAttribute('download');const {text:label,clipped:sourceClipped}=boundedText(node);if(/original|download|permalink|permanent|full.?size|stáhn|originál/i.test(label+' '+href+' '+rel)||download!==null){if(links.length<p.maxItems){
   const resolvedHref=anchorHref(node),length=lengthOf(resolvedHref,p.maxChars-chars,Math.min(p.maxChars-chars,2048));
   if(length===null)truncated=true;
   else chars+=resolvedHref.length;
   const emittedLabel=clip(label);
   if(!sourceClipped&&emittedLabel.length<label.length)labelsClipped++;
   links.push({...(length===null?{omittedFields:['href']}:{href:resolvedHref}),text:emittedLabel,rel:clip(rel),download:download===null?null:clip(download),meaning:'Candidate based on declaration or label; original and availability unverified'});
  }else truncated=true;}}}
 if(chars>=p.maxChars){truncated=true;break;}if(domView(node).firstChild){node=domView(node).firstChild;continue;}while(node&&node!==roots[0]&&!domView(node).nextSibling)node=domView(node).parentNode;if(node===roots[0]){node=null;break;}node=domView(node)?.nextSibling;}
 if(node)truncated=true;return {state:'observed',canvases,links,coverage:{visited,truncated,labelsClipped,scope:'Selected main-document light DOM subtree; child frames and shadow roots excluded',linkSelection:'Bounded label/href/rel/download hints; not exhaustive'}};
}
export const field079Methods={
 async observeElement079(id,o={}){validateField079('observeElement079',o);const b=binding(this,id),before=await this.identity(id),p={selector:o.selector,durationMs:o.durationMs??1000,intervalMs:o.intervalMs??100};const result=await this.run(await this.targetCode(id,`return target.evaluate(${observeElementRuntime079.toString()},${scriptValue(p)});`),{timeoutMs:p.durationMs+30000});await finish(this,id,b,before);return {kind:'element-observation079',source:{tabId:id,...before,frame:'main document'},...result,limits:['Samples are observations only; unchanged sampled geometry does not establish continuous stability, actionability or cause of timeout.','CSS visibility is not occlusion or viewport visibility. Timers and animation callbacks can be throttled; elapsed time may exceed the requested window.','No focus, foreground change or input was requested.']};},
 async visualSourceBundle079(id,o={}){validateField079('visualSourceBundle079',o);const b=binding(this,id),before=await this.identity(id),p={selector:o.selector,maxNodes:o.maxNodes??2000,maxItems:o.maxItems??30,maxChars:o.maxChars??8000,maxBytes:o.maxBytes??65536};const collection=o.collection??'combined';
  const started=performance.now();
  let images,details,documentCollectionMs=null;
  if(collection==='separate'){
   images=await this.imageSources(id,p);
   details=await this.run(await this.targetCode(id,`return target.evaluate(p=>(${withDOMReader(visualDetailsRuntime079,3)})(p,${declaredAnchorHref.toString()},${referenceLength.toString()}),${scriptValue(p)});`));
  }else{
   const sample=await this.run(await this.targetCode(id,`return target.evaluate(p=>{
    const started=performance.now();
    const anchorHref=${declaredAnchorHref.toString()};
    const lengthOf=${referenceLength.toString()};
    const images=(${withDOMReader(imageRuntime,3)})(p,anchorHref,lengthOf),details=(${withDOMReader(visualDetailsRuntime079,3)})(p,anchorHref,lengthOf);
    return {images,details,documentCollectionMs:performance.now()-started};
   },${scriptValue(p)});`));
   await finish(this,id,b,before);
   if(sample.images?.error)throw Error('Image source read: '+sample.images.error);
   images={kind:'image-sources',...sample.images};details=sample.details;documentCollectionMs=sample.documentCollectionMs;
  }
  if(collection==='separate')await finish(this,id,b,before);
  const collectionMs=performance.now()-started;
  const result={kind:'visual-source-bundle079',source:{tabId:id,...before,frame:'main document'},images,details,collection,
   evidence:{declarations:details.state,canvasGeometry:details.canvases?.length?'observed':'no-observation',
    renderedPixels:{state:'not-observed',method:'browser.captureVisual'},networkResources:{state:'not-observed',method:'browser.diagnoseRoutes'}},
   limits:['Selected representation only; rendered image and original quality are unverified.','Main document light DOM only; no child frame, shadow root or virtualized/unloaded content coverage.','No download, fetch, OCR or pixel inspection. Links are candidates and are not ranked as originals.']};const formatStart=performance.now();
  const payloadBytes=Buffer.byteLength(JSON.stringify(result),'utf8');
  result.measurement={documentCollectionMs,collectionAndIdentityMs:collectionMs,formatMs:performance.now()-formatStart,payloadBytes,scope:'UTF-8 JSON before measurement and transport envelopes'};
  if(Buffer.byteLength(JSON.stringify(result),'utf8')>p.maxBytes)throw Error('Result exceeds maxBytes; reduce bounds');return result;}
};
export const field079MethodNames=Object.freeze(Object.keys(field079Methods));
