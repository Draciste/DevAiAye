// Serialized into the attached Playwright provider, never evaluated in page JS.
// The extension itself limits this BrowserContext to the assigned pages.
import {scriptValue} from './script-data.mjs';
import {prefixUTF16} from './utf16-slice.mjs';

export async function extensionPageProvider092(page,{action,binding,tabId,creationId,background,verifyAbsent,automaticAdmission,closeWitness,popupRef,claimGeneration},prefix=prefixUTF16){
 const context=page.context(),key=Symbol.for('DevAiAye.extension-page-provider092');
 const fail=(code,message,attempted=false)=>({ok:false,error:{code,message,attempted}});
 const visible=()=>context.pages().filter(candidate=>!candidate.isClosed()&&/^(https?:|about:blank$|file:)/.test(candidate.url()));
 if(action==='bind'){
  if(typeof binding!=='string'||!/^[a-f0-9]{64}$/.test(binding))return fail('INVALID_PROVIDER_BINDING','Invalid connection identity');
  if(context[key]&&context[key].binding!==binding)return fail('PROVIDER_BINDING_CHANGED','This browser context already has a different provider binding');
  context[key]??={binding,ids:new WeakMap(),released:new WeakSet(),next:1000000000+parseInt(binding.slice(0,10),16)*4096,creations:new Map()};
 }
 const state=context[key];
 if(!state||state.binding!==binding)return fail('PROVIDER_BINDING_CHANGED','Original Playwright connection is unavailable. Reconcile the session before reconnecting.');
 function idFor(p){
  if(!state.ids.has(p))state.ids.set(p,state.next++);
  return state.ids.get(p);
 }
 const pages=()=>visible().filter(candidate=>!state.released.has(candidate));
 if(action==='bind'&&!state.bootstrap){
  // Token admission passes an empty selection to the official extension.
  // Its new connection tab becomes the initial blank Page. A picker can
  // instead admit someone else's blank Page and never qualifies.
  const initial=context.pages().filter(candidate=>!candidate.isClosed());
  state.bootstrap={state:automaticAdmission?'initial-page-unverified':'manual-selection'};
  if(automaticAdmission&&initial.length===1&&initial[0]===page&&page.url()==='about:blank'){
   const bootstrap={state:'owned-initial-blank',page};
   page.on('framenavigated',frame=>{
    if(frame===page.mainFrame()&&bootstrap.state==='owned-initial-blank')bootstrap.state='preserved-navigated';
   });
   state.bootstrap=bootstrap;
  }
 }
 if(action==='cleanupBootstrap'){
  const bootstrap=state.bootstrap;
  const original=bootstrap?.page;
  const receipt=status=>({state:status,scope:'Playwright Page',nativeTabClosure:'unverified',...(bootstrap?.reason?{reason:bootstrap.reason}:{})});
  if(!original)return {ok:true,result:receipt(bootstrap?.state??'ownership-unverified')};
  if(original.isClosed()&&bootstrap.state!=='closed')return {ok:true,result:receipt('original-page-already-closed')};
  if(bootstrap.state!=='owned-initial-blank')return {ok:true,result:receipt(bootstrap.state)};
  if(!context.pages().includes(original)||state.released.has(original)||original.url()!=='about:blank')
   return {ok:true,result:receipt('preserved-source-changed')};
  // A last-page close can terminate the daemon before its run-code reply.
  // Send a positive observation from the provider on the exact Page event.
  const witness=()=>{
   if(original.isClosed())void fetch(closeWitness,{method:'POST',redirect:'error',signal:AbortSignal.timeout(800)}).catch(()=>{});
  };
  const witnessEnabled=typeof closeWitness==='string'&&/^http:\/\/127\.0\.0\.1:\d{1,5}\/[0-9a-f-]{36}$/.test(closeWitness);
  if(witnessEnabled)original.once('close',witness);
  bootstrap.state='close-pending';
  try{await original.close({runBeforeUnload:false});}catch{bootstrap.reason='page-close-rejected';}
  finally{if(witnessEnabled)original.off('close',witness);}
  if(original.isClosed()){bootstrap.state='closed';delete bootstrap.reason;}
  else bootstrap.reason??='page-close-not-observed';
  return {ok:true,result:receipt(bootstrap.state)};
 }
 if(action==='bind'||action==='info')return {ok:true,result:{
  connectionDocument:binding,welcomeId:null,tabIds:pages().map(idFor),idScope:'playwright-session',
  provider:'playwright-extension-pages',extensionVersion:null,
  bootstrap:state.bootstrap?.state??'ownership-unverified',creationCapacity:{used:state.creations.size,limit:128,remaining:128-state.creations.size}
 }};
 const target=pages().find(p=>state.ids.get(p)===tabId);
 if(action==='popup.resolve'||action==='popup.close'){
  const observed=state.popups?.get(popupRef);
  if(!observed||observed.expiresAt<=Date.now()||!target||observed.opener!==target
     ||observed.generation!==claimGeneration||!pages().includes(observed.page))
   return fail('POPUP_NOT_CURRENT','Popup reference expired, was released, or is outside the original Playwright Page scope');
  const child=observed.page;
  const popupTabId=idFor(child);
  if(action==='popup.close'){
   if([...state.creations.values()].some(entry=>entry.page===child))
    return fail('POPUP_ALREADY_MANAGED','Use the ordinary owned-tab lifecycle for this Page');
   if(observed.closing)return fail('POPUP_CLOSE_PENDING','The original Page close is already pending');
   observed.closing=true;
   try{await child.close({runBeforeUnload:false});}
   catch{if(!child.isClosed())return fail('POPUP_CLOSE_UNCONFIRMED','Popup closure remains unverified',true);}
   finally{observed.closing=false;}
   if(!child.isClosed())return fail('POPUP_CLOSE_UNCONFIRMED','Popup closure remains unverified',true);
   state.popups.delete(popupRef);
   return {ok:true,result:{closed:true,tabId:popupTabId,openerTabId:tabId,
    providerPageClosure:'observed',nativeTabClosure:'unverified'}};
  }
  return {ok:true,result:{tabId:popupTabId,openerTabId:tabId,connectionDocument:binding}};
 }
 if(action==='tabs'){
  const result=await Promise.all(pages().map(async p=>{
   const u=new URL(p.url());
   let title=null,titleTruncated=null,titleInvalidUnicode=false;
   try{
    const value=await p.title(),preview=prefix(value,300);
    titleTruncated=preview.length<value.length;
    titleInvalidUnicode=!preview.isWellFormed();
    title=titleInvalidUnicode?null:preview;
   }catch{}
   return {id:idFor(p),title,titleTruncated,...(titleInvalidUnicode?{titleInvalidUnicode}:{}),url:u.protocol==='file:'?'file:':u.origin==='null'?u.href:u.origin+u.pathname};
  }));
  return {ok:true,result:{connectionDocument:binding,idScope:'playwright-session',tabs:result}};
 }
 if(action==='release'){
  if(!target)return fail('TARGET_DENIED','Target is not in the original Playwright connection');
  state.released.add(target);
  return {ok:true,result:{leaseReleased:true,browserDetached:false,requiresSessionDetach:true,closed:false,scope:'DevAiAye session; extension access remains until detached or changed in Chrome'}};
 }
 const record=state.creations.get(creationId);
 const receipt=(entry,reused=false)=>({tabId:entry.tabId,creationId,connectionDocument:binding,state:entry.state,reused});
 if(action==='tab.creation')return {ok:true,result:record?receipt(record,true):{state:'created-identity-unknown'}};
 if(action==='tab.create'){
  if(background)return fail('PROVIDER_CAPABILITY_UNAVAILABLE','This Playwright binding cannot guarantee a background tab. Use ordinary open or choose a provider that supports background creation.');
  if(record)return {ok:true,result:receipt(record,true)};
  if(state.creations.size>=128)return fail('CREATION_LIMIT','This connection reached its historical creation limit');
  const entry={tabId:null,state:'creation-pending'};
  state.creations.set(creationId,entry);
  const p=await context.newPage();
  entry.tabId=idFor(p);
  entry.page=p;
  entry.state='enrolled';
  return {ok:true,result:receipt(entry)};
 }
 if(action==='tab.closeCreated'||action==='tab.verifyCreatedClosed'){
  if(!record||action==='tab.closeCreated'&&record.tabId!==tabId)return fail('TARGET_DENIED','No matching task-owned creation in this Playwright connection');
  const closeResult=result=>({ok:true,result,
   ...(state.bootstrap?.page?.isClosed()===true?{bootstrapClosureObserved:true}:{})});
  const verification=()=>({state:(record.state==='closed'||record.page?.isClosed())?'page-closure-observed':pages().some(p=>state.ids.get(p)===record.tabId)?'present':'unknown',
   tabId:record.tabId,scope:'Playwright Page only; native Chrome tab absence is unverified'});
  const pending=()=>({closePhase:record.dialogType?'awaiting-dialog':'awaiting-observation',
   ...(record.dialogType?{dialog:{type:record.dialogType,state:'observed-during-close'}}:{}),
   next:'Check the original creation before repeating. If Chrome is showing a native dialog, inspect the exact card in Computer Use. Preserve the document if its ownership is uncertain.'});
  if(action==='tab.verifyCreatedClosed'){
   if(!['closed','close-pending'].includes(record.state))return fail('TARGET_DENIED','No recorded close attempt to verify');
   const observed=verification();
   return {ok:true,result:{creationId,closeRequest:observed.state==='page-closure-observed'?'returned':'unknown',verification:observed,dispatch:'none',
    ...(observed.state==='page-closure-observed'?{}:pending())}};
  }
  if(record.state==='closed')return closeResult({closed:true,nativeTabClosure:'unverified',reused:true,...(verifyAbsent?{verification:verification()}:{} )});
  if(record.page?.isClosed()){
   record.state='closed';
   return closeResult({closed:true,closeRequest:'already-closed',nativeTabClosure:'unverified',verification:verification()});
  }
  if(record.state==='close-pending')return fail('CLOSE_RECONCILIATION_REQUIRED','Original close outcome is unknown; inspect before repeating');
  // A failed navigation may leave a Chrome error document that is excluded
  // from normal targets. Only the exact unreleased creation is eligible.
  const original=record.page;
  const errorPage=original&&context.pages().includes(original)&&!state.released.has(original)
   && /^chrome-error:\/\/chromewebdata\/(?:[#?].*)?$/.test(original.url()) ? original : null;
  const closing=target===original?target:errorPage;
  if(!closing||record.state!=='enrolled')return fail('TARGET_DENIED','Created target is no longer in this connection');
  record.state='close-pending';
  const observeDialog=dialog=>{const type=dialog.type();if(type==='beforeunload')record.dialogType=type;};
  closing.on?.('dialog',observeDialog);
  let outcome;
  try{
   const operation=Promise.resolve().then(()=>closing.close({runBeforeUnload:false})).then(()=> 'returned',()=> 'rejected');
   // The Playwright CLI code evaluator does not provide Node timers.
   const deadline=typeof closing.waitForTimeout==='function'?closing.waitForTimeout(2500).then(()=> 'pending',()=> 'observe'):new Promise(()=>{});
   outcome=await Promise.race([operation,deadline]);
  }finally{closing.off?.('dialog',observeDialog);}
  if(!closing.isClosed())return closeResult({closed:false,closeRequest:outcome,nativeTabClosure:'unverified',verification:verification(),...pending()});
  record.state='closed';
  return closeResult({closed:true,nativeTabClosure:'unverified',...(verifyAbsent?{verification:verification()}:{} )});
 }
 return fail('PROVIDER_CAPABILITY_UNAVAILABLE','This operation requires a browser capability unavailable on the connected Playwright page provider');
}

// Serialized only in the provider command realm. Page objects never enter a receipt.
export function rememberScopedPopups092(opener,popups,nonce,expected){
 const context=opener.context(),state=context[Symbol.for('DevAiAye.extension-page-provider092')];
 if(!expected||!state||state.binding!==expected.binding||state.ids.get(opener)!==expected.tabId
    ||opener.isClosed()||state.released.has(opener))return [];
 state.popups??=new Map();
 const now=Date.now(),expiresAt=now+120000;
 for(const [ref,entry] of state.popups)if(entry.expiresAt<=now||entry.page.isClosed())state.popups.delete(ref);
 const eligible=context.pages(),references=[];
 for(const [index,page] of popups.entries()){
  if(page.isClosed()||state.released.has(page)||!eligible.includes(page)||!/^(https?:|about:blank$|file:)/.test(page.url()))continue;
  if(state.popups.size>=64)break;
  const ref=nonce+':'+index;
  state.popups.set(ref,{page,opener,generation:expected.generation,expiresAt});
  references.push({ref,expiresAtUTC:new Date(expiresAt).toISOString()});
 }
 return references;
}

export function extensionPageTarget092(binding,tabId,body,documentSeed){
 const expected=scriptValue({binding,tabId});
 return `async page=>{
  const req=${expected},context=page.context(),state=context[Symbol.for('DevAiAye.extension-page-provider092')];
  if(!state||state.binding!==req.binding)throw Error('Original Playwright connection is unavailable');
  const target=context.pages().find(candidate=>!candidate.isClosed()&&!state.released.has(candidate)&&state.ids.get(candidate)===req.tabId&&/^(https?:|about:blank$|file:)/.test(candidate.url()));
  if(!target)throw Error('Stale or released tab lease');
  if(state.bootstrap?.page===target&&state.bootstrap.state==='owned-initial-blank')state.bootstrap.state='preserved-adopted';
  ${documentSeed===undefined?'':`state.effectDocuments??=new WeakMap();
  const checkPage=()=>{
   if(target.isClosed()||state.released.has(target)||!context.pages().includes(target))throw Error('Original Playwright Page identity unavailable');
  };
  // Binding the handle into the current context is checked by Playwright.
  // No document identity, secret or mutable page property crosses into JavaScript.
  const inCurrentContext=handle=>target.evaluate(witness=>typeof witness==='object'&&witness!==null,handle);
  let allocation=0;
  const readTrustedTarget=async()=>{
   checkPage();
   let saved=state.effectDocuments.get(target);
   if(saved&&await inCurrentContext(saved.handle).catch(()=>false)!==true){
    await saved.handle.dispose().catch(()=>{});
    state.effectDocuments.delete(target);
    saved=null;
   }
   if(!saved){
    const handle=await target.evaluateHandle(()=>({__proto__:null}));
    try{
     if(await inCurrentContext(handle)!==true)throw Error('Playwright main execution context unavailable');
     saved={handle,document:'pw-document:'+${scriptValue(documentSeed)}+':'+(++allocation)};
     state.effectDocuments.set(target,saved);
    }catch(error){await handle.dispose().catch(()=>{});throw error;}
   }
   checkPage();
   return {document:saved.document,url:target.url()};
  };`}
  return await (async()=>{${body}
  })();
 }`;
}

export function unavailablePageCapability092(method){
 return Object.assign(Error(method+' is unavailable with the current scoped Playwright connection. Inspect capabilities and use an authorized alternate route if needed.'),{
  code:'PROVIDER_CAPABILITY_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false,
  diagnostic:{kind:'provider-capability',provider:'playwright-extension-pages',method,
   alternatives:/DOM|Accessibility/i.test(method)?['browser.controlCandidates','browser.preflight','browser.readPage','browser.pageReadiness']:['browser.capabilities']}
 });
}
