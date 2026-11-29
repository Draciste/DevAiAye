import {parse} from '../runtime/node_modules/parse5/dist/index.js';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {prefixUTF16} from './utf16-slice.mjs';
export function inspectHTMLSource058(text,{maxItems=100,includePreviews=false}={}){
 const errors=[],errorCounts=Object.create(null);let totalErrors=0;
 const doc=parse(text,{sourceCodeLocationInfo:true,onParseError:e=>{totalErrors++;errorCounts[e.code]=(errorCounts[e.code]||0)+1;if(errors.length<maxItems)errors.push({code:e.code,startOffset:e.startOffset,endOffset:e.endOffset,startLine:e.startLine,startCol:e.startCol});}});
 const stack=[doc],ids=new Map(),tagCounts=Object.create(null),signals=[];let nodes=0,elements=0,signalCount=0,inlineHandlers=0,omittedTagTypes=0;
 while(stack.length&&nodes<100000){const n=stack.pop();nodes++;if(n.tagName){elements++;if(Object.hasOwn(tagCounts,n.tagName))tagCounts[n.tagName]++;else if(Object.keys(tagCounts).length<128)tagCounts[n.tagName]=1;else omittedTagTypes++;
   const attributes=new Map((n.attrs||[]).map(a=>[a.name,a.value])),id=attributes.get('id');if(id){const digest=createHash('sha256').update(id).digest('hex'),old=ids.get(digest);if(old)old.count++;else ids.set(digest,{sha256:digest,count:1,...(includePreviews?{preview:prefixUTF16(id,128),previewTruncated:id.length>128}:{})});}
   for(const a of n.attrs||[]){let kind;if(/^on/i.test(a.name)){kind='inline-event-handler';inlineHandlers++;}else if(['href','src','action','formaction'].includes(a.name)&&/^\s*(?:javascript|data):/i.test(a.value))kind='active-or-embedded-scheme';if(kind){signalCount++;if(signals.length<maxItems)signals.push({kind,tag:n.tagName,attribute:prefixUTF16(a.name,128),startOffset:n.sourceCodeLocation?.startOffset??null});}}
  }
  if(n.content)stack.push(n.content);if(n.childNodes)for(let i=n.childNodes.length-1;i>=0;i--)stack.push(n.childNodes[i]);
 }
 const duplicates=[...ids.values()].filter(x=>x.count>1);const truncated=stack.length>0||totalErrors>errors.length||signalCount>signals.length||duplicates.length>maxItems||omittedTagTypes>0;
 const version=JSON.parse(readFileSync(new URL('../runtime/node_modules/parse5/package.json',import.meta.url),'utf8')).version;
 return {kind:'html-source-inspection',state:truncated?'incomplete':totalErrors?'parsed-with-recovery':'parsed',parser:{name:'parse5',version,scriptingEnabled:true},documentMode:doc.mode,nodes,elements,tagCounts,errors,errorCounts,totalErrors,duplicateAttributes:errorCounts['duplicate-attribute']||0,duplicateIDs:duplicates.slice(0,maxItems),idScope:'Source-wide including template contents; repeated IDs are not necessarily collisions within one DOM tree',signals,inlineHandlers,coverage:{complete:!truncated,treeWalkTruncated:stack.length>0,errorItemsTruncated:totalErrors>errors.length,signalItemsTruncated:signalCount>signals.length,duplicateIDsTruncated:duplicates.length>maxItems,omittedTagTypes,scope:'Supplied local UTF-8 HTML as a document with scripting parsing flag enabled; script is never executed'},meaning:'Parser recovery and syntax are evidence about supplied source only, not live DOM, browser equivalence, exploitability or intent. Duplicate attributes may no longer exist in serialized live DOM. No attribute values/handler bodies returned except explicitly requested bounded ID previews.'};
}
