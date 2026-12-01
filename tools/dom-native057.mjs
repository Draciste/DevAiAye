export function domNative057(){
 // Native prototype access avoids HTMLFormElement's legacy named-property overrides.
 // Fallback supports synthetic fixtures lacking browser constructors; hostile prototype patching is outside scope.
 const ep=globalThis.Element?.prototype,np=globalThis.Node?.prototype,hp=globalThis.HTMLElement?.prototype,dp=globalThis.Document?.prototype;
 const getter=(proto,key)=>{for(let x=proto;x;x=Object.getPrototypeOf(x)){const d=Object.getOwnPropertyDescriptor(x,key);if(d?.get)return d.get;}return null;};
 const getters=Object.fromEntries(['tagName','localName','namespaceURI','parentElement','previousElementSibling','attributes','children','classList','isConnected','ownerDocument','firstChild','nextSibling','firstElementChild','nextElementSibling','parentNode','nodeType','textContent','isContentEditable','innerText','baseURI','shadowRoot'].map(k=>[k,getter(ep,k)||getter(np,k)||getter(hp,k)]));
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
 const labelledByElementsGetter=getter(ep,'ariaLabelledByElements');
 const labelledByElements=e=>labelledByElementsGetter?.call(e)??null;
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
  let scanned=0,used=0;
  for(const target of targets){
   const label=attr(target,'aria-label');
   if(label&&label.length>maxChars-used)return {state:'limited',source};
   if(label&&/\S/u.test(label)){
    used+=label.length;
    parts.push(label.trim());
    continue;
   }
   const walker=document.createTreeWalker(target,NodeFilter.SHOW_ALL);
   let node=walker.currentNode,text='';
   while(node){
    if(++scanned>128)return {state:'limited',source};
    if(prop(node,'nodeType')===3){
     const room=maxChars-used;
     const sample=textPrefix(node,room+1);
     if(sample.length>room)return {state:'limited',source};
     text+=sample;used+=sample.length;
    }
    node=walker.nextNode();
   }
   if(text.trim())parts.push(text.trim());
  }
  const text=parts.join(' ');
  if(text.length>maxChars)return {state:'limited',source};
  return {state:missing?'unresolved':'observed',source,text,
   basis:text?'referenced-label-or-text':'local-fallback',...(missing?{missing}:{})};
 };
 const contains=(root,e)=>np?.contains?np.contains.call(root,e):root.contains(e);
 return {prop,attr,has,matches,boxOf,check,query,closest,tree,dp,formElements,formOwner,labelControl,
  labelledByElements,rootOf,textPrefix,idReference,referenceTokens,referencedName,contains};

}
