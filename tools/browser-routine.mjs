import {waitForReadInterval} from './read-contract.mjs';
import {finalFieldOrdinals} from './workflow-result-contract.mjs';
import {actionEligibility,checkFieldValueSource,guardProviderSource} from './field-value.mjs';
import {playwrightSelectorSyntaxError} from './feedback076.mjs';
import {scriptValue} from './script-data.mjs';
import {domNative057} from './dom-native057.mjs';
import {requireCodePointText} from './utf16-slice.mjs';
import {unambiguousOption,select057,selectBySchema057,selectValueSchema057,selectReceiptCode057,selectedOptions057,selectMatch057} from './browser-select057.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {watchSetupFailure} from './browser-diagnostics.mjs';
import {projectCommandObservation072} from './command-observation072.mjs';
import {scopedControlCapability100} from './scoped-control-capability100.mjs';
import {dataProperty066} from './data-boundary066.mjs';
import {randomUUID} from 'node:crypto';
import {formRoute} from './action-tabs.mjs';
import {rememberScopedPopups092} from './extension-page-provider092.mjs';
import {observationSelectionSchemas} from './observation082.mjs';
import {createRequire} from 'node:module';
const fail=(code,message)=>Object.assign(new Error(message),{code});
const integer=(v,n,max)=>{if(!Number.isSafeInteger(v)||v<1||v>max)throw Error('Invalid '+n);};
const string=(value,name,max=4096)=>requireCodePointText(value,name,max);
const allowed=(o,keys)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k)))throw Error('Invalid options');};
function locator(target,base='target'){
 allowed(target,['selector','role','name','label','text','within','nth']);
 const kinds=['selector','role','label','text'].filter(k=>target[k]!==undefined);if(kinds.length!==1||target.name!==undefined&&kinds[0]!=='role')throw Error('Exactly one target type required');
 for(const k of [...kinds,...(target.name!==undefined?['name']:[]),...(target.within!==undefined?['within']:[])])string(target[k],k);
 if(target.nth!==undefined&&(!Number.isSafeInteger(target.nth)||target.nth<0||target.nth>10000))throw Error('Invalid nth');
 if(target.within!==undefined)base+=`.locator(${scriptValue(target.within)})`;
 const k=kinds[0],s=target[k];let out=k==='selector'?`${base}.locator(${scriptValue(s)})`:k==='role'?`${base}.getByRole(${scriptValue(s)},${scriptValue(target.name===undefined?{}:{name:target.name,exact:true})})`:k==='label'?`${base}.getByLabel(${scriptValue(s)},{exact:true})`:`${base}.getByText(${scriptValue(s)},{exact:true})`;
 return target.nth===undefined?out:`${out}.nth(${target.nth})`;
}
const kinds=['click','hover','doubleClick','rightClick','uncheck','focus','press','keyDown','keyUp','drag','back','forward','reload'];
function actionSpec(o){
 allowed(o,['id','kind','target','destination','key','timeoutMs','dialog','observePopupMs','diagnoseInput']);if(!kinds.includes(o.kind))throw Error('Invalid action kind');
 if(o.id!==undefined&&!/^[A-Za-z0-9_-]{1,96}$/.test(o.id))throw Error('Invalid id');const timeout=o.timeoutMs??10000;integer(timeout,'timeoutMs',30000);
 const nav=['back','forward','reload'].includes(o.kind),keyboard=['keyDown','keyUp'].includes(o.kind);
 if(!nav&&!keyboard)locator(o.target);else if(o.target!==undefined)throw Error('Unexpected target');
 if(o.diagnoseInput!==undefined&&(typeof o.diagnoseInput!=='boolean'||o.diagnoseInput&&!o.target))throw Error('Input diagnostics require a selected target');
 if(o.kind==='drag')locator(o.destination);else if(o.destination!==undefined)throw Error('Unexpected destination');
 if(['press','keyDown','keyUp'].includes(o.kind))string(o.key,'key',256);else if(o.key!==undefined)throw Error('Unexpected key');
 if(o.observePopupMs!==undefined)integer(o.observePopupMs,'observePopupMs',5000);
 if(o.dialog!==undefined){allowed(o.dialog,['action','promptText']);if(!['accept','dismiss'].includes(o.dialog.action))throw Error('Invalid dialog action');if(o.dialog.promptText!==undefined&&(o.dialog.action!=='accept'||typeof o.dialog.promptText!=='string'||o.dialog.promptText.length>10000))throw Error('Invalid prompt text');}
 return timeout;
}
function command(o,t){const loc=()=>locator(o.target),opt=`{timeout:${t}}`;switch(o.kind){case 'click':return `await ${loc()}.click(${opt})`;case 'hover':return `await ${loc()}.hover(${opt})`;case 'doubleClick':return `await ${loc()}.dblclick(${opt})`;case 'rightClick':return `await ${loc()}.click({button:'right',timeout:${t}})`;case 'uncheck':return `await ${loc()}.uncheck(${opt})`;case 'focus':return `await ${loc()}.focus(${opt})`;case 'press':return `await ${loc()}.press(${scriptValue(o.key)},${opt})`;case 'keyDown':return `await target.keyboard.down(${scriptValue(o.key)})`;case 'keyUp':return `await target.keyboard.up(${scriptValue(o.key)})`;case 'drag':return `await ${loc()}.dragTo(${locator(o.destination)},${opt})`;case 'back':return `await target.goBack(${opt})`;case 'forward':return `await target.goForward(${opt})`;case 'reload':return `await target.reload(${opt})`;}}
const handleCheck=(client,h,kind)=>{
 const lease=h&&client.leases?.get(h.tabId);
 if(h?.kind!==kind||!lease||lease.connectionDocument!==h.connectionDocument||h.watch?.claimTabId!==h.tabId||
    typeof lease.claimGeneration!=='string'||h.watch.claimGeneration!==lease.claimGeneration)
  throw fail('STALE_HANDLE','Watcher and original tab claim required');
 return originalClaimGuard083(client,h.tabId);
};
export function routineFindRuntime(p,access){
 access??=domNative057();
 const {attr,prop,matches,query,boxOf,referencedName}=access;
 const newReferenceId=()=>{
  if(typeof crypto.randomUUID==='function')return crypto.randomUUID();
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  const hex=Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
 };
 const scope=query(document,p.scope);if(scope.length!==1)throw Error('Scope must identify exactly one element');const root=scope[0],rows=[];let visited=0,truncated=false,oversize=0,depthLimited=false,nameUncertain=0;const start=Date.now(),reg=globalThis.__devAiAyeRefs??=new Map(),now=Date.now();for(const [k,v] of reg)if(v.expires<=now)reg.delete(k);
 const norm=s=>String(s??'').replace(/\s+/gu,' ').trim();
 const role=el=>{const explicit=attr(el,'role');if(explicit)return explicit.trim().split(/\s+/)[0];const t=prop(el,'localName');if(t==='button')return 'button';if(t==='a'&&el.hasAttribute('href'))return 'link';if(t==='textarea')return 'textbox';if(t==='select')return el.multiple?'listbox':'combobox';if(t==='img')return 'img';if(t==='input'){const type=(attr(el,'type')||'text').toLowerCase();return ({button:'button',submit:'button',reset:'button',image:'button',checkbox:'checkbox',radio:'radio',range:'slider',search:'searchbox'})[type]||(['text','email','tel','url','password'].includes(type)?'textbox':null);}return null;};
 const name=(el,reference)=>{if(reference.text)return norm(reference.text);if(!['not-declared','observed','unresolved'].includes(reference.state))return null;const label=attr(el,'aria-label');if(label)return norm(label).slice(0,2048);if(el.labels?.length)return norm(Array.from(el.labels).slice(0,20).map(x=>prop(x,'textContent')).join(' ')).slice(0,2048);const explicit=attr(el,'alt')||attr(el,'title');if(explicit)return norm(explicit).slice(0,2048).toWellFormed();const content=access.nameContent(el,2048);return content.complete?norm(content.text):null;};
 const path=el=>{const parts=[];for(let x=el;x&&prop(x,'nodeType')===1;x=prop(x,'parentElement')){let n=1;for(let q=prop(x,'previousElementSibling');q;q=prop(q,'previousElementSibling'))if(prop(q,'localName')===prop(x,'localName'))n++;parts.push(CSS.escape(prop(x,'localName'))+':nth-of-type('+n+')');}return parts.reverse().join(' > ');};
 let node=root,depth=0;while(node){if(++visited>p.scanLimit||Date.now()-start>p.maxMs){truncated=true;break;}const r=role(node),eligible=(p.role===null||r===p.role)&&(!p.selector||matches(node,p.selector));
  const nameReference=eligible&&(p.name!==null||p.includeName)?referencedName(node,2048):{state:'not-declared'};
  const n=eligible&&(p.name!==null||p.includeName)?name(node,nameReference):'';
  if(eligible&&p.name!==null&&n===null)nameUncertain++;
  if(eligible&&(p.name===null||n===p.name)){const raw=prop(node,'textContent');if(raw!==null&&raw.length<=p.maxValueChars){if(rows.length>=p.maxItems){truncated=true;break;}const selector=path(node),id=newReferenceId(),expires=now+p.ttlMs;while(reg.size>=500)reg.delete(reg.keys().next().value);reg.set(id,{el:node,selector,field:'text',raw,normalization:'none',scanLimit:1,expires,document:String(performance.timeOrigin),url:location.href});const rect=p.boxes?boxOf(node):null;rows.push({id,raw,expires,role:r,name:n,depth,...(nameReference.state!=='not-declared'?{nameEvidence:{source:nameReference.source,state:nameReference.state,basis:nameReference.basis,computed:false}}:{}),...(rect?{box:{x:rect.x,y:rect.y,width:rect.width,height:rect.height}}:{})});}else if(raw!==null)oversize++;}
  if(depth===p.depth&&prop(node,'firstElementChild'))depthLimited=true;if(depth<p.depth&&prop(node,'firstElementChild')){node=prop(node,'firstElementChild');depth++;continue;}while(node!==root&&!prop(node,'nextElementSibling')){node=prop(node,'parentElement');depth--;}if(node===root)break;node=prop(node,'nextElementSibling');
 }return {rows,document:String(performance.timeOrigin),url:location.href,visited,truncated:truncated||depthLimited||oversize>0||nameUncertain>0,depthLimited,oversize,nameUncertain,elapsedMs:Date.now()-start};
}
// Runs in the page: bounded collection and candidate passes, without per-candidate RPCs.
export function formAssociated058(nodes,{form,element,nth}){
 const tag=Object.getOwnPropertyDescriptor(Element.prototype,'tagName').get,connected=Object.getOwnPropertyDescriptor(Node.prototype,'isConnected').get,doc=Object.getOwnPropertyDescriptor(Node.prototype,'ownerDocument').get;
 if(nodes.length>10000)return {error:'FIELD_SCAN_LIMIT'};
 if(tag.call(form)!=='FORM'||!connected.call(form)||doc.call(form)!==document)return {error:'FORM_SCOPE_NOT_FORM_OR_STALE'};
 const elements=Object.getOwnPropertyDescriptor(HTMLFormElement.prototype,'elements').get.call(form);if(elements.length>10000)return {error:'FIELD_SCAN_LIMIT'};
 const listed=new Set();for(let i=0;i<elements.length;i++)listed.add(elements[i]);
 const tags={INPUT:HTMLInputElement,SELECT:HTMLSelectElement,TEXTAREA:HTMLTextAreaElement,BUTTON:HTMLButtonElement};let count=0,index=-1,selected=null;
 for(let i=0;i<nodes.length;i++){const e=nodes[i],ctor=tags[tag.call(e)];if(!ctor||!listed.has(e)||!connected.call(e)||doc.call(e)!==document)continue;const getter=Object.getOwnPropertyDescriptor(ctor.prototype,'form')?.get;if(!getter||getter.call(e)!==form)continue;if(nth===null||count===nth){index=i;selected=e;}count++;}
 if(nth===null?count!==1:count<=nth)return {error:'FIELD_NOT_UNIQUE_OR_NOT_OWNED'};
 if(element&&element!==selected)return {error:'FIELD_OWNER_OR_SOURCE_CHANGED'};
 return {index};
}
// Bounded diagnostics only: attributes and geometry, never control values or text.
export function formHints079(nodes){
 const attr=Element.prototype.getAttribute,tag=Object.getOwnPropertyDescriptor(Element.prototype,'tagName').get;
 const types={INPUT:HTMLInputElement,SELECT:HTMLSelectElement,TEXTAREA:HTMLTextAreaElement,BUTTON:HTMLButtonElement};
 const clip=v=>v===null?null:String(v).slice(0,160);const rows=[];
 for(const e of nodes.slice(0,10)){try{const t=tag.call(e),ctor=types[t];let owner=null;if(ctor){const getter=Object.getOwnPropertyDescriptor(ctor.prototype,'form')?.get;owner=getter?.call(e)??null;}const rect=Element.prototype.getBoundingClientRect.call(e),style=getComputedStyle(e);rows.push({tag:t.toLowerCase(),id:clip(attr.call(e,'id')),name:clip(attr.call(e,'name')),type:clip(attr.call(e,'type')),role:clip(attr.call(e,'role')),ariaLabel:clip(attr.call(e,'aria-label')),formAttribute:clip(attr.call(e,'form')),formOwner:owner?{id:clip(attr.call(owner,'id')),name:clip(attr.call(owner,'name'))}:null,renderedHint:!!(rect.width||rect.height)&&style.display!=='none'&&style.visibility!=='hidden'});}catch{rows.push({unavailable:true});}}
 return {candidates:rows,total:nodes.length,truncated:nodes.length>10,meaning:'Attribute and geometry hints only; renderedHint is not an actionability or accessibility determination.'};
}
function formSourceRelation(before,after){
 if(typeof before?.url!=='string'||typeof before?.document!=='string'||typeof after?.url!=='string'||typeof after?.document!=='string')return 'unavailable';
 if(after.url===before.url&&after.document===before.document)return 'unchanged';
 try{if(new URL(after.url).origin!==new URL(before.url).origin)return 'origin-changed';}catch{}
 return after.document===before.document?'url-changed':'document-changed';
}
function formSubtreeContains(node,scope){
 const ep=Element.prototype,np=Node.prototype;
 const assigned=Object.getOwnPropertyDescriptor(ep,'assignedSlot')?.get;
 const parent=Object.getOwnPropertyDescriptor(np,'parentElement').get;
 const connected=Object.getOwnPropertyDescriptor(np,'isConnected').get;
 if(!connected.call(node)||!connected.call(scope))return false;
 for(let e=node;e;e=assigned?.call(e)??parent.call(e)??np.getRootNode.call(e).host)if(e===scope)return true;
 return false;
}
function directNativeField(node){
 return node instanceof HTMLInputElement||node instanceof HTMLTextAreaElement||node instanceof HTMLSelectElement;
}
// Resolve label text to the same native control for both command and readback.
function subtreeFormTarget(node,kind){
 const matches=selector=>Element.prototype.matches.call(node,selector);
 if(matches('input, textarea, select'))return node;
 const closest=selector=>Element.prototype.closest.call(node,selector);
 const label=closest('label');
 const widget=node.isContentEditable?node:closest('button, [role="button"], [role="checkbox"], [role="radio"]');
 if(widget){
  // A click on a custom widget inside a native label can also activate its control.
  if(label&&(kind==='check'||kind==='uncheck')&&!(widget instanceof HTMLButtonElement))return null;
  return widget;
 }
 if(matches('a, option, optgroup, [role="link"]')||!label)return node;
 const control=Object.getOwnPropertyDescriptor(HTMLLabelElement.prototype,'control').get.call(label);
 return control&&Element.prototype.matches.call(control,'input, textarea, select, button')?control:null;
}
function formValueMatch(el,{kind,expected}){
 const connected=Object.getOwnPropertyDescriptor(Node.prototype,'isConnected').get;
 const ownerDocument=Object.getOwnPropertyDescriptor(Node.prototype,'ownerDocument').get;
 if(!connected.call(el)||ownerDocument.call(el)!==document)return 'unavailable';
 const attr=Element.prototype.getAttribute;
 if(kind==='check'||kind==='uncheck'){
  const checked=el instanceof HTMLInputElement?Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'checked').get.call(el):attr.call(el,'aria-checked');
  if(![true,false,'true','false'].includes(checked))return 'unavailable';
  return (checked===true||checked==='true')===(kind==='check')?'match':'mismatch';
 }
 if(el instanceof HTMLTextAreaElement){
  const value=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').get.call(el);
  return value===expected.replace(/\r\n?/g,'\n')?'match':'mismatch';
 }
 if(el instanceof HTMLInputElement){
  const value=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').get.call(el);
  return value===expected?'match':'mismatch';
 }
 return 'unavailable';
}
// One read-only reconciliation after a batch. Gather candidate handles first,
// then compare all values and owners in a single document callback. Never put
// the raw field values in a receipt. A repeated target's last write wins.
async function finalFormCheck(client,tabId,options){
 const {guard,ops,indices,scopeMode,scope,trusted,original,end,delay}=options;
 const remaining=()=>Math.floor(end-performance.now());
 if(remaining()<=delay)return {state:'unavailable',reason:'deadline'};
 if(delay)await waitForReadInterval(delay);
 if(remaining()<1)return {state:'unavailable',reason:'deadline'};
 const plan=indices.map(i=>ops[i]);
 const requests=plan.map(x=>({kind:x.kind,expected:x.value,mode:x.selection?.mode,nth:x.nth??null}));
 const expressions=plan.map(x=>scopeMode==='form-associated'?x.associatedExpr:x.expr);
 const code=await client.targetCode(tabId,`
 const same=async()=> (${formSourceRelation.toString()})(${scriptValue(trusted)},await readTrustedTarget())==='unchanged';
 if(!await same())return {state:'unavailable',reason:'source-changed'};
 const form=target.locator(${scriptValue(scope)}),requested=${scriptValue(requests)},associated=${scopeMode==='form-associated'};
 if(await form.count()!==1)return {state:'unavailable',reason:'scope-changed'};
 const controls=[${expressions.join(',')}],handles=[],cleanup=[];
 try{
  const [owner]=await form.first().elementHandles();
  if(!owner)return {state:'unavailable',reason:'scope-changed'};
  cleanup.push(owner);
  for(const [i,candidates] of controls.entries()){
   const count=await candidates.count();
   if(!count||count>10000||!associated&&count!==1){handles.push(null);continue;}
   const found=associated?await candidates.evaluateAll(${formAssociated058.toString()},{form:owner,element:null,nth:requested[i].nth}):{index:0};
   const [node]=found.error?[]:await candidates.nth(found.index).elementHandles();
   handles.push(node);if(node)cleanup.push(node);
  }
  if(await form.count()!==1||!await same())return {state:'unavailable',reason:'scope-or-source-changed'};
  const result=await form.evaluateAll((scopes,{owner,handles,requested,associated})=>{
   const form=scopes.length===1?scopes[0]:null;
   const same=()=>(${formSourceRelation.toString()})(${scriptValue(original)},{document:String(performance.timeOrigin),url:location.href})==='unchanged';
   if(form!==owner||!same())return {state:'unavailable',reason:'scope-or-source-changed'};
   const within=${formSubtreeContains.toString()},resolve=${subtreeFormTarget.toString()};
   const rows=handles.map((node,i)=>{
    const x=requested[i],field=node&&resolve(node,x.kind);
    const ok=field?.isConnected&&(associated?field.form===form:within(node,form)&&within(field,form)&&
     (!(form instanceof HTMLFormElement)||!('form' in field)||field.form===form));
    if(!ok)return {ownership:'unverified',valueMatch:'unavailable'};
    const valueMatch=x.kind==='select'?(${selectMatch057.toString()})(x.mode,x.expected,(${selectedOptions057.toString()})(field,true)):
     (${formValueMatch.toString()})(field,x);
    return {ownership:'observed',valueMatch,disabled:field.matches(':disabled')};
   });
   return same()?{state:'observed',rows}:{state:'unavailable',reason:'source-changed'};
  },{owner,handles,requested,associated});
  return await same()?result:{state:'unavailable',reason:'source-changed'};
 }finally{for(const h of cleanup)await h?.dispose().catch(()=>{});}
 `,{trustedDocument:true});
 guard?.check();
 if(remaining()<1)return {state:'unavailable',reason:'deadline'};
 const sample=await client.run(code,{sensitiveCode:true,timeoutMs:remaining(),admissionGuard:guard?.check});
 guard?.check();
 if(remaining()<1)return {state:'unavailable',reason:'deadline'};
 if(sample?.state!=='observed'||sample.rows?.length!==indices.length)return {state:'unavailable',reason:'source-or-target-unresolved'};
 const rows=sample.rows.map((v,i)=>({index:indices[i],valueMatch:['match','mismatch'].includes(v?.valueMatch)?v.valueMatch:'unavailable',
  ownership:v?.ownership==='observed'?'observed':'unverified',disabled:typeof v?.disabled==='boolean'?v.disabled:null}));
 return {state:rows.some(v=>v.valueMatch==='mismatch')?'mismatch':
   rows.every(v=>v.valueMatch==='match'&&v.ownership==='observed'&&v.disabled===false)?'match':'unavailable',delayMs:delay,rows};
}

function formProviderFailureReason(error){
 const name=error?.name;
 const header=typeof error?.message==='string'?error.message.slice(0,400).split(/[\r\n]/,1)[0].replace(/^(?:locator|elementHandle)\.[a-z]+:\s*/i,''):'';
 if(name==='TimeoutError'||/^Timeout[ .\d]+ms exceeded\b/i.test(header))return 'timeout';
 if(/^(?:Execution context was destroyed|Cannot find context with specified id|Navigating frame was detached)\b/i.test(header))return 'navigation';
 if(/^(?:Element is not attached|Element was detached)\b/i.test(header))return 'element-detached';
 if(/^Target page, context or browser has been closed\b/i.test(header))return 'target-closed';
 return 'provider-error';
}
const formFailureReasons=['timeout','navigation','element-detached','target-closed','provider-name-collision','provider-error'];
export function formFailureReason058(reason){return formFailureReasons.includes(reason)?reason:undefined;}
export function formCleanupReceipt058(receipt){
 const attempted=dataProperty066(receipt,'attempted'),failed=dataProperty066(receipt,'failed');
 // Scope, selected node and derived field handle.
 if(!Number.isSafeInteger(attempted)||attempted<0||attempted>3||!Number.isSafeInteger(failed)||failed<0||failed>attempted)return;
 return {state:failed?'failed':'complete',attempted,failed};
}
// Serialized into the page. Check the original element and source in the same
// evaluation turn that writes, then stop dispatching events if either changes.
export function nativeFormFill(node,{expected,original,remainingMs,scope,scopeMode}){
 const deadline=performance.now()+remainingMs;
 if(!Number.isFinite(remainingMs)||remainingMs<=0)return {reason:'FORM_DEADLINE_EXPIRED'};
 const connected=Object.getOwnPropertyDescriptor(Node.prototype,'isConnected').get;
 const owner=Object.getOwnPropertyDescriptor(Node.prototype,'ownerDocument').get;
 const current=()=>connected.call(node)&&owner.call(node)===document&&connected.call(scope)&&owner.call(scope)===document&&
  String(performance.timeOrigin)===original.document&&location.href===original.url;
 if(!current())return {reason:'FORM_SOURCE_CHANGED'};
 if(performance.now()>=deadline)return {reason:'FORM_DEADLINE_EXPIRED'};
 const isInput=node instanceof HTMLInputElement;
 const isTextArea=node instanceof HTMLTextAreaElement;
 if(!isTextArea&&(!isInput||!['text','search','tel','url','email','password'].includes(node.type))){
  return {reason:'FIELD_NATIVE_FILL_UNSUPPORTED'};
 }
 const prototype=isInput?HTMLInputElement.prototype:HTMLTextAreaElement.prototype;
 const ep=Element.prototype,np=Node.prototype;
 const assigned=Object.getOwnPropertyDescriptor(ep,'assignedSlot')?.get;
 const parent=Object.getOwnPropertyDescriptor(np,'parentElement').get;
 const composedParent=element=>assigned?.call(element)??parent.call(element)??np.getRootNode.call(element).host;
 const formOwner=Object.getOwnPropertyDescriptor(prototype,'form').get;
 const inScope=()=>{
  if(scopeMode==='form-associated')return formOwner.call(node)===scope;
  if(Node.prototype.contains.call(scope,node))return true;
  for(let element=composedParent(node);element;element=composedParent(element))if(element===scope)return true;
  return false;
 };
 if(!inScope())return {reason:'FIELD_OWNER_OR_SOURCE_CHANGED'};
 let inert=false;
 for(let element=node;element;element=composedParent(element))if(ep.hasAttribute.call(element,'inert')){inert=true;break;}
 const style=getComputedStyle(node);
 if(node.matches(':disabled, [readonly]')||node.readOnly||inert||
    !node.getClientRects().length||style.visibility!=='visible'){
  return {reason:'FIELD_NATIVE_FILL_NOT_EDITABLE'};
 }
 if(node.maxLength>=0&&expected.length>node.maxLength)return {reason:'FIELD_NATIVE_FILL_MAX_LENGTH'};
 Object.getOwnPropertyDescriptor(prototype,'value').set.call(node,expected);
 node.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
 const changeDispatched=current()&&inScope()&&performance.now()<deadline;
 if(changeDispatched)node.dispatchEvent(new Event('change',{bubbles:true}));
 return {applied:true,changeDispatched,scopeIntact:current()&&inScope()};
}
const fieldEligibilityReasons=['FIELD_TRANSPARENT','FIELD_INERT','FIELD_HIDDEN','FIELD_ARIA_DISABLED','FIELD_READ_ONLY','FIELD_DISABLED','FIELD_ELIGIBILITY_UNAVAILABLE'];
function fieldIssue(el,allowTransparent,probe){
 const state=probe(el);
 if(!state?.complete)return 'FIELD_ELIGIBILITY_UNAVAILABLE';
 if(state.disabled)return 'FIELD_DISABLED';
 if(state.inert)return 'FIELD_INERT';
 if(state.ariaDisabled)return 'FIELD_ARIA_DISABLED';
 if(Element.prototype.getAttribute.call(el,'aria-readonly')?.trim().toLowerCase()==='true')return 'FIELD_READ_ONLY';
 if(state.hidden)return 'FIELD_HIDDEN';
 if(state.transparent&&!allowTransparent)return 'FIELD_TRANSPARENT';
 return null;
}
const nativeFormPreDispatch=['FORM_SOURCE_CHANGED','FORM_DEADLINE_EXPIRED','FIELD_OWNER_OR_SOURCE_CHANGED',
 'FIELD_NATIVE_FILL_UNSUPPORTED','FIELD_NATIVE_FILL_NOT_EDITABLE','FIELD_NATIVE_FILL_MAX_LENGTH'];
const formPreDispatch=new Set([...nativeFormPreDispatch,...fieldEligibilityReasons,'FIELD_PROVIDER_NAME_COLLISION','FIELD_VALUE_INVALID','FIELD_MAX_LENGTH','FORM_SCOPE_NOT_UNIQUE','FORM_SCOPE_NOT_FOUND','FIELD_SCAN_LIMIT',
 'FIELD_NOT_FOUND','FIELD_COMMAND_TARGET_UNRESOLVED','FIELD_NOT_UNIQUE','FIELD_NOT_UNIQUE_OR_NOT_OWNED','FORM_SCOPE_NOT_FORM_OR_STALE','FIELD_RESOLUTION_FAILED','FORM_SOURCE_UNAVAILABLE_BEFORE_DISPATCH']);
async function observeFormSource(client,tabId,original,guard,deadline){
 const remaining=deadline-performance.now();
 if(!guard||remaining<50)return 'unavailable';
 try{
  guard.check();
  const left=Math.floor(deadline-performance.now());if(left<50)return 'unavailable';
  const point=await client.effectIdentity(tabId,guard,{timeoutMs:Math.min(2500,left)});
  guard.check();
  return formSourceRelation(original,point);
 }catch{return 'unavailable';}
}
export const routineMethods={
 async routineAction(tabId,o={}){
  const routineReceipt=randomUUID();
  const timeout=actionSpec(o),dialog=o.dialog??null,popupMs=o.observePopupMs??0;
  const guard=(popupMs||o.diagnoseInput)&&this.leases?.has(tabId)?originalClaimGuard083(this,tabId):null;
  let diagnostic,source;
  if(o.diagnoseInput){
   diagnostic={kind:'routine-input',phase:'pre-action',state:'unavailable',stability:'not-observed'};
   let measured;
   try{measured=await this.preflight(tabId,{target:o.target,maxCandidates:1},guard??undefined);}catch{}
   guard?.check();
   if(typeof measured?.source?.document==='string'&&typeof measured.source.url==='string'&&!measured.sourceChanged){
    source={effectDocument:measured.source.document,url:measured.source.url};
    const item=measured.count===1?measured.candidates?.[0]:null;
    const doc=item?.interactionHints?.document;
    diagnostic={...diagnostic,state:'observed',matches:measured.count,
     ...(formRoute(item?.context)?{formSubmission:formRoute(item.context)}:{}),
     ...(item?{visible:item.visible??null,inViewport:item.inViewport??null}:{}),
     ...(doc?{visibility:doc.visibility,hasFocus:doc.hasFocus}:{}),
     ...(item?.hitTest?.state?{hitState:item.hitTest.state}:{})};
   }
  }
  const expected=guard&&typeof guard.generation==='string'?{binding:guard.connection,tabId,generation:guard.generation}:null;
  const popupRegistration=expected
   ?`popupCount?(${rememberScopedPopups092.toString()})(target,popups,${scriptValue(randomUUID())},${scriptValue(expected)}):[]`
   :'[]';
  const code=`async target=>{
   const dialogs=[],pending=[],popups=[];let popupCount=0;
   const pageCount=()=>target.context?.().pages?.().length??null;
   const pagesBefore=${popupMs}?pageCount():null;
   const onPopup=page=>{popupCount=Math.min(1000,popupCount+1);if(popups.length<8)popups.push(page);};
   const onDialog=d=>{
    const entry={type:d.type(),disposition:${scriptValue(dialog?.action??'')},state:'resolving'};
    dialogs.push(entry);
    const operation=(${scriptValue(dialog?.action)}==='accept'?d.accept(${scriptValue(dialog?.promptText)}):d.dismiss()).then(()=>{entry.state='resolved'},()=>{entry.state='failed'});
    pending.push(operation);
   };
   if(${!!dialog})target.on('dialog',onDialog);
   if(${popupMs})target.on('popup',onPopup);
   try{
    try{${command(o,timeout)};}catch(error){
     const message=String(error?.message??'').slice(0,16384);
     const reason=/strict mode violation/i.test(message)?'ambiguous':
      /intercepts pointer events/i.test(message)?'intercepted':
      /invalid selector|while parsing|is not a valid selector|unexpected token|unknown engine/i.test(message)?'syntax':
      error?.name==='TimeoutError'?'timeout':'unconfirmed';
     await Promise.allSettled(pending);
     return {verified:false,routineReceipt:${scriptValue(routineReceipt)},reason};
    }
    await Promise.all(pending);
    if(dialogs.some(d=>d.state==='failed'))throw Error('Dialog resolution failed');
    if(${popupMs})await target.waitForTimeout(${popupMs});
    const references=${popupRegistration};
    const pagesAfter=${popupMs}?pageCount():null;
    return {verified:true,dispatch:'command-completed',applicationPostcondition:'not-checked',dialogs,
     ...(${popupMs}?{popupObservation:{state:popupCount?'observed':'not-observed',count:popupCount,references,
      referenceCoverage:!popupCount?'none-observed':references.length===popupCount?'all-observed':references.length?'partial':'unavailable',
      pageInventory:{before:pagesBefore,after:pagesAfter,scope:'Playwright context only; count changes do not identify a popup or any native Chrome tab.'},
      ...(!references.length?{next:'Inspect the same tab and a separately authorized browser inventory before deciding whether to repeat the action.'}:{}),
      scope:'Playwright Page popup events during this action and its bounded follow-up. No tab was claimed or closed.'}}:{}),
     navigation:${scriptValue(['back','forward','reload'].includes(o.kind))}?'document may have changed':'not-assumed'};
   }finally{
    if(${!!dialog})target.off('dialog',onDialog);
    if(${popupMs})target.off('popup',onPopup);
   }}`;
  try{
   const reply=await this.effect(tabId,{...(o.id?{id:o.id}:{}),summary:`Routine ${o.kind} input`,code,...(popupMs?{timeoutMs:timeout+popupMs+5000}:{})},guard??undefined,source,{checkActionResult:result=>{
    if(result?.routineReceipt!==routineReceipt)return;
    const reason=['ambiguous','intercepted','syntax','timeout'].includes(result.reason)?result.reason:'unconfirmed';
    throw Object.assign(Error('Routine input '+reason+'. Verify the original target and effect before further input.'),{
     code:'ROUTINE_INPUT_'+reason.toUpperCase(),effectUnknown:true,dispatch:'attempted-effect-unknown',
     diagnostic:{providerStage:'locator-'+reason+'-reported',reason}});
   }});
   return diagnostic?{...reply,inputDiagnostic:diagnostic}:reply;
  }catch(error){
   if(error?.effectUnknown===true){
    error.tabId=tabId;
    error.actionFollowup='same-tab-read';
    const message=typeof error.message==='string'?error.message.slice(0,2048):'';
    const syntax=error.code==='ROUTINE_INPUT_SYNTAX'||playwrightSelectorSyntaxError(message);
    const interception=error.code==='ROUTINE_INPUT_INTERCEPTED'||/^\s*(?:-\s*)?.{0,500}\bintercepts pointer events\b/im.test(message);
    const targetAmbiguous=error.code==='ROUTINE_INPUT_AMBIGUOUS'||/\bstrict mode violation\b[^\r\n]{0,1024}\bresolved to (?:[2-9]|[1-9]\d+) elements\b/i.test(message);
    const targetWait=error.code==='ROUTINE_INPUT_TIMEOUT'||/(?:locator\.[a-z]+: Timeout \d+ms exceeded|waiting for (?:locator|getBy[A-Z]))/i.test(message);
    error.diagnostic={...(diagnostic??{kind:'routine-input',phase:'pre-action',state:'not-requested'}),
     ...error.diagnostic,
     lastProvenPhase:error.phase??'dispatch-acknowledgement-unavailable',
     nextMethod:syntax||interception||targetAmbiguous||targetWait?'browser.controlCandidates':'browser.readPage',
     ...(syntax?{providerStage:'locator-syntax-reported'}:interception?{providerStage:'pointer-interception-reported'}:targetAmbiguous?{providerStage:'locator-ambiguity-reported'}:targetWait?{providerStage:'locator-wait-reported'}:{}),
     next:syntax?'Check the effect first, then correct the selector syntax. A parser error does not establish an absent target.':
      interception?'Verify the effect and inspect the original target for an overlay. A pointer interception report does not establish the final state.':
      targetAmbiguous?'Inspect the original tab and narrow the locator to one intended target before retrying. Verify the effect of the original request first.':
      targetWait?'Verify the original tab and intended effect, then inspect candidate visibility, stability and hit testing before retrying.':
      error.diagnostic?.next??'In the original claimed tab, read the specific result region and check the intended postcondition. Inspect any popup separately before repeating. Recorded visibility, focus and hit state do not establish the cause.'};
   }
   throw error;
  }
 },
 async claimScopedPopup(tabId,{ref}={}){
  const guard=originalClaimGuard083(this,tabId);
  await this.verifyOriginalWatchClaim(guard);
  const binding=await this.pageProviderBinding092?.();
  if(binding!==guard.connection||!binding||typeof guard.generation!=='string')
   throw fail('PROVIDER_CAPABILITY_UNAVAILABLE','Scoped popup handoff requires the original Playwright Page connection and claim');
  guard.check();
  const association=await this.pageProviderCall092('popup.resolve',binding,{tabId,popupRef:ref,claimGeneration:guard.generation},{admissionGuard:guard.check});
  guard.check();
  if(!Number.isSafeInteger(association?.tabId)||association.openerTabId!==tabId||association.connectionDocument!==binding||this.leases.get(association.tabId)?.owned===true)
   throw fail('POPUP_NOT_CURRENT','Popup handoff is unavailable for this claim');
  const previous=this.leases.get(association.tabId);
  const lease=await this.claim(association.tabId,{owned:false},guard.check);
  if(!previous)lease.scopedPopup={ref,openerTabId:tabId,openerGeneration:guard.generation};
  try{await this.persistLeases(association.tabId);}catch(error){
   if(this.leases.get(association.tabId)===lease){
    if(previous)this.leases.set(association.tabId,previous);
    else this.leases.delete(association.tabId);
   }
   throw error;
  }
  return {kind:'routine-popup-handoff',association,lease,ownership:'borrowed'};
 },
 async closeScopedPopup(tabId,{ref,acknowledgeClose,closeBorrowed=false}={}){
  if(typeof closeBorrowed!=='boolean'||acknowledgeClose!==true||typeof ref!=='string'||!/^[a-f0-9-]{36}:[0-7]$/.test(ref))
   throw fail('POPUP_CLOSE_INVALID','Supply the observed popup ref and acknowledgeClose:true');
  const guard=originalClaimGuard083(this,tabId);
  await this.verifyOriginalWatchClaim(guard);
  const binding=await this.pageProviderBinding092?.();
  if(binding!==guard.connection||!binding||typeof guard.generation!=='string')
   throw fail('PROVIDER_CAPABILITY_UNAVAILABLE','Scoped popup close requires the original Playwright connection and opener claim');
  const request={tabId,popupRef:ref,claimGeneration:guard.generation};
  const association=await this.pageProviderCall092('popup.resolve',binding,request,{admissionGuard:guard.check});
  const child=this.leases.get(association.tabId);
  const provenance=child?.scopedPopup;
  const borrowed=closeBorrowed&&child?.owned===false&&child.connectionDocument===binding&&
   provenance?.ref===ref&&provenance.openerTabId===tabId&&provenance.openerGeneration===guard.generation?
   originalClaimGuard083(this,association.tabId):null;
  const admit=()=>{
   guard.check();
   borrowed?.check();
   if(association.openerTabId!==tabId||association.connectionDocument!==binding||
      !Number.isSafeInteger(association.tabId)||this.leases.has(association.tabId)&&!borrowed)
    throw fail('POPUP_ALREADY_CLAIMED','Use an unclaimed Page or explicitly close the exact active popup handoff');
  };
  admit();
  if(borrowed)await this.verifyOriginalWatchClaim(borrowed);
  const closed=await this.pageProviderCall092('popup.close',binding,request,{admissionGuard:admit});
  if(!borrowed||closed?.closed!==true||closed.tabId!==association.tabId)return closed;
  try{
   borrowed.check();
   this.leases.delete(closed.tabId);
   await this.persistLeases();
   return {...closed,borrowedClaim:'removed'};
  }catch{return {...closed,borrowedClaim:'local-reconciliation-required'};}
 },
 async fillForm(tabId,options={}){
  allowed(options,['id','scope','stages','timeoutMs','scopeMode','valueVerification','finalVerification','finalDelayMs']);
  const {id,scope,stages,timeoutMs=10000,scopeMode='subtree',valueVerification='observe'}=options;
  if(!['observe','require-match'].includes(valueVerification))throw Error('Invalid valueVerification');
  if(!['subtree','form-associated'].includes(scopeMode))throw Error('Invalid scope mode');if(id!==undefined&&!/^[A-Za-z0-9_-]{1,90}$/.test(id))throw Error('Invalid id');string(scope,'scope');integer(timeoutMs,'timeoutMs',30000);if(!Array.isArray(stages)||!stages.length||stages.length>10)throw Error('Invalid stages');let count=0;
  for(const stage of stages){if(!Array.isArray(stage)||!stage.length||stage.length>50)throw Error('Invalid stage');for(const field of stage){allowed(field,['target','kind','value','by','fillMethod','allowTransparentTarget']);if(field.allowTransparentTarget!==undefined&&typeof field.allowTransparentTarget!=='boolean')throw Error('Invalid transparent target permission');locator(field.target,'form');if(!['fill','select','check','uncheck'].includes(field.kind))throw Error('Invalid field kind');if(field.fillMethod!==undefined&&(field.kind!=='fill'||!['playwright','native-dom'].includes(field.fillMethod)))throw Error('Invalid fill method');if(field.kind==='select')select057(field.value,field.by);else if(field.by!==undefined||(field.kind==='fill'?typeof field.value!=='string'||field.value.length>100000:field.value!==undefined))throw Error('Invalid field value');count++;}}if(count>100)throw Error('Too many fields');
  const {finalVerification=valueVerification==='require-match'&&count>1,finalDelayMs=finalVerification?Math.min(180,Math.floor(timeoutMs/5)):0}=options;
  if(typeof finalVerification!=='boolean'||!Number.isSafeInteger(finalDelayMs)||finalDelayMs<0||finalDelayMs>5000||finalDelayMs>=timeoutMs||!finalVerification&&options.finalDelayMs!==undefined)
   throw Error('A final delay requires final verification and remaining budget');
  const indices=finalFieldOrdinals(stages);
 if(!indices)throw Error('Missing form targets');
 const batchId=id??randomUUID();
  const ops=stages.flatMap((stage,s)=>stage.map((f,i)=>({s,i,expr:locator(f.target,'form'),associatedExpr:locator({...f.target,nth:undefined},'target'),nth:f.target.nth,kind:f.kind,allowTransparent:f.allowTransparentTarget===true,value:f.value,fillMethod:f.kind==='fill'?(f.fillMethod??'playwright'):undefined,selection:f.kind==='select'?select057(f.value,f.by):null})));
  const results=ops.map((x,n)=>({stage:x.s,index:x.i,state:'not-attempted',commandState:'not-attempted',operationId:`${batchId}_${n}`,...(x.fillMethod?{fillMethod:x.fillMethod}:{})}));
  const end=performance.now()+timeoutMs;
  const guard=this.leases?originalClaimGuard083(this,tabId):undefined;
  let trusted,original,initialFailure;
  try{
   const snapshot=await this.effectIdentity(tabId,guard,{includeObservation:true,timeoutMs:Math.max(1,Math.floor(end-performance.now()))});
   trusted={document:snapshot.document,url:snapshot.url};original=snapshot.observation;
  }catch(error){initialFailure=formProviderFailureReason(error);}
  guard?.check();
  let stopCode=null;
  if(formSourceRelation(original,original)==='unavailable'){
   stopCode='FORM_SOURCE_UNAVAILABLE_BEFORE_DISPATCH';
   Object.assign(results[0],{errorCode:stopCode,sourceRelation:'unavailable',failurePhase:'pre-dispatch',failureReason:initialFailure??'provider-error'});
  }
  for(let n=0;n<ops.length&&!stopCode;n++){
   const slotMs=Math.floor(end-performance.now());
   if(slotMs<=0){stopCode='FORM_DEADLINE_EXPIRED';break;}
   const x=ops[n],field=results[n];
   const code=`async target=>{
    const handles=new Set(),cleanup={state:'complete',attempted:0,failed:0};
    const dispose=async h=>{handles.delete(h);cleanup.attempted++;try{await h.dispose();}catch{cleanup.failed++;cleanup.state='failed';}};
    const now=typeof performance==='object'&&typeof performance?.now==='function'?()=>performance.now():()=>Date.now();
    const deadline=now()+${slotMs},remaining=()=>Math.floor(deadline-now()),budget=()=>Math.max(1,remaining());
    const failureReason=(${formProviderFailureReason.toString()});
    const trustedSource=async()=>{
     try{return {sourceRelation:(${formSourceRelation.toString()})(${scriptValue(trusted)},await readTrustedTarget())};}
     catch(error){return {sourceRelation:'unavailable',failureReason:failureReason(error)};}
    };
    const source=async()=>{
     const checked=await trustedSource();if(checked.sourceRelation!=='unchanged')return checked;
     try{return {sourceRelation:(${formSourceRelation.toString()})(${scriptValue(original)},await target.evaluate(()=>({document:String(performance.timeOrigin),url:location.href})))};}
     catch(error){return {sourceRelation:'unavailable',failureReason:failureReason(error)};}
    };
    const pre=(code,hints,sourceRelation,reason)=>({verified:true,dispatch:'not-attempted',preDispatchFailure:code,cleanup,...(hints?{candidateHints:hints}:{}),sourceRelation,...(reason?{failureReason:reason}:{})});
    const sourceFailure=sample=>sample.sourceRelation==='unavailable'
     ?pre('FORM_SOURCE_UNAVAILABLE_BEFORE_DISPATCH',null,'unavailable',sample.failureReason??'provider-error')
     :pre('FORM_SOURCE_CHANGED',null,sample.sourceRelation);
    const hints=async loc=>{try{return await loc.evaluateAll((${formHints079.toString()}));}catch{return {unavailable:true};}};
    try{
     let loc,form,formHandle,candidates,selected=null,nativeEvents;
     try{
      const initial=await source(),before=initial.sourceRelation;if(before!=='unchanged')return sourceFailure(initial);
      form=target.locator(${scriptValue(scope)});if(await form.count()!==1)return pre('FORM_SCOPE_NOT_UNIQUE',await hints(form),before);
      // elementHandle also asks the provider for geometry, which a named input may conceal.
      [formHandle]=await form.first().elementHandles();if(!formHandle)return pre('FORM_SCOPE_NOT_FOUND');handles.add(formHandle);
      if(${scriptValue(scopeMode)}==='form-associated'){
       const fh=formHandle;
       candidates=${x.associatedExpr};if(await candidates.count()>10000)return pre('FIELD_SCAN_LIMIT');
       const found=await candidates.evaluateAll((${formAssociated058.toString()}),{form:fh,element:null,nth:${scriptValue(x.nth??null)}});
       if(found.error)return pre(found.error,await hints(candidates));
       loc=await candidates.nth(found.index).elementHandle({timeout:budget()});if(!loc)return pre('FIELD_NOT_FOUND');handles.add(loc);
       if(!await form.evaluateAll((nodes,original)=>nodes.length===1&&nodes[0]===original,fh))return pre('FIELD_OWNER_OR_SOURCE_CHANGED');
       const current=await candidates.evaluateAll((${formAssociated058.toString()}),{form:fh,element:loc,nth:${scriptValue(x.nth??null)}});
       if(current.error)return pre(current.error==='FIELD_SCAN_LIMIT'?current.error:'FIELD_OWNER_OR_SOURCE_CHANGED');
      }else{
       const candidate=candidates=${x.expr};if(await candidate.count()!==1)return pre('FIELD_NOT_UNIQUE',await hints(candidate),before);
       loc=await candidate.elementHandle({timeout:budget()});if(!loc)return pre('FIELD_NOT_FOUND');handles.add(loc);
       ${x.fillMethod==='native-dom'?'':`const direct=await loc.evaluate((${directNativeField.toString()}));
       if(!direct){
        selected=loc;
        const bound=await selected.evaluateHandle((${subtreeFormTarget.toString()}),${scriptValue(x.kind)});
        handles.add(bound);loc=bound.asElement();
        if(!loc)return pre('FIELD_COMMAND_TARGET_UNRESOLVED');
       }`}
      }
     }catch(error){return pre('FIELD_RESOLUTION_FAILED',{unavailable:true},undefined,failureReason(error));}
     // Check provider identity around the page's synchronous field observation.
     const inspectField=async readValue=>{try{
      const before=await trustedSource();
      if(before.sourceRelation!=='unchanged')return {...before,ownerIntact:false};
      const sample=await (selected??loc).evaluate((node,{form,bound,readValue})=>{
       const sourceAtSample=()=>(${formSourceRelation.toString()})(${scriptValue(original)},{document:String(performance.timeOrigin),url:location.href});
       const sourceBefore=sourceAtSample();
       if(sourceBefore!=='unchanged')return {sourceRelation:sourceBefore,ownerIntact:false};
       let ownerIntact=false,valueMatch='unavailable',optionState=null,notEditable=null;
       try{
        const within=(${formSubtreeContains.toString()});
        if(bound)ownerIntact=within(node,form)&&within(bound,form)&&(${subtreeFormTarget.toString()})(node,${scriptValue(x.kind)})===bound;
        else if(${scriptValue(scopeMode)}==='form-associated'){
         const connected=Object.getOwnPropertyDescriptor(Node.prototype,'isConnected').get;
         const tag=Object.getOwnPropertyDescriptor(Element.prototype,'tagName').get.call(node);
         const type={INPUT:HTMLInputElement,SELECT:HTMLSelectElement,TEXTAREA:HTMLTextAreaElement,BUTTON:HTMLButtonElement}[tag];
         ownerIntact=connected.call(node)&&connected.call(form)&&!!type&&Object.getOwnPropertyDescriptor(type.prototype,'form').get.call(node)===form;
        }else ownerIntact=within(node,form);
        const field=bound??node;
        if(${finalVerification||valueVerification==='require-match'}&&form instanceof HTMLFormElement&&'form'in field&&field.form!==form)ownerIntact=false;
        if(ownerIntact&&!readValue){
         const matches=Element.prototype.matches;
         notEditable='FIELD_ELIGIBILITY_UNAVAILABLE';
         notEditable=(${fieldIssue.toString()})(field,${x.allowTransparent},${actionEligibility.toString()});
         if(!notEditable&&${scriptValue(x.kind)}==='fill'&&matches.call(field,'textarea[readonly], input[readonly]:read-only')&&
           !matches.call(field,'input:is([type=button],[type=checkbox],[type=radio],[type=submit],[type=reset],[type=file],[type=image],[type=range],[type=color],[type=hidden])'))notEditable='FIELD_READ_ONLY';
        }
        if(ownerIntact&&readValue){
         ${x.selection?`optionState=(${selectedOptions057.toString()})(field,true);`:`valueMatch=(${formValueMatch.toString()})(field,${scriptValue({kind:x.kind,expected:x.value})});`}
        }
       }catch{}
       const sourceRelation=sourceAtSample();
       if(sourceRelation!=='unchanged')return {sourceRelation,ownerIntact:false};
       return {sourceRelation,ownerIntact,valueMatch,optionState,notEditable};
      },{form:formHandle,bound:selected?loc:null,readValue});
      const after=await trustedSource();
      return after.sourceRelation==='unchanged'?sample:{...after,ownerIntact:false};
     }catch(error){return {sourceRelation:'unavailable',ownerIntact:false,failureReason:failureReason(error)};}};
     if(!await form.evaluateAll((nodes,original)=>nodes.length===1&&nodes[0]===original,formHandle))
      return pre('FIELD_OWNER_OR_SOURCE_CHANGED');
     const atDispatch=await inspectField(false);
     if(atDispatch.sourceRelation!=='unchanged')return sourceFailure(atDispatch);
     if(!atDispatch.ownerIntact)return pre('FIELD_OWNER_OR_SOURCE_CHANGED');
     if(atDispatch.notEditable)return pre(atDispatch.notEditable);
     ${x.kind==='fill'?`const issue=await loc.evaluate(${checkFieldValueSource},{value:${scriptValue(x.value)},guardProvider:${x.fillMethod==='native-dom'?'false':guardProviderSource}});
     if(issue==='field-provider-name-collision')return pre('FIELD_PROVIDER_NAME_COLLISION',null,'unchanged','provider-name-collision');
     if(issue)return pre(issue==='field-not-editable'?${scriptValue(x.fillMethod==='native-dom'?'FIELD_NATIVE_FILL_NOT_EDITABLE':'FIELD_READ_ONLY')}:issue==='field-max-length'?${scriptValue(x.fillMethod==='native-dom'?'FIELD_NATIVE_FILL_MAX_LENGTH':'FIELD_MAX_LENGTH')}:'FIELD_VALUE_INVALID');`:''}
     ${x.selection?`if(!await loc.evaluate(${unambiguousOption.toString()},${scriptValue({mode:x.selection.mode,value:x.value})}))return pre('FIELD_OPTION_NOT_UNIQUE');`:''}
     if(remaining()<=0)return pre('FORM_DEADLINE_EXPIRED');
     // Recheck the locator, actual field, ownership, page and effective
     // visibility after the last asynchronous value/option checks.
     const issueBeforeWrite=await candidates.evaluateAll((nodes,{form,selected,loc})=>{
      if((${formSourceRelation.toString()})(${scriptValue(original)},{document:String(performance.timeOrigin),url:location.href})!=='unchanged')return 'FORM_SOURCE_CHANGED';
      if(${scopeMode==='form-associated'}){
       const checked=(${formAssociated058.toString()})(nodes,{form,element:loc,nth:${scriptValue(x.nth??null)}});
       if(checked.error)return 'FIELD_OWNER_OR_SOURCE_CHANGED';
      }else{
       const within=${formSubtreeContains.toString()};
       if(nodes.length!==1||nodes[0]!==(selected??loc)||!within(loc,form)||
        selected&&(!within(selected,form)||(${subtreeFormTarget.toString()})(selected,${scriptValue(x.kind)})!==loc)||
        ${finalVerification||valueVerification==='require-match'}&&form instanceof HTMLFormElement&&'form'in loc&&loc.form!==form)return 'FIELD_OWNER_OR_SOURCE_CHANGED';
      }
      return (${fieldIssue.toString()})(loc,${x.allowTransparent},${actionEligibility.toString()});
     },{form:formHandle,selected,loc}).catch(()=>'FIELD_ELIGIBILITY_UNAVAILABLE');
     if(issueBeforeWrite)return pre(issueBeforeWrite);
     if(remaining()<=0)return pre('FORM_DEADLINE_EXPIRED');
     try{
      ${x.fillMethod==='native-dom'?
       `const result=await loc.evaluate((node,args)=>{
         const issue=(${fieldIssue.toString()})(node,${x.allowTransparent},${actionEligibility.toString()});
         if(issue)return {reason:issue};
         return (${nativeFormFill.toString()})(node,args);
        },{...${scriptValue({expected:x.value,original,scopeMode})},remainingMs:remaining(),scope:formHandle});
        if(${scriptValue([...nativeFormPreDispatch,...fieldEligibilityReasons])}.includes(result?.reason)){const sample=await source();return pre(result.reason,null,sample.sourceRelation,sample.failureReason);}
        if(result?.applied!==true||typeof result.changeDispatched!=='boolean'||typeof result.scopeIntact!=='boolean')throw Error('Native setter receipt unavailable');
        nativeEvents={input:true,change:result.changeDispatched,scopeIntact:result.scopeIntact};`:
       `await loc.${x.kind==='select'?'selectOption':x.kind}(${['fill','select'].includes(x.kind)?scriptValue(x.kind==='select'?x.selection.argument:x.value)+',':''}{timeout:budget()});`}
     }catch(error){
      const reason=failureReason(error);
      for(const h of handles)await dispose(h);
      throw Error('FIELD_EFFECT_UNKNOWN_058 reason='+reason+' cleanup_attempted='+cleanup.attempted+' cleanup_failed='+cleanup.failed);
     }
     const readValue=now()<deadline;
     const sample=await inspectField(readValue);
     const valueObservation=!readValue?'deadline-before-read':now()>=deadline?'received-after-deadline':undefined;
     let valueMatch=sample.valueMatch??'unavailable',optionReceipt;
     ${x.selection?`if(sample.ownerIntact){${selectReceiptCode057('loc',x.selection.mode,x.value,{stateExpression:'sample.optionState'})} optionReceipt=selection;valueMatch=selection.match;}`:''}
     return {verified:true,dispatch:'field-command-completed',applicationPostcondition:'not-checked',sourceRelation:sample.sourceRelation,failureReason:sample.failureReason,
      valueMatch:valueObservation?'unavailable':valueMatch,selection:valueObservation?undefined:optionReceipt,
      ...(valueObservation?{valueObservation,...(readValue&&valueMatch!=='unavailable'?{lateValueMatch:valueMatch}:{})}:{}),
      fieldOwnership:sample.ownerIntact?'observed':'unverified',cleanup,...(nativeEvents?{nativeEvents}:{})};
    }finally{for(const h of handles)await dispose(h);}
   }`;
   try{
    guard?.check();
    const effect=await this.effect(tabId,{id:field.operationId,summary:`Form field ${n}`,code,sensitiveCode:true,timeoutMs:Math.max(1,Math.floor(end-performance.now()))},guard,{effectDocument:trusted.document,url:trusted.url},{admissionGuard:()=>{
     if(performance.now()>=end)throw Object.assign(Error('Form budget expired before dispatch'),{code:'FORM_DEADLINE_EXPIRED',dispatch:'not-attempted',effectUnknown:false});
    }});
    const result=effect?.result;
    const cleanup=formCleanupReceipt058(result?.cleanup);
    if(cleanup)field.cleanup=cleanup;
    if(result?.sourceRelation)field.sourceRelation=result.sourceRelation;
    if(formFailureReason058(result?.failureReason))field.failureReason=result.failureReason;
    if(result?.dispatch==='not-attempted'&&formPreDispatch.has(result.preDispatchFailure)){
     stopCode=field.errorCode=result.preDispatchFailure;
     field.failurePhase='pre-dispatch';
     if(result.candidateHints)field.candidateHints=result.candidateHints;
     break;
    }
    const nativeEvents=result?.nativeEvents;
    if(result?.preDispatchFailure!==undefined||result?.dispatch!=='field-command-completed'||!['unchanged','url-changed','document-changed','origin-changed','unavailable'].includes(field.sourceRelation)||
       (x.fillMethod==='native-dom'&&(nativeEvents?.input!==true||typeof nativeEvents?.change!=='boolean'||typeof nativeEvents?.scopeIntact!=='boolean'))){
     field.state='uncertain';field.commandState='unknown';
     stopCode=field.errorCode='FORM_FIELD_RECEIPT_UNAVAILABLE';
     break;
    }
    field.commandState='completed';
    if(x.fillMethod==='native-dom')field.nativeEvents={input:true,change:nativeEvents.change,scopeIntact:nativeEvents.scopeIntact};
    field.valueMatch=['match','mismatch','unavailable'].includes(result?.valueMatch)?result.valueMatch:'unavailable';
    if(['deadline-before-read','received-after-deadline'].includes(result.valueObservation)){
     field.valueObservation=result.valueObservation;
     field.valueMatch='unavailable';
     if(result.valueObservation==='received-after-deadline'&&['match','mismatch'].includes(result.lateValueMatch))field.lateValueMatch=result.lateValueMatch;
    }
    if(x.selection&&result?.selection&&!field.valueObservation)field.selection=result.selection;
    else if(x.selection&&(!field.sourceRelation||field.sourceRelation==='unchanged'))field.selection={mode:x.selection.mode,observation:'unavailable',match:'unavailable',matchMeaning:'Selected option readback unavailable; application and server acceptance not checked.',applicationPostcondition:'not-checked'};
    if(field.sourceRelation&&field.sourceRelation!=='unchanged'){
     field.state='uncertain';
     if(field.sourceRelation==='unavailable'){
      const observed=await observeFormSource(this,tabId,trusted,guard,end);
      if(observed!=='unavailable')field.followupSourceRelation=observed;
     }
     const changed=field.sourceRelation!=='unavailable'||(field.followupSourceRelation&&field.followupSourceRelation!=='unchanged');
     stopCode=field.errorCode=changed?'FORM_SOURCE_CHANGED_AFTER_DISPATCH':'FORM_SOURCE_UNVERIFIED_AFTER_DISPATCH';
     break;
    }
    const fieldOwnership=dataProperty066(result,'fieldOwnership');
    if(fieldOwnership==='unverified'||x.fillMethod==='native-dom'&&!nativeEvents.scopeIntact){
     field.valueMatch='unavailable';field.state='uncertain';
     stopCode=field.errorCode='FIELD_SCOPE_CHANGED_AFTER_DISPATCH';
     break;
    }
    if(valueVerification==='require-match'&&fieldOwnership!=='observed'){
     field.valueMatch='unavailable';field.state='uncertain';
     delete field.selection;
     stopCode=field.errorCode='FIELD_SCOPE_UNVERIFIED_AFTER_DISPATCH';
     break;
    }
    if(x.fillMethod==='native-dom'&&!nativeEvents.change||valueVerification==='require-match'&&field.valueObservation){
     field.state='uncertain';
     stopCode=field.errorCode='FORM_DEADLINE_EXPIRED_AFTER_DISPATCH';
     break;
    }
    if(valueVerification==='require-match'&&field.valueMatch!=='match'){
     field.state='uncertain';
     stopCode=field.errorCode=field.valueMatch==='mismatch'?'FIELD_VALUE_MISMATCH':'FIELD_VALUE_UNVERIFIED';
     break;
    }
    field.state='completed';
   }catch(e){
    const sent=e?.dispatch!=='not-attempted'&&e?.dispatch!=='not-dispatched';
    const completed=e?.effectUnknown===false&&['completed','command-completed'].includes(e?.dispatch);
    field.state=sent?'uncertain':'not-attempted';
    field.commandState=completed?'completed':sent?'unknown':'not-attempted';
    if(completed){
     field.valueMatch='unavailable';
     if(e.phase==='journal-commit-or-cleanup')field.failurePhase=e.phase;
    }
    stopCode=field.errorCode=typeof e?.code==='string'&&/^[A-Z0-9_-]{1,100}$/.test(e.code)?e.code:'FIELD_EFFECT_UNKNOWN';
    const observation=projectCommandObservation072(e?.commandObservation);
    if(observation)field.commandObservation=observation;
    const message=dataProperty066(e,'message');
    const detail=sent&&typeof message==='string'?message.match(/\bFIELD_EFFECT_UNKNOWN_058 (?:reason=([a-z-]+)\b *)?(?:cleanup_attempted=([0-9]) cleanup_failed=([0-9])(?![\w.-]))?/):null;
    if(detail){
     const reason=formFailureReason058(detail[1]),cleanup=formCleanupReceipt058({attempted:Number(detail[2]),failed:Number(detail[3])});
     if(reason)field.failureReason=reason;
     if(cleanup)field.cleanup=cleanup;
    }
    const relation=await observeFormSource(this,tabId,trusted,guard,end);
    if(relation!=='unavailable'||sent)field.sourceRelation=relation;
    break;
   }
  }
  let finalRead={state:finalVerification?'not-reached':'not-requested'};
  if(!stopCode&&finalVerification){
   try{finalRead=await finalFormCheck(this,tabId,{guard,ops,indices,scopeMode,scope,trusted,original,end,delay:finalDelayMs});}
   catch{finalRead={state:'unavailable',reason:'observation-failed'};}
   if(finalRead.state!=='match'){
    stopCode=finalRead.state==='mismatch'?'FORM_FINAL_VALUES_MISMATCH':'FORM_FINAL_VALUES_UNVERIFIED';
    for(const [i,row] of results.entries()){
     const check=finalRead.rows?.find(x=>x.index===i);
     if(!finalRead.rows||check&&(check.valueMatch!=='match'||check.ownership!=='observed'||check.disabled!==false)){
      row.state='uncertain';row.errorCode=stopCode;
     }
    }
   }
  }
  const counts={completed:0,uncertain:0,'not-attempted':0};for(const result of results)counts[result.state]++;
  const status=counts.uncertain?'uncertain':counts.completed===results.length?'completed':counts.completed?'partial':'not-attempted';
  const firstNeverDispatched=results.findIndex(row=>row.state==='not-attempted');
  const sourceRecovery=stopCode==='FORM_SOURCE_CHANGED_AFTER_DISPATCH'||stopCode==='FORM_SOURCE_UNVERIFIED_AFTER_DISPATCH'?
   {state:'observe-original-tab',remainingFields:counts['not-attempted'],
    firstNeverDispatchedIndex:firstNeverDispatched<0?null:firstNeverDispatched,
    next:'Verify the current document, intended form and the last attempted field on the original claimed tab, including after a fragment change. Wait for the intended application result if needed. If the intended form and its current state are established, make a fresh request for the outstanding fields only.'}:null;
  // A missed observation budget does not undo a write. Count commands
  // separately from values and never automatically replay a partial form.
  const finalMiss=stopCode==='FORM_FINAL_VALUES_UNVERIFIED'||stopCode==='FORM_FINAL_VALUES_MISMATCH';
  const recovery=stopCode?{state:finalMiss?'verify-final-values':status==='partial'?'partial-input':
    status==='not-attempted'?'inspect-target':'verify-last-attempt',automaticReplay:false,
    commandsCompleted:results.filter(x=>x.commandState==='completed').length,
    firstNeverDispatchedIndex:firstNeverDispatched<0?null:firstNeverDispatched,
    next:stopCode==='FIELD_TRANSPARENT'?'Inspect the visible proxy first. Use allowTransparentTarget only on an intentionally transparent field.':
      finalMiss?'Read the current form, owners and expected values on the original claimed tab before submitting. Do not repeat completed writes.':
      'Inspect the intended document, owner and values. Reconcile any uncertain operation first. Only request fields still outstanding with a fresh budget.'}:null;
  return {kind:'form-batch',batchId,results,status,counts,stopCode,valueVerification,finalVerification,finalRead,...(recovery?{recovery}:{}),atomic:false,applicationValidation:'not-checked',...(sourceRecovery?{sourceRecovery}:{}),
   ...(stopCode==='FIELD_PROVIDER_NAME_COLLISION'?{providerRecovery:{automaticReplay:false,
    next:'Inspect the form and completed fields first. For outstanding text inputs or textareas, request fillMethod native-dom explicitly if synthetic input and change events suit the page. Verify the resulting state.'}}:{}),
   meaning:'Command, source and value are separate observations. A matched value does not prove application acceptance or persistence. Reconcile before any replay.'};
 },
 async armDialog(tabId,{ttlMs=300000}={}){
  integer(ttlMs,'ttlMs',3600000);
  const guard=originalClaimGuard083(this,tabId),lease=guard.lease;
  let w;
  try{w=await this.watch(tabId,['Page.javascriptDialogOpening','Page.javascriptDialogClosed'],{ttlMs,capacity:32,maxBytes:65536});}
  catch(error){
   error.diagnostic??={kind:'provider-capability',reason:'dialog-watch-unavailable',next:'Check watch.open and CDP support. A JavaScript dialog or beforeunload can block progress. Browser debugging permission is separate native UI. Inspect the active tab and preserve unsaved work before intervening.'};
   throw error;
  }
  try{guard.check();await this.cdp(tabId,'Page.enable',{},{admissionGuard:guard.check});guard.check();}
  catch(e){
   throw await watchSetupFailure(e,{observer:'armDialog',tabId,watch:w.handle,expiresAt:w.expiresAt},()=>this.closeWatch(w.handle));
  }
  return {kind:'routine-dialog-watch',tabId,connectionDocument:lease.connectionDocument,watch:w.handle,expiresAt:w.expiresAt};
 },
 async dialogStatus(h){handleCheck(this,h,'routine-dialog-watch');const r=await this.readWatch(h.watch,{after:0,limit:32});let open=null;for(const e of Array.isArray(r.entries)?r.entries:[]){if(e.method==='Page.javascriptDialogOpening')open={seq:e.seq,type:e.params?.type,message:e.params?.message,defaultPrompt:e.params?.defaultPrompt};if(e.method==='Page.javascriptDialogClosed')open=null;}return {kind:'routine-dialog-status',pending:open,closed:r.closed,reset:r.reset,dropped:r.dropped,complete:!r.closed&&!r.reset&&!r.dropped&&!r.rejected&&!r.next&&Array.isArray(r.entries),scope:'JavaScript dialogs observed by this watch; not OS or browser security UI'};},
 async resolveDialog(h,{seq,action,promptText}={}){const guard=handleCheck(this,h,'routine-dialog-watch');integer(seq,'seq',Number.MAX_SAFE_INTEGER);if(!['accept','dismiss'].includes(action)||promptText!==undefined&&(action!=='accept'||typeof promptText!=='string'||promptText.length>10000))throw Error('Invalid dialog resolution');const s=await this.dialogStatus(h);guard.check();if(!s.complete||s.pending?.seq!==seq)throw fail('DIALOG_NOT_CURRENT','Current dialog cannot be established');await this.cdp(h.tabId,'Page.handleJavaScriptDialog',{accept:action==='accept',...(promptText!==undefined?{promptText}:{})},{admissionGuard:guard.check});return {kind:'routine-dialog-resolution',seq,dispatch:'command-completed',action};},
 async closeDialogWatch(h){handleCheck(this,h,'routine-dialog-watch');return this.closeWatch(h.watch);},
 async findTargets(tabId,options={}){
  if(Object.keys(options).some(key=>!Object.hasOwn(routineSchemas.findTargets.properties,key)))throw fail('INVALID_FIND_TARGETS_OPTIONS','Unknown findTargets option');
  const {selector=null,scope='body',frameId,field='text',match=null,role=null,name=null,depth=32,boxes=false,maxItems=25,scanLimit=1000,maxMs=1000,maxValueChars=2048,ttlMs=300000}=options;
  if(await this.pageProviderBinding092?.()){
   originalClaimGuard083(this,tabId).check();
   throw scopedControlCapability100('findTargets');
  }
  if(selector!==null)string(selector,'selector',512);string(scope,'scope',512);if(role!==null)string(role,'role',64);if(name!==null)string(name,'name',2048);if(match!==null||field!=='text'){if(role!==null||name!==null||boxes||depth!==32)throw Error('Field matching cannot be combined with semantic options');const query=selector?(scope?`:is(${scope}) :is(${selector})`:selector):scope;const r=await this.extractTargets(tabId,{selector:query,frameId,field,match,maxItems,scanLimit,maxValueChars,ttlMs});return {...r,kind:'routine-find'};}
  if(!Number.isSafeInteger(depth)||depth<0||depth>100||typeof boxes!=='boolean')throw Error('Invalid depth or boxes');integer(maxItems,'maxItems',100);integer(scanLimit,'scanLimit',10000);integer(maxMs,'maxMs',5000);integer(maxValueChars,'maxValueChars',10000);if(!Number.isSafeInteger(ttlMs)||ttlMs<1000||ttlMs>3600000)throw Error('Invalid ttlMs');const lease=this.leases.get(tabId);if(!lease)throw Error('Explicit claim required');const req={selector,scope,role,name,depth,boxes,maxItems,scanLimit,maxMs,maxValueChars,ttlMs,includeName:true};const r=await this.evaluateIsolated(tabId,{frameId,expression:`(${routineFindRuntime.toString()})(${scriptValue(req)},(${domNative057.toString()})())`,maxChars:1000000,timeoutMs:maxMs+1000});if(r.truncated||!r.value)throw Error('Search result unavailable');return {kind:'routine-find',targets:r.value.rows.map(row=>({kind:'dom-target-reference',session:this.session,connectionDocument:lease.connectionDocument,tabId,frameId:r.frameId,document:r.value.document,url:r.value.url,...row})),coverage:{visited:r.value.visited,truncated:r.value.truncated,elapsedMs:r.value.elapsedMs,depthLimited:r.value.depthLimited,oversize:r.value.oversize,nameUncertain:r.value.nameUncertain,...(name!==null?{nameFilter:{basis:'dom-approximation',computed:false,state:r.value.rows.length?'approximate-matches':'no-approximate-match',nextMethod:'browser.observeAria'},next:'Verify the selected scope with observeAria or a browser-native locator. A DOM approximation alone cannot establish a computed name or its absence.'}:{}),roleAndName:'Bounded DOM approximation, not the browser accessibility tree or full accessible-name algorithm',textCollection:'textContent and label reads may traverse more than scanLimit before truncation',frames:'Selected frame only; no shadow-root traversal',boxes:'Viewport CSS pixels; point-in-time only'}};
 },
 async armPopups(tabId,{ttlMs=300000}={}){integer(ttlMs,'ttlMs',3600000);const lease=this.leases?.get(tabId);if(!lease)throw Error('Explicit claim required');const w=await this.bridgeCall('watch.open',{scope:'profile',watchClaimTabId:tabId,nativeEvent:'tabs.onCreated',ttlMs,capacity:64,maxBytes:131072,expectedConnectionDocument:lease.connectionDocument});return {kind:'routine-popup-watch',tabId,connectionDocument:lease.connectionDocument,watch:w.handle,expiresAt:w.expiresAt};},
 async popupStatus(h){handleCheck(this,h,'routine-popup-watch');const r=await this.readWatch(h.watch,{after:0,limit:64});const popups=(Array.isArray(r.entries)?r.entries:[]).flatMap(e=>{const t=e.params?.[0];return t?.openerTabId===h.tabId&&Number.isSafeInteger(t.id)?[{seq:e.seq,tabId:t.id,openerTabId:t.openerTabId}]:[];});return {kind:'routine-popup-status',popups,complete:!r.closed&&!r.reset&&!r.dropped&&!r.rejected&&!r.next&&Array.isArray(r.entries),closed:r.closed,reset:r.reset,dropped:r.dropped,meaning:'Native opener association only; action causality and ownership are not established.'};},
 async claimPopup(h,{seq}={}){const guard=handleCheck(this,h,'routine-popup-watch');integer(seq,'seq',Number.MAX_SAFE_INTEGER);const s=await this.popupStatus(h);guard.check();const matches=s.popups.filter(p=>p.seq===seq);if(!s.complete||matches.length!==1)throw fail('POPUP_NOT_CURRENT','Popup event unavailable or ambiguous');const lease=await this.claim(matches[0].tabId,{owned:false},guard.check);return {kind:'routine-popup-handoff',association:matches[0],lease,ownership:'borrowed'};},
 async closePopupWatch(h){handleCheck(this,h,'routine-popup-watch');return this.closeWatch(h.watch);},
 async routineSnapshot(tabId,options={}){const r=await this.observe(tabId,options);return {...r,kind:'routine-snapshot'};}
};
export const routineMethodNames=Object.freeze(Object.keys(routineMethods));
const str=(maxLength=4096)=>({type:'string',minLength:1,maxLength,pattern:'\\S'});
const positive=max=>({type:'integer',minimum:1,maximum:max});
const targetSchema={type:'object',additionalProperties:false,properties:{selector:str(),role:str(),name:str(),label:str(),text:str(),within:str(),nth:{type:'integer',minimum:0,maximum:10000}},oneOf:['selector','role','label','text'].map(k=>({required:[k],not:{anyOf:['selector','role','label','text'].filter(x=>x!==k).map(x=>({required:[x]}))}})),allOf:[{if:{required:['name']},then:{required:['role']}}]};
const obj=(properties={},required=[],additionalProperties=true)=>({type:'object',properties,required,additionalProperties});
const opId={type:'string',pattern:'^[A-Za-z0-9_-]{1,96}$'};
const handle={type:'object',description:'Handle returned by the matching arm operation and bound to an active claim.'};
const dialog=obj({action:{enum:['accept','dismiss']},promptText:{type:'string',maxLength:10000}},['action'],false);dialog.allOf=[{if:{required:['promptText']},then:{properties:{action:{const:'accept'}}}}];
const action=obj({id:opId,kind:{enum:kinds},target:targetSchema,destination:targetSchema,key:str(256),timeoutMs:positive(30000),observePopupMs:positive(5000),dialog,diagnoseInput:{type:'boolean',description:'Read-only sample of the selected target, document visibility, focus and center hit before dispatch. No foreground change.'}},['kind'],false);
action.allOf=[{if:{properties:{kind:{enum:['back','forward','reload','keyDown','keyUp']}}},then:{not:{required:['target']}},else:{required:['target']}},{if:{properties:{kind:{const:'drag'}}},then:{required:['destination']},else:{not:{required:['destination']}}},{if:{properties:{kind:{enum:['press','keyDown','keyUp']}}},then:{required:['key']},else:{not:{required:['key']}}}];
action.allOf.push({if:{required:['diagnoseInput'],properties:{diagnoseInput:{const:true}}},then:{required:['target']}});
const field=obj({target:targetSchema,allowTransparentTarget:{type:'boolean',description:'Only this field may be intentionally transparent. Inspect its visible proxy first. No override for hidden, inert, disabled or read-only controls.'},kind:{enum:['fill','select','check','uncheck']},value:selectValueSchema057,by:selectBySchema057,fillMethod:{enum:['playwright','native-dom'],description:'Fill only. Explicit native value setter and synthetic events for a supported text control; no automatic fallback.'}},['target','kind'],false);field.allOf=[{if:{properties:{kind:{enum:['fill','select']}}},then:{required:['value']},else:{not:{required:['value']}}},{if:{properties:{kind:{const:'select'}}},else:{not:{required:['by']}}},{if:{properties:{kind:{const:'fill'}}},then:{properties:{value:{type:'string'}}},else:{not:{required:['fillMethod']}}}];
const duration=obj({ttlMs:positive(3600000)});
export const routineSchemas=Object.freeze({
 routineAction:action,
 claimScopedPopup:obj({ref:{type:'string',pattern:'^[a-f0-9-]{36}:[0-7]$'}},['ref'],false),
 closeScopedPopup:obj({ref:{type:'string',pattern:'^[a-f0-9-]{36}:[0-7]$'},acknowledgeClose:{const:true},closeBorrowed:{type:'boolean',description:'Explicitly close a still-active claim created by this exact popup handoff.'}},['ref','acknowledgeClose'],false),
 fillForm:obj({finalVerification:{type:'boolean',description:'Recheck the last expected value of each distinct target together after the batch. Defaults on for multi-field require-match.'},
    finalDelayMs:{type:'integer',minimum:0,maximum:5000,description:'Optional settling delay within the original timeout. Requires final verification.'},scopeMode:{enum:['subtree','form-associated'],description:'Native form-associated listed controls only, excluding input type=image; target nth applies after owner filtering.'},valueVerification:{enum:['observe','require-match'],description:'Observe immediate field readback or stop if it cannot be matched. Neither mode verifies persistence.'},id:{type:'string',pattern:'^[A-Za-z0-9_-]{1,90}$'},scope:str(),stages:{type:'array',minItems:1,maxItems:10,items:{type:'array',minItems:1,maxItems:50,items:field}},timeoutMs:positive(30000)},['scope','stages'],false),
 armDialog:duration,dialogStatus:handle,resolveDialog:obj({seq:positive(Number.MAX_SAFE_INTEGER),action:{enum:['accept','dismiss']},promptText:{type:'string',maxLength:10000}},['seq','action']),closeDialogWatch:handle,
 findTargets:obj({selector:{anyOf:[str(512),{type:'null'}]},scope:str(512),frameId:str(),field:{type:'string',pattern:'^(text|value|attr:[A-Za-z_:][A-Za-z0-9_.:-]{0,127})$'},match:{type:['string','null']},role:{anyOf:[str(64),{type:'null'}]},name:{anyOf:[str(2048),{type:'null'}]},depth:{type:'integer',minimum:0,maximum:100},boxes:{type:'boolean'},maxItems:{...positive(100),default:25},scanLimit:positive(10000),maxMs:positive(5000),maxValueChars:positive(10000),ttlMs:{type:'integer',minimum:1000,maximum:3600000}},[],false),
 armPopups:duration,popupStatus:handle,claimPopup:obj({seq:positive(Number.MAX_SAFE_INTEGER)},['seq']),closePopupWatch:handle,
 routineSnapshot:obj({mode:{enum:['compact','full','diff']},source:{enum:['aria','dom']},selector:{type:['string','null']},maxItems:{type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER},previous:{},artifact:{type:['string','null']},...observationSelectionSchemas})
});
const requireRuntime=createRequire(new URL('../runtime/package.json',import.meta.url));let ajv;const compiled=new Map();
export function routineValidate(name,value){
 const schema=routineSchemas[name];if(!schema)throw Error('Unknown routine method');
 if(!ajv){const Ajv=requireRuntime('ajv');ajv=new Ajv({strict:false,allErrors:true});}
 let validate=compiled.get(name);if(!validate){validate=ajv.compile(schema);compiled.set(name,validate);}
 if(!validate(value)){
  const error=new Error(`Invalid ${name} input`);
  error.code='INVALID_REQUEST';
  error.dispatch='not-attempted';
  error.effectUnknown=false;
  error.validationErrors=(validate.errors||[]).map(({instancePath,keyword})=>({instancePath,keyword}));
  throw error;
 }
 return value;
}
export const routineValidators=Object.freeze(Object.fromEntries(routineMethodNames.map(name=>[name,value=>routineValidate(name,value)])));
const handleFirst=new Set(['dialogStatus','closeDialogWatch','popupStatus','closePopupWatch']);
for(const name of routineMethodNames){const original=routineMethods[name];routineMethods[name]=async function(...args){const index=handleFirst.has(name)?0:1;routineValidate(name,args[index]===undefined&&index===1?{}:args[index]);return original.apply(this,args);};}

