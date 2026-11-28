export function domNative057(){
 // Native prototype access avoids HTMLFormElement's legacy named-property overrides.
 // Fallback supports synthetic fixtures lacking browser constructors; hostile prototype patching is outside scope.
 const ep=globalThis.Element?.prototype,np=globalThis.Node?.prototype,hp=globalThis.HTMLElement?.prototype,dp=globalThis.Document?.prototype;
 const getter=(proto,key)=>{for(let x=proto;x;x=Object.getPrototypeOf(x)){const d=Object.getOwnPropertyDescriptor(x,key);if(d?.get)return d.get;}return null;};
 const getters=Object.fromEntries(['tagName','localName','parentElement','previousElementSibling','attributes','children','isConnected','ownerDocument','firstChild','nextSibling','parentNode','nodeType','textContent','isContentEditable','innerText','baseURI','shadowRoot'].map(k=>[k,getter(ep,k)||getter(np,k)||getter(hp,k)]));
 const prop=(e,k)=>{if((k==='isContentEditable'||k==='innerText')&&hp&&!Object.prototype.isPrototypeOf.call(hp,e))return k==='isContentEditable'?false:undefined;return getters[k]?getters[k].call(e):e[k];};
 const attr=(e,k)=>ep?.getAttribute?ep.getAttribute.call(e,k):e.getAttribute(k);
 const has=(e,k)=>ep?.hasAttribute?ep.hasAttribute.call(e,k):e.hasAttribute(k);
 const matches=(e,k)=>ep?.matches?ep.matches.call(e,k):e.matches(k);
 const boxOf=e=>ep?.getBoundingClientRect?ep.getBoundingClientRect.call(e):e.getBoundingClientRect();
 const check=e=>ep?.checkVisibility?ep.checkVisibility.call(e,{contentVisibilityAuto:true,visibilityProperty:false,opacityProperty:false}):typeof e.checkVisibility!=='function'||e.checkVisibility({contentVisibilityAuto:true,visibilityProperty:false,opacityProperty:false});
 const query=(d,s)=>dp?.querySelectorAll?dp.querySelectorAll.call(d,s):d.querySelectorAll(s);
 const tree=(d,r)=>dp?.createTreeWalker?dp.createTreeWalker.call(d,r,NodeFilter.SHOW_ELEMENT):d.createTreeWalker(r,NodeFilter.SHOW_ELEMENT);
 const formElements=e=>{const g=getter(globalThis.HTMLFormElement?.prototype,'elements');return g?g.call(e):e.elements;};
 const formOwner=e=>{const tag=prop(e,'tagName');const ctor=({INPUT:'HTMLInputElement',SELECT:'HTMLSelectElement',TEXTAREA:'HTMLTextAreaElement',BUTTON:'HTMLButtonElement',FIELDSET:'HTMLFieldSetElement',OUTPUT:'HTMLOutputElement',OBJECT:'HTMLObjectElement'})[tag];const g=getter(globalThis[ctor]?.prototype,'form');return g?g.call(e):e.form;};
 const contains=(root,e)=>np?.contains?np.contains.call(root,e):root.contains(e);
 return {prop,attr,has,matches,boxOf,check,query,tree,dp,formElements,formOwner,contains};

}
