// Serialized once into the selected document. Raw destinations never leave
// the provider process and are never used as record IDs by default.
export function collectRows(p) {
 const begin=performance.now();
 const q=(el,s)=>el===document?Document.prototype.querySelectorAll.call(el,s):Element.prototype.querySelectorAll.call(el,s);
 const attr=(el,name)=>el?Element.prototype.getAttribute.call(el,name):null;
 const nearest=(el,s)=>Element.prototype.closest.call(el,s);
 const match=(el,s)=>Element.prototype.matches.call(el,s);
 const nodeGetter=(obj,name)=>Object.getOwnPropertyDescriptor(Node.prototype,name).get.call(obj);
 const preceding=obj=>Object.getOwnPropertyDescriptor(Element.prototype,'previousElementSibling').get.call(obj);
 const within=(a,b)=>Node.prototype.contains.call(a,b);
 const hidden=el=>{
  if(!el||!Element.prototype.getClientRects.call(el).length)return true;
  if(Element.prototype.checkVisibility&&
     !Element.prototype.checkVisibility.call(el,{checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true}))return true;
  const css=getComputedStyle(el);
  return css.visibility!=='visible'||Number(css.opacity)===0;
 };
 const bounded=(value,n)=>String(value??'').slice(0,n).toWellFormed();
 // Label limits apply to the normalized projection. Keep raw work separately
 // bounded so whitespace cannot hide the text or purchase an unlimited walk.
 const label=(el,n=192,visibleOnly=false)=>{
  if(!el)return {value:'',cut:false};
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),parts=[];
  let steps=0,raw=0,reason;
  for(let node=walker.nextNode();node;node=walker.nextNode()){
   if(++steps>80){reason='node-limit';break;}
   if(performance.now()-begin>=p.budgetMs){reason='time-limit';break;}
   const owner=node.parentElement;
   if(!owner||nearest(owner,'style,script,noscript,textarea,input,template,select,[contenteditable=true]'))continue;
   if(visibleOnly&&hidden(owner))continue;
   const length=Math.min(node.length,8192-raw);
   if(length){parts.push(node.substringData(0,length));raw+=length;}
   if(length<node.length){reason='raw-limit';break;}
  }
  const text=parts.join(visibleOnly?'':' ').replace(/\s+/gu,' ').trim();
  if(text.length>n)reason??='text-limit';
  const size=text.length>n&&/[\uD800-\uDBFF]/u.test(text[n-1])?n-1:n;
  return {value:bounded(text,size),cut:!!reason,...(reason?{reason}:{})};
 };
 // A partial year or a punctuation-only link may have a trailing digit
 // outside the actual anchor. Never merge it into the link's name.
 const adjacent=(anchor,backward)=>{
  const move=x=>nodeGetter(x,backward?'previousSibling':'nextSibling');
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
   let numericSelection;
   if(['page','pageSize'].includes(name)){
    const selected=match(el,'select')?q(el,'option:checked'):null;
    const option=selected?.length===1?selected[0]:null;
    const node=option?.firstChild;
    const raw=option&&attr(option,'value');
    const hint=selected?raw??(node?.nodeType===3&&!node.nextSibling&&node.length<=16?node.data.trim():null):
      value.cut?null:value.value;
    if(typeof hint==='string'&&/^[1-9]\d{0,7}$/.test(hint))numericSelection=Number(hint);
   }
   const selected=attr(el,'aria-current')==='page'||attr(el,'aria-selected')==='true'||match(el,':checked');
   const markerId=p.keyAttribute?attr(el,p.keyAttribute):null;
   items.push({visible:!hidden(el),selected,label:value.value,labelCut:value.cut,...(numericSelection?{numericSelection}:{}),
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
    if(matches.length===1&&within(root,matches[0]))activeElement=matches[0];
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
 // DOM coordinates, never inferred logical positions through spans or an
 // unmounted grid. Report every occurrence including alternative layouts.
 const tables=new Map(),tableRows=new WeakMap();
 function coordinates(row,anchor){
  const tr=nearest(row,'tr'),table=nearest(row,'table');
  if(!(tr instanceof HTMLTableRowElement)||!(table instanceof HTMLTableElement)||nearest(tr,'table')!==table)return null;
  const cell=nearest(anchor??row,'td,th');
  if(!tables.has(table))tables.set(table,tables.size);
  let record=tableRows.get(tr);
  if(!record){
   const cells=HTMLTableRowElement.prototype;
   const source=Object.getOwnPropertyDescriptor(cells,'cells').get.call(tr);
   const position=Object.getOwnPropertyDescriptor(cells,'rowIndex').get.call(tr);
   if(position<0)return null;
   const heading=nodeGetter(tr,'parentElement')?.localName==='thead'||source.length>0&&source.length<=256&&
    Array.from(source).every(x=>x.localName==='th'&&!['row','rowgroup'].includes(x.scope));
   record={table:tables.get(table),row:position,heading,cellCount:source.length};
   const get=i=>{
    const el=source.item(i);
    if(!el)return {column:i,present:false};
    return {column:i,present:true,span:el.colSpan,rowSpan:el.rowSpan,visible:!hidden(el),...label(el,256)};
   };
   if(p.table?.columns)record.cells=p.table.columns.map(get);
   const match=p.table?.exact;
   if(match){
    const el=get(match.column);
    const want=match.text.replace(/\s+/gu,' ').trim();
    const cell=source.item(match.column);
    const nested=cell&&Element.prototype.querySelector.call(cell,'table');
    record.exact=heading?'header':!el.present||el.cut||nested?'unverified':el.value===want?'match':'different';
    if(record.exact==='match'){
     const painted=label(cell,256,true);
     record.exactVisible=el.visible&&!painted.cut&&painted.value===want;
    }
   }
   tableRows.set(tr,record);
  }
  const column=cell instanceof HTMLTableCellElement&&nearest(cell,'tr')===tr?
   Object.getOwnPropertyDescriptor(HTMLTableCellElement.prototype,'cellIndex').get.call(cell):null;
  return {...record,column};
 }
 const contextOf=el=>{
  const box=nearest(el,'tr,article,li,dl,section,figure,details,fieldset,[role=group],main')??root;
  let current=el,budget=24;
  while(current&&within(root,current)&&budget>0){
   for(let n=preceding(current);n&&budget>0;n=preceding(n)){
    budget--;
    if(match(n,'h1,h2,h3,h4,h5,h6,legend,summary,[role=heading],dt,th,figcaption,label')&&!hidden(n)){
     const info=label(n,100,true);
     if(info.value)return {basis:'preceding-heading-or-label',...info};
    }
   }
   if(current===root||current===box&&current!==el&&match(box,'article,li,section,[role=group]'))break;
   current=nodeGetter(current,'parentElement');
  }
  const table=nearest(el,'table'),caption=table&&q(table,':scope>caption')[0];
  if(caption&&!hidden(caption))return {basis:'table-caption',...label(caption,100,true)};
  return null;
 };
 const ceiling=Math.min(p.maxRows,choices.length);
 const busy=!!nearest(root,'[aria-busy=true]');
 for(let i=0;i<ceiling;i++){
  if(performance.now()-begin>p.budgetMs||bytes>1500000)break;
  const row=choices[i];
  if(p.kind==='suggestions'){
   // An LI and a single nested anchor frequently represent one choice.
   const parent=nodeGetter(row,'parentElement'),owner=parent&&nearest(parent,p.rows);
   if(owner&&owner!==root&&within(root,owner)&&match(owner,'li,[role=option]')&&
      q(owner,'a[href],button,[role=option]').length<=1){
    covered++;skippedNested++;continue;
   }
  }
  const link=match(row,'a[href],area[href]')?row:null;
  const nested=link?[]:q(row,p.linkSelector??'a[href],area[href]');
  const candidate=link??(nested.length===1&&match(nested[0],'a[href],area[href]')?nested[0]:null);
  // A nested layout may have a single link, but it does not belong to
  // the containing row. Its own row still exposes the original link.
  const ownerRow=p.table&&nearest(row,'tr');
  const anchor=ownerRow&&candidate&&nearest(candidate,'tr')!==ownerRow?null:candidate;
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
  const item={index:source.length,matchIndex:i,label:text.value,labelCut:text.cut,...(text.reason?{labelLimit:text.reason}:{}),
   ...(p.table?{position:coordinates(row,anchor)}:{}),
   ...(p.context?{near:contextOf(anchor??row),...(anchor?{inlineClickDeclared:attr(anchor,'onclick')!==null}:{})}:{}),
   ...(anchor?{targetHint:attr(anchor,'target')?.toLowerCase()==='_blank'?'new-context-requested':
     attr(anchor,'target')?'declared':'not-declared'}:{}),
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
   contextTruncation:source.some(r=>r.near?.cut||r.position?.cells?.some(c=>c.cut)||r.container?.cut||r.heading?.cut||r.adjacent?.after.cut||r.adjacent?.before.cut),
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
 let base;
 try{base=new URL(source.url);}catch{/* Path comparison unavailable. */}
 const publicValue=(address,key)=>{
  const values=address?.searchParams.getAll(key);
  return values?.length===1&&/^[0-9]{1,16}$/u.test(values[0])?values[0]:undefined;
 };
 const names=query.publicIdParameters??[];
 const baseIds=new Map(names.map(key=>[key,publicValue(base,key)]));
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
  const samePath=base?base.origin===u.origin&&base.pathname===u.pathname:null;
  const queryChanged=base?base.search!==u.search:null;
  const parameters=[...u.searchParams.keys()];
  const publicNames=[...new Set(parameters.filter(k=>safeParameter.test(k)))].slice(0,20);
  for(const name of parameters)if(sessionKey.test(name))u.searchParams.delete(name);
  sessionVariants.add(u.href);
  const publicIds={},publicIdRelation={};
  for(const name of names){
   const value=publicValue(u,name),current=baseIds.get(name);
   if(value!==undefined)publicIds[name]=value;
   publicIdRelation[name]=!samePath||current===undefined||value===undefined?'unverified':value===current?'same':'different';
  }
  const route=source.url===row.href?'current-address':
   source.url.split('#',1)[0]===row.href.split('#',1)[0]?'fragment-only':'different-address';
  return {path,family,parameterCount:parameters.length,publicNames,fragmentOmitted:!!u.hash,exact,
   route,...(query.context?{samePath,queryChanged}:{}),...(names.length?{publicIds,publicIdRelation}:{}),
   publicProjection:parameters.length||u.hash||path.length>768?'partial':'path-only',
   ...(row.inlineClickDeclared?{next:'A click handler is declared. Following an href alone may produce different content. Verify the intended view separately.'}:
    route==='current-address'||route==='fragment-only'?{next:'A view control may change content. Compare the original region and any new context after an authorized interaction.'}:{})};
 });
 const compact=t=>t?{value:clean(t.value),truncated:t.cut,...(t.basis?{basis:t.basis}:{})}:null;
 for(const row of rows.slice(from,end)){
  const {href,restricted,heading,container,key,label,readableLabel,adjacent,position,near,...properties}=row;
  const view=views[row.index];
  const entry={...properties,label:clean(label),labelState:!label?'empty':!/[\p{L}\p{N}]/u.test(label)?'punctuation-or-symbol':'text',
   labelBasis:'bounded DOM text, not an accessible name',key:clean(key),
   ...(position?{position:{...position,...(position.cells?{cells:position.cells.map(c=>c.present?{...c,value:clean(c.value)}:c)}:{})}}:{}),
   ...(query.context?{near:compact(near),heading:compact(heading),container:compact(container),readableLabel:compact(readableLabel),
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
    if(JSON.stringify(x.position)!==JSON.stringify(y.position)||x.label!==y.label||x.href!==y.href||x.visible!==y.visible||x.selected!==y.selected||x.active!==y.active)add('changed',x,y.index);
   }
  }
  const reliable=query.keyAttribute&&old.size===prior.rows.length&&fresh.size===rows.length&&
   coverage.complete&&prior.coverage.complete&&rows.length>0&&prior.rows.length>0;
  const sameKeys=reliable?rows.every((r,i)=>r.key===prior.rows[i]?.key)&&rows.length===prior.rows.length:null;
  const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  const sameRows=equal(rows,prior.rows);
  const metricChanges=Object.keys(metrics).filter(name=>!equal(metrics[name],prior.metrics[name]));
  comparison={basis:query.keyAttribute?'caller-key':'absolute-target-only',quality:reliable?'unique-key-samples':'limited',
   pathChanged:new URL(source.url).pathname!==new URL(previous.source.url).pathname,
   fragmentChanged:new URL(source.url).hash!==new URL(previous.source.url).hash,
   queryChanged:new URL(source.url).search!==new URL(previous.source.url).search,
   newContext:'not-observed-by-this-read',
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
 // Compare complete destinations only inside the provider. Return no raw
 // query string. A second layout is evidence of repetition, not a second work.
 const layouts=new Map(),sampled=new Map(),visibleData=new Set();
 for(const row of rows){
  const pos=row.position;
  if(!pos)continue;
  const info=layouts.get(pos.table)??{table:pos.table,rows:new Set(),columns:new Set(),occurrences:0,visible:0,targets:[]};
  layouts.set(pos.table,info);
  info.rows.add(pos.row);
  if(pos.column!==null)info.columns.add(pos.column);
  if(row.href){
   info.occurrences++;
   info.targets.push(targets.get(row.href).id);
   if(row.visible&&row.linkVisible&&!row.collapsed)info.visible++;
  }
  const key=pos.table+':'+pos.row;
  if(!pos.heading&&row.visible&&!row.collapsed)visibleData.add(key);
  sampled.set(key,pos);
 }
 const byLayout=new Map();
 const tables=[...layouts.values()].slice(0,64).map(l=>{
  const key=JSON.stringify(l.targets),same=l.targets.length?byLayout.get(key):undefined;
  if(same===undefined&&l.targets.length)byLayout.set(key,l.table);
  return {table:l.table,rows:l.rows.size,linkedColumns:l.columns.size,occurrences:l.occurrences,visible:l.visible,
   distinct:new Set(l.targets).size,sameSampledTargetOrderAs:same??null};
 });
 const positions=Array.from(sampled.values());
 const tableSummary={tables,additionalTables:Math.max(0,layouts.size-tables.length),
  headingRows:positions.filter(x=>x.heading).length,dataRows:positions.filter(x=>!x.heading).length,
  visibleDataRows:visibleData.size,outsideTables:rows.filter(r=>!r.position).length,
  ...(query.table?.exact?{exact:{column:query.table.exact.column,unit:'sampled data rows',
   matched:positions.filter(x=>x.exact==='match').length,different:positions.filter(x=>x.exact==='different').length,
   visibleMatched:positions.filter(x=>x.exactVisible&&visibleData.has(x.table+':'+x.row)).length,
   unverified:positions.filter(x=>x.exact==='unverified').length}}:{}),
  meaning:'DOM coordinates in the selected sample, before paging. Spans are not expanded. Repeated addresses do not establish equal file content.'};
 const indicator=name=>{
  const m=metrics[name];
  if(!m)return 'not-requested';
  return m.items.some(it=>it.visible)?'visible':m.truncated?'unknown':m.count?'hidden':'not-observed';
 };
 const rowsHere=rows.length,shown=rows.filter(r=>r.visible&&!r.collapsed).length;
 const size=metrics.pageSize?.count===1?metrics.pageSize.items[0]?.numericSelection:null;
 const empty=indicator('empty'),error=indicator('error'),access=indicator('access'),loading=indicator('loading');
 const blocking=[error,access].includes('visible'),uncertain=!coverage.complete||busy||[empty,access,error,loading].includes('unknown');
 const data=query.table&&positions.length?tableSummary.dataRows:rowsHere;
 const displayed=query.table&&positions.length?visibleData.size:shown;
 const state=data>0&&!displayed?'hidden-data-only':data>0?empty==='visible'?'contradictory-empty-marker':blocking?'data-with-access-or-error-signal':'data-observed':
  uncertain||loading==='visible'||blocking?'zero-unresolved':empty==='visible'?'explicit-empty-marker':'zero-without-empty-marker';
 const replyWindow={scanned:coverage.covered,matched:coverage.totalMatches,captured:rowsHere,returned:projected.length,
  before:from,remaining:rowsHere-nextOffset,moreCaptured:rowsHere>nextOffset,scanComplete:coverage.complete,
  wholeCaptureInReply:from===0&&rowsHere===projected.length&&coverage.complete,
  siteNext:indicator('nextPage'),sitePageCount:'unverified',order:'source',units:'mounted rows before exact-cell comparison'};
 const disposition={state,kind:query.kind,data,visibleData:displayed,visibleRows:shown,empty,error,access,loading,busy,
  selectedSize:size??null,sizeComparison:size==null?'unverified':data<size?'fewer':data>size?'more':'equal',
  scope:'selected region',remoteTotal:'unverified',
  next:state==='hidden-data-only'?'Verify the active layout before treating hidden records as current.':
   state==='zero-unresolved'?'Wait for a bounded second reading of the same region. Do not resubmit.':
   data===0?'Check the empty marker, filters, selected category and any separate catalogue.':
   blocking?'Keep observed rows separate from access and error evidence.':
   'Check row identities and filters. A page size can exceed available records.'};
 return {state:'observed',snapshot:id,window:replyWindow,disposition,...(query.table?{tableSummary}:{}),coverage:{...coverage,returned:projected.length,offset:from,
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
