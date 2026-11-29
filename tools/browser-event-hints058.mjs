import {scriptValue} from './script-data.mjs';
import {randomUUID} from 'node:crypto';
import {withinCodePoints} from './utf16-slice.mjs';
const defaults=['copy','cut','paste','input','selectionchange','focus','blur','focusin','focusout','visibilitychange','contextmenu','selectstart','pointerdown','mousedown','click','keydown','beforeinput','submit','dragstart','beforeprint','afterprint'];
const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const typeOk=s=>typeof s==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(s);
const unavailable=e=>e?.protocolCode===-32601||e?.diagnostic?.protocolCode===-32601||e?.diagnostic?.category==='method-not-found'||e?.code===-32601;

export const browserEventHints058Methods={async inspectEventInterference(tabId,{selector='body',includeDocument=false,includeWindow=false,maxAncestors=0,maxListeners=100,types=defaults}={}){
 if(typeof selector!=='string'||!selector.length||!withinCodePoints(selector,512)||typeof includeDocument!=='boolean'||typeof includeWindow!=='boolean'||!integer(maxAncestors,0,16)||!integer(maxListeners,1,500)||!Array.isArray(types)||!types.length||types.length>32||new Set(types).size!==types.length||!types.every(typeOk))throw Object.assign(Error('Invalid event hint options'),{code:'INVALID_ARGUMENT'});
 const lease=this.leases?.get(tabId),session=this.session,connection=lease?.connectionDocument;if(!lease||!connection||!session)throw Error('Active same-session tab lease required');
 const stableLease=()=>this.leases?.get(tabId)===lease&&this.session===session&&lease.connectionDocument===connection;
 const cdp=async(method,params)=>{if(!stableLease())throw Error('Lease changed');return this.cdp(tabId,method,params,{expectedConnectionDocument:connection,...(method==='DOMDebugger.getEventListeners'?{diagnosticDetail:true,acknowledgeDiagnosticDetails:true}:{})});};
 const initial=await this.identity(tabId);if(!stableLease()||typeof initial?.document!=='string'||typeof initial?.url!=='string')throw Error('Source identity unavailable');
 const sameSource=async()=>{if(!stableLease())return false;const now=await this.identity(tabId);return stableLease()&&initial.document===now?.document&&initial.url===now?.url;};
 const group='devaiaye-event-hints058-'+randomUUID(),ids=new Set(),rows=[],targets=[];let state='ok',failure=null,cleanup={state:'confirmed',failedReleases:0,group:'confirmed'},rawListenerCount=0,matchingCount=0;
 try{
  const choices=[['element',`(()=>{const a=Document.prototype.querySelectorAll.call(document,${scriptValue(selector)});return a.length===1?a[0]:null})()`]];
  for(let i=1;i<=maxAncestors;i++)choices.push(['ancestor-'+i,i]);
  if(includeDocument)choices.push(['document','document']);if(includeWindow)choices.push(['window','window']);
  let elementId=null;for(const [kind,expression] of choices){
   const root=kind.startsWith('ancestor-')?await cdp('Runtime.callFunctionOn',{objectId:elementId,functionDeclaration:`function(selector,depth){const a=Document.prototype.querySelectorAll.call(document,selector);if(a.length!==1||a[0]!==this)throw Error('DEVAIAYE_TARGET_CHANGED');let n=this;const g=Object.getOwnPropertyDescriptor(Node.prototype,'parentNode').get;for(let j=0;j<depth&&n;j++)n=g.call(n);return n&&n.nodeType===1?n:null}`,arguments:[{value:selector},{value:expression}],objectGroup:group,returnByValue:false,generatePreview:false,silent:true}):await cdp('Runtime.evaluate',{expression,objectGroup:group,returnByValue:false,generatePreview:false,silent:true});
   const objectId=root?.result?.objectId;if(objectId)ids.add(objectId);
   if(root?.exceptionDetails){state=kind.startsWith('ancestor-')&&String(root.exceptionDetails?.exception?.description||'').includes('DEVAIAYE_TARGET_CHANGED')?'target-changed':'target-unavailable';break;}
   if(!objectId){if(kind.startsWith('ancestor-')){targets.push({target:kind,state:'not-present'});continue;}state=kind==='element'?'selector-not-unique-or-missing':'target-unavailable';break;}
   if(kind==='element')elementId=objectId;let response;try{response=await cdp('DOMDebugger.getEventListeners',{objectId,depth:1,pierce:false});}catch(e){state=unavailable(e)?'unsupported':'unavailable';failure='listener-query';if(state!=='unsupported')cleanup.state='unknown';break;}
   if(!Array.isArray(response?.listeners)){state='unavailable';failure='invalid-listener-response';cleanup.state='unknown';break;}
   let matched=0,returned=0;
   for(const entry of response.listeners){
    for(const key of ['handler','originalHandler']){const id=entry?.[key]?.objectId;if(typeof id==='string')ids.add(id);}
    if(!types.includes(entry?.type))continue;matched++;matchingCount++;
    if(rows.length>=maxListeners)continue;
    rows.push({target:kind,type:entry.type,useCapture:typeof entry.useCapture==='boolean'?entry.useCapture:null,passive:typeof entry.passive==='boolean'?entry.passive:null,once:typeof entry.once==='boolean'?entry.once:null,scriptId:typeof entry.scriptId==='string'&&/^[0-9]{1,64}$/.test(entry.scriptId)?entry.scriptId:null,lineNumber:integer(entry.lineNumber,0,2147483647)?entry.lineNumber:null,columnNumber:integer(entry.columnNumber,0,2147483647)?entry.columnNumber:null});returned++;
   }
   rawListenerCount+=response.listeners.length;targets.push({target:kind,rawListenerCount:response.listeners.length,matchingCount:matched,returnedCount:returned});
  }
  if(state==='ok'&&!await sameSource())state='source-changed';
 }catch(e){state='unavailable';failure='source-or-protocol';}
 finally{
  try{await cdp('Runtime.releaseObjectGroup',{objectGroup:group});cleanup.method='object-group';}catch{cleanup.group='unknown';cleanup.method='individual-fallback';for(const objectId of ids){try{await cdp('Runtime.releaseObject',{objectId});}catch{cleanup.failedReleases++;}}}
  if(cleanup.failedReleases||cleanup.group!=='confirmed')cleanup.state='unknown';
 }
 // Source change or failed query means partial observations must not be mistaken for a complete census.
 return {kind:'event-interference-hints',state,failure,targets,rawListenerCount,matchingCount,returnedCount:rows.length,truncated:matchingCount>rows.length,listeners:rows,cleanup,coverage:{requestedTargets:1+maxAncestors+Number(includeDocument)+Number(includeWindow),queriedTargets:targets.filter(t=>t.state!=='not-present').length,maxAncestors,maxListeners,types,scope:'One unique main-document light-DOM element; bounded parent elements and optional document/window. Ancestors are traversed from the initially selected element; ancestor slots beyond the root are reported absent. No frames or shadow roots.',limits:'Presence does not prove cancellation or intent. Delegated listeners elsewhere, property handler reporting, closed roots and application state are not fully covered. CDP supplies complete per-target listener responses before local filtering and truncation; Normal cleanup releases the unique owned object group; failed group cleanup falls back to returned object IDs and remains uncertain.',attribution:'Listeners may originate from page, extension, browser or automation code; script IDs alone do not attribute them.',trust:'Page and protocol metadata are untrusted; script IDs and positions are hints, not source provenance.'}};
}};
const int=(minimum,maximum)=>({type:'integer',minimum,maximum});
export const browserEventHints058Schemas={inspectEventInterference:{type:'object',additionalProperties:false,properties:{selector:{type:'string',minLength:1,maxLength:512},includeDocument:{type:'boolean'},includeWindow:{type:'boolean'},maxAncestors:int(0,16),maxListeners:int(1,500),types:{type:'array',minItems:1,maxItems:32,uniqueItems:true,items:{type:'string',pattern:'^[a-z][a-z0-9_-]{0,63}$'}}}}};



