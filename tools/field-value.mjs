// Serialized into a page. Probe a detached control, never assign to the live
// one to test syntax. Return only a reason, never the entered or old value.
export function checkFieldValue(node,{value,after=false,sequential=false}){
 if(!node.isConnected)return 'field-detached';
 let ariaDisabled;
 for(let e=node;e;e=e.assignedSlot??e.parentElement??e.getRootNode()?.host){
  const flag=e.getAttribute('aria-disabled')?.trim().toLowerCase();
  if(flag==='true'||flag==='false')ariaDisabled??=flag==='true';
  if(e.hasAttribute('inert'))return 'field-not-editable';
  if(e.matches(':modal'))break;
 }
 if(ariaDisabled||node.matches(':disabled')||node.readOnly||node.getAttribute('aria-readonly')?.trim().toLowerCase()==='true')
  return 'field-not-editable';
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
