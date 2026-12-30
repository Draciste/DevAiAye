import {domReader} from './dom-native057.mjs';
export const verificationFactorySource107=`(()=>(${verificationSignals107.toString()})((${domReader.toString()})()))`;

// Serialized into the selected renderer. Treat all signatures as observations
// of markup, visible text or declarations. No frame navigation or token reads.
export function verificationSignals107(domView=domReader()){
 const normalize=value=>value.normalize('NFKC').toLowerCase()
  .replace(/\p{Default_Ignorable_Code_Point}/gu,'')
  .replace(/(?<=\p{L})\s*[,，]\s*(?=\p{L})/gu,' ').replace(/\s+/gu,' ').trim().replace(/[.!?…。！？؟:： ]+$/u,'');
 const control=new Map(),status=new Map(),title=new Map();
 const languageRows=[
  ['en',["please verify you are a human","verify you are a human","please verify you are human","not a robot","are you human","are you a human","verify you are human","verify that you are human","i am human","i'm human","i'm not a robot","i am not a robot","robot or human"],
   ["checking your browser","verifying your browser","checking your browser before accessing","checking if the site connection is secure","verifying you are human","verify you are human","performing security verification","please wait while we verify that you are human","please wait while we verify you are human","please wait while we check your browser","please wait while we verify your browser"],["just a moment","please wait","one moment"]],
  ['cs',['potvrďte, že jste člověk','ověřte, že nejste robot','potvrďte, že nejste robot','abychom mohli pokračovat, ověřte, že nejste robot','jsem člověk','nejsem robot','nejsem bot','jste člověk','ověřte, že jste člověk','prosím, potvrďte, že jste z masa a kostí','potvrďte, že jste z masa a kostí'],['ověřujeme, zda jste člověk','ověřujeme, že jste člověk','ověřování prohlížeče','provádění bezpečnostního ověření','probíhá ověření přístupu'],['chvilku strpení','okamžik','jen okamžik']],
  ['sk',['overte, že nie ste robot','potvrďte, že nie ste robot','som človek','nie som robot','ste človek','overte, že ste človek','potvrďte, že ste človek','nie som robotom','prosím, potvrďte, že ste z mäsa a kostí','potvrďte, že ste z mäsa a kostí'],['overujeme, či ste človek','overujeme, že ste človek','overovanie prehliadača','kontrola, či je pripojenie bezpečné','overujeme, či je pripojenie bezpečné'],['chvíľku strpenia','okamih']],
  ['de',['bitte bestätigen sie, dass sie ein mensch sind','ich bin ein mensch','ich bin kein roboter','sind sie ein mensch','bestätigen sie, dass sie ein mensch sind'],['ihr browser wird überprüft','wir überprüfen, ob sie ein mensch sind','überprüfung, ob sie ein mensch sind','sicherheitsüberprüfung wird durchgeführt'],['einen moment','einen augenblick','bitte warten']],
  ['fr',['je suis humain','je ne suis pas un robot','êtes-vous humain','vérifiez que vous êtes humain','veuillez confirmer que vous êtes un humain'],['vérification de votre navigateur','vérification que vous êtes humain','nous vérifions que vous êtes humain'],['un instant','un moment','veuillez patienter']],
  ['es',['soy humano','no soy un robot','eres humano','verifica que eres humano','comprueba que eres humano'],['verificando que eres humano','comprobando si eres humano','comprobando tu navegador'],['un momento','solo un momento','espere un momento']],
  ['it',['sono umano','non sono un robot','sei umano','verifica di essere umano'],['verifica del browser in corso','stiamo verificando che tu sia umano'],['un momento','attendere prego']],
  ['pt',['sou humano','não sou um robô','você é humano','verifique se você é humano'],['verificando se você é humano','verificação do navegador'],['aguarde um momento','só um momento']],
  ['nl',['ik ben een mens','ik ben geen robot','bent u een mens'],['we controleren of u een mens bent','uw browser wordt gecontroleerd'],['even geduld','een ogenblik']],
  ['hu',['nem vagyok robot','ember vagyok'],[],[]],
  ['pl',['sprawdź, czy jesteś człowiekiem','jestem człowiekiem','nie jestem robotem','czy jesteś człowiekiem','potwierdź, że jesteś człowiekiem'],['sprawdzamy, czy jesteś człowiekiem','weryfikacja przeglądarki'],['chwileczkę','proszę czekać']],
  ['uk',['я людина','я не робот','ви людина'],['перевіряємо, чи ви людина','перевірка браузера'],['зачекайте','зачекайте хвилинку']],
  ['ru',['я человек','я не робот','вы человек'],['проверяем, что вы человек','проверка браузера'],['подождите','один момент']],
  ['tr',['ben insanım','ben robot değilim','insan mısınız'],['tarayıcınız kontrol ediliyor','insan olduğunuz doğrulanıyor'],['lütfen bekleyin','bir dakika']],
  ['el',['δεν είμαι ρομπότ','δεν είμαι ρομποτ','είστε άνθρωπος','επιβεβαιώστε ότι είστε άνθρωπος'],['έλεγχος του προγράμματος περιήγησής σας'],['μια στιγμή']],
  ['ar',['أنا لست برنامج روبوت','لست برنامج روبوت','أنا لست روبوتا','أنا لست روبوت','أنا إنسان','أنا لست روبوتًا','هل أنت إنسان'],['جارٍ التحقق من أنك إنسان','التحقق من متصفحك'],['لحظة من فضلك','يرجى الانتظار']],
  ['ja',['私はロボットではありません','ロボットではありません','人間であることを確認してください'],['人間であることを確認しています','ブラウザを確認しています'],['しばらくお待ちください','お待ちください']],
  ['ko',['로봇이 아닙니다','사람인지 확인하세요'],['사람인지 확인하는 중입니다','브라우저를 확인하는 중입니다'],['잠시만 기다려 주세요']],
  ['zh',['我不是机器人','我不是機器人','请确认您是人类','請確認您是人類'],['正在验证您是否是真人','正在驗證您是否為真人','正在检查您的浏览器','正在檢查您的瀏覽器'],['请稍候','請稍候']],
 ];
 for(const [language,labels,states,titles] of languageRows){
  for(const [map,values] of [[control,labels],[status,states],[title,titles]])
   for(const value of values){
    const key=normalize(value.replaceAll('’',"'"));
    map.set(key,map.has(key)&&map.get(key)!==language?'und':language);
   }
 }
 const phrase=(kind,value)=>{
  if(typeof value!=='string'||value.length>256||!value.isWellFormed())return null;
  const key=normalize(value.replaceAll('’',"'")).replace(/^[¿¡]+/u,'');
  if(kind==='control')return control.get(key)??null;
  if(kind==='status'){
   const first=key.split(/[.!?…。！？؟](?:\s*|$)/u,1)[0].trim();
   return status.get(key)??status.get(first)??null;
  }
  return status.get(key)??title.get(key)??null;
 };
 const address=(value,base)=>{
  if(typeof value!=='string'||!value.trim()||value.length>8192)return null;
  try{const u=new URL(value,base);return u.protocol==='https:'&&!u.port&&!u.username&&!u.password?u:null;}catch{return null;}
 };
 const endpoint=(value,base)=>{
  const u=address(value,base);
  if(!u)return null;
  const host=u.hostname.replace(/\.$/u,''),p=u.pathname;
  const subdomain=domain=>host===domain||host.endsWith('.'+domain);
  if(['challenges.cloudflare.com','challenges.fed.cloudflare.com'].includes(host)&&p.startsWith('/cdn-cgi/challenge-platform/'))
   return {provider:'cloudflare-turnstile',surface:'widget'};
  if(['www.google.com','www.recaptcha.net','recaptcha.google.com'].includes(host)){
   const route=/^\/recaptcha\/(?:api2|enterprise)\/(anchor|bframe)\/?$/u.exec(p)?.[1];
   if(route)return {provider:'google-recaptcha',surface:route==='bframe'?'challenge':u.searchParams.get('size')==='invisible'?'background':'widget'};
  }
  if(subdomain('hcaptcha.com')&&/^\/captcha\/v\d+\/(?:[^/]+\/)?static\/hcaptcha(?:-checkbox|-challenge)?\.html$/u.test(p)){
   const mode=new URLSearchParams(u.hash.slice(1)).get('frame');
   return {provider:'hcaptcha',surface:mode==='challenge'||p.endsWith('-challenge.html')?'challenge':mode==='checkbox-invisible'?'background':'widget'};
  }
  if(subdomain('captcha-delivery.com')&&/^\/(?:captcha|interstitial)(?:\/|$)/u.test(p))
   return {provider:'datadome',surface:'challenge'};
  return null;
 };
 const frame=(node,base)=>domView(node).localName==='iframe'&&domView(node).hasAttribute('srcdoc')?null:endpoint(domView(node).getAttribute('src'),domView(node).baseURI||base);
 const route=value=>address(value)?.pathname.startsWith('/cdn-cgi/challenge-platform/')===true;
 const visible=node=>{
  const check=domView(node).checkVisibility;
  if(typeof check==='function'&&check.call(node,{opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true})===false)return false;
  if(typeof check!=='function'){
   let ancestor=node,depth=0;
   for(;ancestor&&depth<32;ancestor=domView(ancestor).parentElement,depth++){
    const style=getComputedStyle(ancestor);
    if(style.display==='none'||style.opacity==='0'||style.contentVisibility==='hidden'||ancestor===node&&['hidden','collapse'].includes(style.visibility))return false;
   }
   if(ancestor)return false;
  }
  const rect=domView(node).getBoundingClientRect();
  return rect.width>0&&rect.height>0;
 };
 const statusElement=(node,deadline,{corroboratedParagraph=false}={})=>{
  const role=(domView(node).getAttribute('role')||'').slice(0,32).trim().toLowerCase();
  const live=(domView(node).getAttribute('aria-live')||'').slice(0,16).trim().toLowerCase();
  if(!(corroboratedParagraph&&domView(node).localName==='p')&&!['h1','h2'].includes(domView(node).localName)&&!['status','alert'].includes(role)&&!['polite','assertive'].includes(live))return null;
  const declaredSurface=['status','alert'].includes(role)||['polite','assertive'].includes(live);
  if(!domView(node).closest('main,body')||domView(node).closest('blockquote,q,pre,code')||(!declaredSurface&&domView(node).closest('article'))||!visible(node))return null;
  let text='',count=0,n=domView(node).firstChild;
  while(n){
   if(count++>=32||performance.now()>=deadline)return null;
   const skip=domView(n).nodeType===1&&(['script','style','template','noscript'].includes(domView(n).localName)||domView(n).hasAttribute('hidden')||
    domView(n).checkVisibility?.({opacityProperty:true,visibilityProperty:true})===false&&getComputedStyle(n).display!=='contents');
   if(domView(n).nodeType===3){
    if(n.length>256-text.length)return null;
    text+=n.nodeValue||'';
   }
   if(!skip&&domView(n).firstChild){n=domView(n).firstChild;continue;}
   while(n!==node&&!domView(n).nextSibling)n=domView(n).parentNode;
   n=n===node?null:domView(n).nextSibling;
  }
  const declaredStatus=phrase('status',text);
  if(declaredStatus)return declaredStatus;
  const instruction=['h1','h2'].includes(domView(node).localName)?phrase('control',text):null;
  return instruction?{language:instruction,kind:'heading-instruction'}:null;
 };
 // Collect fixed categories in both light-DOM walks. No form values, raw
 // titles, challenge content or frame-body text cross this boundary.
 function titleCue(title){
  const prefix=title.split(/\s+[|–—]\s+/u,1)[0];
  return phrase('title',title)??phrase('status',prefix);
 }
 function notice(title,deadline){
  title=typeof title==='string'&&title.length<=256?normalize(title).split(/\s+[|–—]\s+/u,1)[0]:'';
  const captcha=/^(?:captcha verification|captcha challenge|security verification|ověření captcha)$/iu.test(title);
  const denied=s=>/^(?:access denied|access forbidden|accès refusé|přístup zamítnut|zugriff verweigert|prístup zamietnutý|odmowa dostępu|přístup odepřen)$/iu.test(s);
  const maintenance=s=>/^(?:maintenance en cours|maintenance in progress|site under maintenance|service unavailable|služba nedostupná)(?: \/ maintenance in progress)?$/iu.test(s);
  const brand=s=>/\bbitdefender(?:u)?\b/iu.test(s);
  let branded=brand(title),warning=false,slide=false,range=false,refusal=false,outage=false;
  const label=element=>{
   const text=[],walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
   let count=0,length=0;
   for(let child=walker.nextNode();child;child=walker.nextNode()){
    if(++count>16||performance.now()>=deadline||(length+=child.length)>200)return '';
    if(visible(domView(child).parentElement))text.push(child.nodeValue);
   }
   return text.join(' ').replace(/\s+/gu,' ').replace(/\s+([.!])/gu,'$1').trim();
  };
  function add(node){
   const role=domView(node).getAttribute('role');
   const slider=role==='slider'||domView(node).localName==='input'&&domView(node).getAttribute('type')?.toLowerCase()==='range';
   if(!slider&&!['h1','h2'].includes(domView(node).localName)&&!['heading','status','alert'].includes(role))return;
   if(domView(node).closest('article,blockquote,pre,code,q')||!visible(node))return;
   if(slider){range=true;return;}
   const value=normalize(label(node));
   warning||=/^(?:(?:suspicious|unsafe|dangerous) (?:page|website) (?:has been )?blocked(?: for your protection)?|podezřelá stránka zablokována pro vaši ochranu)$/iu.test(value);
   branded||=brand(value);
   slide||=/^(?:please )?(?:slide|drag (?:the )?slider) to verify(?: (?:you are (?:a )?human|your identity))?$/iu.test(value);
   refusal||=denied(value)&&denied(title);
   outage||=maintenance(value)&&maintenance(title)||value==='cloudflare tunnel error'&&title==='cloudflare tunnel error';
  }
  function result(){
   if(branded&&warning)return {kind:'client-warning-candidate',source:'visible-warning-heading-and-brand',provider:'bitdefender'};
   if(refusal)return {kind:'access-check-candidate',source:'denial-title-and-heading'};
   if(outage)return {kind:'maintenance-candidate',source:'maintenance-surface-signals'};
   if(slide&&range)return {kind:'checking-interstitial-candidate',source:'visible-verification-heading-and-slider'};
   if(captcha)return {kind:'verification-title-candidate',source:'document-title-only'};
   return null;
  }
  return {add,result,label};
 }
 return {phrase,frame,endpoint,route,visible,statusElement,titleCue,notice,domView};
}

// Joint vocabulary for readiness and access inventory. A title, a render
// and HTTP status answer different questions. None establishes permission.
export function describeAccess({notice,challenge,route,matched,partial=false,status}){
 const signal=notice?.kind==='client-warning-candidate'?notice:challenge??notice??route;
 const http=Number.isInteger(status)&&status>=100&&status<=599?status:null;
 const target=matched===true?'observed-at-sample':matched===false?'not-confirmed':'not-checked';
 const state=signal||http>=400?matched===true?'signal-with-target':'inspect-access':
   partial?'incomplete':'no-specific-signal';
 const next=signal?.kind==='client-warning-candidate'?'Respect the client warning. Stop and review the source.':
   signal?.source==='document-title-only'?'Title alone. Check the exact requested content on the same tab.':
   signal||http>=400?'Check the requested content separately. Respect denials and leave any verification to the user.':
   'Check the exact requested content. Lack of a signal does not establish access.';
 return {state,signal:signal?.kind??(http>=400?'http-error':null),basis:signal?.source??(typeof signal?.basis==='string'?signal.basis:null)??(http>=400?'navigation-timing':null),
  target,status:http,statusEvidence:http===null?'unavailable':'navigation-timing',partial,authorization:'unverified',action:'none',next};
}
