// Deliberately omit user IDs, form names, input values, selectors and text on errors.
// The ordinal is an observation in this document, never a locator to use automatically.
export function actionContext(el,access) {
 const {closest,attr,prop,formOwner,rootOf,labelControl,boxOf}=access;
 const tag=node=>node?String(prop(node,'localName')||'').toLowerCase():'';
 const type=tag(el);
 const form=/^(input|button|select|textarea|output)$/.test(type)?formOwner(el):closest(el,'form');
 const region=closest(el,'dialog,[role=dialog],[role=alertdialog],[role=listbox],[role=grid],form,article,main,aside,nav,header,footer,section,fieldset,table');
 const position=(item,selector)=>{
  if(!item)return null;
  let index=0,steps=0;
  for(let n=prop(item,'previousElementSibling');n;n=prop(n,'previousElementSibling')){
   if(++steps>100)return null;
   if(tag(n)===selector)index++;
  }
  return index;
 };
 const hints={element:type,region:region?attr(region,'role')||tag(region):'none',
  siblingIndex:position(el,type),formPresent:!!form,formIndex:null,
  associatedLabel:false,defaultTextInput:type==='input'&&attr(el,'type')===null};
 if(form&&rootOf(form)===document){
  try{
   const url=new URL(attr(el,'formaction')??attr(form,'action')??location.href,document.baseURI);
   hints.formRoute=url.protocol==='https:'?'https':url.protocol==='http:'?(location.protocol==='https:'?'https-to-http':'http'):'other';
  }catch{hints.formRoute='other';}
  const forms=document.forms;
  for(let i=0;i<Math.min(128,forms.length);i++)if(forms[i]===form){hints.formIndex=i;break;}
 }
 const label=closest(el,'label');
 if(label&&labelControl(label)===el)hints.associatedLabel=true;
 if(!hints.associatedLabel&&/^(input|button|select|textarea)$/.test(type)){
  const labels=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'labels')?.get;
  if(labels)hints.associatedLabel=!!labels.call(el)?.length;
 }
 const r=boxOf(el);
 if(r.width>0&&r.height>0){
  const points=[[.5,.5],[.2,.2],[.8,.2],[.2,.8],[.8,.8]];
  hints.sampledPoints=0;hints.interceptedPoints=0;
  const inside=(a,b)=>{for(let n=b,i=0;n&&i<128;i++,n=prop(n,'assignedSlot')||prop(n,'parentElement')||rootOf(n)?.host)if(n===a)return true;return false;};
  for(const [fx,fy] of points){
   const x=r.left+fx*r.width,y=r.top+fy*r.height;
   if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue;
   let node=Document.prototype.elementFromPoint.call(document,x,y);
   for(let i=0;node&&i<16;i++){
    const shadow=prop(node,'shadowRoot');
    if(!shadow||typeof shadow.elementFromPoint!=='function')break;
    const next=shadow.elementFromPoint(x,y);
    if(!next||node===next)break;
    node=next;
   }
   if(!node)continue;
   const own=inside(el,node);
   if(!own&&inside(node,el))continue;
   const peer=closest(node,'label');
   const related=peer&&labelControl(peer)===el;
   hints.sampledPoints++;
   if(!own&&!related)hints.interceptedPoints++;
   if(fx===.5){
    hints.centerRelation=own?(el===node?'self':'descendant'):related?'associated-label':'other';
    hints.centerElement=tag(node);
    if(!own&&!related){
     const layer=closest(node,'dialog,[role=dialog],[role=alertdialog],[aria-modal=true],[popover]');
     hints.overlayKind=layer?'dialog-or-popover':/fixed|sticky/.test(getComputedStyle(node).position)?'fixed-or-sticky':'other';
    }
   }
  }
 }
 return hints;
}

const tags=new Set('button input select textarea a label option summary dialog form header footer div span svg path img canvas iframe p i g h1 h2 h3 ol ul li section article main aside nav table tr th td fieldset output'.split(' '));
const tagName=x=>tags.has(x)?x:'other';
export function projectContext(value) {
 if(!value||typeof value!=='object')return;
 const out={element:tagName(value.element),
  region:['grid','listbox','alertdialog','none'].includes(value.region)?value.region:tagName(value.region)};
 if(['https-to-http','http','https','other'].includes(value.formRoute))out.formRoute=value.formRoute;
 for(const k of ['associatedLabel','defaultTextInput','formPresent'])if(typeof value[k]==='boolean')out[k]=value[k];
 for(const k of ['formIndex','siblingIndex','sampledPoints','interceptedPoints']){
  const n=value[k];
  if(Number.isSafeInteger(n)&&n>=0&&n<=(k.endsWith('Points')?5:128))out[k]=n;
 }
 if(['self','descendant','associated-label','other'].includes(value.centerRelation)){
  out.centerRelation=value.centerRelation;
  out.centerElement=tagName(value.centerElement);
 }
 if(['dialog-or-popover','fixed-or-sticky','other'].includes(value.overlayKind))out.overlayKind=value.overlayKind;
 return out;
}

export function targetEvidence(result) {
 const rows=result?.candidates;
 if(!Array.isArray(rows)||!Number.isSafeInteger(result.count)||result.count<0)return {};
 const count=fn=>rows.filter(fn).length;
 const evidence={
  total:result.count,sampled:rows.length,allSampled:!result.sourceChanged&&!result.truncated&&rows.length===result.count,
  visible:count(c=>c.visible===true),
  visibleAndEnabled:count(c=>c.visible===true&&c.enabled===true),
  enabledUnknown:count(c=>c.visible===true&&typeof c.enabled!=='boolean'),
  inViewport:count(c=>c.visible===true&&c.inViewport===true),
  centerIntercepted:count(c=>c.visible===true&&c.context?.centerRelation==='other'),
  otherSamplesIntercepted:count(c=>c.visible===true&&c.context?.interceptedPoints>(c.context?.centerRelation==='other'?1:0)),
  associatedLabels:count(c=>c.visible===true&&c.context?.associatedLabel===true),
  offscreen:count(c=>c.visible===true&&c.inViewport===false)
 };
 const guidance=[];
 if(result.sourceChanged)guidance.push('Discard these samples. Read the current document before selecting a control.');
 else if(!result.count)guidance.push('Inspect semantics. An input may default to text without a type attribute. Confirm the document or frame.');
 else if(result.count>1)guidance.push('CSS may include hidden copies or duplicate IDs. Compare the exact role and name, a label or a verified parent. Recheck uniqueness and sibling outcomes.');
 if(count(c=>c.context?.formRoute==='https-to-http'))guidance.push('The form declares an HTTP destination on HTTPS. Check browser warnings before continuing. Never infer submission or retry.');
 if(evidence.associatedLabels)guidance.push('Check the associated visible label and its actual control before considering label-based interaction.');
 if(evidence.offscreen)guidance.push('Inspect scrolling and the visible region before relying on coordinates.');
 if(evidence.centerIntercepted||evidence.otherSamplesIntercepted)guidance.push('Check the overlay. Do not infer consent or repeat input from a hit test.');
 return {matches:evidence,scope:'Counts except total are sampled. Hit tests do not prove actionability or cause.',guidance};
}
