// Serialized into a selected element. Hints never authorize, block or replace it.
export function interactionHints063(el,access){
 try{
 const {attr,has,prop,boxOf,idReference,referenceTokens}=access;
 const flags=[],clip=s=>typeof s==='string'?s.slice(0,120).toWellFormed():null,doc=prop(el,'ownerDocument'),rect=boxOf(el),style=getComputedStyle(el),tag=prop(el,'localName'),input=tag==='input'||tag==='textarea'||tag==='select';
 if(tag==='input'&&attr(el,'type')?.toLowerCase()==='hidden')flags.push('hidden-input-type');
 if(input&&(rect.width<=8||rect.height<=8||Number.parseFloat(style.width)<=2||Number.parseFloat(style.height)<=2))flags.push('tiny-control');
 let ancestor=el,depth=0,aria=false,hidden=false;while(ancestor&&depth++<8){if(attr(ancestor,'aria-hidden')==='true')aria=true;if(has(ancestor,'hidden'))hidden=true;ancestor=prop(ancestor,'parentElement');}
 if(aria)flags.push('aria-hidden-within-eight-levels');if(hidden)flags.push('hidden-attribute-within-eight-levels');
 let current=el;
 for(let i=0;current&&i<64;i++){
  if(has(current,'inert')){flags.push('explicit-inert-subtree');break;}
  if(current.matches(':modal'))break;
  current=prop(current,'assignedSlot')??prop(current,'parentElement')??access.rootOf(current)?.host??null;
 }
 if(style.clip&&style.clip!=='auto'||style.clipPath&&style.clipPath!=='none')flags.push('css-clipping-observed');if(style.opacity==='0')flags.push('transparent-control');
 const related=[],referenceIssues=[];let referencesTruncated=false;
 for(const attribute of ['aria-controls','aria-labelledby','aria-describedby']){
  const raw=attr(el,attribute)??'';
  if(raw.length>4096){referencesTruncated=true;continue;}
  const ids=[...new Set(referenceTokens(raw))];
  if(ids.length>4)referencesTruncated=true;
  for(const id of ids.slice(0,4)){
   if(related.length+referenceIssues.length===6){referencesTruncated=true;break;}
   const hit=idReference(el,id);
   if(hit.state!=='unique'){referenceIssues.push({relation:attribute,state:hit.state,matches:hit.matches});continue;}
   const node=hit.target,r=boxOf(node);
   related.push({relation:attribute,id:clip(id),tag:clip(prop(node,'localName')),role:clip(attr(node,'role')),hasLayoutBox:r.width>0&&r.height>0});
  }
 }
 const visibility=doc.visibilityState??'unknown',focus=typeof doc.hasFocus==='function'?doc.hasFocus():null;
 const menuControl=['menu','true'].includes(attr(el,'aria-haspopup'))||related.some(r=>r.relation==='aria-controls'&&r.role==='menu');
 const inlineHoverHandler=['onmouseenter','onmouseover','onpointerenter','onpointerover'].some(name=>has(el,name));
 const type=tag==='input'?String(el.type).toLowerCase():null,role=attr(el,'role');
 const readOnly=el.readOnly===true||attr(el,'aria-readonly')?.trim().toLowerCase()==='true',disabled=el.disabled===true||attr(el,'aria-disabled')?.trim().toLowerCase()==='true';
 const fillable=(tag==='input'&&['text','email','number','password','search','tel','url','date','time','datetime-local','month','week','range'].includes(type))||tag==='textarea'||prop(el,'isContentEditable')===true||['textbox','searchbox','spinbutton'].includes(role);
 const toggle=type==='checkbox'||type==='radio'||['switch','checkbox','radio'].includes(role),ariaChecked=attr(el,'aria-checked');
 const visualLabelHints=[];
 for(const pseudo of ['::before','::after']){
  const content=getComputedStyle(el,pseudo).content;
  if(typeof content==='string'&&content.length<=130&&/^"[^"\r\n]{1,128}"$/.test(content))
   visualLabelHints.push({source:'computed-css-'+pseudo.slice(2),text:content.slice(1,-1).toWellFormed()});
 }
 return {state:'observed-hints',flags,related,...(referenceIssues.length||referencesTruncated?{referenceFeedback:{issues:referenceIssues,truncated:referencesTruncated,scope:'declared same-tree references',next:'Inspect DOM hazards or the computed accessibility view before treating any relation as resolved.'}}:{}),
  inputCapabilities:{supportsFill:fillable&&!readOnly&&!disabled&&!flags.includes('explicit-inert-subtree'),supportsToggle:toggle&&!disabled&&!flags.includes('explicit-inert-subtree'),checked:!toggle?null:typeof el.checked==='boolean'?el.checked:['true','false','mixed'].includes(ariaChecked)?ariaChecked==='mixed'?'mixed':ariaChecked==='true':null,basis:'DOM declarations and writable role hints'},...(visualLabelHints.length?{visualLabelHints}:{}),document:{visibility,hasFocus:focus},...(menuControl||inlineHoverHandler?{popupHints:{menuControl,inlineHoverHandler}}:{}),...(flags.length?{recommendation:'Inspect the selected control and verify the intended application state separately. A value assertion proves only that selected value.'}:{}),...(visibility==='hidden'||focus===false?{focusHint:'Background/unfocused state can affect actionability. Check document.visibility and hasFocus above, then read the intended effect on this tab. If foreground interaction is needed, actOn supports focusTarget and acknowledgeFocusChange together.'}:{}),limits:'Point-in-time heuristic metadata, no values or automatic replacement. aria-hidden is accessibility state, not visual invisibility. Related IDs, layout and hover-handler presence do not prove widget ownership or application effect.'};
 }catch{return {state:'unavailable',flags:[],related:[],limits:'Optional helper-widget hints could not be sampled; no control or effect verdict.'};}
}
