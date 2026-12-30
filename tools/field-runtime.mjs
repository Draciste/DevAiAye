import {domReader} from './dom-native057.mjs';
import {paintRisk} from './text-paint.mjs';
export function projectFieldPathURL(value,base=value){
 if(value.length>8192||base.length>8192)return null;
 try{
  const url=new URL(value,base);
  return ['http:','https:'].includes(url.protocol)?url.origin+url.pathname:url.protocol;
 }catch{return '';}
}

export const fieldRuntimeSource=`((request,root)=>(${fieldRuntime.toString()})(request,root,${projectFieldPathURL.toString()},{},${paintRisk.toString()},(${domReader.toString()})()))`;

// Runs in the page: never builds whole-region text before applying bounds.
export function fieldRuntime(request,suppliedRoot,projectPath,shared={},inspectInk=paintRisk,domView=domReader()) {
 const {selector,exclude,maxNodes,maxChars,maxItems,includeFormValues,collectControls=true,independentBudgets=false,gridStructure=false,visibility='dom',frameOwnerHint=false,visualContentHint=false,visualInventory=0,visualTypes,gridPage=null,gridBinding,widgetState=false,listboxOptions=false,activeOptionId=null,activeOptionElement=null,controlledGridSource=null,relatedContext=false,maxContextNodes=1000,maxContextChars=4000,urlMode='raw',composed=false,textBlocks=false,textSegments=0,compactWhitespace=false,requireResolved=[],tableInventory=false,linkContext=false}=request;
 let root=suppliedRoot;
 if(!root)try{root=document.querySelector(selector);}catch{return {error:'invalid_selector',selectorField:'selector'};}
 for(const [index,s] of exclude.entries())try{document.querySelector(s);}catch{return {error:'invalid_selector',selectorField:'exclude/'+index};}
 if(suppliedRoot&&(suppliedRoot.ownerDocument!==document||suppliedRoot.isConnected===false))return {error:'source_changed'};
 if(!root)return {error:'scope_not_found'};
 const start=String(performance.timeOrigin), items=[], textParts=[]; let visited=0, chars=0, textChars=0, controlChars=0, truncated=false, endReason='end-of-scope', controlsOmitted=false, textOmitted=false, controlsCountOmitted=false, controlCharsOmitted=false, urlOmitted=false, frameOwners=0, visibleFrameOwners=0;
 const expectedGridDocument=gridPage?.cursor?.document??gridPage?.expectedDocument;
 if(expectedGridDocument!==undefined&&expectedGridDocument!==start)return {error:'grid_document_changed'};
 const visualElements={canvas:0,svg:0,video:0,embed:0,object:0};
 const urlValue=(value,base=location.href)=>{
  if(urlMode==='raw')return value;
  const projected=(projectPath??projectFieldPathURL)(value,base);
  if(projected===null){truncated=true;urlOmitted=true;}
  return projected;
 };
 const identity=()=>({url:urlValue(location.href)??'',document:start});
 const urlCoverage=urlMode==='path'?{urlProjection:'HTTP(S) origin and path; query, fragment and userinfo omitted. Other schemes retain scheme only. Page text and labels are unchanged.',
  urlIdentity:'projection-only; equal projected paths do not establish equal original URLs'}:{};
 const remaining=isText=>Math.max(0,maxChars-(independentBudgets?(isText?textChars:controlChars):chars));
 const clip=(value,isText=false)=>{value=String(value??'');const room=remaining(isText);let part='',used=0;for(const ch of value){if(used===room){truncated=true;if(isText)textOmitted=true;else{controlsOmitted=true;controlCharsOmitted=true;}break;}part+=ch;used++;}chars+=used;if(isText)textChars+=used;else controlChars+=used;return part;};
 const controlField=(item,key,value)=>{
  let length=0;
  const room=remaining(false);
  if(value!==null)for(const ch of value){if(++length>room)break;}
  if(value===null||length>room||!value.isWellFormed()){
   truncated=true;controlsOmitted=true;controlCharsOmitted=true;
   (item.omittedFields??=[]).push(key);
   return;
  }
  item[key]=value;chars+=length;controlChars+=length;
 };
 const skip=node=>domView(node).nodeType===1&&(exclude.some(s=>domView(node).matches(s))||
  /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(domView(node).tagName)||
  (node.namespaceURI==='http://www.w3.org/2000/svg'||node.namespaceURI==='http://www.w3.org/1999/xhtml')&&/^(script|style|noscript|template)$/.test(domView(node).localName));
 const parent=n=>domView(n).assignedSlot||domView(n).parentElement||domView(n).getRootNode?.().host||null;
 const fullyClipped=(clip,node)=>{
  if(!clip||clip==='none')return false;
  if(/^(?:circle|ellipse)\(0(?:%|px)?(?:\s|\))/u.test(clip))return true;
  if(clip.startsWith('polygon(')){
   const points=clip.slice(8,-1).split(',').map(p=>p.trim().split(/\s+/u));
   if(points.every(p=>p.length===2)&&[0,1].some(axis=>points.every(p=>p[axis]===points[0][axis])))return true;
  }
  const args=/^inset\(([^)]+)\)/u.exec(clip)?.[1]?.split(' round ')[0].trim().split(/\s+/u);
  if(!args||args.length>4||!args.every(v=>/^-?(?:\d*\.)?\d+(?:px|%)?$/u.test(v)))return false;
  const [t,r=t,b=t,l=r]=args,box=domView(node).getBoundingClientRect();
  const px=(v,n)=>v.endsWith('%')?parseFloat(v)*n/100:parseFloat(v);
  return px(l,box.width)+px(r,box.width)>=box.width-1e-6||px(t,box.height)+px(b,box.height)>=box.height-1e-6;
 };
 // This predicate travels alone to the page. A positioned descendant may
 // bypass overflow clipping up to (but not including) its containing block.
 const clipContext=(pending,style)=>{
  if(!pending||style.display==='contents')return pending;
  if(pending==='absolute'&&style.position&&style.position!=='static')return null;
  const createsBlock=['transform','translate','rotate','scale','filter','backdropFilter','perspective']
   .some(key=>style[key]&&style[key]!=='none')||/\b(layout|paint|strict|content)\b/.test(style.contain)||
   /(?:^|,\s*)(?:transform|translate|rotate|scale|filter|backdrop-filter|perspective|contain)(?:,|$)/.test(style.willChange)||
   style.contentVisibility==='auto';
  return createsBlock?null:pending;
 };
 const nextContext=(pending,style)=>pending||(['fixed','absolute'].includes(style.position)&&style.display!=='contents'?style.position:null);
 // This code must serialize independently in both page entry points.
 // Kept identical across standalone serialized page entry points.
 const viewportOverflow=n=>{
  if(n!==document.body||n?.localName!=='body')return false;
  const html=getComputedStyle(document.documentElement);
  return html.overflowX==='visible'&&html.overflowY==='visible'&&
   ![html,getComputedStyle(n)].some(css=>/\b(?:paint|layout|strict|content|size|inline-size)\b/.test(css.contain));
 };
 const paintClip=s=>/\b(?:paint|strict|content)\b/.test(s.contain);
 // Standalone page functions cannot capture imports. Parity is checked by repair-0557.
 const obscured=s=>{
  if(s.display==='contents')return false;
  if(/opacity\(0(?:\.0+)?%?\)/u.test(s.filter))return true;
  if(!s.maskImage||s.maskImage==='none')return false;
  // Accept only full-size, opaque alpha layers with additive compositing.
  const every=(val,pattern)=>!val||val.split(',').every(t=>pattern.test(t.trim()));
  const layers=s.maskImage.replace(/rgb\(\d+, \d+, \d+\)(?: -?\d+(?:\.\d+)?(?:%|px)){0,2}/gu,'opaque')
   .replace(/linear-gradient\((?:to (?:right|left|top|bottom)|\d+(?:\.\d+)?deg), /gu,'linear-gradient(');
  return !every(s.maskMode,/^(alpha|match-source)$/u)||!every(s.maskSize,/^auto$/u)||
   !every(s.maskRepeat,/^repeat$/u)||!every(s.maskComposite,/^add$/u)||
   !/^linear-gradient\(opaque(?:, opaque)+\)(?:, linear-gradient\(opaque(?:, opaque)+\))*$/u.test(layers);
 };
 const paintOmissions=new Set();
 const readableInk=(range,owner)=>Array.from(range.getClientRects()).some(r=>{
  if(!(r.width>0&&r.height>0))return false;
  const ink=getComputedStyle(owner);
  if(/^(?:rgba\(.*,\s*0\)|transparent)$/iu.test(ink.webkitTextFillColor||ink.color))return false;
  let left=r.left,right=r.right,top=r.top,bottom=r.bottom,pending=null;
  for(let n=owner;n;n=parent(n)){
   if(domView(n).nodeType!==1)continue;
   const s=getComputedStyle(n);
   pending=clipContext(pending,s);
   if(obscured(s)||Number(s.opacity)<.01||s.clipPath&&s.clipPath!=='none'){
    const reason=inspectInk(owner,r,obscured,parent,false);
    if(reason){paintOmissions.add(reason);return false;}
   }
   if(!pending&&s.display!=='contents'&&s.display!=='inline'&&n!==document.documentElement){
    const cuts=v=>['hidden','clip','scroll','auto'].includes(v);
    const paint=paintClip(s);
    const x=paint||cuts(s.overflowX)&&!viewportOverflow(n),y=paint||cuts(s.overflowY)&&!viewportOverflow(n);
    if(x||y){
     const b=domView(n).getBoundingClientRect();
     if(x){left=Math.max(left,b.left);right=Math.min(right,b.right);}
     if(y){top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom);}
     if(right-left<r.width/2||bottom-top<r.height/2)return false;
    }
   }
   pending=nextContext(pending,s);
  }
  return true;
 });
 const clippedAxis=(n,s)=>s.display!=='contents'&&!viewportOverflow(n)&&
  (['hidden','clip'].includes(s.overflowX)&&domView(n).getBoundingClientRect().width===0||
   ['hidden','clip'].includes(s.overflowY)&&domView(n).getBoundingClientRect().height===0);
 const rendered=(e,branch=false)=>{if(!e)return false;let pending=null;
  for(let n=e;n;n=parent(n)){const s=getComputedStyle(n);pending=clipContext(pending,s);
   if(s.display==='none'||s.display!=='contents'&&(s.contentVisibility==='hidden'||s.opacity==='0')||s.display!=='contents'&&fullyClipped(s.clipPath,n)||/^rect\(0px, 0px, 0px, 0px\)$/u.test(s.clip)||!branch&&!pending&&clippedAxis(n,s))return false;
   pending=nextContext(pending,s);
   if(s.display!=='contents'&&typeof domView(n).checkVisibility==='function'&&!domView(n).checkVisibility({contentVisibilityAuto:true,visibilityProperty:false,opacityProperty:false}))return false;if(n!==e&&domView(n).tagName==='DETAILS'&&!n.open){let child=e;while(child&&parent(child)!==n)child=parent(child);if(!child||child!==Array.from(domView(n).children||[]).find(c=>domView(c).tagName==='SUMMARY'))return false;}}return true;};
 const layoutVisible=el=>{if(!el||!rendered(el))return false;const style=getComputedStyle(el),r=domView(el).getBoundingClientRect();return style.visibility!=='hidden'&&style.visibility!=='collapse'&&(style.display==='contents'||r.width>0&&r.height>0);};
 const excludedAncestor=start=>{let n=start;const seen=new Set();while(n&&!seen.has(n)){seen.add(n);if(domView(n).nodeType===1&&exclude.some(s=>domView(n).matches(s)))return true;n=domView(n).assignedSlot||domView(n).parentNode||(domView(n).getRootNode?.().host)||null;}return false;};
 let linkContextSamples=0,linkCount=0,linkTargetsReturned=0;
 // This hint is attached to one observed anchor. It never substitutes for
 // its browser-derived accessible name or a verified item association.
 function sampleLinkContext(item,node){
  if(linkContextSamples>=16||item['aria-label']||item.title||domView(node).firstChild?.nodeType===3&&
     domView(node).firstChild.nodeValue.slice(0,160).trim()||!layoutVisible(node))return;
  linkContextSamples++;
  const image=domView(node).querySelector('img[alt]');
  const owner=domView(node).closest('article,li,[data-item-id],[data-product-id],[data-offer-id]');
  const heading=owner&&domView(root).contains(owner)?domView(owner).querySelector('h2,h3,h4,[role=heading]'):null;
  for(const [key,element,value] of [
   ['imageAltHint',image,image?.getAttribute('alt')],
   ['enclosingHeadingHint',heading,heading?.firstChild?.nodeValue],
  ]){
   if(element&&value&&layoutVisible(element)&&!excludedAncestor(element))
    controlField(item,key,value.slice(0,160).trim().toWellFormed());
  }
 }
 const rows=[],gridRows=new Map(),gridCells=new Map(),gridOwners=new Map(),activeItems=[],visuals=[],pageRows=new WeakSet();
 const rowOffset=gridPage?.cursor?.offset??gridPage?.offset??0;
 let gridOmitted=false,activeItemsOmitted=false,activeReferenceUnresolved=false,gridTextOmitted=false,rowOrdinal=0,moreRows=false,gridChars=0,visualOmitted=false,visitedCells=0;
 // Concrete WAI-ARIA 1.2 roles. Match the first recognized token, even
 // when a later token is one of the roles supported by this DOM reader.
 const roles=new Set('alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading img insertion link list listbox listitem log main marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem'.split(' '));
 const roleCache=new WeakMap();
 function declaredRole(node){
  if(!roleCache.has(node))roleCache.set(node,domView(node).getAttribute('role')?.trim().toLowerCase().split(/[ \t\n\f\r]+/).find(role=>roles.has(role))??null);
  return roleCache.get(node);
 }
 if(excludedAncestor(root)){
  if(gridPage?.cursor)return {error:'grid_continuation_changed'};
  const absent={state:'excluded',complete:false,reason:'scope-excluded'};
  const representations={dom:absent,...(gridStructure?{[declaredRole(root)==='listbox'?'listbox':'grid']:absent}:{}),
   ...(visualInventory?{visualInventory:absent}:{}),...(widgetState?{widget:absent}:{}),...(relatedContext?{relatedContext:absent}:{}),
   ...(frameOwnerHint?{frameOwnerHint:absent}:{}),...(visualContentHint?{visualContentHint:absent}:{})};
  const required=Object.fromEntries(requireResolved.map(name=>[name,{state:'unresolved'}]));
  return {identity:identity(),text:'',items:[],coverage:{visited:0,chars:0,tree:composed?'open-shadow-slots':'light-dom',textComplete:false,truncated:false,endReason:'scope-excluded',representations,...(requireResolved.length?{required}:{}),omissions:['scope excluded'],formValues:'omitted',...urlCoverage}};
 }
 const isRow=node=>{const role=declaredRole(node);return role?role==='row':domView(node).matches('tr');};
 const isCell=node=>{const role=declaredRole(node);return role?['cell','gridcell','columnheader','rowheader'].includes(role):domView(node).matches('td,th');};
 const isGrid=node=>{const role=declaredRole(node);return role?['grid','treegrid','table','listbox'].includes(role):domView(node).matches('table');};
 function closest(node,predicate){
  for(let parent=node;parent;parent=domView(parent).parentElement)if(predicate(parent))return parent;
  return null;
 }
 const meta=el=>{const value=domView(el).getAttribute('aria-rowindex');return value!==null&&/^[0-9]{1,9}$/.test(value)?Number(value):null;};
 const pagedOwner=gridPage?closest(root,isGrid):null;
 const isListbox=node=>declaredRole(node)==='listbox';
 const isOption=node=>declaredRole(node)==='option';
 const wantsActiveOption=requireResolved.includes('active-option');
 const listbox=(pagedOwner&&isListbox(pagedOwner))||(listboxOptions||wantsActiveOption)&&isListbox(root);
 if(gridPage&&(!pagedOwner||root!==pagedOwner&&(listbox||!isRow(root)&&declaredRole(root)!=='rowgroup'&&!domView(root).matches('thead,tbody,tfoot'))))return {error:'grid_scope_required'};
 const boundedId=id=>id&&id.length<=128&&id.isWellFormed()?id:null;
 const findReference=(tree,id)=>{
  if(!id)return {state:'not-declared',matches:0};
  if(id.length>4096||!id.isWellFormed()||id.includes('\0'))return {state:'id-over-limit',matches:null};
  if(typeof tree.getElementById==='function'&&!tree.getElementById(id))return {state:'not-found',matches:0};
  const found=tree.querySelectorAll('[id="'+CSS.escape(id)+'"]');
  return {state:found.length===1?'unique':found.length?'ambiguous':'not-found',matches:found.length,target:found.length===1?found[0]:null};
 };
 const deliveredId=element=>{
  const raw=domView(element).getAttribute('id'),id=boundedId(raw);
  if(!id)return {state:raw?'id-over-limit':'not-declared',matches:null};
  const {state,matches,target}=findReference(domView(element).getRootNode(),id);
  return {state:state==='unique'&&target!==element?'different-target':state,matches};
 };
 // A bare Playwright CSS locator searches the current frame's document and
 // its open shadow roots, including nodes outside this read's scope.
 function indexLocatorIds(){
  const trees=[document],ids=new Map(),limit=10000;
  let scanned=0;
  for(const tree of trees){
   const walker=document.createTreeWalker(tree,1);
   for(let element=walker.nextNode();element;element=walker.nextNode()){
    if(scanned++===limit)return {ids,complete:false};
    const id=boundedId(domView(element).getAttribute('id'));
    if(id){
     const entry=ids.get(id);
     if(entry)entry.matches++;
     else ids.set(id,{element,matches:1});
    }
    if(domView(element).shadowRoot)trees.push(domView(element).shadowRoot);
   }
  }
  return {ids,complete:true};
 }
 function idLocator(element){
  const scope='document-open-shadow-roots',raw=domView(element).getAttribute('id'),id=boundedId(raw);
  if(!id||id.includes('\0'))return {scope,state:raw?'id-over-limit':'not-declared',matches:null};
  const {ids,complete}=shared.locatorIds??=indexLocatorIds();
  const entry=ids.get(id),matches=entry?.matches??0;
  if(matches>1)return {scope,state:'ambiguous',matches:complete?matches:null,...(!complete?{minimumMatches:matches}:{})};
  if(!complete)return {scope,state:'unverified',matches:null,reason:'locator-scan-limit'};
  if(entry?.element!==element)return {scope,state:entry?'different-target':'not-found',matches};
  const nativeSelector='[id="'+CSS.escape(id)+'"]';
  return {scope,state:'unique',matches,selector:'css='+nativeSelector,
   ...(domView(element).getRootNode()===document?{nativeSelector}: {})};
 }
 const optionRows=[],optionElements=new Map();
 const listOwner=listbox?(pagedOwner??root):null;
 const reflected=(element,key)=>globalThis.Element?Object.getOwnPropertyDescriptor(Element.prototype,key)?.get?.call(element)??null:null;
 const declaredActive=activeOptionId??listOwner?.getAttribute('aria-activedescendant')??null;
 const nativeActive=activeOptionElement??(listOwner&&activeOptionId===null&&!declaredActive?reflected(listOwner,'ariaActiveDescendantElement'):null);
 let activeReference,activeTarget;
 if(listOwner){
  const {state,matches,target}=nativeActive?{state:'unique',matches:1,target:nativeActive}:findReference(domView(listOwner).getRootNode(),declaredActive);
  activeTarget=target;
  const inside=target&&isOption(target)&&closest(target,isListbox)===listOwner;
  let resolution=state;
  if(state==='unique'){
   if(!inside)resolution='outside-listbox';
   else if(excludedAncestor(target))resolution='excluded';
   else if(visibility==='css-visible'&&!layoutVisible(target))resolution='layout-hidden';
  }
  activeReference={id:boundedId(nativeActive?domView(nativeActive).getAttribute('id'):declaredActive),state:resolution,matches,
   ...(target?{idResolution:nativeActive?deliveredId(target):{state:'unique',matches:1}}:{}),
   ...(resolution==='unique'?{idLocator:idLocator(target)}:{}),
   ...(nativeActive?{source:'ariaActiveDescendantElement'}:declaredActive?{source:'aria-activedescendant'}:{})};
 }
 // A declared reference takes precedence over aria-label. Only interpret
 // bounded, simple text alternatives here; the native ARIA reader can resolve
 // complex names. Never mark an ambiguous reference as a usable label.
 const flatName=value=>value.replace(/[\t\n\f\r ]+/gu,' ').trim();
 function nameHidden(element){
  const visibility=getComputedStyle(element).visibility;
  for(let ancestor=element;ancestor;ancestor=parent(ancestor)){
   const style=getComputedStyle(ancestor);
   if(style.display==='none'||style.contentVisibility==='hidden'||domView(ancestor).getAttribute('aria-hidden')==='true')return true;
  }
  return visibility==='hidden'||visibility==='collapse';
 }
 function shortNameText(element,limit,{referenced=false}={}){
  const includeHidden=referenced&&nameHidden(element);
  const walker=document.createTreeWalker(element,NodeFilter.SHOW_ALL);
  let value='',chars=0,visited=0;
  if(domView(element).shadowRoot||domView(element).matches('input,select,textarea,img,svg,[contenteditable]'))return null;
  if(!referenced&&nameHidden(element))return null;
  for(let child=walker.nextNode();child;child=walker.nextNode()){
   if(++visited>128)return null;
   if(domView(child).nodeType===1&&(includeHidden||!nameHidden(child))&&(domView(child).shadowRoot||domView(child).matches('input,select,textarea,img,svg,slot,br,script,style,[aria-label],[role],[contenteditable]')))return null;
   if(domView(child).nodeType===3&&(includeHidden||!nameHidden(domView(child).parentElement)))for(const ch of child.nodeValue){
    if(++chars>limit)return null;
    value+=ch;
   }
  }
  return flatName(value);
 }
 function optionName(node){
  const raw=domView(node).getAttribute('aria-label'),refs=domView(node).getAttribute('aria-labelledby');
  if(refs&&refs.length>1024)return {source:'aria-labelledby',unavailable:true};
  if(refs){
   const ids=flatName(refs).split(' ').filter(Boolean);
   if(ids.length>8)return {source:'aria-labelledby',unavailable:true};
   const parts=[];
   for(const id of new Set(ids)){
    const ref=findReference(domView(node).getRootNode(),id);
    if(ref.state==='not-found')continue;
    if(ref.state!=='unique')return {source:'aria-labelledby',unavailable:true};
    if(excludedAncestor(ref.target))return {source:'aria-labelledby',unavailable:true};
    const rawLabel=ref.target.getAttribute('aria-label');
    if(rawLabel?.length>2048)return {source:'aria-labelledby',unavailable:true};
    const text=flatName(rawLabel??'')||shortNameText(ref.target,2048,{referenced:true});
    if(text===null)return {source:'aria-labelledby',unavailable:true};
    if(text)parts.push(text);
   }
   if(parts.length)return {source:'aria-labelledby',value:parts.join(' ')};
  }
  return raw&&(raw.length>2048||raw.trim())?{source:'aria-label',value:raw}:{source:'dom-text'};
 }
 function separateActiveOption(){
  if(gridPage||!activeReference||activeReference.state!=='unique'||optionRows.some(row=>row.active===true))return null;
  if(!wantsActiveOption&&!activeOptionId&&!activeOptionElement)return null;
  if(!domView(root).contains(activeTarget))return null;
  const name=optionName(activeTarget),limit=Math.min(maxChars,512);
  const value=name.source==='dom-text'?shortNameText(activeTarget,limit):name.value;
  const labelAvailable=typeof value==='string'&&value.length<=limit&&value.isWellFormed();
  return {active:true,id:activeReference.id,idLocator:activeReference.idLocator,
   label:labelAvailable?value:'',labelSource:name.source,labelEvidence:'dom-derived',
   ...(labelAvailable?{}:{labelUnverified:true}),source:'active-reference-outside-preview'};
 }
 const blockTags=/^(?:A|ARTICLE|ASIDE|BLOCKQUOTE|BUTTON|DD|DIV|DL|DT|FIGCAPTION|FIGURE|FOOTER|H[1-6]|HEADER|LI|MAIN|NAV|OL|P|PRE|SECTION|SUMMARY|TD|TH|UL)$/;
 const blockOwners=new WeakMap();
 let previousBlock=null,pendingBreaks=0;
 const spans=[];
 let spanLimitReached=false;
 let textOffset=0;
 function appendText(part,fromTextNode=false){
  if(!part)return;
  if(textSegments&&fromTextNode){
   if(spans.length<textSegments)spans.push({start:textOffset,end:textOffset+part.length});
   else spanLimitReached=true;
  }
  textParts.push(part);
  textOffset+=part.length;
 }
 const scopedBreaks=new WeakMap(),whitespacePolicy=new WeakMap();
 function compactText(raw,afterSpace){
  let output='',length=0;
  for(const char of raw){
   const whitespace=/[ \t\n\f\r]/.test(char);
   if(whitespace&&afterSpace)continue;
   output+=whitespace?' ':char;
   afterSpace=whitespace;
   if(++length>maxChars)break;
  }
  return output;
 }
 function preserveWhitespace(node){
  if(!node||typeof getComputedStyle!=='function')return true;
  if(!whitespacePolicy.has(node))whitespacePolicy.set(node,/^(pre|break-spaces)/.test(getComputedStyle(node).whiteSpace));
  return whitespacePolicy.get(node);
 }
 function blockOwner(element){
  if(!element)return root;
  let current=element;
  const chain=[];
  while(current&&current!==root&&!blockOwners.has(current)&&!blockBoundary(current)){
   chain.push(current);current=domView(current).parentElement;
  }
  const owner=blockOwners.get(current)??current??root;
  for(const entry of chain)blockOwners.set(entry,owner);
  return owner;
 }
 function blockBoundary(node){
  if(visibility!=='css-visible'||typeof getComputedStyle!=='function')return blockTags.test(domView(node).tagName);
  const display=getComputedStyle(node).display;
  return /^(block|flow-root|flex|grid|table|list-item)(?:$|[- ])/u.test(display)||
   /^(BUTTON|SUMMARY)$/u.test(domView(node).tagName)&&display!=='contents';
 }
 // A bounded DOM fingerprint, for revision drift rather than authentication.
 const fingerprint=(hash,value)=>{
  for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);
  return Math.imul(hash^65536,16777619);
 };
 const witnessAttributes=['id','data-id','data-key','data-sku','data-offer-id','href','alt','disabled','data-row-id','data-record-id','data-row-key','role','headers','scope','rowspan','colspan','aria-colindex','aria-rowspan','aria-colspan','aria-rowindex','aria-rowcount','aria-label','aria-labelledby','aria-selected','aria-checked','aria-disabled'];
 if(gridPage?.keyAttribute&&!witnessAttributes.includes(gridPage.keyAttribute))witnessAttributes.push(gridPage.keyAttribute);
 let prefix=2166136261,witnessChars=0,witnessNodes=0,witnessComplete=true,nextPrefix=null,cursorMatched=false,gridScope=null;
 function activeNodeIdentity(element){
  if(!element)return '0';
  // Weak keys let replaced options be collected. The generation distinguishes
  // a fresh JavaScript realm or a lost registry from an earlier cursor.
  try{
   const key=Symbol.for('DevAiAye.listboxCursor.v1');
   if(!globalThis[key]){
    const generation=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('');
    Object.defineProperty(globalThis,key,{value:{generation,nodes:new WeakMap(),next:0},configurable:true});
   }
   const registry=globalThis[key];
   if(!registry.nodes.has(element))registry.nodes.set(element,++registry.next);
   const id=registry.nodes.get(element);
   if(Number.isSafeInteger(id)&&id>0&&/^[a-f0-9]{16}$/.test(registry.generation))return registry.generation+id.toString(16);
  }catch{}
  return null;
 }
 if(gridBinding){
  let node=root,address=2166136261,steps=0;
  while(node){
   if(++steps>128){witnessComplete=false;break;}
   if(domView(node).nodeType===11&&node.host){address=fingerprint(address,'shadow-root');node=node.host;continue;}
   let index=0;
   for(let prev=domView(node).previousElementSibling;prev;prev=domView(prev).previousElementSibling){
    if(++steps>128){witnessComplete=false;break;}index++;
   }
   if(!witnessComplete)break;
   const id=domView(node).getAttribute?.('id')??null;
   if(id?.length>1024){witnessComplete=false;break;}
   address=fingerprint(address,JSON.stringify([node.namespaceURI,domView(node).localName,id,index]));
   node=domView(node).parentNode;
  }
  let scopeSuffix=(address>>>0).toString(16);
  if(listbox&&witnessComplete){
   const nodeIdentity=activeNodeIdentity(activeTarget);
   if(nodeIdentity===null||declaredActive?.length>1024)witnessComplete=false;
   else{
    scopeSuffix=scopeSuffix.padStart(8,'0')+'1'+(nativeActive?'2':declaredActive?'1':'0')+nodeIdentity;
    prefix=fingerprint(prefix,JSON.stringify([declaredActive,activeReference]));
   }
  }
  if(witnessComplete)gridScope=gridBinding+':'+scopeSuffix;
  if(gridPage.cursor&&gridScope!==gridPage.cursor.scope)return {error:witnessComplete?'grid_continuation_changed':'grid_continuation_unverified'};
 }
 const pagedEntry=()=> {
  const ordinal=rowOrdinal++;
  if(ordinal===rowOffset&&gridPage.cursor)
   cursorMatched=witnessComplete&&(prefix>>>0).toString(16)===gridPage.cursor.prefix;
  if(ordinal<rowOffset)return false;
  if((listbox?optionRows:rows).length<gridPage.rows)return true;
  moreRows=true;
  if(witnessComplete)nextPrefix=(prefix>>>0).toString(16);
  return false;
 };
 const rememberGrid=grid=>{
  if(!grid||gridOwners.has(grid))return;
  if(gridOwners.size>=maxItems){gridOmitted=true;return;}
  const declared=grid.getAttribute('aria-rowcount');
  const id=boundedId(grid.getAttribute('id'));
  const includeHint=tableInventory&&gridOwners.size<32;
  const css=includeHint&&id?'#'+CSS.escape(id):null;
  const hint=includeHint?{tag:grid.localName,role:declaredRole(grid)||null,selectorHint:css&&document.querySelectorAll(css).length===1?css:null}:{};
  gridOwners.set(grid,{index:gridOwners.size,id,declaredRows:declared!==null&&/^(?:-1|[0-9]{1,9})$/.test(declared)?Number(declared):null,observedRows:0,visitedRows:0,...hint});
 };
 const rememberRow=(node,contextOnly=false)=>{
  const grid=closest(node,isGrid);
  if(gridPage&&(grid!==pagedOwner||!pagedEntry()))return;
  if(gridPage)pageRows.add(node);
  rememberGrid(grid);
  const owner=gridOwners.get(grid);
  if(owner&&!contextOnly)owner.visitedRows++;
  if(rows.length>=maxItems||grid&&!owner){gridOmitted=true;return;}
  if(owner&&!contextOnly)owner.observedRows++;
  const row={grid:owner?.index??null,rowIndex:meta(node),cells:[],...(contextOnly?{contextOnly:true}:{})};
  rows.push(row);
  gridRows.set(node,row);
 };
 const visualTag=/^(?:canvas|svg|video|embed|object|iframe|frame)$/;
 const boundedLabel=value=>typeof value==='string'?value.slice(0,128).toWellFormed():null;
 const ownerHeading=owner=>{
  let child=domView(owner).firstElementChild;
  for(let i=0;child&&i<8;i++,child=domView(child).nextElementSibling){
   if(!/^h[1-6]$/.test(domView(child).localName)||excludedAncestor(child)||!layoutVisible(child))continue;
   let text='',node=domView(child).firstChild;
   for(let j=0;node&&j<8&&text.length<128;j++,node=domView(node).nextSibling){
    if(domView(node).nodeType===3)text+=CharacterData.prototype.substringData.call(node,0,128-text.length);
   }
   if(text.trim())return text.trim().toWellFormed();
  }
  return null;
 };
 const visualOwnerHint=node=>{
  for(let parent=domView(node).parentElement,depth=1;parent&&domView(root).contains(parent)&&depth<=4;parent=domView(parent).parentElement,depth++){
   const role=declaredRole(parent);
   if(!['region','tabpanel','dialog','figure'].includes(role)&&!['section','figure','article'].includes(domView(parent).localName))continue;
   const id=domView(parent).getAttribute('id'),label=domView(parent).getAttribute('aria-label')??domView(parent).getAttribute('title');
   const heading=ownerHeading(parent);
   return {depth,tag:domView(parent).localName,role,id:boundedId(id),label:boundedLabel(label),box:box(parent),
    ...(heading?{heading,headingBasis:'bounded direct heading text'}:{}),
    ...(id&&!boundedId(id)?{idOmitted:true}:{}),...(label!==boundedLabel(label)?{labelTruncated:true}:{})};
  }
  return null;
 };
 const box=el=>{
  const {x,y,width,height}=domView(el).getBoundingClientRect();
  return [x,y,width,height].every(Number.isFinite)?{x,y,width,height}:null;
 };
 let headerIncomplete=false,refCount=0;
 const headerLookup=new Map();
 function tableRelations(node){
  const attributes={};
  for(const name of ['id','scope','rowspan','colspan','aria-colindex','aria-rowindex','aria-colspan','aria-rowspan']){
   const raw=domView(node).getAttribute(name);
   if(raw==null)continue;
   if(raw.length>128){headerIncomplete=true;continue;}
   attributes[name]=raw.toWellFormed();
  }
  const raw=domView(node).getAttribute('headers');
  if(raw!=null){
   const list=raw.length<=1024?raw.trim().split(/[\t\n\f\r ]+/u).filter(Boolean):[];
   attributes.headers=[];
   if(raw.length>1024||list.length>16){headerIncomplete=true;attributes.headersTruncated=true;}
   const owner=domView(node).closest('table');
   for(const id of list.slice(0,16)){
    let state='lookup-limit';
    if(boundedId(id)&&refCount<256){
     refCount++;
     let ref=headerLookup.get(id);
     if(!ref&&headerLookup.size<64){
      ref=findReference(domView(node).getRootNode(),id);
      headerLookup.set(id,ref);
     }
     if(ref)state=ref.state==='unique'?
      (ref.target.localName==='th'&&owner&&ref.target.closest('table')===owner?'same-table-header':'different-target'):ref.state;
    }
    if(state!=='same-table-header')headerIncomplete=true;
    attributes.headers.push({id:boundedId(id),state});
   }
  }
  return attributes;
 }
 const rememberCell=(node,subtreeOnly=false)=>{
  const rowElement=closest(node,isRow);
  if(gridPage&&pageRows.has(rowElement)&&closest(node,isGrid)===pagedOwner)visitedCells++;
  const row=gridRows.get(rowElement);
  if(!row)return;
  if(gridCells.size>=maxItems){gridOmitted=true;return;}
  const cell={role:domView(node).getAttribute('role')?.slice(0,32)??domView(node).tagName.toLowerCase(),text:'',
   ...tableRelations(node),...(subtreeOnly?{textScope:'selected-subtree'}:{})};
  row.cells.push(cell);
  gridCells.set(node,cell);
 };
 let activeReferenceLookups=0;
 const rememberActive=(node,verifiedOwner=null)=>{
  const id=domView(node).getAttribute('aria-activedescendant');
  const native=!id?reflected(node,'ariaActiveDescendantElement'):null;
  if(!id&&!native)return;
  if(activeReferenceLookups++>=32){activeItemsOmitted=true;return;}
  const tree=domView(node).getRootNode?.()??document;
  const {state,target:option}=native?{state:'unique',target:native}:findReference(tree,id);
  if(state==='ambiguous'||state==='id-over-limit')activeReferenceUnresolved=true;
  const owner=closest(option,isGrid);
  if(!owner||option.getRootNode()!==tree||excludedAncestor(option)||
     verifiedOwner&&(owner!==verifiedOwner||visibility==='css-visible'&&!layoutVisible(option)))return;
  if(verifiedOwner&&!gridCells.has(option)&&!gridRows.has(option)){
   activeItemsOmitted=true;return;
  }
  const listed=(attr,value)=>{const raw=domView(node).getAttribute(attr);return !!value&&!!raw&&raw.length<=4096&&raw.split(/[\t\n\f\r ]+/u).includes(value);};
  const ownerId=domView(owner).getAttribute('id');
  const relation=verifiedOwner?'aria-controls-grid':node===owner?'grid-owner':closest(node,isGrid)===owner?'same-grid-dom'
   :listed('aria-controls',ownerId)?'aria-controls-grid':listed('aria-owns',ownerId)||listed('aria-owns',id)?'aria-owns-reference':null;
  if(!relation)return;
  rememberGrid(owner);
  const grid=gridOwners.get(owner);
  if(!grid||activeItems.length>=Math.min(maxItems,32)){activeItemsOmitted=true;return;}
  const rawTargetId=native?domView(native).getAttribute('id'):id;
  const resolution=native?deliveredId(native):{state:'unique',matches:1};
  const targetId=resolution.state==='unique'?boundedId(rawTargetId):null;
  activeItems.push({grid:grid.index,sourceId:boundedId(domView(node).getAttribute('id')),sourceRole:boundedId(domView(node).getAttribute('role')),
   targetId,...(rawTargetId&&targetId===null?{targetIdOmitted:true}:{}),
   ...(targetId?{targetIdLocator:idLocator(option)}:{}),
   ...(native?{targetIdResolution:resolution}:{}),relation,focused:tree.activeElement===node});
 };
 // A selected cell or descendant may need its containing row for identity.
 // Keep traversal at the original selected root, including its text budget.
 if(gridStructure&&!gridPage&&!listbox&&(visibility==='dom'||layoutVisible(root))){
  const cell=closest(root,isCell),row=closest(cell,isRow);
  if(row&&closest(root,isGrid)===closest(row,isGrid)&&closest(cell,isGrid)===closest(row,isGrid)){
   rememberRow(row,true);
   if(cell!==root)rememberCell(cell,true);
  }
 }
 // Keep lazy child iterators, so a wide subtree cannot expand the traversal stack.
 const path=[],seen=composed?new Set():null;
 function* composedChildren(n){
  if(domView(n).nodeType===1&&domView(n).shadowRoot)n=domView(n).shadowRoot;
  else if(domView(n).tagName==='SLOT'&&typeof n.assignedNodes==='function'){
   const assigned=n.assignedNodes();
   if(assigned.length){yield* assigned;return;}
  }
  for(let c=domView(n).firstChild;c;c=domView(c).nextSibling)yield c;
 }
 let node=root,openShadowHosts=0,sampledFrames=0,sampledControls=0;
 while(node){
  if(composed){
   if(seen.has(node)){truncated=true;endReason='composed-repeat';break;}
   seen.add(node);
  }
  if(visited>=maxNodes){truncated=true;endReason='maxNodes';break;}visited++;
  const omitted=skip(node)||!!(exclude.length&&domView(node).assignedSlot&&excludedAncestor(node))||(visibility==='css-visible'&&(domView(node).nodeType===1&&!rendered(node,true)||
   domView(node).nodeType===3&&domView(node).parentElement?.tagName==='DETAILS'&&!domView(node).parentElement.open));
  if(!omitted&&domView(node).nodeType===1){
   if(!composed&&domView(node).shadowRoot)openShadowHosts++;
   if(/^(IFRAME|FRAME)$/.test(domView(node).tagName))sampledFrames++;
   if(/^(INPUT|SELECT|BUTTON|TEXTAREA)$/.test(domView(node).tagName))sampledControls++;
  }
  if(visualInventory&&!omitted&&domView(node).nodeType===1&&visualTag.test(domView(node).localName)&&(!visualTypes||visualTypes.includes(domView(node).localName))){
   const visible=layoutVisible(node);
   if(visibility==='dom'||visible){
    if(visuals.length===visualInventory)visualOmitted=true;
    else {
     const id=domView(node).getAttribute('id'),label=domView(node).getAttribute('aria-label')??domView(node).getAttribute('title');
     const emittedId=boundedId(id),emittedLabel=boundedLabel(label);
     const omittedFields=[...(id&&emittedId===null?['id']:[]),...(emittedLabel!==label?['label']:[])];
     const ownerHint=visualOwnerHint(node);
     visuals.push({tag:domView(node).localName,id:emittedId,label:emittedLabel,box:box(node),layoutVisible:visible,
      ...(ownerHint?{ownerHint}:{}),
      ...(omittedFields.length?{omittedFields}:{}),...(domView(node).localName==='canvas'?{backingSize:{width:node.width,height:node.height}}:{})});
    }
   }
  }
  if(visualContentHint&&!omitted&&domView(node).nodeType===1){const tag=domView(node).tagName.toLowerCase();if(Object.hasOwn(visualElements,tag)&&(visibility==='dom'||layoutVisible(node)))visualElements[tag]++;}
  if(frameOwnerHint&&!omitted&&domView(node).nodeType===1&&/^(IFRAME|FRAME)$/.test(domView(node).tagName)){frameOwners++;if(layoutVisible(node))visibleFrameOwners++;}
  if(!omitted&&domView(node).nodeType===1&&(domView(node).tagName==='BR'||domView(node).localName==='br'&&node.namespaceURI==='http://www.w3.org/1999/xhtml')&&(visibility==='dom'||layoutVisible(domView(node).parentElement)&&getComputedStyle(node).display!=='none'&&getComputedStyle(node).visibility==='visible')){
   pendingBreaks=Math.min(pendingBreaks+1,maxChars+1);
   const entry=gridCells.get(closest(node,isCell))??optionElements.get(closest(node,isOption));
   if(entry)scopedBreaks.set(entry,Math.min((scopedBreaks.get(entry)??0)+1,maxChars+1));
  }
  if(!omitted&&domView(node).nodeType===3){
   const p=composed?parent(node):domView(node).parentElement;
   let visible=visibility==='dom'||layoutVisible(p);
   if(visible&&visibility==='css-visible'&&typeof document.createRange==='function'){
    const range=document.createRange();range.selectNodeContents(node);
    visible=readableInk(range,parent(node)??p);range.detach?.();
   }
   if(!p?.closest('input,textarea,select,option')&&visible){
    let raw=node.nodeValue;
    const cell=gridStructure?gridCells.get(closest(p,isCell)):null;
    const option=listbox?optionElements.get(closest(p,isOption)):null;
    const entry=cell??option;
    if(compactWhitespace&&!preserveWhitespace(p)){
     const preceding=gridPage||option?(cell?.text??option?.label??''):(textParts.at(-1)??'');
     raw=compactText(raw,!preceding||/[ \t\n\f\r]$/.test(preceding)||(entry?scopedBreaks.has(entry):pendingBreaks>0));
    }
    const breaks=/\S/.test(raw)?scopedBreaks.get(entry)??0:0;
    if(breaks)scopedBreaks.delete(entry);
    const scoped=breaks?'\n'.repeat(breaks)+raw:raw;
    if(option&&option.labelSource==='dom-text')for(const ch of scoped){
     if(gridChars===maxChars){gridTextOmitted=true;option.labelTruncated=true;break;}
     option.label+=ch;gridChars++;
    }
    if(gridPage){
     if(cell)for(const ch of scoped){if(gridChars===maxChars){gridTextOmitted=true;break;}cell.text+=ch;gridChars++;}
    }else{
     let separator='';
     if(/\S/.test(raw.slice(0,remaining(true)))){
      const owner=blockOwner(p);
      if(pendingBreaks){separator=clip('\n'.repeat(pendingBreaks),true);appendText(separator);pendingBreaks=0;}
      else if(previousBlock&&owner!==previousBlock&&!/[\r\n]$/.test(textParts.at(-1)??'')&&!/^[\r\n]/.test(raw))
       appendText(clip(textBlocks?'\n':/\s$/.test(textParts.at(-1)??'')||/^\s/.test(raw)?'':' ',true));
      previousBlock=owner;
     }
     const v=clip(raw,true);
     appendText(v,true);
     if(cell){cell.text+=(breaks?separator.slice(-breaks):'')+v;if(v!==raw||breaks>separator.length)gridTextOmitted=true;}
    }
   }
  }
  if(listbox&&!omitted&&domView(node).nodeType===1&&isOption(node)&&closest(node,isListbox)===listOwner&&(visibility==='dom'||layoutVisible(node))&&(!gridPage||pagedEntry())){
   if(optionRows.length>=maxItems)gridOmitted=true;
   else{
    const state=key=>{const value=domView(node).getAttribute(key);return value==='true'?true:value==='false'?false:null;};
    const rawId=domView(node).getAttribute('id'),id=boundedId(rawId),name=optionName(node);
    const activeMatch=nativeActive?node===activeTarget:!!declaredActive&&rawId===declaredActive;
    const rawLabelRef=domView(node).getAttribute('aria-labelledby');
    let label='',labelTruncated=false;
    if(name.value!==undefined)for(const ch of name.value){if(gridChars===maxChars){gridTextOmitted=true;labelTruncated=true;break;}label+=ch;gridChars++;}
    const option={id,label,labelSource:name.source,labelEvidence:'dom-derived',...(name.unavailable?{labelUnverified:true}:{}),
     ...(activeMatch&&activeReference.idResolution?{idResolution:activeReference.idResolution}:{}),
     ...(activeMatch&&activeReference.idLocator?{idLocator:activeReference.idLocator}:{}),
     ...(labelTruncated?{labelTruncated:true}:{}),
     ...(rawId&&id===null?{idOmitted:true}:{}),labelReference:boundedId(rawLabelRef),
     ...(rawLabelRef?.length>128?{labelReferenceOmitted:true}:{}),
     selected:state('aria-selected'),checked:state('aria-checked'),disabled:state('aria-disabled'),
     active:activeMatch&&(activeReference.state==='ambiguous'||activeReference.state==='id-over-limit')?null:activeMatch&&activeReference.state==='unique'};
    optionRows.push(option);optionElements.set(node,option);
   }
  }
  if(gridStructure&&!listbox&&!omitted&&domView(node).nodeType===1&&(visibility==='dom'||layoutVisible(node))){
   if(!gridPage&&isGrid(node))rememberGrid(node);
   if(isRow(node))rememberRow(node);
   else if(isCell(node))rememberCell(node);
   if(!gridPage)rememberActive(node);
  }
  if(moreRows){endReason='grid-page-boundary';break;}
  if(gridScope&&witnessComplete&&!omitted){
   const eligibility=domView(node).nodeType===1&&visibility==='css-visible'&&(listbox?isOption(node):isRow(node)||isCell(node))?layoutVisible(node):null;
   const fields=domView(node).nodeType===1?[domView(node).localName,eligibility,...witnessAttributes.map(attr=>{
    const v=domView(node).getAttribute(attr);
    if(attr!=='href'||!v||v.length>4096)return v;
    try{
     const url=new URL(v,document.baseURI);
     for(const k of [...url.searchParams.keys()])if(/^(?:utm_.*|gclid|fbclid)$/i.test(k))url.searchParams.delete(k);
     return url.href;
    }catch{return v;}
   })]:null;
   if(fields&&includeFormValues&&/^(INPUT|SELECT|TEXTAREA)$/.test(domView(node).tagName)&&!['password','file'].includes(node.type))
    fields.push(node.value,node.checked??null,node.selectedIndex??null);
   if(fields?.some(value=>typeof value==='string'&&value.length>1024))witnessComplete=false;
   const value=fields?(witnessComplete?JSON.stringify(fields):''):domView(node).nodeType===3?node.nodeValue:'';
   witnessChars+=value.length;
   // Large tables need a cumulative prefix well beyond the first few pages.
   // The existing traversal cap still bounds each acquisition.
   if(++witnessNodes>32768||witnessChars>786432)witnessComplete=false;
   else prefix=fingerprint(prefix,value);
  }
  if(collectControls&&!omitted&&domView(node).nodeType===1&&(/^(A|INPUT|TEXTAREA|SELECT|BUTTON)$/.test(domView(node).tagName)||domView(node).isContentEditable===true&&domView(node).hasAttribute('contenteditable'))&&(visibility==='dom'||layoutVisible(node))){
   const link=linkContext&&domView(node).tagName==='A'&&domView(node).hasAttribute('href');
   if(link)linkCount++;
   if(items.length>=maxItems){truncated=true;controlsOmitted=true;controlsCountOmitted=true;if(!independentBudgets){endReason='maxItems';break;}}else{
   const o={tag:domView(node).tagName.toLowerCase(),...(domView(node).isContentEditable===true&&domView(node).hasAttribute('contenteditable')?{contentEditable:true}:{})};
   for(const key of ['id','name','type','role','aria-label','href','title']){
    const value=domView(node).getAttribute(key);if(value===null)continue;
    if(key==='aria-label'||key==='title')o[key]=clip(value);
    else controlField(o,key,key==='href'?urlValue(value,document.baseURI||location.href):value);
   }
   if(domView(node).tagName==='A'&&node.href){
    controlField(o,'resolvedHref',urlValue(node.href));
    if(linkContext)sampleLinkContext(o,node);
   }
   if(link&&typeof o.resolvedHref==='string')linkTargetsReturned++;
   if(includeFormValues&&/^(INPUT|TEXTAREA|SELECT)$/.test(domView(node).tagName)&&!['password','file'].includes(String(node.type||domView(node).getAttribute('type')||'').toLowerCase()))o.value=clip(node.value);
   items.push(o);}
  }
  // At exact exhaustion, scan within maxNodes until an eligible value actually
  // has to be omitted. Trailing empty, excluded or hidden nodes do not prove loss.
  if(!independentBudgets&&(textOmitted||controlsOmitted)){endReason='maxChars';break;}
  if(composed){
   if(!omitted)path.push(composedChildren(node));
   node=null;
   while(path.length){const step=path.at(-1).next();if(!step.done){node=step.value;break;}path.pop();}
   continue;
  }
  if(!omitted&&domView(node).firstChild){node=domView(node).firstChild;continue;}
  while(node&&node!==root&&!domView(node).nextSibling)node=domView(node).parentNode;
  if(node===root)break;node=node?domView(node).nextSibling:null;
 }
 if(textBlocks&&!gridPage&&pendingBreaks){
  appendText(clip('\n'.repeat(pendingBreaks),true));
  if(textOmitted&&endReason==='end-of-scope'&&!independentBudgets)endReason='maxChars';
 }
 if(gridPage?.cursor&&!cursorMatched)return {error:endReason==='maxNodes'||!witnessComplete?'grid_continuation_unverified':'grid_continuation_changed'};
 const activeOption=separateActiveOption();
 if(controlledGridSource&&gridStructure&&!gridPage&&!listbox)rememberActive(controlledGridSource,root);
 let widget;
 let widgetSourcesAdmitted=true;
 if(widgetState){
  const tree=domView(root).getRootNode();
  const raw=domView(root).getAttribute('aria-controls')??'';
  const refs=raw.length<=4096?[...new Set(raw.split(/[\t\n\f\r ]+/u).filter(Boolean))]:[];
  const nativeControls=raw===''?reflected(root,'ariaControlsElements'):null;
  const sources=nativeControls?.length?
   [...new Set(nativeControls.slice(0,4))].map(target=>({target,state:domView(target).getRootNode()===tree?'unique':'outside-tree',matches:1,id:domView(target).getAttribute('id')})):
   refs.slice(0,4).map(id=>({...findReference(tree,id),id}));
  const rootActiveId=domView(root).getAttribute('aria-activedescendant');
  const rootActiveElement=!rootActiveId?reflected(root,'ariaActiveDescendantElement'):null;
  const controls=[];
  for(const {state,matches,target:element,id} of sources){
   const displayId=boundedId(id);
   if(state!=='unique'){controls.push({id:displayId,state,matches});continue;}
   if(excludedAncestor(element)){controls.push({id:displayId,state:'excluded'});continue;}
   if(element===listOwner)continue; // Already represented by the local listbox.
   if(requireResolved.includes('widget')&&!rendered(element))widgetSourcesAdmitted=false;
   const value=fieldRuntime({exclude,maxNodes:Math.min(maxNodes,300),maxChars:Math.min(maxChars,512),maxItems:Math.min(maxItems,16),
    includeFormValues:false,collectControls:false,gridStructure:true,listboxOptions:true,activeOptionId:rootActiveId||null,activeOptionElement:rootActiveElement,
    controlledGridSource:domView(element).contains(root)?null:root,independentBudgets:true,visibility:'css-visible',urlMode:'path'},element,projectPath,shared,inspectInk,domView);
   controls.push({id:displayId,state:value.error?'unavailable':'observed',layoutVisible:layoutVisible(element),box:box(element),
    ...(value.error?{reason:value.error}:{text:value.text,grid:value.grid,options:value.listboxOptions,activeReference:value.listboxActiveReference,
     ...(value.activeOption?{activeOption:value.activeOption}:{}),coverage:value.coverage})});
  }
  const valueAllowed=includeFormValues&&/^(INPUT|TEXTAREA|SELECT)$/.test(domView(root).tagName)&&root.type!=='password';
  widget={relatesBy:nativeControls?.length?'same-tree ariaControlsElements':'same-tree aria-controls ID refs',id:boundedId(domView(root).getAttribute('id')),
   expanded:domView(root).getAttribute('aria-expanded')==='true'?true:domView(root).getAttribute('aria-expanded')==='false'?false:null,
   focused:tree.activeElement===root,layoutVisible:layoutVisible(root),controls,refsOmitted:raw.length>4096||refs.length>4||(nativeControls?.length??0)>4,
   ...(valueAllowed?{value:boundedLabel(root.value),valueTruncated:typeof root.value==='string'&&(root.value.length>128||!root.value.isWellFormed())}:{}),
   scope:'Local UI state and bounded declared targets. Does not verify the cause or server effect of a previous action.'};
 }
 let context,descriptionCoverageComplete=false;
 if(relatedContext){
  let contextNodes=0,contextChars=0,contextTruncated=false;
  const bounded=value=>{let out='';for(const ch of String(value??'')){if(contextChars>=maxContextChars){contextTruncated=true;break;}out+=ch;contextChars++;}return out;};
  const title=domView(root).nodeType===1?domView(root).getAttribute('title'):null;
  const titleText=title===null?null:bounded(title);
  const tree=domView(root).getRootNode?.()??document;
  function collectReferences(rawIds,nativeTargets=null){
   let rawPrefix=rawIds?.slice(0,4096)||'';
   if(rawIds&&rawIds.length>4096){contextTruncated=true;rawPrefix=rawPrefix.replace(/[^\t\n\f\r ]+$/u, '');}
   const ids=rawPrefix.split(/[\t\n\f\r ]+/u).filter(Boolean);
   if(ids.length>32||(nativeTargets?.length??0)>32)contextTruncated=true;
   const sources=nativeTargets?.length?[...new Set(nativeTargets.slice(0,32))].map(target=>({
    id:boundedId(domView(target).getAttribute('id')),target,state:domView(target).getRootNode()===tree?'unique':'outside-tree',matches:1,
    source:'ariaDescribedByElements'
   })):ids.slice(0,32).map(id=>({id,...findReference(tree,id)}));
   const descriptions=[];
  for(const {id,state,matches,target:ref,source} of sources){
   if(contextNodes>=maxContextNodes||contextChars>=maxContextChars){contextTruncated=true;break;}
   if(state!=='unique'){descriptions.push({id,state,matches,complete:false,...(source?{source}:{})});continue;}
   let ancestor=ref,blocked=false;
   while(ancestor){if(contextNodes>=maxContextNodes){contextTruncated=true;break;}contextNodes++;if(skip(ancestor)){blocked=true;break;}ancestor=domView(ancestor).parentNode;}
   if(ancestor&&!blocked){descriptions.push({id,state:'ancestor-check-incomplete'});break;}
   if(blocked){descriptions.push({id,state:'excluded'});continue;}
   let n=ref,parts=[],complete=true;
   while(n){
    if(contextNodes>=maxContextNodes){contextTruncated=true;complete=false;break;}contextNodes++;
    const omitted=skip(n)||!!(exclude.length&&excludedAncestor(n));
    if(!omitted&&domView(n).nodeType===3&&!domView(n).parentElement?.closest('input,textarea,select,option')){
     const part=bounded(n.nodeValue);if(part)parts.push(part);
     if(contextTruncated&&contextChars===maxContextChars){complete=false;break;}
    }
    if(!omitted&&domView(n).firstChild){n=domView(n).firstChild;continue;}
    while(n&&n!==ref&&!domView(n).nextSibling)n=domView(n).parentNode;
    if(n===ref)break;n=n?domView(n).nextSibling:null;
   }
   descriptions.push({id,state:'found',text:parts.join(''),complete,...(source?{source}:{})});
  }
   return descriptions;
  }
  const descriptionIds=domView(root).getAttribute?.('aria-describedby');
  const descriptions=collectReferences(descriptionIds,descriptionIds===''?reflected(root,'ariaDescribedByElements'):null);
  descriptionCoverageComplete=!contextTruncated;
  const label=domView(root).getAttribute?.('aria-label')??null;
  const declaredLabel=label===null?null:bounded(label);
  const labelledBy=collectReferences(domView(root).getAttribute?.('aria-labelledby'));
  context={relation:'selected root only',title:titleText,descriptions,nameSources:{declaredLabel,labelledBy,browserAccessibleName:'not-observed'},
   coverage:{visited:contextNodes,chars:contextChars,truncated:contextTruncated,maxNodes:maxContextNodes,maxChars:maxContextChars,maxReferences:32,referenceAttributeChars:4096,policy:'Direct same-tree aria-describedby and aria-labelledby ID references, up to 32 per attribute, including outside the selected element and hidden text. Ambiguous references have a match count and no assigned text. Excluded and script/style/template subtrees are skipped. Other trees and child frames are not followed.'}};
 }
 const end=String(performance.timeOrigin);
 if(start!==end)return {error:'document_changed'};
 const visualHint=visualContentHint?{visualContentHint:{counts:visualElements,count:Object.values(visualElements).reduce((a,b)=>a+b,0),complete:endReason==='end-of-scope',scope:composed?'Visited open shadow tree and slots under the selected policy':'visited selected light DOM under current exclusion and visibility policy only',limits:'Element presence does not establish visible pixels, text poverty, loaded media, application state or full visual coverage. No extra traversal, screenshot or model probe was performed.',nextMethods:[{method:'captureVisual',surface:'library and developer feature'},{method:'visualSourceBundle079',surface:'library and developer feature'},{method:'applicationState',surface:'library and developer feature',reason:'Select a known application/model adapter only when useful.'}]}}:{};
 const sourceIdentity=identity();
 const traversalStop=endReason==='end-of-scope'?null:endReason;
 const domReasons=[...(traversalStop?[traversalStop]:[]),...(textOmitted?['text-char-limit']:[]),
  ...(controlCharsOmitted?['control-char-limit']:[]),...(controlsCountOmitted?['control-item-limit']:[]),...(urlOmitted?['url-projection-limit']:[])];
 const gridReasons=[...(headerIncomplete?['table-cell-relations-incomplete']:[]),...(traversalStop&&!moreRows?[traversalStop]:[]),...(gridTextOmitted?['grid-text-limit']:[]),
  ...(gridOmitted?['grid-items-limit']:[]),...(activeItemsOmitted?['active-items-limit']:[]),
  ...(activeReferenceUnresolved||['ambiguous','id-over-limit'].includes(activeReference?.state)?['active-reference-unresolved']:[])];
 const gridTruncated=gridReasons.length>0;
 const grid=gridStructure&&!listbox?{grid:{rows,owners:[...gridOwners.values()],activeItems,
  activeDescendant:!gridTruncated&&activeItems.length===1?activeItems[0].targetId:null,truncated:gridTruncated,
  scope:'Selected light DOM and retained text. Active-item links use DOM ownership or declared ARIA references. Browser accessibility-tree identity and dataset completeness remain unverified.'}}:{};
 const required={};
 for(const name of requireResolved){
  const descriptions=context?.descriptions??[],references=widget?.controls??[];
  if(name==='active-option'){
   const local=activeReference?.state==='unique'?optionRows.find(row=>row.active===true)??activeOption:null;
   const linked=references.filter(row=>row.state==='observed'&&row.activeReference?.state==='unique'&&row.layoutVisible);
   const candidates=(activeReference?.state==='unique'?1:0)+linked.length;
   const chosen=local??linked[0]?.options?.find(row=>row.active===true)??linked[0]?.activeOption;
   const referenceLimited=reference=>['ambiguous','id-over-limit'].includes(reference?.state);
   const layoutIncomplete=referenceLimited(activeReference)||widget?.refsOmitted||references.some(row=>!['observed','excluded'].includes(row.state)||referenceLimited(row.activeReference))||
    linked.some(row=>row.coverage?.truncated===true&&!row.activeOption&&!row.options?.some(option=>option.active===true));
   const identityAvailable=chosen?.idLocator?.state==='unique';
   const labelAvailable=!!chosen?.label.trim()&&!chosen.labelTruncated&&!chosen.labelUnverified;
   const idState=chosen?.idLocator?.state;
   const reason=candidates>1?'multiple-active-option-owners':layoutIncomplete?'active-option-sources-incomplete':
    !chosen?(candidates?'active-option-not-in-returned-rows':'active-option-reference-unresolved'):
    identityAvailable||labelAvailable?null:idState==='ambiguous'?'active-option-id-ambiguous':
    idState==='unverified'?'active-option-id-unverified':'active-option-value-unavailable';
   const sourceStates=layoutIncomplete?[...new Set([
    ...(widget?.refsOmitted?['reference-limit']:[]),
    ...(referenceLimited(activeReference)?[activeReference.state]:[]),
    ...references.flatMap(row=>[...(!['observed','excluded'].includes(row.state)?[row.state]:[]),
     ...(referenceLimited(row.activeReference)?[row.activeReference.state]:[]),
     ...(row.coverage?.truncated?['partial-read']:[])])
   ])]:[];
   required[name]={state:reason?'unresolved':'resolved',...(reason?{reason}:{}),candidates,
    ...(sourceStates.length?{sourceStates}:{}),
    ...(chosen&&candidates===1?{fields:{id:identityAvailable,label:labelAvailable}}:{})};
   continue;
  }
  const resolved=name==='description'?descriptions.length>0&&descriptions.every(row=>row.state==='found'&&row.complete===true)&&descriptionCoverageComplete
   :name==='widget'&&references.length>0&&references.every(row=>row.state==='observed'&&row.coverage?.truncated!==true)&&!widget.refsOmitted&&widgetSourcesAdmitted;
  required[name]={state:resolved?'resolved':'unresolved'};
 }
 const linkCoverage=linkContext?{links:{complete:!traversalStop&&!moreRows&&linkCount===linkTargetsReturned,
  visitedAnchorsWithHref:linkCount,returnedTargets:linkTargetsReturned,traversalComplete:!traversalStop&&!moreRows,
  urlMode,scope:'Selected light DOM under the chosen visibility and exclusion policy. Counts are anchors, not distinct documents. URL projection and link role are separate.'}}:{};
 const representations={dom:{complete:!truncated&&!moreRows,reason:domReasons[0]??null,...(gridPage?{scope:'Grid page only. General DOM prose omitted.'}:{}),...(domReasons.length>1?{reasons:domReasons}:{})},
  ...linkCoverage,
  ...(linkContext?{text:{complete:!traversalStop&&!textOmitted&&!gridPage,scope:'Selected light DOM text under the current exclusion and visibility policy.'}}:{}),
  ...(gridStructure||listbox?{[listbox?'listbox':'grid']:{complete:!gridTruncated,reasons:gridReasons}}:{})};
 const returned=(listbox?optionRows:rows).length;
 const nextOffset=!gridTruncated&&moreRows&&rowOffset+returned<=100000?rowOffset+returned:null;
 const pagination=gridPage?{gridPage:{offset:rowOffset,returned,visitedRows:rowOrdinal,cellTextChars:gridChars,
  ...(listbox?{representation:'options'}:{visitedCells,returnedCells:gridCells.size}),nextOffset,document:start,hasMore:moreRows||rowOrdinal>rowOffset+returned?true:traversalStop?null:false,
  ...(gridBinding?{nextCursor:nextOffset!==null&&gridScope&&nextPrefix!==null?{offset:nextOffset,document:start,scope:gridScope,prefix:nextPrefix}:null,
   cursorState:gridPage.cursor?'prefix-matched':'initial',cursorCoverage:{root:'structural-address',prefix:'bounded DOM text, element names, listed attributes and selected layout eligibility',attributes:witnessAttributes,formControlWitness:includeFormValues?'value, checked state and selected index except passwords and file inputs':'omitted',
    ...(listbox?{listboxOwner:'declared or reflected active relationship and delivered reference state',
     activeElementIdentity:'same observed target node in the current document realm'}:{}),liveElementIdentity:'unverified'},...(nextOffset!==null&&(!gridScope||nextPrefix===null)?{cursorUnavailable:'witness-budget'}:{})}:{}),
  ...(gridTruncated?{continuationUnavailable:'incomplete-page',reasons:gridReasons}:moreRows&&nextOffset===null?{continuationUnavailable:'offset-limit'}:{}),
  completeWithinPage:!gridTruncated,scope:listbox?'Ordered DOM options under the selected listbox. Labels are DOM text or aria-label. Only mounted options and local ARIA state are observed.':'Ordered eligible DOM rows within the selected scope and visibility policy. Reuse the same scope/options on continuation. Same-document mutations may change row order. Virtual or server-side rows were not enumerated.'}}:{};
 const inventory=visualInventory?{visualInventory:{items:visuals,complete:!visualOmitted&&!traversalStop,...(visualTypes?{selectedTypes:visualTypes}:{}),
  reasons:[...(visualOmitted?['item-limit']:[]),...(traversalStop?[traversalStop]:[])],
  scope:(composed?'Selected open shadow tree and slots.':'Selected light DOM.')+' CSS viewport boxes and canvas backing dimensions are separate observations. Painted pixels, loaded resources and interaction are unverified.'}}:{};
 let httpStatus;
 if(endReason!=='end-of-scope'||!textParts.length||textOmitted){
  try{
   const entry=performance.getEntriesByType('navigation')[0];
   const same=url=>{const u=new URL(url);u.hash='';return u.href;};
   if(entry&&same(entry.name)===same(location.href)&&Number.isInteger(entry.responseStatus)&&entry.responseStatus>=100&&entry.responseStatus<=599)
    httpStatus=entry.responseStatus;
  }catch{}
 }
 const text=textParts.join('');
 const textSegmentResult=textSegments?{textSegments:{spans,offsetUnit:'utf16-code-unit',complete:!spanLimitReached&&!textOmitted&&!traversalStop}}:{};
 const noSubstantiveText=text.length>0&&/^[\s\p{Default_Ignorable_Code_Point}]+$/u.test(text);
 return {identity:sourceIdentity,...(httpStatus!==undefined?{navigationTiming:{status:httpStatus,source:'current-document-navigation-timing'}}:{}),text,...textSegmentResult,...(noSubstantiveText?{textSignal:'whitespace-or-default-ignorable-only'}:{}),...grid,...pagination,...inventory,...(listbox?{listboxOptions:optionRows,listboxActiveReference:activeReference,...(activeOption?{activeOption}:{})}:{}),...(widget?{widget}:{}),items,...(relatedContext?{relatedContext:context}:{}),coverage:{visited,
  ...(openShadowHosts?{openShadowHosts}:{}),
  ...(!text||noSubstantiveText?{emptyScope:{sampledFrames,sampledControls,openShadowHosts,scope:'visited non-excluded nodes only',absenceProven:false,
   next:openShadowHosts?'readPage composed:true':sampledFrames?'frameSummary':sampledControls?'semanticControls':'check scope and readiness'}}:{}),
  ...(visibility==='css-visible'&&(!text||noSubstantiveText)?{emptyTextHint:openShadowHosts?'Open shadow roots were outside this sample. Compare the same scope using composed:true.':'No text in this CSS sample. Check the same scope using controlCandidates, frames, or visibility dom. DOM text can be hidden.'}:{}),
  ...(!composed&&!gridPage&&!['OPTION','SELECT'].includes(domView(root).tagName)&&!text.trim()?{readHint:'Empty light DOM scope. Check the same document with composed:true or inspect frameSummary.'}:{}),
  ...(gridPage||textOmitted||endReason!=='end-of-scope'||domView(root).tagName==='OPTION'||domView(root).tagName==='SELECT'?{absenceUnverified:true}:{}),
  ...(domView(root).tagName==='OPTION'||domView(root).tagName==='SELECT'?{optionText:'Option labels omitted from page text. Use semanticOptions on the select for labels, values and selected state.'}:{}),chars,scopeEnded:endReason==='end-of-scope',
  ...(endReason!=='end-of-scope'?{next:!independentBudgets?'Narrow the selector or use independentBudgets:true on the same document. Check textComplete separately.':'Narrow the selector and check the exhausted budget before continuing.'}:{}),
  ...(typeof document.contentType==='string'&&/pdf|xml/i.test(document.contentType)?{documentType:document.contentType.slice(0,96),documentHint:/pdf/i.test(document.contentType)
    ?'Viewer DOM text does not establish original file contents. Inspect authorized original PDF bytes with a PDF reader. A screenshot or a PDF printed from this view is not the original.'
    :'Viewer DOM text does not establish original file contents. Use a unique XML scope or inspect authorized original document bytes.'}:{}),
  tree:composed?"open-shadow-slots":"light-dom",...(paintOmissions.size?{paintOmissions:[...paintOmissions],absenceUnverified:true,paintHint:'CSS filtering withheld text. Compare the same DOM scope and an authorized visual sample.'}:{}),
  textComplete:!paintOmissions.size&&!textOmitted&&endReason==="end-of-scope"&&!gridPage,truncated:truncated||gridStructure&&gridTruncated,representations,...(requireResolved.length?{required}:{}),omissions:['excluded nodes','script/style/template','password values','child frames',composed?'closed shadow roots and undistributed light DOM':'shadow roots'],formValues:includeFormValues?'included except passwords and file inputs':'omitted',endReason,...urlCoverage, ...(independentBudgets?{textChars,controlChars,controlsOmitted,textOmitted,budgetPolicy:'independent text and control character budgets; maxItems bounds controls and each requested grid collection'}:{}),...(textBlocks?{textBoundaries:'Newlines between observed DOM blocks and controls, preserving explicit HTML line breaks within budget.'}:{}),...(compactWhitespace?{whitespace:'HTML whitespace runs compacted outside computed preformatted text.'}:{}),textPolicy:visibility==='dom'?'DOM text, including hidden text':'CSS layout-visible approximation including selected-root ancestors and closed details; aria-hidden and inert do not establish visual hiding; zero opacity and common full clips excluded; viewport intersection, occlusion, partial opacity, content-visibility:auto and accessibility are not established',...visualHint,...(frameOwnerHint?{frameOwnerHint:{count:frameOwners,layoutVisibleCount:visibleFrameOwners,scope:'visited selected DOM under current exclusion and visibility policy only',complete:endReason==='end-of-scope',nextMethods:[{method:'frameSummary',surface:'library and developer feature'},{method:'targetGraph',surface:'library and developer feature'},{method:'inspectFrames',surface:'library and developer feature'}],limits:'Counts do not bind owners to frames or establish frame content, accessibility, viewport intersection or OOPIF coverage.'}}:{})}};
}

// Serialized into the page. Conservative rendered-text policy, not an accessibility tree.
export const visibleTextSource=`((root,needle,mode)=>(${visibleTextPredicate.toString()})(root,needle,mode,${paintRisk.toString()},(${domReader.toString()})()))`;
export function visibleTextPredicate(root,needle,mode,inspectInk=paintRisk,domView=domReader()){
 // A structured request samples every selected-element assertion synchronously.
 // Playwright's strict Locator.evaluate resolves one current element for this
 // callback; no element handle is retained across polls or assertion reads.
 if(needle&&typeof needle==='object'){
  const request=needle,identity=()=>({url:location.href,document:String(performance.timeOrigin)}),before=identity();
  const connected=()=>domView(root).isConnected!==false&&(!domView(root).ownerDocument||domView(root).ownerDocument===document);
  const changed=()=>{const after=identity();return !connected()||before.url!==after.url||before.document!==after.document||(request.source&&(request.source.url!==after.url||request.source.document!==after.document));};
  if(changed())return {matched:null,incomplete:true,visible:false,reason:'source-changed',identity:before};
  const text=visibleTextPredicate(root,request.text,request.textMode,inspectInk,domView);
  if(request.text!==undefined)text.textMode=request.textMode??'exact';
  const attribute=request.attribute===undefined?true:domView(root).getAttribute(request.attribute.name)===request.attribute.value;
  const value=request.value===undefined?true:('value' in root?String(root.value):null)===request.value;
  if(changed())return {matched:null,incomplete:true,visible:false,reason:'source-changed',identity:before};
  const propertyOnly=request.valueMode==='dom-property'&&request.value!==undefined&&request.text===undefined;
  const sampled=request.value!==undefined;
  let possibleReplacement=false;
  if(sampled&&!text.visible&&domView(root).localName==='select'){
   // An associated sibling is only a lead. Its visible wording or selected
   // option must be checked separately. Do not copy form values into errors.
   for(const node of [domView(root).previousElementSibling,domView(root).nextElementSibling]){
    if(node?.matches?.('[role=combobox],[role=listbox],[aria-haspopup],button,input')&&
       visibleTextPredicate(node,undefined,undefined,inspectInk,domView).visible)possibleReplacement=true;
   }
  }
  if(changed())return {matched:null,incomplete:true,visible:false,reason:'source-changed',identity:before};
  const evidence=sampled?{propertyMatched:value,possibleReplacement,visible:text.visible}:{};
  if(propertyOnly)return {...evidence,valueMode:'dom-property',matched:value&&attribute,incomplete:false,
    ...(!value?{reason:'value-not-matched'}:!attribute?{reason:'attribute-not-matched'}:{}),identity:before};
  const matched=text.incomplete?null:(request.text===undefined?text.visible:text.matched)&&attribute&&value;
  const reason=matched!==false?text.reason:!text.visible?'not-visible':request.text!==undefined&&!text.matched?'text-not-matched':!attribute?'attribute-not-matched':'value-not-matched';
  return {...text,...evidence,matched,...(reason?{reason}:{}),identity:before};
 }
 const parent=n=>domView(n).assignedSlot||domView(n).parentElement||(domView(n).getRootNode?.().host)||null;
 const renderedMatch=mode==='rendered'||mode==='rendered-equals',equals=mode==='equals'||mode==='rendered-equals';
 let boundary=false;
 const whitespace=/[ \t\r\n\f]+/gu;
 const fullyClipped=(clip,node)=>{
  if(!clip||clip==='none')return false;
  if(/^(?:circle|ellipse)\(0(?:%|px)?(?:\s|\))/u.test(clip))return true;
  if(clip.startsWith('polygon(')){
   const points=clip.slice(8,-1).split(',').map(p=>p.trim().split(/\s+/u));
   if(points.every(p=>p.length===2)&&[0,1].some(axis=>points.every(p=>p[axis]===points[0][axis])))return true;
  }
  const args=/^inset\(([^)]+)\)/u.exec(clip)?.[1]?.split(' round ')[0].trim().split(/\s+/u);
  if(!args||args.length>4||!args.every(v=>/^-?(?:\d*\.)?\d+(?:px|%)?$/u.test(v)))return false;
  const [t,r=t,b=t,l=r]=args,box=domView(node).getBoundingClientRect();
  const px=(v,n)=>v.endsWith('%')?parseFloat(v)*n/100:parseFloat(v);
  return px(l,box.width)+px(r,box.width)>=box.width-1e-6||px(t,box.height)+px(b,box.height)>=box.height-1e-6;
 };
 // This predicate travels alone to the page. A positioned descendant may
 // bypass overflow clipping up to (but not including) its containing block.
 const clipContext=(pending,style)=>{
  if(!pending||style.display==='contents')return pending;
  if(pending==='absolute'&&style.position&&style.position!=='static')return null;
  const createsBlock=['transform','translate','rotate','scale','filter','backdropFilter','perspective']
   .some(key=>style[key]&&style[key]!=='none')||/\b(layout|paint|strict|content)\b/.test(style.contain)||
   /(?:^|,\s*)(?:transform|translate|rotate|scale|filter|backdrop-filter|perspective|contain)(?:,|$)/.test(style.willChange)||
   style.contentVisibility==='auto';
  return createsBlock?null:pending;
 };
 const nextContext=(pending,style)=>pending||(['fixed','absolute'].includes(style.position)&&style.display!=='contents'?style.position:null);
 // This code must serialize independently in both page entry points.
 // Kept identical across standalone serialized page entry points.
 const viewportOverflow=n=>{
  if(n!==document.body||n?.localName!=='body')return false;
  const html=getComputedStyle(document.documentElement);
  return html.overflowX==='visible'&&html.overflowY==='visible'&&
   ![html,getComputedStyle(n)].some(css=>/\b(?:paint|layout|strict|content|size|inline-size)\b/.test(css.contain));
 };
 const paintClip=s=>/\b(?:paint|strict|content)\b/.test(s.contain);
 // Standalone page functions cannot capture imports. Parity is checked by repair-0557.
 const obscured=s=>{
  if(s.display==='contents')return false;
  if(/opacity\(0(?:\.0+)?%?\)/u.test(s.filter))return true;
  if(!s.maskImage||s.maskImage==='none')return false;
  // Accept only full-size, opaque alpha layers with additive compositing.
  const every=(val,pattern)=>!val||val.split(',').every(t=>pattern.test(t.trim()));
  const layers=s.maskImage.replace(/rgb\(\d+, \d+, \d+\)(?: -?\d+(?:\.\d+)?(?:%|px)){0,2}/gu,'opaque')
   .replace(/linear-gradient\((?:to (?:right|left|top|bottom)|\d+(?:\.\d+)?deg), /gu,'linear-gradient(');
  return !every(s.maskMode,/^(alpha|match-source)$/u)||!every(s.maskSize,/^auto$/u)||
   !every(s.maskRepeat,/^repeat$/u)||!every(s.maskComposite,/^add$/u)||
   !/^linear-gradient\(opaque(?:, opaque)+\)(?:, linear-gradient\(opaque(?:, opaque)+\))*$/u.test(layers);
 };
 let paintIssue;
 const readableInk=(range,owner)=>Array.from(range.getClientRects()).some(r=>{
  if(!(r.width>0&&r.height>0))return false;
  const risk=inspectInk(owner,r,obscured,parent,true);
  if(risk){paintIssue=risk;return false;}
  const ink=getComputedStyle(owner);
  if(/^(?:rgba\(.*,\s*0\)|transparent)$/iu.test(ink.webkitTextFillColor||ink.color))return false;
  let left=r.left,right=r.right,top=r.top,bottom=r.bottom,pending=null;
  for(let n=owner;n;n=parent(n)){
   if(domView(n).nodeType!==1)continue;
   const s=getComputedStyle(n);
   pending=clipContext(pending,s);

   if(!pending&&s.display!=='contents'&&s.display!=='inline'&&n!==document.documentElement){
    const cuts=v=>['hidden','clip','scroll','auto'].includes(v);
    const paint=paintClip(s);
    const x=paint||cuts(s.overflowX)&&!viewportOverflow(n),y=paint||cuts(s.overflowY)&&!viewportOverflow(n);
    if(x||y){
     const b=domView(n).getBoundingClientRect();
     if(x){left=Math.max(left,b.left);right=Math.min(right,b.right);}
     if(y){top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom);}
     if(right-left<r.width/2||bottom-top<r.height/2)return false;
    }
   }
   pending=nextContext(pending,s);
  }
  return true;
 });
 const clippedAxis=(n,s)=>s.display!=='contents'&&!viewportOverflow(n)&&
  (['hidden','clip'].includes(s.overflowX)&&domView(n).getBoundingClientRect().width===0||
   ['hidden','clip'].includes(s.overflowY)&&domView(n).getBoundingClientRect().height===0);
 const unhidden=(e,branch=false)=>{
  if(!e)return false;
  let pending=null;
  for(let n=e;n;n=parent(n)){
   if(domView(n).nodeType!==1)continue;
   const style=getComputedStyle(n);pending=clipContext(pending,style);
   if(/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(domView(n).tagName)||
      (n.namespaceURI==='http://www.w3.org/2000/svg'||n.namespaceURI==='http://www.w3.org/1999/xhtml')&&/^(script|style|noscript|template)$/.test(domView(n).localName)||
      !branch&&!pending&&clippedAxis(n,style)||
      style.display==='none'||style.display!=='contents'&&(style.contentVisibility==='hidden'||style.opacity!==''&&Number(style.opacity)===0)||style.display!=='contents'&&fullyClipped(style.clipPath,n)||/^rect\(0px, 0px, 0px, 0px\)$/u.test(style.clip))return false;
   pending=nextContext(pending,style);
   if(style.display!=='contents'&&typeof domView(n).checkVisibility==='function'&&!domView(n).checkVisibility({contentVisibilityAuto:true,visibilityProperty:false,opacityProperty:false}))return false;
   if(n!==e&&domView(n).tagName==='DETAILS'&&!n.open){let child=e;while(child&&parent(child)!==n)child=parent(child);if(!child||domView(child).tagName!=='SUMMARY'||child!==Array.from(domView(n).children||[]).find(x=>x.tagName==='SUMMARY'))return false;}
  }
  return true;
 };
 if(!unhidden(root,needle!==undefined))return {matched:false,incomplete:false,visible:false};
 const visibilityOnly=needle===undefined;
 if(visibilityOnly){const r=domView(root).getBoundingClientRect?.(),s=getComputedStyle(root);if(s.display!=='contents'){const visible=s.visibility!=='hidden'&&s.visibility!=='collapse'&&(!r||!!(r.width&&r.height));return {matched:visible,incomplete:false,visible};}needle='';}
 let visited=0,chars=0,tail='',uncertain=false,trimEnd=false;
 const block=e=>e.nodeType===1&&/^(block|flow-root|flex|grid|table|table-row|table-cell|list-item)/.test(getComputedStyle(e).display);
 // Traverse the rendered open-shadow/slot tree once. Closed roots cannot be
 // inspected here; limits below describe this selected accessible tree only.
 const children=n=>{
  if(domView(n).nodeType===1&&domView(n).shadowRoot)return {first:domView(n).shadowRoot.firstChild,slot:false};
  if(domView(n).nodeType===1&&domView(n).tagName==='SLOT'&&typeof n.assignedNodes==='function'){
   try{const assigned=n.assignedNodes({flatten:true});if(assigned.length)return {assigned};}catch{uncertain=true;}
  }
  return {first:domView(n).firstChild};
 };
 const stack=[{node:root,exit:false}],seen=new Set();
 while(stack.length&&visited<10000&&chars<100000){
  const entry=stack.pop(),node=entry.node;
  if(entry.exit){if(equals)boundary=true;else tail='';continue;}
  if(seen.has(node)){uncertain=true;continue;}seen.add(node);visited++;
  const skip=domView(node).nodeType===1&&!unhidden(node,true)||domView(node).nodeType===3&&domView(node).parentElement?.tagName==='DETAILS'&&!domView(node).parentElement.open,isBlock=domView(node).nodeType===1&&block(node);
  if(!skip&&equals&&domView(node).nodeType===1&&unhidden(node)){
   const conflict=reason=>({matched:null,incomplete:true,visible:true,reason});
   const style=getComputedStyle(node);
   if(style.visibility!=='hidden'&&style.visibility!=='collapse'){
    if(domView(node).getAttribute?.('aria-busy')?.toLowerCase()==='true')return conflict('busy-indicator');
    if(/\blist-item\b/u.test(style.display)){
     const marker=getComputedStyle(node,'::marker'),value=marker?.content;
     // Keep ordinary decorative bullets. Counters, custom list styles, images
     // and words supplied solely by marker content can reverse the meaning.
     if(value&&value!=='normal'&&value!=='none'){
      if(!/^["'][\s•◦▪·‣◉●○]*["']$/u.test(value))return conflict('generated-marker-unverified');
     }else if(value!=='none'&&(!['none','disc','circle','square','disclosure-open','disclosure-closed'].includes(style.listStyleType)||
       style.listStyleImage&&style.listStyleImage!=='none'))return conflict('list-style-unverified');
    }
    const ids=domView(node).getAttribute?.('aria-labelledby')?.trim().split(/\s+/u)??[];
    if(ids.length>16)return conflict('label-budget');
    const refs=ids.map(id=>domView(node).getRootNode()?.getElementById?.(id));
    const labels=[domView(node).getAttribute?.('aria-label'),domView(node).getAttribute?.('alt'),
     ...(refs.length?[refs.map(el=>el?.textContent??'').join(' ')]:[])];
    if(refs.some(el=>!el)||labels.some(label=>label?.trim()&&label.trim().replace(whitespace,' ')!==needle.trim().replace(whitespace,' ')))
      return conflict('label-conflict');
    if(domView(node).matches?.('input:not([type="hidden"]),textarea,select')&&node.value)
     return conflict('embedded-value-unverified');
   }
   for(const pseudo of ['::before','::after']){
    const css=getComputedStyle(node,pseudo),value=css.content;
    if(value&&value!=='none'&&value!=='normal'&&css.display!=='none'&&css.visibility==='visible'&&Number(css.opacity)!==0&&/[\p{L}\p{N}+\-−!?⚠⛔❌✘]/u.test(value))
     return {matched:null,incomplete:true,visible:true,reason:'generated-text-unverified'};
   }
  }
  if(!skip&&(isBlock||domView(node).nodeType===1&&domView(node).tagName==='BR')){if(equals)boundary=true;else tail='';}
  if(!skip&&domView(node).nodeType===3){
   const owner=domView(node).assignedSlot||domView(node).parentElement||domView(node).parentNode?.host||root;
   const style=getComputedStyle(owner);let rendered=unhidden(owner)&&style.visibility!=='hidden'&&style.visibility!=='collapse';
   if(rendered&&style.contentVisibility==='auto'){rendered=false;uncertain=true;}
   if(typeof document.createRange==='function'){const range=document.createRange();range.selectNodeContents(node);rendered=rendered&&readableInk(range,owner);range.detach?.();}
    if(paintIssue&&node.nodeValue?.trim())return {matched:null,incomplete:true,visible:true,reason:paintIssue};
    paintIssue=null;
   if(!rendered&&!equals)tail='';
   if(rendered){
    if(node.nodeValue?.trim()&&(/^(?:rgba\(.*,\s*0\)|transparent)$/iu.test(style.webkitTextFillColor||style.color)||style.textDecorationLine?.includes('line-through')))
     return {matched:null,incomplete:true,visible:true,reason:'visual-text-unverified'};
    const raw=String(node.nodeValue||''),part=raw.slice(0,100000-chars);chars+=part.length;
    const preLine=style.whiteSpace==='pre-line';
    const collapse=renderedMatch&&(preLine||!/^(pre|break-spaces)/u.test(style.whiteSpace));
    let content=!collapse?part:preLine?part.replace(/\r\n?/gu,'\n').replace(/[ \t\f]+/gu,' '):part.replace(whitespace,' ');
    if(renderedMatch&&['uppercase','lowercase'].includes(style.textTransform)){
     const language=domView(node).parentElement?.closest('[lang]')?.lang||undefined;
     try{content=style.textTransform==='uppercase'?content.toLocaleUpperCase(language):content.toLocaleLowerCase(language);}
     catch{uncertain=true;continue;}
    }
    if(equals&&collapse){
     if(!tail||boundary)content=content.replace(/^ /u,'');
     if(boundary&&trimEnd)tail=tail.replace(/ $/u,'');
    }
    if(content)trimEnd=collapse;
    const joined=tail+(collapse&&tail.endsWith(' ')?content.replace(/^ /u,''):content);
    const sample=collapse&&preLine?joined.replace(/ *\n */gu,'\n'):joined;
    if(!equals&&sample.includes(needle)&&(mode!=='visual-marker'||sample.replace(/\p{Default_Ignorable_Code_Point}/gu,'').trim()))return {matched:true,incomplete:false,visible:true};
    tail=equals?(boundary&&tail&&content?tail+'\n'+content:sample):sample.slice(-needle.length);
    boundary=false;
    if(equals&&tail.length>needle.length+(trimEnd?1:0))return {matched:false,incomplete:false,visible:true};
    if(part.length<raw.length)return {matched:null,incomplete:true,visible:true,sampledUnits:chars,textBound:'characters'};
   }
  }
  if(!skip){
   if(isBlock)stack.push({node,exit:true});
   const c=children(node);
   const room=Math.max(0,10000-visited-stack.length);
   if(c.assigned){if(c.assigned.length>room)uncertain=true;for(let i=Math.min(c.assigned.length,room)-1;i>=0;i--)stack.push({node:c.assigned[i],exit:false});}
   else {const list=[];for(let n=c.first;n;n=domView(n).nextSibling){if(list.length>=room){uncertain=true;break;}list.push(n);}for(let i=list.length-1;i>=0;i--)stack.push({node:list[i],exit:false});}
  }
 }
 const incomplete=stack.some(x=>!x.exit)||uncertain;
 if(equals&&trimEnd)tail=tail.replace(/ $/u,'');
 return {matched:equals&&!incomplete&&tail===needle,incomplete,visible:!visibilityOnly,...(incomplete?{sampledUnits:chars,textBound:chars>=100000?'characters':'nodes-or-composition'}:{})};
}
