// Serialized into a selected element. Hints never authorize, block or replace it.
export function interactionHints063(el){
 try{
 const flags=[],clip=s=>typeof s==='string'?s.slice(0,120):null,doc=el.ownerDocument,rect=el.getBoundingClientRect(),style=getComputedStyle(el),tag=el.localName,input=tag==='input'||tag==='textarea'||tag==='select';
 if(tag==='input'&&el.getAttribute('type')?.toLowerCase()==='hidden')flags.push('hidden-input-type');
 if(input&&(rect.width<=8||rect.height<=8||Number.parseFloat(style.width)<=2||Number.parseFloat(style.height)<=2))flags.push('tiny-control');
 let ancestor=el,depth=0,aria=false,hidden=false;while(ancestor&&depth++<8){if(ancestor.getAttribute?.('aria-hidden')==='true')aria=true;if(ancestor.hasAttribute?.('hidden'))hidden=true;ancestor=ancestor.parentElement;}
 if(aria)flags.push('aria-hidden-within-eight-levels');if(hidden)flags.push('hidden-attribute-within-eight-levels');
 if(style.clip&&style.clip!=='auto'||style.clipPath&&style.clipPath!=='none')flags.push('css-clipping-observed');if(style.opacity==='0')flags.push('transparent-control');
 const related=[];for(const attribute of ['aria-controls','aria-labelledby','aria-describedby'])for(const id of (el.getAttribute(attribute)??'').split(/\s+/).filter(Boolean).slice(0,4)){if(related.length===6)break;const node=doc.getElementById(id);if(node){const r=node.getBoundingClientRect();related.push({relation:attribute,id:clip(id),tag:clip(node.localName),role:clip(node.getAttribute('role')),hasLayoutBox:r.width>0&&r.height>0});}}
 const visibility=doc.visibilityState??'unknown',focus=typeof doc.hasFocus==='function'?doc.hasFocus():null;
 const menuControl=['menu','true'].includes(el.getAttribute('aria-haspopup'))||related.some(r=>r.relation==='aria-controls'&&r.role==='menu');
 const inlineHoverHandler=['onmouseenter','onmouseover','onpointerenter','onpointerover'].some(name=>el.hasAttribute?.(name));
 const type=tag==='input'?String(el.type).toLowerCase():null,role=el.getAttribute('role');
 const readOnly=el.readOnly===true||el.getAttribute('aria-readonly')==='true',disabled=el.disabled===true||el.getAttribute('aria-disabled')==='true';
 const fillable=(tag==='input'&&['text','email','number','password','search','tel','url','date','time','datetime-local','month','week','range'].includes(type))||tag==='textarea'||el.isContentEditable===true||['textbox','searchbox','spinbutton'].includes(role);
 const toggle=type==='checkbox'||type==='radio'||['switch','checkbox','radio'].includes(role),ariaChecked=el.getAttribute('aria-checked');
 const visualLabelHints=[];
 for(const pseudo of ['::before','::after']){
  const content=getComputedStyle(el,pseudo).content;
  if(typeof content==='string'&&content.length<=130&&/^"[^"\r\n]{1,128}"$/.test(content))
   visualLabelHints.push({source:'computed-css-'+pseudo.slice(2),text:content.slice(1,-1).toWellFormed()});
 }
 return {state:'observed-hints',flags,related,inputCapabilities:{supportsFill:fillable&&!readOnly&&!disabled,supportsToggle:toggle&&!disabled,checked:!toggle?null:typeof el.checked==='boolean'?el.checked:['true','false','mixed'].includes(ariaChecked)?ariaChecked==='mixed'?'mixed':ariaChecked==='true':null,basis:'DOM declarations and writable role hints'},...(visualLabelHints.length?{visualLabelHints}:{}),document:{visibility,hasFocus:focus},...(menuControl||inlineHoverHandler?{popupHints:{menuControl,inlineHoverHandler}}:{}),...(flags.length?{recommendation:'The selected control may be a helper for another UI. Verify the intended visible or application-model state separately; a value assertion proves only that selected value.'}:{}),...(visibility==='hidden'||focus===false?{focusHint:'Background/unfocused state can affect actionability. Inspect focusInfo or use existing explicit focus options when appropriate; no automatic focus change.'}:{}),limits:'Point-in-time heuristic metadata, no values or automatic replacement. aria-hidden is accessibility state, not visual invisibility. Related IDs, layout and hover-handler presence do not prove widget ownership or application effect.'};
 }catch{return {state:'unavailable',flags:[],related:[],limits:'Optional helper-widget hints could not be sampled; no control or effect verdict.'};}
}
