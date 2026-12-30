import {withDOMReader} from './dom-native057.mjs';

// Serialized into a page. Probe a detached control, never assign to the live
// one to test syntax. Return only a reason, never the entered or old value.
function checkFieldValue(node,{value,after=false,sequential=false,guardProvider=false},read){
 if(!read(node).isConnected)return 'field-detached';
 let ariaDisabled,collision=false;
 for(let e=node;e;e=read(e).assignedSlot??read(e).parentElement??read(e).getRootNode()?.host){
  // Playwright's own enabled/inert walk can see named inputs instead of
  // methods or a parent. Do not retry an uncertain input with another method.
  const view=read(e);
  if(guardProvider&&e!==view&&(typeof e.getAttribute!=='function'||typeof e.hasAttribute!=='function'||
    e.parentElement!==view.parentElement))collision=true;
  const flag=view.getAttribute('aria-disabled')?.trim().toLowerCase();
  if(flag==='true'||flag==='false')ariaDisabled??=flag==='true';
  if(read(e).hasAttribute('inert'))return 'field-not-editable';
  if(read(e).matches(':modal'))break;
 }
 node=read(node);
 if(ariaDisabled||node.matches(':disabled')||node.readOnly||node.getAttribute('aria-readonly')?.trim().toLowerCase()==='true')
  return 'field-not-editable';
 if(collision)return 'field-provider-name-collision';
 const input=node.localName==='input',area=node.localName==='textarea';
 if(!input&&!area){
  if(!node.isContentEditable)return 'field-not-editable';
  return (after?node.innerText!==value:sequential&&!!node.innerText)?'field-value-mismatch':null;
 }
 const type=node.type;
 const textual=area||/^(?:text|password|search|email|tel|url)$/.test(type);
 if(!textual&&!/^(?:date|datetime-local|time|month|week|range|color|number)$/.test(type))return 'field-not-editable';
 if(sequential&&(!textual||!after&&node.value!==''))return 'field-not-empty-or-text';
 if(textual&&node.maxLength>=0&&value.length>node.maxLength)return 'field-max-length';
 const probe=document.createElement(area?'textarea':'input');
 if(input)probe.type=type;
 for(const key of ['min','max','step','multiple','value'])if(node.hasAttribute(key))probe.setAttribute(key,node.getAttribute(key));
 probe.value=value;
 if(probe.value!==value||value!==''&&!probe.validity.valid)return 'field-value-invalid';
 if(after&&node.value!==value)return 'field-value-mismatch';
 return null;
}

export const checkFieldValueSource=withDOMReader(checkFieldValue,2);

// The Firefox provider uses a different view. Keep the working provider
// route there. Extension connections are Chromium even without a Browser.
export const guardProviderSource="target.context?.()?.browser?.()?.browserType?.()?.name?.()!=='firefox'";

// Playwright visibility covers layout. Opacity and the composed ancestor
// chain need an additional observation shared by preflight and admission.
export function actionEligibility(el){
 // Named form controls can shadow methods and even ancestry properties.
 const ep=Element.prototype,np=Node.prototype;
 const parent=Object.getOwnPropertyDescriptor(np,'parentElement').get;
 const assigned=Object.getOwnPropertyDescriptor(ep,'assignedSlot')?.get;
 const connected=Object.getOwnPropertyDescriptor(np,'isConnected').get;
 let n=el,depth=0,transparent=false,ariaDisabled=null,inert=false,hidden=false;
 while(n&&depth++<256){
  const style=getComputedStyle(n),attr=ep.getAttribute.call(n,'aria-disabled')?.trim().toLowerCase();
  if(style.display!=='contents'){
   transparent||=style.opacity!==''&&Number(style.opacity)===0;
   hidden||=style.display==='none'||style.contentVisibility==='hidden';
  }
  if(ariaDisabled===null&&(attr==='true'||attr==='false'))ariaDisabled=attr==='true';
  inert||=ep.hasAttribute.call(n,'inert');
  n=assigned?.call(n)??parent.call(n)??np.getRootNode.call(n)?.host;
 }
 const visibility=getComputedStyle(el).visibility;
 hidden||=visibility==='hidden'||visibility==='collapse'||!connected.call(el);
 return {transparent,hidden,ariaDisabled:ariaDisabled===true,inert,disabled:ep.matches.call(el,':disabled'),complete:!n};
}
