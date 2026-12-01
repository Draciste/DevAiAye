import {boundPageObservation108} from './page-safety108.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {withinCodePoints} from './utf16-slice.mjs';

// Serialized into the existing authorized page. Traverse exactly one DOM tree.
export function domHazards057Runtime(p,access){
 const {prop,attr,tree,closest,formOwner,formElements,labelControl,reflectedReference}=access;
 let root=document;
 const shadowPath=p.shadowPath??(p.shadowHost?[p.shadowHost]:[]);
 for(const [index,selector] of shadowPath.entries()){
  let matches;
  const failure={kind:'dom-hazards',...(p.shadowPath?{shadowPathIndex:index}:{})};
  try{matches=access.query(root,selector);}catch{return {...failure,state:'invalid-shadow-host-selector'};}
  if(matches.length!==1)return {...failure,state:matches.length?'shadow-host-ambiguous':'shadow-host-not-found',matches:matches.length};
  root=prop(matches[0],'shadowRoot');
  if(!root)return {...failure,state:'open-shadow-root-unavailable'};
 }
 const prototypeNames=new Set();
 for(let proto=globalThis.HTMLFormElement?.prototype;proto;proto=Object.getPrototypeOf(proto)){
  for(const key of Object.getOwnPropertyNames(proto))prototypeNames.add(key);
 }
 const relatedControls=new Set(['input','select','textarea','button','fieldset','object','output']);
 const ariaSingle=['aria-activedescendant','aria-errormessage'];
 const ariaMultiple=['aria-labelledby','aria-describedby','aria-controls','aria-details','aria-flowto','aria-owns'];
 const interactiveRoles=new Set(['button','link','tab','menuitem','menuitemcheckbox','menuitemradio','option','checkbox','radio','switch','textbox','combobox']);
 const ids=new Map(),normalizedIds=new Map(),names=new Map(),owners=new Map(),refs=[],labels=[],collisions=[];
 const categories={invalidIds:[],referenceIssues:[],repeatedLabels:[],unicodeCues:[]};
 const totals={invalidIds:0,referenceIssues:0,repeatedLabels:0,unicodeCues:0};
 const budgets={nodes:p.scanLimit,outputItemsPerCategory:p.maxItems,identifierUnits:4096,retainedStringUnits:524288,references:4096,referenceTokensPerAttribute:32,labelUnits:256,timeMs:p.budgetMs};
 const skips={oversizedAttributes:0,referenceTokenOmissions:0,referenceBudgetOmissions:0,stringBudgetOmissions:0,labelContentOmissions:0,formMembershipOmissions:0};
 const deadline=performance.now()+p.budgetMs,walker=tree(document,root);
 const htmlNamespace='http://www.w3.org/1999/xhtml',asciiSpace=/[\t\n\f\r ]/u;
 const invisible=/[\u061c\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/u;
 const normalized=value=>value.normalize('NFKC');
 const clip=s=>s===null?null:s.slice(0,p.maxNameChars).toWellFormed();
 const preview=value=>value.slice(0,Math.min(p.maxNameChars,96)).toWellFormed()
  .replace(/[\u0000-\u001f\u007f\u061c\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/gu,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
 let scanned=0,overlong=0,idKeysOmitted=0,collisionCount=0,labelsCount=0,retainedUnits=0,openShadowHosts=0,frames=0,reflectedNames=0,reflectedReferences=0;
 const formLists=new WeakMap();
 let formMembersRead=0;
 // Legacy form named-property lookup can mutate the form's past names map.
 // Use its current listed collection only for members without a native form getter.
 const listedMembers=form=>{
  if(formLists.has(form))return formLists.get(form);
  const collection=formElements(form),members=new Set(),candidateNames=new Set();
  let index=0;
  for(;index<collection.length&&formMembersRead<p.scanLimit&&performance.now()<deadline;index++,formMembersRead++){
   const member=collection.item(index);
   if(!member)continue;
   members.add(member);
   for(const key of ['id','name']){
    const value=attr(member,key);
    if(prototypeNames.has(value))candidateNames.add(value);
   }
  }
  const complete=index===collection.length;
  if(!complete)skips.formMembershipOmissions++;
  const result={members,candidateNames,complete};
  formLists.set(form,result);
  return result;
 };
 const retain=value=>{
  if(retainedUnits+value.length>budgets.retainedStringUnits){skips.stringBudgetOmissions++;return false;}
  retainedUnits+=value.length;
  return true;
 };
 const note=(category,item)=>{
  totals[category]++;
  if(categories[category].length<p.maxItems)categories[category].push(item);
 };
 const register=(index,key,raw,info)=>{
  const found=index.get(key);
  if(found){found.count++;found.different||=found.first!==raw;return;}
  if(retain(key)&&retain(raw))index.set(key,{count:1,first:raw,different:false,...info});
 };
 const addRef=(element,tag,attribute,list,expected=null,relation=null)=>{
  const raw=attr(element,attribute);
  if(raw===null)return;
  if(raw.length>budgets.identifierUnits){skips.oversizedAttributes++;return;}
  const tokens=list?raw.split(/[\t\n\f\r ]+/u).filter(Boolean):[raw];
  if(!tokens.length||!list&&raw===''){
   if(raw===''&&reflectedReference(element,attribute)){
    if(attribute==='aria-labelledby')reflectedNames++;
    reflectedReferences++;
    return;
   }
   note('referenceIssues',{kind:'empty-reference',attribute,tag,scanIndex:scanned-1});
   return;
  }
  skips.referenceTokenOmissions+=Math.max(0,tokens.length-budgets.referenceTokensPerAttribute);
  for(const token of new Set(tokens.slice(0,budgets.referenceTokensPerAttribute))){
   if(refs.length===budgets.references){skips.referenceBudgetOmissions++;continue;}
   if(retain(token))refs.push({tag,attribute,target:token,expected,relation,scanIndex:scanned-1});
  }
 };
 const textLabel=element=>{
  let value='',children=0;
  for(let child=prop(element,'firstChild');child;child=prop(child,'nextSibling')){
   if(++children>8)return null;
   const type=prop(child,'nodeType');
   if(type===8)continue;
   if(type!==3)return null;
   const text=access.textPrefix(child,budgets.labelUnits-value.length+1);
   if(value.length+text.length>budgets.labelUnits)return null;
   value+=text;
  }
  return value;
 };
 let node=walker.nextNode();
 while(node&&scanned<p.scanLimit&&performance.now()<deadline){
  scanned++;
  const tag=String(prop(node,'localName')||'').slice(0,80).toWellFormed(),html=prop(node,'namespaceURI')===htmlNamespace;
  const id=attr(node,'id'),name=attr(node,'name');
  const scanIndex=scanned-1;
  if(prop(node,'shadowRoot'))openShadowHosts++;
  if(html&&(tag==='iframe'||tag==='frame'))frames++;
  if(id!==null){
   if(html&&(!id||asciiSpace.test(id)))note('invalidIds',{tag,scanIndex,kind:id?'ascii-whitespace-in-id':'empty-id',identifier:preview(id),identifierTruncated:id.length>Math.min(p.maxNameChars,96)});
   if(id.length>budgets.identifierUnits)overlong++;
   else if(id){
    const row=ids.get(id);
    if(row)row.count++;
    else if(retain(id)){
     ids.set(id,{count:1,firstTag:tag,html,element:node,scanIndex});
     if(id.length<=budgets.labelUnits){
      register(normalizedIds,normalized(id),id,{tag,scanIndex});
      if(invisible.test(id))note('unicodeCues',{kind:'identifier-formatting-character',tag,scanIndex,identifier:preview(id)});
     }else skips.labelContentOmissions++;
    }else idKeysOmitted++;
   }
  }
  if(html&&tag==='label'){
   const target=attr(node,'for');
   if(target!==null){
    const control=labelControl(node);
    labelsCount++;
    if(labels.length<p.maxItems){
     labels.push({for:clip(target),_target:target.length<=budgets.identifierUnits&&retain(target)?target:null,_tooLong:target.length>budgets.identifierUnits,
      browserControl:{state:control?'bound':'none',...(control?{tag:String(prop(control,'localName')||'').slice(0,80).toWellFormed()}:{})}});
    }
    addRef(node,tag,'for',false,'labelable',control);
   }
  }
  if(html&&(relatedControls.has(tag)||tag.includes('-')||tag==='img')&&(prototypeNames.has(id)||prototypeNames.has(name))){
   const ownForm=relatedControls.has(tag)?formOwner(node):null;
   const formId=tag.includes('-')?attr(node,'form'):null;
   const form=ownForm??(relatedControls.has(tag)?null:formId===null?closest(node,'form'):
    formId.length<=budgets.identifierUnits?root.getElementById(formId):null);
   if(form&&prop(form,'namespaceURI')===htmlNamespace&&prop(form,'localName')==='form'){
    for(const [kind,value] of [['id',id],['name',name]])if(prototypeNames.has(value)){
     let basis='current-form-owner';
     if(tag==='input'&&/^(?:image)$/i.test(attr(node,'type')??''))continue;
     if(!ownForm){
      const {members,candidateNames,complete}=listedMembers(form);
      if(tag==='img'){
       if(!complete||candidateNames.has(value))continue;
       basis='legacy-image-ancestry';
      }else{
       if(!members.has(node))continue;
       basis='current-form-collection';
      }
     }
     collisionCount++;
     if(collisions.length<p.maxItems)collisions.push({fieldTag:tag,attribute:kind,identifier:clip(value),identifierTruncated:value.length>p.maxNameChars,formId:clip(attr(form,'id')),basis});
    }
   }
  }
  if(html&&relatedControls.has(tag)){
   // The form attribute applies to listed, reassociateable HTML controls.
   addRef(node,tag,'form',false,'form');
   if(tag==='input')addRef(node,tag,'list',false,'datalist');
   if(tag==='output')addRef(node,tag,'for',true);
  }
  if(html&&(tag==='td'||tag==='th')&&access.has(node,'headers'))addRef(node,tag,'headers',true,'th',closest(node,'table'));
  if(html&&(tag==='button'||tag==='input'))addRef(node,tag,'popovertarget',false,'popover');
  if(html&&tag==='button')addRef(node,tag,'commandfor',false);
  for(const attribute of ariaSingle)addRef(node,tag,attribute,false);
  for(const attribute of ariaMultiple)addRef(node,tag,attribute,true);
  const role=(attr(node,'role')??'').slice(0,100).trim().split(/[\t\n\f\r ]+/u)[0];
  const literalRole=interactiveRoles.has(role)?role:html&&tag==='button'?'button':tag==='a'&&access.has(node,'href')?'link':null;
  const declared=attr(node,'aria-label');
  const raw=declared??(literalRole&&(tag==='button'||tag==='a')?textLabel(node):null);
  if(literalRole&&raw!==null&&raw.length<=budgets.labelUnits){
   const key=normalized(raw).replace(/[\t\n\f\r ]+/gu,' ').trim();
   if(key)register(names,literalRole+'\0'+key,raw,{tag,role:literalRole,scanIndex,basis:declared===null?'shallow-dom-text':'aria-label'});
   if(invisible.test(raw))note('unicodeCues',{kind:'label-formatting-character',tag,scanIndex,label:preview(raw)});
  }else if(literalRole)skips.labelContentOmissions++;
  node=walker.nextNode();
 }
 const scanStop=!node?'end-of-tree':scanned>=p.scanLimit?'node-limit':'deadline';
 // Oversized IDs cannot equal references admitted under the same length cap.
 const idsIncomplete=!!node||idKeysOmitted>0;
 const duplicates=[];
 let duplicateCount=0,referenceClassified=0,indexEntriesClassified=0;
 for(const [id,row] of ids)if(row.count>1){
  duplicateCount++;
  if(duplicates.length<p.maxItems)duplicates.push({id:clip(id),idTruncated:id.length>p.maxNameChars,count:row.count,firstTag:row.firstTag});
 }
 const labelResults=labels.map(({_target,_tooLong,...row})=>{
  const count=_target===null?null:ids.get(_target)?.count||0;
  return {...row,forTruncated:_target===null||_target.length>p.maxNameChars,observedIdMatches:count,
   status:count===null?_tooLong?'identifier-too-long':'identifier-unavailable':count>1?'duplicate-target-id':idsIncomplete?'incomplete-scan':count===0?'unresolved-id':'single-id-observed'};
 });
 for(const {target,expected,relation,...item} of refs){
  if(performance.now()>=deadline)break;
  referenceClassified++;
  const hit=ids.get(target),kind=hit?.count>1?'duplicate-target-id':idsIncomplete?null:!hit?'unresolved-id':
   expected==='labelable'&&hit.element!==relation?'first-target-not-labelable':
   expected==='popover'&&(!hit.html||!access.has(hit.element,'popover'))?'unexpected-target-type':
   expected==='th'&&hit.html&&hit.firstTag==='th'&&(!relation||closest(hit.element,'table')!==relation)?'target-outside-table':
   expected&&expected!=='labelable'&&expected!=='popover'&&(!hit.html||hit.firstTag!==expected)?'unexpected-target-type':null;
  if(kind)note('referenceIssues',{...item,kind,target:preview(target),targetTruncated:target.length>Math.min(p.maxNameChars,96),
   observedIdMatches:hit?.count??0,...(hit?{firstTag:hit.firstTag,firstScanIndex:hit.scanIndex}:{}),...(expected?{expected}:{})});
  if(item.attribute==='aria-owns'&&hit?.count===1&&!idsIncomplete){
   const prior=owners.get(target);
   if(hit.scanIndex===item.scanIndex||prior!==undefined&&prior!==item.scanIndex)
    note('referenceIssues',{...item,kind:hit.scanIndex===item.scanIndex?'self-ownership-declaration':'multiple-ownership-declarations',target:preview(target),
     ...(prior===undefined?{}:{priorOwnerScanIndex:prior})});
   if(prior===undefined)owners.set(target,item.scanIndex);
  }
 }
 for(const [index,category] of [[normalizedIds,'unicodeCues'],[names,'repeatedLabels']]){
  for(const row of index.values()){
   if(performance.now()>=deadline)break;
   indexEntriesClassified++;
   if(row.count<2||category==='unicodeCues'&&!row.different)continue;
   const {first,different,...evidence}=row;
   note(category,{...evidence,kind:category==='unicodeCues'?'distinct-ids-nfkc-equivalent':different?'similar-labels-after-normalization':'same-observed-label',sample:preview(first)});
  }
 }
 const summariesTruncated=Object.entries(totals).some(([key,total])=>total>categories[key].length);
 const incomplete=idsIncomplete||overlong>0||Object.values(skips).some(Boolean)||referenceClassified<refs.length||indexEntriesClassified<normalizedIds.size+names.size||
  summariesTruncated||duplicateCount>duplicates.length||collisionCount>collisions.length||labelsCount>labels.length;
 return {kind:'dom-hazards',state:incomplete?'partial':'observed',identity:{url:location.href,document:String(performance.timeOrigin)},
  duplicateIds:duplicates,formNameCollisions:collisions,labels:labelResults,...categories,
  coverage:{scanned,scanLimit:p.scanLimit,scanTruncated:!!node,scanStop,overlongIdentifiers:overlong,idKeysOmitted,reflectedNamesObserved:reflectedNames,reflectedReferencesObserved:reflectedReferences,
   duplicateIdsObserved:duplicateCount,duplicateItemsTruncated:duplicateCount>duplicates.length,
   collisionsObserved:collisionCount,collisionItemsTruncated:collisionCount>collisions.length,labelsObserved:labelsCount,labelItemsTruncated:labelsCount>labels.length,
   totals,summariesTruncated,referenceClassified,referenceIndexed:refs.length,indexEntriesClassified,indexEntries:names.size+normalizedIds.size,
   openShadowHostsOutsideScan:openShadowHosts,childFrameOwnersOutsideScan:frames,skips,budgets,
   scope:shadowPath.length?'One selected open shadow tree; excludes nested roots and frames':'Current main document light DOM only; excludes shadow roots and child documents',
   meaning:'Counts refer to the inspected tree. Missing results are conclusive only for a complete in-bound ID index. Form collisions and label links include current native evidence. Reflected names are counted separately from ID declarations.',
   trust:'Native prototype access avoids legacy named properties. Main-world prototype integrity is unverified.'}};
}

const integer=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const int=(minimum,maximum)=>({type:'integer',minimum,maximum});
const selector={type:'string',minLength:1,maxLength:512,pattern:'\\S'};
const validSelector=value=>withinCodePoints(value,512)&&!!value.trim();
export const domHazards057Schemas={inspectDOMHazards:{type:'object',additionalProperties:false,not:{required:['shadowHost','shadowPath']},properties:{
 scanLimit:int(1,20000),maxItems:int(1,200),maxNameChars:int(1,512),budgetMs:int(1,1000),shadowHost:selector,
 shadowPath:{type:'array',minItems:1,maxItems:4,items:selector}
}}};
export const domHazards057Methods={async inspectDOMHazards(tabId,options={}){
 inspectData066(options,{maxBytes:16384,maxNodes:20,maxDepth:4,phase:'input'});
 const {scanLimit=5000,maxItems=50,maxNameChars=128,budgetMs=250,shadowHost,shadowPath}=options??{};
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!Object.hasOwn(domHazards057Schemas.inspectDOMHazards.properties,k))||
  !integer(scanLimit,1,20000)||!integer(maxItems,1,200)||!integer(maxNameChars,1,512)||!integer(budgetMs,1,1000)||
  shadowHost!==undefined&&(!validSelector(shadowHost)||shadowPath!==undefined)||
  shadowPath!==undefined&&(!Array.isArray(shadowPath)||!integer(shadowPath.length,1,4)||!shadowPath.every(validSelector)))
  throw Object.assign(Error('Invalid DOM hazard scope or budgets'),{code:'DOM_HAZARDS_INVALID',dispatch:'not-attempted',effectUnknown:false});
 const {result,before}=await boundPageObservation108(this,tabId,domHazards057Runtime,{scanLimit,maxItems,maxNameChars,budgetMs,
  ...(shadowHost===undefined?{}:{shadowHost}),...(shadowPath===undefined?{}:{shadowPath})});
 return {...result,source:{tabId,document:before.document,urlStable:true},feedback:{
  evidence:'Bounded DOM attributes and native label.control in the selected tree',authority:'none',intent:'unverified',
  impact:'Duplicate IDs and unresolved declarations can confuse lookup. Repeated labels can be valid. Unicode comparison is a cue; exact identifiers are unchanged.',
  nextSteps:[
   {method:'browser.preflight',reason:'Resolve the actual target with an explicit role, stable parent context or another independent locator; check the current count.'},
   {method:'browser.observeAria',reason:'Use the same unique scope selector to compare a compact accessibility snapshot.'},
   {method:'browser.observeRetained082',options:{source:'aria'},reason:'When the original is needed, retain it with the same selector. Release the handle with browser.readObservation082 when done.'}
  ]
 }};
}};
