// Serialized once into the selected document. Raw destinations never leave
// the provider process and are never used as record IDs by default.
export function collectRows(p) {
 const begin=performance.now();
 const q=(el,s)=>el===document?Document.prototype.querySelectorAll.call(el,s):Element.prototype.querySelectorAll.call(el,s);
 const attr=(el,name)=>el?Element.prototype.getAttribute.call(el,name):null;
 const nearest=(el,s)=>Element.prototype.closest.call(el,s);
 const match=(el,s)=>Element.prototype.matches.call(el,s);
 const hidden=el=>{
  if(!el||!el.getClientRects().length)return true;
  if(Element.prototype.checkVisibility&&
     !Element.prototype.checkVisibility.call(el,{checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true}))return true;
  const css=getComputedStyle(el);
  return css.visibility!=='visible'||Number(css.opacity)===0;
 };
 const bounded=(value,n)=>String(value??'').slice(0,n).toWellFormed();
 const label=(el,n=192,visibleOnly=false)=>{
  if(!el)return {value:'',cut:false};
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
  let length=0,steps=0,more=false,parts=[];
  const add=child=>{
   if(++steps>80||length>=n){more=true;return false;}
   const owner=child.parentElement;
   if(!owner||nearest(owner,'style,script,noscript,textarea,input,template,select,[contenteditable=true]'))return true;
   if(visibleOnly&&hidden(owner))return true;
   const value=child.data;
   if(!value.length)return true;
   const cap=bounded(value,n-length);
   parts.push(cap);length+=cap.length;
   if(cap.length<value.length){more=true;return false;}
   return true;
  };
  for(let child=walker.nextNode();child;child=walker.nextNode())if(!add(child))break;
  const text=parts.join(visibleOnly?'':' ').replace(/\s+/gu,' ').trim();
  return {value:bounded(text,n),cut:more||text.length>n};
 };
 // A partial year or a punctuation-only link may have a trailing digit
 // outside the actual anchor. Never merge it into the link's name.
 const adjacent=(anchor,backward)=>{
  const move=x=>backward?x.previousSibling:x.nextSibling;
  const fragments=[];
  let cut=false,length=0,steps=0;
  for(let n=move(anchor);n;n=move(n)){
   if(++steps>6||length>=80){cut=true;break;}
   let fragment;
   if(n.nodeType===Node.TEXT_NODE)fragment=n.data;
   else if(n.nodeType===Node.COMMENT_NODE)continue;
   else if(n.nodeType===Node.ELEMENT_NODE&&match(n,'span,u,i,s,b,small,em,strong,sup,sub')&&
      !hidden(n)&&getComputedStyle(n).display==='inline'&&!n.childElementCount){
    const part=label(n,80-length,true);
    fragment=part.value;cut||=part.cut;
   }else break;
   const room=80-length;
   if(fragment.length>room)cut=true;
   const sample=bounded(backward?fragment.slice(-room):fragment,room);
   length+=sample.length;
   if(backward)fragments.unshift(sample);else fragments.push(sample);
   if(cut)break;
  }
  return {value:fragments.join('').replace(/\s+/gu,' ').trim(),cut};
 };
 const metrics={};
 for(const [name,selector] of Object.entries(p.indicators??{})){
  const all=q(document,selector),items=[];
  for(let i=0;i<Math.min(all.length,8);i++){
   const el=all[i],value=label(el,120);
   const selected=attr(el,'aria-current')==='page'||attr(el,'aria-selected')==='true'||match(el,':checked');
   const markerId=p.keyAttribute?attr(el,p.keyAttribute):null;
   items.push({visible:!hidden(el),selected,label:value.value,labelCut:value.cut,
    key:markerId&&markerId.length<=192?markerId:null});
  }
  metrics[name]={count:all.length,truncated:all.length>items.length,items};
 }
 const containers=q(document,p.selector);
 if(containers.length!==1)return {state:containers.length?'ambiguous-region':'missing-region',count:containers.length,metrics};
 const root=containers[0],choices=q(root,p.rows),start=String(performance.timeOrigin);
 let missing=0,duplicates=0,unreadable=0,untitled=0,covered=0,skippedNested=0,bytes=0;
 const source=[],headers=new Map();
 let active=null,related=null,expanded=null,activeElement=null,inputCount=null;
 if(p.input){
  const inputs=q(document,p.input);
  inputCount=inputs.length;
  if(inputs.length===1){
   const el=inputs[0];
   active=attr(el,'aria-activedescendant');
   if(active){
    const matches=q(document,'#'+CSS.escape(active));
    if(matches.length===1&&root.contains(matches[0]))activeElement=matches[0];
   }
   const controls=attr(el,'aria-controls')??attr(el,'aria-owns');
   const id=attr(root,'id');
   related=controls&&id?controls.split(/\s+/).includes(id)&&q(document,'#'+CSS.escape(id)).length===1:null;
   const flag=attr(el,'aria-expanded');
   if(['true','false'].includes(flag))expanded=flag==='true';
  }
 }
 const ids=new Map();
 const description=el=>{
  const region=nearest(el,'section,article,fieldset,details,[role=region],[role=group],main');
  if(!region)return null;
  if(headers.has(region))return headers.get(region);
  const title=q(region,'h1,h2,h3,h4,h5,h6,legend,summary,[role=heading]')[0];
  const text=title&&nearest(title,'section,article,fieldset,details,[role=region],[role=group],main')===region?label(title,100):null;
  headers.set(region,text);
  return text;
 };
 const ceiling=Math.min(p.maxRows,choices.length);
 const busy=!!nearest(root,'[aria-busy=true]');
 for(let i=0;i<ceiling;i++){
  if(performance.now()-begin>p.budgetMs||bytes>1500000)break;
  const row=choices[i];
  if(p.kind==='suggestions'){
   // An LI and a single nested anchor frequently represent one choice.
   const owner=row.parentElement&&nearest(row.parentElement,p.rows);
   if(owner&&owner!==root&&root.contains(owner)&&match(owner,'li,[role=option]')&&
      q(owner,'a[href],button,[role=option]').length<=1){
    covered++;skippedNested++;continue;
   }
  }
  const link=match(row,'a[href],area[href]')?row:null;
  const nested=link?[]:q(row,p.linkSelector??'a[href],area[href]');
  const anchor=link??(nested.length===1&&match(nested[0],'a[href],area[href]')?nested[0]:null);
  const address=attr(anchor,'href');
  let href=null,restricted=false;
  if(address!==null){
   try{
    if(address.length>8192||!address.trim())throw Error();
    const u=new URL(address,document.baseURI);
    if(u.username||u.password||!['https:','http:'].includes(u.protocol)||u.href.length>8192)throw Error();
    restricted=attr(anchor,'download')!==null||[...u.searchParams.keys()].some(k=>/(?:^|[_-])(?:auth|password|token|key|session|signature|sig|secret|jwt|sid|code)(?:[_-]|$)/i.test(k));
    href=u.href;
   }catch{unreadable++;}
  }
  const labelNodes=p.labelSelector?q(row,p.labelSelector):null;
  const labelled=labelNodes?labelNodes.length===1?labelNodes[0]:null:row;
  const text=label(labelled);
  if(!text.value)untitled++;
  const rawId=p.keyAttribute?attr(row,p.keyAttribute)??attr(anchor,p.keyAttribute):null;
  const key=rawId?.trim()&&rawId.length<=192&&rawId.isWellFormed()?rawId:null;
  if(!key)missing++;else{
   if(ids.has(key))duplicates++;
   ids.set(key,(ids.get(key)??0)+1);
  }
  const selected=attr(row,'aria-selected')==='true'||attr(row,'aria-current')==='true'||match(row,':checked');
  const collapsed=!!nearest(row,'details:not([open])')&&!nearest(row,'summary');
  const visible=!hidden(row);
  const owner=nearest(row,'p,li,td,dd,figcaption');
  const item={index:source.length,matchIndex:i,label:text.value,labelCut:text.cut,
   labelMatches:labelNodes?labelNodes.length:null,href,restricted,key,visible,collapsed,
   linkVisible:!!anchor&&!hidden(anchor),linkMatches:link?1:nested.length,selected,
   active:row===activeElement||!!(p.kind==='suggestions'&&anchor&&anchor===activeElement&&row!==anchor&&
     match(row,'li,[role=option]')&&q(row,'a[href],button,[role=option]').length<=1),
   readableLabel:p.context?label(labelled,192,true):null,
   adjacent:p.context&&anchor&&!hidden(anchor)?{before:adjacent(anchor,true),after:adjacent(anchor,false)}:null,
   heading:p.context?description(row):null,container:p.context&&owner&&owner!==row?label(owner,128):null};
  bytes+=JSON.stringify(item).length;
  source.push(item);covered++;
 }
 return {state:'observed',rows:source,sourceDocument:start,metrics,busy,expanded,related,inputCount,
  coverage:{totalMatches:choices.length,covered,skippedNested,scope:'selected mounted DOM',labelTruncation:source.some(r=>r.labelCut||r.readableLabel?.cut),
   contextTruncation:source.some(r=>r.container?.cut||r.heading?.cut||r.adjacent?.after.cut||r.adjacent?.before.cut),
   complete:covered===choices.length&&!busy,end:covered===choices.length?(busy?'busy':'end'):covered>=p.maxRows?'maxRows':bytes>1500000?'data-budget':'time-budget'},
  keys:{distinct:ids.size,missing,duplicates},unreadable,untitled};
}

// Serialized in the provider, outside the document. Compact reports never rely
// on a displayed address or label as the identity of a link.
export async function collectionProvider(target,p,collect,identity,follow) {
 const unavailable=state=>({state,dispatch:'not-attempted',effectUnknown:false});
 const clean=s=>typeof s!=='string'?null:s.replace(/(?:https?:\/\/|www\.)\S+|\S*\?\S*=\S+|(?:^|\s)\S+=\S+/giu,'[address omitted]');
 const marker=Symbol.for('DevAiAye.collection.v1');
 const owner=target.context();
 const byPage=owner[marker]??=new WeakMap();
 let history=byPage.get(target);
 if(!history){history=new Map();byPage.set(target,history);}
 const time=Date.now();
 for(const [id,r] of history)if(r.expires<=time||r.created>time||r.binding!==p.binding)history.delete(id);
 const existing=p.reference||p.compareTo;
 const previous=existing&&history.get(existing);
 if(existing&&!previous)return unavailable('reference-unavailable');
 const source=await identity();
 if(!source?.url||!source.document)return unavailable('source-unavailable');
 const origin=url=>{try{return new URL(url).origin;}catch{return null;}};
 const exact=previous&&previous.source.document===source.document&&previous.source.url===source.url;
 const compare=p.compareTo!==undefined;
 if (p.allowedOrigin && origin(source.url)!==p.allowedOrigin) return unavailable('scope-changed');
 if(compare&&(!origin(source.url)||origin(source.url)==='null'||origin(source.url)!==origin(previous.source.url)))return unavailable('scope-changed');
 if(p.reference&&!exact)return unavailable('document-or-route-changed');
 const query=p.reference?previous.query:p.query;
 if(compare&&JSON.stringify(query)!==JSON.stringify(previous.query))return unavailable('scope-changed');
 let sample;
 try{sample=await target.evaluate(collect,query);}
 catch(error){
  if(/is not a valid selector|invalid selector|querySelectorAll.*selector|invalid or illegal string/i.test(error?.message??''))return unavailable('invalid-selector');
  throw error;
 }
 const current=await identity();
 if(current?.document!==source.document||current?.url!==source.url||!current?.document)return unavailable('source-changed');
 const metricsOf=raw=>Object.fromEntries(Object.entries(raw).map(([field,m])=>[field,{...m,items:m.items.map(row=>({...row,label:clean(row.label),key:clean(row.key)}))}]));
 if(sample.state!=='observed'){
  if(p.reference)return unavailable('collection-changed');
  return {...unavailable(sample.state),metrics:metricsOf(sample.metrics),regionCount:sample.count};
 }
 const {rows,coverage,metrics,keys,unreadable,untitled,expanded,related,busy}=sample;
 if(existing&&previous.expires<=Date.now())return unavailable('reference-unavailable');
 if(p.reference&&p.offset!==undefined&&p.offset>=rows.length)return unavailable('cursor-out-of-range');
 if(p.reference&&JSON.stringify(previous.sample)!==JSON.stringify(sample))return unavailable('collection-changed');
 if(follow){
  const found=[...previous.links].find(([,token])=>token===p.token);
  const item=found?rows[found[0]]:null;
  if(!item?.href||item.restricted||source.url===item.href||!item.visible||!item.linkVisible||item.collapsed||busy||
   origin(item.href)!==p.expectedOrigin||source.url.startsWith('https:')&&!item.href.startsWith('https:'))
   return unavailable('link-ineligible');
  return follow(item.href,source);
 }
 const id=p.reference??p.id;
 const targets=new Map(),paths=new Map(),families=new Map(),labels=new Set(),sessionVariants=new Set();
 const safeParameter=/^(?:id|year|r|page|p|k|lang|locale|vol|volume|book|record|index|doc|item|type|no|number|file|part|issue|start|offset|limit|size|q|sort)$/i;
 const sessionKey=/^(?:session|sessionid|sid|jsessionid|phpsessid|utm_[a-z]{1,24})$/i;
 const projected=[],links=p.reference?previous.links:new Map();
 const visibleTargets=new Set(),visiblePaths=new Set();
 let visibleLinks=0;
 const from=p.offset??0,end=from+p.limit;
 const views=rows.map(row=>{
  if(row.label)labels.add(row.label);
  if(!row.href)return null;
  const u=new URL(row.href);
  const family=/\.pdf$/i.test(u.pathname)?'pdf-path':/\.(?:jpg|jpeg|png|tiff?|webp)$/i.test(u.pathname)?'image-path':
   /\.(?:zip|tar|7z|gz)$/i.test(u.pathname)?'archive-path':'other-path';
  if(!families.has(family))families.set(family,{family,observed:0,returned:0,omitted:0});
  const group=families.get(family);
  group.observed++;
  if(row.index<from||row.index>=end)group.omitted++;else group.returned++;
  const path=u.origin+u.pathname;
  if(row.visible&&row.linkVisible&&!row.collapsed){
   visibleLinks++;visibleTargets.add(row.href);visiblePaths.add(path);
  }
  if(!paths.has(path))paths.set(path,new Set());
  paths.get(path).add(row.href);
  if(!targets.has(row.href))targets.set(row.href,{id:targets.size,occurrences:0});
  const exact=targets.get(row.href);
  exact.occurrences++;
  const parameters=[...u.searchParams.keys()];
  const publicNames=[...new Set(parameters.filter(k=>safeParameter.test(k)))].slice(0,20);
  for(const name of parameters)if(sessionKey.test(name))u.searchParams.delete(name);
  sessionVariants.add(u.href);
  return {path,family,parameterCount:parameters.length,publicNames,fragmentOmitted:!!u.hash,exact};
 });
 const compact=t=>t?{value:clean(t.value),truncated:t.cut}:null;
 for(const row of rows.slice(from,end)){
  const {href,restricted,heading,container,key,label,readableLabel,adjacent,...properties}=row;
  const view=views[row.index];
  const entry={...properties,label:clean(label),labelState:!label?'empty':!/[\p{L}\p{N}]/u.test(label)?'punctuation-or-symbol':'text',
   labelBasis:'bounded DOM text, not an accessible name',key:clean(key),
   ...(query.context?{heading:compact(heading),container:compact(container),readableLabel:compact(readableLabel),
     adjacent:adjacent?{before:compact(adjacent.before),after:compact(adjacent.after)}:null}:{})};
  if(view){
   const {path,exact,...fields}=view;
   const eligible=source.url!==href&&!restricted&&row.linkVisible&&row.visible&&!row.collapsed&&!busy&&
    !(source.url.startsWith('https:')&&!href.startsWith('https:'));
   const token=links.get(row.index)??p.linkIds[projected.length];
   if(eligible)links.set(row.index,token);
   entry.destination={...fields,origin:origin(href),path:path.slice(0,768).toWellFormed(),pathTruncated:path.length>768,
    distinctBehindPath:paths.get(path).size,targetOrdinal:exact.id,occurrences:exact.occurrences,
    ...(eligible?{linkRef:id+'.'+token}:{follow:'ineligible'})};
  }
  projected.push(entry);
 }
 let comparison;
 if(compare){
  const prior=previous.sample;
  const keyed=list=>{
   const map=new Map();
   for(const row of list){
    const value=query.keyAttribute?row.key:row.href;
    if(!value)continue;
    if(!map.has(value))map.set(value,[]);
    map.get(value).push(row);
   }
   return map;
  };
  const old=keyed(prior.rows),fresh=keyed(rows);
  const diff={};
  for(const k of ['added','removed','moved','changed','duplicateBefore','duplicateAfter'])diff[k]={count:0,sample:[]};
  const add=(name,row,priorIndex)=>{
   const bucket=diff[name];bucket.count++;
   if(bucket.sample.length<20)bucket.sample.push({key:clean(row.key),index:row.index,...(priorIndex===undefined?{}:{priorIndex})});
  };
  for(const [k,b] of old){
   if(b.length!==1)add('duplicateBefore',b[0]);
   if(!fresh.has(k))add('removed',b[0]);
  }
  for(const [k,a] of fresh){
   const b=old.get(k);
   if(a.length!==1)add('duplicateAfter',a[0]);
   if(!b)add('added',a[0]);
   else if(a.length===1&&b.length===1){
    const x=a[0],y=b[0];
    if(x.index!==y.index)add('moved',x,y.index);
    if(x.label!==y.label||x.href!==y.href||x.visible!==y.visible||x.selected!==y.selected||x.active!==y.active)add('changed',x,y.index);
   }
  }
  const reliable=query.keyAttribute&&old.size===prior.rows.length&&fresh.size===rows.length&&
   coverage.complete&&prior.coverage.complete&&rows.length>0&&prior.rows.length>0;
  const sameKeys=reliable?rows.every((r,i)=>r.key===prior.rows[i]?.key)&&rows.length===prior.rows.length:null;
  const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  const sameRows=equal(rows,prior.rows);
  const metricChanges=Object.keys(metrics).filter(name=>!equal(metrics[name],prior.metrics[name]));
  comparison={basis:query.keyAttribute?'caller-key':'absolute-target-only',quality:reliable?'unique-key-samples':'limited',
   controlChanges:['expanded','related','inputCount'].filter(name=>sample[name]!==prior[name]),
   ...diff,previousMissingKeys:prior.keys.missing,currentMissingKeys:keys.missing,sameOrderedKeys:sameKeys,
   sameSampledRows:sameRows,metricChanges,sameDocument:source.document===previous.source.document,sameRoute:source.url===previous.source.url,
   sameSampledOrderAndContent:reliable&&!coverage.labelTruncation&&!prior.coverage.labelTruncation&&
     !coverage.contextTruncation&&!prior.coverage.contextTruncation?sameKeys&&sameRows:null,
   meaning:'Changes in the mounted sample, including reflow. URL-only differences may be session parameters. No deletion, server state or full listing inferred.'};
 }
 if(!p.reference){
  if(compare){history.delete(p.compareTo);history.set(p.compareTo,previous);}
  while(history.size>=8)history.delete(history.keys().next().value);
  history.set(id,{sample,query,source,links,binding:p.binding,created:time,expires:time+600000});
  const timer=setTimeout(()=>history.delete(id),600000);
  timer.unref?.();
 }
 const nextOffset=from+projected.length;
 return {state:'observed',snapshot:id,coverage:{...coverage,returned:projected.length,offset:from,
  omittedRows:rows.length-projected.length,continuationCovers:'captured prefix only'},
  ...(nextOffset<rows.length?{next:{cursor:id+'.'+nextOffset,limit:p.limit}}:{}),
  counts:{rows:rows.length,visibleRows:rows.filter(r=>r.visible).length,active:rows.filter(r=>r.active).length,
    selected:rows.filter(r=>r.selected).length,linkOccurrences:views.filter(Boolean).length,distinctExactTargets:targets.size,
    distinctVisibleTargets:visibleTargets.size,visibleLinkOccurrences:visibleLinks,distinctVisiblePaths:visiblePaths.size,
    distinctDisplayPaths:paths.size,hiddenDifferences:targets.size-paths.size,withoutCommonSessionKeys:sessionVariants.size,
    distinctSampledLabels:labels.size,untitled,unreadable,keys},
  metrics:metricsOf(metrics),families:[...families.values()],related,expanded,inputCount:sample.inputCount,busy,items:projected,...(comparison?{comparison}:{}),
  meaning:'Mounted rows and declared indicators are separate. A path or MIME hint is not a verified file. A URL is not the identity of a publication. Verify the opened record.'};
}
