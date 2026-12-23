// Serialized into the selected renderer. Treat all signatures as observations
// of markup, visible text or declarations. No frame navigation or token reads.
export function verificationSignals107(){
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
  ['ar',['أنا إنسان','أنا لست روبوتًا','هل أنت إنسان'],['جارٍ التحقق من أنك إنسان','التحقق من متصفحك'],['لحظة من فضلك','يرجى الانتظار']],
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
 const frame=(node,base)=>node.localName==='iframe'&&node.hasAttribute('srcdoc')?null:endpoint(node.getAttribute('src'),node.baseURI||base);
 const route=value=>address(value)?.pathname.startsWith('/cdn-cgi/challenge-platform/')===true;
 const visible=node=>{
  if(node.checkVisibility?.({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true})===false)return false;
  if(typeof node.checkVisibility!=='function'){
   let ancestor=node,depth=0;
   for(;ancestor&&depth<32;ancestor=ancestor.parentElement,depth++){
    const style=getComputedStyle(ancestor);
    if(style.display==='none'||style.opacity==='0'||style.contentVisibility==='hidden'||ancestor===node&&['hidden','collapse'].includes(style.visibility))return false;
   }
   if(ancestor)return false;
  }
  const rect=node.getBoundingClientRect();
  return rect.width>0&&rect.height>0;
 };
 const statusElement=(node,deadline,{corroboratedParagraph=false}={})=>{
  const role=(node.getAttribute('role')||'').slice(0,32).trim().toLowerCase();
  const live=(node.getAttribute('aria-live')||'').slice(0,16).trim().toLowerCase();
  if(!(corroboratedParagraph&&node.localName==='p')&&!['h1','h2'].includes(node.localName)&&!['status','alert'].includes(role)&&!['polite','assertive'].includes(live))return null;
  const declaredSurface=['status','alert'].includes(role)||['polite','assertive'].includes(live);
  if(!node.closest('main,body')||node.closest('blockquote,q,pre,code')||(!declaredSurface&&node.closest('article'))||!visible(node))return null;
  let text='',count=0,n=node.firstChild;
  while(n){
   if(count++>=32||performance.now()>=deadline)return null;
   const skip=n.nodeType===1&&(['script','style','template','noscript'].includes(n.localName)||n.hasAttribute('hidden')||
    n.checkVisibility?.({opacityProperty:true,visibilityProperty:true})===false&&getComputedStyle(n).display!=='contents');
   if(n.nodeType===3){
    if(n.length>256-text.length)return null;
    text+=n.nodeValue||'';
   }
   if(!skip&&n.firstChild){n=n.firstChild;continue;}
   while(n!==node&&!n.nextSibling)n=n.parentNode;
   n=n===node?null:n.nextSibling;
  }
  const declaredStatus=phrase('status',text);
  if(declaredStatus)return declaredStatus;
  const instruction=['h1','h2'].includes(node.localName)?phrase('control',text):null;
  return instruction?{language:instruction,kind:'heading-instruction'}:null;
 };
 return {phrase,frame,endpoint,route,visible,statusElement};
}
