import {domReader,withDOMReader} from './dom-native057.mjs';
import {scriptValue} from './script-data.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
// Bounded discovery and explicit caller-selected section reading over readBatch.
export function sectionScopeRuntime(p,domView=domReader()){
 const selectorBudget=Math.min(p.scanLimit*8,80000);let siblingChecks=0,selectorsUnavailable=0;
 const path=e=>{
  const unavailable=reason=>{selectorsUnavailable++;return {selector:null,selectorState:'unavailable',selectorReason:reason};};
  const parts=[];let chars=0;
  for(let n=e;n;n=domView(n).parentElement){
   if(parts.length>=64)return unavailable('ancestor-budget');
   let i=1;
   for(let x=domView(n).previousElementSibling;x;x=domView(x).previousElementSibling){
    if(siblingChecks>=selectorBudget)return unavailable('sibling-budget');
    siblingChecks++;
    if(domView(x).localName===domView(n).localName)i++;
   }
   if(typeof globalThis.CSS?.escape!=='function')return unavailable('css-escape-unavailable');
   const part=CSS.escape(domView(n).localName)+':nth-of-type('+i+')';
   chars+=part.length+(parts.length?3:0);
   if(chars>512)return unavailable('selector-length');
   parts.push(part);
  }
  return {selector:domView.path(e,parts.reverse()),selectorState:'available'};
 };
 let fieldTruncated=false;const clip=v=>{if(v==null)return null;v=String(v);let end=Math.min(v.length,p.maxValueChars);if(end>0&&end<v.length&&/[\uD800-\uDBFF]/.test(v[end-1])&&/[\uDC00-\uDFFF]/.test(v[end]))end--;if(end<v.length)fieldTruncated=true;return v.slice(0,end);};
 const root=document.querySelector(p.scope);if(!root)throw Error('Scope not found');if(document.querySelectorAll(p.scope).length!==1)throw Error('Scope must be unique');
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT),candidates=[];let el=root,scanned=0,truncated=false;
 while(el){if(scanned>=p.scanLimit){truncated=true;break;}scanned++;const tag=domView(el).localName,role=domView(el).getAttribute('role');if(['main','nav','article','section','aside','form','header','footer'].includes(tag)||['main','navigation','region','search','form','complementary'].includes(role)){if(candidates.length>=p.maxItems){truncated=true;break;}const id=domView(el).id||null,ariaLabel=domView(el).getAttribute('aria-label');candidates.push({...path(el),tag,role:clip(role),id:clip(id),ariaLabel:clip(ariaLabel),fieldTruncation:{role:typeof role==='string'&&role.length>p.maxValueChars,id:typeof id==='string'&&id.length>p.maxValueChars,ariaLabel:typeof ariaLabel==='string'&&ariaLabel.length>p.maxValueChars}});}el=walker.nextNode();}
 return {kind:'section-candidates',identity:{document:String(performance.timeOrigin),url:location.href},candidates,coverage:{scanned,truncated:truncated||fieldTruncated||selectorsUnavailable>0,selectorsUnavailable,siblingChecks,selectorBudget,listTruncated:truncated,fieldTruncated,fieldLimit:p.maxValueChars,scope:'Caller-selected main-document subtree; no frames or shadow roots',meaning:'DOM landmarks are candidates, not inferred relevance; includes navigation. Caller selects section selectors.',selector:'Point-in-time CSS path; may change with DOM mutations',total:null}};
}
const validString=(s,max=512)=>typeof s==='string'&&!!s.trim()&&withinCodePoints(s,max);
const keys=['selectedRecord','breadcrumb','parent','childrenSummary','controls','fullTree'];
const names=new Set(keys);
export const reading056Methods={
 async inspectSections(tabId,options={}){if(Object.keys(options).some(key=>!Object.hasOwn(reading056Schemas.inspectSections.properties,key)))throw Object.assign(Error('Unknown inspectSections option'),{code:'INVALID_SECTION_OPTIONS',dispatch:'not-attempted',effectUnknown:false});const {scope='body',maxItems=30,scanLimit=2000,maxValueChars=128}=options;if(!validString(scope)||!Number.isSafeInteger(maxItems)||maxItems<1||maxItems>100||!Number.isSafeInteger(scanLimit)||scanLimit<1||scanLimit>10000||!Number.isSafeInteger(maxValueChars)||maxValueChars<1||maxValueChars>1024)throw Error('Invalid section discovery options');const p={scope,maxItems,scanLimit,maxValueChars};return this.run(await this.targetCode(tabId,`return target.evaluate(${withDOMReader(sectionScopeRuntime,1)},${scriptValue(p)});`));},
 async readSections(tabId,{sections,includeFullTree=false,...limits}={}){
  if(!sections||typeof sections!=='object'||Array.isArray(sections)||!Object.keys(sections).length||Object.keys(sections).some(k=>!names.has(k))||typeof includeFullTree!=='boolean'||sections.fullTree!==undefined&&!includeFullTree)throw Error('Invalid section selection; fullTree requires includeFullTree');
  const pairs=Object.entries(sections);for(const [name,recipe] of pairs)if(!recipe||typeof recipe!=='object'||Array.isArray(recipe)||!validString(recipe.scope)||!validString(recipe.rowSelector)||!recipe.fields||typeof recipe.fields!=='object'||Array.isArray(recipe.fields)||!Object.keys(recipe.fields).length)throw Error('Each section requires explicit scope, rowSelector and fields: '+name);
  const allowed=['maxChars','maxBytes','maxVisited','maxMs','maxFieldChars','maxRows'];if(Object.keys(limits).some(k=>!allowed.includes(k)))throw Error('Invalid section limits');
  if(limits.maxRows!==undefined&&(!Number.isSafeInteger(limits.maxRows)||limits.maxRows<1||limits.maxRows>500))throw Error('Invalid maxRows');
  for(const [,recipe] of pairs)if(recipe.maxRows!==undefined&&(!Number.isSafeInteger(recipe.maxRows)||recipe.maxRows<1||recipe.maxRows>500))throw Error('Invalid section maxRows');
  const effective=recipe=>Math.min(recipe.maxRows??50,limits.maxRows??500);
  const batch=await this.readBatch(tabId,pairs.map(([id,recipe])=>({id,type:'extract',recipe:{...recipe,maxRows:effective(recipe)}})),limits);return {kind:'section-read',sections:pairs.map(([name,recipe],index)=>{const status=batch.itemStatuses?.[index];return {name,maxRows:effective(recipe),status:status?.status??'unknown',...(status?.reason?{reason:status.reason}:{}),...(status?.resultIndex!==undefined?{result:batch.results?.[status.resultIndex]?.result}: {})};}),identity:batch.identity,identityAfter:batch.identityAfter,coverage:{...batch.coverage,rowBudget:'maxRows is a per-section ceiling; each recipe uses min(recipe.maxRows or 50, top-level maxRows or 500). Other batch budgets are shared across sections.',selection:'Only explicit caller-provided sections; no relevance inference or automatic omission. fullTree requires explicit opt-in.',scopeSemantics:'readBatch extraction chooses the first matching scope; caller should provide a unique selector',completeness:'Source DOM only; consult each section and shared coverage; virtualized records, frames and shadow roots omitted.'}};
 }
};
const string={type:'string',minLength:1,maxLength:512,pattern:'\\S'},integer=(a,b)=>({type:'integer',minimum:a,maximum:b});
const fieldSpec={
 type:'object',additionalProperties:false,
 properties:{kind:{enum:['text','href','datetime','attr','value','visible']},selector:string,attribute:{type:'string',pattern:'^[a-zA-Z_:][a-zA-Z0-9_.:-]{0,127}$'}},
 allOf:[{if:{required:['kind'],properties:{kind:{const:'attr'}}},then:{required:['attribute']}}]
};
const recipe={type:'object',required:['scope','rowSelector','fields'],properties:{
 scope:string,rowSelector:string,
 fields:{type:'object',minProperties:1,maxProperties:24,propertyNames:{pattern:'^[A-Za-z][A-Za-z0-9_]{0,63}$'},additionalProperties:fieldSpec},
 stableKey:{type:'string',pattern:'^[A-Za-z][A-Za-z0-9_]{0,63}$',description:'Must be the exact name of an existing field in this recipe. Verified before collection.'},
 maxRows:integer(1,500)
},additionalProperties:false};
const sectionProperties=Object.fromEntries(keys.map(k=>[k,recipe]));
export const reading056Schemas={inspectSections:{type:'object',additionalProperties:false,properties:{scope:string,maxItems:integer(1,100),scanLimit:integer(1,10000),maxValueChars:integer(1,1024)}},readSections:{type:'object',additionalProperties:false,required:['sections'],properties:{sections:{type:'object',additionalProperties:false,minProperties:1,properties:sectionProperties},includeFullTree:{type:'boolean'},maxChars:integer(1,200000),maxBytes:integer(1024,262144),maxVisited:integer(1,100000),maxMs:integer(1,5000),maxFieldChars:integer(1,200000),maxRows:integer(1,500)},allOf:[{if:{properties:{sections:{required:['fullTree']}},required:['sections']},then:{required:['includeFullTree'],properties:{includeFullTree:{const:true}}}}]}};
