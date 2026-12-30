import {domReader,withDOMReader} from './dom-native057.mjs';
import {scriptValue} from './script-data.mjs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {routineSchemas} from './browser-routine.mjs';
import {closeWatchOutcome,projectFocusWatchCleanup,withDiagnosticsCleanup} from './browser-diagnostics.mjs';
import {stringifyData066} from './data-boundary066.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const err=(code,message)=>Object.assign(Error(message),{code});
const claim=(c,id)=>{const l=c.leases?.get(id);if(!l||!c.session)throw err('SESSION_CLAIM_REQUIRED','Active tab claim required');return l;};
const same=(a,b)=>a?.document===b?.document&&a?.url===b?.url;
const source=(c,id,l,identity)=>({session:c.session,tabId:id,connectionKey:hash(l.connectionDocument),origin:new URL(identity.url).origin});
const selectorOrder=['expired','loggedIn','login'];
function sameAuthSelectors(previous,selectors,key){
 if(previous.selectorKeyVersion===2)return previous.selectorKey===key;
 if(previous.selectorKeyVersion!==undefined)return false;
 // Legacy keys hashed the caller's property order. There are only three allowed keys.
 const [a,b,c]=selectorOrder;
 return [[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]].some(
  order=>hash(Object.fromEntries(order.filter(k=>Object.hasOwn(selectors,k)).map(k=>[k,selectors[k]])))===previous.selectorKey);
}
const focusOK=(f,id)=>f?.tabId===id&&f.targetActive===true&&f.activeTabId===id&&f.windowFocused===true&&!f.discarded&&f.frozen!==true;
const validHandle=(c,h,allowExpired=false)=>{if(h?.kind!=='focus-lease046'||h.session!==c.session||!Number.isSafeInteger(h.tabId)||!h.watches||!Number.isSafeInteger(h.expiresAt))throw err('FOCUS_LEASE_INVALID','Invalid focus lease');const l=claim(c,h.tabId);if(hash(l.connectionDocument)!==h.connectionKey||typeof l.claimGeneration!=='string'||h.claimGeneration!==l.claimGeneration||(!allowExpired&&Date.now()>=h.expiresAt))throw err('FOCUS_LEASE_STALE','Focus lease expired or claim changed');return l;};
async function focusCheck(c,h){const lease=validHandle(c,h);const a=await c.readWatch(h.watches.tabs,{after:0,limit:1});const b=await c.readWatch(h.watches.windows,{after:0,limit:1});const f=await c.focusInfo(h.tabId);const i=await c.identity(h.tabId);validHandle(c,h);if(c.leases.get(h.tabId)!==lease||!same(i,h.identity))throw err('FOCUS_LEASE_STALE','Document or claim changed');for(const x of [a,b])if(x.closed||x.reset||x.dropped||x.next||x.entries?.length||!Array.isArray(x.entries))throw err('FOCUS_CHANGED','Focus event or incomplete focus history observed');if(!focusOK(f,h.tabId))throw err('FOCUS_CHANGED','Intended tab and window are not both focused');return {focus:f,identity:i};}

const focusEvents={tabs:'tabs.onActivated',windows:'windows.onFocusChanged'};
async function closeFocusWatches(client,opened){
 const results=[],watches={};
 for(const [key,watch] of Object.entries(opened)){
  const handle=watch?.handle;
  const {settlement,...outcome}=handle?await closeWatchOutcome(()=>client.closeWatch(handle)):
   {state:'unconfirmed',settlement:'rejected',errorCode:'INVALID_WATCH_HANDLE'};
  results.push(settlement);
  watches[key]={...outcome,expiresAt:watch?.expiresAt,recoveryHandle:handle};
 }
 return {results,watches};
}

// Runs only in the page; collects classifications, never field values or label text.
export function loginSurfaceRuntime(q,domView=domReader()){
 const started=Date.now(),rows=[];let visited=0,truncated=false,iframes=0;const doc=document;
 const visible=el=>{try{const c=getComputedStyle(el);return domView(el).getClientRects().length>0&&c.display!=='none'&&c.visibility!=='hidden'&&c.visibility!=='collapse';}catch{return false;}};
 const attr=(el,n)=>String(domView(el).getAttribute(n)||'').slice(0,512);
 const label=el=>{let s=attr(el,'aria-label')+' '+attr(el,'title')+' '+attr(el,'name')+' '+attr(el,'placeholder');const gather=owner=>{const ns=domView(owner).childNodes||[];for(let i=0;i<Math.min(ns.length,12);i++){const n=ns[i];if(domView(n).nodeType===3)s+=' '+String(domView(n).nodeValue||'').slice(0,256);else if(domView(n).nodeType===1){const kids=domView(n).childNodes||[];for(let j=0;j<Math.min(kids.length,8);j++)if(kids[j].nodeType===3)s+=' '+String(kids[j].nodeValue||'').slice(0,256);}}};gather(el);const labels=domView(el).labels||[];for(let i=0;i<Math.min(labels.length,10);i++)gather(labels[i]);return s.slice(0,2048).toLowerCase();};
 const safeTags=new Set('html body main div section article nav header footer form button input label a span p h1 h2 h3 h4 h5 h6 ul ol li fieldset legend aside table tbody thead tfoot tr td th figure figcaption dialog details summary'.split(' '));
 const path=el=>{const parts=[];let x=el;while(x&&domView(x).nodeType===1){if(parts.length>=24||!safeTags.has(domView(x).localName))return null;let index=1,prior=domView(x).previousElementSibling,steps=0;while(prior){if(++steps>200)return null;if(domView(prior).localName===domView(x).localName)index++;prior=domView(prior).previousElementSibling;}parts.push(domView(x).localName+':nth-of-type('+index+')');x=domView(x).parentElement;}return domView.path(el,parts.reverse());};
 const auth=/(?:log\s*in|sign\s*in|login|signin|přihlás|prihlas|anmeld|anmelden|connexion|se connecter|iniciar sesi[oó]n|acceder|accedi|entrar|登录|登入|ログイン|войти|вход)/iu;
 const user=/(?:user(?:name)?|e-?mail|account|identifier|uživatel|uzivatel|jméno|jmeno|přihlašovac|prihlasovac|konto|utilisateur|usuario|correo|benutzer)/iu;
 const sso=/(?:single\s*sign[ -]?on|\bsso\b|continue with|sign in with|log in with|přihlásit se (?:přes|pomocí)|prihlasit se (?:pres|pomoci)|pokračovat (?:přes|pomocí)|pokračovat s|continuer avec|continuar con|mit .{0,40} anmelden|google|microsoft|apple|github|facebook|webauthn|passkey|passkeys|přístupov[ýé] klíč|pristupov[ye] klic)/iu;
 const relation=raw=>{try{const u=new URL(raw||location.href,location.href);return !['http:','https:'].includes(u.protocol)?'other-scheme':u.origin===location.origin?'same-origin':'cross-origin';}catch{return 'invalid-or-unavailable';}};
 const walker=doc.createTreeWalker(doc.documentElement,NodeFilter.SHOW_ELEMENT);let el=doc.documentElement;
 while(el){if(++visited>q.scanLimit||Date.now()-started>q.maxMs){truncated=true;break;}const tag=domView(el).localName;if(tag==='iframe'||tag==='frame')iframes++;let item=null;
  if(visible(el)){
   if(tag==='input'){const type=String(domView(el).type||'text').toLowerCase(),ac=attr(el,'autocomplete').toLowerCase().split(/\s+/),text=label(el);let hint=null;if(type==='password')hint='password-field';else if(ac.includes('webauthn'))hint='webauthn-autocomplete-field';else if(['text','email','tel'].includes(type)&&(ac.includes('username')||user.test(text)||type==='email'))hint='possible-username-field';if(hint)item={kind:'field',hint,autocompleteUsername:ac.includes('username'),autocompleteWebauthn:ac.includes('webauthn')};else if(['submit','button'].includes(type)&&(auth.test(text)||sso.test(text)))item={kind:'affordance',hint:sso.test(text)?'possible-sso-or-passkey':'possible-login'};}
   else if(tag==='form'){const method=attr(el,'method').toLowerCase();item={kind:'form',method:['get','post','dialog'].includes(method)?method:method?'other':'get-default',actionRelation:relation(attr(el,'action'))};}
   else if(['button','a','input'].includes(tag)||attr(el,'role')==='button'||attr(el,'role')==='link'){const text=label(el);if(auth.test(text)||sso.test(text))item={kind:'affordance',hint:sso.test(text)?'possible-sso-or-passkey':'possible-login',...(tag==='a'?{destinationRelation:relation(attr(el,'href'))}:{})};}
  }
  if(item){if(rows.length>=q.maxItems){truncated=true;break;}rows.push({...item,selector:path(el)});}el=walker.nextNode();
 }
 return {document:String(performance.timeOrigin),origin:location.origin,items:rows,coverage:{visited,iframesSeen:iframes,truncated,elapsedMs:Date.now()-started}};
}
export const session046Methods={
 async loginSurface(tabId,{maxItems=12,scanLimit=3000,maxMs=500}={}){const lease=claim(this,tabId),before=await this.identity(tabId);const origin=new URL(before.url).origin;if(!['http:','https:'].includes(new URL(before.url).protocol))throw err('AUTH_SOURCE_UNSUPPORTED','HTTP(S) page required');const collected=await this.run(await this.targetCode(tabId,`return target.evaluate(${withDOMReader(loginSurfaceRuntime,1)},${scriptValue({maxItems,scanLimit,maxMs})});`));const after=await this.identity(tabId);if(this.leases.get(tabId)!==lease||!same(before,after)||collected.document!==before.document||collected.origin!==origin)throw err('AUTH_SOURCE_CHANGED','Source changed during login surface discovery');return {kind:'login-surface046',source:source(this,tabId,lease,before),document:before.document,items:collected.items,coverage:{...collected.coverage,frames:'Main document only; frame contents not inspected',shadowRoots:'Not inspected',selectors:'Structural paths are point-in-time and can be nonunique after changes'},meaning:'Passive visible-element hints only; classification can be wrong. A form, password field, SSO label or passkey hint does not prove sign-in is supported, available, or authorized. Values and label text are not returned.'};},
 async sessionAuth(tabId,input={}){
  const o=JSON.parse(stringifyData066(input,{maxBytes:1048576,maxNodes:10000,phase:'input'}));
  session046Validate('sessionAuth',o);
  claim(this,tabId);
  const guard=originalClaimGuard083(this,tabId);
  const check=()=>{try{guard.check();}catch{throw err('AUTH_SOURCE_CHANGED','Original claim changed during observation');}};
  const before=await this.identity(tabId);check();
  const url=new URL(before.url);if(!['http:','https:'].includes(url.protocol))throw err('AUTH_SOURCE_UNSUPPORTED','HTTP(S) page required');
  const selectors=Object.fromEntries(selectorOrder.filter(k=>Object.hasOwn(o.selectors,k)).map(k=>[k,o.selectors[k]]));
  const selectorKey=hash(selectors);
  const code=await this.targetCode(tabId,`return target.evaluate(q=>{const seen=s=>{if(!s)return null;const nodes=document.querySelectorAll(s);if(nodes.length>10000)throw Error('Selector match limit exceeded');let visible=0;for(const el of nodes){const r=el.getClientRects();const c=getComputedStyle(el);if(r.length&&c.visibility!=='hidden'&&c.display!=='none')visible++;}return {matches:nodes.length,visible};};return {document:String(performance.timeOrigin),url:location.href,loggedIn:seen(q.loggedIn),login:seen(q.login),expired:seen(q.expired)};},${scriptValue(selectors)});`);
  check();const selected=await this.run(code,{admissionGuard:check});check();
  const after=await this.identity(tabId);check();
  if(!same(before,after)||!same(before,selected))throw err('AUTH_SOURCE_CHANGED','Source changed during observation');
  const s=source(this,tabId,guard.lease,before),hit=x=>x?.visible>0;
  const state=hit(selected.loggedIn)&&(hit(selected.login)||hit(selected.expired))?'ambiguous':hit(selected.expired)?'expired-indicator':hit(selected.loggedIn)?'logged-in-indicator':hit(selected.login)?'login-possible-indicator':'unknown';
  const previous=o.previous;
  const comparable=previous?.kind==='session-auth-observation046'&&previous.source&&Object.keys(previous.source).length===Object.keys(s).length&&
   Object.entries(s).every(([key,value])=>previous.source[key]===value)&&sameAuthSelectors(previous,selectors,selectorKey);
  const transition=comparable&&previous.state==='logged-in-indicator'&&state==='login-possible-indicator'?'possible-expiry-or-sign-out':'not-established';
  let network={state:'not-requested'};
  if(o.traceHandle){
   if(o.traceHandle.tabId!==tabId)throw err('AUTH_TRACE_SOURCE','Same tab trace required');
   const d=await this.authDiagnostics(tabId,{traceHandle:o.traceHandle,requestId:o.requestId});check();
   const selection=d.selection??{state:'source-unavailable',matchingSessions:0};
   const observed=selection.state==='single-observed-session';
   const statuses=observed?d.records.filter(x=>x.event==='Network.responseReceived'&&(x.status===401||x.status===403)).map(x=>x.status):[];
   network={state:observed?'observed-selected-request':selection.state==='ambiguous'?'ambiguous-request':selection.state==='not-observed'?'request-not-observed':'unavailable',selection,statuses,coverage:d.coverage,meaning:'Status is scoped to observed events in one CDP session. HTTP 401/403 describe a resource response; UI and server authentication remain separate.'};
  }
  const finalIdentity=await this.identity(tabId);check();
  if(!same(after,finalIdentity))throw err('AUTH_SOURCE_CHANGED','Source changed during diagnostic');
  return {kind:'session-auth-observation046',source:s,document:before.document,selectorKey,selectorKeyVersion:2,state,indicators:{loggedIn:selected.loggedIn,login:selected.login,expired:selected.expired},comparison:{comparable:!!comparable,transition,previousTrust:'caller-supplied observation, not independently authenticated'},network,meaning:'Caller-selected visible UI indicators only; no credentials, server session truth, expiry time, or successful future login inferred.'};
 },
 async acquireFocusLease(tabId,{ttlMs=60000}={}){
  const {lease,check}=originalClaimGuard083(this,tabId),opened={};
  let stage='watch-open';
  try{
   for(const [key,nativeEvent] of Object.entries(focusEvents)){
    opened[key]=await this.bridgeCall('watch.open',{scope:'profile',watchClaimTabId:tabId,nativeEvent,ttlMs,capacity:64,maxBytes:32768,expectedConnectionDocument:lease.connectionDocument},{admissionGuard:check});
   }
   stage='watch-verification';
   const h={kind:'focus-lease046',session:this.session,tabId,claimGeneration:lease.claimGeneration,connectionKey:hash(lease.connectionDocument),identity:await this.identity(tabId),
    watches:{tabs:opened.tabs.handle,windows:opened.windows.handle},expiresAt:Math.min(opened.tabs.expiresAt,opened.windows.expiresAt)};
   await focusCheck(this,h);
   return h;
  }catch(e){
   const {watches}=await closeFocusWatches(this,opened);
   throw withDiagnosticsCleanup(e,{stage,observer:'acquireFocusLease',tabId,watches});
  }
 },
 async checkFocusLease(h){const r=await focusCheck(this,h);return {kind:'focus-lease-check046',state:'ready',focus:r.focus,document:r.identity.document,meaning:'Sampled state and uninterrupted available event history; focus can change immediately afterward.'};},
 async guardedRoutineAction(h,{action}={}){await focusCheck(this,h);const c=this;const proxy=Object.create(c);proxy.effect=async(tabId,o)=>{const original=o.code;const code=`async target=>{const f=await welcome.evaluate(async id=>{const t=await chrome.tabs.get(id),a=await chrome.tabs.query({windowId:t.windowId,active:true});let w=null;try{w=(await chrome.windows.get(t.windowId)).focused}catch{}return {active:t.active===true,activeId:a[0]?.id??null,windowFocused:w,discarded:t.discarded===true,frozen:t.frozen===true};},${scriptValue(h.tabId)});if(!f.active||f.activeId!==${scriptValue(h.tabId)}||f.windowFocused!==true||f.discarded||f.frozen||await target.evaluate(()=>String(performance.timeOrigin))!==${scriptValue(h.identity.document)}||target.url()!==${scriptValue(h.identity.url)})throw Error('Focus or document changed before dispatch');return (${original})(target);}`;return c.effect(tabId,{...o,code});};let result;try{result=await c.routineAction.call(proxy,h.tabId,action);}catch(e){e.replay='reconcile journal before retry';throw e;}try{await focusCheck(c,h);}catch(cause){const e=err('FOCUS_POSTCHECK_UNCERTAIN','Action command completed but focus or document continuity could not be established; reconcile before replay');e.postcheckReason=typeof cause?.code==='string'?cause.code:'UNAVAILABLE';e.commandState='completed';e.applicationVerification='not-checked';e.replay='reconcile journal and current source before another action';e.operationId=result?.operation?.id;e.effectUnknown=true;e.operation=result?.operation;throw e;}return {...result,focusGuard:'pre- and post-check passed; non-atomic focus race remains',replay:'never replay without reconciliation'};},
 async releaseFocusLease(h){
  if(h?.kind!=='focus-lease046'||h.session!==this.session||!Number.isSafeInteger(h.tabId)||!h.watches||!Number.isSafeInteger(h.expiresAt))throw err('FOCUS_LEASE_INVALID','Invalid focus lease');
  const info=await this.info(),{tabs,windows}=h.watches;
  if(typeof info?.connectionDocument!=='string'||hash(info.connectionDocument)!==h.connectionKey||![tabs,windows].every(w=>w&&w.connectionDocument===info.connectionDocument))throw err('FOCUS_LEASE_STALE','Focus watch connection changed');
  const {results,watches}=await closeFocusWatches(this,{tabs:{handle:tabs},windows:{handle:windows}});
  const cleanup=projectFocusWatchCleanup(watches);
  return {kind:'focus-lease-release046',closed:cleanup.state==='closed',results,...cleanup};
 }
};
const str={type:'string',minLength:1,maxLength:512,pattern:'\\S'};const obj=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
const selectors=obj({loggedIn:str,login:str,expired:str});selectors.anyOf=[{required:['loggedIn']},{required:['login']},{required:['expired']}];
const handle={type:'object',description:'Focus lease from acquireFocusLease'};
export const session046Schemas=Object.freeze({loginSurface:obj({maxItems:{type:'integer',minimum:1,maximum:100},scanLimit:{type:'integer',minimum:1,maximum:10000},maxMs:{type:'integer',minimum:1,maximum:5000}}),sessionAuth:obj({selectors,previous:{type:'object'},traceHandle:{type:'object'},requestId:{type:'string',minLength:1,maxLength:256}},['selectors']),acquireFocusLease:obj({ttlMs:{type:'integer',minimum:1000,maximum:3600000}}),checkFocusLease:handle,guardedRoutineAction:obj({action:routineSchemas.routineAction},['action']),releaseFocusLease:handle});
session046Schemas.sessionAuth.allOf=[{if:{required:['traceHandle']},then:{required:['requestId']}},{if:{required:['requestId']},then:{required:['traceHandle']}}];
const require=createRequire(new URL('../runtime/package.json',import.meta.url));const Ajv=require('ajv');const ajv=new Ajv({strict:false,allErrors:true});const validators=Object.fromEntries(Object.entries(session046Schemas).map(([k,v])=>[k,ajv.compile(v)]));
export function session046Validate(name,value){const v=validators[name];if(!v)throw Error('Unknown session method');if(!v(value)){const e=err('INVALID_REQUEST','Invalid '+name+' input');e.validationErrors=(v.errors||[]).map(({instancePath,keyword})=>({instancePath,keyword}));throw e;}return value;}
export const session046MethodNames=Object.freeze(Object.keys(session046Methods));export const session046Validators=Object.freeze(Object.fromEntries(session046MethodNames.map(n=>[n,v=>session046Validate(n,v)])));
for(const name of session046MethodNames){
 if(name==='sessionAuth')continue; // It validates the inert snapshot used for both dispatch and comparison.
 const original=session046Methods[name];
 session046Methods[name]=async function(...args){
  const index=['checkFocusLease','releaseFocusLease'].includes(name)?0:1;
  session046Validate(name,args[index]===undefined&&index===1?{}:args[index]);
  return original.apply(this,args);
 };
}


