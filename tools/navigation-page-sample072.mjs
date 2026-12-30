import {verificationSignals107} from './verification-signals107.mjs';

// One bounded main-document sample. Only booleans/counts cross the boundary.
export function sampleNavigationPage072(input,verification=verificationSignals107()) {
 const {domView}=verification;
 const {goal,shadowPath=[]}=typeof input==='string'||input==null?{goal:input}:input;
 const source=()=>({url:location.href,document:String(performance.timeOrigin)});
 const before=source();
 const root=document.body||document.documentElement;
 const rendered=el=>{
  const rect=domView(el).getBoundingClientRect();
  return rect.width>0&&rect.height>0&&domView(el).checkVisibility?.({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true})!==false;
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
    if(hosts.length!==1||!domView(hosts[0]).shadowRoot){
     task={state:'context-unavailable',count:0,countComplete:false,
      reason:hosts.length>1?'host-ambiguous':hosts.length===0?'host-not-observed':'open-root-not-observed',hostDepth:index};
     break;
    }
    context=domView(hosts[0]).shadowRoot;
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
 const titleLanguage=verification.phrase('title',document.title);
 const verificationRoute=verification.route(before.url);
 const verificationProviders=new Set();
 let node=root,visited=0,length=0,visibleText='',warningControl=false,passwordInputs=0,frameElements=0,verificationLanguage=null;
 while(node&&visited<1500&&performance.now()<budget){
  ++visited;
  if(domView(node).nodeType===3){
   length+=Math.min(node.length,4096);
   if(visibleText.length<2048&&domView(node).parentElement&&rendered(domView(node).parentElement))visibleText+=' '+node.substringData(0,2048-visibleText.length);
  }else{
   if(domView(node).matches('input[type="password"]'))passwordInputs=1;
   if(domView(node).matches('frame,iframe')){
    frameElements=1;
    const signature=verification.frame(node,before.url);
    if(signature&&signature.surface!=='background'&&verification.visible(node))verificationProviders.add(signature.provider);
   }
   if(!verificationLanguage)verificationLanguage=verification.statusElement(node,budget);
   if(domView(node).matches('button,a,[role="button"]')&&rendered(node)){
    const label=(domView(node).getAttribute('aria-label')??(domView(node).childElementCount===0&&domView(node).firstChild?.nodeType===3?domView(node).firstChild.substringData(0,100):'')).trim();
    if(/^(back to safety|go back to safety|zpátky do bezpečí|zpet do bezpeci|zpět do bezpečí)$/i.test(label))warningControl=true;
   }
  }
  node=walker.nextNode();
 }
 const text=visibleText.replace(/\s+/g,' ');
 let status=null;
 try{
  const entry=performance.getEntriesByType('navigation')[0];
  const comparable=url=>{const u=new URL(url);u.hash='';return u.href;};
  if(entry&&comparable(entry.name)===comparable(before.url)&&Number.isInteger(entry.responseStatus)&&entry.responseStatus>=100&&entry.responseStatus<=599)status=entry.responseStatus;
 }catch{}
 const checkingPage=!!verificationLanguage&&!!(titleLanguage||verificationRoute||verificationProviders.size||status>=400);
 const certificateWarning=/certifikát|certificate|NET::ERR_CERT/i.test(text);
 return {before,after:source(),document:before.document,passwordInputs,frameElements,bodyTextLength:length,
  textSampleComplete:!node,frameset:document.body?.tagName==='FRAMESET',status,
  clientWarning:warningControl&&certificateWarning,widget:verificationProviders.size>0,verificationProviders:[...verificationProviders],
  verificationPageHint:checkingPage,...(checkingPage?{verificationLanguage}:{}),
  goal:task};
}
