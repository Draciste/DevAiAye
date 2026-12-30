// Bounded, read-only browser-side evidence. An accessible UI, a transport
// response, visitor verification and the user's actual goal are different facts.
export function documentSurface({limit=1000,ms=32,root=Reflect.get(Document.prototype,'documentElement',document),onServiceCandidate}={}){
 const start=performance.now(),deadline=start+ms;
 const counts={nodes:0,forms:0,visibleForms:0,controls:0,visibleControls:0,canvas:0,
  serviceCandidates:0,frames:0,dialogs:0,openHosts:0,visibleOpenHosts:0,contentHosts:0,navigationHosts:0,
  requiredEmpty:0,selectedRows:0,headings:0,mainRegions:0,bodyTextUnits:0,navigationTextUnits:0};
 if(!root||typeof Document.prototype.createTreeWalker!=='function')return {state:'unavailable'};
 const elem=Element.prototype;
 const matches=(e,q)=>elem.matches.call(e,q);
 const closest=(e,q)=>elem.closest.call(e,q);
 const attr=(e,k)=>elem.getAttribute.call(e,k);
 const visible=e=>{
  if(!e||!elem.getClientRects.call(e).length)return false;
  if(elem.checkVisibility&&!elem.checkVisibility.call(e,{checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true}))return false;
  const css=getComputedStyle(e);
  return css.visibility==='visible'&&Number(css.opacity)>0;
 };
 const nav='header,nav,footer,[role=navigation],[role=banner],[role=contentinfo]';
 const dialog='dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]';
 const skip='pre,code,blockquote,q,template,script,style,noscript,textarea,select';
 const title=(typeof document.title==='string'&&document.title.length<=256?document.title:'').trim();
 const doc=String(performance.timeOrigin),path=location.pathname;
 const walker=Document.prototype.createTreeWalker.call(document,root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
 const heading=el=>{
  const cursor=Document.prototype.createTreeWalker.call(document,el,NodeFilter.SHOW_TEXT);
  let length=0,n=0,txt=[];
  for(let child=cursor.nextNode();child;child=cursor.nextNode()){
   if(++n>20||(length+=child.length)>220||performance.now()>=deadline)return '';
   if(visible(child.parentElement))txt.push(child.nodeValue);
  }
  return txt.join(' ').replace(/\s+/gu,' ').trim();
 };
 const password=new Set(),identity=new Set(),register=new Set(),dialogLogin=new Set(),loginRegions=new Set(),registerRegions=new Set();
 const login=/^(?:please |musíte se |pro pokračování se )?(?:sign[ -]?in|log[ -]?in|log on|přihlašte se|přihlásit se|prihláste sa|přihlášení|prihlásenie|zaloguj się|logowanie|anmelden|anmeldung|connexion|accedi)(?: (?:to (?:access|continue|view)|required|pro pokračování).{0,70})?[ .!:]*$/iu;
 const registration=/^(?:(?:create|register)(?: (?:a|your|an|free)){0,2} account|register|sign up|zaregistrujte se|registrace|registrieren|inscription)(?: (?:to|for) .{1,60})?[ .!:]*$/iu;
 const sale=/(?:^| )(?:this domain(?: name)? (?:is )?(?:may be |available )?for sale|domain for sale|tato doména je na prodej|doména (?:je )?na predaj|diese domain steht zum verkauf|nom de domaine à vendre|[a-z0-9.-]+\.[a-z]{2,18} (?:is )?for sale)[.!]?$/iu;
 const error=/^(?:(?:error |chyba |fehler )?(?:4(?:0[01348]|10)|50[0234])(?:[ .:\-–—]+(?:page not found|not found|bad gateway|service unavailable|gateway time-?out|stránka nenalezena|server error))?|page not found|stránka (?:nebyla nalezena|nenalezena)|bad gateway|service unavailable|access denied)[.!]?$/iu;
 const warning=/(?:suspicious|unsafe|dangerous|harmful|infected|malicious) (?:page|website|connection|site)(?: has been| was)? blocked|(?:podezřelá|nebezpečná|infikovaná) stránka (?:byla )?zablokována/iu;
 const client=/^(?:(?:webová ochrana od společnosti|web protection by|protected by) )?bitdefender(?:u)?(?: (?:web protection|online threat prevention|trafficlight))?[ .!]*$/iu;
 const mixed=/information (?:you.re |you are |you.re about to )?send(?:ing)? (?:is )?not secure|form is not secure|formulář není zabezpečený|odesílané informace nejsou zabezpečen/iu;
 let sell=false,missing=false,warningHeading=false,brand=client.test(title),mixedHeading=false,seenOffer=false;
 let mainError=false,activePage=false;
 let node=root;
 for(;node&&counts.nodes<limit&&performance.now()<deadline;node=walker.nextNode()){
  counts.nodes++;
  const nodeType=Reflect.get(Node.prototype,'nodeType',node);
  if(nodeType===3){
   const el=node.parentElement;
   if(!el||!node.length||closest(el,skip+',head')||!node.data.slice(0,128).trim())continue;
   if(brand&&!warningHeading&&node.length<320&&warning.test(node.data)&&!closest(el,'article,blockquote,pre,code,q,'+nav)&&visible(el))warningHeading=true;
   const field=closest(el,nav)?'navigationTextUnits':'bodyTextUnits';
   counts[field]=Math.min(10000000,counts[field]+node.length);
   continue;
  }
  if(nodeType!==1)continue;
  const el=node;
  if(matches(el,'main,[role=main]'))counts.mainRegions++;
  if(Reflect.get(elem,'shadowRoot',el)){
   counts.openHosts++;
   if(visible(el)){
    counts.visibleOpenHosts++;
    if(closest(el,nav+','+dialog))counts.navigationHosts++;
    else if(!/(?:cookie|consent|language|locale)/i.test(String(Reflect.get(elem,'localName',el))))counts.contentHosts++;
   }
  }
  if(matches(el,'frame,iframe'))counts.frames++;
  if(matches(el,'canvas'))counts.canvas++;
  if(matches(el,'a[href],link[href],img[src],iframe[src],frame[src]')){
   const raw=attr(el,matches(el,'a,link')?'href':'src');
   if(raw&&raw.length<=4096&&/(?:\/(?:wms|wmts|wfs)(?:server)?(?:[/?]|$)|[?&]service=(?:wms|wfs|wmts)(?:&|$)|youtube(?:-nocookie)?\.com\/embed\/)/i.test(raw)){
    counts.serviceCandidates++;
    onServiceCandidate?.(el);
   }
  }
  if(matches(el,'form')){counts.forms++;if(visible(el))counts.visibleForms++;}
  if(matches(el,dialog)&&visible(el))counts.dialogs++;
  if(matches(el,'[aria-current=page]')&&visible(el))activePage=true;
  if(matches(el,'[aria-selected=true],[aria-checked=true],tr.selected')&&visible(el))counts.selectedRows++;
  if(matches(el,'input,button,select,textarea,[role=button],[role=combobox]')){
   counts.controls++;
   if(visible(el)){
    counts.visibleControls++;
    if(matches(el,':required:invalid')&&el.validity?.valueMissing)counts.requiredEmpty++;
    if(matches(el,'input')){
     const scope=closest(el,dialog)||el.form||closest(el,'main')||root;
     if(el.type==='password'){
      if(/new-password/i.test(el.autocomplete))register.add(scope);
      else password.add(scope);
     }else if(el.type==='email'||/\busername\b/i.test(el.autocomplete)||
       el.type==='text'&&/^(?:login|user(?:name)?|email)$/i.test(el.name))identity.add(scope);
    }
    if(sell&&matches(el,'button,[role=button]')&&/^(?:buy (?:now|this domain)|make (?:an )?offer|koupit doménu)$/iu.test(heading(el)))seenOffer=true;
   }
  }
  if(!matches(el,'h1,h2,[role=heading],[role=alert],#main-message')||closest(el,skip+','+nav)||!visible(el))continue;
  counts.headings++;
  const label=heading(el),layer=closest(el,dialog),region=layer||closest(el,'form,main')||root;
  if(login.test(label)){loginRegions.add(region);if(layer)dialogLogin.add(layer);}
  if(registration.test(label))registerRegions.add(region);
  if(!closest(el,'article')){
   if(sale.test(label))sell=true;
   if(error.test(label)){missing=true;if(closest(el,'main,[role=main],[role=alert]'))mainError=true;}
   if(warning.test(label))warningHeading=true;
   if(mixed.test(label))mixedHeading=true;
   if(client.test(label))brand=true;
  }
 }
 const flags=[];
 const contains=(s,node)=>[...s].some(scope=>scope===node||
  !matches(node,dialog)&&!matches(scope,dialog)&&Node.prototype.contains.call(scope,node));
 for(const area of identity){
  if(password.has(area)&&contains(loginRegions,area))flags.push(dialogLogin.has(area)?'login-dialog':'sign-in-form');
  if((register.has(area)||password.has(area)||/\/(?:register|sign-?up|registration)\/?$/iu.test(path))&&contains(registerRegions,area))
   flags.push('registration-form');
 }
 const limited=!!node||performance.now()>=deadline;
 if(sell&&(sale.test(title)||seenOffer)&&!limited&&counts.bodyTextUnits<1500)flags.push('domain-sale-candidate');
 if(missing&&(mainError||error.test(title)))flags.push('error-surface-candidate');
 if(brand&&warningHeading)flags.push('client-warning-candidate');
 if(mixedHeading&&(/^(?:chrome-error|edge-error):/.test(location.protocol)||mixed.test(title)))flags.push('insecure-form-warning');
 if(counts.navigationTextUnits>2*counts.bodyTextUnits&&counts.navigationTextUnits>40)flags.push('navigation-dominant');
 return {state:limited?'partial':'observed',document:doc,counts,activePage,
  visibility:document.visibilityState,hasFocus:Document.prototype.hasFocus.call(document),flags:[...new Set(flags)]};
}

const flags=['login-dialog','sign-in-form','registration-form','domain-sale-candidate','error-surface-candidate',
 'client-warning-candidate','insecure-form-warning','navigation-dominant'];
const fields=['nodes','forms','visibleForms','controls','visibleControls','canvas','serviceCandidates','frames','dialogs','openHosts',
 'visibleOpenHosts','contentHosts','navigationHosts','requiredEmpty','selectedRows','headings','mainRegions',
 'bodyTextUnits','navigationTextUnits'];
export function surfaceSummary(raw) {
 if(!raw||!['observed','partial'].includes(raw.state)||!raw.counts||!Array.isArray(raw.flags))return;
 const counts={};
 for(const k of fields){
  const n=raw.counts[k];
  if(Number.isInteger(n)&&n>=0&&n<=10000000)counts[k]=n;
 }
 const hints=flags.filter(k=>raw.flags.includes(k));
 return {state:raw.state,counts,flags:hints,activePage:raw.activePage===true,
  visibility:['visible','hidden'].includes(raw.visibility)?raw.visibility:'unknown',
  hasFocus:typeof raw.hasFocus==='boolean'?raw.hasFocus:null,
  ...(counts.serviceCandidates?{next:'Use publicServiceHints for untested service references, even if the surrounding UI has not settled.'}:{}),
  scope:'Bounded light DOM. Text counts use DOM UTF-16 units. Hints do not establish access, identity, cause, or task success.'};
}
export function taskEvidence(sample,{changed,goal,incomplete,markers}) {
 if(changed)return {transport:'unbound',document:'changed',task:'unverified'};
 const status=sample.navigationTiming?.state==='observed'?sample.navigationTiming.status:null;
 const surface=sample.surface?.document===sample.after.document?surfaceSummary(sample.surface):null;
 const hints=surface?.flags??[];
 const task=goal?.matched?'goal-observed':goal?.incomplete||incomplete?'unverified':goal?'goal-not-observed':'no-goal';
 return {transport:status===202?'accepted-pending-or-usable':status>=400?'http-error':status>=200&&status<300?'success-status':'unverified',
  document:sample.readyState??'unknown',task,empty:markers.empty?.matched===true?'marker-observed':'unverified',
  ...(surface?{surface}:{}),...(hints.length||status===202||status>=400?{next:
   'Check the content goal and its own section. Preserve mixed results and any access warning. Never infer a login or replay a write from HTTP status.'}:{})};
}

export function outcomeSurface(raw){
 if(!raw||typeof raw!=='object')return;
 if(raw.state==='unavailable')return {state:'unavailable'};
 if(raw.state==='changed')return {state:'changed'};
 if(raw.state!=='observed')return;
 const surface=surfaceSummary(raw.surface);
 const sourceOrigin=value=>{try{
  const u=new URL(value);
  return ['http:','https:'].includes(u.protocol)?u.origin:null;
 }catch{return null;}};
 const origin=sourceOrigin(raw.origin),previousOrigin=sourceOrigin(raw.previousOrigin);
 return {state:'observed',origin,previousOrigin,originChanged:origin&&previousOrigin?origin!==previousOrigin:null,
  urlChanged:typeof raw.urlChanged==='boolean'?raw.urlChanged:null,
  documentChanged:typeof raw.documentChanged==='boolean'?raw.documentChanged:null,
  ...(surface?{surface}:{}),automaticReplay:false,
  next:'Later readback only. Check the original operation and requested result before more input. '+
   (surface?.visibility==='hidden'||surface?.hasFocus===false?'Check the original tab and its focus. A background page can be throttled. ':'')+
   'Do not decide a consent prompt or continue through a warning automatically.'};
}
