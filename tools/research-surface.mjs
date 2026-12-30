// Read-only evidence for mixed public views. Route and media identities stay
// in the provider. Never submit the form, open another tab or invent a page.
import {createHash,randomUUID} from 'node:crypto';
import {verificationFactorySource107,describeAccess} from './verification-signals107.mjs';
import {scriptValue} from './script-data.mjs';
import {checkReadOptions,waitForReadInterval} from './read-contract.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {runTargetRead,passiveReadGap} from './browser-read-failure.mjs';

const css={type:'string',minLength:1,maxLength:2048,pattern:'\\S'};
const selectorMap=names=>({type:'object',additionalProperties:false,minProperties:1,
 properties:Object.fromEntries(names.map(k=>[k,css]))});
const roles=['records','suggestions','notifications','filters','category','otherCategories','mapData','mapWarning',
 'login','loading','empty','error','overlay','target','fields','heading','textLayer'];
const publicId={type:'string',pattern:'^[0-9]{1,16}$'};
export const researchSchema={
 type:'object',additionalProperties:false,
 properties:{
  selector:{...css,description:'One region in the main light DOM. Defaults to body. Data outside the region is not counted.'},
  regions:{...selectorMap(roles),description:'Separate role selectors within the region. Use the actual rows, not their inner links. Evidence is not a classification of the site.'},
  subject:{...css,description:'One text region for a bounded comparison. No text is published. A matching sample is not document identity.'},
  layouts:{...selectorMap(['primary','alternate','repeated']),required:['primary'],
   description:'Select public anchors in each layout separately. Compare addresses in source order without returning their parameters.'},
  images:{type:'object',required:['selector'],additionalProperties:false,properties:{
   selector:{...css,description:'Public img elements under the region. Narrow to the viewer where possible.'},
   publicId,publicIdParameter:{enum:['id','image','documentId','page','book','record','item']},
   decode:{type:'boolean',description:'Also try decoding complete, dimensioned images under a shared deadline. No source assignment.'},
   limit:{type:'integer',minimum:1,maximum:32}
  },description:'Optionally relate a public numeric ID to selected image declarations and dimensions. No source URLs are returned.'},
  paging:{...selectorMap(['declared','linked','current','bookPages','pdfPages','positionTotal']),
   description:'Independent selectors for a total, page links, current position, printed extent and file page count. Use a single numeric label or data-page per element. For an explicit combined label such as Page 205 / 206, use positionTotal. Conflicting or incomplete counters do not resolve a position.'},
  compareTo:{type:'string',pattern:'^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'},
  recheckAfterMs:{type:'integer',minimum:50,maximum:15000,description:'Minimum delay before a single passive second read. Preserve the first measurement.'}
 },not:{required:['compareTo','recheckAfterMs']}
};

// Serialized with explicit dependencies. DOM claims and computed geometry are
// observations. They do not prove bytes, server state or actual screen pixels.
// Analyze two layouts and a repeated column without materializing thousands
// of URL strings in the reply. Never compare a truncated prefix as complete.
async function scopedEvidence(root,p,{all,attr,visible,until}){
 const result={};
 if(p.layouts){
  const summary={},targets=new Map(),groups={},seen=new Set();
  const links=new Set();
  let overlap=false;
  for(const [name,selector] of Object.entries(p.layouts)){
   const rows=all(root,selector),sequence=[],tables=new Map();
   let invalid=0,checked=0,visibleCount=0,visibilityUnknown=0,units=0;
   for(const node of rows){
    if(checked>=10000||performance.now()>=until||units>2000000)break;
    checked++;
    if(seen.has(node))overlap=true;
    seen.add(node);
    const raw=attr(node,'href');
    if(node.localName!=='a'||!raw?.trim()||raw.length>8192){invalid++;continue;}
    units+=raw.length;
    let u;
    try{u=new URL(raw,document.baseURI);}catch{invalid++;continue;}
    if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.href.length>8192){invalid++;continue;}
    if(!targets.has(u.href))targets.set(u.href,targets.size);
    links.add(node);
    sequence.push(targets.get(u.href));
    const show=visible(node);
    if(show)visibleCount++;else if(show===null)visibilityUnknown++;
    const cell=node.closest('td,th'),table=cell?.closest('table');
    if(table){
     if(!tables.has(table))tables.set(table,{rows:new Set(),columns:new Set()});
     const coords=tables.get(table);
     coords.rows.add(cell.parentElement);
     coords.columns.add(cell.cellIndex);
    }
   }
   const complete=checked===rows.length&&invalid===0;
   const distinct=new Set(sequence);
   groups[name]={sequence,distinct,complete};
   summary[name]={matched:rows.length,checked,accepted:sequence.length,visible:visibleCount,visibilityUnknown,
    complete,invalid,distinct:distinct.size,repetitions:sequence.length-distinct.size,
    tables:tables.size,linkedRows:[...tables.values()].reduce((s,t)=>s+t.rows.size,0),
    linkedColumns:[...tables.values()].reduce((s,t)=>s+t.columns.size,0),
    maximumOccurrences:sequence.length?Math.max(...frequencies(sequence)):null,
    end:checked===rows.length?'end':checked>=10000?'link-cap':units>2000000?'data-cap':'deadline'};
  }
  function frequencies(sequence){
   const counts=new Map();
   for(const k of sequence)counts.set(k,(counts.get(k)??0)+1);
   return counts.values();
  }
  const primary=groups.primary;
  for(const [key,g] of Object.entries(groups))if(key!=='primary'){
   const eligible=g.complete&&primary.complete&&g.sequence.length>0&&primary.sequence.length>0;
   const also=[...g.distinct].filter(k=>primary.distinct.has(k)).length;
   Object.assign(summary[key],{sharedSampledTargets:also,
    sameTargets:eligible?g.distinct.size===primary.distinct.size&&also===g.distinct.size:null,
    sameTargetOrder:eligible?g.sequence.length===primary.sequence.length&&g.sequence.every((k,i)=>primary.sequence[i]===k):null});
  }
  result.layouts={groups:summary,overlap,observedOccurrences:links.size,observedDistinct:targets.size,
   complete:Object.values(groups).every(g=>g.complete),meaning:'Selected mounted links in source order. Query and fragment count. This does not establish work identity or identical file content.'};
 }
 if(p.subject){
  const nodes=all(root,p.subject);
  const subject={mounted:nodes.length,complete:false,state:nodes.length?'ambiguous':'missing'};
  if(nodes.length===1){
   subject.state='sampled';
   const parts=[];
   let current=0,steps=0;
   const walker=document.createTreeWalker(nodes[0],NodeFilter.SHOW_TEXT);
   let end='end';
   for(let node=walker.nextNode();node;node=walker.nextNode()){
    if(++steps>12000){end='node-cap';break;}
    if(performance.now()>=until){end='time-cap';break;}
    const owner=node.parentElement;
    if(!owner||Element.prototype.closest.call(owner,'script,style,template,noscript,textarea,input,select,[contenteditable=true]'))continue;
    const show=visible(owner);
    if(show===null){end='unknown-visibility';break;}
    if(!show)continue;
    const room=262144-current;
    parts.push(node.substringData(0,room));
    current+=node.length;
    if(current>262144){end='text-cap';break;}
   }
   const text=parts.join(' ').replace(/\s+/gu,' ').trim();
   const wellFormed=text.isWellFormed();
   Object.assign(subject,{units:text.length,complete:end==='end'&&wellFormed,end:wellFormed?end:'invalid-text',
    basis:'space-normalized text from visible parent boxes, UTF-16 units'});
   if(subject.complete&&globalThis.crypto?.subtle){
    try{
     const bytes=new TextEncoder().encode(text);
     result.textKey=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.');
    }catch{}
   }
  }
  result.subject=subject;
 }
 return result;
}

export async function researchSample(p,signals,extra){
 const until=performance.now()+900;
 const all=(scope,q)=>scope===document?Document.prototype.querySelectorAll.call(scope,q):Element.prototype.querySelectorAll.call(scope,q);
 const attr=(element,key)=>Element.prototype.getAttribute.call(element,key);
 const read=(proto,name,obj)=>Object.getOwnPropertyDescriptor(proto,name).get.call(obj);
 const visible=element=>{try{return signals.visible(element);}catch{return null;}};
 const finite=n=>Number.isSafeInteger(n)&&n>=0?n:null;
 const matches=all(document,p.selector??'body');
 if(matches.length!==1)return {state:matches.length?'ambiguous-region':'missing-region',regionCount:matches.length};
 const root=matches[0];
 let partial=false;
 const nav=performance.getEntriesByType('navigation')[0];
 const status=finite(nav?.responseStatus);
 const timings=performance.getEntriesByType('resource').length;
 const accessNodes=all(document,'h1,h2,[role="alert"],[role="status"],[role="heading"],[role="slider"],input[type=range],[aria-live],iframe');
 const title=typeof document.title==='string'?document.title.slice(0,257):'';
 const notice=signals.notice(title,until);
 let challenge=null,frame=null,inspected=0;
 for(const el of accessNodes){
  if(inspected>=128||performance.now()>=until){partial=true;break;}
  inspected++;
  try{
   notice.add(el);
   if(el.localName==='iframe'&&visible(el)&&signals.frame(el,document.baseURI))frame={kind:'verification-frame-candidate',source:'frame-declaration'};
   if(!challenge&&signals.statusElement(el,until))challenge={kind:'verification-text-candidate',source:'visible-status-or-heading'};
  }catch{partial=true;}
 }
 const signal={notice:notice.result(),challenge:challenge??frame,route:signals.route(location.href)?
  {kind:'verification-route-candidate',source:'document-route'}:
  signals.titleCue(title)?{kind:'verification-title-candidate',source:'document-title-only'}:null,
  partial,status:status>=100&&status<=599?status:null};
 const regions={};
 function inspect(selector,limit,visit){
  const nodes=all(root,selector);
  let shown=0,unknown=0,checked=0;
  for(let i=0;i<Math.min(nodes.length,limit)&&performance.now()<until;i++){
   const el=nodes[i],seen=visible(el);
   if(seen===true)shown++;else if(seen===null)unknown++;
   checked++;
   visit?.(el,seen,i);
  }
  const complete=checked===nodes.length&&!unknown;
  if(!complete)partial=true;
  return {mounted:nodes.length,checked,visible:shown,unknown,complete};
 }
 for(const [role,selector] of Object.entries(p.regions??{})){
  const values=[];
  const measure=inspect(selector,500,(el,seen)=>{
   if(seen&&['category','otherCategories','mapData'].includes(role)&&values.length<16){
    const value=numberOf(el);
    if(value!==null)values.push(value);
   }
  });
  regions[role]={...measure,...(values.length?{sampledNumbers:values}:{})};
 }
 function numberOf(el){
  let raw=attr(el,'data-page');
  if(raw===null){
   const text=read(Node.prototype,'firstChild',el);
   if(text?.nodeType!==3||text.nextSibling||text.length>32)return null;
   raw=text.data.trim();
  }
  return /^[0-9]{1,9}$/u.test(raw)?Number(raw):null;
 }
 // Read only a caller-selected page counter. Keep both numbers together.
 // Bound the tree before requesting rendered text and reject mixed digit sets.
 function counter(el){
  if(!(el instanceof HTMLElement))return null;
  const walk=document.createTreeWalker(el,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  let length=0,nodes=0;
  for(let n=walk.nextNode();n;n=walk.nextNode()){
   if(++nodes>24||performance.now()>=until)return null;
   if(n.nodeType===3){if((length+=n.length)>96)return null;}
   else if(!['span','b','strong','i','em','small','bdi','bdo','abbr'].includes(n.localName)||n.shadowRoot)return null;
  }
  const text=read(HTMLElement.prototype,'innerText',el).trim().replace(/\s+/gu,' ');
  if(text.length>96)return null;
  const pair=/^(?:(?:page|strana|stránka|seite|pagina|página|strona|صفحة|σελίδα) )?(\p{Nd}{1,9})(?: ?[\/／] ?| (?:of|z|ze|sur|von|van|de|di|من) )(\p{Nd}{1,9})$/iu.exec(text);
  if(!pair)return null;
  let base=null;
  function value(digits){
   let n=0;
   for(const c of digits){
    const cp=c.codePointAt(0);
    let start=cp;
    while(start>0&&/\p{Nd}/u.test(String.fromCodePoint(start-1)))start--;
    const digit=(cp-start)%10;
    if(base!==null&&base!==cp-digit)return null;
    base=cp-digit;
    n=n*10+digit;
   }
   return n;
  }
  const current=value(pair[1]),declared=value(pair[2]);
  return current>0&&current<=declared?{current,declared}:null;
 }
 const paging={};
 for(const [role,selector] of Object.entries(p.paging??{})){
  const values=[];
  if(role==='positionTotal'){
   const measure=inspect(selector,64,(el,seen)=>{if(seen){const pair=counter(el);if(pair)values.push(pair);}});
   const pair=measure.complete&&measure.visible===1&&values.length===1?values[0]:null;
   paging[role]={...measure,measured:values.length,current:pair?.current??null,declared:pair?.declared??null,basis:'selected-rendered-counter'};
   continue;
  }
  const measure=inspect(selector,2000,(el,seen)=>{
   if(!seen)return;
   if(role==='linked'){
    const href=attr(el,'href');
    if(el.localName!=='a'||!href?.trim()||href.length>8192)return;
    try{if(!['http:','https:'].includes(new URL(href,document.baseURI).protocol))return;}catch{return;}
   }
   const value=numberOf(el);
   if(value!==null)values.push(value);
  });
  paging[role]={...measure,measured:values.length,value:measure.complete&&measure.visible===1&&values.length===1?values[0]:null,
    highestSampled:values.length?Math.max(...values):null,allVisibleNumeric:measure.complete&&measure.visible>0&&measure.visible===values.length};
 }
 const forms=[];
 const formCoverage=inspect('form',12,(el,seen,index)=>{
  const raw=attr(el,'action');
  let scheme='unresolved',scope='unverified';
  if(raw==null||!raw.trim()){scheme='document-default';scope='current';}
  else if(raw.length<=4096)try{
   const u=new URL(raw,document.baseURI);
   scheme=['http:','https:','javascript:'].includes(u.protocol)?u.protocol.slice(0,-1):'other';
   if(['http','https'].includes(scheme))scope=u.origin===location.origin?'same-origin':'different-origin';
  }catch{}
  const controls=read(HTMLFormElement.prototype,'elements',el);
  const method=read(HTMLFormElement.prototype,'method',el);
  forms.push({index,visible:seen,method,scheme,scope,controls:controls.length,
   declaredOverrides:all(el,'[formaction],[formmethod]').length,
   route:scheme==='javascript'?'script-declaration':'static-declaration',submission:'unverified'});
 });

 const scoped=await extra(root,p,{all,attr,visible,until});
 if(scoped.layouts?.complete===false||scoped.subject?.complete===false)partial=true;
 let images;
 if(p.images){
  const img=p.images;
  const uniqueNumber=(u,k)=>{
   const values=u.searchParams.getAll(k);
   return values.length===1&&/^[0-9]{1,16}$/u.test(values[0])?values[0]:null;
  };
  const idFromRoute=img.publicIdParameter&&location.href.length<=8192?
   uniqueNumber(new URL(location.href),img.publicIdParameter):null;
  const expected=img.publicId??idFromRoute;
  const conflict=!!(idFromRoute&&img.publicId&&idFromRoute!==img.publicId);
  const items=[],decode=[],pool=[],unmatched=[];
  const measure=inspect(img.selector,expected?512:img.limit??8,(el,seen,index)=>{
   if(!(el instanceof HTMLImageElement)){unmatched.push({index,state:'not-img'});return;}
   const property=name=>read(HTMLImageElement.prototype,name,el);
   const src=property('currentSrc');
   const address=src.length<=4096?src:null;
   const width=property('naturalWidth'),height=property('naturalHeight');
   const ready=!!src&&property('complete')&&width>0&&height>0;
   let url=null;
   if(address)try{
    const parsed=new URL(address);
    if(['https:','http:'].includes(parsed.protocol))url=parsed;
   }catch{}
   const fromAttribute=attr(el,'data-id');
   const fromSource=img.publicIdParameter&&url?uniqueNumber(url,img.publicIdParameter):null;
   const file=url?.pathname.split('/').pop()??'';
   const reasons=[];
   if(expected){
    if(expected===fromAttribute)reasons.push('data-id');
    if(expected===fromSource)reasons.push('source-parameter');
    if(file.split(/[^0-9]+/u).includes(expected))reasons.push('numeric-filename-token');
   }
   const mismatch=expected!=null&&[fromAttribute,fromSource].some(value=>value!=null&&/^[0-9]{1,16}$/.test(value)&&value!==expected);
   const item={index,state:ready?'loaded':'not-confirmed',visible:seen,width,height,complete:property('complete'),
    relation:!expected?'unverified':conflict||mismatch?'conflict':reasons.length?'candidate':'unverified',reasons,
    decoded:img.decode?'not-ready':'not-requested',sourceIdentity:address};
   if(expected&&item.relation!=='candidate'){
    unmatched.push(item);
    return;
   }
   pool.push({item,decode:async()=>{
     if(!ready||!img.decode)return;
     item.decoded='unverified';
     let timer;
     try{
      item.decoded=await Promise.race([
       HTMLImageElement.prototype.decode.call(el).then(()=>'decoded',()=>'failed'),
       new Promise(resolve=>{timer=setTimeout(()=>resolve('time-limit'),Math.max(1,until-performance.now()));})]);
      if(!el.isConnected||property('currentSrc')!==src||width!==property('naturalWidth')||height!==property('naturalHeight')||
       fromAttribute!==attr(el,'data-id')||visible(el)!==seen){
       item.state='changed';item.decoded='unverified';item.relation='unverified';
      }
     }catch{item.decoded='unverified';}
     finally{clearTimeout(timer);}
   }});
  });
  // Prioritize public-ID matches without losing their original DOM index.
  // Only decode the reported subset. Explain all truncation independently.
  const limit=img.limit??8;
  pool.sort((a,b)=>Number(b.item.visible)-Number(a.item.visible)||
   b.item.height*b.item.width-a.item.height*a.item.width||a.item.index-b.item.index);
  for(const entry of pool.slice(0,limit)){
   items.push(entry.item);
   if(performance.now()<until)decode.push(entry.decode());
   else if(img.decode)entry.item.decoded='time-limit';
  }
  for(const item of unmatched.slice(0,limit-items.length)){
   if(img.decode&&item.state==='loaded')item.decoded='not-selected';
   items.push(item);
  }
  items.sort((a,b)=>a.index-b.index);
  await Promise.all(decode);
  const candidates=items.filter(it=>it.state==='loaded'&&it.visible&&
   (expected?it.relation==='candidate':measure.mounted===1)&&(!img.decode||it.decoded==='decoded'));
  candidates.sort((a,b)=>b.width*b.height-a.width*a.height||a.index-b.index);
  const first=candidates[0];
  const runnerUp=pool.find(x=>x.item.index!==first?.index&&x.item.visible&&x.item.state==='loaded')?.item;
  const tied=first&&runnerUp&&first.width*first.height===runnerUp.width*runnerUp.height;
  const candidate=first&&!tied?first.index:null;
  images={...measure,reported:items.length,omittedFromReply:measure.mounted-items.length,
   rankedCandidates:expected?pool.length:null,requestedId:expected,routeIdConflict:conflict,items,largestCandidate:candidate,
   basis:expected?'public-id-and-area':'only-selected-img',tie:!!tied,matched:candidates.length,
   original:'unverified',meaning:'A larger rendition may itself be a preview. Neither source equality nor decoding proves image content.'};
  for(const item of candidates)item.rendition=first.width*first.height>item.width*item.height?'smaller-candidate':'largest-in-sample';
 }
 return {state:'observed',partial,regions,paging,forms,formCoverage,images,signal,...scoped,
  document:{ready:document.readyState,timedResources:timings,scope:'current navigation and timing buffer'}};
}


// Serialized in the provider. This memory is specific to one tab and claim.
// A response outside the inspected origin cannot consume a stored reference.
async function surfaceProvider(target,p,sample,identity){
 const registry=Symbol.for('DevAiAye.researchSurface.v1');
 const byTarget=target.context()[registry]??=new WeakMap();
 let saved=byTarget.get(target);
 if(!saved){saved=new Map();byTarget.set(target,saved);}
 const now=Date.now(),expired=row=>now<row.start||now>=row.start+600000||p.binding!==row.binding;
 for(const [id,row] of saved)if(expired(row))saved.delete(id);
 const previous=p.compareTo&&saved.get(p.compareTo);
 if(p.compareTo&&!previous)return {state:'reference-unavailable'};
 const source=await identity();
 if(!source?.url||!source.document)return {state:'source-unavailable'};
 const url=new URL(source.url);
 if(!['http:','https:'].includes(url.protocol))return {state:'unsupported-document'};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(previous&&(!same(previous.query,p.query)||url.origin!==new URL(previous.source.url).origin))return {state:'scope-changed'};
 const result=await target.evaluate(sample,p.query);
 const end=await identity();
 if(!end?.document||source.document!==end.document||source.url!==end.url)return {state:'source-changed'};
 if(result.state!=='observed')return result;
 const {textKey}=result;
 delete result.textKey;
 const sources=[];
 if(result.images)for(const item of result.images.items){
  sources.push(item.sourceIdentity??null);
  delete item.sourceIdentity;
 }
 const identified=result.images?.items.flatMap((it,i)=>it.relation==='candidate'?[sources[i]]:[])??[];
 let comparison;
 if(previous){
  const before=previous.result,old=new URL(previous.source.url);
  const known=list=>list.length>0&&list.every(src=>typeof src==='string'&&src!=='');
  comparison={sameDocument:previous.source.document===source.document,sameRoute:source.url===previous.source.url,
   pathChanged:url.pathname!==old.pathname,fragmentChanged:url.hash!==old.hash,queryChanged:url.search!==old.search,
   regionChanges:Object.keys(result.regions).filter(k=>!same(result.regions[k],before.regions[k])),
   sameSampledCounts:same(result.regions,before.regions),samePaging:same(result.paging,before.paging),
   sameForms:same(result.forms,before.forms),sameResourceCount:result.document.timedResources===before.document.timedResources,
   sameSampledImageSources:known(sources)&&known(previous.sources)?same(sources,previous.sources):null,
   sameCandidateSources:known(identified)&&known(previous.identified)?same(identified,previous.identified):null,
   sameImageObservations:result.images?same(result.images,before.images):null,
   sameSubjectSample:textKey&&previous.textKey?textKey===previous.textKey:null,
   samePixels:'unverified',sameText:'unverified',sameBytes:'unverified',otherTabs:'not-observed'};
 }
 while(saved.size>=8)saved.delete(saved.keys().next().value);
 saved.set(p.id,{result,textKey,identified,query:p.query,source,sources,start:now,binding:p.binding});
 const timer=setTimeout(()=>saved.delete(p.id),600000);
 timer.unref?.();
 return {...result,snapshot:p.id,...(comparison?{comparison}:{})};
}

function project(sample,tabId){
 const base={kind:'research-surface',tabId,action:'none'};
 if(sample?.state!=='observed')return {...base,state:sample?.state??'unavailable',
  ...(sample?.regionCount!=null?{regionCount:sample.regionCount}:{}),
  next:'Check the document, scope and binding before a new read. No interaction was performed.'};
 const {signal,...data}=sample;
 const r=data.regions,p=data.paging;
 const seen=k=>r[k]?.visible>0;
 const target=r.target??r.records;
 const access=describeAccess({...signal,matched:target?.visible>0?true:target?.complete?false:undefined});
 const publicPart=seen('records')||seen('target')||seen('mapData')||data.images?.matched>0;
 const observed={
  records:seen('records')?'visible-rows':!r.records?'not-requested':!r.records.complete?'partial':
   r.records.mounted?'hidden-only':seen('error')||seen('loading')||access.signal?'zero-unresolved':
   seen('empty')?'empty-marker':'zero-without-empty-marker',
  map:seen('mapData')&&seen('mapWarning')?'data-and-warning':seen('mapData')?'data-observed':seen('mapWarning')?'warning-observed':'unverified',
  loginAlongsideData:seen('login')&&publicPart,overlayAlongsideImage:seen('overlay')&&data.images?.matched>0,
  suggestionsAlongsideRecords:seen('suggestions')&&seen('records'),
  observedDataDespiteSignal:publicPart&&!!(access.signal||seen('error')||seen('mapWarning')||seen('overlay')),
  localCategoryOnly:!!(r.category?.sampledNumbers?.includes(0)&&r.otherCategories?.sampledNumbers?.some(n=>n>0)),
  pending:seen('loading')?'marker-present':'unverified',moreData:'unverified',renderedPixels:'unverified'
 };
 if(p.linked||p.positionTotal){
  const last=p.linked?.allVisibleNumeric?p.linked.highestSampled:null;
  const pair=p.positionTotal;
  const explicit=['current','declared'].filter(key=>p[key]);
  const conflict=pair?.current!=null&&explicit.some(key=>p[key].value!=null&&p[key].value!==pair[key]);
  const verified=pair?.current!=null&&explicit.every(key=>p[key].value===pair[key]);
  const positionEvidence=!pair?'separate':conflict?'conflict':verified?'pair-observed':'unverified';
  const position=key=>!pair?p[key]?.value??null:verified?pair[key]:null;
  const current=position('current'),total=position('declared');
  observed.viewer={positionEvidence,highestVisibleLink:last,atHighestVisibleLink:last!=null&&current!=null?last===current:null,
   declaredVsLinked:last==null||total==null?'unverified':
    total===last?'equal':total>last?'declared-greater':'linked-greater',
   measuredExtentsDiffer:p.pdfPages?.value!=null&&p.bookPages?.value!=null?p.pdfPages.value!==p.bookPages.value:null,
   reason:last==null?'visible-links-unverified':'highest-visible-numeric-link',endOfWork:'unverified',
   next:'Use published navigation. Verify the reached object and any text layer separately. Printed and file extents may use different units.'};
 }
 return {...base,...data,access,observed,
  next:access.signal?access.next:observed.localCategoryOnly?'Check this category separately and look for a published local catalogue. Do not infer a site-wide zero.':
   observed.records==='zero-unresolved'?'Inspect the same region once more without resubmitting.':
   'Verify the specific row or image, any new context and the response. A form declaration does not identify a live service.',
  meaning:'Main document, selected region. Access signals and navigation timing cover the whole document. No inferred totals, authorization, object identity, form dispatch or map pixels.'};
}


function canonical(value){
 return value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
}
export async function inspectResearchSurface(tabId,options={}){
 checkReadOptions('inspectResearchSurface',researchSchema,options);
 const {recheckAfterMs,compareTo,...input}=canonical(options);
 const guard=originalClaimGuard083(this,tabId);
 const binding=createHash('sha256').update(JSON.stringify([guard.session,guard.connection,guard.generation,tabId])).digest('hex');
 const once=async previous=>{
  guard.check();
  const p={query:input,compareTo:previous,id:randomUUID(),binding};
  const source=`return await (${surfaceProvider.toString()})(target,${scriptValue(p)},q=>(${researchSample.toString()})(q,${verificationFactorySource107}(),(${scopedEvidence.toString()})),readTrustedTarget);`;
  const sample=await runTargetRead(this,tabId,source,{admissionGuard:guard.check,sensitiveCode:true,timeoutMs:8000},{trustedDocument:true});
  guard.check();
  return project(sample,tabId);
 };
 const a=await once(compareTo);
 if(!recheckAfterMs||a.state!=='observed')return a;
 const elapsedToRecheckMs=await waitForReadInterval(recheckAfterMs);
 const {snapshot,...first}=a;
 const recheck={requestedDelayMs:recheckAfterMs,elapsedToRecheckMs,first,action:'none'};
 let b;
 try{b=await once(snapshot);}catch(error){
  Object.assign(recheck,passiveReadGap(error));
 }
 if(b?.state==='observed')return {...b,recheck:{...recheck,current:'second-sample'}};
 return {kind:a.kind,tabId,state:'recheck-unavailable',action:'none',
  recheck:{...recheck,current:'unverified',second:{state:b?.state??'unavailable'}},
  next:recheck.next??'First measurement only. Reconcile this tab before a new read. No resubmission.'};
}
