import {inspectData066} from './data-boundary066.mjs';
import {observeRetryAfter} from './retry-after.mjs';
import {verificationControl081} from './verification-control081.mjs';
import {prefixUTF16} from './utf16-slice.mjs';

const keys=['ready','empty','error','login','challenge','loading'];
const selector=s=>typeof s==='string'&&s.length<=1024&&s.trim().length>0;
const string=(s,max)=>typeof s==='string'&&s.length<=max;
export function validateReadinessOptions084(input={}){
 inspectData066(input,{maxBytes:16384,maxNodes:1000,phase:'input'});
 if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).some(k=>!['goal','markers','maxNodes','budgetMs'].includes(k)))throw Error('Invalid readiness options');
 const {goal=null,markers={},maxNodes=3000,budgetMs=50}=input;
 if(!Number.isInteger(maxNodes)||maxNodes<1||maxNodes>20000||!Number.isInteger(budgetMs)||budgetMs<1||budgetMs>500)throw Error('Invalid readiness budget');
 if(!markers||typeof markers!=='object'||Array.isArray(markers)||Object.keys(markers).some(k=>!keys.includes(k)||!selector(markers[k])))throw Error('Invalid readiness markers');
 if(goal!==null){if(!goal||Array.isArray(goal)||typeof goal!=='object'||Object.keys(goal).some(k=>!['selector','text','attribute','value'].includes(k))||!selector(goal.selector)||goal.text!==undefined&&(!string(goal.text,4096)||!goal.text)||goal.value!==undefined&&!string(goal.value,4096))throw Error('Invalid readiness goal');
  if(goal.attribute!==undefined){const a=goal.attribute;if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!['name','value'].includes(k))||!string(a.name,128)||!/^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/.test(a.name)||!string(a.value,4096))throw Error('Invalid readiness attribute');}}
 return {goal,markers,maxNodes,budgetMs};
}

// Serialize this function with the selected element and verification label readers.
export function sampleReadiness084(p,visibleTextPredicate,verificationControl=verificationControl081,prefix=prefixUTF16){
 const identity=()=>({url:location.href,document:String(performance.timeOrigin)}),before=identity(),start=performance.now();
 const markerKeys=['ready','empty','error','login','challenge','loading'];
 const markers=Object.fromEntries(markerKeys.map(k=>[k,p.markers[k]?{matched:false,incomplete:false,count:0}:null]));
 const goal=p.goal?{matched:false,incomplete:false,count:0}:null,refresh=[],hints=[];
 let visited=0,reason='end-of-document',invalidSelector=false,refreshOmitted=0,checkingStatus=false,verificationLabelsTruncated=0;
 let navigationTiming={state:'unavailable',status:null,source:'current-document-navigation-timing',meaning:'Navigation responseStatus is unavailable; no HTTP status inferred.'};
 try{const entry=performance.getEntriesByType('navigation')[0];const status=entry?.responseStatus;if(status===0)navigationTiming={...navigationTiming,state:'zero',meaning:'Navigation responseStatus is zero; HTTP status is unavailable or undisclosed.'};else if(Number.isInteger(status)&&status>=100&&status<=599)navigationTiming={state:'observed',status,source:'current-document-navigation-timing',meaning:'Browser navigation timing reports a status for the current document; this does not prove server completion or application readiness.'};}catch{}
 const title=typeof document.title==='string'&&document.title.length<=256?document.title.trim():'';
 const checkingTitle=/^(just a moment|checking your browser|checking your browser before accessing|please wait|one moment)(?:[.…! ]*)$/i.test(title);
 let providerPath=false;try{providerPath=new URL(before.url).pathname.startsWith('/cdn-cgi/challenge-platform/');}catch{}
 const shortText=root=>{let n=root.firstChild,visited=0,out='';while(n&&n!==root){if(visited++>=32)return null;if(n.nodeType===3){const value=n.nodeValue||'';if(value.length>256-out.length)return null;out+=value;}if(n.firstChild){n=n.firstChild;continue;}while(n&&n!==root&&!n.nextSibling)n=n.parentNode;n=n===root?null:n?.nextSibling;}return out.replace(/\s+/g,' ').trim();};
 const walker=document.documentElement?document.createTreeWalker(document.documentElement,NodeFilter.SHOW_ELEMENT):null;
 let node=document.documentElement;
 while(node){
  if(visited>=p.maxNodes){reason='maxNodes';break;}if(performance.now()-start>=p.budgetMs){reason='budgetMs';break;}
  visited++;
  try{
   if(goal&&node.matches(p.goal.selector)){
    goal.count++;if(goal.count===1){const result=visibleTextPredicate(node,{...p.goal,source:before});goal.matched=result.matched;goal.incomplete=result.incomplete===true;}else {goal.matched=null;goal.incomplete=true;}
   }
   for(const k of markerKeys)if(markers[k]&&node.matches(p.markers[k])){const m=markers[k];m.count++;if(m.count<=20){const v=visibleTextPredicate(node);if(v.visible)m.matched=true;if(v.incomplete)m.incomplete=true;}else m.incomplete=true;}
  }catch{invalidSelector=true;reason='selector-or-sample-error';break;}
  const tag=String(node.tagName||'').toLowerCase();
  if(tag==='meta'&&(node.getAttribute('http-equiv')||'').trim().toLowerCase()==='refresh'){if(refresh.length<16){const raw=node.getAttribute('content')||'',part=prefix(raw,512),valid=part.isWellFormed();refresh.push({content:valid?part:'',truncated:!valid||part.length<raw.length});}else refreshOmitted++;}
  if(hints.length<12&&(tag==='body'||tag==='main')&&(node.getAttribute('aria-busy')||'').trim().toLowerCase()==='true'){const v=visibleTextPredicate(node);if(v.visible)hints.push({kind:'busy-declaration',strength:'declared',source:'visible-main-or-body-aria-busy',interaction:'unresolved'});}
  if((checkingTitle||providerPath)&&(tag==='h1'||(node.getAttribute('role')||'').toLowerCase()==='status')&&node.closest?.('main,body')){const status=shortText(node);if(status&&/^(checking your browser(?: before accessing)?|checking if the site connection is secure|verifying you are human|verify you are human|performing security verification|please wait while (?:we )?(?:check|verify)[^.]*)(?:[.…! ]*)$/i.test(status)&&visibleTextPredicate(node).visible)checkingStatus=true;}
  // Candidate labels only on actual controls; prose and script presence are never gates.
  if(hints.length<12){
   const label=verificationControl(node,{deadline:start+p.budgetMs},prefix);
   if(label?.truncated)verificationLabelsTruncated++;
   if(label?.matched&&visibleTextPredicate(node).visible&&node.checkVisibility?.({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true})!==false){
    hints.push({kind:'verification-control-candidate',strength:'heuristic',source:'visible-control-label',basis:{labelSource:label.source,labelTruncated:false},interaction:'unresolved'});
   }
  }
  if(hints.length<12&&tag==='iframe'){try{const u=new URL(node.getAttribute('src')||'',before.url),h=u.hostname.toLowerCase();if(u.protocol==='https:'&&((h==='challenges.cloudflare.com'&&u.pathname.startsWith('/cdn-cgi/challenge-platform/'))||(['www.google.com','www.recaptcha.net','recaptcha.google.com'].includes(h)&&/^\/recaptcha\/(api2|enterprise)\/(anchor|bframe)(\/|$)/.test(u.pathname)))){const v=visibleTextPredicate(node);if(v.visible)hints.push({kind:'verification-frame-candidate',strength:'heuristic',source:'exact-provider-host-path',interaction:'unresolved'});}}catch{}}
  node=walker.nextNode();
 }
 if(checkingStatus&&hints.length<12)hints.push({kind:'checking-interstitial-candidate',strength:'heuristic',source:'title-status-provider-corroboration',basis:{checkingTitle,providerPath,visibleStatus:true},interaction:'unresolved'});
 const truncated=!!node;if(truncated){if(goal)goal.incomplete=true;for(const m of Object.values(markers))if(m)m.incomplete=true;}
 return {before,after:identity(),readyState:document.readyState,visibilityState:document.visibilityState,navigationTiming,goal,markers,refresh,hints,coverage:{visited,reason,truncated,invalidSelector,elapsedMs:performance.now()-start,frame:'selected document only',tree:'light DOM; selected text predicate may traverse open shadow roots',refreshLimit:16,refreshOmitted,hintLimit:12,hintsMayBeOmitted:hints.length===12||verificationLabelsTruncated>0,verificationLabelsTruncated,limits:'No frames, network events, future timers, occlusion, render completion or server state observed.'}};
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
  try{const url=new URL(value,base);if(!['http:','https:'].includes(url.protocol))return {state:'unsupported-target',...timing};target=url.href;}
  catch{return {state:'invalid-target',...timing};}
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
 const refresh=sample.refresh.map(x=>parseRefresh084(x,sample.before.url));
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
 return {state,goal,markers,conflicts:contradictions?['goal-or-ready-with-other-marker']:[],refresh,hints:sample.hints,response:responseHint,navigationTiming:sample.navigationTiming??{state:'unavailable',status:null,source:'current-document-navigation-timing',meaning:'Sensor not supplied.'},headers,coverage:sample.coverage,identity:sample.after,readyState:sample.readyState,visibilityState:sample.visibilityState,limits:['Point-in-time selected document evidence only; no generic loaded or server success conclusion.','Selectors and hints are task/local evidence; verification interaction may already be completed by user or addon.','Refresh declarations do not establish execution or earliest effective schedule. No requests or actions performed.','Missing sensors: browser navigation events, child frames, network, application model, renderer and future timers.']};
}
