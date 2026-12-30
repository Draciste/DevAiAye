import {domReader} from './dom-native057.mjs';
import {prefixUTF16} from './utf16-slice.mjs';
import {verificationSignals107} from './verification-signals107.mjs';

// Serialized into the selected document's observation code. Only a label
// heuristic, with no current field values, widget internals or page actions.
export function verificationControl081(node,{maxChars=128,deadline=Infinity}={},prefix=prefixUTF16,phrase,domView=domReader()){
 const tag=String(domView(node).tagName||'').toLowerCase();
 const role=(domView(node).getAttribute('role')||'').slice(0,32).trim().toLowerCase();
 const type=tag==='input'?(domView(node).getAttribute('type')||'').slice(0,16).toLowerCase():'';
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
   if(item!==root&&domView(item).nextSibling)work.push(domView(item).nextSibling);
   if(domView(item).nodeType===3){
    const value=item.nodeValue||'',room=maxChars-text.length;
    if(value.length>room)return {text:text+prefix(value,room),truncated:true};
    text+=value;
   }else if(domView(item).nodeType===1){
    if(/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(domView(item).tagName))continue;
    if(!includeHidden){
     const style=getComputedStyle(item);
     if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||style.contentVisibility==='hidden'||Number(style.opacity)===0)continue;
    }
    if(domView(item).firstChild)work.push(domView(item).firstChild);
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
 const suppliedIds=domView(node).getAttribute('aria-labelledby');
 let label;
 if(suppliedIds){
  if(suppliedIds.length>256)label={text:'',source:'aria-labelledby',truncated:true};
  else{
   const ids=suppliedIds.trim().split(/\s+/).filter(Boolean);
   label=combine(ids.length,i=>domView(node).ownerDocument?.getElementById?.(ids[i]),'aria-labelledby',true);
  }
 }
 if(!label?.text&&!label?.truncated)label=limit(domView(node).getAttribute('aria-label')||'','aria-label');
 if(!label.text&&!label.truncated&&inputButton)label=limit(domView(node).getAttribute('value')||'','button-value-attribute');
 if(!label.text&&!label.truncated&&domView(node).labels?.length)label=combine(domView(node).labels.length,i=>domView(node).labels[i],'associated-label',false);
 if(!label.text&&!label.truncated&&tag!=='input'){
  const part=textFrom(node);
  label=limit(part.text,'visible-control-text');
  label.truncated||=part.truncated;
 }
 const language=!label.truncated?(phrase??verificationSignals107().phrase)('control',label.text):null;
 return {...label,matched:language!==null,...(language?{language}:{})};
}
