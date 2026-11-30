// One bounded main-document sample. Only booleans/counts cross the boundary.
export function sampleNavigationPage072(input) {
 const {goal,shadowPath=[]}=typeof input==='string'||input==null?{goal:input}:input;
 const source=()=>({url:location.href,document:String(performance.timeOrigin)});
 const before=source();
 const root=document.body||document.documentElement;
 const rendered=el=>{
  const rect=el.getBoundingClientRect();
  return rect.width>0&&rect.height>0&&el.checkVisibility?.({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true})!==false;
 };
 let task=null;
 if(goal){
  // One document-scoped CSS query preserves :scope and root-element semantics.
  const deadline=performance.now()+40;
  try{
   let context=document;
   for(let index=0;index<shadowPath.length;index++){
    if(performance.now()>=deadline){task={state:'incomplete',count:0,reason:'goal-query-budget',countComplete:false};break;}
    const hosts=context.querySelectorAll(shadowPath[index]);
    if(hosts.length!==1||!hosts[0].shadowRoot){
     task={state:'context-unavailable',count:0,countComplete:false,
      reason:hosts.length>1?'host-ambiguous':hosts.length===0?'host-not-observed':'open-root-not-observed',hostDepth:index};
     break;
    }
    context=hosts[0].shadowRoot;
   }
   if(!task){
    const matches=context.querySelectorAll(goal);
    const count=matches.length;
    const visible=count===1&&rendered(matches[0]);
    task=performance.now()>=deadline
     ?{state:'incomplete',count,reason:'goal-query-budget',countComplete:true}
     :{state:count>1?'ambiguous':visible?'observed':'not-observed',count};
   }
  }catch(error){
   task={state:error?.name==='SyntaxError'?'invalid-selector':'incomplete',count:0,countComplete:false};
  }
 }
 const budget=performance.now()+40;
 const walker=root?document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:n=>
  n.nodeType===1&&['SCRIPT','STYLE','TEMPLATE','NOSCRIPT'].includes(n.tagName)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}):null;
 let node=root,visited=0,length=0,visibleText='',warningControl=false,widget=false,passwordInputs=0,frameElements=0;
 while(node&&visited<1500&&performance.now()<budget){
  ++visited;
  if(node.nodeType===3){
   length+=Math.min(node.length,4096);
   if(visibleText.length<2048&&node.parentElement&&rendered(node.parentElement))visibleText+=' '+node.substringData(0,2048-visibleText.length);
  }else{
   if(node.matches('input[type="password"]'))passwordInputs=1;
   if(node.matches('frame,iframe')){
    frameElements=1;
    try{
     const u=new URL(node.getAttribute('src')||'',before.url);
     if(u.protocol==='https:'&&(/^(www\.google\.com|www\.recaptcha\.net|recaptcha\.google\.com)$/.test(u.hostname)&&/^\/recaptcha\/(api2|enterprise)\/(anchor|bframe)(\/|$)/.test(u.pathname)||u.hostname==='challenges.cloudflare.com'&&u.pathname.startsWith('/cdn-cgi/challenge-platform/')||/^(newassets|assets)\.hcaptcha\.com$/.test(u.hostname)&&u.pathname.startsWith('/captcha/'))&&rendered(node))widget=true;
    }catch{}
   }
   if(node.matches('button,a,[role="button"]')&&rendered(node)){
    const label=(node.getAttribute('aria-label')??(node.childElementCount===0&&node.firstChild?.nodeType===3?node.firstChild.substringData(0,100):'')).trim();
    if(/^(back to safety|go back to safety|zpátky do bezpečí|zpet do bezpeci|zpět do bezpečí)$/i.test(label))warningControl=true;
   }
  }
  node=walker.nextNode();
 }
 const title=document.title.slice(0,256),text=visibleText.replace(/\s+/g,' ');
 let status=null;
 try{
  const entry=performance.getEntriesByType('navigation')[0];
  const comparable=url=>{const u=new URL(url);u.hash='';return u.href;};
  if(entry&&comparable(entry.name)===comparable(before.url)&&Number.isInteger(entry.responseStatus)&&entry.responseStatus>=100&&entry.responseStatus<=599)status=entry.responseStatus;
 }catch{}
 const certificateWarning=/certifikát|certificate|NET::ERR_CERT/i.test(text);
 return {before,after:source(),document:before.document,passwordInputs,frameElements,bodyTextLength:length,
  textSampleComplete:!node,frameset:document.body?.tagName==='FRAMESET',status,
  clientWarning:warningControl&&certificateWarning,widget,
  verificationPageHint:widget&&/^(just a moment|checking your browser|chvilku strpení|okamžik)[.!… ]*$/i.test(title)&&/verify|checking|ověření|ověřujeme/i.test(text),
  goal:task};
}
