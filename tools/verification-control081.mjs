import {prefixUTF16} from './utf16-slice.mjs';
import {verificationSignals107} from './verification-signals107.mjs';

// Serialized into the selected document's observation code. Only a label
// heuristic, with no current field values, widget internals or page actions.
export function verificationControl081(node,{maxChars=128,deadline=Infinity}={},prefix=prefixUTF16,phrase){
 const tag=String(node.tagName||'').toLowerCase();
 const role=(node.getAttribute('role')||'').slice(0,32).trim().toLowerCase();
 const type=tag==='input'?(node.getAttribute('type')||'').slice(0,16).toLowerCase():'';
 const inputButton=tag==='input'&&['button','submit','reset'].includes(type);
 if(tag==='input'&&!inputButton&&type!=='checkbox')return null;
 if(tag!=='button'&&tag!=='input'&&!['button','checkbox'].includes(role))return null;
 const normalize=text=>text.replace(/\s+/g,' ').trim();
 const limit=(value,source)=>{const part=prefix(value,maxChars),valid=part.isWellFormed();return {text:valid?normalize(part):'',source,truncated:!valid||part.length<value.length};};
 let visited=0;
 const textFrom=(root,includeHidden=false)=>{
  let text='';
  const work=root?[root]:[];
  while(work.length){
   if(visited++>=64||performance.now()>=deadline)return {text,truncated:true};
   const item=work.pop();
   if(item!==root&&item.nextSibling)work.push(item.nextSibling);
   if(item.nodeType===3){
    const value=item.nodeValue||'',room=maxChars-text.length;
    if(value.length>room)return {text:text+prefix(value,room),truncated:true};
    text+=value;
   }else if(item.nodeType===1){
    if(/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(item.tagName))continue;
    if(!includeHidden){
     const style=getComputedStyle(item);
     if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||style.contentVisibility==='hidden'||Number(style.opacity)===0)continue;
    }
    if(item.firstChild)work.push(item.firstChild);
   }
  }
  return {text,truncated:false};
 };
 const combine=(count,rootAt,source,includeHidden)=>{
  let text='';
  for(let i=0;i<Math.min(count,4);i++){
   const part=textFrom(rootAt(i),includeHidden);
   if(part.text)text+=(text?' ':'')+part.text;
   const label=limit(text,source);
   if(part.truncated||label.truncated)return {...label,truncated:true};
  }
  return {...limit(text,source),truncated:count>4};
 };
 const suppliedIds=node.getAttribute('aria-labelledby');
 let label;
 if(suppliedIds){
  if(suppliedIds.length>256)label={text:'',source:'aria-labelledby',truncated:true};
  else{
   const ids=suppliedIds.trim().split(/\s+/).filter(Boolean);
   label=combine(ids.length,i=>node.ownerDocument?.getElementById?.(ids[i]),'aria-labelledby',true);
  }
 }
 if(!label?.text&&!label?.truncated)label=limit(node.getAttribute('aria-label')||'','aria-label');
 if(!label.text&&!label.truncated&&inputButton)label=limit(node.getAttribute('value')||'','button-value-attribute');
 if(!label.text&&!label.truncated&&node.labels?.length)label=combine(node.labels.length,i=>node.labels[i],'associated-label',false);
 if(!label.text&&!label.truncated&&tag!=='input'){
  const part=textFrom(node);
  label=limit(part.text,'visible-control-text');
  label.truncated||=part.truncated;
 }
 const language=!label.truncated?(phrase??verificationSignals107().phrase)('control',label.text):null;
 return {...label,matched:language!==null,...(language?{language}:{})};
}
