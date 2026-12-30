// Serialized into the attached Playwright provider, never evaluated in page JS.
// The extension itself limits this BrowserContext to the assigned pages.
import {scriptValue} from './script-data.mjs';
import {prefixUTF16} from './utf16-slice.mjs';

export async function extensionPageProvider092(page,{action,binding,tabId,creationId,background,verifyAbsent,automaticAdmission,closeWitness,popupRef,claimGeneration,dialogRef,closeDialog,witness},prefix=prefixUTF16){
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
 const capacity=()=>{
  const used=state.creations.size,limit=128,remaining=limit-used;
  return {used,limit,remaining,status:remaining===0?'exhausted':remaining<=8?'low':'available',
   ...(remaining<=8?{next:'Closing tabs does not reset this limit. Reconcile owned work before a fresh connection. Do not replay actions or reuse tab IDs.'}:{})};
 };
 if(action==='bind'||action==='info')return {ok:true,result:{
  connectionDocument:binding,welcomeId:null,tabIds:pages().map(idFor),idScope:'playwright-session',
  provider:'playwright-extension-pages',extensionVersion:null,
  bootstrap:state.bootstrap?.state??'ownership-unverified',creationCapacity:capacity()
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
   return {ok:true,result:{closureDecision:{state:'review-required',nativeClosed:null,providerPage:'closure-observed',
    nativeTab:'unverified',group:'unverified',requiresReview:true,automaticReplay:false,
    summary:'Popup Page closed. Verify the original native tab independently.'},
    closed:true,closedScope:'provider-page',nativeReconciliationRequired:true,tabId:popupTabId,openerTabId:tabId,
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
  return {ok:true,result:{connectionDocument:binding,idScope:'playwright-session',tabs:result,creationCapacity:capacity(),
   tabCoverage:{scope:'provider-pages',nativeAbsence:'unverified',discarded:'unknown',next:'Missing or replaced pages require an independent tab check. Never transfer ownership by URL.'}}};
 }
 if(action==='release'){
  if(!target)return fail('TARGET_DENIED','Target is not in the original Playwright connection');
  for(const entry of state.creations.values())if(entry.page===target)entry.cleanupClose?.();
  state.released.add(target);
  return {ok:true,result:{leaseReleased:true,browserDetached:false,requiresSessionDetach:true,closed:false,scope:'DevAiAye session; extension access remains until detached or changed in Chrome'}};
 }
 // Opt-in only. Intercept a fresh loopback document on a fresh owned
 // Page. No tokens in the URL or in the result. Do not send anything to a
 // destination document, re-use a borrowed tab or look up a tab by URL.
 function witnessURL(){
  const origin='http://127.0.0.1:'+(49152+parseInt(witness.challenge.slice(0,4),16)%16384);
  return origin+'/devaiaye/'+witness.challenge;
 }
 async function sampleWitness(p,paired){
  const url=witnessURL();
  let served=false;
  async function serve(route){
   if(route.request().frame()!==p.mainFrame()||served)return route.abort();
   served=true;
   return route.fulfill({status:200,contentType:'text/html',headers:{'cache-control':'no-store','referrer-policy':'no-referrer',
    'content-security-policy':"default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"},
    body:'<!doctype html><title>DevAiAye</title><body>'+witness.marker});
  }
  if(p.url()!=='about:blank')return null;
  await p.route(url,serve);
  try{
   await p.goto(url,{waitUntil:'domcontentloaded',timeout:2500});
   if(!served||p.url()!==url)return null;
   // Bind a handle to this exact execution context before passing any
   // capability. A navigation destroys that handle instead of retargeting it.
   const doc=await p.evaluateHandle(()=>document);
   try{
    if(!await doc.evaluate((d,m)=>d===document&&d.body?.textContent===m&&!navigator.serviceWorker?.controller,witness.marker))return null;
    const result=await doc.evaluate(async(d,{extension,url,query})=>{
     if(document!==d||location.href!==url||!globalThis.chrome?.runtime?.sendMessage)return null;
     return Promise.race([chrome.runtime.sendMessage(extension,query),new Promise(resolve=>setTimeout(()=>resolve(null),1200))]);
    },{extension:witness.extension,url,query:{op:paired?'observe':'bind',challenge:witness.challenge,...paired}});
    if(!result||result.challenge!==witness.challenge||!Number.isSafeInteger(result.id)||result.id<0)return null;
    if(!paired)return /^[a-f0-9-]{72}$/.test(result.handle)&&/^[a-f0-9-]{36}$/.test(result.epoch)?
     {handle:result.handle,id:result.id,epoch:result.epoch}:null;
    if(result.epoch!==paired.epoch||result.id!==paired.id||!['present','removed','replaced','conflict','unverified'].includes(result.state))return null;
    const c=result.childEvents,children=c&&Number.isInteger(c.opened)&&c.opened>=1&&c.opened<=64&&
     Number.isInteger(c.withoutRemoval)&&c.withoutRemoval>=0&&c.withoutRemoval<=c.opened&&typeof c.incomplete==='boolean'
      ?{childEvents:{opened:c.opened,withoutRemoval:c.withoutRemoval,incomplete:c.incomplete}}:{};
    return {...children,state:result.state,nativeTabId:paired.id,moved:result.moved===true,basis:'paired-tab-witness'};
   }finally{await doc.dispose().catch(()=>{});}
  }finally{await p.unroute(url,serve).catch(()=>{});}
 }
 const record=state.creations.get(creationId);
 const receipt=(entry,reused=false)=>({tabId:entry.tabId,creationId,connectionDocument:binding,state:entry.state,reused,...(entry.tabWitness?{tabWitness:entry.tabWitness}:{})});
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
  if(witness){
   const paired=await sampleWitness(p,null).catch(()=>null);
   if(paired){entry.paired=paired;entry.extension=witness.extension;}
   entry.tabWitness=paired?{state:'paired',nativeTabId:paired.id}:{state:'unavailable'};
   if(p.url()===witnessURL()){
    await p.evaluate(()=>{location.replace('about:blank');}).catch(()=>{});
    await p.waitForURL('about:blank',{timeout:2200,waitUntil:'domcontentloaded'}).catch(()=>{});
   }
   if(p.isClosed()||p.url()!=='about:blank'){
    entry.state='witness-interrupted';
    return {ok:true,result:receipt(entry)};
   }
  }
  entry.state='enrolled';
  return {ok:true,result:receipt(entry)};
 }
 if(action==='tab.closeCreated'||action==='tab.verifyCreatedClosed'){
  if(!record||action==='tab.closeCreated'&&record.tabId!==tabId)return fail('TARGET_DENIED','No matching task-owned creation in this Playwright connection');
  const observeNative=async()=>{
   if(!record.paired||record.extension!==witness?.extension||action!=='tab.closeCreated')return null;
   if(record.lastWitness)return {...record.lastWitness,historical:true};
   let control,observation,helper='not-created';
   try{
    control=await context.newPage();helper='unverified';
    observation=await sampleWitness(control,record.paired);
   }catch{/* Observer failure is not failure of the original close. */}
   finally{
    if(control&&!control.isClosed()&&(control.url()==='about:blank'||control.url()===witnessURL())){
     const observed=control.waitForEvent('close',{timeout:1400}).catch(()=>{});
     await control.close({runBeforeUnload:true}).catch(()=>{});
     await observed;
     if(control.isClosed())helper='page-closure-observed';
    }
   }
   record.lastWitness={...(observation??{state:'unverified'}),helper,observedAtUTC:new Date().toISOString()};
   return record.lastWitness;
  };
  const closeResult=async result=>{
   const observation=result.closed?await observeNative():null;
   return {ok:true,result:{...result,...(observation&&!result.verification?{verification:verification()}:{}),providerPageClosed:result.closed,...(observation?{tabWitness:observation}:{}),
   nativeCleanupState:'unverified',...(result.closeRequest==='already-closed'&&observation?.state!=='removed'?{nativeReconciliationRequired:true,
    next:'Check native tab continuity after viewer handoff. Title and URL alone cannot establish ownership.'}:{})},
   ...(state.bootstrap?.page?.isClosed()===true?{bootstrapClosureObserved:true}:{})};};
  const verification=()=>({state:(record.state==='closed'||record.page?.isClosed())?'page-closure-observed':pages().some(p=>state.ids.get(p)===record.tabId)?'present':'unknown',
   tabId:record.tabId,evidenceScope:'provider-page',scope:'Playwright Page only; native Chrome tab absence is unverified'});
  const pending=()=>{
   const dialog=record.closeDialog;
   const awaiting=dialog?.state==='open'&&!record.closeFlight?.documentChanged;
   return {closePhase:awaiting?'awaiting-dialog':dialog?.state==='decision-pending'?'dialog-decision-pending':'awaiting-observation',
    ...(dialog?{dialog:{type:'beforeunload',state:dialog.state,...(awaiting&&dialog.ref?{ref:dialog.ref}:{}),basis:'Playwright Page event'}}:{}),
    next:awaiting?'Use the exact original tab and dialog reference. Keep preserves the page. Discard confirms leaving and may lose unsaved changes.':
     'Observe the original tab and creation. If closure remains uncertain, release with preserveOwned:true to keep the page without sending another close.'};
  };
  const kept=async observed=>{
   const dialog=record.closeDialog,flight=record.closeFlight,closeOutcome=flight?.outcome;
   if(!dialog||observed.state!=='present'||flight?.documentChanged)return null;
   const external=dialog.state==='closed-outside-command';
   if(external){
    // Playwright's dialogclosed event identifies the Dialog but omits the
    // decision. Test the original Page after the event, never infer "keep"
    // from a timeout, matching URL or merely seeing a Page in the list.
    const original=record.page;
    if(!dialog.closed||!flight.frame||typeof original.evaluate!=='function')return null;
    const live=await Promise.race([
     original.evaluate(()=>true).catch(()=>false),
     original.waitForTimeout(1000).then(()=>false,()=>false)
    ]);
    if(live!==true||record.closeFlight!==flight||record.closeDialog!==dialog||
       flight.documentChanged||original.mainFrame()!==flight.frame||verification().state!=='present')return null;
   }else if(dialog.decision!=='keep'||dialog.state!=='decision-returned'||(!closeOutcome&&!dialog.closed))return null;
   record.cleanupClose?.();record.state='enrolled';delete record.closeDialog;
   record.lastKeep={creationId,closed:false,closePhase:external?'present-after-external-dialog':'kept-open',verification:observed,
    dialogDecision:{decision:external?'unknown':'keep',state:external?'external-dialog-closed':'returned',dialogClosed:dialog.closed?'observed':'unverified',
     priorCloseReply:closeOutcome??'pending'},retryAllowed:true,
    next:'The original Page is open. Save or finish the work before explicitly requesting another close.'};
   return record.lastKeep;
  };
  if(action==='tab.verifyCreatedClosed'){
   const observed=verification();
   if(observed.state==='page-closure-observed'){
    if(record.state==='enrolled'&&!record.closeFlight&&!record.lastKeep)record.closedBeforeDispatch=true;
    record.cleanupClose?.();record.state='closed';
    return {ok:true,result:{creationId,closeRequest:record.closedBeforeDispatch?'already-closed':record.closeFlight?.outcome??'unknown',verification:observed,dispatch:'none'}};
   }
   if(record.state==='enrolled'&&record.lastKeep&&observed.state==='present')return {ok:true,result:{...record.lastKeep,dispatch:'none'}};
   if(!['closed','close-pending'].includes(record.state))return fail('TARGET_DENIED','No recorded close attempt to verify');
   const preserved=await kept(observed);
   if(preserved)return {ok:true,result:{...preserved,dispatch:'none'}};
   return {ok:true,result:{creationId,closeRequest:observed.state==='page-closure-observed'?'returned':'unknown',verification:observed,dispatch:'none',
    ...(observed.state==='page-closure-observed'?{}:pending())}};
  }
  if(closeDialog){
   const dialog=record.closeDialog;
   if(record.state!=='close-pending'||target!==record.page||record.closeFlight?.documentChanged||dialog?.state!=='open'||!dialog.ref||closeDialog.ref!==dialog.ref||!['keep','discard'].includes(closeDialog.decision))
    return fail('CLOSE_DIALOG_NOT_CURRENT','No open beforeunload matches this original owned Page, creation and dialog reference');
   const keep=closeDialog.decision==='keep';
   dialog.state='decision-pending';dialog.decision=closeDialog.decision;
   const operation=Promise.resolve().then(()=>keep?dialog.handle.dismiss():dialog.handle.accept()).then(()=>{
    dialog.state='decision-returned';return 'returned';
   },()=>{dialog.state='decision-unverified';return 'rejected';});
   const deadline=target.waitForTimeout(2500).then(()=> 'pending',()=> 'observe');
   const outcome=await Promise.race([operation,deadline]);
   const observed=verification();
   if(observed.state==='page-closure-observed'){
    record.state='closed';
    return closeResult({closed:true,closeRequest:'returned',nativeTabClosure:'unverified',verification:observed,
     dialogDecision:{decision:closeDialog.decision,state:outcome}});
   }
   const preserved=await kept(observed);
   if(preserved)return closeResult(preserved);
   return closeResult({closed:false,closeRequest:record.closeFlight?.outcome??'pending',nativeTabClosure:'unverified',verification:observed,
    dialogDecision:{decision:closeDialog.decision,state:outcome},...pending()});
  }
  if(record.state==='closed')return closeResult({closed:true,nativeTabClosure:'unverified',reused:true,
   closeRequest:record.closedBeforeDispatch?'already-closed':record.closeFlight?.outcome??'unknown',...(verifyAbsent?{verification:verification()}:{} )});
  if(record.page?.isClosed()){
   if(record.state==='enrolled'&&!record.closeFlight&&!record.lastKeep)record.closedBeforeDispatch=true;
   record.state='closed';
   return closeResult({closed:true,closeRequest:record.closedBeforeDispatch?'already-closed':record.closeFlight?.outcome??'unknown',nativeTabClosure:'unverified',verification:verification()});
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
  const flight={frame:closing.mainFrame?.(),documentChanged:false};record.closeFlight=flight;delete record.lastKeep;
  let observed;
  const observation=new Promise(resolve=>{observed=resolve;});
  const observeDialog=dialog=>{if(record.closeFlight===flight&&!flight.documentChanged&&dialog.type()==='beforeunload'&&!record.closeDialog){
   record.closeDialog={handle:dialog,ref:dialogRef,state:'open'};observed('dialog');
  }};
  const observeDismissal=dialog=>{
   if(record.closeFlight!==flight||record.closeDialog?.handle!==dialog)return;
   record.closeDialog.closed=true;
   if(record.closeDialog.state==='open')record.closeDialog.state='closed-outside-command';
  };
  const observeNavigation=frame=>{if(frame===flight.frame)flight.documentChanged=true;};
  const onClose=()=>{cleanup();observed('closed');};
  const cleanup=()=>{closing.off?.('dialog',observeDialog);closing.off?.('dialogclosed',observeDismissal);closing.off?.('framenavigated',observeNavigation);closing.off?.('close',onClose);
   if(record.cleanupClose===cleanup)delete record.cleanupClose;};
  record.cleanupClose=cleanup;
  closing.on?.('dialog',observeDialog);
  closing.on?.('dialogclosed',observeDismissal);
  closing.on?.('framenavigated',observeNavigation);
  closing.once?.('close',onClose);
  // With the Chrome extension, the ordinary Page.close path delegates to
  // chrome.tabs.remove and leaves Playwright in `closing` after a cancellation.
  // Its runBeforeUnload path sends Page.close without that client lifecycle change.
  void Promise.resolve().then(()=>closing.close({runBeforeUnload:true})).then(()=>{flight.outcome='returned';},()=>{
   flight.outcome='rejected';if(!record.closeDialog)cleanup();observed('rejected');
  });
  // The Playwright CLI code evaluator does not provide Node timers.
  const deadline=typeof closing.waitForTimeout==='function'?closing.waitForTimeout(2500).then(()=> 'pending',()=> 'observe'):new Promise(()=>{});
  await Promise.race([observation,deadline]);
  if(!closing.isClosed())return closeResult({closed:false,closeRequest:flight.outcome??'pending',nativeTabClosure:'unverified',verification:verification(),...pending()});
  cleanup();
  record.state='closed';
  return closeResult({closed:true,closeRequest:flight.outcome??'sent',nativeTabClosure:'unverified',...(verifyAbsent?{verification:verification()}:{} )});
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
