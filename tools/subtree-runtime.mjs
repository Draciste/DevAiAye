import {domReader} from './dom-native057.mjs';
// Serialized into one explicitly selected isolated execution context. No page
// globals, live nodes or shadow semantics are modified by this collector.
export function subtreeRuntime(request, suppliedRoot, createControlEvidence,domView=domReader()) {
 const start=Date.now(),state={visited:0,chars:0,reason:null},roots=[],rootKeys=new Set(),hostIds=new WeakMap();let nextHost=0;
 const clip=(value,n)=>{const s=String(value??'');let end=Math.min(s.length,Math.max(0,n));if(end&&/[\uD800-\uDBFF]/.test(s[end-1])&&/[\uDC00-\uDFFF]/.test(s[end]||''))end--;return s.slice(0,end);};
 const bytes=value=>new TextEncoder().encode(JSON.stringify(value)).length;
 const charLimit=Math.min(request.maxChars,Math.max(0,Math.floor((request.maxBytes-768)/6)));
 const bounded=(value,limit=request.maxFieldChars??4096)=>{const s=String(value??''),budget=charLimit-state.chars,v=clip(s,Math.min(limit,budget));state.chars+=v.length;if(v.length<s.length)state.reason ||= limit<budget?'maxFieldChars':charLimit<request.maxChars?'maxBytes':'maxChars';return v;};
 const tick=()=>{if(state.reason)return false;if(state.visited>=request.maxNodes){state.reason='maxNodes';return false;}if(Date.now()-start>=request.maxMs){state.reason='maxMs';return false;}state.visited++;return true;};
 const attr=(n,key)=>domView(n).getAttribute?.(key)??'';
 // A depth-first iterator stores one continuation per depth, never all nodes.
 // Slots remain source nodes: assigned light-DOM nodes are not walked twice.
 function* walk(root,path=[]) {
  const stack=[{node:root,path}];
  while(stack.length&&tick()){
   const entry=stack.pop(),n=entry.node;
   if(n!==root&&domView(n).nextSibling)stack.push({node:domView(n).nextSibling,path:entry.path});
   if(domView(n).nodeType===1&&/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(domView(n).tagName))continue;
   yield entry;
   if(state.reason)break;
   if(domView(n).firstChild)stack.push({node:domView(n).firstChild,path:entry.path});
   if(request.includeOpenShadow&&domView(n).nodeType===1&&domView(n).shadowRoot){
    if(entry.path.length>=request.maxShadowDepth){state.reason='maxShadowDepth';break;}
    if(!hostIds.has(n))hostIds.set(n,++nextHost);
    const label=clip(String(domView(n).tagName||'element').toLowerCase()+(attr(n,'id')?'#'+attr(n,'id'):''),240)+'@'+hostIds.get(n),p=[...entry.path,label],key=JSON.stringify(p);
    if(!rootKeys.has(key)&&roots.length<request.maxNodes){p[p.length-1]=bounded(label,256);roots.push(p);rootKeys.add(key);}
    stack.push({node:domView(n).shadowRoot,path:p});
   }
  }
 }
 const labelVisible=(child,root)=>{
  for(let n=domView(child).parentElement;n&&n!==root;n=domView(n).assignedSlot??domView(n).parentElement??domView(n).getRootNode?.()?.host){
   if(!tick()||domView(n).hidden||attr(n,'aria-hidden').trim().toLowerCase()==='true')return false;
   if(typeof getComputedStyle==='function'){
    const s=getComputedStyle(n);
    if(s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'||s.display!=='contents'&&(s.contentVisibility==='hidden'||s.opacity!==''&&Number(s.opacity)===0))return false;
   }
  }
  return true;
 };
 const disabledControl=el=>{
  if(domView(el).disabled===true||domView(el).matches?.(':disabled'))return true;
  let aria=null;
  for(let n=el;n;n=domView(n).assignedSlot??domView(n).parentElement??domView(n).getRootNode?.()?.host){
   if(!tick())return null;
   const val=attr(n,'aria-disabled').trim().toLowerCase();
   if(aria===null&&(val==='true'||val==='false'))aria=val==='true';
   if(domView(n).hasAttribute?.('inert'))return true;
  }
  return aria===true;
 };
 const text=(root,path,label=false)=>{let value='';for(const {node:n} of walk(root,path)){if(domView(n).nodeType===3&&(!label||labelVisible(n,root)))value+=bounded(domView(n).nodeValue,Math.max(0,(request.maxFieldChars??4096)-value.length));if(state.reason)break;}return value;};
 // Native HTML associations, including labels outside the selected subtree but
 // within the same source tree. Never infer associations from nearby prose.
 const labelable=n=>/^(BUTTON|INPUT|METER|OUTPUT|PROGRESS|SELECT|TEXTAREA)$/.test(domView(n).tagName);
 const associatedLabels=(n,path)=>{
  const labels=[],coverage={maxLabels:4,returned:0,total:null,truncated:false,endReason:'end',scope:'HTML element.labels in the same source tree; a label may be outside the selected subtree',textPolicy:'Bounded source DOM label text, including hidden content; not a computed accessible name'};
  const out={source:'HTML element.labels',state:'not-applicable',labels,coverage};if(!labelable(n))return out;
  try{
   const list=domView(n).labels;if(list===null)return out;
   if(!list||!Number.isSafeInteger(list.length)||list.length<0)throw Error('HTML label association unavailable');
   out.state='available';coverage.total=list.length;const tree=domView(n).getRootNode?.()||domView(n).ownerDocument;
   for(let i=0;i<Math.min(list.length,coverage.maxLabels);i++){
    if(!tick())break;const label=list[i];
    if(!label||domView(label).tagName!=='LABEL'||label.control!==n||(domView(label).getRootNode?.()||domView(label).ownerDocument)!==tree){state.reason ||= 'associatedLabelSourceMismatch';break;}
    const htmlFor=attr(label,'for'),entry={text:text(label,path),id:bounded(attr(label,'id'),256),htmlFor:bounded(htmlFor,256),association:htmlFor?'for':'wrapping',provenance:'HTMLLabelElement.control equals the inspected element; same source tree'};
    labels.push(entry);if(state.reason)break;
   }
   if(list.length>coverage.maxLabels)state.reason ||= 'maxAssociatedLabels';
  }catch{out.state='unavailable';state.reason ||= 'associatedLabelsUnavailable';}
  coverage.returned=labels.length;coverage.truncated=!!state.reason;coverage.endReason=state.reason||'end';if(coverage.truncated&&out.state!=='unavailable')out.state='partial';return out;
 };
 // Cheap source-label candidates, not the full accessible-name algorithm.
 // Explicit aria-label avoids all ID lookups and descendant text reads. IDREFs
 // stay in this source tree, are not followed recursively, and share budgets.
 const controlLabel=(n,path,associated)=>{
  const explicit=attr(n,'aria-label');
  if(explicit)return {label:bounded(explicit),labelSource:'aria-label'};
  const references=attr(n,'aria-labelledby');
  if(references){
   const ids=bounded(references,256).trim().split(/\s+/).filter(Boolean),tree=domView(n).getRootNode?.()||domView(n).ownerDocument;
   if(!state.reason&&ids.length>4)state.reason='maxLabelRefs';
   let label='';
   if(!state.reason&&typeof tree?.getElementById==='function')for(const id of ids){
    if(!tick())break;const target=tree.getElementById(id);if(!target)continue;
    const part=text(target,path);if(part){if(label)label+=bounded(' ',1);label+=part;}if(state.reason)break;
   }
   if(label||state.reason)return {label,labelSource:'aria-labelledby'};
  }
  if(state.reason)return {label:'',labelSource:'none'};
  if(associated?.labels.some(x=>x.text)){return {label:bounded(associated.labels.map(x=>x.text).filter(Boolean).join(' ')),labelSource:'html-labels'};}
  if(domView(n).tagName==='INPUT'&&['button','submit','reset','image'].includes(domView(n).type)){
   const image=domView(n).type==='image',source=attr(n,image?'alt':'value');
   if(source.trim())return {label:bounded(source),labelSource:image?'alt':'value-attribute'};
  }
  const textControl=['INPUT','TEXTAREA'].includes(domView(n).tagName)||domView(n).isContentEditable||['textbox','searchbox'].includes(attr(n,'role'));
  const domText=textControl?'':text(n,path,true);if(domText||state.reason)return {label:domText,labelSource:'dom-text'};
  const image=domView(n).firstElementChild;
  if(['BUTTON','A'].includes(domView(n).tagName)&&!textControl&&domView(n).childElementCount===1&&domView(image)?.tagName==='IMG'&&
    attr(image,'aria-hidden').trim().toLowerCase()!=='true'&&!domView(image).hidden&&attr(image,'alt').trim()&&tick())
   return {label:bounded(attr(image,'alt')),labelSource:'child-image-alt'};
  const title=attr(n,'title');return title?{label:bounded(title),labelSource:'title'}:{label:'',labelSource:'none'};
 };
 // Point-in-time CSS paths through open source trees; not retained references.
 let shorteningBudget=12;
 const locatorPath=(n,exact=false)=>{
  const parts=[];let node=n,levels=0,pathChars=0;
  while(node&&levels++<=request.maxShadowDepth){
   const tree=domView(node).getRootNode?.();if(!tree)return null;const selectors=[];
   if(exact&&tree.host&&tree.host.shadowRoot!==tree)return null;
   for(let e=node;e&&domView(e).nodeType===1;e=domView(e).parentElement){
    if(!tick())return null;
    if(exact&&!/^[a-zA-Z_][a-zA-Z0-9_-]{0,63}$/.test(domView(e).localName))return null;
    let i=1;for(let prev=domView(e).previousElementSibling;prev;prev=domView(prev).previousElementSibling){if(!tick())return null;if(exact||domView(prev).localName===domView(e).localName)i++;}
    selectors.unshift(CSS.escape(domView(e).localName)+(exact?':nth-child(':':nth-of-type(')+i+')');if(selectors.length>64)return null;
   }
   let selector=selectors.join(' > ');
   // Context hints only. Structural selectorPath evidence must stay rooted.
   if(!exact&&selector.length>512&&typeof domView(tree).querySelectorAll==='function'){
    for(const depth of [1,3,7,15]){
     if(!shorteningBudget||!tick())break;
     const suffix=selectors.slice(-depth).join(' > ');
     if(suffix.length>512)break;
     shorteningBudget--;
     try{
      const matches=domView(tree).querySelectorAll(suffix);
      if(matches.length===1&&matches[0]===node){selector=suffix;break;}
     }catch{break;}
    }
   }
   if(selector.length>(exact?512:2048))return null;
   pathChars+=selector.length;if(exact&&pathChars>2048)return null;
   const part=bounded(selector,exact?512:2048);if(part!==selector)return null;
   parts.unshift(part);if(!tree.host)return parts;node=tree.host;
  }return null;
 };
 const context=n=>{
  let visible=null;
  try{
   const s=getComputedStyle(n),r=domView(n).getBoundingClientRect();
   visible=!domView(n).hidden&&s.display!=='none'&&s.visibility!=='hidden'&&s.visibility!=='collapse'&&r.width>0&&r.height>0;
   if(typeof domView(n).checkVisibility==='function')visible=visible&&domView(n).checkVisibility({checkVisibilityCSS:true,contentVisibilityAuto:true});
   for(let el=n,depth=0;visible&&el;el=domView(el).assignedSlot??domView(el).parentElement??domView(el).getRootNode()?.host){
    if(++depth>256){visible=null;break;}
    const css=getComputedStyle(el);
    if(css.display!=='contents'&&css.opacity==='0')visible=false;
   }
  }catch{visible=null;}
  return {placeholder:bounded(attr(n,'placeholder'),256),inputType:domView(n).tagName==='INPUT'?bounded(domView(n).type||attr(n,'type')||'text',64):null,visible,locatorPath:locatorPath(n),locatorLifetime:'point-in-time; revalidate uniqueness and actionability after DOM changes'};
 };
 const identity=()=>({document:String(performance.timeOrigin),url:location.href});
 // Structural re-reads count direct children from each document/shadow root.
 // A matching path can still represent newly mounted or recycled data.
 function locatePath(parts){
  let scope=document;
  for(const [index,part] of parts.entries()){
   for(const step of part.split(' > ')){
    const match=/^([a-zA-Z_][a-zA-Z0-9_-]{0,63}):nth-child\(([1-9][0-9]{0,5})\)$/.exec(step);
    if(!match)return null;
    let child=domView(scope).firstElementChild;
    for(let i=1;child&&i<Number(match[2]);i++,child=domView(child).nextElementSibling)if(!tick())return null;
    if(!child||!tick()||domView(child).localName!==match[1])return null;
    scope=child;
   }
   if(index===parts.length-1)return scope;
   if(!request.includeOpenShadow||!domView(scope).shadowRoot)return null;
   if(index>=request.maxShadowDepth){state.reason='maxShadowDepth';return null;}
   scope=domView(scope).shadowRoot;
  }
  return null;
 }
 let root=suppliedRoot,lookupVisited=0,lookupPath=[],scopeCount=0;
 const selection=()=>request.scopeMode?{mode:request.scopeMode,matchesObserved:scopeCount,
  countExact:!state.reason&&request.scopeMode!=='first'&&!(request.scopeMode==='unique'&&scopeCount>1),
  ...(request.scopeMode==='first'?{otherMatches:'not-checked'}:{})}:undefined;
 if(root&&domView(root).ownerDocument&&(domView(root).ownerDocument!==document||domView(root).isConnected===false))return {error:domView(root).ownerDocument!==document?'foreign_document':'subtree_detached',rows:[],coverage:{truncated:true,endReason:'foreign_or_detached_document',visited:0,chars:0}};
 if(!root){
  try{
   if(request.selectorPath)root=locatePath(request.selectorPath);
   else if(request.scopeMode==='document'){root=document.body;scopeCount=root?1:0;}
   else if(request.scopeMode==='all')root=document.documentElement;
   else for(const {node:n,path} of walk(document.documentElement)){
    if(domView(n).nodeType!==1||!domView(n).matches(request.selector))continue;
    if(++scopeCount>1){state.reason='scope_ambiguous';root=null;break;}
    root=n;lookupPath=path;
    if(request.scopeMode!=='unique')break;
   }
   if(request.selectorPath&&root)scopeCount=1;
   if(request.scopeMode==='unique'&&state.reason)root=null;
  }
  catch{return {error:'invalid_selector',rows:[],coverage:{truncated:true,endReason:'invalid_selector',visited:state.visited,chars:state.chars}};}
  lookupVisited=state.visited;
 }
 const absent=state.reason==='scope_ambiguous'?'scope_ambiguous':state.reason?'selector_unresolved':'selector_not_found';
 if(request.operation==='locate')return {scopeSelection:selection(),root:root||null,shadowPath:lookupPath,visited:state.visited,chars:state.chars,elapsedMs:Date.now()-start,reason:state.reason,error:root?null:absent};
 const before=identity(),rows=[],controls=[],ids=new Map(),duplicates=[],optionKeys=new Map(),duplicateOptions=[],controlIds=new WeakMap();let nextControl=0;
 const push=(array,item)=>{if(array.length>=request.maxRows){state.reason='maxRows';return false;}if(bytes({rows,controls,duplicates,duplicateOptions,roots,item})>request.maxBytes-768){state.reason='maxBytes';return false;}array.push(item);return true;};
 const field=(row,spec,path,labels,name)=>{
  let found;
  for(const {node:n} of walk(row,path)){if(domView(n).nodeType===1&&(!spec.selector?n===row:domView(n).matches(spec.selector))){found=n;break;}}
  if(!found)return null;
  if(labels&&labelable(found))labels[name]=associatedLabels(found,path);
  if(spec.kind==='text')return text(found,path);
  if(spec.kind==='value')return /^(INPUT|TEXTAREA|SELECT|OPTION)$/.test(domView(found).tagName)?bounded(domView(found).value):null;
  const raw=domView(found).getAttribute(spec.kind==='href'?'href':spec.kind==='datetime'?'datetime':spec.attribute);return raw===null?null:bounded(raw);
 };
 let error=null;
 const evidence=request.operation==='controls'&&request.detail==='evidence'&&createControlEvidence?.({tick,clip,bounded,locatorPath});
 const viewport=evidence?evidence.viewport():null;
 const region=request.viewportRegion;
 const intersectsRegion=node=>{
  const box=domView(node).getBoundingClientRect();
  return box.width>0&&box.height>0&&box.right>region.x&&box.bottom>region.y&&
   box.left<Math.min(viewport.width,region.x+region.width)&&box.top<Math.min(viewport.height,region.y+region.height)&&
   region.x<viewport.width&&region.y<viewport.height;
 };
 if(!root)error=absent;
 else try{
  if(request.operation==='controls'){
   if(evidence&&request.controlSelector)domView(root).matches(request.controlSelector);
   const included=request.scopeMode==='all'?new WeakSet():null;
   for(const {node:n,path} of walk(root)){
    if(domView(n).nodeType!==1)continue;
    if(included){
     const match=domView(n).matches(request.selector);
     if(match)scopeCount++;
     if(!match&&!included.has(domView(n).parentElement??domView(n).getRootNode()?.host))continue;
     included.add(n);
    }
    if(evidence){
     const basis=evidence.classify(n,request.includeFormFields,request.includeVisualCandidates);
     if(!basis||request.controlSelector&&!domView(n).matches(request.controlSelector)||region&&!intersectsRegion(n))continue;
     if(controls.length>=request.maxRows){state.reason='maxRows';break;}
     const associated=request.includeAssociatedLabels?associatedLabels(n,path):null;
     const candidate=evidence.read(n,basis,associated);
     if((region||request.visibleOnly)&&!candidate.state.visible)continue;
     if(associated)candidate.associatedLabels=associated;
     if(!push(controls,candidate)||state.reason)break;
     continue;
    }
    // Duplicate IDs are scoped by source shadow tree; equal IDs in different
    // roots are valid and must not be called duplicate HTML IDs.
    const id=attr(n,'id');if(id.length>256){state.reason='maxFieldChars';break;}const idKey=JSON.stringify([path,id]);
    if(id){if(ids.has(idKey)){if(!ids.get(idKey)){push(duplicates,{id:bounded(id,256),shadowPath:path});ids.set(idKey,true);}}else ids.set(idKey,false);}
    const role=attr(n,'role'),tag=domView(n).tagName;
    if(!['SELECT','OPTION','BUTTON','A'].includes(tag)&&!['combobox','listbox','option','button'].includes(role)&&!(request.includeFormFields&&(['INPUT','TEXTAREA'].includes(tag)||['textbox','searchbox','checkbox','radio','switch','slider','spinbutton'].includes(role)||domView(n).isContentEditable)))continue;
    const associated=request.includeAssociatedLabels?associatedLabels(n,path):null;
    const {label,labelSource}=controlLabel(n,path,associated),expanded=attr(n,'aria-expanded'),candidate={tag:bounded(tag.toLowerCase(),128),role:bounded(role,64),id:bounded(id,256),label,labelSource,shadowPath:path,
     disabled:disabledControl(n),selected:n.selected===true||attr(n,'aria-selected')==='true',expanded:expanded==='true'?true:expanded==='false'?false:null,
     controls:bounded(attr(n,'aria-controls'),256),value:/^(SELECT|OPTION)$/.test(tag)?bounded(domView(n).value):attr(n,'aria-valuenow')?bounded(attr(n,'aria-valuenow')):null,
     sourceKey:bounded(attr(n,'data-id')||attr(n,'data-key')||(tag==='OPTION'?attr(n,'value'):'')||id,256),
     pageSizeCandidate:/page.?size|per.?page|rows.?per|počet|str[aá]nk/i.test([id,clip(attr(n,'name'),256),label].join(' ')),
     nextCandidate:/\b(next|další|dalsi)\b/i.test(label)||attr(n,'rel')==='next',loadMoreCandidate:/load.?more|show.?more|načíst.?další|zobrazit.?další/i.test(label)};
    if(associated)candidate.associatedLabels=associated;
    if(request.includeContext)candidate.context=context(n);
    if(tag==='OPTION'||role==='option'){
     let owner=domView(n).parentElement;
     while(owner&&tick()){if(domView(owner).tagName==='SELECT'||['listbox','combobox'].includes(attr(owner,'role')))break;owner=domView(owner).parentElement;}
     if(owner){if(!controlIds.has(owner))controlIds.set(owner,++nextControl);candidate.ownerOrdinal=controlIds.get(owner);const k=JSON.stringify([candidate.ownerOrdinal,candidate.sourceKey||candidate.label]);if(optionKeys.has(k)&&!optionKeys.get(k)){push(duplicateOptions,{ownerOrdinal:candidate.ownerOrdinal,key:candidate.sourceKey||candidate.label,shadowPath:path});optionKeys.set(k,true);}else if(!optionKeys.has(k))optionKeys.set(k,false);}
    }
    if(!push(controls,candidate)||state.reason)break;
   }
   if(included&&!scopeCount&&!state.reason)error='selector_not_found';
  }else if(!request.rowSelector){
   const row={},labels=request.includeAssociatedLabels?{}:null;if(Object.keys(request.fields||{}).length){for(const [name,spec] of Object.entries(request.fields)){if(state.reason)break;row[name]=field(root,spec,[],labels,name);}if(request.stableKey)row._key=row[request.stableKey]??null;}
   else row.text=text(root,[]);
   if(labels){if(labelable(root))labels.$row=associatedLabels(root,[]);row._associatedLabels=labels;}
   row._shadowPath=[];push(rows,row);
  }
  else for(const {node:n,path} of walk(root)){
   if(domView(n).nodeType!==1||!domView(n).matches(request.rowSelector))continue;
   if(rows.length>=request.maxRows){state.reason='maxRows';break;}
   const row={},labels=request.includeAssociatedLabels?{}:null;for(const [name,spec] of Object.entries(request.fields)){if(state.reason)break;row[name]=field(n,spec,path,labels,name);}
   if(labels){if(labelable(n))labels.$row=associatedLabels(n,path);row._associatedLabels=labels;}
   row._shadowPath=path;if(request.stableKey)row._key=row[request.stableKey]??null;
   if(!push(rows,row)||state.reason)break;
  }
 }catch{error='invalid_selector_or_collection_failed';state.reason ||= error;}
 const after=identity();
 // URLs are compared in the source but not copied into the bounded data result.
 // The host already has the exact private identity from its guarded frame read.
 const expected=request.expectedIdentity;
 const data=evidence?{controls,viewport}:request.operation==='controls'?{controls,duplicateIds:duplicates,duplicateOptions,currentPageSize:controls.filter(c=>c.pageSizeCandidate).map(c=>({id:c.id,value:c.value,label:c.label,shadowPath:c.shadowPath,basis:'Observed named control; page-size meaning is a candidate, not verified application state'}))}:{rows};
 const out={identity:before.document,identityAfter:after.document,urlStable:before.url===after.url,expectedIdentityMatched:!expected||before.document===expected.document&&after.document===expected.document&&before.url===expected.url&&after.url===expected.url,...(error?{error}:{}),...data,shadowRoots:roots,
  coverage:{...(!suppliedRoot||request.scopeMode==='all'?{scopeSelection:selection()}:{}),visited:state.visited,lookupVisited,chars:state.chars,elapsedMs:Date.now()-start,truncated:!!state.reason||!!error,endReason:state.reason||error||'end',total:null,atomic:false,encodedBytes:0,
   textPolicy:'Source DOM text, including hidden content; slots are not expanded into a composed/rendered tree.',...(request.operation==='controls'?{labelPolicy:request.includeAssociatedLabels?'Source candidates: aria-label, at most 4 same-tree aria-labelledby IDREFs, optional bounded native HTML element.labels, button value or image alt, DOM text, sole child image alt, then title. Associated-label metadata is independently inspected even with explicit ARIA labels; not computed accessible names.':'Source candidates: aria-label, then at most 4 same-tree aria-labelledby IDREFs (256 chars, no recursion), then button value or image alt, DOM text, sole child image alt, then title. Not computed accessible names; explicit aria-label skips ID lookups and descendant text.',expandedPolicy:'true/false parsed booleans; null means absent or unknown. Raw aria-expanded is not returned.',...(request.includeContext?{contextPolicy:'Optional source placeholder/type, approximate CSS visibility and structural shadow locator path; not computed accessible name, occlusion or retained element identity'}:{}),controlScope:request.includeFormFields?'Navigation/select candidates plus form fields; source DOM, including hidden fields; input/textarea values omitted; aria-valuenow may be returned':'Navigation/select candidates only; form fields excluded unless includeFormFields is true'}:{}),...(request.includeAssociatedLabels?{associatedLabels:{requested:true,maxLabelsPerControl:4,scope:'Native HTML element.labels/control in the same source tree, possibly outside the selected subtree; all reads share node/char/time/byte budgets',extraction:'Row _associatedLabels maps projected field names and $row for directly labelable row/root elements; field and text values are unchanged'}}:{}),omissions:['child-frame documents','unobserved virtual rows','nested closed shadow roots'],openShadow:request.includeOpenShadow?'bounded':'excluded'}};
 if(evidence){
  delete out.coverage.labelPolicy;delete out.coverage.contextPolicy;
  out.coverage.controlScope='Native controls, declared interactive roles, inline onclick or nonnegative tabindex candidates, and canvas surfaces within the selected source tree.';
  if(request.includeVisualCandidates)out.coverage.controlScope+=' Also includes heuristic CSS pointer candidates and labelled icon surfaces. Their function is unverified.';
  if(request.visibleOnly)out.coverage.controlScope+=' Layout-hidden candidates omitted. A visible box can still be outside the viewport or covered.';
  if(region)out.coverage.viewportRegion={...region,coordinateSystem:'selected-frame viewport CSS pixels',
   policy:'Only layout-visible candidate boxes intersecting this region and the viewport. DOM and style evidence only; no pixel interpretation.'};
  out.coverage.labelPolicy='Bounded DOM and attribute sources. ID references use first same-tree ID matches. Different source hints can complement or contradict one another. Browser AX names and functions are unverified.';
  out.coverage.evidencePolicy='Box and center hit sample use selected-frame viewport CSS pixels. Recheck current scope, identity, hit and actionability before input.';
 }
 if(before.document!==after.document||before.url!==after.url){out.rows=[];out.controls=[];out.error='document_changed';out.coverage.truncated=true;out.coverage.endReason='document_changed';}
 const updateClues=()=>{
  if(!evidence)return;
  const names=new Map();
  for(const c of controls)if(c.label&&!c.labelPartial)names.set(c.label,(names.get(c.label)||0)+1);
  for(const c of controls){
   const ambiguity=[];
   if(!c.label)ambiguity.push(c.labelPartial?'label-unresolved':'unnamed');
   else if(c.labelPartial)ambiguity.push('label-incomplete');
   if(c.duplicateLabelReference)ambiguity.push('duplicate-label-reference');
   const hints=(c.visualEvidence?.hints??[]).filter(v=>['child-aria-label','child-image-alt','svg-title'].includes(v.source));
   if(new Set([c.label,c.title?.text,c.alternateText?.text,...hints.map(v=>v.text)].filter(Boolean)).size>1)
    ambiguity.push('different-name-hints');
   if(c.label&&!c.labelPartial&&/^[\p{P}\p{S}\p{M}\s]+$/u.test(c.label))ambiguity.push('symbol-only');
   if(/\[object Object\]|^(undefined|null|NaN)$/i.test(c.label))ambiguity.push('placeholder-like');
   if(!c.labelPartial&&(names.get(c.label)||0)>1)ambiguity.push('repeated-returned-label');
   if(ambiguity.length)c.ambiguity=ambiguity;
   else delete c.ambiguity;
  }
 };
 const size=()=>{updateClues();let previous=-1;while(previous!==out.coverage.encodedBytes){previous=out.coverage.encodedBytes;out.coverage.encodedBytes=bytes(out);}return out.coverage.encodedBytes;};
 while(size()>request.maxBytes&&(rows.length||controls.length||duplicates.length||duplicateOptions.length||roots.length||out.currentPageSize?.length)){(out.currentPageSize?.length?out.currentPageSize:roots.length?roots:duplicateOptions.length?duplicateOptions:duplicates.length?duplicates:controls.length?controls:rows).pop();out.coverage.truncated=true;out.coverage.endReason='maxBytes';}
 size();return out;
}

// Main-document frame-owner evidence is intentionally separate from the CDP
// frame tree. An iframe element can exist without its target being exposed.
export function frameOwnersRuntime(request,domView=domReader()) {
 const started=Date.now(),owners=[],before={document:String(performance.timeOrigin),url:location.href};let visited=0,chars=0,reason=null;
 const bytes=value=>new TextEncoder().encode(JSON.stringify(value)).length;
 const cap=Math.min(request.maxChars,Math.max(0,Math.floor((request.maxBytes-1024)/6)));
 const take=value=>{const s=String(value??''),available=Math.min(1024,cap-chars);let end=Math.min(s.length,Math.max(0,available));if(end&&/[\uD800-\uDBFF]/.test(s[end-1])&&/[\uDC00-\uDFFF]/.test(s[end]||''))end--;const v=s.slice(0,end);chars+=v.length;if(v.length<s.length)reason ||= available<1024?'maxCharsOrBytes':'maxFieldChars';return v;};
 const root=document.documentElement;let n=root;
 while(n&&!reason){
  if(visited>=request.maxNodes){reason='maxNodes';break;}
  if(Date.now()-started>=request.maxMs){reason='maxMs';break;}
  visited++;
  if(domView(n).nodeType===1&&/^(IFRAME|FRAME)$/.test(domView(n).tagName)){
   if(owners.length>=request.maxOwners){reason='maxOwners';break;}
   const src=domView(n).getAttribute('src')??'',srcdoc=domView(n).getAttribute('srcdoc')!==null;let resolvedSrc=null;
   try{resolvedSrc=srcdoc?'about:srcdoc':new URL(src||'about:blank',document.baseURI||location.href).href;}catch{}
   const owner={sourceIndex:owners.length,tag:domView(n).tagName.toLowerCase(),src:take(src),resolvedSrc:resolvedSrc===null?null:take(resolvedSrc),name:take(domView(n).getAttribute('name')),id:take(domView(n).getAttribute('id')),srcdoc,urlComplete:!reason};
   if(request.includeGeometry&&typeof domView(n).getBoundingClientRect==='function'){
    const box=domView(n).getBoundingClientRect();owner.geometry={x:box.x,y:box.y,width:box.width,height:box.height};
   }
   if(bytes({owners:[...owners,owner]})>request.maxBytes-1024){reason='maxBytes';break;}
   owners.push(owner);
  }
  // No contentDocument read: this walks source owner nodes only, including
  // nonrendered owners, without entering or flattening frame documents.
  if(domView(n).firstChild)n=domView(n).firstChild;
  else{while(n&&n!==root&&!domView(n).nextSibling)n=domView(n).parentNode;n=n&&n!==root?domView(n).nextSibling:null;}
 }
 const after={document:String(performance.timeOrigin),url:location.href},expected=request.expectedIdentity;
 const out={identity:before.document,identityAfter:after.document,urlStable:before.url===after.url,expectedIdentityMatched:!expected||before.document===expected.document&&after.document===expected.document&&before.url===expected.url&&after.url===expected.url,owners,
  coverage:{visited,chars,truncated:!!reason,endReason:reason||'end',total:null,encodedBytes:0,basis:'Bounded frame/iframe owner elements in the main document source DOM',omissions:['shadow-root owner elements','child-frame owner elements','targets absent from the exposed CDP frame tree']}};
 const size=()=>{let prior=-1;while(prior!==out.coverage.encodedBytes){prior=out.coverage.encodedBytes;out.coverage.encodedBytes=bytes(out);}return out.coverage.encodedBytes;};
 while(size()>request.maxBytes&&owners.length){owners.pop();out.coverage.truncated=true;out.coverage.endReason='maxBytes';}size();return out;
}
