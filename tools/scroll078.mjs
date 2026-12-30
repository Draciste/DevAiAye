import {domReader,withDOMReader} from './dom-native057.mjs';
import {scriptValue} from './script-data.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {runTargetRead} from './browser-read-failure.mjs';
// A wide DOM does not allocate a sibling-sized queue. Geometry is observation,
// not proof that scrolling changes the intended application model.
export function scrollContainerRuntime078({selector='body',maxNodes=2000,limit=10,includeAncestors=true}={},domView=domReader()){
 let roots;
 try{roots=document.querySelectorAll(selector);}
 catch(error){
  if(error?.name!=='SyntaxError')throw error;
  return {kind:'scroll-containers078',state:'invalid-selector',selectorDialect:'css',candidates:[],complete:false};
 }
 if(roots.length!==1)return {kind:'scroll-containers078',state:roots.length?'ambiguous':'not-found',count:roots.length,candidates:[],complete:false};
 const root=roots[0],rows=[];let visited=0,omitted=0,matched=0;
 const locator=el=>{
  const parts=[];let p=el,work=0;
  for(let n=0;domView(p)?.nodeType===1&&n<64;n++,p=domView(p).parentElement){
   if(!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(domView(p).localName))return null;
   let i=1;for(let q=domView(p).previousElementSibling;q;q=domView(q).previousElementSibling){if(++work>512)return null;if(domView(q).localName===domView(p).localName)i++;}
   parts.unshift(domView(p).localName+':nth-of-type('+i+')');
  }
  if(p)return null;const css=domView.path(el,parts);
  try{return document.querySelector(css)===el?css:null;}catch{return null;}
 };
 const inspect=el=>{
  visited++;const s=getComputedStyle(el),r=domView(el).getBoundingClientRect();
  const dx=Math.max(0,domView(el).scrollWidth-domView(el).clientWidth),dy=Math.max(0,domView(el).scrollHeight-domView(el).clientHeight),x=dx>1&&/(auto|scroll|overlay)/.test(s.overflowX),y=dy>1&&/(auto|scroll|overlay)/.test(s.overflowY),page=el===document.scrollingElement;
  if((x||y||page&&(dx>1||dy>1))&&r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'){
   matched++;if(rows.length<limit){const css=locator(el);rows.push({selector:css,selectorComplete:css!==null,tag:domView(el).localName,axes:{x,y,page},scroll:{left:domView(el).scrollLeft,top:domView(el).scrollTop,width:domView(el).scrollWidth,height:domView(el).scrollHeight,clientWidth:domView(el).clientWidth,clientHeight:domView(el).clientHeight},rect:{x:r.x,y:r.y,width:r.width,height:r.height},overflow:{x:s.overflowX,y:s.overflowY},basis:'Observed geometry/CSS; no input or dataset change tested'});}
  }
  if(domView(el).shadowRoot)omitted++;
 };
 let node=root;
 while(node&&visited<maxNodes){
  inspect(node);if(domView(node).firstElementChild){node=domView(node).firstElementChild;continue;}
  while(node!==root&&!domView(node).nextElementSibling)node=domView(node).parentElement;
  node=node===root?null:domView(node).nextElementSibling;
 }
 const subtreePending=node!==null;let ancestor=includeAncestors?domView(root).parentElement:null;
 if(!subtreePending)while(ancestor&&visited<maxNodes){inspect(ancestor);ancestor=domView(ancestor).parentElement;}
 const scanTruncated=subtreePending||ancestor!==null;
 return {kind:'scroll-containers078',state:'observed',candidates:rows,coverage:{visited,maxNodes,matchingObserved:matched,returned:rows.length,scanTruncated,listTruncated:matched>rows.length,openShadowRootsOmitted:omitted,selectorConstructionWorkLimit:512,complete:!scanTruncated&&!omitted&&matched===rows.length,scope:'Selected light-DOM subtree and optional ancestors; child frames and closed roots not inspected.'},meaning:'Candidates for AI selection, not an automatic best-scroll-target decision. Revalidate source and use an application postcondition before acting.'};
}
export const scroll078Methods={async findScrollContainers078(tabId,input={}){
 inspectData066(input,{maxBytes:16384,maxDepth:2,maxNodes:16});const allowed=['selector','maxNodes','limit','includeAncestors'];
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!allowed.includes(k)))throw Error('Invalid scroll discovery options');
 const o={selector:'body',maxNodes:2000,limit:10,includeAncestors:true,...input};
 if(typeof o.selector!=='string'||!o.selector.trim()||o.selector.length>4096||!Number.isSafeInteger(o.maxNodes)||o.maxNodes<1||o.maxNodes>10000||!Number.isSafeInteger(o.limit)||o.limit<1||o.limit>100||typeof o.includeAncestors!=='boolean')throw Error('Invalid scroll discovery bounds');
 const result=await runTargetRead(this,tabId,`return target.evaluate(${withDOMReader(scrollContainerRuntime078,1)},${scriptValue(o)});`);
 if(result?.state==='invalid-selector')throw Object.assign(Error('Scroll discovery expects a DOM CSS selector.'),{
  code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false,
  diagnostic:{reason:'invalid-selector',selectorDialect:'css',next:'Use standard CSS, then choose a candidate from the returned geometry.'}
 });
 return result;
}};
