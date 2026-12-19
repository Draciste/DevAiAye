// Optional, volatile and read-only. No tab enumeration or browser writes.
// Worker restart invalidates all handles, even if a tab number is reused.
const epoch=crypto.randomUUID(), watched=new Map();
const update=(id,change)=>{for(const r of watched.values())if(r.id===id)change(r);};
chrome.tabs.onRemoved.addListener(id=>update(id,r=>{r.removed=true;}));
chrome.tabs.onReplaced.addListener((_,id)=>update(id,r=>{r.replaced=true;}));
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
  watched.set(handle,{id:tab.id,windowId:tab.windowId,since:performance.now()});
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
   moved:!!entry.moved||!!(present&&current.windowId!==entry.windowId)});
 };
 chrome.tabs.get(entry.id).then(report,()=>report(null));
 return true;
});
