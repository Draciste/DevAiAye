// Serialized into the selected frame's isolated world by the subtree reader.
// Per-candidate samples share its traversal, text, time and response budgets.
export function controlEvidenceRuntime({tick,clip,bounded,locatorPath}) {
 const attr=(node,name)=>node.getAttribute(name)??'';
 const parent=node=>node.assignedSlot||node.parentElement||node.getRootNode?.()?.host||null;
 const tag=node=>String(node.localName||node.tagName||'').toLowerCase();
 // Stop at the first supported role, including noninteractive roles.
 const supportedRoles=new Set('alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading img insertion link list listbox listitem log main mark marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem'.split(' '));
 const role=node=>clip(attr(node,'role'),256).trim().toLowerCase().split(/\s+/).find(token=>supportedRoles.has(token))??'';
 const actionRoles=/^(button|link|menuitem|menuitemcheckbox|menuitemradio|tab|treeitem|checkbox|radio|switch|slider|spinbutton|combobox|listbox|option|textbox|searchbox)$/;
 const rowRoles=/^(row|listitem|treeitem)$/;
 const panelRoles=/^(group|toolbar|navigation|menu|dialog|alertdialog|region|tablist|tabpanel|listbox)$/;
 const skippedText=/^(script|style|noscript|template|svg|img|input|textarea|select|canvas)$/;
 const rowAction=node=>/^(button|summary)$/.test(tag(node))||/^(button|menuitem|menuitemcheckbox|menuitemradio)$/.test(role(node));
 const sampleChars=120;
 const classify=(node,includeFields,includeVisualCandidates=false)=>{
  const t=tag(node),r=role(node);
  if(t==='canvas')return 'visual-surface';
  if(t==='option')return null;
  if(/^(button|select|summary)$/.test(t)||t==='a'&&node.hasAttribute('href')||
   t==='input'&&/^(button|submit|reset|image)$/.test(node.type))return 'native-control';
  if(actionRoles.test(r))return 'declared-role';
  if(includeFields&&(t==='input'&&node.type!=='hidden'||t==='textarea'||node.isContentEditable))return 'form-field';
  if(!/^(svg|use|path|img|label|input)$/.test(t)&&
   (node.hasAttribute('onclick')||node.hasAttribute('tabindex')&&node.tabIndex>=0))return 'possible-control';
  if(includeVisualCandidates&&t==='a'&&!node.hasAttribute('href')&&(
   !!attr(node,'data-tooltip')||clip(attr(node,'class'),256).split(/\s+/).some(value=>value==='button'||value==='btn')||
   getComputedStyle(node).cursor==='pointer'))return 'possible-control';
  if(includeVisualCandidates&&/^(div|span|i|li|svg|img)$/.test(t)){
   const owner=parent(node);
   const labelled=!!(attr(node,'title')||attr(node,'aria-label'));
   const pointer=getComputedStyle(node).cursor==='pointer';
   if(pointer&&(!owner||getComputedStyle(owner).cursor!=='pointer'))return 'possible-control';
   if(labelled&&/^(i|svg|img)$/.test(t))return 'visual-surface';
  }
  return null;
 };
 const normalize=value=>value.replace(/\s+/gu,' ').trim();
 const sample=value=>{
  const raw=String(value??''),prefix=clip(raw,sampleChars),normalized=normalize(prefix);
  const text=bounded(normalized,sampleChars);
  return {text,partial:prefix.length<raw.length||text!==normalized};
 };
 function text(node,skip) {
  let current=node,raw='',visited=0,partial=false;
  while(current){
   if(visited++>=64||!tick()){partial=true;break;}
   const omitted=current!==node&&(current===skip||current.nodeType===1&&
    (skippedText.test(tag(current))||skip&&rowAction(current)));
   if(current.nodeType===3){
    const value=String(current.nodeValue??''),piece=clip(value,sampleChars-raw.length);
    raw+=piece;
    if(piece.length<value.length){partial=true;break;}
   }
   if(!omitted&&current.firstChild){current=current.firstChild;continue;}
   while(current!==node&&!current.nextSibling)current=current.parentNode;
   current=current===node?null:current.nextSibling;
  }
  const result=sample(raw);
  return {text:result.text,partial:partial||result.partial};
 }
 function idText(node,attribute) {
  const raw=attr(node,attribute),prefix=clip(raw,256);
  if(!prefix.trim())return prefix.length<raw.length?{text:'',partial:true,source:attribute}:null;
  const ids=(prefix.length<raw.length?prefix.replace(/\S+$/u,''):prefix).trim().split(/\s+/).filter(Boolean);
  const root=node.getRootNode?.();
  let partial=prefix.length<raw.length||ids.length>4,parts=[];
  for(const id of ids.slice(0,4)){
   if(!tick()){partial=true;break;}
   const ref=root?.getElementById?.(id);
   if(!ref){partial=true;continue;}
   const result=text(ref);
   if(result.text)parts.push(result.text);
   partial ||= result.partial;
  }
  const combined=sample(parts.join(' '));
  return combined.text||partial?{text:combined.text,partial:partial||combined.partial,source:attribute}:null;
 }
 function label(node,associated) {
  const linked=idText(node,'aria-labelledby');
  if(linked?.text)return linked;
  let partial=linked?.partial||false;
  const explicit=sample(attr(node,'aria-label'));
  if(explicit.text)return {...explicit,partial:partial||explicit.partial,source:'aria-label'};
  partial ||= explicit.partial;
  if(associated?.labels.some(x=>x.text)){
   const value=sample(associated.labels.map(x=>x.text).join(' '));
   return {...value,partial:partial||value.partial||associated.coverage.truncated,source:'html-labels'};
  }
  if(tag(node)==='input'&&/^(image|button|submit|reset)$/.test(node.type)){
   const alternate=sample(attr(node,node.type==='image'?'alt':'value'));
   if(alternate.text)return {...alternate,partial:partial||alternate.partial,source:node.type==='image'?'alt':'value-attribute'};
   partial ||= alternate.partial;
  }
  if(!/^(select|input|textarea)$/.test(tag(node))&&!node.isContentEditable&&!['listbox','treeitem','textbox','searchbox'].includes(role(node))){
   const contents=text(node);
   if(contents.text)return {...contents,partial:partial||contents.partial,source:'dom-text'};
   partial ||= contents.partial;
   const image=node.firstElementChild;
   if(['button','a'].includes(tag(node))&&node.childElementCount===1&&image&&tag(image)==='img'&&
     attr(image,'aria-hidden')!=='true'&&!image.hidden&&tick()){
    const alt=sample(attr(image,'alt'));
    if(alt.text)return {...alt,partial:partial||alt.partial,source:'child-image-alt'};
    partial ||= alt.partial;
   }
  }
  const title=sample(attr(node,'title'));
  if(title.text)return {...title,partial:partial||title.partial,source:'title'};
  const tooltip=sample(attr(node,'data-tooltip'));
  if(tooltip.text)return {...tooltip,partial:partial||tooltip.partial,source:'data-tooltip'};
  return {text:'',partial:partial||title.partial||tooltip.partial,source:'none'};
 }
 function nearby(node) {
  let container=null,kind=null;
  for(let owner=parent(node),depth=0;owner&&depth<12&&tick();owner=parent(owner),depth++){
   const t=tag(owner),r=role(owner);
   if(t==='tr'||t==='li'||rowRoles.test(r)){container=owner;kind='row';break;}
   if(!container&&(panelRoles.test(r)||/^(fieldset|nav|dialog|section|aside)$/.test(t))){container=owner;kind='panel';}
  }
  if(container){
   const linked=idText(container,'aria-labelledby');
   if(linked?.text)return {kind,...linked};
   const named=sample(attr(container,'aria-label')||attr(container,'title'));
   if(named.text)return {kind,...named,source:attr(container,'aria-label')?'aria-label':'title'};
   if(kind==='row'){
    const row=text(container,node);
    if(row.text||row.partial)return {kind,...row,source:'dom-text'};
   }else{
    // A whole panel's text often describes several unrelated controls.
    let heading=container.firstElementChild;
    for(let i=0;heading&&i<12&&tick();i++,heading=heading.nextElementSibling)
     if(/^(h[1-6]|legend)$/.test(tag(heading)))return {kind,...text(heading),source:'direct-heading'};
   }
  }
  for(const [sibling,source] of [[node.previousElementSibling,'preceding-sibling-text'],[node.nextElementSibling,'following-sibling-text']]){
   if(!sibling||!/^(span|p|label|strong|em|small)$/.test(tag(sibling))||rowAction(sibling))continue;
   const hint=text(sibling,node);
   if(hint.text)return {kind:'nearby',...hint,source};
  }
  return null;
 }
 function visuals(node,style) {
  const kinds=new Set(),hints=[];
  const checkStyle=(value,prefix='')=>{
   if(!value)return;
   if(value.backgroundImage&&value.backgroundImage!=='none')kinds.add(prefix+'background-image');
   if([value.maskImage,value.webkitMaskImage].some(mask=>mask&&mask!=='none'))kinds.add(prefix+'mask-image');
  };
  const checkPseudos=(element,prefix='')=>{
   for(const side of ['before','after']){
    const pseudo=getComputedStyle(element,'::'+side),content=pseudo.content;
    if(!content||content==='none'||content==='normal'||pseudo.display==='none')continue;
    kinds.add(prefix+side+'-content');
    checkStyle(pseudo,prefix+side+'-');
   }
  };
  checkStyle(style);checkPseudos(node);
  let child=node.firstElementChild,visited=0,styled=0,styleLimited=false;
  while(child&&visited<32&&tick()){
   visited++;
   const t=tag(child),nestedControl=classify(child,false)&&t!=='canvas';
   if(!nestedControl){
    if(/^(svg|img|canvas)$/.test(t))kinds.add(t);
    if(/^(span|i|b|em|div)$/.test(t)){
     if(styled<4){
      styled++;
      checkStyle(getComputedStyle(child),'descendant-');
      checkPseudos(child,'descendant-');
     }else styleLimited=true;
    }
    if(/^(i|svg|span)$/.test(t)&&hints.length<2){
     const candidate=clip(attr(child,'class'),256).split(/\s+/).find(part=>/^(?:mdi|fa|icon|lucide)-[a-z0-9-]{2,64}$/i.test(part));
     if(candidate)hints.push({source:'icon-class',text:bounded(candidate,80)});
    }
    if(t==='use'){
     kinds.add('svg-use');
     const href=attr(child,'href')||attr(child,'xlink:href');
     if(hints.length<2&&href.length<=81&&/^#[\w.:-]{1,80}$/.test(href))hints.push({source:'svg-use-fragment',text:bounded(href,81)});
    }
    if(t==='title'&&tag(child.parentElement)==='svg'&&hints.length<2){
     const title=text(child);
     if(title.text)hints.push({source:'svg-title',...title});
    }
   }
   if(!nestedControl&&child.firstElementChild){child=child.firstElementChild;continue;}
   while(child!==node&&!child.nextElementSibling)child=child.parentElement;
   child=child===node?null:child.nextElementSibling;
  }
  return {kinds:[...kinds],...(hints.length?{hints}:{}),...(child||styleLimited?{partial:true}:{})};
 }
 const round=value=>Number.isFinite(value)?Math.round(value*100)/100:null;
 const viewport=()=>{
  const visual=globalThis.visualViewport;
  return {width:round(globalThis.innerWidth),height:round(globalThis.innerHeight),
   scrollX:round(globalThis.scrollX),scrollY:round(globalThis.scrollY),devicePixelRatio:round(globalThis.devicePixelRatio),
   ...(visual?{visualViewport:[round(visual.offsetLeft),round(visual.offsetTop),round(visual.width),round(visual.height),round(visual.scale)]}:{})};
 };
 function centerHit(node,x,y) {
  if(typeof document.elementFromPoint!=='function')return 'unavailable';
  let hit=document.elementFromPoint(x,y);
  const inside=element=>{
   let current=hit;
   for(let depth=0;current&&depth<32&&tick();depth++,current=parent(current))if(current===element)return true;
   return current?null:false;
  };
  for(let depth=0;hit&&depth<8;depth++){
   if(inside(node)===true)return 'matched';
   const root=hit.shadowRoot;
   if(!root)break;
   const next=root.elementFromPoint?.(x,y);
   if(!next||next===hit)return 'unavailable';
   hit=next;
  }
  if(!hit)return 'unavailable';
  const matched=inside(node);
  if(matched===true)return 'matched';
  for(let current=node,depth=0;current&&depth<8&&tick();depth++){
   const host=current.getRootNode?.()?.host;
   if(host===hit)return 'unavailable';
   current=host;
  }
  return matched===null||hit.shadowRoot?'unavailable':'different-element';
 }
 // Test ancestor clips in the same viewport space as the candidate.
 // An absolute/fixed element may escape an intervening overflow container.
 const fullyClipped=(clip,node)=>{
  if(!clip||clip==='none')return false;
  if(/^(?:circle|ellipse)\(0(?:%|px)?(?:\s|\))/u.test(clip))return true;
  if(clip.startsWith('polygon(')){
   const points=clip.slice(8,-1).split(',').map(p=>p.trim().split(/\s+/u));
   if(points.every(p=>p.length===2)&&[0,1].some(axis=>points.every(p=>p[axis]===points[0][axis])))return true;
  }
  const args=/^inset\(([^)]+)\)/u.exec(clip)?.[1]?.split(' round ')[0].trim().split(/\s+/u);
  if(!args||args.length>4||!args.every(v=>/^-?(?:\d*\.)?\d+(?:px|%)?$/u.test(v)))return false;
  const [t,r=t,b=t,l=r]=args,box=node.getBoundingClientRect();
  const px=(v,n)=>v.endsWith('%')?parseFloat(v)*n/100:parseFloat(v);
  return px(l,box.width)+px(r,box.width)>=box.width-1e-6||px(t,box.height)+px(b,box.height)>=box.height-1e-6;
 };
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
 function intersectsClip(node,rect){
  let {left,right,top,bottom}=rect,pending=null;
  for(let n=node;n;n=n.assignedSlot??n.parentElement??n.getRootNode()?.host){
   if(typeof n.getBoundingClientRect!=='function')break;
   const css=getComputedStyle(n);
   if(css.display==='contents')continue;
   if(css.opacity==='0'||obscured(css)||fullyClipped(css.clipPath,n))return false;
   const paint=/\b(paint|content|strict)\b/.test(css.contain);
   if(pending==='absolute'&&css.position!=='static'||paint||/\blayout\b/.test(css.contain)||
     [css.transform,css.filter,css.perspective].some(v=>v&&v!=='none'))pending=null;
   if(!pending&&n!==node&&n!==document.documentElement&&css.display!=='inline'){
    const viewport=n===document.body&&getComputedStyle(document.documentElement).overflow==='visible'&&!paint;
    const cut=v=>paint||!viewport&&['auto','hidden','clip','scroll'].includes(v);
    if(cut(css.overflowX)||cut(css.overflowY)){
     const b=n.getBoundingClientRect();
     if(cut(css.overflowX)){left=Math.max(left,b.left);right=Math.min(right,b.right);}
     if(cut(css.overflowY)){top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom);}
     if(left>=right||top>=bottom)return false;
    }
   }
   if(!pending&&['absolute','fixed'].includes(css.position))pending=css.position;
  }
  return true;
 }
 function read(node,basis,associated) {
  const t=tag(node),r=role(node),name=label(node,associated),context=nearby(node);
  const locator=locatorPath(node,true);
  const described=idText(node,'aria-describedby'),rawTitle=sample(attr(node,'title'));
  const title=rawTitle.text&&name.source!=='title'?rawTitle:null;
  const id=clip(attr(node,'id'),128);
  const style=getComputedStyle(node),rect=node.getBoundingClientRect();
  const visible=intersectsClip(node,rect)&&style.display!=='none'&&!/^(hidden|collapse)$/.test(style.visibility)&&rect.width>0&&rect.height>0&&
   // intersectsClip checks opacity on painted ancestors, skipping boxless ones.
   (typeof node.checkVisibility!=='function'||node.checkVisibility({visibilityProperty:true,contentVisibilityAuto:true}));
  const vw=globalThis.innerWidth,vh=globalThis.innerHeight;
  const inViewport=visible&&rect.left<vw&&rect.top<vh&&rect.right>0&&rect.bottom>0;
  const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
  const center=!visible?'hidden':x<0||x>=vw||y<0||y>=vh?'offscreen':centerHit(node,x,y);
  const ariaDisabled=attr(node,'aria-disabled')==='true';
  const nativeDisabled=node.matches(':disabled');
  let inert=false,owner=node;
  for(let depth=0;owner&&depth<32&&tick();depth++,owner=parent(owner))
   if(owner.hasAttribute('inert')){inert=true;break;}
  if(owner&&!inert)inert=null;
  const expanded=attr(node,'aria-expanded');
  const icon=visuals(node,style);
  return {tag:t,...(r?{role:bounded(r,64)}:{}),...(id?{idHint:bounded(id,128)}:{}),basis,label:name.text,labelSource:name.source,
   ...(name.partial?{labelPartial:true}:{}),...(context?.text||context?.partial?{context}:{}),
   ...(title?{title}:{}),...(described?{description:described}:{}),
   ...(icon.kinds.length||icon.partial?{visualEvidence:icon}:{}),
   ...(locator?{selectorPath:locator}:{}),...(expanded==='true'||expanded==='false'?{expanded:expanded==='true'}:{}),
   box:[round(rect.left),round(rect.top),round(rect.width),round(rect.height)],
   state:{visible,inViewport,centerHit:center,nativeDisabled,ariaDisabled,inert,pointerEvents:style.pointerEvents==='none'?'none':'other'}};
 }
 return {classify,read,viewport};
}
