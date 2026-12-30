import {domReader} from './dom-native057.mjs';
// This function is serialized into the target's main frame. Keep it self-contained.
export function extractionRuntime(request,domView=domReader()) {
 const monotonic=typeof performance.now==='function';
 const clock=monotonic?()=>performance.now():()=>Date.now();
 const started=clock(), deadline=started+request.maxMs;
 const state={visited:0, chars:0, reason:null};
 let itemReason=null,fieldTruncated=false;
 const markLocal=reason=>{itemReason??=reason;};
 // Track serialized string content separately from the final envelope and row checks.
 let stringBytes=0;
 const encoder=new TextEncoder();
 const bytes=x=>encoder.encode(JSON.stringify(x)).length;
 const clip=(s,n)=>{s=String(s??'');if(s.length<=n)return s;let end=Math.max(0,n);if(end&&/[\uD800-\uDBFF]/.test(s[end-1])&&/[\uDC00-\uDFFF]/.test(s[end]||''))end--;return s.slice(0,end);};
 const clipBytes=(value,budget)=>{
  let lo=0,hi=value.length;
  while(lo<hi){
   const mid=Math.ceil((lo+hi)/2);
   if(bytes(clip(value,mid))-2<=budget)lo=mid;else hi=mid-1;
  }
  return clip(value,lo);
 };
 const bounded=(s,limit)=>{
  const available=request.maxChars-state.chars,raw=String(s??'');
  let value=clip(raw,Math.min(limit,available)),cost=bytes(value)-2;
  const budget=Math.max(0,request.maxBytes-768-stringBytes);
  if(cost>budget){
   value=clipBytes(value,budget);cost=bytes(value)-2;state.reason??='maxBytes';
  }
  stringBytes+=cost;state.chars+=value.length;
  if(value.length<raw.length){
   fieldTruncated=true;
   if(limit<available)markLocal('maxFieldChars');else state.reason??='maxChars';
  }
  return value;
 };
 const tick=()=>{if(state.reason)return false;if(state.visited>=request.maxVisited){state.reason='maxVisited';return false;}if(clock()>=deadline){state.reason='maxMs';return false;}state.visited++;return true;};
 const next=(n,root)=>{if(domView(n).firstChild)return domView(n).firstChild;while(n&&n!==root&&!domView(n).nextSibling)n=domView(n).parentNode;return n&&n!==root?domView(n).nextSibling:null;};
 const scan=(root,fn)=>{let n=root;while(n&&tick()){const action=fn(n);if(action==='stop')return false;const skip=action===false;if(skip){while(n&&n!==root&&!domView(n).nextSibling)n=domView(n).parentNode;n=n&&n!==root?domView(n).nextSibling:null;}else n=next(n,root);}return !n;};
 const attrs=(el,name)=>domView(el).getAttribute(name)||'';
 const plain=(root,owner,allowRootScript=false)=>{
  let out='';
  const complete=scan(root,n=>{
   if(domView(n).nodeType===1&&n!==root&&domView(n).tagName==='TABLE'&&domView(owner)?.tagName==='TR')return false;
   if(domView(n).nodeType===1&&!(allowRootScript&&n===root)&&/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(domView(n).tagName))return false;
   if(domView(n).nodeType===3){
    const value=bounded(domView(n).nodeValue,Math.max(0,(request.maxFieldChars??4096)-out.length));
    out+=value;
    if(value.length<(domView(n).nodeValue||'').length)return 'stop';
   }
  });
  // A node or time budget may stop the walk between two complete text nodes.
  if(!complete)fieldTruncated=true;
  return out;
 };
 const visible=element=>{
  if(typeof domView(element).checkVisibility==='function')return domView(element).checkVisibility({checkOpacity:true,checkVisibilityCSS:true,opacityProperty:true,visibilityProperty:true});
  if(typeof domView(element).getClientRects!=='function'||typeof getComputedStyle!=='function')return null;
  if(!domView(element).getClientRects().length)return false;
  for(let n=element;n&&domView(n).nodeType===1;n=domView(n).parentElement){
   if(!tick())return null;
   const style=getComputedStyle(n);
   if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||Number(style.opacity)===0||style.contentVisibility==='hidden')return false;
  }
  return true;
 };
 const field=(row,f)=>{let found=null;scan(row,n=>{if(domView(n).nodeType!==1)return;if(n!==row&&domView(n).tagName==='TABLE'&&domView(row).tagName==='TR')return false;if(!found&&(!f.selector?n===row:domView(n).matches(f.selector))){found=n;return 'stop';}});if(!found)return null;if(f.kind==='visible')return visible(found);if(f.kind==='text')return plain(found,row);if(f.kind==='value')return /^(INPUT|TEXTAREA|SELECT|OPTION)$/.test(domView(found).tagName)?bounded(domView(found).value,request.maxFieldChars??4096):null;const raw=domView(found).getAttribute(f.kind==='href'?'href':f.kind==='datetime'?'datetime':f.attribute);return raw===null?null:bounded(raw,request.maxFieldChars??4096);};
 const visibleState=selector=>{
  let matches=0,active=false,unresolved=false,exhausted;
  try{
   exhausted=scan(document.documentElement,node=>{
    if(domView(node).nodeType!==1||!domView(node).matches(selector))return;
    matches++;
    const shown=visible(node);
    if(shown===null)unresolved=true;
    if(shown===true){active=true;return 'stop';}
   });
  }catch{return {error:'invalid_state_selector',matches};}
  if(!active&&(unresolved||!exhausted))return {error:state.reason??'visibility_unavailable',matches,matchesExact:false};
  return {active,matches,matchesExact:exhausted};
 };
 const extract=recipe=>{const rows=[];let root;try{scan(document.documentElement,n=>{if(domView(n).nodeType===1&&domView(n).matches(recipe.scope||'html')){root=n;return 'stop';}});}catch(e){return {error:'invalid_scope_selector'};}if(!root)return {error:state.reason?'scope_unresolved':'scope_not_found',rows,coverage:{visited:state.visited,returned:0,total:null,truncated:!!state.reason,endReason:state.reason||'scope_not_found'}};
 let nested=false, exhausted=false;try{exhausted=scan(root,n=>{if(domView(n).nodeType!==1)return;if(domView(n).tagName==='TABLE'&&n!==root&&domView(domView(n).parentElement)?.closest('table')){nested=true;return false;}if(!domView(n).matches(recipe.rowSelector))return;if(rows.length>=recipe.maxRows){markLocal('maxRows');return 'stop';}const data={},truncatedFields=[];let keyComplete=true;for(const [key,spec] of Object.entries(recipe.fields)){if(state.reason)break;fieldTruncated=false;data[key]=field(n,spec);if(fieldTruncated){truncatedFields.push(key);if(key===recipe.stableKey)keyComplete=false;}}if(truncatedFields.length)data._truncatedFields=truncatedFields;if(recipe.stableKey)data._key=keyComplete?data[recipe.stableKey]??null:null;if(bytes({rows:[...rows,data]})>request.maxBytes-512){state.reason='maxBytes';return false;}rows.push(data);});}catch(e){return {error:'invalid_selector',rows:[],coverage:{visited:state.visited,returned:0,total:null,truncated:true,endReason:'invalid_selector'}};}
 return {rows,coverage:{visited:state.visited,returned:rows.length,total:null,truncated:!!(state.reason||itemReason),endReason:state.reason||itemReason||'end',exhausted,omissions:['child frames','shadow roots','unrendered or virtualized records'],nestedTablesSkipped:nested,virtualizedMayBePartial:true,textPolicy:'DOM text includes hidden content; not a rendered or visibility-filtered view',mayContainSensitiveData:true,visibilityPolicy:'CSS and box visibility only; viewport intersection and occlusion are not checked'}};};
 const matchingRelTokens=(rel,allowed)=>{
  const prefix=rel.slice(0,512);
  const tokens=prefix.split(/[\t\n\f\r ]+/);
  if(rel.length>prefix.length){
   markLocal('maxRelChars');
   // Neither a partial word nor a delimiter from another Unicode class can end a token.
   if(!/[\t\n\f\r ]/.test(rel[prefix.length]))tokens.pop();
  }
  return [...new Set(tokens.map(token=>token.replace(/[A-Z]/g,c=>c.toLowerCase())).filter(token=>allowed.includes(token)))];
 };
 const discover=()=>{const candidates=[];let exhausted=scan(document.documentElement,n=>{if(domView(n).nodeType!==1)return;const tag=domView(n).tagName;let kind=null,value='',evidence='',alreadyBounded=false,linkSignals;
 if(tag==='LINK'||tag==='A'){
  const anchor=tag==='A',href=attrs(n,'href');
  const relTokens=matchingRelTokens(attrs(n,'rel'),anchor?['prev','next','alternate','search']:['canonical','alternate','prev','next','manifest','search']);
  const classificationLimit=16384;
  const urlHintState=href.length>classificationLimit?'unexamined-url-length':'examined';
  if(urlHintState==='unexamined-url-length')markLocal('maxUrlHintChars');
  let inferredLink=false;
  if(href.trim()&&urlHintState==='examined'){
   const explicitPath=!/^[?#]/.test(href.trimStart());
   try{
    const resolved=new URL(href,n.baseURI??document.baseURI);
    inferredLink=explicitPath&&/\.(csv|json|xml|pdf|zip)$/i.test(resolved.pathname)||/iiif|manifest|wms|wmts/i.test(href);
   }catch{
    // A relative URL can lack a usable base. Only the full lexical path can end in a suffix.
    inferredLink=/\.(csv|json|xml|pdf|zip)$/i.test(href.split(/[?#]/,1)[0])||/iiif|manifest|wms|wmts/i.test(href);
   }
  }
  const urlHint=anchor&&inferredLink;
  const download=anchor&&typeof domView(n).hasAttribute==='function'&&domView(n).hasAttribute('download');
  if(relTokens.length||urlHint||download){
   kind=anchor?'link-candidate':'link';value=href;
   evidence=relTokens.length?tag.toLowerCase()+'[rel~="'+relTokens[0]+'" i]':download?'a[download]':'a[href]';
   const hints={};
   for(const name of ['type','hreflang','media','title']){
    const hint=attrs(n,name);
    if(hint)hints[name]=bounded(hint,256);
   }
   if(download)hints.download=bounded(attrs(n,'download'),256);
   linkSignals={relTokens,urlHint,inferred:inferredLink||urlHintState==='examined'&&/map/i.test(href),...(urlHintState==='unexamined-url-length'?{urlHintState}:{}),...(Object.keys(hints).length?{linkHints:hints}:{})};
  }
 }
 else if(tag==='META'){const name=attrs(n,'name')||attrs(n,'property');if(name){kind='meta';value=attrs(n,'content');evidence='meta['+clip(name,100)+']';}}
 else if(tag==='SCRIPT'&&clip(attrs(n,'type'),128).toLowerCase()==='application/ld+json'){kind='json-ld-data';value=plain(n,null,true);alreadyBounded=true;evidence='script[type="application/ld+json"]';}
 else if(tag==='IMG'&&(attrs(n,'srcset')||n.currentSrc)){kind='image';value=clip(n.currentSrc||'',2048)+' '+clip(attrs(n,'srcset'),2048);evidence='img[currentSrc/srcset]';}
 if(kind&&candidates.length<request.maxRows){if(!alreadyBounded)value=bounded(value,2048);const inferred=linkSignals?.inferred??/iiif|manifest|wms|wmts|map|\.(csv|json|xml|pdf|zip)(?:[?#]|$)/i.test(value);const candidate={kind,value,evidence,inferred,...linkSignals,...(kind==='image'?{url:clip(n.currentSrc||'',2048)}:{})};if(bytes({candidates:[...candidates,candidate]})>request.maxBytes-512){state.reason='maxBytes';return false;}candidates.push(candidate);}else if(kind){markLocal('maxRows');return 'stop';}});return {candidates,coverage:{visited:state.visited,returned:candidates.length,total:null,truncated:!!(state.reason||itemReason),endReason:state.reason||itemReason||'end',exhausted,omissions:['child frames','shadow roots','unloaded resources','unseen application state'],interpretation:'Candidates are observed DOM data; inferred labels are not verified endpoints. No requests or clicks.',mayContainSensitiveData:true}};};
 const reader=options=>{const mode=options.scopeMode??'native';const scopeCoverage={scopeMethod:mode,scopeSelection:'first match; uniqueness not checked',scopeDOM:'main document only; no shadow roots or child frames',scopeCost:mode==='native'?'Native querySelector CPU cannot be interrupted by the collection budget; elapsed time is checked before collection.':'Bounded scan shares collection node and time budgets.'};let root;try{if(mode==='native')root=document.querySelector(options.scope||'body');else if(mode==='bounded-scan')scan(document.documentElement,n=>{if(domView(n).nodeType===1&&domView(n).matches(options.scope||'body')){root=n;return 'stop';}});else return {error:'invalid_scope_mode'};}catch{return {error:'invalid_scope_selector',coverage:scopeCoverage};}if(clock()>=deadline)state.reason=state.reason||'maxMs';if(state.reason)return {error:'scope_unresolved',coverage:{...scopeCoverage,visited:state.visited,total:null,truncated:true,endReason:state.reason}};if(!root)return {error:'scope_not_found',coverage:{...scopeCoverage,visited:state.visited,total:null,truncated:false,endReason:'scope_not_found'}};
 let text='';const exhausted=scan(root,n=>{if(domView(n).nodeType===1&&/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|NAV)$/.test(domView(n).tagName))return false;if(domView(n).nodeType===3){const value=bounded(domView(n).nodeValue,Math.max(0,(request.maxFieldChars??4096)-text.length));text+=value;if(value.length<(domView(n).nodeValue||'').length)return 'stop';}});return {text,coverage:{...scopeCoverage,visited:state.visited,total:null,truncated:!!(state.reason||itemReason),endReason:state.reason||itemReason||'end',exhausted,omissions:['child frames','shadow roots','script, style, template and nav elements','unrendered or virtualized records'],textPolicy:'Derived DOM text includes hidden content; no rendered-layout reconstruction',mayContainSensitiveData:true}};};
 const identity=String(performance.timeOrigin);const results=[];
 const itemStatuses=request.items.map((item,index)=>({index,...(domView(item).id===undefined?{}:{id:domView(item).id}),status:'not_run',reason:'maxBytes'}));
 for(let index=0;index<request.items.length;index++){
  const item=request.items[index], status=itemStatuses[index];
  if(state.reason){status.reason=state.reason;continue;}
  itemReason=null;
  const beforeChars=state.chars,beforeStringBytes=stringBytes;
  let result;try{result=domView(item).type==='extract'?extract(item.recipe):domView(item).type==='visible-state'?visibleState(item.selector):domView(item).type==='reader'?reader(item.options):discover();}catch(e){result={error:'collection_error',message:clip(e?.message||String(e),200)};}
  const entry={type:domView(item).type,result};
  status.status=result.error?'error':state.reason||itemReason?'partial':'completed';
  if(status.status==='partial')status.reason=state.reason||itemReason;else delete status.reason;
  status.resultIndex=results.length;
  const candidate={identity,identityAfter:identity,results:[...results,entry],itemStatuses,coverage:{visited:state.visited,chars:state.chars,truncated:true,endReason:'document_changed',atomic:false,returned:results.length+1,requested:request.items.length,encodedBytes:262144}};
  // The reader can keep a useful prefix when coverage and sibling results use the remaining budget.
  if(domView(item).type==='reader'&&typeof result.text==='string'&&bytes(candidate)+64>request.maxBytes){
   const original=result.text;
   result.text='';state.reason='maxBytes';status.status='partial';status.reason=state.reason;
   Object.assign(result.coverage,{truncated:true,endReason:state.reason,exhausted:false});
   const remaining=Math.max(0,request.maxBytes-bytes(candidate)-64);
   result.text=clipBytes(original,remaining);
   state.chars-=original.length-result.text.length;
   if(!result.text && original.length)status.minimumTextBytes=bytes(candidate)+bytes(String.fromCodePoint(original.codePointAt(0)))-2;
  }
  const records=result.rows??result.candidates;
  if(Array.isArray(records)&&records.length&&(state.reason==='maxBytes'||bytes(candidate)>request.maxBytes)){
   status.status='partial';status.reason='maxBytes';
   Object.assign(result.coverage,{truncated:true,endReason:'maxBytes',exhausted:false});
   // Bound the selection using the final reply shape, including other batch results.
   const original=records.slice();
   let lo=0,hi=records.length;
   while(lo<hi){
    const mid=Math.ceil((lo+hi)/2);
    records.length=0;records.push(...original.slice(0,mid));
    result.coverage.returned=mid;
    if(bytes(candidate)+64<=request.maxBytes)lo=mid;else hi=mid-1;
   }
   records.length=0;records.push(...original.slice(0,lo));
   result.coverage.returned=lo;
   const strings=result.rows
    ? records.flatMap(row=>Object.entries(row).filter(([key,value])=>key!=='_key'&&typeof value==='string').map(([,value])=>value))
    : records.map(row=>domView(row).value).filter(value=>typeof value==='string');
   state.chars=beforeChars+strings.reduce((total,value)=>total+value.length,0);
   stringBytes=beforeStringBytes+strings.reduce((total,value)=>total+bytes(value)-2,0);
   if(lo<original.length)state.reason=null;
  }
  if(bytes(candidate)>request.maxBytes){
   delete status.resultIndex;delete status.minimumTextBytes;
   status.status='omitted';status.reason='maxBytes';
   state.chars=beforeChars;stringBytes=beforeStringBytes;state.reason='maxBytes';continue;
  }
  results.push(entry);
 }
 const localPartial=itemStatuses.find(item=>item.status==='partial')?.reason;
 let out={identity,identityAfter:String(performance.timeOrigin),results,itemStatuses,coverage:{visited:state.visited,chars:state.chars,truncated:!!(state.reason||localPartial),endReason:state.reason||localPartial||'end',atomic:false,returned:results.length,requested:request.items.length,clock:monotonic?'performance.now':'Date.now fallback'}};
 if(out.identity!==out.identityAfter){out.results=[];for(const status of itemStatuses){const executed=status.resultIndex!==undefined||status.status==='omitted';delete status.resultIndex;status.status=executed?'omitted':'not_run';status.reason='document_changed';}out.coverage.returned=0;out.coverage.truncated=true;out.coverage.endReason='document_changed';}
 out.coverage.encodedBytes=0;
 const size=()=>{let prior=-1;while(prior!==out.coverage.encodedBytes){prior=out.coverage.encodedBytes;out.coverage.encodedBytes=bytes(out);}return out.coverage.encodedBytes;};
 while(size()>request.maxBytes&&out.results.length){const index=out.results.length-1;out.results.pop();const status=itemStatuses.find(s=>s.resultIndex===index);if(status){delete status.resultIndex;status.status='omitted';status.reason='maxBytes';}out.coverage.returned=out.results.length;out.coverage.truncated=true;out.coverage.endReason='maxBytes';}
 if(size()>request.maxBytes)throw new Error('maxBytes too small for batch status metadata');return out;
}
