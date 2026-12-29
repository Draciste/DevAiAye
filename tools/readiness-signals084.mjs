import {inspectData066} from './data-boundary066.mjs';
import {observeRetryAfter} from './retry-after.mjs';
import {verificationControl081} from './verification-control081.mjs';
import {prefixUTF16} from './utf16-slice.mjs';
import {verificationSignals107} from './verification-signals107.mjs';

import {taskEvidence} from './document-surface.mjs';
const keys=['ready','empty','error','login','challenge','loading'];
const verificationProviders=new Set(['cloudflare-turnstile','google-recaptcha','hcaptcha','datadome']);
const selector=s=>typeof s==='string'&&s.length<=1024&&s.trim().length>0;
const string=(s,max)=>typeof s==='string'&&s.length<=2*max&&Array.from(s).length<=max;
export function validateReadinessOptions084(input={}){
 inspectData066(input,{maxBytes:16384,maxNodes:1000,phase:'input'});
 if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).some(k=>!['goal','markers','maxNodes','budgetMs'].includes(k)))throw Error('Invalid readiness options');
 const {goal=null,markers={},maxNodes=3000,budgetMs=50}=input;
 for(const [field,value,maximum] of [['maxNodes',maxNodes,20000],['budgetMs',budgetMs,500]]){
  if(!Number.isInteger(value)||value<1||value>maximum)throw Object.assign(
   RangeError(field+' must be an integer from 1 to '+maximum),{
    code:'READINESS_INVALID',dispatch:'not-attempted',effectUnknown:false,
    validationErrors:[{instancePath:'/'+field,keyword:'integer-range',params:{minimum:1,maximum}}]
   });
 }
 if(!markers||typeof markers!=='object'||Array.isArray(markers)||Object.keys(markers).some(k=>!keys.includes(k)||!selector(markers[k])))throw Error('Invalid readiness markers');
 if(goal!==null){if(!goal||Array.isArray(goal)||typeof goal!=='object'||Object.keys(goal).some(k=>!['selector','text','textMode','attribute','value'].includes(k))||!selector(goal.selector)||goal.text!==undefined&&(!string(goal.text,4096)||!goal.text)||goal.value!==undefined&&!string(goal.value,4096)||goal.textMode!==undefined&&(!goal.text||!['rendered','exact','equals','rendered-equals'].includes(goal.textMode)))throw Error('Invalid readiness goal');
  if(goal.attribute!==undefined){const a=goal.attribute;if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!['name','value'].includes(k))||!string(a.name,128)||!/^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/.test(a.name)||!string(a.value,4096))throw Error('Invalid readiness attribute');}}
 return {goal,markers,maxNodes,budgetMs};
}

// Serialize this function with the selected element and verification label readers.
export function sampleReadiness084(p,visibleTextPredicate,verificationControl=verificationControl081,prefix=prefixUTF16,verification=verificationSignals107(),inspectSurface){
 const identity=()=>({url:location.href,document:String(performance.timeOrigin)}),before=identity(),start=performance.now();
 const markerKeys=['ready','empty','error','login','challenge','loading'];
 const markers=Object.fromEntries(markerKeys.map(k=>[k,p.markers[k]?{matched:false,incomplete:false,count:0}:null]));
 const goal=p.goal?{matched:false,incomplete:false,count:0,visibilityBasis:'layout-and-opacity',...(p.goal.text?{textMode:p.goal.textMode??'rendered'}:{})}:null,refresh=[],hints=[];
 let visited=0,reason='end-of-document',invalidSelector=false,refreshOmitted=0,checkingLanguage=null,verificationLabelsTruncated=0;
 let navigationTiming={state:'unavailable',status:null,source:'current-document-navigation-timing',meaning:'Navigation responseStatus is unavailable; no HTTP status inferred.'};
 try{
  const entry=performance.getEntriesByType('navigation')[0];
  const withoutFragment=url=>{const parsed=new URL(url);parsed.hash='';return parsed.href;};
  if(entry&&withoutFragment(entry.name)===withoutFragment(before.url)){
   const status=entry.responseStatus;
   if(status===0)navigationTiming={...navigationTiming,state:'zero',meaning:'Navigation responseStatus is zero; HTTP status is unavailable or undisclosed.'};
   else if(Number.isInteger(status)&&status>=100&&status<=599)navigationTiming={...navigationTiming,state:'observed',status,source:'current-document-navigation-timing',meaning:'Browser navigation timing reports a status for this URL; this does not prove server completion or application readiness.'};
  }else if(entry)navigationTiming={...navigationTiming,reason:'navigation-entry-url-mismatch'};
 }catch{}
 const title=typeof document.title==='string'&&document.title.length<=256?document.title.trim():'';
 const titlePrefix=title.split(/\s+[|–—]\s+/u,1)[0];
 const titleLanguage=verification.phrase('title',title)??verification.phrase('status',titlePrefix);
 const anubisTitle=/^(?:oh noes|jejda|oh nein|oh non|oups) ?[.!]?$/iu.test(titlePrefix);
 const providerPath=verification.route(before.url);
 // Leave room for an interstitial observation even if ordinary hints fill up.
 const recordHint=hint=>{if(!hints.some(item=>item.kind===hint.kind&&item.basis?.provider===hint.basis?.provider&&
  item.basis?.surface===hint.basis?.surface&&item.basis?.language===hint.basis?.language))hints.push(hint);};
 const walker=document.documentElement?document.createTreeWalker(document.documentElement,NodeFilter.SHOW_ELEMENT):null;
 let node=document.documentElement,marketSelection=false,clientWarning=false,clientWarningBrand=false,loginHeading=false;
 let anubisCredit=false,anubisDenied=false;
 const blockTitle=s=>/^(?:robot or human|are you (?:a )?human|verify (?:that )?you are human|access denied|přístup zamítnut)[.?! ]*$/iu.test(s.trim());
 const maintenanceTitle=s=>/^(?:maintenance(?: in progress)?|(?:site |system )?(?:under |scheduled )?maintenance|probíhá údržba|メンテナンス.*|.*メンテナンス中.*)$/iu.test(s.trim());
 const shortTitle=document.title.length<=256?document.title:'';
 let deniedHeading=false,maintenanceHeading=false;
 const passwordForms=new Set(),identityForms=new Set();
 function interstitialLabel(element){
  const text=[];
  const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
  let length=0,count=0;
  for(let child=walker.nextNode();child;child=walker.nextNode()){
   if(++count>16||performance.now()-start>=p.budgetMs||(length+=child.length)>200)return '';
   if(verification.visible(child.parentElement))text.push(child.nodeValue);
  }
  return text.join(' ').replace(/\s+/gu,' ').replace(/\s+([.!])/gu,'$1').trim();
 }
 while(node){
  if(visited>=p.maxNodes){reason='maxNodes';break;}if(performance.now()-start>=p.budgetMs){reason='budgetMs';break;}
  visited++;
  try{
   if(goal&&node.matches(p.goal.selector)){
    goal.count++;if(goal.count===1){const result=visibleTextPredicate(node,{...p.goal,textMode:p.goal.textMode??'rendered',source:before});goal.matched=result.matched;goal.firstMatchObserved=result.matched===true&&result.incomplete!==true;goal.incomplete=result.incomplete===true;}else {goal.matched=null;goal.incomplete=true;}
   }
   for(const k of markerKeys)if(markers[k]&&node.matches(p.markers[k])){const m=markers[k];m.count++;if(m.count<=20){const v=visibleTextPredicate(node);if(v.visible)m.matched=true;if(v.incomplete)m.incomplete=true;}else m.incomplete=true;}
  }catch{invalidSelector=true;reason='selector-or-sample-error';break;}
  const tag=String(node.tagName||'').toLowerCase();
  if(anubisTitle&&(!anubisCredit||!anubisDenied)&&['h1','h2','p','div'].includes(tag)&&node.closest('main,footer')&&
     !node.closest('blockquote,q,pre,code,article')&&verification.visible(node)){
   const label=interstitialLabel(node);
   if(/^(?:(?:protected by anubis from techaro|chráněno pomocí anubis od techaro|geschützt durch anubis von techaro|protégé par anubis de techaro)(?:[.!](?: (?:made with|vytvořeno s|erstellt mit|fait avec) .{1,100})?)?|\[\s*techaro anubis\s*\])$/iu.test(label))anubisCredit=true;
   if(node.closest('main')&&/^(?:(?:access denied|přístup zamítnut|zugriff verweigert|accès refusé)(?:: (?:error code|kód chyby|fehlercode|code d['’]erreur)(?: [\w-]+)?)?)[.!]?$/iu.test(label))anubisDenied=true;
  }
  if((!marketSelection||!clientWarning||!clientWarningBrand||!loginHeading)&&node.matches('h1,h2,[role="heading"],[role="alert"]')&&verification.visible(node)){
   const label=interstitialLabel(node);
   deniedHeading||=blockTitle(label);
   maintenanceHeading||=maintenanceTitle(label);
   if(/^(?:choose|select)(?: your| a)? (?:country|region)(?: or region)?[.!:]?$/iu.test(label)||
      /^vyberte (?:svou |svoji )?(?:zemi|oblast)(?: nebo oblast)?[.!:]?$/iu.test(label))marketSelection=true;
   if(!node.closest?.('article,blockquote,pre,code,q')&&/^(?:(?:suspicious|unsafe|dangerous) (?:page|website) (?:has been )?blocked(?: for your protection)?|podezřelá stránka zablokována pro vaši ochranu)[.!:]?$/iu.test(label))clientWarning=true;
   if(!node.closest?.('article,blockquote,pre,code,q')&&/\bbitdefender(?:u)?\b/iu.test(label))clientWarningBrand=true;
   if(/^(?:sign[ -]?in|log[ -]?in|přihlášení|prihlásenie|zaloguj się|logowanie|anmelden|anmeldung|connexion|accedi)[.!:]?$/iu.test(label))loginHeading=true;
  }
  if(tag==='input'&&node.form&&verification.visible(node)){
   const autocomplete=node.getAttribute('autocomplete')??'';
   if(node.type==='password'&&!/\bnew-password\b/iu.test(autocomplete))passwordForms.add(node.form);
   if(node.type==='email'||/\busername\b/iu.test(autocomplete)||node.type==='text'&&/^(?:login|user(?:name)?|email)$/iu.test(node.name))identityForms.add(node.form);
  }
  if(tag==='meta'&&(node.getAttribute('http-equiv')||'').trim().toLowerCase()==='refresh'){if(refresh.length<16){const raw=node.getAttribute('content')||'',part=prefix(raw,512),valid=part.isWellFormed();refresh.push({content:valid?part:'',truncated:!valid||part.length<raw.length});}else refreshOmitted++;}
  if(hints.length<12&&(tag==='body'||tag==='main')&&(node.getAttribute('aria-busy')||'').trim().toLowerCase()==='true'){const v=visibleTextPredicate(node);if(v.visible)hints.push({kind:'busy-declaration',strength:'declared',source:'visible-main-or-body-aria-busy',interaction:'unresolved'});}
  if(typeof checkingLanguage!=='string'){
   const candidate=verification.statusElement(node,start+p.budgetMs,{corroboratedParagraph:Boolean(titleLanguage||providerPath)});
   if(candidate&&(!checkingLanguage||typeof candidate==='string'))checkingLanguage=candidate;
  }
  // Candidate labels come only from rendered controls.
  if(hints.length<11){
   const label=verificationControl(node,{deadline:start+p.budgetMs},prefix,verification.phrase);
   if(label?.truncated)verificationLabelsTruncated++;
   if(label?.matched&&visibleTextPredicate(node).visible&&verification.visible(node)){
    recordHint({kind:'verification-control-candidate',strength:'heuristic',source:'visible-control-label',basis:{labelSource:label.source,labelTruncated:false,...(label.language?{language:label.language}:{})},interaction:'unresolved'});
   }
  }
  if(hints.length<11&&['iframe','frame'].includes(tag)){
   const frame=verification.frame(node,before.url);
   if(frame){
    const active=frame.surface!=='background'&&verification.visible(node);
    recordHint({kind:active?'verification-frame-candidate':'verification-integration-present',strength:'heuristic',
     source:'declared-provider-frame-url',basis:frame,interaction:'unresolved'});
   }
  }
  node=walker.nextNode();
 }
 const providerFrame=hints.some(h=>h.kind==='verification-frame-candidate');
 const errorResponse=navigationTiming.status>=400;
 const headingInstruction=checkingLanguage?.kind==='heading-instruction'?checkingLanguage:null;
 if(headingInstruction)checkingLanguage=(errorResponse&&titleLanguage)||providerPath||providerFrame?headingInstruction.language:null;
 if(anubisCredit&&anubisDenied)hints.push({kind:'checking-interstitial-candidate',strength:'heuristic',source:'visible-provider-denial-and-title',basis:{provider:'anubis',visibleStatus:true,presentation:'access-denial'},interaction:'unresolved'});
 if(checkingLanguage&&(titleLanguage||providerPath||providerFrame||errorResponse))hints.push({kind:'checking-interstitial-candidate',strength:'heuristic',source:titleLanguage?'visible-status-and-title':providerPath?'visible-status-and-provider-path':providerFrame?'visible-status-and-provider-frame':'visible-status-and-http-error',basis:{checkingTitle:!!titleLanguage,providerPath,providerFrame,errorResponse,visibleStatus:true,language:checkingLanguage},interaction:'unresolved'});
 else if((checkingLanguage||headingInstruction)&&hints.length<12)hints.push({kind:'verification-status-text',strength:'heuristic',source:'visible-status-only',basis:{language:checkingLanguage??headingInstruction.language},interaction:'unresolved'});
 if(document.title.length<=256&&/\bbitdefender(?:u)?\b/iu.test(document.title))clientWarningBrand=true;
 const path=new URL(before.url).pathname;
 const blocked=/\/(?:blocked|access-denied|challenge)\/?$/iu.test(path)&&(deniedHeading||blockTitle(shortTitle));
 const maintenance=(!deniedHeading&&maintenanceHeading&&maintenanceTitle(shortTitle))||
  /\/(?:reject_sorry\.html?|maintenance(?:\.html?)?)\/?$/iu.test(path)&&(maintenanceHeading||maintenanceTitle(shortTitle)||errorResponse);
 const interstitial=blocked?{kind:'access-check-candidate',source:'restricted-route-and-label'}:
  maintenance?{kind:'maintenance-candidate',source:'maintenance-surface-signals'}:
  clientWarning&&clientWarningBrand?{kind:'client-warning-candidate',source:'visible-warning-heading-and-brand',provider:'bitdefender'}:
  marketSelection?{kind:'market-selection-candidate',source:'visible-country-or-region-heading'}:null;
 const visibleSignIn=loginHeading&&[...passwordForms].some(form=>identityForms.has(form));
 const base=typeof document.baseURI==='string'?document.baseURI:before.url;
 // A secondary hint cannot invalidate a complete goal/marker sample or
 // silently consume the remaining deadline. Skip it on a depleted budget.
 let surface;
 const spare=start+p.budgetMs-performance.now();
 if(inspectSurface&&spare>8&&!node)try{
  surface=inspectSurface({limit:Math.min(800,p.maxNodes),ms:Math.min(12,spare/2)});
 }catch{}
 const after=identity(),readyState=document.readyState,visibilityState=document.visibilityState;
 // Layout and label reads can exhaust the sample on the last element. There is
 // no next iteration to catch that case. Use the same reading for both fields.
 const elapsedMs=performance.now()-start;
 if(reason==='end-of-document'&&elapsedMs>=p.budgetMs)reason='budgetMs';
 const truncated=!!node||reason==='budgetMs';
 if(truncated){if(goal)goal.incomplete=true;for(const m of Object.values(markers))if(m)m.incomplete=true;}
 return {before,after,readyState,visibilityState,...(surface?{surface}:{}),navigationTiming,goal,markers,refresh,hints,refreshBase:base?.length<=8192?base:null,...(visibleSignIn?{visibleSignIn:true}:{}),...(checkingLanguage?{checkingLanguage}:{}),...(interstitial?{interstitial}:{}),coverage:{visited,reason,truncated,invalidSelector,elapsedMs,frame:'selected document only',tree:'light DOM; selected text predicate may traverse open shadow roots',refreshLimit:16,refreshOmitted,hintLimit:12,hintsMayBeOmitted:truncated||hints.length>=11||verificationLabelsTruncated>0,verificationLabelsTruncated,limits:'Frame owners and declarations only. No child-document content, network events, future timers, occlusion, render completion or server state observed.'}};
}

export function parseRefresh084(item,base){
 if(!item||item.truncated||typeof item.content!=='string'||item.content.length>512)return {state:'invalid-or-truncated',source:'meta-refresh'};
 const match=/^[\t\n\f\r ]*([0-9]*)([.0-9]*)(?=$|[;,\t\n\f\r ])/u.exec(item.content);
 if(!match||!(match[1]||match[2].startsWith('.')))return {state:'invalid',source:'meta-refresh'};
 const seconds=Number(match[1]);if(!Number.isFinite(seconds)||seconds>2147483)return {state:'invalid',source:'meta-refresh'};
 const timing={source:'meta-refresh',delayToken:match[1]+match[2],delayMs:seconds*1000};
 const skip=/^[\t\n\f\r ]*/u;
 let value=item.content.slice(match[0].length).replace(skip,'').replace(/^[;,]/u,'').replace(skip,'');
 let target=null;
 if(value){
  value=value.replace(/^url[\t\n\f\r ]*=[\t\n\f\r ]*/iu,'');
  if(/^['"]/u.test(value)){const quote=value[0];value=value.slice(1).split(quote,1)[0];}
  try{const url=base===null?new URL(value):new URL(value,base);if(!['http:','https:'].includes(url.protocol))return {state:'unsupported-target',...timing};target=url.href;}
  catch(error){if(base===null)return {state:'base-unavailable',...timing};return {state:'invalid-target',...timing};}
 }
 return {state:'declared',...timing,target,meaning:'Declaration only; execution, effective schedule and navigation are not established.'};
}
export function assessReadiness084(sample,{response=null,now=Date.now()}={}){
 inspectData066(sample,{maxBytes:131072,maxNodes:10000,phase:'input'});
 if(!sample||typeof sample!=='object'||!sample.before||!sample.after||!sample.coverage||!sample.markers||!Array.isArray(sample.refresh)||!Array.isArray(sample.hints))throw Error('Invalid readiness sample');
 const changed=sample.before.url!==sample.after.url||sample.before.document!==sample.after.document;
 const markers=sample.markers,goal=sample.goal,active=Object.entries(markers).filter(([,v])=>v?.matched===true).map(([k])=>k);
 const contradictions=(goal?.matched===true||active.includes('ready'))&&active.some(k=>k!=='ready');
 const incomplete=sample.coverage.truncated||sample.coverage.invalidSelector||goal?.incomplete||Object.values(markers).some(v=>v?.incomplete);
 const state=changed?'source-changed':contradictions?'provisional':incomplete?'incomplete':goal?.matched===true?'goal-observed':'observed';
 const refresh=changed?[]:sample.refresh.map(x=>parseRefresh084(x,sample.refreshBase===undefined?sample.before.url:sample.refreshBase));
 let responseHint=null;
 if(response!==null){
  inspectData066(response,{maxBytes:2048,maxNodes:30,phase:'input'});
  if(!response||typeof response!=='object'||!Number.isInteger(response.status)||response.status<100||response.status>599||
     response.retryAfter!==undefined&&(typeof response.retryAfter!=='string'||response.retryAfter.length>256))throw Error('Invalid response hint');
  if([202,429,503].includes(response.status)||response.status>=300&&response.status<400&&response.retryAfter!==undefined){
   const {origin,...retryAfter}=observeRetryAfter(response.retryAfter,{now,status:response.status});
   responseHint={status:response.status,retryAfter,source:'caller-supplied response; document binding not established',strength:'reported'};
  }
 }
 const headers={refresh:{state:'unavailable',source:'not-observed'},cfMitigated:{state:'unavailable',source:'not-observed'}};
 const accessRoute=changed?null:accessRoute084(sample.after.url)??(sample.visibleSignIn===true?
  {state:'candidate',kind:'sign-in',basis:'visible-sign-in-heading-and-form',meaning:'A sign-in surface was observed. It may coexist with the requested content.'}:null);
 const observed=sample.interstitial;
 const interstitial=!changed&&(observed?.kind==='client-warning-candidate'&&observed.source==='visible-warning-heading-and-brand'&&observed.provider==='bitdefender'||
  observed?.kind==='access-check-candidate'&&observed.source==='restricted-route-and-label'||
  observed?.kind==='maintenance-candidate'&&observed.source==='maintenance-surface-signals'||
  observed?.kind==='market-selection-candidate'&&observed.source==='visible-country-or-region-heading')?
  {kind:observed.kind,source:observed.source,...(observed.kind==='client-warning-candidate'?{provider:'bitdefender'}:{}),strength:'heuristic'}:null;
 const frames=sample.providerFrameInventory;
 const providers=!changed&&Array.isArray(frames?.providers)?[...new Set(frames.providers.filter(name=>verificationProviders.has(name)))]:[];
 const providerFrameInventory=providers.length||!changed&&frames?.truncated===true?
  {providers,truncated:frames.truncated===true,source:'playwright-page-frame-inventory',binding:'same-page-post-sample',visibility:'not-checked',taskEffect:'unverified'}:null;
 const hints=sample.hints.slice();
 if(!changed&&providers.length&&/^[a-z]{2,3}$/.test(sample.checkingLanguage??'')&&!hints.some(h=>h.kind==='checking-interstitial-candidate'))
  hints.push({kind:'checking-interstitial-candidate',strength:'heuristic',source:'visible-status-and-frame-inventory',basis:{visibleStatus:true,providerFrame:true,language:sample.checkingLanguage},interaction:'unresolved'});
 const evidence=taskEvidence(sample,{changed,goal,incomplete,markers});
 const accessSignal=evidence.surface?.flags.find(flag=>['client-warning-candidate','insecure-form-warning','domain-sale-candidate','login-dialog','registration-form'].includes(flag));
 return {state,goal,markers,evidence,...(accessSignal&&!interstitial?{interstitial:{kind:accessSignal,source:'visible-surface-combination',strength:'heuristic'}}:{}),conflicts:contradictions?['goal-or-ready-with-other-marker']:[],refresh,hints,
  ...(interstitial?{interstitial}:{}),
  ...(providerFrameInventory?{providerFrameInventory}:{}),
  ...(accessRoute?{accessRoute}:{}),response:responseHint,navigationTiming:sample.navigationTiming??{state:'unavailable',status:null,source:'current-document-navigation-timing',meaning:'Sensor not supplied.'},headers,coverage:sample.coverage,identity:sample.after,readyState:sample.readyState,visibilityState:sample.visibilityState,limits:['Point-in-time selected document evidence only; no generic loaded or server success conclusion.','Selectors and hints are task/local evidence; verification interaction may already be completed by user or addon.','Refresh declarations do not establish execution or earliest effective schedule. No requests or actions performed.','Missing sensors: browser navigation events, child frames, network, application model, renderer and future timers.']};
}

function accessRoute084(url){
 if(typeof url!=='string'||url.length>8192)return null;
 const info=URL.parse(url);
 if(!info||!['https:','http:'].includes(info.protocol))return null;
 const known=/^\/(?:[a-z]{2}(?:[-_][a-z]{2})?\/)?(?:(?:(?:account|auth)\/)?(?:login|log-in|signin|sign-in)(?:\.html)?\/?|risk\/challenge\/?)$/iu;
 if(!known.test(info.pathname))return null;
 const kind=/\/risk\/challenge\/?$/iu.test(info.pathname)?'verification':'sign-in';
 return {state:'candidate',kind,basis:'current-document-path',meaning:'Route naming alone does not establish access requirements or successful verification.'};
}
