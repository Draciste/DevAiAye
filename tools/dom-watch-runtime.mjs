import {domReader} from './dom-native057.mjs';
// Runs only in the named isolated world. The registry is not a page-world global.
export function domWatchRuntime(request,domView=domReader()) {
 const key=Symbol.for('DevAiAye.domWatch.v1');
 const registry=globalThis[key] ||= new Map();
 const now=Date.now();
 const stop=(w,reason)=>{if(!w.reason){w.reason=reason;w.observer.disconnect();w.rootObserver.disconnect();clearTimeout(w.timer);w.gcTimer=setTimeout(()=>{if(registry.get(w.id)===w)registry.delete(w.id);},60000);}};
 for(const [id,w] of registry)if(now>=w.expiresAt){stop(w,'expired');if(now>=w.expiresAt+60000)registry.delete(id);}
 const identity={document:String(performance.timeOrigin),url:location.href};
 if(request.op==='open'){
  if(registry.has(request.id))return {error:'duplicate_handle'};
  if([...registry.values()].filter(w=>!w.reason).length>=4)return {error:'watch_limit'};
  let matches;try{matches=document.querySelectorAll(request.selector);}catch{return {error:'invalid_selector'};}
  if(matches.length!==1)return {error:matches.length?'scope_ambiguous':'scope_not_found',count:matches.length};
  const root=matches[0];if(!domView(root).isConnected)return {error:'root_detached'};
  const w={id:request.id,root,identity,expiresAt:now+request.ttlMs,records:[],bytes:0,seq:0,dropped:0,reason:null,ids:new WeakMap(),nextId:0};
  const id=node=>{if(!node)return null;let n=w.ids.get(node);if(!n){n=++w.nextId;w.ids.set(node,n);}return n;};
  const privateNode=node=>{const e=domView(node)?.nodeType===1?node:domView(node)?.parentElement;return !e||!!domView(e).closest('input,textarea,select,option,script,style,[contenteditable]:not([contenteditable="false"])');};
  const add=entry=>{const bytes=new TextEncoder().encode(JSON.stringify(entry)).length;if(bytes>request.maxBytes){w.dropped++;return;}while(w.records.length>=request.maxRecords||w.bytes+bytes>request.maxBytes){const old=w.records.shift();w.bytes-=old.bytes;w.dropped++;}w.records.push({entry,bytes});w.bytes+=bytes;};
  w.observer=new MutationObserver(records=>{
   if(w.reason)return;
   if(!domView(w.root).isConnected){stop(w,'root_detached');return;}
   const count=Math.min(records.length,request.maxPerBatch);
   for(let i=0;i<count;i++){
    const record=records[i];
    const e={seq:++w.seq,type:record.type,target:id(record.target)};
    if(record.type==='childList'){e.added=record.addedNodes.length;e.removed=record.removedNodes.length;}
    if(request.mode==='content'&&!privateNode(record.target)){
     if(record.type==='characterData'){const text=String(record.target.data||'');e.text=text.slice(0,request.maxTextChars);e.textTruncated=text.length>request.maxTextChars;e.textLimit=request.maxTextChars;}
     if(record.type==='attributes'&&request.attributes.includes(record.attributeName)){
      e.attribute=record.attributeName;const v=domView(record.target).getAttribute(record.attributeName);e.value=v===null?null:v.slice(0,request.maxTextChars);e.valueTruncated=v!==null&&v.length>request.maxTextChars;e.valueLimit=request.maxTextChars;
     }
    }
    add(e);
   }
   const omitted=records.length-count;w.seq+=omitted;w.dropped+=omitted;
  });
  w.rootObserver=new MutationObserver(()=>{if(!w.reason&&!domView(w.root).isConnected)stop(w,'root_detached');});
  try{w.observer.observe(root,{subtree:true,childList:true,attributes:request.watchAttributes,characterData:request.watchText});w.rootObserver.observe(document,{subtree:true,childList:true});w.timer=setTimeout(()=>stop(w,'expired'),request.ttlMs);registry.set(request.id,w);}catch(e){w.observer.disconnect();w.rootObserver.disconnect();throw e;}
  return {state:'watching',identity,expiresAt:w.expiresAt};
 }
 const w=registry.get(request.id);if(!w)return {error:'watch_unavailable',identity};
 if(!domView(w.root).isConnected)stop(w,'root_detached');
 if(request.op==='close'){stop(w,'closed');clearTimeout(w.gcTimer);registry.delete(request.id);return {state:'closed',identity,seq:w.seq,dropped:w.dropped};}
 if(request.op!=='read')return {error:'invalid_operation'};
 const cursor=request.cursor??0;
 if(cursor>w.seq)return {error:'cursor_ahead',seq:w.seq};
 const all=w.records.filter(x=>x.entry.seq>cursor), records=all.slice(0,request.limit).map(x=>x.entry);
 const more=all.length>records.length,gaps=[];let previous=cursor;for(const record of records){if(record.seq>previous+1)gaps.push({from:previous+1,to:record.seq-1});previous=record.seq;}if(!more&&w.seq>previous)gaps.push({from:previous+1,to:w.seq});
 return {state:w.reason?'partial':'watching',reason:w.reason,identity,records,next:more?previous:Math.max(cursor,w.seq),latest:w.seq,dropped:w.dropped,retainedFrom:w.records[0]?.entry.seq??null,more,gaps,expiresAt:w.expiresAt};
}



