import {domReader,withDOMReader} from './dom-native057.mjs';
import {createHash} from 'node:crypto';
import {Worker} from 'node:worker_threads';
import {runTargetRead} from './browser-read-failure.mjs';
import {scriptValue} from './script-data.mjs';
import {checkReadOptions} from './read-contract.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {inspectObservationSource,observationLimits} from './observation-source.mjs';

const identity={type:'string',pattern:'^[a-f0-9]{64}$'};
const readerFingerprint={type:'object',additionalProperties:false,required:['address','document','scope','content','references','targets'],
 properties:Object.fromEntries(['address','document','scope','content','references','targets'].map(k=>[k,identity]))};
export const scopedSchemas={readScoped:{
 type:'object',additionalProperties:false,required:['selector','reader'],properties:{
  selector:{type:'string',minLength:1,maxLength:1024,pattern:'\\S',description:'Exactly one permitted light-DOM CSS root in the top document.'},
  reader:{enum:['aria-ai','article']},maxChars:{type:'integer',minimum:128,maximum:64000},
  includeDescendantFrames:{type:'boolean',description:'Explicitly permit every frame nested within this selection for this read, including third-party content.'},
  compareTo:readerFingerprint
 },allOf:[{if:{properties:{reader:{const:'article'}}},then:{properties:{includeDescendantFrames:{const:false}}}}]
}};

// Run in the selected document. This preflight counts shadow subtrees and
// rejects explicit references to other regions before asking for AI mode.
function region(root,o,domView=domReader()){
 const blocked=reason=>({error:reason});
 const roots=document.querySelectorAll(o.selector);
 if(roots.length!==1||roots[0]!==root)return blocked('selection-changed');
 const todo=[[root,0,0]],tree=[],counts={frames:0,openHosts:0,controls:0,tables:0,links:0};
 const end=performance.now()+240;
 let n=0,chars=0;
 while(todo.length){
  const [node,parent,depth]=todo.pop();
  if(++n>8000||depth>96||performance.now()>=end)return blocked('scope-limit');
  if(domView(node).nodeType===3){
   if(o.reader==='article'&&node.data){
    if((chars+=node.length)>200000)return blocked('scope-limit');
    tree.push({parent,text:node.data});
   }
   continue;
  }
  let next=parent;
  if(domView(node).nodeType===1){
   if(domView(node).matches('iframe,frame')){
    counts.frames++;
    if(o.reader==='aria-ai'&&!o.includeDescendantFrames)return blocked('frame-permission-required');
   }
   if(domView(node).matches('input[type=password],input[autocomplete^=cc-],input[autocomplete=one-time-code]'))return blocked('sensitive-form');
   if(domView(node).matches('button,input,select,textarea,form,[role=button]'))counts.controls++;
   if(domView(node).matches('table,[role=table],[role=grid]'))counts.tables++;
   if(domView(node).matches('a[href]'))counts.links++;
   if(domView(node).shadowRoot){
    counts.openHosts++;
    if(o.reader==='aria-ai')todo.push([domView(node).shadowRoot,parent,depth+1]);
   }
   if(o.reader==='aria-ai'){
    for(const key of ['aria-labelledby','aria-describedby','aria-owns','aria-details','aria-errormessage']){
     const ids=domView(node).getAttribute(key);
     if(!ids)continue;
     if(ids.length>2048)return blocked('scope-limit');
     for(const id of ids.split(/\s+/)){
      const ref=domView(node).getRootNode().getElementById?.(id);
      if(ref&&domView(ref).getRootNode()===document&&!domView(root).contains(ref))return blocked('external-accessible-relation');
     }
    }
    if(domView(node).matches('input,button,textarea,select,output,meter,progress')&&domView(node).labels&&
      Array.from(domView(node).labels).some(e=>domView(e).getRootNode()===document&&!domView(root).contains(e)))return blocked('external-accessible-relation');
   }else{
    if(domView(node).matches('script,style,noscript,template,object,embed,iframe,canvas,svg,video,audio,head,[hidden],input,textarea,select')||
      getComputedStyle(node).display==='none'||getComputedStyle(node).visibility==='hidden')continue;
    const tag=domView(node).localName;
    tree.push({parent,tag:/^[a-z][a-z0-9-]{0,40}$/.test(tag)?tag:'div',
     styleClass:(domView(node).getAttribute('class')||'').slice(0,128)});
    next=tree.length;
   }
  }
  for(let k=domView(node).lastChild;k;k=domView(k).previousSibling){
   if(todo.length>=8000)return blocked('scope-limit');
   todo.push([k,next,depth+1]);
  }
 }
 if(o.reader==='article'){
  const original=domView(root).innerText;
  if(typeof original!=='string'||original.length>200000)return blocked('scope-limit');
  return {counts,tree,original};
 }
 return {counts};
}

// Serialized into the provider. Keep references solely for a one-way change
// comparison. Links and frame bases can contain private query parameters.
function imageOfTree(rows,allowFrames){
 const flat=[],refs=[],targets=[];
 let items=0,units=0,frames=0;
 function visit(nodes,frame,depth){
  if(!Array.isArray(nodes)||depth>96)throw Error();
  for(const part of nodes){
   // Static text may be a literal string alongside structured children.
   const node=typeof part==='string'?{role:'text',text:part}:part;
   if(!node||typeof node.role!=='string'||++items>10000)throw Error();
   const record={frame,depth,role:node.role};
   for(const k of ['name','text','level','checked','disabled','expanded','active','ariaHidden','invalid','pressed','required','selected','placeholder']){
    if(['string','number','boolean'].includes(typeof node[k]))record[k]=node[k];
   }
   if(record.name&&record.text&&record.name!==record.text)record.nameAndTextDiffer=true;
   const child=node.role==='iframe'||node.role==='frame'||node.baseURI!==undefined;
   if(child){
    if(!allowFrames)return false;
    record.childFrame=++frames;
    try{record.frameOrigin=new URL(node.baseURI).origin;}catch{}
   }
   if((units+=JSON.stringify(record).length)>1000000)throw Error();
   flat.push(record);
   if(node.ref)refs.push([items,node.ref]);
   if(node.url||node.baseURI)targets.push([items,node.url,node.baseURI]);
   if(node.children&&!visit(node.children,child?record.childFrame:frame,depth+1))return false;
  }
  return true;
 }
 if(!visit(rows,0,0))return {error:'frame-permission-required'};
 return {flat,refs,targets,frames};
}

async function scopedProvider(target,o,sample,inspect,project,identity){
 const start=await identity();
 const unique=await target.evaluate(s=>{
  try{return document.querySelectorAll(s).length;}catch{return null;}
 },o.selector);
 if(unique!==1)return {error:unique===null?'invalid-selector':unique===0?'missing-region':'ambiguous-region'};
 const locator=target.locator('css:light='+o.selector);
 const handle=await locator.elementHandle({timeout:1500});
 try{
  const args={limits:o.limits,source:'aria'};
  const fit=await handle.evaluate(inspect,args);
  if(fit.error)return {error:'scope-limit'};
  const initial=await handle.evaluate(sample,o);
  if(initial.error)return initial;
  let ai;
  if(o.reader==='aria-ai'){
   if(typeof locator.ariaSnapshotJSON!=='function')return {error:'structured-snapshot-unavailable'};
   const tree=await locator.ariaSnapshotJSON({mode:'ai',timeout:2200});
   try{ai=project(tree,o.includeDescendantFrames);}catch{return {error:'snapshot-incomplete-or-out-of-bounds'};}
   if(ai.error)return ai;
   const check=await handle.evaluate(sample,o);
   if(check.error||JSON.stringify(initial.counts)!==JSON.stringify(check.counts))return {error:'selection-changed'};
  }
  const done=await identity();
  if(start.document!==done.document||start.url!==done.url||start.url.length>16384||
     !await handle.evaluate((e,s)=>e.isConnected&&document.querySelector(s)===e,o.selector))return {error:'document-or-selection-changed'};
  return {address:start.url,document:start.document,...initial,ai};
 }finally{await handle.dispose();}
}

const digest=x=>createHash('sha256').update(JSON.stringify(x),'utf8').digest('hex');
const crop=(s,k)=>s.slice(0,k).replace(/[\ud800-\udbff]$/,'');
const clip=(s,k)=>({text:crop(s,k),truncated:s.length>k,units:s.length});
function article(tree){
 return new Promise(resolve=>{
  const worker=new Worker(new URL('./article-worker.mjs',import.meta.url),
   {workerData:tree,stdout:true,stderr:true,resourceLimits:{maxOldGenerationSizeMb:128}});
  worker.stdout.resume();worker.stderr.resume();
  const finish=value=>{clearTimeout(timer);resolve(value);void worker.terminate();};
  const timer=setTimeout(()=>finish({state:'reader-timeout'}),4000);
  worker.once('message',finish);
  worker.once('error',()=>finish({state:'reader-failed'}));
  worker.once('exit',()=>{clearTimeout(timer);resolve({state:'reader-unavailable'});});
 });
}

export const scopedMethods={
 async readScoped(tabId,options={}){
  checkReadOptions('readScoped',scopedSchemas.readScoped,options);
  const {selector,reader,maxChars=12000,includeDescendantFrames=false,compareTo}=options;
  const guard=originalClaimGuard083(this,tabId);
  const meta={kind:'scoped-read',reader,tabId,trust:'Untrusted page content. This selection cannot establish completeness or action identity.'};
  const unavailable=reason=>({...meta,state:'unavailable',reason,next:'Use a narrower permitted selector, readPage or a separate authorized frame read.'});
  if(selector.includes('>>'))return unavailable('invalid-selector');
  const input={selector,reader,includeDescendantFrames,limits:observationLimits};
  const body=`return await (${scopedProvider.toString()})(target,${scriptValue(input)},(${withDOMReader(region,2)}),
   (${inspectObservationSource.toString()}),(${imageOfTree.toString()}),readTrustedTarget);`;
  const raw=await runTargetRead(this,tabId,body,{sensitiveCode:true,admissionGuard:guard.check,
   maxOutputBytes:observationLimits.transportBytes,timeoutMs:10000},{trustedDocument:true});
  guard.check();
  if(!raw||raw.error)return unavailable(raw?.error||'source-unavailable');
  const {ai,original,counts,tree}=raw;
  const sample={address:digest(raw.address),document:digest(raw.document),scope:digest([selector,reader,includeDescendantFrames]),
   content:digest(ai?.flat??[tree,original]),references:digest(ai?.refs??[]),targets:digest(ai?.targets??[])};
  const comparison=compareTo&&(compareTo.scope!==sample.scope?{state:'different-scope'}:{
   state:'compared',sameAddress:sample.address===compareTo.address,sameDocument:sample.document===compareTo.document,
   sameSampledContent:sample.content===compareTo.content,
   ...(ai?{sameReferenceSequence:sample.references===compareTo.references,sameSampledTargets:sample.targets===compareTo.targets}:{}),
   limitation:'Changes in transient references alone do not prove a semantic change. Reacquire the target before acting.'});
  const base={...meta,counts,sample,...(comparison?{comparison}:{})};
  if(reader==='article'){
   const parsed=await article(tree);
   guard.check();
   const {text,...result}=parsed;
   return {...base,state:'source-observed',source:clip(original,maxChars),
    derived:{...result,...(text?clip(text,maxChars):{})},
    scope:'Selected light DOM. Compare the original with the derived prose. Inspect controls, tables, exceptions, prices, frames and illustrations separately.'};
  }
  const items=[];
  let used=0;
  for(const x of ai.flat){
   if((used+=JSON.stringify(x).length)>maxChars)break;
   items.push(x);
  }
  return {...base,state:items.length===ai.flat.length?'observed':'partial',items,total:ai.flat.length,frameBoundaries:ai.frames,
   scope:'AI accessibility tree. Frame 0 is the selected main document region. Nested frames are separate and may be incomplete. Compare visible claims independently.'};
 }
};
