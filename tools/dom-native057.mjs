export function domNative057(){
 // Native prototype access avoids HTMLFormElement's legacy named-property overrides.
 // Fallback supports synthetic fixtures lacking browser constructors; hostile prototype patching is outside scope.
 const ep=globalThis.Element?.prototype,np=globalThis.Node?.prototype,hp=globalThis.HTMLElement?.prototype,dp=globalThis.Document?.prototype;
 const getter=(proto,key)=>{for(let x=proto;x;x=Object.getPrototypeOf(x)){const d=Object.getOwnPropertyDescriptor(x,key);if(d?.get)return d.get;}return null;};
 const getters=Object.fromEntries(['tagName','localName','namespaceURI','assignedSlot','parentElement','previousElementSibling','attributes','children','classList','isConnected','ownerDocument','firstChild','nextSibling','firstElementChild','nextElementSibling','parentNode','nodeType','textContent','isContentEditable','innerText','baseURI','shadowRoot'].map(k=>[k,getter(ep,k)||getter(np,k)||getter(hp,k)]));
 const prop=(e,k)=>{if((k==='isContentEditable'||k==='innerText')&&hp&&!Object.prototype.isPrototypeOf.call(hp,e))return k==='isContentEditable'?false:undefined;return getters[k]?getters[k].call(e):e[k];};
 const attr=(e,k)=>ep?.getAttribute?ep.getAttribute.call(e,k):e.getAttribute(k);
 const has=(e,k)=>ep?.hasAttribute?ep.hasAttribute.call(e,k):e.hasAttribute(k);
 const matches=(e,k)=>ep?.matches?ep.matches.call(e,k):e.matches(k);
 const boxOf=e=>ep?.getBoundingClientRect?ep.getBoundingClientRect.call(e):e.getBoundingClientRect();
 const check=e=>ep?.checkVisibility?ep.checkVisibility.call(e,{contentVisibilityAuto:true,visibilityProperty:false,opacityProperty:false}):typeof e.checkVisibility!=='function'||e.checkVisibility({contentVisibilityAuto:true,visibilityProperty:false,opacityProperty:false});
 const fp=globalThis.DocumentFragment?.prototype;
 const query=(d,s)=>{
  const proto=({1:ep,9:dp,11:fp})[prop(d,'nodeType')];
  return proto?.querySelectorAll?proto.querySelectorAll.call(d,s):d.querySelectorAll(s);
 };
 const tree=(d,r)=>dp?.createTreeWalker?dp.createTreeWalker.call(d,r,NodeFilter.SHOW_ELEMENT):d.createTreeWalker(r,NodeFilter.SHOW_ELEMENT);
 const formElements=e=>{const g=getter(globalThis.HTMLFormElement?.prototype,'elements');return g?g.call(e):e.elements;};
 const formOwner=e=>{const tag=prop(e,'tagName');const ctor=({INPUT:'HTMLInputElement',SELECT:'HTMLSelectElement',TEXTAREA:'HTMLTextAreaElement',BUTTON:'HTMLButtonElement',FIELDSET:'HTMLFieldSetElement',OUTPUT:'HTMLOutputElement',OBJECT:'HTMLObjectElement'})[tag];const g=getter(globalThis[ctor]?.prototype,'form');return g?g.call(e):e.form;};
 const labelControl=e=>{const g=getter(globalThis.HTMLLabelElement?.prototype,'control');return g?g.call(e):e.control;};
 const closest=(e,s)=>ep?.closest?ep.closest.call(e,s):e.closest?.(s)??null;
 const reflectedProperties={
  'aria-labelledby':'ariaLabelledByElements','aria-describedby':'ariaDescribedByElements',
  'aria-controls':'ariaControlsElements','aria-details':'ariaDetailsElements',
  'aria-flowto':'ariaFlowToElements','aria-owns':'ariaOwnsElements',
  'aria-errormessage':'ariaErrorMessageElements','aria-activedescendant':'ariaActiveDescendantElement'
 };
 const reflectedGetters=new Map(Object.entries(reflectedProperties).map(([attribute,property])=>[attribute,getter(ep,property)]));
 const reflectedReference=(e,attribute)=>{
  const tag=prop(e,'tagName');
  const proto=tag==='BUTTON'?globalThis.HTMLButtonElement?.prototype:tag==='INPUT'?globalThis.HTMLInputElement?.prototype:null;
  const read=reflectedGetters.get(attribute)??(attribute==='popovertarget'?getter(proto,'popoverTargetElement'):
   attribute==='commandfor'&&tag==='BUTTON'?getter(proto,'commandForElement'):null);
  const value=read?.call(e);
  return Array.isArray(value)?value.length: value?1:0;
 };
 const labelledByElements=e=>reflectedGetters.get('aria-labelledby')?.call(e)??null;
 const rootOf=e=>np?.getRootNode?np.getRootNode.call(e):e.getRootNode?.()??document;
 const textPrefix=(node,limit)=>globalThis.CharacterData?.prototype?.substringData?
  globalThis.CharacterData.prototype.substringData.call(node,0,limit):prop(node,'textContent').slice(0,limit);
 const idReference=(element,id)=>{
  if(!id)return {state:'unresolved',matches:0};
  if(id.length>4096||!id.isWellFormed()||id.includes('\0'))return {state:'limited',matches:null};
  const root=rootOf(element),type=prop(root,'nodeType'),g=type===11?fp?.getElementById:type===9?dp?.getElementById:null;
  if(g&&!g.call(root,id))return {state:'unresolved',matches:0};
  try{
   const hits=query(root,'[id="'+CSS.escape(id)+'"]');
   return {state:hits.length===1?'unique':hits.length?'ambiguous':'unresolved',matches:hits.length,target:hits.length===1?hits[0]:null};
  }catch{return {state:'unavailable',matches:null};}
 };
 const referenceTokens=raw=>raw.split(/[\t\n\f\r ]+/u).filter(Boolean);
 const nameHidden=element=>{
  if(attr(element,'aria-hidden')==='true')return true;
  const style=globalThis.getComputedStyle?.(element);
  return style?.display==='none'||style?.visibility==='hidden'||style?.visibility==='collapse'||style?.contentVisibility==='hidden';
 };
 // DOM approximation. A directly referenced hidden root may contribute even
 // though a hidden descendant of a visible reference must not.
 const nameContent=(root,maxChars,allowHidden=false,budget={nodes:128},excluded=null)=>{
  const nonContent=e=>/^(script|style|template|noscript)$/i.test(prop(e,'localName')??'');
  if(nonContent(root))return {text:'',complete:true};
  let node=prop(root,'firstChild'),text='';
  while(node){
   if(budget.nodes--<=0)return {text,complete:false};
   const type=prop(node,'nodeType');
   const hidden=type===1&&(node===excluded||nonContent(node)||!allowHidden&&nameHidden(node));
   const image=type===1&&prop(node,'localName')==='img';
   const remaining=maxChars-text.length;
   const declared=!hidden&&type===1&&!/^(none|presentation)$/.test(attr(node,'role')??'')?attr(node,'aria-label'):null;
   const label=declared&&/\S/u.test(declared)?declared:!hidden&&image?attr(node,'alt'):null;
   const part=type===3?textPrefix(node,remaining+1):label?' '+label+' ':'';
   if(part.length>remaining)return {text:(text+part.slice(0,remaining)).toWellFormed(),complete:false};
   text+=part;
   if(!hidden&&!image&&!label&&prop(node,'firstChild')){node=prop(node,'firstChild');continue;}
   while(node!==root&&!prop(node,'nextSibling'))node=prop(node,'parentNode');
   node=node===root?null:prop(node,'nextSibling');
  }
  return {text,complete:true};
 };
 const referencedName=(element,maxChars)=>{
  const raw=attr(element,'aria-labelledby');
  const reflected=raw===''?labelledByElements(element):null;
  const source=reflected?.length?'ariaLabelledByElements':'declared-aria-labelledby';
  if((raw?.length??0)>4096)return {state:'limited',source};
  const ids=raw?[...new Set(referenceTokens(raw))]:[];
  if(!ids.length&&!reflected?.length)return {state:'not-declared'};
  if(ids.length>10||reflected?.length>10)return {state:'limited',source};
  const targets=reflected?.length?[...new Set(reflected)]:[];
  let missing=0;
  for(const id of ids){
   const hit=idReference(element,id);
   if(hit.state==='unresolved'){missing++;continue;}
   if(hit.state!=='unique')return {state:hit.state,matches:hit.matches,source};
   targets.push(hit.target);
  }
  const parts=[];
  const budget={nodes:128};
  let used=0;
  for(const target of targets){
   if(/^(script|style|template|noscript)$/i.test(prop(target,'localName')??''))continue;
   const label=attr(target,'aria-label');
   if(label&&label.length>maxChars-used)return {state:'limited',source};
   if(label&&/\S/u.test(label)){
    used+=label.length;
    parts.push(label.trim());
    continue;
   }
   const rootAlt=prop(target,'localName')==='img'?attr(target,'alt'):null;
   let hidden=false,hops=0;
   for(let candidate=target;candidate;candidate=prop(candidate,'parentElement')){
    if(hops++>=128)return {state:'limited',source};
    if(nameHidden(candidate)){hidden=true;break;}
   }
   const {text,complete}=rootAlt===null?nameContent(target,maxChars-used,hidden,budget):
    {text:rootAlt,complete:rootAlt.length<=maxChars-used};
   if(!complete)return {state:'limited',source};
   used+=text.length;
   if(text.trim())parts.push(text.trim());
  }
  const text=parts.join(' ');
  if(text.length>maxChars)return {state:'limited',source};
  return {state:missing?'unresolved':'observed',source,text,
   basis:text?'referenced-label-or-text':'local-fallback',...(missing?{missing}:{})};
 };
 const contains=(root,e)=>np?.contains?np.contains.call(root,e):root.contains(e);
 return {prop,attr,has,matches,boxOf,check,query,closest,tree,dp,formElements,formOwner,labelControl,
  labelledByElements,reflectedReference,rootOf,textPrefix,idReference,referenceTokens,referencedName,nameContent,contains};

}

// HTMLFormElement exposes controls by name ahead of native DOM members.
// In particular an input named parentElement can cycle an ancestor walk.
// Retrieve DOM members from the prototype for forms only. The reader runs
// in the page, including inside serialized browser samplers.
export function domReader(){
 const views=new WeakMap();
 const read=node=>{
  if(typeof HTMLFormElement!=='function'||node===null||typeof node!=='object')return node;
  if(!(node instanceof HTMLFormElement)){
   if(node instanceof Node)return node;
   // A parent sampled from another frame can belong to a different realm.
   try{if(Object.getOwnPropertyDescriptor(Element.prototype,'localName').get.call(node)!=='form')return node;}
   catch{return node;}
  }
  let view=views.get(node);
  if(!view){
   // A view is for reading members only. Keep the actual node for identity,
   // browser API arguments, traversal, and evaluation across realms.
   view=new Proxy(Object.create(null),{get(_,key){
    const value=Reflect.get(HTMLFormElement.prototype,key,node);
    return typeof value==='function'?value.bind(node):value;
   }});
   views.set(node,view);
  }
  return view;
 };
 // Ancestor matching in a provider can itself be shadowed by form controls.
 // Prefer a simple tag only if the same node is unique in the document.
 // No IDs or hidden form data are added to the selector.
 read.path=(el,parts)=>{
  if(parts.some(part=>part.startsWith('form:'))){
   const key=read(el).localName;
   if(/^[a-z][a-z0-9-]*$/.test(key)){
    const tags=document.getElementsByTagName(key);
    if(tags[0]===el&&!tags[1])return key;
   }
  }
  return parts.join(' > ');
 };
 return read;
}

// Playwright serializes the function it receives, discarding outer closures.
// Append a form-safe reader in the evaluated realm, after the declared arguments.
export function withDOMReader(fn,arity){
 // Some node callbacks receive an unused second argument. Other readers
 // omit optional arguments. Preserve the position of the final parameter.
 const params=Array.from({length:arity},(_,i)=>`args[${i}]`).join(',');
 return `(...args)=>(${fn.toString()})(${params},(${domReader.toString()})())`;
}
