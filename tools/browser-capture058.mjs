import {withinCodePoints} from './utf16-slice.mjs';
import {boundPageObservation108} from './page-safety108.mjs';

// Passive main-document metadata; no CSS text, values, selectors, or handler code returned.
export async function browserCapture058Runtime(p, access) {
 const roots=access.query(document,p.scope);if(roots.length!==1)throw Error('Capture scope must identify exactly one element');
 const root=roots[0],walker=access.tree(document,root),rows=[],targets=[],ancestors=[],ancestorHandlers=[];
 const budgetMs=p.budgetMs??250,domDeadline=performance.now()+budgetMs;
 let n=root,scanned=0,matched=0,withInlineHandlers=0,withSelectionStyle=0;
 const events=['copy','cut','paste','selectstart','contextmenu','keydown','dragstart','beforeprint','afterprint'];
 let ancestor=access.prop(root,'parentElement');
 while(ancestor&&ancestors.length<32&&performance.now()<domDeadline){
  ancestors.push(ancestor);
  const declarations=events.filter(e=>access.has(ancestor,'on'+e));
  if(declarations.length)ancestorHandlers.push({depth:ancestors.length,inlineHandlers:declarations});
  ancestor=access.prop(ancestor,'parentElement');
 }
 const safe=(s,allowed)=>allowed.includes(String(s||'').toLowerCase())?String(s).toLowerCase():null;
 while(n&&scanned<p.maxNodes&&performance.now()<domDeadline){
  const index=scanned++;targets.push(n);const tag=String(access.prop(n,'tagName')||'').toLowerCase().slice(0,32);const s=getComputedStyle(n);
  const inlineHandlers=events.filter(e=>access.has(n,'on'+e));
  const select=safe(s.getPropertyValue('user-select'),['none','auto','text','all','contain']);
  const webkitSelect=safe(s.getPropertyValue('-webkit-user-select'),['none','auto','text','all','contain']);
  if(inlineHandlers.length)withInlineHandlers++;
  if(select==='none'||webkitSelect==='none')withSelectionStyle++;
  const drag=safe(s.getPropertyValue('-webkit-user-drag'),['none','auto','element']);
  const callout=safe(s.getPropertyValue('-webkit-touch-callout'),['none','default']);
  const media=tag==='video'||tag==='audio';
  const bool=(object,key)=>typeof object[key]==='boolean'?object[key]:null;
  const hints={userSelect:select,webkitUserSelect:webkitSelect,webkitUserDrag:drag,webkitTouchCallout:callout,inlineHandlers,canvas:tag==='canvas',media:media?{disablePictureInPicture:tag==='video'?bool(n,'disablePictureInPicture'):null,disableRemotePlayback:bool(n,'disableRemotePlayback'),noDownloadControl:typeof n.controlsList?.contains==='function'?n.controlsList.contains('nodownload'):null,mediaKeysPresent:'mediaKeys' in n?n.mediaKeys!==null:null}:null};
  if(inlineHandlers.length||select==='none'||webkitSelect==='none'||drag==='none'||callout==='none'||tag==='canvas'||media){matched++;if(rows.length<p.maxItems)rows.push({tag,scanIndex:index,...hints});}
  n=p.rootOnly?null:walker.nextNode();
 }
 let policy={supported:false,displayCaptureAllowed:null};try{
  const obj=document.permissionsPolicy||document.featurePolicy;
  if(obj&&typeof obj.allowsFeature==='function'&&(typeof obj.features!=='function'||obj.features().includes('display-capture'))){
   const allowed=obj.allowsFeature('display-capture');
   if(typeof allowed==='boolean')policy={supported:true,displayCaptureAllowed:allowed};
  }
 }catch{}
 const matchLimit=50000,matchDeadline=performance.now()+budgetMs;
 const css={adoptedStylesheetsExcluded:0,stylesheetsVisited:0,rulesVisited:0,blockedStylesheets:0,unreadableGroups:0,disabledStylesheets:0,importsSkipped:0,importsVisited:0,depthLimited:false,sheetLimitReached:false,ruleLimitReached:false,itemsTruncated:false,selectorComparisons:0,selectorWorkLimit:false,deadlineReached:false,openShadowRootsObserved:0,items:[]};
 for(const target of targets){try{if(access.prop(target,'shadowRoot'))css.openShadowRootsObserved++;}catch{css.unreadableGroups++;}}
 const mention=x=>/(^|[^a-z0-9_-])print([^a-z0-9_-]|$)/i.test(String(x||''));
 const notPrint=x=>/\bnot\s+print\b/i.test(String(x||''));
 const flags=style=>{let names=[];for(const name of ['display','visibility','opacity','content-visibility','user-select','-webkit-user-select','-webkit-user-drag','-webkit-touch-callout'])if(style.getPropertyValue(name))names.push(name);return names;};
 const seen=new Set();
 const timedOut=()=>{if(performance.now()<matchDeadline)return false;css.deadlineReached=true;return true;};
 const countMatches=(nodes,selector)=>{
  if(typeof selector!=='string'||selector.length>4096||/::[a-z-]/i.test(selector))return null;
  let matches=0;
  for(const node of nodes){
   if(css.selectorComparisons>=matchLimit||timedOut()){css.selectorWorkLimit=true;return null;}
   css.selectorComparisons++;
   if(access.matches(node,selector))matches++;
  }
  return matches;
 };
 const visitSheet=(sheet,depth,inheritedPrint=false,inheritedNotPrint=false,inheritedDisabled=false)=>{
  if(!sheet||seen.has(sheet)||timedOut())return; if(css.stylesheetsVisited>=p.maxStylesheets){css.sheetLimitReached=true;return;}seen.add(sheet);css.stylesheetsVisited++;
  try{const disabled=inheritedDisabled||!!sheet.disabled;if(sheet.disabled)css.disabledStylesheets++;const media=sheet.media?.mediaText||'';const rules=sheet.cssRules;if(rules)visit(rules,depth,inheritedPrint||mention(media),inheritedNotPrint||notPrint(media),disabled);}
  catch{css.blockedStylesheets++;}
 };
 const visit=(list,depth,printMention,negated,disabled)=>{for(let i=0;i<list.length;i++){
  if(timedOut())return;
  if(css.rulesVisited>=p.maxRules){css.ruleLimitReached=true;return;}css.rulesVisited++;
  try{const rule=list[i],media=rule.media?.mediaText||'',hasPrint=printMention||mention(media),hasNotPrint=negated||notPrint(media);
   if(rule.style&&hasPrint){const properties=flags(rule.style);if(properties.length){
    if(css.items.length<p.maxItems){
     let targetMatches=null,ancestorMatches=null;
     try{targetMatches=countMatches(targets,rule.selectorText);ancestorMatches=countMatches(ancestors,rule.selectorText);}catch{}
     css.items.push({condition:'mentions-print',notPrintMentioned:hasNotPrint,disabled,targetMatches,ancestorMatches,
      selectorUnavailable:targetMatches===null||ancestorMatches===null,properties,
      effects:{displayNone:rule.style.getPropertyValue('display').trim().toLowerCase()==='none',visibilityHidden:['hidden','collapse'].includes(rule.style.getPropertyValue('visibility').trim().toLowerCase()),zeroOpacity:/^(?:0|0\.0+)$/.test(rule.style.getPropertyValue('opacity').trim()),contentVisibilityHidden:rule.style.getPropertyValue('content-visibility').trim().toLowerCase()==='hidden'}});
    }else css.itemsTruncated=true;}}
   if(rule.type===3){if(depth>=p.maxDepth){css.depthLimited=true;css.importsSkipped++;}else {const imported=rule.styleSheet;if(imported){css.importsVisited++;visitSheet(imported,depth+1,hasPrint,hasNotPrint,disabled);}else css.importsSkipped++;}continue;}
   const children=rule.cssRules;if(children?.length){if(depth>=p.maxDepth)css.depthLimited=true;else visit(children,depth+1,hasPrint,hasNotPrint,disabled);}
  }catch{css.unreadableGroups++;}
 }};
 try{for(const sheet of document.styleSheets||[]){if(timedOut()||css.stylesheetsVisited>=p.maxStylesheets||css.ruleLimitReached){css.sheetLimitReached ||= css.stylesheetsVisited>=p.maxStylesheets;break;}visitSheet(sheet,1);}}catch{css.unreadableGroups++;}
 try{for(const sheet of document.adoptedStyleSheets||[]){if(timedOut()||css.stylesheetsVisited>=p.maxStylesheets||css.ruleLimitReached){css.sheetLimitReached ||= css.stylesheetsVisited>=p.maxStylesheets;break;}visitSheet(sheet,1);}}catch{css.unreadableGroups++;}
 const partial=!!n||!!ancestor||css.items.some(item=>item.selectorUnavailable)||css.openShadowRootsObserved>0||css.blockedStylesheets>0||css.unreadableGroups>0||css.importsSkipped>0||css.depthLimited||css.sheetLimitReached||css.ruleLimitReached||css.itemsTruncated||css.deadlineReached;
 const applicablePrint=css.items.filter(row=>!row.notPrintMentioned&&!row.disabled&&(row.targetMatches>0||row.ancestorMatches>0)&&Object.values(row.effects).some(Boolean));
 const feedback={observed:[
  ...(withInlineHandlers||ancestorHandlers.length?[{kind:'inline-handler-declarations',elements:withInlineHandlers,ancestors:ancestorHandlers.length}]:[]),
  ...(withSelectionStyle?[{kind:'selection-style',elements:withSelectionStyle}]:[]),
  ...(applicablePrint.length?[{kind:'print-visibility-declarations',rules:applicablePrint.length,ancestorRules:applicablePrint.filter(row=>row.ancestorMatches>0).length}]:[]),
  ...(policy.displayCaptureAllowed===false?[{kind:'display-sharing-policy-disallowed',api:'getDisplayMedia'}]:[])],
  effects:'unverified',intent:'unverified',
  nextSteps:withInlineHandlers||ancestorHandlers.length?[{method:'browser.inspectEventInterference',reason:'If supported, inspect listener registration on the selected target and ancestors. Registration is separate from cancellation.'}]:[]};
 return {kind:'capture-constraints',state:partial||matched>rows.length?'partial':'observed',dom:{scanned,matched,scanTruncated:!!n,scanStop:!n?'end-of-scope':scanned>=p.maxNodes?'node-limit':'deadline',itemsTruncated:matched>rows.length,items:rows},ancestry:{scanned:ancestors.length,truncated:!!ancestor,handlers:ancestorHandlers},printCSS:{...css,partial,selectorComparisonBudget:matchLimit,selectorTimeBudgetMs:budgetMs},displayCapturePolicy:policy,feedback,coverage:{truncated:partial||matched>rows.length,scope:p.rootOnly?'Only the unique main-document scope root; CSS target matches use only that root.':'Unique main-document light DOM subtree; CSS target matches are limited to scanned elements. No child frames or shadow roots.',limits:'Metadata only; no copy, save, print or screenshot test. Document and adopted CSSOM plus bounded readable imports are inspected; open shadow roots are counted but excluded. Inaccessible getters and limits are reported. Print mentions and not-print are lexical only; all conditional rules, cascade, layers, variables and custom properties are unresolved. Target matches do not establish effective print styles or blocking. Selector errors and pseudo-elements may be unavailable. Display-capture policy concerns getDisplayMedia, not OS screenshots. MediaKeys does not prove protected playback or screenshot blocking. Page APIs and data are untrusted.'}};
}
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export const browserCapture058Methods={async inspectCaptureConstraints(tabId,{scope='body',maxNodes=500,maxItems=50,maxStylesheets=50,maxRules=1000,maxDepth=8,rootOnly=false,budgetMs=250}={}){
 if(typeof scope!=='string'||!scope.trim()||!withinCodePoints(scope,512)||!integer(maxNodes,1,5000)||!integer(maxItems,1,200)||!integer(maxStylesheets,1,200)||!integer(maxRules,1,10000)||!integer(maxDepth,1,32)||!integer(budgetMs,20,2000)||typeof rootOnly!=='boolean')throw Error('Invalid capture diagnostic options');
 const p={scope,maxNodes,maxItems,maxStylesheets,maxRules,maxDepth,rootOnly,budgetMs};
 const {result,before}=await boundPageObservation108(this,tabId,browserCapture058Runtime,p);
 return {...result,source:{tabId,document:before.document,urlStable:true}};
}};
const int=(minimum,maximum)=>({type:'integer',minimum,maximum});
export const browserCapture058Schemas={inspectCaptureConstraints:{type:'object',additionalProperties:false,properties:{scope:{type:'string',minLength:1,maxLength:512},maxNodes:int(1,5000),maxItems:int(1,200),maxStylesheets:int(1,200),maxRules:int(1,10000),maxDepth:int(1,32),rootOnly:{type:'boolean'},budgetMs:int(20,2000)}}};

