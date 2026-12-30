import {domReader,withDOMReader} from './dom-native057.mjs';
import {checkFieldValueSource,guardProviderSource} from './field-value.mjs';
import {scriptValue} from './script-data.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
import {domNative057} from './dom-native057.mjs';
import {unambiguousOption,select057,selectBySchema057,selectValueSchema057,selectReceiptCode057} from './browser-select057.mjs';
import {randomUUID} from 'node:crypto';
import {actionRecovery076} from './feedback076.mjs';
import {runTargetRead} from './browser-read-failure.mjs';

// Held by a JSHandle for one action. Child moves and transient key changes
// are sticky even if the original DOM is restored before the postcheck.
function watchRecordBinding(node,binding,domView=domReader()){
 const row=Element.prototype.closest.call(node,binding.ancestor),route=location.href;
 const matches=()=>domView(node).isConnected&&domView(node).ownerDocument===document&&location.href===route&&row!==null&&
  Element.prototype.closest.call(node,binding.ancestor)===row&&
  Element.prototype.getAttribute.call(row,binding.attribute)===binding.value;
 if(!matches())return null;
 const chain=new Set();
 let changed=false,closed=false;
 const inspect=records=>{
  for(const record of records){
   if(record.type==='attributes'&&record.oldValue!==binding.value)changed=true;
   if(record.type==='childList')for(const removed of record.removedNodes)if(chain.has(removed))changed=true;
  }
 };
 const observer=new MutationObserver(inspect);
 observer.observe(row,{attributes:true,attributeFilter:[binding.attribute,binding.attribute.toLowerCase()],attributeOldValue:true});
 for(let part=node;part;part=domView(part).parentNode||part.host){
  chain.add(part);
  if(domView(part).parentNode)observer.observe(domView(part).parentNode,domView(part).parentNode===row?
    {childList:true,attributes:true,attributeFilter:[binding.attribute,binding.attribute.toLowerCase()],attributeOldValue:true}:{childList:true});
 }
 function close(){closed=true;observer.disconnect();clearTimeout(timer);}
 const timer=setTimeout(close,binding.lifetime);
 return {close,check(){
  inspect(observer.takeRecords());
  if(!matches())changed=true;
  return !closed&&!changed;
 }};
}

// Point-in-time evidence from the original element after a failed command.
export function semanticActionSample(element) {
 if(!element.isConnected||element.ownerDocument!==document)return {reason:'detached-or-different-document'};
 const box=element.getBoundingClientRect(),style=getComputedStyle(element);
 const visible=box.width>0&&box.height>0&&style.visibility!=='hidden'&&style.visibility!=='collapse'&&style.display!=='none';
 const enabled=!element.matches(':disabled')&&!element.closest('[aria-disabled="true"],[inert]');
 const x=box.left+box.width/2,y=box.top+box.height/2;
 const inViewport=x>=0&&y>=0&&x<innerWidth&&y<innerHeight;
 const root=element.getRootNode();
 const hit=visible&&inViewport?root.elementFromPoint?.(x,y):null;
 const centerHit=hit?element===hit||element.contains(hit):null;
 const reason=!visible?'no-visible-box':!enabled?'disabled-or-inert':!inViewport?'center-outside-viewport':centerHit===false?'other-element-at-center':'no-blocker-in-sample';
 return {reason,visible,enabled,inViewport,centerHit,documentFocused:document.hasFocus(),width:box.width,height:box.height};
}

function validateSemanticOptions065(value,schema){
 if(value&&typeof value==='object'){
  for(const key of ['maxItems','scopeMode']){
   const rule=schema.properties[key];
   if(!rule||!Object.hasOwn(value,key))continue;
   if(key==='maxItems'?int(value[key],1,100):['subtree','form-associated'].includes(value[key]))continue;
   const next=key==='maxItems'?'Use an integer from 1 to 100.':'Use subtree or form-associated with a DOM CSS selector. unique, first and all belong to controlCandidates.';
   throw Object.assign(Error('Invalid semantic controls options. '+key+': '+next),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false,
    diagnostic:{kind:'semantic-input',field:key,phase:'input',reason:'invalid-option',next}});
  }
 }
 if(value===undefined)return;if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!Object.hasOwn(schema.properties,k)))throw Object.assign(Error('Unknown semantic option; use the exact schema (selector scopes content; scope is not supported)'),{code:'INVALID_ARGUMENT'});}
// Point-in-time main-document DOM inspection. No claim of accessibility-tree completeness.
export function semanticRuntime(p,access){
 access??=domNative057();
 const {prop,attr,has,matches,boxOf,check,query,tree,formElements,formOwner,contains,referencedName}=access;
 // UTF-16 character budgets must not return half of a supplementary character.
 const prefix=(v,limit)=>{let end=Math.min(v.length,limit);if(end>0&&end<v.length&&/[\uD800-\uDBFF]/.test(v[end-1])&&/[\uDC00-\uDFFF]/.test(v[end]))end--;return v.slice(0,end);};
 const clip=v=>v==null?null:prefix(String(v),p.maxValueChars);
 const identity={url:location.href,document:String(performance.timeOrigin)};
 const fail=(code,message,scopeMatches)=>{const e=Error(message);e.code=code;if(scopeMatches!==undefined)e.scopeMatches=scopeMatches;throw e;};
 const parent=n=>prop(n,'assignedSlot')||prop(n,'parentElement')||access.rootOf(n)?.host||null;
 const disabled=e=>{
  if(matches(e,':disabled'))return true;
  for(let n=e;n;n=parent(n)){
   const v=attr(n,'aria-disabled')?.trim().toLowerCase();
   if(v==='true'||v==='false')return v==='true';
  }
  return false;
 };
 const explicitlyInert=node=>{
  for(let n=node,depth=0;n&&depth<64;n=parent(n),depth++){
   if(has(n,'inert'))return true;
   if(matches(n,':modal'))return false;
  }
  return false;
 };
 const visible=e=>{const state=getComputedStyle(e);if(state.visibility==='hidden'||state.visibility==='collapse')return false;for(let n=e;n;n=parent(n)){const s=getComputedStyle(n);if(s.display==='none'||s.contentVisibility==='hidden')return false;if(s.display!=='contents'&&!check(n))return false;if(n!==e&&prop(n,'tagName')==='DETAILS'&&!n.open){let child=e;while(child&&parent(child)!==n)child=parent(child);if(!child||child!==Array.from(prop(n,'children')).find(x=>prop(x,'tagName')==='SUMMARY'))return false;}}return true;};
 const path=e=>{const parts=[];for(let n=e;n;n=prop(n,'parentElement')){if(parts.length>=64)return null;let i=1;for(let x=prop(n,'previousElementSibling');x;x=prop(x,'previousElementSibling'))if(prop(x,'localName')===prop(n,'localName'))i++;parts.push(CSS.escape(prop(n,'localName'))+':nth-of-type('+i+')');}return parts.reverse().join(' > ');};
 const key='__devAiAyeSemantic010',slot=Object.getOwnPropertyDescriptor(globalThis,key);let reg;if(!slot){reg={refs:new Map(),cursors:new Map()};Object.defineProperty(globalThis,key,{value:reg,configurable:true,writable:true});}else {reg=slot.value;if(!reg||typeof reg!=='object'||!Object.hasOwn(reg,'refs')||!Object.hasOwn(reg,'cursors')||!(Object.getOwnPropertyDescriptor(reg,'refs')?.value instanceof Map)||!(Object.getOwnPropertyDescriptor(reg,'cursors')?.value instanceof Map))fail('SEMANTIC_REGISTRY_COLLISION','Semantic registry slot is occupied or invalid');}const now=Date.now();
 // A monotonic suffix prevents reuse even after expiry or eviction in this document.
 reg.tokenPrefix??=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('');reg.tokenCounter??=0n;
 const token=()=>{if(reg.tokenCounter>=0xffffffffffffffffn)fail('SEMANTIC_TOKEN_EXHAUSTED','Semantic reference counter exhausted');return reg.tokenPrefix+(++reg.tokenCounter).toString(16).padStart(16,'0');};
 const removeCursor=id=>{const c=reg.cursors.get(id);if(c){clearTimeout(c.timer);c.observer.disconnect();c.el.removeEventListener('input',c.changed);c.el.removeEventListener('change',c.changed);reg.cursors.delete(id);}};
 for(const [id,v] of reg.refs)if(v.expires<=now||!prop(v.el,'isConnected')||prop(v.el,'ownerDocument')!==document)reg.refs.delete(id);
 for(const [id,v] of reg.cursors)if(v.expires<=now||!prop(v.el,'isConnected'))removeCursor(id);
 // Registry is bounded at 500 entries. Reusing an entry does not extend its
 // lifetime or move it in the eviction order; identity is not record identity.
 const addRef=e=>{for(const [id,v] of reg.refs)if(v.el===e)return id;while(reg.refs.size>=500)reg.refs.delete(reg.refs.keys().next().value);const reference=token();reg.refs.set(reference,{el:e,expires:now+300000});return reference;};
 if(p.resolve){const r=reg.refs.get(p.reference);if(!r||!prop(r.el,'isConnected')||prop(r.el,'ownerDocument')!==document)fail('SEMANTIC_REFERENCE_STALE','Semantic reference unavailable, expired, or from another document');return {kind:'semantic-reference',identity,reference:p.reference,selector:path(r.el),visible:visible(r.el),expiresAt:r.expires,coverage:{selector:'Current point-in-time path up to 64 ancestors; revalidate after DOM changes',visibility:'CSS visibility and skipped contents; not occlusion or viewport'}};}
 let unique;
 try{unique=query(document,p.selector);}
 catch(error){if(error?.name==='SyntaxError')fail('SEMANTIC_SELECTOR_INVALID','DOM CSS selector required');throw error;}
 if(unique.length!==1)fail('SEMANTIC_SCOPE','Selector must identify exactly one element',unique.length);const root=unique[0];
 const associated=p.scopeMode==='form-associated';if(associated&&prop(root,'tagName')!=='FORM')fail('SEMANTIC_SCOPE','Form-associated mode requires a FORM scope');
 let collection=null,association=null;if(prop(root,'tagName')==='FORM'&&formElements){collection=formElements(root);if(!collection){if(associated)fail('SEMANTIC_SCOPE','Native form collection unavailable');}else{const total=collection.length;let external=0,inspected=0;for(;inspected<Math.min(total,p.scanLimit);inspected++){const node=collection[inspected];if(node&&!contains(root,node))external++;}association={associatedCount:total,externalCount:external,externalCountExact:inspected===total,inspected};}}
 const detail=(e,legacy)=>{const d=p.selectorDetail??legacy;if(d==='full')return {selector:path(e)};if(d==='hints'){const data=[];let n=0;for(const a of prop(e,'attributes')||[]){if(n++>=64||data.length>=3)break;if(a.name.startsWith('data-'))data.push({name:clip(a.name),value:clip(a.value)});}return {selectorHints:{id:clip(attr(e,'id')),name:clip(attr(e,'name')),data}};}return {};};
 const source=()=>{if(!associated){const walker=tree(document,root);return {first:root,next:e=>{if(prop(e,'tagName')==='SELECT'&&(p.formSummary||p.mode==='interactive')){let next=walker.nextSibling();while(!next&&walker.currentNode!==root){walker.parentNode();next=walker.nextSibling();}return next;}return walker.nextNode();}};}let index=0;const next=()=>index<collection.length?collection[index++]:null;return {first:next(),next};};
 if(p.formSummary){
  const rows=[],src=source();let e=src.first,scanned=0,truncated=false;
  while(e){if(scanned>=p.scanLimit){truncated=true;break;}scanned++;
   if(['INPUT','TEXTAREA','SELECT','BUTTON'].includes(prop(e,'tagName'))&&(!associated||formOwner(e)===root)){
    if(rows.length>=p.maxItems){truncated=true;break;}
    const type=prop(e,'tagName')==='INPUT'?e.type:prop(e,'tagName').toLowerCase(),secret=type==='password'||type==='file',permitted=!secret&&p.valueSelectors.some(sel=>matches(e,sel));
    const item={reference:addRef(e),...detail(e,'full'),tag:prop(e,'tagName').toLowerCase(),type,name:clip(attr(e,'name')),placeholder:clip(attr(e,'placeholder')),disabled:disabled(e),inertAncestor:explicitlyInert(e),checked:['checkbox','radio'].includes(type)?!!e.checked:null};
    if(prop(e,'tagName')==='SELECT'){const selected=e.selectedOptions;item.optionsCount=e.options.length;item.selectedCount=selected.length;item.selected=Array.from({length:Math.min(10,selected.length)},(_,i)=>{const o=selected[i];return {index:o.index,...(permitted?{label:clip(o.label),value:clip(o.value)}:{})};});item.selectedTruncated=selected.length>10;}
    else if(!secret&&['INPUT','TEXTAREA'].includes(prop(e,'tagName'))){item.valueLength=String(e.value??'').length;if(permitted){item.value=clip(e.value);item.valueTruncated=String(e.value??'').length>p.maxValueChars;}}
    if(p.includeGeometry){const rect=boxOf(e);item.geometry={x:rect.x,y:rect.y,width:rect.width,height:rect.height};item.visible=visible(e);}
    if(p.includeLabels)item.labels=Array.from(['INPUT','TEXTAREA','SELECT','BUTTON','OUTPUT','METER','PROGRESS'].includes(prop(e,'tagName'))?e.labels||[]:[]).slice(0,10).map(label=>({...detail(label,'full'),text:clip(label.textContent)}));
    if(secret)item.passwordValueOmitted=true;rows.push(item);
   }
   e=src.next(e);
  }
  return {kind:'form-summary',identity,controls:rows,...(association?{formAssociation:association}:{}),coverage:{scanned,truncated,scope:associated?'Native form-associated input (except type=image), textarea, select and button controls; no shadow roots or child frames':'Selected main-document subtree; native fields including hidden fields; no shadow roots or child frames',values:'Non-password input and textarea value lengths are included; values and selected labels only for matching valueSelectors. Checkbox and radio checked state and select indices are included; password values and lengths are omitted',selection:'At most 10 selected option indices; labels and values require matching valueSelectors; semanticOptions provides paged options',...(p.includeGeometry?{geometry:'Viewport CSS pixels and CSS visibility; visibility does not establish viewport intersection or occlusion'}:{}),...(p.includeLabels?{labels:'Up to 10 associated native labels; text bounded, may contain page content; not computed accessible names'}:{}),fieldStringsTruncatedTo:p.maxValueChars,selector:p.selectorDetail==='hints'?'Bounded id, name and data hints; not unique selectors':p.selectorDetail==='none'?'Selector details omitted':'Point-in-time CSS path; semantic references expire or are evicted'}};
 }
 if(p.options){const e=root;if(prop(e,'tagName')!=='SELECT'){
   const role=attr(e,'role')?.trim().split(/\s+/)[0];
   return {kind:'semantic-runtime-error',code:'SEMANTIC_OPTIONS_UNSUPPORTED',
    observedRole:role&&/^[a-z-]{1,32}$/.test(role)?role:null};
  }if(!visible(e))fail('SEMANTIC_HIDDEN','Select is hidden');let sourcePosition=0,matchedPosition=0,offset=p.offset;
  const selectDisabled=disabled(e)||explicitlyInert(e);
  if(p.cursor){const c=reg.cursors.get(p.cursor);if(!c||c.el!==e||c.query!==p.query||c.selector!==p.selector||c.observer.takeRecords().length||c.dirty||c.selectDisabled!==selectDisabled||c.length!==e.options.length||c.selectedIndex!==e.selectedIndex){if(c)removeCursor(p.cursor);return {kind:'semantic-runtime-error',code:'SEMANTIC_CURSOR_STALE',reason:!c?'expired-or-consumed':c.el!==e?'different-select':c.query!==p.query||c.selector!==p.selector?'query-changed':'source-changed'};}sourcePosition=c.sourcePosition;matchedPosition=c.matchedPosition;offset=c.offset;removeCursor(p.cursor);}
  const start=sourcePosition,rows=[],q=p.query.toLocaleLowerCase(),total=e.options.length;let scanned=0;
  while(sourcePosition<total&&scanned<p.scanLimit&&rows.length<p.limit){const o=e.options[sourcePosition++];scanned++;const label=o.label,value=o.value;if(q&&!label.toLocaleLowerCase().includes(q)&&!value.toLocaleLowerCase().includes(q))continue;const position=matchedPosition++;if(position>=offset)rows.push({index:o.index,label:clip(label),value:clip(value),selected:o.selected,disabled:selectDisabled||disabled(o)||explicitlyInert(o)||!!o.parentElement?.disabled,hidden:!!(o.hidden||o.parentElement?.hidden)});}
  const more=sourcePosition<total;let nextCursor=null;
  if(more){while(reg.cursors.size>=100)removeCursor(reg.cursors.keys().next().value);const c={el:e,selectDisabled,selector:p.selector,query:p.query,offset,sourcePosition,matchedPosition,length:total,selectedIndex:e.selectedIndex,expires:now+300000,dirty:false};c.changed=()=>{c.dirty=true;};c.observer=new MutationObserver(c.changed);c.observer.observe(e,{subtree:true,childList:true,characterData:true,attributes:true});e.addEventListener('input',c.changed);e.addEventListener('change',c.changed);nextCursor=token();reg.cursors.set(nextCursor,c);const cursorId=nextCursor;c.timer=setTimeout(()=>{if(reg.cursors.get(cursorId)===c)removeCursor(cursorId);},300000);c.timer?.unref?.();}
  return {kind:'semantic-options',identity,selector:p.selector,options:rows,nextCursor,coverage:{totalOptions:total,sourceStart:start,sourcePosition,matchedPosition,scanned,offset,limit:p.limit,scanTruncated:more&&scanned>=p.scanLimit,more,valuesTruncatedTo:p.maxValueChars,scope:'one native select, current main document',cursor:'Single-use five-minute document-bound source cursor; expires or is evicted. Select subtree or effective availability changes, input/change and selectedIndex changes invalidate; silent selected-property changes within multiple selects may not be detected.'}};
 }
 const rows=[],candidates=[];let candidateTruncated=false,scanned=0,truncated=false;const src=source();let e=src.first;
 const role=e=>{const explicit=attr(e,'role');if(explicit)return explicit.trim().split(/\s+/)[0];if(prop(e,'tagName')==='SUMMARY'&&prop(e,'parentElement')?.tagName==='DETAILS'&&e.parentElement.querySelector(':scope > summary')===e)return 'button';if(prop(e,'tagName')==='SELECT')return e.multiple||e.size>1?'listbox':'combobox';if(prop(e,'tagName')==='BUTTON')return 'button';if(prop(e,'tagName')==='TEXTAREA')return 'textbox';if(prop(e,'tagName')==='INPUT')return ({file:'button',range:'slider',checkbox:'checkbox',radio:'radio',number:'spinbutton',search:'searchbox',button:'button',submit:'button',reset:'button',image:'button',hidden:null})[e.type]??(e.type==='hidden'?null:'textbox');if(prop(e,'tagName')==='A'&&has(e,'href'))return 'link';return prop(e,'isContentEditable')?'textbox':null;};
 const interactive=new Set(['button','link','textbox','searchbox','combobox','listbox','option','slider','spinbutton','checkbox','radio','switch','menuitem','menuitemcheckbox','menuitemradio','tab','treeitem','scrollbar']);
 const contentRoles=new Set(['button','link','option','menuitem','menuitemcheckbox','menuitemradio','tab','treeitem','checkbox','radio','switch']);
 const boundedText=root=>{
  const generated=part=>{
   const value=getComputedStyle(root,part).content;
   if(value?.length<=4096&&/^"(?:[^"\\]|\\["\\])*"$/.test(value))try{return JSON.parse(value);}catch{}
   return '';
  };
  return [generated('::before'),access.nameContent(root,p.maxValueChars).text,generated('::after')].join('').trim()||null;
 };
 const name=(e,r,reference)=>{if(reference.text)return clip(reference.text);if(!['not-declared','observed','unresolved'].includes(reference.state))return null;return clip(attr(e,'aria-label')||Array.from(['INPUT','TEXTAREA','SELECT','BUTTON','OUTPUT','METER','PROGRESS'].includes(prop(e,'tagName'))?e.labels||[]:[]).slice(0,10).map(x=>access.nameContent(x,p.maxValueChars,false,{nodes:128},e).text).join(' ').trim()||(prop(e,'tagName')==='INPUT'&&e.type==='image'?attr(e,'alt'):null)||(prop(e,'tagName')==='INPUT'&&['button','submit','reset'].includes(e.type)?e.value:null)||(contentRoles.has(r)?boundedText(e):null)||attr(e,'title')||(['textbox','searchbox'].includes(r)?attr(e,'placeholder'):null));};
 while(e){if(scanned>=p.scanLimit){truncated=true;break;}scanned++;if(associated&&(!['INPUT','TEXTAREA','SELECT','BUTTON'].includes(prop(e,'tagName'))||formOwner(e)!==root)){e=src.next(e);continue;}const r=role(e);if(p.includeCandidates&&(!r||!interactive.has(r))&&visible(e)){const data=[];let attributesScanned=0;for(const a of prop(e,'attributes')||[]){if(attributesScanned++>=64||data.length>=10)break;if(a.name.startsWith('data-'))data.push({name:clip(a.name),value:clip(a.value)});}const title=clip(attr(e,'title'));const pointer=getComputedStyle(e).cursor==='pointer';const hasHandler=has(e,'onclick'),tabindex=attr(e,'tabindex');if(title||data.length||pointer||hasHandler||tabindex!==null){if(candidates.length<p.maxCandidates){const rect=boxOf(e);candidates.push({reference:addRef(e),...detail(e,'full'),tag:prop(e,'localName'),title,data,attributesScanned,attributesTruncated:attributesScanned<(prop(e,'attributes')?.length||0),hasHandler,tabindex:clip(tabindex),pointer,geometry:{x:rect.x,y:rect.y,width:rect.width,height:rect.height}});}else candidateTruncated=true;}}if(r&&(p.mode==='all'||interactive.has(r))&&visible(e)){if(rows.length>=p.maxItems){truncated=true;break;}const secret=prop(e,'tagName')==='INPUT'&&['password','file'].includes(e.type),fieldAttr=k=>clip(attr(e,k));let value=null;if(!secret){if(has(e,'aria-valuenow'))value=fieldAttr('aria-valuenow');else if(!['SELECT','FORM'].includes(prop(e,'tagName'))&&'value' in e)value=clip(e.value);else if(prop(e,'isContentEditable'))value=clip(prop(e,'innerText'));}const ancestors=[];if(p.includeContext)for(let n=prop(e,'parentElement');n&&ancestors.length<3;n=prop(n,'parentElement'))ancestors.push({tag:clip(prop(n,'localName')),id:clip(attr(n,'id')),role:clip(attr(n,'role')),ariaLabel:clip(attr(n,'aria-label'))});const nameReference=referencedName(e,p.maxValueChars);const {text:referenceText,...nameEvidence}=nameReference;
  const item={reference:addRef(e),...detail(e,p.includeSelector?'full':'none'),...(p.includeContext?{ancestors}:{}),role:r,name:name(e,r,nameReference),
   ...(nameReference.state==='not-declared'?{}:{nameEvidence:{...nameEvidence,computed:false,next:'Verify the computed accessible name and current locator before use.'}}),value,valueText:secret?null:fieldAttr('aria-valuetext'),min:fieldAttr('aria-valuemin')??fieldAttr('min'),max:fieldAttr('aria-valuemax')??fieldAttr('max'),step:fieldAttr('step'),checked:has(e,'aria-checked')?fieldAttr('aria-checked'):(prop(e,'tagName')!=='FORM'&&'checked' in e?e.checked:null),disabled:disabled(e),inertAncestor:explicitlyInert(e),...(explicitlyInert(e)?{inert:true}:{}),expanded:fieldAttr('aria-expanded'),selected:fieldAttr('aria-selected'),
   ...(has(e,'aria-current')?{current:fieldAttr('aria-current')}:{}),...(has(e,'aria-pressed')?{pressed:fieldAttr('aria-pressed')}:{}),contentEditable:!!prop(e,'isContentEditable'),
   readOnly:!!prop(e,'readOnly')||attr(e,'aria-readonly')?.trim().toLowerCase()==='true',
   editable:!disabled(e)&&!explicitlyInert(e)&&!prop(e,'readOnly')&&attr(e,'aria-readonly')?.trim().toLowerCase()!=='true'&&
    (!!prop(e,'isContentEditable')||prop(e,'tagName')==='TEXTAREA'||prop(e,'tagName')==='INPUT'&&
     /^(?:text|password|search|email|tel|url|number|date|datetime-local|time|month|week|range|color)$/.test(e.type)),passwordValueOmitted:secret};if(prop(e,'tagName')==='SELECT'){const selected=e.selectedOptions;item.select={count:e.options.length,selectedCount:selected.length,selected:Array.from({length:Math.min(selected.length,10)},(_,i)=>{const o=selected[i];return {index:o.index,label:clip(o.label),value:clip(o.value)};}),selectedTruncated:selected.length>10};}rows.push(item);}e=src.next(e);}
 if(p.includeContext){const counts=new Map();for(const row of rows)if(row.name!==null)counts.set(row.name,(counts.get(row.name)||0)+1);for(const row of rows)row.sameNameReturned=row.name===null?null:counts.get(row.name);}
 return {kind:'semantic-controls',identity,controls:rows,...(p.includeCandidates?{candidates}:{}),...(association?{formAssociation:association}:{}),coverage:{mode:p.mode,scopeMode:p.scopeMode,tree:associated?'native-form-association':'light-dom-subtree',selectorDialect:'dom-css',semanticLimit:'Role and native-element approximation omits custom controls without recognized semantics',...(p.includeCandidates?{candidates:'Heuristic title, up to 10 data attributes among at most 64 inspected, pointer cursor, onclick or tabindex; not proof of interactivity; data attributes may contain page content',candidateTruncated,maxCandidates:p.maxCandidates}:{}),...(p.includeContext?{context:'At most three nearest parent elements; tag, id, role and aria-label only; values bounded by maxValueChars',sameNameReturned:'Exact equality of approximate names among returned controls only; not a page-wide count or computed accessible names'}:{}),scanned,truncated,valuesTruncatedTo:p.maxValueChars,scope:associated?'Native form-associated input (except type=image), textarea, select and button controls; no child frames or shadow roots':'one selected main-document DOM subtree; interactive mode skips native select descendants; no child frames or shadow roots',name:'DOM approximation, not computed accessible name; content fallback for common roles scans at most 128 descendant nodes and maxValueChars characters, excluding CSS-hidden and aria-hidden subtrees; CSS hidden attribute overrides are respected',visibility:'CSS rendering and visibility checked independently of aria-hidden/inert; not occlusion or viewport visibility',reference:'Identical live nodes reuse a document-bound token until its original five-minute expiry or eviction. A reused node may represent different data; verify record identity separately. semanticResolve reads a point-in-time path; semanticAction retains the exact element',selector:p.selectorDetail==='hints'?'Bounded id, name and data hints; not unique selectors':p.selectorDetail==='none'?'Selector details omitted':'Optional point-in-time CSS path up to 64 ancestors; revalidate after DOM changes',options:'native select count and at most 10 selected options; use semanticOptions for pages'}};
}
const string=(x,max)=>typeof x==='string'&&x.trim().length>0&&withinCodePoints(x,max);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
async function invoke(client,tabId,req){
 const result=await runTargetRead(client,tabId,`return target.evaluate(p=>{
  try{return (${semanticRuntime.toString()})(p,(${domNative057.toString()})());}
  catch(e){
   if(e?.code==='SEMANTIC_REFERENCE_STALE')return {kind:'semantic-runtime-error',code:'SEMANTIC_REFERENCE_STALE'};
   if(e?.code==='SEMANTIC_SELECTOR_INVALID'||e?.code==='SEMANTIC_HIDDEN')return {kind:'semantic-runtime-error',code:e.code};
   if(e?.code==='SEMANTIC_SCOPE'&&Number.isSafeInteger(e.scopeMatches)&&e.scopeMatches>=0&&e.scopeMatches!==1)
    return {kind:'semantic-runtime-error',code:'SEMANTIC_SCOPE',matches:e.scopeMatches};
   throw e;
  }
 },${scriptValue(req)});`);
 if(result?.kind==='semantic-runtime-error'&&result.code==='SEMANTIC_REFERENCE_STALE')
  throw Object.assign(Error('Semantic reference unavailable, expired, or from another document'),{code:'SEMANTIC_REFERENCE_STALE'});
 if(result?.kind==='semantic-runtime-error'&&result.code==='SEMANTIC_CURSOR_STALE'){
  const reason=['expired-or-consumed','different-select','query-changed','source-changed'].includes(result.reason)?result.reason:'unverified';
  throw Object.assign(Error('Options cursor '+reason+'. Continue only with a current cursor from this select and query or restart without merging pages.'),
   {code:result.code,dispatch:'attempted-result-unusable',effectUnknown:false,diagnostic:{kind:'semantic-options',reason}});
 }
 if(result?.kind==='semantic-runtime-error'&&result.code==='SEMANTIC_OPTIONS_UNSUPPORTED')
  throw Object.assign(Error('semanticOptions requires a native select element.'),{
   code:result.code,dispatch:'not-attempted',effectUnknown:false,
   diagnostic:{reason:'native-select-required',observedRole:result.observedRole,
    next:result.observedRole==='combobox'?'Observe the exact combobox and associated popup, use browser.probePopupOptions, and verify any committed selection separately.':
     'Select a native select element, or use browser.probePopupOptions for an explicitly associated custom popup.'}
  });
 if(result?.kind==='semantic-runtime-error'&&['SEMANTIC_SELECTOR_INVALID','SEMANTIC_HIDDEN'].includes(result.code))
  throw Object.assign(Error(result.code==='SEMANTIC_HIDDEN'?'The selected native select is hidden.':'Semantic inspection expects a DOM CSS selector.'),{
   code:result.code,dispatch:'not-attempted',effectUnknown:false,
   diagnostic:{field:'selector',phase:'selection',next:result.code==='SEMANTIC_HIDDEN'?'Choose a visible native select.':'Use DOM CSS without Playwright extensions such as :visible. Confirm exactly one match.',
    reason:result.code==='SEMANTIC_HIDDEN'?'hidden-select':'invalid-selector',selectorDialect:'css'}
  });
 if(result?.kind==='semantic-runtime-error'&&result.code==='SEMANTIC_SCOPE'&&Number.isSafeInteger(result.matches)&&result.matches>=0&&result.matches!==1)
  throw Object.assign(Error('Selector must identify exactly one element'),{
   code:'SEMANTIC_SCOPE',dispatch:'not-attempted',effectUnknown:false,
   diagnostic:{kind:'semantic-scope',state:'unavailable',reason:result.matches===0?'missing-scope':'ambiguous-scope',matches:result.matches,scope:'one selected main-document DOM subtree',next:'Choose a selector matching exactly one element; no action was dispatched.'}
  });
 return result;
}
export const semanticMethods={
 async semanticControls(tabId,{selector='body',mode='interactive',scopeMode='subtree',selectorDetail,includeSelector=false,includeContext=false,includeCandidates=false,maxCandidates=20,maxItems=40,scanLimit=2000,maxValueChars=256}={}){validateSemanticOptions065(arguments[1],semanticSchemas['semanticControls']);if(!string(selector,4096)||!['interactive','all'].includes(mode)||!['subtree','form-associated'].includes(scopeMode)||selectorDetail!==undefined&&!['full','hints','none'].includes(selectorDetail)||typeof includeSelector!=='boolean'||typeof includeContext!=='boolean'||typeof includeCandidates!=='boolean'||!int(maxCandidates,1,100)||!int(maxItems,1,100)||!int(scanLimit,1,10000)||!int(maxValueChars,1,1024))throw Error('Invalid semantic controls options');return invoke(this,tabId,{selector,mode,scopeMode,selectorDetail,includeSelector,includeContext,includeCandidates,maxCandidates,maxItems,scanLimit,maxValueChars});},
 async formSummary(tabId,{selector='body',scopeMode='subtree',selectorDetail,valueSelectors=[],includeGeometry=false,includeLabels=false,maxItems=40,scanLimit=2000,maxValueChars=256}={}){validateSemanticOptions065(arguments[1],semanticSchemas['formSummary']);if(!string(selector,4096)||!['subtree','form-associated'].includes(scopeMode)||selectorDetail!==undefined&&!['full','hints','none'].includes(selectorDetail)||!Array.isArray(valueSelectors)||valueSelectors.length>20||valueSelectors.some(s=>!string(s,512))||typeof includeGeometry!=='boolean'||typeof includeLabels!=='boolean'||!int(maxItems,1,100)||!int(scanLimit,1,10000)||!int(maxValueChars,1,1024))throw Error('Invalid form summary options');return invoke(this,tabId,{selector,scopeMode,selectorDetail,valueSelectors,includeGeometry,includeLabels,maxItems,scanLimit,maxValueChars,formSummary:true});},
 async semanticOptions(tabId,{selector,query='',offset=0,limit=25,scanLimit=5000,maxValueChars=256,cursor=null}={}){validateSemanticOptions065(arguments[1],semanticSchemas['semanticOptions']);if(!string(selector,4096)||typeof query!=='string'||!withinCodePoints(query,256)||!int(offset,0,10000)||!int(limit,1,100)||!int(scanLimit,1,10000)||!int(maxValueChars,1,1024)||cursor!==null&&(typeof cursor!=='string'||!/^[0-9a-f]{32}$/i.test(cursor)||offset!==0))throw Error('Invalid semantic options');return invoke(this,tabId,{selector,query,offset,limit,scanLimit,maxValueChars,cursor,options:true});},
 async semanticAction(tabId,{reference,kind,value,by,id,timeoutMs=10000,recordBinding,expectedControl,expectedChange}={}){
validateSemanticOptions065(arguments[1],semanticSchemas['semanticAction']);  if(typeof reference!=='string'||!/^[0-9a-f]{32}$/i.test(reference)||!['click','fill','select','check','scroll'].includes(kind)||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000||id!==undefined&&(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,96}$/.test(id)))throw Error('Invalid semantic action');
  if(expectedChange!==undefined&&(kind!=='click'||!expectedChange||typeof expectedChange!=='object'||Array.isArray(expectedChange)||
   Object.keys(expectedChange).some(k=>!['selector','before','after'].includes(k))||!string(expectedChange.selector,512)||
   !string(expectedChange.before,512)||!string(expectedChange.after,512)||expectedChange.before===expectedChange.after))
    throw Object.assign(Error('Invalid semantic text transition'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
  if(expectedControl!==undefined&&(kind!=='click'||!expectedControl||typeof expectedControl!=='object'||Array.isArray(expectedControl)||
   Object.keys(expectedControl).some(k=>!['role','name'].includes(k))||!string(expectedControl.role,64)||!/^[a-z]+$/.test(expectedControl.role)||!string(expectedControl.name,512)))
    throw Object.assign(Error('Invalid semantic control precondition'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
  if(recordBinding!==undefined&&(kind!=='click'||!recordBinding||typeof recordBinding!=='object'||
   Object.keys(recordBinding).some(key=>!Object.hasOwn(recordBindingSchema.properties,key))||
   !string(recordBinding.ancestor,512)||typeof recordBinding.attribute!=='string'||!recordAttribute.test(recordBinding.attribute)||
   !string(recordBinding.value,512)))throw Object.assign(Error('Invalid semantic record binding'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
  if(kind==='select')select057(value,by);else if(by!==undefined||(kind==='fill'?typeof value!=='string'||value.length>100000:value!==undefined))throw Error('Invalid semantic action value');
  const selection=kind==='select'?select057(value,by):null;
  const op=kind==='click'?`await el.click({timeout:actionTimeout})` :kind==='fill'?`await el.fill(${scriptValue(value)},{timeout:${timeoutMs}})`:kind==='select'?`await el.selectOption(${scriptValue(selection.argument)},{timeout:${timeoutMs}})`:kind==='check'?`await el.check({timeout:${timeoutMs}})`:`await el.scrollIntoViewIfNeeded({timeout:${timeoutMs}})`;
  const nonce=randomUUID();
  const code=`async target=>{const failure=(actionStarted,sample)=>({verified:false,semanticFailure:${scriptValue(nonce)},actionStarted,sample});
const h=await target.evaluateHandle(reference=>{const r=globalThis.__devAiAyeSemantic010?.refs?.get(reference);if(!r||r.expires<=Date.now()||!Object.getOwnPropertyDescriptor(Node.prototype,'isConnected').get.call(r.el)||Object.getOwnPropertyDescriptor(Node.prototype,'ownerDocument').get.call(r.el)!==document)return null;return r.el;},${scriptValue(reference)});
let watch;
try{const el=h.asElement();if(!el)return failure(false,{reason:'stale-reference'});
const valid=await el.evaluate((node,reference)=>{const r=globalThis.__devAiAyeSemantic010?.refs?.get(reference);return !!r&&r.el===node&&r.expires>Date.now()&&Object.getOwnPropertyDescriptor(Node.prototype,'isConnected').get.call(node)&&Object.getOwnPropertyDescriptor(Node.prototype,'ownerDocument').get.call(node)===document;},${scriptValue(reference)});
if(!valid)return failure(false,{reason:'stale-reference'});
${kind==='fill'?`const fieldReason=await el.evaluate(${checkFieldValueSource},{value:${scriptValue(value)},guardProvider:${guardProviderSource}});if(fieldReason)return failure(false,{reason:fieldReason});`:''}
const binding=${scriptValue(recordBinding??null)};
const now=()=>typeof performance==='undefined'?Date.now():performance.now();
let actionTimeout=${timeoutMs};
const expected=${scriptValue(expectedControl??null)};
const change=${scriptValue(expectedChange??null)};
const statusMatches=which=>el.evaluate((node,{selector,text})=>{
 if(node.ownerDocument!==document)return null;
 const matches=Document.prototype.querySelectorAll.call(document,selector);
 if(matches.length!==1)return null;
 const first=matches[0].firstChild;
 if(first?.nodeType!==3||first.nextSibling)return null;
 return first.nodeValue===text;
},{selector:change.selector,text:change[which]}).catch(()=>null);
const recordStarted=binding||expected||change?now():null;
const enabled=()=>el.evaluate(node=>{
 if(Element.prototype.matches.call(node,':disabled'))return false;
 let aria=null;
 for(let n=node;n;n=Object.getOwnPropertyDescriptor(Element.prototype,'assignedSlot')?.get?.call(n)||Object.getOwnPropertyDescriptor(Node.prototype,'parentElement').get.call(n)||Node.prototype.getRootNode.call(n).host){
  if(Element.prototype.hasAttribute.call(n,'inert'))return false;
  const v=Element.prototype.getAttribute.call(n,'aria-disabled')?.trim().toLowerCase();
  if(aria===null&&(v==='true'||v==='false'))aria=v;
 }
 return aria!=='true';
});
if(${kind!=='scroll'}&&!await enabled())return failure(false,{reason:'disabled-or-inert'});
let current;
if(binding){
 try{
 watch=await el.evaluateHandle(${withDOMReader(watchRecordBinding,2)},{...binding,lifetime:actionTimeout+5000});
}catch{return failure(false,{reason:'record-binding-mismatch'});}
current=()=>watch.evaluate(guard=>guard?.check()===true).catch(()=>false);
if(!await current())return failure(false,{reason:'record-binding-mismatch'});
 try{await el.click({trial:true,timeout:${timeoutMs}});}catch{
  return failure(false,{reason:'record-binding-trial-unconfirmed'});
 }
 if(!await current())return failure(false,{reason:'record-binding-mismatch'});
 actionTimeout=Math.floor(${timeoutMs}-(now()-recordStarted));
 if(actionTimeout<=0)return failure(false,{reason:'record-binding-trial-unconfirmed'});
}
if(expected){
 const same=await target.getByRole(expected.role,{name:expected.name,exact:true}).evaluateAll((nodes,node)=>nodes.length===1&&nodes[0]===node,el).catch(()=>false);
 if(!same)return failure(false,{reason:'control-mismatch'});
 actionTimeout=Math.floor(${timeoutMs}-(now()-recordStarted));
 if(actionTimeout<=0)return failure(false,{reason:'control-mismatch'});
}
if(change){
 if(await statusMatches('before')!==true)return failure(false,{reason:'prior-state-mismatch'});
 actionTimeout=Math.floor(${timeoutMs}-(now()-recordStarted));
 if(actionTimeout<=0)return failure(false,{reason:'prior-state-mismatch'});
}
if(binding&&!await current())return failure(false,{reason:'record-binding-mismatch'});
${selection?`if(!await el.evaluate(${unambiguousOption.toString()},${scriptValue({mode:selection.mode,value})}))return failure(false,{reason:'option-not-unique'});`:''}
try{${op};}catch(error){
 const log=typeof error?.message==='string'?error.message.slice(0,16384):'';
 const providerStage=error?.name!=='TimeoutError'?'command-error':
  / intercepts pointer events(?:\\x1b\\[\\d+m)*(?:\\r?\\n|$)/.test(log)?'pointer-interception-reported':'provider-timeout';
 let sample;try{sample=await el.evaluate(${semanticActionSample.toString()});}catch{}
 return failure(true,{...(sample??{reason:'sample-unavailable'}),providerStage});
}
${selection?selectReceiptCode057('el',selection.mode,value):''}
if(binding&&!await current())return failure(true,{reason:'record-binding-changed'});
${kind==='fill'?`const mismatch=await el.evaluate(${checkFieldValueSource},${scriptValue({value,after:true})}).catch(()=>'field-detached');if(mismatch)return failure(true,{reason:mismatch});`:''}
${kind==='check'?`if(!await el.isChecked().catch(()=>false))return failure(true,{reason:'field-value-mismatch'});`:''}
const after=change?await statusMatches('after'):null;
if(binding&&change&&!await current())return failure(true,{reason:'record-binding-changed'});
return {${selection?'selection,':''}verified:true,dispatch:'completed',
 applicationPostcondition:!change?'not-checked':after===true?'text-transition-observed':after===false?'text-transition-not-observed':'unverified',
 ...(change?{postconditionScope:'Immediate DOM text only. No causal or server effect established. Reconcile before any retry.'}:{}),target:'retained semantic element',targetIntegrity:{registry:'page-main-world',originalNodeBinding:'unverified',businessRecordBinding:'unverified',...(expected?{controlPrecondition:'unique-role-and-name',atomicWithDispatch:false}:{}),...(binding?{recordPostcondition:'same-key-observed',recordMutationCheck:'no-change-detected-through-postcheck',recordPrecondition:'matched-after-actionability-trial',atomicWithDispatch:false}:{})},coverage:'Current page-maintained reference, document membership and Playwright actionability'};
}finally{
 if(watch){
  await watch.evaluate(guard=>guard?.close()).catch(()=>{});
  await watch.dispose().catch(()=>{});
 }
 await h.dispose().catch(()=>{});
}}`;
  try{return await this.effect(tabId,{...(id===undefined?{}:{id}),summary:kind+' on semantic reference',code,...(kind==='fill'?{sensitiveCode:true}:{})},undefined,undefined,{checkActionResult:result=>{
   if(result?.semanticFailure!==nonce)return;
   const allowed=['option-not-unique','field-provider-name-collision','field-detached','field-max-length','field-value-invalid','field-value-mismatch','record-binding-changed','prior-state-mismatch','control-mismatch','stale-reference','record-binding-mismatch','record-binding-trial-unconfirmed','detached-or-different-document','no-visible-box','disabled-or-inert','field-not-editable','center-outside-viewport','other-element-at-center','no-blocker-in-sample','sample-unavailable'];
   const sample=result.sample,reason=allowed.includes(sample?.reason)?sample.reason:'sample-unavailable';
   const targetDiagnostic={stage:'semantic-action',reason};
   if(['pointer-interception-reported','provider-timeout','command-error'].includes(sample?.providerStage))targetDiagnostic.providerStage=sample.providerStage;
   for(const key of ['visible','enabled','inViewport','centerHit','documentFocused'])if(typeof sample?.[key]==='boolean')targetDiagnostic[key]=sample[key];
   for(const key of ['width','height'])if(Number.isFinite(sample?.[key])&&sample[key]>=0)targetDiagnostic[key]=sample[key];
   const started=result.actionStarted!==false;
   throw Object.assign(Error('Semantic action '+(started?'failed; later target sample: ':'was not called: ')+reason+
    (reason==='field-not-editable'?'. Check the current form state and edit permissions before any change.':'. For a fresh inspection use semanticResolve and targetDiagnostics073 before another action.')),
    {code:started?'SEMANTIC_ACTION_UNCONFIRMED':['option-not-unique','disabled-or-inert','field-not-editable','field-max-length','field-value-invalid','field-detached'].includes(reason)?'SEMANTIC_ACTION_BLOCKED':reason==='prior-state-mismatch'?'SEMANTIC_PRIOR_STATE_MISMATCH':reason==='control-mismatch'?'SEMANTIC_CONTROL_MISMATCH':reason.startsWith('record-binding-')?'SEMANTIC_RECORD_BINDING_UNCONFIRMED':'SEMANTIC_REFERENCE_STALE',dispatch:started?'attempted-effect-unknown':'not-attempted',effectUnknown:started,targetDiagnostic});
  }});}catch(error){
   if(error?.code==='SEMANTIC_ACTION_UNCONFIRMED'&&kind!=='scroll'){
    error.tabId=tabId;
    error.actionFollowup='focus-after-read';
    const recovery=actionRecovery076(error);
    if(recovery)error.actionRecovery=recovery;
   }
   throw error;
  }
 },
 async semanticResolve(tabId,{reference}={}){if(typeof reference!=='string'||!/^[0-9a-f]{32}$/i.test(reference))throw Error('Invalid semantic reference');return invoke(this,tabId,{reference,resolve:true,maxValueChars:256});}
};
const selector={type:'string',minLength:1,maxLength:4096,pattern:'\\S'}, integer=(minimum,maximum)=>({type:'integer',minimum,maximum}), token={type:'string',pattern:'^[0-9a-fA-F]{32}$'};
const recordAttribute=/^(?:id|data-[a-zA-Z0-9_-]{1,120})$/;
const recordBindingSchema={type:'object',additionalProperties:false,required:['ancestor','attribute','value'],properties:{
 ancestor:{type:'string',minLength:1,maxLength:512},attribute:{type:'string',pattern:recordAttribute.source},
 value:{type:'string',minLength:1,maxLength:512}
},description:'Opt-in click precondition for an exact closest ancestor attribute. Rechecked after the Playwright trial. The trial can scroll. Separate from an application postcondition.'};
export const semanticSchemas={formSummary:{type:'object',additionalProperties:false,properties:{selector,scopeMode:{enum:['subtree','form-associated'],description:'Native form-associated mode requires one FORM; excludes image inputs and non-input/select/textarea/button members.'},selectorDetail:{enum:['full','hints','none'],description:'Full CSS paths, bounded non-unique id/name/data hints, or omitted details; legacy defaults retained.'},includeGeometry:{type:'boolean'},includeLabels:{type:'boolean'},valueSelectors:{type:'array',maxItems:20,items:{type:'string',minLength:1,maxLength:512,pattern:'\\S'}},maxItems:integer(1,100),scanLimit:integer(1,10000),maxValueChars:integer(1,1024)}},semanticControls:{type:'object',additionalProperties:false,properties:{selector,mode:{enum:['interactive','all']},scopeMode:{enum:['subtree','form-associated'],description:'Native form-associated mode requires one FORM; excludes image inputs and non-input/select/textarea/button members.'},selectorDetail:{enum:['full','hints','none'],description:'Full CSS paths, bounded non-unique id/name/data hints, or omitted details; legacy defaults retained.'},includeSelector:{type:'boolean'},includeContext:{type:'boolean'},includeCandidates:{type:'boolean'},maxCandidates:integer(1,100),maxItems:integer(1,100),scanLimit:integer(1,10000),maxValueChars:integer(1,1024)}},semanticOptions:{type:'object',additionalProperties:false,required:['selector'],properties:{selector,query:{type:'string',maxLength:256},offset:integer(0,10000),limit:integer(1,100),scanLimit:integer(1,10000),maxValueChars:integer(1,1024),cursor:token}},semanticResolve:{type:'object',additionalProperties:false,required:['reference'],properties:{reference:token}},semanticAction:{type:'object',additionalProperties:false,required:['reference','kind'],properties:{reference:token,recordBinding:recordBindingSchema,expectedChange:{type:'object',additionalProperties:false,required:['selector','before','after'],description:'Click only. Exact, distinct text of one CSS-selected status element with a single text child, immediately before and after the click. Inspect applicationPostcondition separately from dispatch.',properties:{selector:{type:'string',minLength:1,maxLength:512},before:{type:'string',minLength:1,maxLength:512},after:{type:'string',minLength:1,maxLength:512}}},expectedControl:{type:'object',additionalProperties:false,required:['role','name'],description:'Click only. Require a unique exact Playwright role/name match to the retained node in the main document before dispatch. Not atomic.',properties:{role:{type:'string',pattern:'^[a-z]+$',maxLength:64},name:{type:'string',minLength:1,maxLength:512}}},kind:{enum:['click','fill','select','check','scroll']},value:selectValueSchema057,by:selectBySchema057,id:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,96}$'},timeoutMs:integer(1,30000)},allOf:[{if:{properties:{kind:{enum:['fill','select']}}},then:{required:['value']},else:{not:{required:['value']}}},{if:{properties:{kind:{const:'select'}}},else:{not:{required:['by']}}},{if:{properties:{kind:{const:'fill'}}},then:{properties:{value:{type:'string'}}}}]}};

semanticSchemas.semanticOptions.properties.cursor={anyOf:[token,{type:'null'}],description:'Returned cursor for continuation. Omit or pass null to use numeric offset; a cursor requires offset 0 or omitted.'};
semanticSchemas.semanticOptions.allOf=[{
 if:{required:['cursor'],properties:{cursor:{type:'string'}}},
 then:{properties:{offset:{const:0}}}
}];
