export function projectFieldPathURL(value,base=value){
 if(value.length>8192||base.length>8192)return null;
 try{
  const url=new URL(value,base);
  return ['http:','https:'].includes(url.protocol)?url.origin+url.pathname:url.protocol;
 }catch{return '';}
}

export const fieldRuntimeSource=`((request,root)=>(${fieldRuntime.toString()})(request,root,${projectFieldPathURL.toString()}))`;

// Runs in the page: never builds whole-region text before applying bounds.
export function fieldRuntime(request,suppliedRoot,projectPath) {
 const {selector,exclude,maxNodes,maxChars,maxItems,includeFormValues,collectControls=true,independentBudgets=false,gridStructure=false,visibility='dom',frameOwnerHint=false,visualContentHint=false,visualInventory=0,visualTypes,gridPage=null,gridBinding,widgetState=false,listboxOptions=false,activeOptionId=null,relatedContext=false,maxContextNodes=1000,maxContextChars=4000,urlMode='raw',textBlocks=false}=request;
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
 const urlCoverage=urlMode==='path'?{urlProjection:'HTTP(S) origin and path; query, fragment and userinfo omitted. Other schemes retain scheme only. Page text and labels are unchanged.'}:{};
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
 const skip=node=>node.nodeType===1&&(exclude.some(s=>node.matches(s))||/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(node.tagName));
 const parent=n=>n.assignedSlot||n.parentElement||n.getRootNode?.().host||null;
 const rendered=e=>{if(!e)return false;for(let n=e;n;n=parent(n)){const s=getComputedStyle(n);if(s.display==='none'||s.contentVisibility==='hidden')return false;if(s.display!=='contents'&&typeof n.checkVisibility==='function'&&!n.checkVisibility({contentVisibilityAuto:true,visibilityProperty:false,opacityProperty:false}))return false;if(n!==e&&n.tagName==='DETAILS'&&!n.open){let child=e;while(child&&parent(child)!==n)child=parent(child);if(!child||child!==Array.from(n.children||[]).find(c=>c.tagName==='SUMMARY'))return false;}}return true;};
 const layoutVisible=el=>{if(!el||!rendered(el))return false;const style=getComputedStyle(el),r=el.getBoundingClientRect();return style.visibility!=='hidden'&&style.visibility!=='collapse'&&(style.display==='contents'||r.width>0&&r.height>0);};
 const excludedAncestor=start=>{let n=start;const seen=new Set();while(n&&!seen.has(n)){seen.add(n);if(n.nodeType===1&&exclude.some(s=>n.matches(s)))return true;n=n.assignedSlot||n.parentNode||(n.getRootNode?.().host)||null;}return false;};
 if(excludedAncestor(root)){
  if(gridPage?.cursor)return {error:'grid_continuation_changed'};
  const absent={state:'excluded',complete:false,reason:'scope-excluded'};
  const representations={dom:absent,...(gridStructure?{[root.getAttribute('role')==='listbox'?'listbox':'grid']:absent}:{}),
   ...(visualInventory?{visualInventory:absent}:{}),...(widgetState?{widget:absent}:{}),...(relatedContext?{relatedContext:absent}:{}),
   ...(frameOwnerHint?{frameOwnerHint:absent}:{}),...(visualContentHint?{visualContentHint:absent}:{})};
  return {identity:identity(),text:'',items:[],coverage:{visited:0,chars:0,truncated:false,endReason:'scope-excluded',representations,omissions:['scope excluded'],formValues:'omitted',...urlCoverage}};
 }
 const rows=[],gridRows=new Map(),gridCells=new Map(),gridOwners=new Map(),activeItems=[],visuals=[];
 const rowOffset=gridPage?.cursor?.offset??gridPage?.offset??0;
 let gridOmitted=false,activeItemsOmitted=false,activeReferenceUnresolved=false,gridTextOmitted=false,rowOrdinal=0,moreRows=false,gridChars=0,visualOmitted=false;
 const rowRole='[role="row"],tr',cellRole='[role="cell"],[role="gridcell"],[role="columnheader"],[role="rowheader"],td,th';
 const meta=el=>{const value=el.getAttribute('aria-rowindex');return value!==null&&/^[0-9]{1,9}$/.test(value)?Number(value):null;};
 const gridSelector='[role="grid"],[role="treegrid"],[role="table"],table,[role="listbox"]';
 const pagedOwner=gridPage?root.closest(gridSelector):null;
 const listbox=pagedOwner?.getAttribute('role')==='listbox'||listboxOptions&&root.getAttribute('role')==='listbox';
 if(gridPage&&(!pagedOwner||root!==pagedOwner&&(listbox||!root.matches(rowRole+',thead,tbody,tfoot,[role="rowgroup"]'))))return {error:'grid_scope_required'};
 const boundedId=id=>id&&id.length<=128&&id.isWellFormed()?id:null;
 const findReference=(tree,id)=>{
  if(!id)return {state:'not-declared',matches:0};
  if(id.length>4096||!id.isWellFormed()||id.includes('\0'))return {state:'id-over-limit',matches:null};
  if(typeof tree.getElementById==='function'&&!tree.getElementById(id))return {state:'not-found',matches:0};
  const found=tree.querySelectorAll('[id="'+CSS.escape(id)+'"]');
  return {state:found.length===1?'unique':found.length?'ambiguous':'not-found',matches:found.length,target:found.length===1?found[0]:null};
 };
 const optionRows=[],optionElements=new Map(),optionRole='[role="option"]';
 const listOwner=listbox?(pagedOwner??root):null;
 const declaredActive=activeOptionId??listOwner?.getAttribute('aria-activedescendant')??null;
 let activeReference;
 if(listOwner){
  const {state,matches,target}=findReference(listOwner.getRootNode(),declaredActive);
  const inside=target?.matches(optionRole)&&target.closest('[role="listbox"]')===listOwner;
  activeReference={id:boundedId(declaredActive),state:state==='unique'&&!inside?'outside-listbox':state,matches};
 }
 const blockTags=/^(?:A|ARTICLE|ASIDE|BLOCKQUOTE|BUTTON|DD|DIV|DL|DT|FIGCAPTION|FIGURE|FOOTER|H[1-6]|HEADER|LI|MAIN|NAV|OL|P|PRE|SECTION|SUMMARY|TD|TH|UL)$/;
 const blockOwners=textBlocks?new WeakMap():null;
 let previousBlock=null;
 function blockOwner(element){
  if(!element)return root;
  let current=element;
  const chain=[];
  while(current&&current!==root&&!blockOwners.has(current)&&!blockTags.test(current.tagName)){
   chain.push(current);current=current.parentElement;
  }
  const owner=blockOwners.get(current)??current??root;
  for(const entry of chain)blockOwners.set(entry,owner);
  return owner;
 }
 // A bounded DOM fingerprint, for revision drift rather than authentication.
 const fingerprint=(hash,value)=>{
  for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);
  return Math.imul(hash^65536,16777619);
 };
 const witnessAttributes=['id','role','aria-rowindex','aria-rowcount','aria-label','aria-labelledby','aria-selected','aria-checked','aria-disabled'];
 let prefix=2166136261,witnessChars=0,witnessNodes=0,witnessComplete=true,nextPrefix=null,cursorMatched=false,gridScope=null;
 if(gridBinding){
  let node=root,address=2166136261,steps=0;
  while(node){
   if(++steps>128){witnessComplete=false;break;}
   if(node.nodeType===11&&node.host){address=fingerprint(address,'shadow-root');node=node.host;continue;}
   let index=0;
   for(let prev=node.previousElementSibling;prev;prev=prev.previousElementSibling){
    if(++steps>128){witnessComplete=false;break;}index++;
   }
   if(!witnessComplete)break;
   const id=node.getAttribute?.('id')??null;
   if(id?.length>1024){witnessComplete=false;break;}
   address=fingerprint(address,JSON.stringify([node.namespaceURI,node.localName,id,index]));
   node=node.parentNode;
  }
  if(witnessComplete)gridScope=gridBinding+':'+(address>>>0).toString(16);
  if(gridPage.cursor&&gridScope!==gridPage.cursor.scope)return {error:witnessComplete?'grid_continuation_changed':'grid_continuation_unverified'};
  if(listbox&&witnessComplete){
   if(declaredActive?.length>1024)witnessComplete=false;
   else prefix=fingerprint(prefix,JSON.stringify([declaredActive,activeReference.state,activeReference.matches]));
  }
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
  gridOwners.set(grid,{index:gridOwners.size,id:boundedId(grid.getAttribute('id')),declaredRows:declared!==null&&/^(?:-1|[0-9]{1,9})$/.test(declared)?Number(declared):null,observedRows:0,visitedRows:0});
 };
 const rememberRow=(node,contextOnly=false)=>{
  const grid=node.closest(gridSelector);
  if(gridPage&&(grid!==pagedOwner||!pagedEntry()))return;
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
 const box=el=>{
  const {x,y,width,height}=el.getBoundingClientRect();
  return [x,y,width,height].every(Number.isFinite)?{x,y,width,height}:null;
 };
 const rememberCell=(node,subtreeOnly=false)=>{
  const row=gridRows.get(node.closest(rowRole));
  if(!row)return;
  if(gridCells.size>=maxItems){gridOmitted=true;return;}
  const cell={role:node.getAttribute('role')?.slice(0,32)??node.tagName.toLowerCase(),text:'',
   ...(subtreeOnly?{textScope:'selected-subtree'}:{})};
  row.cells.push(cell);
  gridCells.set(node,cell);
 };
 let activeReferenceLookups=0;
 const rememberActive=node=>{
  const id=node.getAttribute('aria-activedescendant');
  if(!id)return;
  if(activeReferenceLookups++>=32){activeItemsOmitted=true;return;}
  const tree=node.getRootNode?.()??document,{state,target:option}=findReference(tree,id);
  if(state==='ambiguous'||state==='id-over-limit')activeReferenceUnresolved=true;
  const owner=option?.closest(gridSelector);
  if(!owner||excludedAncestor(option))return;
  const listed=(attr,value)=>{const raw=node.getAttribute(attr);return !!value&&!!raw&&raw.length<=4096&&raw.trim().split(/\s+/).includes(value);};
  const ownerId=owner.getAttribute('id');
  const relation=node===owner?'grid-owner':node.closest(gridSelector)===owner?'same-grid-dom'
   :listed('aria-controls',ownerId)?'aria-controls-grid':listed('aria-owns',ownerId)||listed('aria-owns',id)?'aria-owns-reference':null;
  if(!relation)return;
  rememberGrid(owner);
  const grid=gridOwners.get(owner);
  if(!grid||activeItems.length>=Math.min(maxItems,32)){activeItemsOmitted=true;return;}
  activeItems.push({grid:grid.index,sourceId:boundedId(node.getAttribute('id')),sourceRole:boundedId(node.getAttribute('role')),
   targetId:boundedId(id),...(boundedId(id)===null?{targetIdOmitted:true}:{}),relation,focused:tree.activeElement===node});
 };
 // A selected cell or descendant may need its containing row for identity.
 // Keep traversal at the original selected root, including its text budget.
 if(gridStructure&&!gridPage&&!listbox&&(visibility==='dom'||layoutVisible(root))){
  const cell=root.closest(cellRole),row=cell?.closest(rowRole);
  if(row&&root.closest(gridSelector)===row.closest(gridSelector)&&cell.closest(gridSelector)===row.closest(gridSelector)){
   rememberRow(row,true);
   if(cell!==root)rememberCell(cell,true);
  }
 }
 let node=root;
 while(node){
  if(visited>=maxNodes){truncated=true;endReason='maxNodes';break;}visited++;
  const omitted=skip(node)||(visibility==='css-visible'&&node.nodeType===1&&!rendered(node));
  if(visualInventory&&!omitted&&node.nodeType===1&&visualTag.test(node.localName)&&(!visualTypes||visualTypes.includes(node.localName))){
   const visible=layoutVisible(node);
   if(visibility==='dom'||visible){
    if(visuals.length===visualInventory)visualOmitted=true;
    else visuals.push({tag:node.localName,id:boundedId(node.getAttribute('id')),label:boundedLabel(node.getAttribute('aria-label')??node.getAttribute('title')),box:box(node),layoutVisible:visible,
     ...(node.localName==='canvas'?{backingSize:{width:node.width,height:node.height}}:{})});
   }
  }
  if(visualContentHint&&!omitted&&node.nodeType===1){const tag=node.tagName.toLowerCase();if(Object.hasOwn(visualElements,tag)&&(visibility==='dom'||layoutVisible(node)))visualElements[tag]++;}
  if(frameOwnerHint&&!omitted&&node.nodeType===1&&/^(IFRAME|FRAME)$/.test(node.tagName)){frameOwners++;if(layoutVisible(node))visibleFrameOwners++;}
  if(!omitted&&node.nodeType===3){
   const p=node.parentElement;
   let visible=visibility==='dom'||layoutVisible(p);
   if(visible&&visibility==='css-visible'&&typeof document.createRange==='function'){
    const range=document.createRange();range.selectNodeContents(node);
    visible=Array.from(range.getClientRects()).some(r=>r.width>0&&r.height>0);range.detach?.();
   }
   if(!p?.closest('input,textarea,select,option')&&visible){
    const raw=node.nodeValue;
    const cell=gridStructure?gridCells.get(p?.closest(cellRole)):null;
    const option=listbox?optionElements.get(p?.closest(optionRole)):null;
    if(option&&option.labelSource==='dom-text')for(const ch of raw){
     if(gridChars===maxChars){gridTextOmitted=true;break;}
     option.label+=ch;gridChars++;
    }
    if(gridPage){
     if(cell)for(const ch of raw){if(gridChars===maxChars){gridTextOmitted=true;break;}cell.text+=ch;gridChars++;}
    }else{
     if(textBlocks&&/\S/.test(raw.slice(0,remaining(true)))){
      const owner=blockOwner(p);
      if(previousBlock&&owner!==previousBlock&&!/\s$/.test(textParts.at(-1)??'')&&!/^\s/.test(raw)&&remaining(true)>1)textParts.push(clip('\n',true));
      previousBlock=owner;
     }
     const v=clip(raw,true);
     if(v)textParts.push(v);
     if(cell){cell.text+=v;if(v!==raw)gridTextOmitted=true;}
    }
   }
  }
  if(listbox&&!omitted&&node.nodeType===1&&node.matches(optionRole)&&node.closest('[role="listbox"]')===listOwner&&(visibility==='dom'||layoutVisible(node))&&(!gridPage||pagedEntry())){
   if(optionRows.length>=maxItems)gridOmitted=true;
   else{
    const state=key=>{const value=node.getAttribute(key);return value==='true'?true:value==='false'?false:null;};
    const rawId=node.getAttribute('id'),id=boundedId(rawId),ariaLabel=node.getAttribute('aria-label');
    const activeMatch=!!declaredActive&&rawId===declaredActive;
    const rawLabelRef=node.getAttribute('aria-labelledby');
    let label='';
    if(ariaLabel!==null)for(const ch of ariaLabel){if(gridChars===maxChars){gridTextOmitted=true;break;}label+=ch;gridChars++;}
    const option={id,label,labelSource:ariaLabel===null?'dom-text':'aria-label',
     ...(rawId&&id===null?{idOmitted:true}:{}),labelReference:boundedId(rawLabelRef),
     ...(rawLabelRef?.length>128?{labelReferenceOmitted:true}:{}),
     selected:state('aria-selected'),checked:state('aria-checked'),disabled:state('aria-disabled'),
     active:activeMatch&&(activeReference.state==='ambiguous'||activeReference.state==='id-over-limit')?null:activeMatch&&activeReference.state==='unique'};
    optionRows.push(option);optionElements.set(node,option);
   }
  }
  if(gridStructure&&!listbox&&!omitted&&node.nodeType===1&&(visibility==='dom'||layoutVisible(node))){
   if(!gridPage&&node.matches(gridSelector))rememberGrid(node);
   if(node.matches(rowRole))rememberRow(node);
   else if(node.matches(cellRole))rememberCell(node);
   if(!gridPage)rememberActive(node);
  }
  if(moreRows){endReason='grid-page-boundary';break;}
  if(gridScope&&witnessComplete&&!omitted){
   const fields=node.nodeType===1?[node.localName,...witnessAttributes.map(attr=>node.getAttribute(attr))]:null;
   if(fields?.some(value=>value!==null&&value.length>1024))witnessComplete=false;
   const value=fields?(witnessComplete?JSON.stringify(fields):''):node.nodeType===3?node.nodeValue:'';
   witnessChars+=value.length;
   if(++witnessNodes>4096||witnessChars>100000)witnessComplete=false;
   else prefix=fingerprint(prefix,value);
  }
  if(collectControls&&!omitted&&node.nodeType===1&&(/^(A|INPUT|TEXTAREA|SELECT|BUTTON)$/.test(node.tagName)||node.isContentEditable===true&&node.hasAttribute('contenteditable'))&&(visibility==='dom'||layoutVisible(node))){
   if(items.length>=maxItems){truncated=true;controlsOmitted=true;controlsCountOmitted=true;if(!independentBudgets){endReason='maxItems';break;}}else{
   const o={tag:node.tagName.toLowerCase(),...(node.isContentEditable===true&&node.hasAttribute('contenteditable')?{contentEditable:true}:{})};
   for(const key of ['id','name','type','role','aria-label','href','title']){
    const value=node.getAttribute(key);if(value===null)continue;
    if(key==='aria-label'||key==='title')o[key]=clip(value);
    else controlField(o,key,key==='href'?urlValue(value,document.baseURI||location.href):value);
   }
   if(node.tagName==='A'&&node.href)controlField(o,'resolvedHref',urlValue(node.href));
   if(includeFormValues&&/^(INPUT|TEXTAREA|SELECT)$/.test(node.tagName)&&String(node.getAttribute('type')||'').toLowerCase()!=='password')o.value=clip(node.value);
   items.push(o);}
  }
  // At exact exhaustion, scan within maxNodes until an eligible value actually
  // has to be omitted. Trailing empty, excluded or hidden nodes do not prove loss.
  if(!independentBudgets&&(textOmitted||controlsOmitted)){endReason='maxChars';break;}
  if(!omitted&&node.firstChild){node=node.firstChild;continue;}
  while(node&&node!==root&&!node.nextSibling)node=node.parentNode;
  if(node===root)break;node=node?.nextSibling;
 }
 if(gridPage?.cursor&&!cursorMatched)return {error:endReason==='maxNodes'||!witnessComplete?'grid_continuation_unverified':'grid_continuation_changed'};
 let widget;
 if(widgetState){
  const tree=root.getRootNode();
  const raw=root.getAttribute('aria-controls')??'';
  const refs=raw.length<=4096?[...new Set(raw.trim().split(/\s+/).filter(Boolean))]:[];
  const controls=[];
  for(const id of refs.slice(0,4)){
   const {state,matches,target:element}=findReference(tree,id),displayId=boundedId(id);
   if(state!=='unique'){controls.push({id:displayId,state,matches});continue;}
   if(excludedAncestor(element)){controls.push({id:displayId,state:'excluded'});continue;}
   const value=fieldRuntime({exclude,maxNodes:Math.min(maxNodes,300),maxChars:Math.min(maxChars,512),maxItems:Math.min(maxItems,16),
    includeFormValues:false,collectControls:false,gridStructure:true,listboxOptions:true,activeOptionId:root.getAttribute('aria-activedescendant'),independentBudgets:true,visibility:'css-visible',urlMode:'path'},element,projectPath);
   controls.push({id:displayId,state:value.error?'unavailable':'observed',layoutVisible:layoutVisible(element),box:box(element),
    ...(value.error?{reason:value.error}:{text:value.text,grid:value.grid,options:value.listboxOptions,activeReference:value.listboxActiveReference,coverage:value.coverage})});
  }
  const valueAllowed=includeFormValues&&/^(INPUT|TEXTAREA|SELECT)$/.test(root.tagName)&&root.type!=='password';
  widget={relatesBy:'same-tree aria-controls ID refs',id:boundedId(root.getAttribute('id')),
   expanded:root.getAttribute('aria-expanded')==='true'?true:root.getAttribute('aria-expanded')==='false'?false:null,
   focused:tree.activeElement===root,layoutVisible:layoutVisible(root),controls,refsOmitted:raw.length>4096||refs.length>4,
   ...(valueAllowed?{value:boundedLabel(root.value),valueTruncated:typeof root.value==='string'&&(root.value.length>128||!root.value.isWellFormed())}:{}),
   scope:'Local UI state and bounded declared targets. Does not verify the cause or server effect of a previous action.'};
 }
 let context;
 if(relatedContext){
  let contextNodes=0,contextChars=0,contextTruncated=false;
  const bounded=value=>{let out='';for(const ch of String(value??'')){if(contextChars>=maxContextChars){contextTruncated=true;break;}out+=ch;contextChars++;}return out;};
  const title=root.nodeType===1?root.getAttribute('title'):null;
  const titleText=title===null?null:bounded(title);
  const tree=root.getRootNode?.()??document;
  function collectReferences(rawIds){
   let rawPrefix=rawIds?.slice(0,4096)||'';
   if(rawIds&&rawIds.length>4096){contextTruncated=true;rawPrefix=rawPrefix.replace(/\S+$/, '');}
   const ids=rawPrefix.trim().split(/\s+/).filter(Boolean);
   if(ids.length>32)contextTruncated=true;
   const descriptions=[];
  for(const id of ids.slice(0,32)){
   if(contextNodes>=maxContextNodes||contextChars>=maxContextChars){contextTruncated=true;break;}
   const {state,matches,target:ref}=findReference(tree,id);
   if(state!=='unique'){descriptions.push({id,state,matches,complete:false});continue;}
   let ancestor=ref,blocked=false;
   while(ancestor){if(contextNodes>=maxContextNodes){contextTruncated=true;break;}contextNodes++;if(skip(ancestor)){blocked=true;break;}ancestor=ancestor.parentNode;}
   if(ancestor&&!blocked){descriptions.push({id,state:'ancestor-check-incomplete'});break;}
   if(blocked){descriptions.push({id,state:'excluded'});continue;}
   let n=ref,parts=[],complete=true;
   while(n){
    if(contextNodes>=maxContextNodes){contextTruncated=true;complete=false;break;}contextNodes++;
    const omitted=skip(n);
    if(!omitted&&n.nodeType===3&&!n.parentElement?.closest('input,textarea,select,option')){
     const part=bounded(n.nodeValue);if(part)parts.push(part);
     if(contextTruncated&&contextChars===maxContextChars){complete=false;break;}
    }
    if(!omitted&&n.firstChild){n=n.firstChild;continue;}
    while(n&&n!==ref&&!n.nextSibling)n=n.parentNode;
    if(n===ref)break;n=n?.nextSibling;
   }
   descriptions.push({id,state:'found',text:parts.join(''),complete});
  }
   return descriptions;
  }
  const descriptions=collectReferences(root.getAttribute?.('aria-describedby'));
  const label=root.getAttribute?.('aria-label')??null;
  const declaredLabel=label===null?null:bounded(label);
  const labelledBy=collectReferences(root.getAttribute?.('aria-labelledby'));
  context={relation:'selected root only',title:titleText,descriptions,nameSources:{declaredLabel,labelledBy,browserAccessibleName:'not-observed'},
   coverage:{visited:contextNodes,chars:contextChars,truncated:contextTruncated,maxNodes:maxContextNodes,maxChars:maxContextChars,maxReferences:32,referenceAttributeChars:4096,policy:'Direct same-tree aria-describedby and aria-labelledby ID references, up to 32 per attribute, including outside the selected element and hidden text. Ambiguous references have a match count and no assigned text. Excluded and script/style/template subtrees are skipped. Other trees and child frames are not followed.'}};
 }
 const end=String(performance.timeOrigin);
 if(start!==end)return {error:'document_changed'};
 const visualHint=visualContentHint?{visualContentHint:{counts:visualElements,count:Object.values(visualElements).reduce((a,b)=>a+b,0),complete:endReason==='end-of-scope',scope:'visited selected light DOM under current exclusion and visibility policy only',limits:'Element presence does not establish visible pixels, text poverty, loaded media, application state or full visual coverage. No extra traversal, screenshot or model probe was performed.',nextMethods:[{method:'captureVisual',surface:'library and developer feature'},{method:'visualSourceBundle079',surface:'library and developer feature'},{method:'applicationState',surface:'library and developer feature',reason:'Select a known application/model adapter only when useful.'}]}}:{};
 const sourceIdentity=identity();
 const traversalStop=endReason==='end-of-scope'?null:endReason;
 const domReasons=[...(traversalStop?[traversalStop]:[]),...(textOmitted?['text-char-limit']:[]),
  ...(controlCharsOmitted?['control-char-limit']:[]),...(controlsCountOmitted?['control-item-limit']:[]),...(urlOmitted?['url-projection-limit']:[])];
 const gridReasons=[...(traversalStop&&!moreRows?[traversalStop]:[]),...(gridTextOmitted?['grid-text-limit']:[]),
  ...(gridOmitted?['grid-items-limit']:[]),...(activeItemsOmitted?['active-items-limit']:[]),
  ...(activeReferenceUnresolved||['ambiguous','id-over-limit'].includes(activeReference?.state)?['active-reference-unresolved']:[])];
 const gridTruncated=gridReasons.length>0;
 const grid=gridStructure&&!listbox?{grid:{rows,owners:[...gridOwners.values()],activeItems,
  activeDescendant:!gridTruncated&&activeItems.length===1?activeItems[0].targetId:null,truncated:gridTruncated,
  scope:'Selected light DOM and retained text. Active-item links use DOM ownership or declared ARIA references. Browser accessibility-tree identity and dataset completeness remain unverified.'}}:{};
 const representations={dom:{complete:!truncated&&!moreRows,reason:domReasons[0]??null,...(gridPage?{scope:'Grid page only. General DOM prose omitted.'}:{}),...(domReasons.length>1?{reasons:domReasons}:{})},
  ...(gridStructure?{[listbox?'listbox':'grid']:{complete:!gridTruncated,reasons:gridReasons}}:{})};
 const returned=(listbox?optionRows:rows).length;
 const nextOffset=!gridTruncated&&moreRows&&rowOffset+returned<=100000?rowOffset+returned:null;
 const pagination=gridPage?{gridPage:{offset:rowOffset,returned,visitedRows:rowOrdinal,cellTextChars:gridChars,
  ...(listbox?{representation:'options'}:{}),nextOffset,document:start,hasMore:moreRows||rowOrdinal>rowOffset+returned?true:traversalStop?null:false,
  ...(gridBinding?{nextCursor:nextOffset!==null&&gridScope&&nextPrefix!==null?{offset:nextOffset,document:start,scope:gridScope,prefix:nextPrefix}:null,
   cursorState:gridPage.cursor?'prefix-matched':'initial',cursorCoverage:{root:'structural-address',prefix:'bounded DOM text, element names and listed attributes',attributes:witnessAttributes,
    ...(listbox?{listboxOwner:'aria-activedescendant and reference resolution state'}:{}),liveElementIdentity:'unverified'},...(nextOffset!==null&&(!gridScope||nextPrefix===null)?{cursorUnavailable:'witness-budget'}:{})}:{}),
  ...(gridTruncated?{continuationUnavailable:'incomplete-page',reasons:gridReasons}:moreRows&&nextOffset===null?{continuationUnavailable:'offset-limit'}:{}),
  completeWithinPage:!gridTruncated,scope:listbox?'Ordered DOM options under the selected listbox. Labels are DOM text or aria-label. Only mounted options and local ARIA state are observed.':'Ordered eligible DOM rows within the selected scope and visibility policy. Reuse the same scope/options on continuation. Same-document mutations may change row order. Virtual or server-side rows were not enumerated.'}}:{};
 const inventory=visualInventory?{visualInventory:{items:visuals,complete:!visualOmitted&&!traversalStop,
  reasons:[...(visualOmitted?['item-limit']:[]),...(traversalStop?[traversalStop]:[])],
  scope:'Selected light DOM. CSS viewport boxes and canvas backing dimensions are separate observations. Painted pixels, loaded resources and interaction are unverified.'}}:{};
 return {identity:sourceIdentity,text:textParts.join(''),...grid,...pagination,...inventory,...(listbox?{listboxOptions:optionRows,listboxActiveReference:activeReference}:{}),...(widget?{widget}:{}),items,...(relatedContext?{relatedContext:context}:{}),coverage:{visited,chars,truncated:truncated||gridStructure&&gridTruncated,representations,omissions:['excluded nodes','script/style/template','password values','child frames','shadow roots'],formValues:includeFormValues?'included except passwords':'omitted',endReason,...urlCoverage, ...(independentBudgets?{textChars,controlChars,controlsOmitted,textOmitted,budgetPolicy:'independent text and control character budgets; maxItems bounds controls and each requested grid collection'}:{}),...(textBlocks?{textBoundaries:'Newlines between observed DOM blocks and controls where the text budget permits.'}:{}),textPolicy:visibility==='dom'?'DOM text, including hidden text':'CSS layout-visible approximation including selected-root ancestors and closed details; aria-hidden and inert do not establish visual hiding; viewport intersection, occlusion, opacity, content-visibility:auto and accessibility are not established',...visualHint,...(frameOwnerHint?{frameOwnerHint:{count:frameOwners,layoutVisibleCount:visibleFrameOwners,scope:'visited selected DOM under current exclusion and visibility policy only',complete:endReason==='end-of-scope',nextMethods:[{method:'frameSummary',surface:'library and developer feature'},{method:'targetGraph',surface:'library and developer feature'},{method:'inspectFrames',surface:'library and developer feature'}],limits:'Counts do not bind owners to frames or establish frame content, accessibility, viewport intersection or OOPIF coverage.'}}:{})}};
}

// Serialized into the page. Conservative rendered-text policy, not an accessibility tree.
export function visibleTextPredicate(root,needle){
 // A structured request samples every selected-element assertion synchronously.
 // Playwright's strict Locator.evaluate resolves one current element for this
 // callback; no element handle is retained across polls or assertion reads.
 if(needle&&typeof needle==='object'){
  const request=needle,identity=()=>({url:location.href,document:String(performance.timeOrigin)}),before=identity();
  const connected=()=>root.isConnected!==false&&(!root.ownerDocument||root.ownerDocument===document);
  const changed=()=>{const after=identity();return !connected()||before.url!==after.url||before.document!==after.document||(request.source&&(request.source.url!==after.url||request.source.document!==after.document));};
  if(changed())return {matched:null,incomplete:true,visible:false,reason:'source-changed',identity:before};
  const text=visibleTextPredicate(root,request.text);
  const attribute=request.attribute===undefined?true:root.getAttribute(request.attribute.name)===request.attribute.value;
  const value=request.value===undefined?true:('value' in root?String(root.value):null)===request.value;
  if(changed())return {matched:null,incomplete:true,visible:false,reason:'source-changed',identity:before};
  const matched=text.incomplete?null:(request.text===undefined?text.visible:text.matched)&&attribute&&value;
  const reason=matched!==false?text.reason:!text.visible?'not-visible':request.text!==undefined&&!text.matched?'text-not-matched':!attribute?'attribute-not-matched':'value-not-matched';
  return {...text,matched,...(reason?{reason}:{}),identity:before};
 }
 const parent=n=>n.assignedSlot||n.parentElement||(n.getRootNode?.().host)||null;
 const unhidden=e=>{
  if(!e)return false;
  for(let n=e;n;n=parent(n)){
   if(n.nodeType!==1)continue;
   const style=getComputedStyle(n);
   if(/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(n.tagName)||style.display==='none'||style.contentVisibility==='hidden')return false;
   if(style.display!=='contents'&&typeof n.checkVisibility==='function'&&!n.checkVisibility({contentVisibilityAuto:true,visibilityProperty:false,opacityProperty:false}))return false;
   if(n!==e&&n.tagName==='DETAILS'&&!n.open){let child=e;while(child&&parent(child)!==n)child=parent(child);if(!child||child.tagName!=='SUMMARY'||child!==Array.from(n.children||[]).find(x=>x.tagName==='SUMMARY'))return false;}
  }
  return true;
 };
 if(!unhidden(root))return {matched:false,incomplete:false,visible:false};
 const visibilityOnly=needle===undefined;
 if(visibilityOnly){const r=root.getBoundingClientRect?.(),s=getComputedStyle(root);if(s.display!=='contents'){const visible=s.visibility!=='hidden'&&s.visibility!=='collapse'&&(!r||!!(r.width&&r.height));return {matched:visible,incomplete:false,visible};}needle='';}
 let visited=0,chars=0,tail='',uncertain=false;
 const block=e=>e.nodeType===1&&/^(block|flow-root|flex|grid|table|table-row|table-cell|list-item)/.test(getComputedStyle(e).display);
 // Traverse the rendered open-shadow/slot tree once. Closed roots cannot be
 // inspected here; limits below describe this selected accessible tree only.
 const children=n=>{
  if(n.nodeType===1&&n.shadowRoot)return {first:n.shadowRoot.firstChild,slot:false};
  if(n.nodeType===1&&n.tagName==='SLOT'&&typeof n.assignedNodes==='function'){
   try{const assigned=n.assignedNodes({flatten:true});if(assigned.length)return {assigned};}catch{uncertain=true;}
  }
  return {first:n.firstChild};
 };
 const stack=[{node:root,exit:false}],seen=new Set();
 while(stack.length&&visited<10000&&chars<100000){
  const entry=stack.pop(),node=entry.node;
  if(entry.exit){tail='';continue;}
  if(seen.has(node)){uncertain=true;continue;}seen.add(node);visited++;
  const skip=node.nodeType===1&&!unhidden(node),isBlock=node.nodeType===1&&block(node);
  if(skip||isBlock||node.nodeType===1&&node.tagName==='BR')tail='';
  if(!skip&&node.nodeType===3){
   const style=getComputedStyle(node.assignedSlot||node.parentElement||node.parentNode?.host||root);let rendered=style.visibility!=='hidden'&&style.visibility!=='collapse';
   if(rendered&&style.contentVisibility==='auto'){rendered=false;uncertain=true;}
   if(typeof document.createRange==='function'){const range=document.createRange();range.selectNodeContents(node);rendered=rendered&&Array.from(range.getClientRects()).some(r=>r.width>0&&r.height>0);range.detach?.();}
   if(!rendered)tail='';
   if(rendered){const raw=String(node.nodeValue||''),part=raw.slice(0,100000-chars);chars+=part.length;const sample=tail+part;if(sample.includes(needle))return {matched:true,incomplete:false,visible:true};tail=sample.slice(-Math.min(needle.length,4096));if(part.length<raw.length)return {matched:false,incomplete:true,visible:true};}
  }
  if(!skip){
   if(isBlock)stack.push({node,exit:true});
   const c=children(node);
   const room=Math.max(0,10000-visited-stack.length);
   if(c.assigned){if(c.assigned.length>room)uncertain=true;for(let i=Math.min(c.assigned.length,room)-1;i>=0;i--)stack.push({node:c.assigned[i],exit:false});}
   else {const list=[];for(let n=c.first;n;n=n.nextSibling){if(list.length>=room){uncertain=true;break;}list.push(n);}for(let i=list.length-1;i>=0;i--)stack.push({node:list[i],exit:false});}
  }
 }
 return {matched:false,incomplete:stack.some(x=>!x.exit)||uncertain,visible:!visibilityOnly};
}
