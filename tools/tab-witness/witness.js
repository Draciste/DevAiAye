// Optional, volatile and read-only. No tab enumeration or browser writes.
// Worker restart invalidates all handles, even if a tab number is reused.
const epoch=crypto.randomUUID(), watched=new Map();
const update=(id,change)=>{for(const r of watched.values())if(r.id===id)change(r);};
// Only aggregate children of a paired opener. Never retain their URLs,
// titles, IDs in output or switch the binding to a successor.
chrome.tabs.onCreated?.addListener(tab=>{
 if(tab.incognito!==false||!Number.isSafeInteger(tab.id)||!Number.isSafeInteger(tab.openerTabId))return;
 update(tab.openerTabId,r=>{
  if(r.removed||r.replaced||r.id===tab.id||performance.now()-r.since>=15*60*1000)return;
  if(r.opened>=64){r.incomplete=true;return;}
  r.opened++;r.children.add(tab.id);
 });
});
chrome.tabs.onRemoved.addListener(id=>{
 update(id,r=>{r.removed=true;});
 for(const r of watched.values())r.children.delete(id);
});
chrome.tabs.onReplaced.addListener((_,id)=>{
 update(id,r=>{r.replaced=true;});
 for(const r of watched.values())if(r.children.delete(id))r.incomplete=true;
});
chrome.tabs.onDetached.addListener(id=>update(id,r=>{r.moved=true;}));
chrome.tabs.onAttached.addListener(id=>update(id,r=>{r.moved=true;}));

chrome.runtime.onMessageExternal.addListener((request,sender,answer)=>{
 const {tab,origin,url,documentId,frameId}=sender;
 if(!tab||tab.incognito!==false||frameId!==0||!documentId||!Number.isSafeInteger(tab.id)||tab.id<0||
    !/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)||!request||typeof request!=='object'||
    !/^[a-f0-9]{32}$/.test(request.challenge)||url!==origin+'/devaiaye/'+request.challenge)return;
 for(const [key,r] of watched)if(performance.now()-r.since>=15*60*1000)watched.delete(key);
 if(request.op==='bind'){
  if(watched.size>=128||[...watched.values()].some(r=>r.id===tab.id))return;
  const handle=crypto.randomUUID()+crypto.randomUUID();
  watched.set(handle,{id:tab.id,windowId:tab.windowId,since:performance.now(),opened:0,children:new Set(),incomplete:false});
  answer({handle,epoch,id:tab.id,challenge:request.challenge});
  return;
 }
 const entry=watched.get(request.handle);
 if(request.op!=='observe'||request.epoch!==epoch||!entry||request.id!==entry.id||entry.id===tab.id)return;
 const report=current=>{
  if(performance.now()-entry.since>=15*60*1000){answer(null);return;}
  const present=current?.id===entry.id&&current.incognito===false;
  const state=entry.replaced?'replaced':present?(entry.removed?'conflict':'present'):
   !current&&entry.removed?'removed':'unverified';
  answer({epoch,id:entry.id,challenge:request.challenge,state,
   ...(entry.opened?{childEvents:{opened:entry.opened,withoutRemoval:entry.children.size,incomplete:entry.incomplete}}:{}),
   moved:!!entry.moved||!!(present&&current.windowId!==entry.windowId)});
 };
 chrome.tabs.get(entry.id).then(report,()=>report(null));
 return true;
});
