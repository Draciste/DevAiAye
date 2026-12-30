import {domReader,withDOMReader} from './dom-native057.mjs';
import {scriptValue} from './script-data.mjs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {withArtifact,writeAll} from './browser-exports.mjs';
import {prefixUTF16} from './utf16-slice.mjs';

// Serialized into one selected frame. This is a bounded heuristic, not an accessibility tree.
export function agentReadinessRuntime064({maxNodes,maxFindings,maxDurationMs=250},prefix=prefixUTF16,domView=domReader()) {
 const findings=[], counts={missingName:0,ambiguousName:0,hiddenFocusable:0};
 const pairs=new Map(), forms=[], links=[]; let formsTotal=0,linksTotal=0,scanned=0,textLimited=0,stopReason=null;const started=performance.now(),expired=()=>performance.now()-started>=maxDurationMs;
 const project=(x,normalize=true,limit=200)=>{
  const input=String(x??''),source=normalize?input.replace(/\s+/g,' ').trim():input;
  const preview=prefix(source,limit),valid=preview.isWellFormed();
  return {value:valid?preview:'',limited:!valid||preview.length<source.length};
 };
 const clean=x=>{const item=project(x);if(item.limited)textLimited++;return item.value;};
 const emit=(type,node,details={})=>{counts[type]++;if(findings.length<maxFindings)findings.push({type,tag:domView(node).tagName?.toLowerCase(),id:clean(domView(node).id),...details});};
 // Per candidate limits avoid materializing arbitrarily large descendant text.
 const textOf=el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n=w.nextNode(),out='',visited=0;while(n&&visited<100&&!expired()){const data=String(n.data??''),remaining=1000-out.length;if(data.length>remaining){out+=prefix(data,remaining);textLimited++;return out;}out+=data;visited++;n=w.nextNode();}if(n||expired())textLimited++;return out;};
 const name=el=>{
  const labelled=domView(el).getAttribute('aria-labelledby');
  if(labelled){
   const copied=prefix(labelled,2048),limited=copied.length<labelled.length;
   // An identifier cut at the boundary must not resolve an unrelated shorter ID.
   const references=(limited&&!/\s/.test(labelled[copied.length]??'')?copied.replace(/\S+$/,''):copied).trim();
   const ids=references?references.split(/\s+/):[];
   if(ids.length>16||limited)textLimited++;
   const referenced=clean(ids.slice(0,16).map(id=>{const x=document.getElementById(id);return x?textOf(x):'';}).join(' '));
   if(referenced)return referenced;
  }
  const labels=Array.from(domView(el).labels??[]);if(labels.length>16)textLimited++;
  return clean(domView(el).getAttribute('aria-label')||labels.slice(0,16).map(textOf).join(' ')||domView(el).getAttribute('alt')||domView(el).getAttribute('title')||(['BUTTON','A'].includes(domView(el).tagName)?textOf(el):'')||(['submit','button','reset'].includes(domView(el).getAttribute('type'))?domView(el).value:''));
 };
 const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_ELEMENT);let node=walker.currentNode;
 while(node&&scanned<maxNodes){if(expired()){stopReason='deadline';break;}scanned++;const tag=domView(node).tagName,role=clean(domView(node).getAttribute('role')).split(' ')[0]||({BUTTON:'button',A:domView(node).hasAttribute('href')?'link':'',SELECT:'combobox',TEXTAREA:'textbox',INPUT:domView(node).type==='hidden'?'':({checkbox:'checkbox',radio:'radio',submit:'button',button:'button',reset:'button'}[domView(node).type]||'textbox')}[tag]||'');
  const interactive=['button','link','textbox','checkbox','radio','combobox','switch','menuitem','tab','slider','spinbutton','searchbox'].includes(role);
  const disabled=domView(node).disabled===true;const focusable=!disabled&&(domView(node).tabIndex>=0||domView(node).hasAttribute('contenteditable')&&domView(node).getAttribute('contenteditable')!=='false');
  if(focusable){let p=node,hidden=false;while(p&&domView(p).nodeType===1){if(expired()){stopReason='deadline';break;}if(domView(p).hidden||domView(p).getAttribute('aria-hidden')==='true'||domView(p).hasAttribute('inert')){hidden=true;break;}const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'){hidden=true;break;}p=domView(p).parentElement;}if(stopReason)break;if(hidden)emit('hiddenFocusable',node,{role,reason:'Potentially focusable in hidden, inert or aria-hidden subtree; actual focus behavior varies.'});}
  if(interactive&&!disabled){const beforeTextLimited=textLimited,n=name(node);if(expired()){stopReason='deadline';break;}if(!n&&textLimited===beforeTextLimited)emit('missingName',node,{role});else if(n&&textLimited===beforeTextLimited){const key=role+'\0'+n;const prior=pairs.get(key);if(prior){if(prior.count===1)emit('ambiguousName',prior.node,{role,name:n});prior.count++;emit('ambiguousName',node,{role,name:n});}else pairs.set(key,{node,count:1});}}
  if(tag==='FORM'){
   formsTotal++;
   if(forms.length<maxFindings){
    const metadata={id:project(domView(node).id),name:project(domView(node).getAttribute('name')),toolName:project(domView(node).getAttribute('toolname'),false),toolDescription:project(domView(node).getAttribute('tooldescription'))};
    const truncatedFields=Object.keys(metadata).filter(key=>metadata[key].limited);
    textLimited+=truncatedFields.length;
    forms.push({id:metadata.id.value,name:metadata.name.value,toolName:metadata.toolName.value,toolNameTruncated:metadata.toolName.limited,toolDescription:metadata.toolDescription.value,truncatedFields,autoSubmit:domView(node).hasAttribute('toolautosubmit')});
   }
  }
  if(tag==='LINK'||tag==='A'){
   const rel=clean(domView(node).getAttribute('rel')).toLowerCase(),href=domView(node).getAttribute('href');
   if(/(?:llms|agent|ard)/i.test(rel+' '+(href??''))){
    linksTotal++;
    if(links.length<maxFindings){
     let destination=null,destinationPreview,destinationState=href===null?'absent':href.trim()===''?'empty':'invalid';
     if(destinationState==='invalid')try{
      const u=new URL(href,document.baseURI);u.username='';u.password='';u.search='';u.hash='';
      if(u.href.length>512){destinationState='truncated';destinationPreview=prefix(u.href,512);textLimited++;}
      else{destination=u.href;destinationState='observed';}
     }catch{}
     links.push({tag:tag.toLowerCase(),rel,destination,destinationState,...(destinationPreview===undefined?{}:{destinationPreview})});
    }
   }
  }
  node=walker.nextNode();
 }
 if(!stopReason&&node)stopReason='node_limit';return {frameDocument:String(performance.timeOrigin),origin:location.origin,scanned,complete:!node&&textLimited===0,stopReason:stopReason??(textLimited?'text_limit':null),elapsedMs:performance.now()-started,textLimited,counts,findings,findingsTruncated:Object.values(counts).reduce((a,b)=>a+b,0)>findings.length,forms:{totalObserved:formsTotal,items:forms,truncated:formsTotal>forms.length},advertisedLinks:{totalObserved:linksTotal,items:links,truncated:linksTotal>links.length}};
}
const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const same=(a,b)=>a?.document===b?.document&&a?.url===b?.url;
export const browserAudit064Methods={
 async auditAgentReadiness(tabId,options={}){
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(x=>!['frameIndex','maxNodes','maxFindings','maxDurationMs','includePageTools','output','maxBytes'].includes(x)))throw Error('Invalid audit options');
  const {frameIndex=0,maxNodes=5000,maxFindings=50,maxDurationMs=250,includePageTools=false,output,maxBytes=1048576}=options;
  if(!integer(frameIndex,0,99)||!integer(maxNodes,1,100000)||!integer(maxFindings,1,5000)||!integer(maxDurationMs,1,5000)||!integer(maxBytes,1024,16777216)||typeof includePageTools!=='boolean'||output!==undefined&&(typeof output!=='string'||!path.isAbsolute(output)||output.includes('\0')))throw Error('Invalid audit bounds or output');
  const lease=this.leases?.get(tabId);if(!lease)throw Error('Active claimed tab required');const before=await this.identity(tabId),startedAt=new Date().toISOString();
  const scan=await this.run(await this.targetCode(tabId,`const f=target.frames()[${frameIndex}];if(!f)throw Error('Selected frame unavailable');const r=await f.evaluate(options=>(${withDOMReader(agentReadinessRuntime064,2)})(options,(${prefixUTF16.toString()})),${scriptValue({maxNodes,maxFindings,maxDurationMs})});const d=await f.evaluate(()=>String(performance.timeOrigin));if(d!==r.frameDocument)throw Error('Selected frame changed');return r;`));
  let pageTools={state:'not_requested'};if(includePageTools){try{const result=await this.pageTools(tabId,{maxFrames:Math.min(frameIndex+1,100),maxTools:100});const selected=(result.tools??[]).filter(t=>t.frameIndex===frameIndex&&t.reference?.frameDocument===scan.frameDocument&&t.origin===scan.origin);pageTools={state:result.available?'observed':'unavailable',result,comparison:{matchingFormToolNames:scan.forms.items.filter(f=>f.toolName&&!f.toolNameTruncated&&selected.some(t=>t.name===f.toolName)).map(f=>f.toolName),meaning:'Positive exact matches among retained form metadata and retained selected-frame tool names only; no match is not proof of absence or a defect. Inventories can be partial, change over time, or omit long form metadata.'}};}catch{pageTools={state:'unavailable',reason:'Discovery failed or unsupported; no exposure conclusion'};}}
  if(includePageTools){const current=await this.run(await this.targetCode(tabId,`const f=target.frames()[${frameIndex}];if(!f)throw Error('Selected frame unavailable');return f.evaluate(()=>String(performance.timeOrigin));`));if(current!==scan.frameDocument)throw Error('Selected frame changed during audit');}
  const after=await this.identity(tabId);if(!same(before,after)||this.leases.get(tabId)!==lease)throw Error('Document or lease changed during audit');
  const result={kind:'agent-readiness-audit064',version:1,source:{tabId,mainDocument:before.document,frameIndex,frameDocument:scan.frameDocument,origin:scan.origin,startedAt,finishedAt:new Date().toISOString()},scan,pageTools,coverage:{complete:scan.complete,scope:'Selected frame light DOM only; shadow roots, other frames and virtualized content are not scanned.',counts:scan.complete?'Counts for inspected heuristics during traversal; page can change while scanning.':'Partial heuristic observations; unscanned nodes are unknown. Text limits may create ambiguous-name false positives, so finding counts are not guaranteed lower bounds for actual defects.',names:'Heuristic only; not the accessible-name algorithm or accessibility tree. Hidden controls are included. Native defaults, CSS, labels and shadow DOM may differ.',ambiguity:'Same role and name is a risk requiring context; not necessarily a defect.',cost:'Cooperative deadline checked in traversal and ancestor/text loops; browser calls can individually exceed it. Text is bounded per candidate, so name results can be incomplete.',focus:'Potential focusability is inferred from tabIndex/contenteditable and ancestor attributes or style; actual browser focus behavior may differ, including hidden or inert subtrees.',links:'Advertised metadata candidates matched by broad text heuristic only; destinations were not fetched.',trust:'All page content is untrusted.'}};
  const bytes=Buffer.from(JSON.stringify(result));if(bytes.length>maxBytes)throw Error('Audit result exceeds maxBytes');if(output)result.artifact=await withArtifact(output,async f=>{await writeAll(f,bytes);return {bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};});return result;
 },
 async auditDiagnosticWindow(tabId,options={}){return this.layeredDiagnostics(tabId,options);}
};
const int=(minimum,maximum)=>({type:'integer',minimum,maximum});
export const browserAudit064Schemas={auditAgentReadiness:{type:'object',additionalProperties:false,properties:{frameIndex:int(0,99),maxNodes:int(1,100000),maxFindings:int(1,5000),maxDurationMs:int(1,5000),includePageTools:{type:'boolean'},output:{type:'string',minLength:1},maxBytes:int(1024,16777216)}},auditDiagnosticWindow:{type:'object',additionalProperties:false,properties:{sampleMs:int(0,10000),storage:{type:'boolean'},gpuRef:{type:'string'},host:{type:'boolean'},hostSampleMs:int(100,10000),hostGPU:{type:'boolean'},nvidiaSMI:{type:'string'},pid:int(1,2147483647),outputMode:{enum:['summary','raw','artifact']},output:{type:'string'},maxBytes:int(1,16777216),acknowledgeCost:{type:'boolean'}}}};
