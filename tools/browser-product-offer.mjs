import {merchantClock} from './market-clock.mjs';
import {paintRisk} from './text-paint.mjs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {scriptValue} from './script-data.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';
import {runTargetRead} from './browser-read-failure.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {pageContentTrust108} from './page-safety108.mjs';
import {inspectObservationSource} from './observation-source.mjs';
import {projectedReadSources} from './result-completeness086.mjs';

import {currencyCode,decimalEvidence,priceCandidates,resolveIskUnit} from './offer-money.mjs';

const priceKinds=['current-price','former-price'];
const selectorText={type:'string',description:'Unique DOM CSS selector in the indicated scope. Playwright engines and >> nth= are unsupported.',minLength:1,maxLength:512,pattern:'\\S'};
const typedObject=(properties,required)=>({type:'object',additionalProperties:false,properties,required});
const priceParts=typedObject({major:selectorText,minor:selectorText,currency:selectorText},['major','currency']);
const contextFields=['market','delivery-area','fulfilment','billing-currency','account-status','membership','stock-source','validity'];
const evidenceKinds=['sku','ean','variant','seller','tax','unit','quantity','condition','price-condition','currency-code','branch','branch-stock','delivery-charge',...contextFields];
const stockEvidenceKinds=['branch','branch-stock','stock-source','fulfilment','pickup'];
export const productOfferSchema=typedObject({
 selector:selectorText,
 offerOwnerSelector:{...selectorText,description:'Explicit owner for price and evidence when a generic or nested card has no clear shared structure. Each selected field must resolve to the same owner inside the selected card.'},
 stockRecordSelector:{...selectorText,description:'Selector identifying each separate branch or fulfilment record inside the offer. If omitted, native rows, explicitly identified branch nodes or direct sibling fields establish local scope.'},
 priceLocale:{type:'string',minLength:2,maxLength:64,description:'Known locale of the displayed price; otherwise the selected field language may resolve ambiguous separators.'},
 accountingNegative:{type:'boolean',description:'Interpret parentheses as negative only for an explicitly established accounting convention.'},
 verifyOffer:typedObject({
  expected:typedObject(Object.fromEntries(evidenceKinds.map(kind=>[kind,{type:'string',minLength:1,maxLength:256}]))),
  minimumStock:typedObject({kind:{enum:['branch-stock','seller-stock','supplier-stock']},units:{type:'integer',minimum:1,maximum:1000000000}},['kind','units']),
  currencyCode:{type:'string',pattern:'^[A-Z]{3}$'},
  expectedOrigin:{type:'string',minLength:8,maxLength:512,description:'Exact HTTP(S) origin expected after navigation, for example https://shop.example. A consent or login redirect cannot satisfy this check.'},
  expectedProductUrls:{type:'array',minItems:1,maxItems:8,uniqueItems:true,
   description:'Approved exact product destinations including origin and path. Use normalized HTTP(S) URLs without credentials, query or fragment. Pin variant query evidence separately.',
   items:{type:'string',minLength:8,maxLength:2048}},
  priceReference:{...typedObject({
   attribute:{type:'string',pattern:'^data-[a-z0-9][a-z0-9_.-]{0,62}$'},
   expected:{type:'string',minLength:1,maxLength:256,pattern:'\\S'}
  },['attribute','expected']),description:'Verify a known public quote or variant identifier directly on every selected current price node. Exact string comparison. Never use private identifiers.'},
  generationReference:{...typedObject({
   attribute:{type:'string',pattern:'^data-[a-z0-9][a-z0-9_.-]{0,62}$'},
   expected:{type:'string',minLength:1,maxLength:256,pattern:'\\S'}
  },['attribute','expected']),description:'Match an independent public selection generation on each current price and, with minimumStock, its stock record. Supply the intended turn before reading. A stable SKU or quote alone cannot distinguish A to B to A.'},
  expectedPublicVariant:{type:'string',minLength:1,maxLength:256,description:'Expected value of the explicitly selected public variant query key. It may differ from the displayed variant value.'},
  minimumTzdb:{type:'string',minLength:5,maxLength:5,pattern:'^[0-9]{4}[a-z]$',description:'With validTodayIn only. Withhold a decision below this local IANA rules release.'},
  validTodayIn:{type:'string',minLength:1,maxLength:96,description:'Require an observed validity field equal to today (YYYY-MM-DD) in this IANA zone using the host instant and newer available local rules. A day label, not an expiry interval. Rechecked before dependent steps.'},
  requirePriceReference:{type:'boolean',description:'Refuse comparison until a public reference on the current price is supplied and matched. For dynamic variants and sellers.'},
  resumePolicy:{enum:['historical','revalidate'],description:'Revalidate the price at resume and before each dependent workflow read or action, including after waits. Changed or unresolved evidence requires invalidating the earlier read.'},
  acceptQualifiedPrice:{type:'boolean',description:'Allow explicitly labelled price conditions when the expected price-condition or unit is corroborated.'}
 }),
 fields:{type:'array',minItems:1,maxItems:12,items:{...typedObject({
  kind:{enum:[...evidenceKinds,...priceKinds,'discount','order-limit','loyalty-points','seller-stock','supplier-stock','stock-variant','stock-seller','pickup','access-marker']},
  selector:selectorText,
  currencyHint:{type:'string',pattern:'^[A-Z]{3}$',description:'Caller-supplied currency for a price field without a printed currency. Independent currency evidence is still required for verification.'},
  source:{enum:['rendered-text','native-aria','price-parts','selected-option','checked-radio']},
  parts:priceParts,
  priceContextSelector:{...selectorText,description:'Closest containing element within the offer for a price label or terms. A separate amount in this context leaves the association unverified.'}
 },['kind','selector']),allOf:[
  {if:{required:['source'],properties:{source:{enum:['price-parts','native-aria']}}},then:{properties:{kind:{enum:priceKinds}}}},
  {if:{required:['source'],properties:{source:{const:'price-parts'}}},then:{required:['parts']},else:{not:{required:['parts']}}},
  {if:{required:['currencyHint']},then:{properties:{kind:{enum:priceKinds},source:{enum:['rendered-text','native-aria']}}}},
  {if:{required:['priceContextSelector']},then:{properties:{kind:{enum:priceKinds}}}},
  {if:{required:['source'],properties:{source:{enum:['selected-option','checked-radio']}}},then:{properties:{kind:{const:'variant'}}}}
 ]}},
 publicVariantQueryKey:{type:'string',maxLength:64,pattern:'^[A-Za-z0-9_.-]+$',description:'One explicitly selected public variant key. Omit for sensitive or unknown query state.'}
},['selector','fields']);
const Ajv=createRequire(new URL('../runtime/package.json',import.meta.url))('ajv');
const validate=new Ajv({strict:false,allErrors:true}).compile(productOfferSchema);
export function validateProductOffer(request){
 inspectData066(request,{maxBytes:48*1024,maxNodes:256,maxDepth:8,phase:'input'});
 if(!validate(request))throw schemaFailure082(validate.errors,{method:'readProductOffer',schemaId:'browser.readProductOffer'});
 if(request.priceLocale!==undefined){
  let supported=false;
  try{supported=Intl.NumberFormat.supportedLocalesOf([request.priceLocale]).length>0;}catch{}
  if(!supported)throw Object.assign(Error('priceLocale must be a supported BCP 47 locale'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 }
 if(request.verifyOffer?.currencyCode&&!currencyCode(request.verifyOffer.currencyCode))
  throw Object.assign(Error('verifyOffer.currencyCode must be a recognized ISO currency'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 if(request.fields.some(field=>field.currencyHint&&!currencyCode(field.currencyHint)))
  throw Object.assign(Error('currencyHint must be a recognized ISO currency'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 const origin=request.verifyOffer?.expectedOrigin;
 if(origin!==undefined){
  let parsed;
  try{parsed=new URL(origin);}catch{}
  if(!parsed||!['https:','http:'].includes(parsed.protocol)||parsed.origin!==origin)
   throw Object.assign(Error('expectedOrigin must be an exact normalized HTTP(S) origin'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 }
 for(const value of request.verifyOffer?.expectedProductUrls??[]){
  let url;
  try{url=new URL(value);}catch{}
  if(!url||!['https:','http:'].includes(url.protocol)||value!==url.origin+url.pathname||
     origin!==undefined&&origin!==url.origin)
   throw Object.assign(Error('expectedProductUrls requires exact normalized HTTP(S) origin and path consistent with expectedOrigin'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 }
 const zone=request.verifyOffer?.validTodayIn;
 if(zone===undefined&&request.verifyOffer?.minimumTzdb!==undefined)
  throw Object.assign(Error('minimumTzdb requires validTodayIn'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 if(zone!==undefined){
  try{offerDay(zone);}
  catch{throw Object.assign(Error('validTodayIn requires a supported named time zone'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});}
 }
 const stock=request.verifyOffer?.minimumStock;
 const expected=request.verifyOffer?.expected;
 if([...Object.values(expected??{}),request.verifyOffer?.priceReference?.expected,request.verifyOffer?.generationReference?.expected,request.verifyOffer?.expectedPublicVariant]
    .some(value=>value!==undefined&&(!value.isWellFormed()||!value.replace(/[\s\p{Default_Ignorable_Code_Point}]/gu,''))))
  throw Object.assign(Error('Expected offer evidence must contain a usable identifier or value'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 if(request.fields.some(f=>f.kind==='stock-seller')&&(!stock||!expected?.seller))
  throw Object.assign(Error('stock-seller requires minimumStock and expected seller'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 if(stock&&(!request.stockRecordSelector||!expected?.['stock-source']||!expected.variant||stock.kind==='branch-stock'&&!expected.branch))
  throw Object.assign(Error('minimumStock requires stockRecordSelector, expected variant and stock-source, and the expected branch for branch stock'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 return request;
}

// Keep DOM fields within the single caller-selected light-DOM card. The
// renderer checks full URL continuity without returning the full URL.
function sampleOffer(request,inspectSource,paintRisk,decimalEvidence){
 // A purchase form can contain controls named after DOM methods or ancestry
 // properties. Use prototype access for the scope, traversal and evidence.
 const ep=Element.prototype,np=Node.prototype;
 const parentOf=Function.call.bind(Object.getOwnPropertyDescriptor(np,'parentElement').get);
 const assigned=Object.getOwnPropertyDescriptor(ep,'assignedSlot')?.get;
 const attr=(el,name)=>el?ep.getAttribute.call(el,name):null;
 const nearest=(el,s)=>el?ep.closest.call(el,s):null;
 const insideCard=el=>np.contains.call(card.node,el);
 const geometryOf=el=>ep.getBoundingClientRect.call(el);
 const titleOf=el=>attr(el,'title')??'';
 const result={state:'observed',source:{document:String(performance.timeOrigin),origin:/^https?:$/.test(location.protocol)?location.origin:null,language:(document.documentElement?.lang??'').slice(0,64)||null},
  observedAt:new Date().toISOString()};
 const url=new URL(location.href);
 result.source.url=['http:','https:'].includes(url.protocol)?url.origin+url.pathname:url.protocol;
 if(result.source.url.length>2048)result.source.url=null;
 function select(root,selector){
  try{
   const matches=(root===document?Document.prototype:ep).querySelectorAll.call(root,selector);
   return matches.length===1?{node:matches[0]}:
    {state:matches.length?'scope-ambiguous':'scope-not-found',matches:matches.length};
  }catch(error){if(error.name==='SyntaxError')return {state:'invalid-selector',next:'Use a unique DOM CSS selector without Playwright engines or >> nth=. Check the card and field scopes separately.'};throw error;}
 }
 // Kept identical across standalone serialized page entry points.
 const viewportOverflow=n=>{
  if(n!==document.body||n?.localName!=='body')return false;
  const html=getComputedStyle(document.documentElement);
  return html.overflowX==='visible'&&html.overflowY==='visible'&&
   ![html,getComputedStyle(n)].some(css=>/\b(?:paint|layout|strict|content|size|inline-size)\b/.test(css.contain));
 };
 const paintClip=s=>/\b(?:paint|strict|content)\b/.test(s.contain);
 // Standalone page functions cannot capture imports. Parity is checked by repair-0557.
 const obscured=s=>{
  if(s.display==='contents')return false;
  if(/opacity\(0(?:\.0+)?%?\)/u.test(s.filter))return true;
  if(!s.maskImage||s.maskImage==='none')return false;
  // Accept only full-size, opaque alpha layers with additive compositing.
  const every=(val,pattern)=>!val||val.split(',').every(t=>pattern.test(t.trim()));
  const layers=s.maskImage.replace(/rgb\(\d+, \d+, \d+\)(?: -?\d+(?:\.\d+)?(?:%|px)){0,2}/gu,'opaque')
   .replace(/linear-gradient\((?:to (?:right|left|top|bottom)|\d+(?:\.\d+)?deg), /gu,'linear-gradient(');
  return !every(s.maskMode,/^(alpha|match-source)$/u)||!every(s.maskSize,/^auto$/u)||
   !every(s.maskRepeat,/^repeat$/u)||!every(s.maskComposite,/^add$/u)||
   !/^linear-gradient\(opaque(?:, opaque)+\)(?:, linear-gradient\(opaque(?:, opaque)+\))*$/u.test(layers);
 };
 const visibilityOptions={opacityProperty:true,visibilityProperty:true};
 function visible(node){
  if(ep.checkVisibility)return ep.checkVisibility.call(node,visibilityOptions);
  if(!ep.getClientRects.call(node).length||getComputedStyle(node).visibility!=='visible')return false;
  for(let parent=node;parent;parent=parentOf(parent))if(Number(getComputedStyle(parent).opacity)===0)return false;
  return true;
 }
 const accessibleScope=node=>visible(node)||getComputedStyle(node).display==='contents';
 const bounded=text=>text.length>512?{state:'field-text-limit'}:text.trim()?{state:'observed',text:text.toWellFormed()}:{state:'empty'};
 const sourceBudget={source:'aria',limits:{nodes:250,attributes:500,codeUnits:8192,scanMs:50}};
 function declaredRoleLabel(node){
  const raw=attr(node,'aria-labelledby')??'';
  if(raw.length>512)return {state:'aria-source-limit'};
  const refs=[...new Set(raw.trim().split(/\s+/u).filter(Boolean))];
  if(refs.length>8)return {state:'aria-source-limit'};
  const texts=[];
  for(const id of refs){
   const labelNode=np.getRootNode.call(node).getElementById(id);
   if(!labelNode)continue;
   texts.push(labelNode);
  }
  const explicit=attr(node,'aria-label')??'';
  const labels=node.labels;
  if((labels?.length??0)>8)return {state:'aria-source-limit'};
  const associated=[...new Set([...texts,...(labels??[])])];
  if(associated.some(el=>inspectSource(el,sourceBudget).error))return {state:'aria-source-limit'};
  const values=associated.map(el=>el.contains(node)?
   [...el.childNodes].filter(child=>!child.contains(node)).map(child=>child.textContent??'').join(' '):
   el.textContent??'');
  return bounded([explicit,...values].filter(Boolean).join(' '));
 }
 const composedParent=el=>assigned?.call(el)??parentOf(el)??np.getRootNode.call(el)?.host;
 function visibleText(node,omit,recordMarker,generated,checkPaint=false,contributes,onBox){
  // Include local rendered qualifiers only when requested. Preserve numeric
  // extraction and never concatenate generated digits with the amount.
  function pseudo(element,side){
   if(!generated&&!recordMarker)return;
   const css=getComputedStyle(element,side),text=css.content;
   if(!text||text==='none'||text==='normal'||text==='""'||css.display==='none'||css.visibility!=='visible'||Number(css.opacity)===0)return;
   const value=/^"([^"\\]{1,128})"$/u.exec(text)?.[1];
   if(!value){overBudget='generated-content';return;}
   if(generated)generated.push(value);
   if(recordMarker){filtered=true;chunks.push(' ',value,' ');}
  }
  if(!accessibleScope(node)&&getComputedStyle(node).visibility==='visible')return {state:'not-css-visible'};
  const admission=inspectSource(node,sourceBudget);
  if(admission.error)return {state:'field-source-limit',reason:admission.error};
  const deadline=performance.now()+sourceBudget.limits.scanMs;
  const range=document.createRange(),chunks=[];
  let filtered=!visible(node)||!!omit,seenVisible=false,overBudget=false;
  let budget=sourceBudget.limits.nodes,characters=sourceBudget.limits.codeUnits;
  function collect(element){
   if(--budget<0||performance.now()>=deadline){overBudget=budget<0?'nodes':'time';return;}
   if(element===omit)return;
   if(recordMarker&&element!==node&&(ep.matches.call(element,recordMarker)||request.offerOwnerSelector&&ep.matches.call(element,request.offerOwnerSelector))){filtered=true;chunks.push(' ');return;}
   if(/^(?:SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(element.tagName))return;
   const style=getComputedStyle(element),boxless=style.display==='contents';
   if(style.display==='none')return;
   if(!boxless&&(style.contentVisibility==='hidden'||Number(style.opacity)===0||obscured(style))){
    filtered=true;
    if(!boxless&&ep.getClientRects.call(element).length)chunks.push(' ');
    return;
   }
   const selfVisible=visible(element),block=element.namespaceURI!=='http://www.w3.org/2000/svg'&&!boxless&&!style.display.startsWith('inline')&&style.display!=='ruby';
   if(!selfVisible){
    filtered=true;
    if(!boxless&&style.visibility==='visible')return;
   }else {seenVisible=true;onBox?.(element);}
   if(block||element.tagName==='BR')chunks.push('\n');
   pseudo(element,'::before');
   let children=element.childNodes;
   if(element.shadowRoot){children=element.shadowRoot.childNodes;filtered=true;}
   if(element.localName==='slot'&&element.assignedNodes){
    const assigned=element.assignedNodes();
    if(assigned.length){children=assigned;filtered=true;}
   }
   for(const child of children){
    if(overBudget)break;
    if(child.nodeType===1)collect(child);
    if(child.nodeType!==3||style.visibility!=='visible')continue;
    if(--budget<0||(characters-=child.length)<0){overBudget=budget<0?'nodes':'text';break;}
    range.selectNodeContents(child);
    if((selfVisible||boxless)&&Array.from(range.getClientRects()).some(rect=>rect.width>0&&rect.height>0)){
     if(checkPaint&&child.nodeValue.trim()&&Array.from(range.getClientRects()).some(rect=>
       rect.width>0&&rect.height>0&&paintRisk(element,rect,obscured,composedParent,true)))paintUncertain=true;
     if(child.nodeValue.trim()){contributes?.(element);onBox?.(element);}
     chunks.push(child.nodeValue);
     seenVisible=true;
    }else if(child.nodeValue.trim())filtered=true;
   }
   pseudo(element,'::after');
   if(block)chunks.push('\n');
  }
  // A display:contents node has no box of its own. Its text still inherits
  // non-rendering ancestors and composited opacity.
  for(let parent=composedParent(node);parent;parent=composedParent(parent)){
   if(performance.now()>=deadline)return {state:'field-source-limit',reason:'time'};
   const style=getComputedStyle(parent);
   if(style.display==='none'||style.display!=='contents'&&(style.contentVisibility==='hidden'||Number(style.opacity)===0||obscured(style)))return {state:'not-css-visible'};
  }
  let paintUncertain=false;
  collect(node);
  if(paintUncertain)return {state:'not-css-visible',reason:'text-paint-unverified'};
  if(overBudget)return {state:'field-source-limit',reason:overBudget};
  if(!seenVisible)return {state:'not-css-visible'};
  if(recordMarker&&onBox){
   // A compact row can glue store, badge and variant names together. Read
   // both views. The separated one can veto, never supply, the selected count.
   // Preserve split negatives in the joined view ("není " + "skladem")
   // and split counts ("1" + "0 ks reserved"). A complete zero reservation
   // badge between text labels keeps its own two boundaries.
   const compact=chunks.join('').trim(),spaced=chunks.join(' ').replace(/\s+/gu,' ').trim();
   const rendered=!filtered&&typeof node.innerText==='string'?node.innerText:compact;
   const value=bounded(rendered);
   if(value.state!=='observed'||spaced===rendered.replace(/\s+/gu,' ').trim())return value;
   if(spaced.length>1024)return {state:'field-text-limit'};
   const zero=/^\s*0 (?:ks |kusů |units? |items? )?(?:reserved|(?:za)?rezervováno)\s*$/iu;
   let joined='';
   for(const chunk of chunks){
    if(zero.test(chunk)&&!/[.,\p{N}]$/u.test(joined.trimEnd()))joined+=' '+chunk+' ';
    else joined+=chunk;
   }
   return {state:'observed',text:compact===rendered.trim()?joined.trim().toWellFormed():value.text,stockPhrases:spaced.toWellFormed()};
  }
  if(filtered||typeof node.innerText!=='string')return {...bounded(chunks.join('').trim()),textSource:'css-filtered-dom-text'};
  return bounded(node.innerText);
 }
function priceLimit(read,limitStage){
 if(read?.state==='field-text-limit'||read?.state==='field-source-limit'||read?.state==='aria-source-limit')
 return {state:read.state,reason:read.reason??read.state,limitStage};
}
function priceWitness(node){
  const label=attr(node,'aria-label');
  const explicit='sup.fraction,sup[class*="cent" i],sup[class*="fraction" i],.a-price-fraction,[data-price-fraction],[class*="price__after" i]';
  const selectors='sup,'+explicit;
  const minor=select(node,selectors);
  const value=minor.node?visibleText(minor.node):null;
  const major=value?.state==='observed'?visibleText(node,minor.node):null;
 // A missing digit group and one we failed to inspect are different.
 // Plain innerText can be "12000" for a 120 + 00 superscript price.
 const limit=priceLimit(value,'minor-price')??priceLimit(major,'major-price');
 if(limit)return limit;
  return {
   ...(label&&label.length<=256?{declaredLabel:label.toWellFormed()}:{}),
   ...(value?.state==='observed'&&/^\p{Nd}{1,4}$/u.test(value.text)?
    {minorFragment:value.text,minorRole:ep.matches.call(minor.node,'[role="doc-noteref"]')||
     (nearest(minor.node,'a, [role="doc-noteref"], [role="link"]')?.contains(node)===false)||
     ep.querySelector.call(minor.node,'a, [role="doc-noteref"], [role="link"]')?'reference':ep.matches.call(minor.node,explicit)?'fraction':'unlabelled-superscript',...(major?.state==='observed'?{majorFragment:major.text}:{})}:{}),
   ...(ep.matches.call(node,`${selectors},[class*="price__after" i]`)?{priceFragment:true}:{})
  };
 }
 function struckDescendants(node){
  const inspection=inspectSource(node,sourceBudget);
  if(inspection.error)return {state:'field-source-limit',reason:inspection.error};
  const deadline=performance.now()+sourceBudget.limits.scanMs;
  const text=[];
  for(const element of ep.querySelectorAll.call(node,'*')){
   if(performance.now()>=deadline)return {state:'field-source-limit',reason:'time'};
   if(text.length>=8)return {state:'unavailable'};
   if(!ep.matches.call(element,'s,del,strike,[role~="deletion" i]')&&!getComputedStyle(element).textDecorationLine.includes('line-through'))continue;
   if(!visible(element))continue;
   const sample=visibleText(element);
   if(priceLimit(sample,'former-price'))return sample;
   if(sample.state==='observed'&&/\p{Nd}/u.test(sample.text))text.push(sample.text);
  }
  return {state:'observed',text};
 }
 const card=select(document,request.selector);
 if(!card.node)return {...result,...card};
 if(!accessibleScope(card.node)&&getComputedStyle(card.node).visibility==='visible')return {...result,state:'not-css-visible'};
 const owners=new Map([[card.node,0]]);
 const stockRecords=new Map();
 const ownerSelector=request.offerOwnerSelector??'article, section, li, [itemtype$="/Offer"], [itemtype$="/Product"], [data-offer-id], [data-product-id]';
 function ownerFor(node){
  try{
   const owner=nearest(node,ownerSelector);
   if(owner&&insideCard(owner)&&(request.offerOwnerSelector||owner!==card.node||parentOf(node)===owner)){
    if(!owners.has(owner))owners.set(owner,owners.size);
    return owners.get(owner);
   }
   if(request.offerOwnerSelector)return null;
   // A generic container may span multiple cards at any nesting depth.
   // For verified results only infer grouping between direct sibling fields.
   const parent=parentOf(node);
   if(!parent||!insideCard(parent))return null;
   if(!owners.has(parent))owners.set(parent,owners.size);
   return owners.get(parent);
  }catch{return null;}
 }
 function stockRecordFor(node){
  const marker=request.stockRecordSelector??'tr,[role="row"],[data-branch-id],[data-store-id],[data-stock-record],li';
  let record;
  try{record=nearest(node,marker)??(request.stockRecordSelector?null:parentOf(node));}
  catch{return null;}
  if(!record||!insideCard(record))return null;
  if(!stockRecords.has(record))stockRecords.set(record,stockRecords.size);
  return stockRecords.get(record);
 }
 const key=request.publicVariantQueryKey;
 if(key!==undefined){
  const values=url.searchParams.getAll(key);
  result.publicVariant={key,state:values.length>1?'ambiguous':values.length===0?'absent':values[0].length>256?'value-limit':values[0]?'observed':'empty',
   ...(values.length===1&&values[0]&&values[0].length<=256?{value:values[0]}:{})};
 }
 result.fields=request.fields.map(({kind,selector,source='rendered-text',parts,priceContextSelector})=>{
  const descriptor={kind,selector,source};
  const field=select(card.node,selector);
  if(!field.node)return {...descriptor,...field};
  descriptor.owner=ownerFor(field.node);
  // A sibling spinner outside the selected evidence is not a readiness signal.
  if(nearest(field.node,'[aria-busy="true" i]'))descriptor.updatePending=true;
  const verification=request.verifyOffer,turn=verification?.generationReference;
  // A rendered identifier can lose a direction override (e.g. in Firefox).
  // Do not export hidden markup or turn a directional control into equality.
  if(['sku','ean'].includes(kind)){
   const admission=inspectSource(field.node,sourceBudget);
   if(admission.error)return {...descriptor,state:'field-source-limit',reason:admission.error};
   if(/\p{Bidi_Control}/u.test(field.node.textContent??''))descriptor.identityControl='bidirectional';
  }
  const decisive=kind==='current-price'||kind==='currency-code'||Object.hasOwn(verification?.expected??{},kind)||
   !!verification?.validTodayIn&&kind==='validity'||!!verification?.minimumStock&&
   ['branch','branch-stock','stock-source','stock-variant','stock-seller','seller','variant','fulfilment','pickup','seller-stock','supplier-stock'].includes(kind);
  if(turn&&(kind==='current-price'||kind===request.verifyOffer.minimumStock?.kind)){
   let node=field.node;
   if(kind!=='current-price'){
    try{node=nearest(field.node,request.stockRecordSelector);}
    catch{node=null;}
   }
   const value=node&&insideCard(node)?attr(node,turn.attribute):null;
   // The row must carry its own revision. A stale child can refute it.
   const own=attr(field.node,turn.attribute);
   descriptor.generationState=value===null?'missing':value===turn.expected&&(own===null||own===value)?'matched':'conflict';
  }
  const reference=request.verifyOffer?.priceReference;
  if(kind==='current-price'&&reference){
   const value=attr(field.node,reference.attribute);
   descriptor.referenceState=value===null?'missing':value===reference.expected?'matched':'conflict';
  }
  // A parent can supply a revision, but an explicit older revision of a
  // contributing fragment vetoes it. Never inspect unrelated siblings here.
  const checkedPath=new Set(),fieldLabels=new Set();
  const provenance=element=>{
   if(!verification||!decisive)return;
   for(let n=element;n&&n!==card.node&&!checkedPath.has(n);n=composedParent(n)){
    if(checkedPath.size>=512){descriptor.provenanceIncomplete=true;break;}
    checkedPath.add(n);
    if(['branch','stock-source','stock-variant','stock-seller','seller','variant'].includes(kind)&&
        (n===field.node||np.contains.call(field.node,n))&&ep.hasAttribute.call(n,'aria-label')&&attr(n,'aria-label').trim())
     fieldLabels.add(attr(n,'aria-label'));
    if(attr(n,'aria-busy')?.trim().toLowerCase()==='true')descriptor.updatePending=true;
    if(turn&&ep.hasAttribute.call(n,turn.attribute)&&attr(n,turn.attribute)!==turn.expected)descriptor.generationState='conflict';
    if(kind==='current-price'&&reference&&ep.hasAttribute.call(n,reference.attribute)&&attr(n,reference.attribute)!==reference.expected)
     descriptor.referenceState='conflict';
   }
  };
  provenance(field.node);
  if(['branch','branch-stock','stock-source','stock-variant','stock-seller','seller','variant','fulfilment','pickup','seller-stock','supplier-stock'].includes(kind)){
   descriptor.stockRecord=stockRecordFor(field.node);
   if(['branch-stock','seller-stock','supplier-stock'].includes(kind)){
    const marker=request.stockRecordSelector??'tr,[role="row"],[data-branch-id],[data-store-id],[data-stock-record],li';
    const row=descriptor.stockRecord==null?null:nearest(field.node,marker)??parentOf(field.node);
    const parts=[attr(field.node,'aria-label'),titleOf(field.node),attr(row,'aria-label'),titleOf(row),attr(nearest(field.node,'[data-stock-source]'),'data-stock-source')];
    const sources=[field.node.previousElementSibling,field.node.nextElementSibling].filter(n=>n&&stockRecordFor(n)===descriptor.stockRecord);
    if(row&&insideCard(row))sources.push(row);
    // Follow rendered children, open roots and assigned slots in the same
    // stock record. A boxless icon can still name painted text. A name is
    // negative evidence only and cannot supply an affirmative stock count.
    const icons=new Set(),inspected=new Set();
    let contextLimit;
    const incomplete=(reason,state='field-source-limit')=>{
     contextLimit??={state,reason,limitStage:'stock-context'};
    };
    function observeIcon(node){
     for(let icon=node;icon&&icon!==row&&!inspected.has(icon);icon=composedParent(icon)){
      if(inspected.size>=512){incomplete('nodes');return;}
      inspected.add(icon);
      if(!ep.matches.call(icon,'img,svg,[role="img"],[role="status"],[aria-label],[aria-labelledby],[title]'))continue;
      let hidden=false,owner=icon;
      while(owner&&owner!==row){
       if(attr(owner,'aria-hidden')?.toLowerCase()==='true'||ep.matches.call(owner,marker)){hidden=true;break;}
       owner=composedParent(owner);
      }
      if(!hidden&&owner&&owner===row)icons.add(icon);
     }
    }
    for(const n of sources){
     const result=visibleText(n,undefined,marker,undefined,false,undefined,n===row?observeIcon:undefined);
     if(result.state==='observed'){
      parts.push(result.text);
      if(result.stockPhrases)parts.push(result.stockPhrases);
     }
     else if(!['empty','not-css-visible'].includes(result.state))incomplete(result.reason??result.state,result.state);
    }
    if(icons.size>32)incomplete('icons');
    for(const icon of Array.from(icons).slice(0,32)){
     const name=declaredRoleLabel(icon);
     if(name.state==='observed')parts.push(name.text);
     else if(name.state!=='empty')incomplete(name.reason??name.state,name.state);
     parts.push(attr(icon,'alt'),attr(icon,'title'),ep.querySelector.call(icon,':scope > title')?.textContent);
    }
    const raw=parts.filter(Boolean).join(' ');
    // Strip explicit negatives only at whole-token boundaries. A trailing
    // zero in a multi-digit count is not evidence of zero reservations.
    const normalized=raw.slice(0,4096).normalize('NFKC').replace(/[\u00ad\p{Default_Ignorable_Code_Point}]/gu,'').replace(/\s+/gu,' ');
    // A zero reservation total is not an availability observation. Never
    // erase the final digit of a larger, grouped or fractional number.
    // Keep a dispatch promise for a separate service out of pickup timing.
    const noZeroReservation=text=>text
     .replace(/(?<!\p{L})(?:reserved|reservations?|rezervace|(?:za)?rezervováno)\s*[:：]?\s*0(?![\p{L}\p{N}]|[., ]\p{Nd})/giu,' ')
     .replace(/(?<![\p{L}\p{N}.,])(?<!\p{N} )0 (?:ks |kusů |units? |items? )?(?:reserved|(?:za)?rezervováno)(?!\p{L})/giu,' ');
    const source=noZeroReservation(normalized)
     // A negative supplier clause followed by explicit, independent branch
     // stock does not veto that branch. Keep the branch count for comparison.
     .replace(/(?<!\p{L})(?:není skladem u dodavatele|u dodavatele není skladem|nie je skladom u dodávateľa|supplier out of stock|out of stock at supplier)\s*[,;]\s*(?=(?:na prodejně|na predajni|in store|at (?:the )?branch)\s*:?\s*\d+ (?:ks|kus\p{L}*|units?|items?)(?!\p{L}))/giu,
      clause=>kind==='branch-stock'?' ':clause)
     .replace(/(?<!\p{L})(?:doručení|doručenie|doprava|delivery|shipping|lieferung|versand|dostawa|livraison)\s+(?:(?:available|erst|až|only|dopiero|prévue)\s+)?(?:tomorrow|zítra|zajtra|morgen|jutro|demain)(?!\p{L})/giu,' ')
     .replace(/[\u2010-\u2015\u2212]/gu,'-')
     .replace(/(?<!\p{L})(?:rezervace není nutná|no stock restrictions|no backorders)(?!\p{L})/giu,' ')
     .replace(/(?<![\p{L}\p{N}.,])(?<!\p{N} )(?:not (?:a )?supplier|(?:nikoli|není) u dodavatele|no reservations|not reserved|bez rezervac[íe]|lze rezervovat|0 (?:ks )?(?:za)?rezervováno)(?![\p{L}\p{N}.,])/giu,'');
    descriptor.stockContext=source.replace(/\s+/gu,' ').trim();
    const negative=/(?<!\p{L})(?:available (?:from|tomorrow|soon|next|on)|(?:skladem|skladom|dostupn\p{L}*|k odběru) (?:od|zítra|zajtra|po objednání)|verfügbar ab|disponible demain|keine? bestände|kein bestand|není k dispozici|nen[ií] (?:skladem|na skladě|dostupn\p{L}*)|nelze vyzvednout|prodej pozastaven|vše prodáno|na cestě|dodání do (?:týdne|\d+ dn[ůí])|(?:only |just )?(?:zero|one|two|three|four|five|six|seven|eight|nine|ten) (?:left|remaining|available)|na (?:externím|centrálním) skladu|očekáváme|naskladníme|pouze k doručení|kusy jsou blokované|not (?:in stock|available|for sale)|on backorder|pre[- ]order only|out-of-stock|sold-out|coming soon|all units allocated|nicht (?:lieferbar|auf lager|vorrätig)|na zamówienie|brak towaru|nie je (?:skladom|k dispozícii)|en rupture|indisponible)(?![\p{L}\p{N}])/iu;
    // Keep distinct languages and meanings reviewable. Evaluate only within
    // this stock record, never across offers or across separate branches.
    // Bind timing to pickup vocabulary, in either word order. A bare
    // future date elsewhere in the record need not apply to pickup.
    const pickup=String.raw`(?:osobn[íý] odb[eě]r|k (?:osobnímu )?(?:odběru|vyzvednutí|odberu)|vyzvednut[íi]m?|vyzvednout|vyzvedněte|na vyzdvihnutie|vyzdvihnutie|vyzdvihn(?:úť|ite)|(?:waren)?abholung|abholbereit|odbiór(?: osobisty)?|do odbioru|retrait(?: en magasin)?|(?:in[- ]store )?(?:pick[- ]?up|pick (?:it|(?:your|this|the) (?:item|order)) up|collection)|collect)`;
    const later=String.raw`(?:zítra|pozítří|zajtra|pozajtra|morgen|übermorgen|(?:am |ab dem )?nächsten (?:werk|arbeits)tag|jutro|jutra|pojutrze|demain|après-demain|tomorrow|next (?:week|weekend|(?:business |working )?day|(?:mon|tues|wednes|thurs|fri|satur|sun)day)|in (?:\d{1,4}|one|two|three|four|five|einem|einer|zwei|drei|vier|fünf) (?:(?:business |working )?(?:days?|hours?)|stunden?|(?:werk|arbeits)?tagen?)|za \d{1,4} (?:dn[ůíiy]|hodin[uy]?|godzin[ęy]?)|dans (?:\d{1,4}|deux|trois) (?:jours?|heures?)|po naskladn[ěe]ní|(?:od )?(?:pondělí|úterý|středy|čtvrtka|pátku|soboty|neděle))`;
    const joiner=String.raw`\s*(?:[:：–-]\s*)?(?:(?:až|od|erst|ab|frühestens|nur|dopiero|dès|à partir de|seulement|only|available|starts?|begins?|starting|beginning|from|possible|je|bude|bývá|lze|si(?: (?:to|ho|ji|ich|je))?|možn[éýaí]|nejdříve|nejdřív|najskôr) ){0,3}`;
    const delayed=[pickup+joiner+later,later+joiner+pickup].some(phrase=>
      new RegExp(String.raw`(?<!\p{L})`+phrase+String.raw`(?![\p{L}\p{N}])`,'iu').test(source));
    const denied=[
      /(?:(?:sa |se )?(?:dnes )?(?:nedá|nelze|nemůžete|nemôžete) (?:dnes )?(?:vyzdvihnúť|vyzvednout)|(?:abholung|warenabholung) (?:ist )?(?:heute )?nicht möglich)/iu,
     /(?:osobn[íý] odb[eě]r|vyzvednutí|vyzdvihnutie) (?:(?:zde |teď |nyní |dnes |už )?(?:nelze|není možn[ýé]|nie je možn[ýé]|nedostupn[ýé]|neumožňujeme))/iu,
     /(?:nelze|není možn[ýé]|nie je možn[ýé]) (?:osobn[íý] odb[eě]r|vyzvednutí|vyzdvihnutie)/iu,
     /(?:retrait(?: en magasin)? (?:impossible|non disponible|indisponible)|pas de retrait|odbiór(?: osobisty)? (?:niedostępny|niemożliwy)|abholung (?:nicht verfügbar|unmöglich))/iu,
     /(?:pick[- ]?up|collection) (?:is )?(?:not (?:available|possible|allowed)|(?:temporarily )?(?:unavailable|disabled|suspended))/iu
    ].some(re=>new RegExp('(?<!\\p{L})'+re.source+'(?![\\p{L}\\p{N}])',re.flags).test(source));
    const conditional=String.raw`(?:pending(?: confirmation)?|subject to (?:availability|confirmation)|to be confirmed|unconfirmed|not (?:yet )?confirmed|by (?:prior )?arrangement|po potvrzení|na dotaz|nutno ověřit|nutné overiť|po potvrdení|nach bestätigung|auf anfrage|do potwierdzenia|po potwierdzeniu|à confirmer|sous réserve de (?:confirmation|disponibilité)|apr[èe]s (?:la )?confirmation|(?:čekejte |vyčkejte )?na potvrzení (?:od )?(?:(?:prodejny|obchodu|objednávky) )?před)`;
    const uncertainPickup=[pickup+joiner+conditional,conditional+joiner+pickup].some(phrase=>
      new RegExp(String.raw`(?<!\p{L})`+phrase+String.raw`(?![\p{L}\p{N}])`,'iu').test(source));
    if(delayed||denied||uncertainPickup)
      descriptor.pickupRestriction=denied?'unavailable':delayed?'deferred':'conditional';
    const unavailable=[
     /(?:nem(?:á(?:me|te)?|ají|ajú) (?:již |už |toto |tento |zboží |produkt |tovar |k dispozici )*(?:sklad[eo]m|na sklad[eě])|(?:není|nie je) (?:na|v) (?:této |této konkrétní |této konkrétnej |tejto )?(?:prodejn[ěe]|pobočce|predajni|pobočke)|(?:not|none) (?:available )?at (?:this|the selected) (?:store|branch))/iu,
     /(?:keine abholung(?: möglich)?|nur versand|abholung (?:nicht möglich|ausgeschlossen)|kein abholservice|null auf lager)/iu,
     /(?:non disponible|retrait (?:impossible|indisponible)|pas en stock|aucun (?:exemplaire|article) disponible|livraison uniquement)/iu,
     /(?:brak możliwości odbioru|nie można odebrać|brak w sprzedaży|tylko wysyłka)/iu,
     /(?:nedá sa vyzdvihnúť|nie je možné vyzdvihnúť|vyzvednutí není možné|není možné vyzvednout|sklad[eo]m až (?:zítra|zajtra|od)|na objednání|výdej (?:na pobočce )?pozastaven|výdej za \d+ (?:dn\p{L}*|týdn\p{L}*)|není k vyzvednutí)/iu,
     /(?:no (?:pickup|collection)(?! (?:fee|charge|restrictions?)\b)|(?:for )?(?:delivery|shipping) only|not currently available|pickup unavailable)/iu,
     /(?:nen[ií] (?:zbož[ií] |produkt |položka )?(?:skladem|na prodejn[eě])|ani (?:jeden )?kus skladem|bez (?:skladových )?z[aá]sob|sklad je pr[aá]zdn[ýy]|z[aá]soby (?:jsou )?vy[čc]erp[aá]ny|na sklad[eě]:? nula kus[uů]|k dispozici:? 0 kus[uů])/iu,
     /(?:nie je (?:na sklade|na predajni)|vypredan[eé]|brak (?:zapasów|na stanie)|niedost[eę]pn[ayie]|lager leer|aucun stock|stock (?:[eé]puis[eé]|indisponible))/iu,
     /(?:no (?:more )?stock|no longer (?:in stock|available)|stock depleted|none left|back[- ]?order(?:ed)?(?: only)?|out[- ]of[- ]stock)/iu,
     /(?:nelze (?:zakoupit|objednat)|dostupnost neznámá|hlídat dostupnost|dostupn\p{L}* za [0-9]+ (?:dn\p{L}*|týdn\p{L}*)|available in [0-9]+ (?:days?|weeks?|months?)|čekáme na naskladnění)/iu,
    ].some(re=>new RegExp('(?<!\\p{L})'+re.source+'(?![\\p{L}\\p{N}])',re.flags).test(source));
    // Compare explicit availability evidence only within this offer's record.
    // Avoid joining the last word of a label with the first number of another.
    const struck=struckDescendants(field.node);
    const struckLimit=priceLimit(struck,'stock-markup');
    if(struckLimit)return {...descriptor,...struckLimit,stockSourceHint:'incomplete'};
    // A cut-off scan cannot establish either a stock count or a conflict.
    // Keep the more specific stock-markup reason if that scan also stopped.
    if(struck.state!=='observed')incomplete('former-values');
    if(raw.length>4096)incomplete('text','field-text-limit');
    if(contextLimit)return {...descriptor,...contextLimit,stockSourceHint:'incomplete'};
    if(struck.text.length)descriptor.stockSourceHint='availability-conflict';
    for(let n=field.node;n;n=parentOf(n)){
     if(ep.matches.call(n,'s,del,strike,[role~="deletion" i]')||getComputedStyle(n).textDecorationLine.includes('line-through')){
      descriptor.stockSourceHint='availability-conflict';break;
     }
    }
    // A rendered space can hide a line break or split numeric fragments.
    // Read the original field only after the source/markup limits above.
    if (/\p{Nd}(?:[\t\r\n]|\p{Zs}{2,})\p{Nd}|\p{Nd}\p{Default_Ignorable_Code_Point}+\p{Nd}/u.test(field.node.textContent??''))
     descriptor.stockSourceHint='ambiguous-numerals';
    const counts=new Set(),lowerBounds=new Set();
    let hasTotal=false,hasFreeCount=false;
    for(const part of parts.filter(Boolean)){
     const units=String.raw`(?:ks|kus(?:y|ov|ů)?|szt(?:uk[ai]?|\.)?|stück|units?|items?|pcs?\.?|pièces?)`;
     const rawPart=part.slice(0,4096),digits=decimalEvidence(rawPart);
     // Keep the entire grouped quantity when checking competing counts.
     // "Skladem 2 000 ks" does not corroborate "2 ks".
     let text=digits.text.normalize('NFKC').replace(/\p{Default_Ignorable_Code_Point}/gu,'').replace(/\s+/gu,' ')
      .replace(/(?<![\d.,])([1-9]\d{0,2}(?: \d{3})+)(?!\d|[., ]\d)/gu,v=>v.replaceAll(' ',''));
     text=noZeroReservation(text);
     const attached=String.raw`(?:sklad[eo]m|na skladě|na sklade|available|in stock|voln\p{L}*|k dispozici|auf lager|en stock)`;
     const uncertain=new RegExp(String.raw`(?<!\p{L})(?:${attached}\s*:?\s*(?:\d+(?:[.,/ ]| ?[-–—] ?)\d|[<>≤≈]=?(?![=>])\s*\d+\s*(?:[%.,]|[-–—] ?\d)|\d+\s*(?:kg|g|ml|l|%)(?!\p{L}))|(?:méně než|nejvýše|maximálně|less than|at most|up to|<=?|≤)\s*\d+\s*${units}(?!\p{L}))`,'iu');
     if(uncertain.test(text)||digits.ambiguous&&new RegExp(String.raw`(?:\p{N}+\s*${units}(?!\p{L})|${attached}\s*:?\s*\p{N})`,'iu').test(text))
      descriptor.stockSourceHint='ambiguous-numerals';
     // Do not turn a lower bound into an independent exact count.
     const bound=new RegExp(String.raw`(?<![\p{N}.,])(?:(≥|>=|>|přes |více než |more than |nejméně |at least )\s*(\d{1,10})|(\d{1,10})\+)\s*(?:${units}|in stock)(?!\p{L})`,'giu');
     text=text.replace(bound,(_,operator,n,plus)=>{
      lowerBounds.add(Number(n??plus)+(/^(?:>|přes |více než |more than )$/iu.test(operator)?1:0));
      return ' • ';
     });
     // A total is not an allocatable quantity. Capture an independent
     // available count even when the record also contains the same total.
     const bareCount=new RegExp(String.raw`^\s*(\p{Nd}+)\s*`+units+String.raw`\s*$`,'iu').exec(text);
     if(bareCount)counts.add(bareCount[1]);
     const available=String.raw`(?:vo[lľ]n(?:[áéýí]|ých)(?: (?:kusov|kusů|kusy|ks))?|dostupn(?:[áéýí]|ých)(?: (?:kusov|kusů|kusy|ks))?|k dispoz[ií]ci[i]?|k odberu|k odběru|na vyzdvihnutie|available(?: for (?:pickup|collection))?|ready for pickup|frei verfügbar|verfügbar|do odbioru|dostępn(?:e|ych|a|y)|disponibles?)`;
     const quantity=String.raw`(\p{Nd}+)(?![\p{L}\p{N}]|[.,]\p{Nd})`;
     if(/(?<!\p{L})(?:poslední kus|posledný kus|last (?:unit|item)|letztes stück|ostatnia sztuka)(?!\p{L})/iu.test(text))counts.add('1');
     // Compare the meaning, so an equivalent spelled-out count still agrees.
     const words=['nula|null|zero|zéro','jeden|jediný|jedna|ein|eine|eins|one|un|une','dva|dvě|dve|zwei|two|dwa|dwie|deux','tři|tri|drei|three|trzy|trois','čtyři|štyri|vier|four|cztery|quatre','pět|päť|fünf|five|pięć|cinq','šest|šesť|sechs|six|sześć','sedm|sedem|sieben|seven|siedem|sept','osm|osem|acht|eight|osiem|huit','devět|deväť|neun|nine|dziewięć|neuf','deset|desať|zehn|ten|dziesięć|dix'];
     const said=new RegExp(String.raw`(?<!\p{L})(?:zbýv\p{L}*|zostáv\p{L}*|posledn\p{L}*|nur noch|only|pozostał\p{L}*|il ne reste que)\s+(?:už |již )?(?:jen |len |iba |pouze )?(${words.join('|')})\s+${units}(?!\p{L})`,'giu');
     const plain=new RegExp(String.raw`(?<!\p{L})(${words.join('|')})\s+${units}(?=\s*(?:$|[.!;]|(?:available|left|remaining|in stock|skladem|skladom|disponibles?)(?!\p{L})))`,'giu');
     for(const m of [...text.matchAll(said),...text.matchAll(plain)])counts.add(String(words.findIndex(w=>w.split('|').includes(m[1].toLowerCase()))));
     for(const m of text.matchAll(/(?<!\p{L})(?:volné množstv[íi]|voľné množstvo|dostupné množstvo|available quantity|quantité disponible)\s*:?\s*(\p{Nd}+)(?![\p{L}\p{N}]|[.,]\p{Nd})/giu)){
      counts.add(m[1]);hasFreeCount=true;
     }
     const free=new RegExp(String.raw`(?<!\p{L})${available}(?!\p{L})\s*[:：]?\s*${quantity}(?!\s*(?:%|:|days?|dn[íy]|hodin|hours?|tage|jours?))`,'giu');
     const left=new RegExp(String.raw`(?<![\p{L}\p{N}.,])(\p{Nd}+)\s*(?:${units}\s+)?${available}(?!\p{L})`,'giu');
     for(const expr of [free,left])for(const match of text.matchAll(expr)){
      hasFreeCount=true;
      counts.add(match[1]);
     }
     if(/(?<!\p{L})(?:celkem|celkovo|spolu|celkom|total(?: stock)?|insgesamt|gesamt(?:bestand)?|łącznie|razem)\s*[:：]?\s*\p{Nd}+(?![\p{Nd}]|[.,]\p{Nd})\s*(?:ks|kus(?:y|ov|ů)?|szt\.?|stück|units?|items?|pcs?\.?|pièces?)(?!\p{L})|(?<!\p{N})\p{Nd}+\s*(?:ks|kus(?:y|ov|ů)?|szt\.?|stück|units?|items?|pcs?\.?|pièces?)\s+(?:celkem|celkovo|celkom|spolu|(?:in |au )?total|insgesamt|gesamt|łącznie|razem)(?!\p{L})/iu.test(text))hasTotal=true;
     for(const m of text.matchAll(/(?=(?<![\p{L}\p{N}.,])(\p{Nd}+)\s+(?:(?:ks|kusy?|kusů|items?|units?|pcs?)\s+)?(?:(?:ihned|hned|immediately|currently|now)\s+)?(?:available|k odběru|k vyzvednutí|pro vás|k dispozici|voln[áéýí]|verfügbar|dostępne)(?!\p{L})|(?<!\p{L})(?:voln[áéýí]|volných|dostupn[áéýí]) (?:kusy|kusů|ks)\s*:?\s*(\p{Nd}+)(?![\p{Nd}.,]))/giu))counts.add(m[1]??m[2]);
     // Read both "only 2 left" and "2 left". Keep the unit mandatory
     // after branch labels so that branch numbers don't become stock.
     const prefix=/(?<!\p{L})(?:(?:zbývá|zbývají|zbývající|zostáva|zostávajú|skladem|skladom|voln[áéýí]|na skladě|na sklade|dostupn[áéýí]|k dispozici|k dispozícii)(?: (?:už )?(?:jen|len|pouze|iba))?|poslední|posledné|nur noch|pozostał[oy]|został[oy]|il ne reste que|plus que)\s*[:：]?\s*(\p{Nd}+)(?![\p{L}\p{Nd}]|[.,]\p{Nd})/giu;
     const suffix=/(?<![\p{L}\p{Nd}.,])(\p{Nd}+)\s*(?:(?:ks|kus(?:y|ů|ov)?|szt\.?|stück|units?|items?|pcs?\.?|pièces?|exemplaires?)\s+)?(?:(?:ihned|hned|ihneď|still|currently)\s+)?(?:skladem|skladom|na skladě|na sklade|in stock|left|remaining|on hand|auf lager|en stock|dostępnych|dostępn[eya]|dostupných|verfügbar)(?!\p{L})/giu;
     const branch=/(?<!\p{L})(?:prodejna|pobočka|predajňa|filiale|branch|store|jen|len|pouze|iba|only|just|nur)\s*[:：]?\s*(\p{Nd}+)\s*(?:ks|kus(?:y|ů|ov)?|szt|stück|units?|items?|pcs?|left|remaining|available|pièces?)(?!\p{L})/giu;
     for(const phrase of [prefix,suffix,branch])for(const found of text.matchAll(phrase))counts.add(found[1]);
     // A shared marker can end one count and start another ("4 ks available 0").
     for(const match of text.matchAll(/(?=(?<!\p{L})(?:dostupných kusů|dostupné množství|k (?:osobnímu )?(?:odběru|vyzvednutí)|na vyzdvihnutie|en stock|abholbereit|do odbioru|ready for pickup)\s*[:：]?\s*(\p{Nd}+)(?![\p{Nd}.,])|(?<![\p{L}\p{N}.,])(\p{Nd}+)\s*(?:ks|kusy?|kusů|szt\.?|stück|pcs?|units?|pièces?)\s+(?:připraven[oyéá]?\s+)?(?:k (?:osobnímu )?(?:odběru|vyzvednutí)|na vyzdvihnutie|do odbioru|ready for pickup|abholbereit)(?!\p{L}))/giu))counts.add(match[1]??match[2]);
      for(const match of text.matchAll(/(?=(?<!\p{L})(?:k dispozici|k dispozícii|voln[áéýí]|volných|dostupn[áéýí]|dostupných|zbývá|zostáva|available(?: for pickup)?|in stock|na prodejně|ihned k odběru|frei verfügbar|verfügbar|dostępne|skladem|skladom|disponibles?)\s*[:：]?\s*(\p{Nd}+)(?![\p{Nd}.,])(?:\s*(?:ks|kusy?|kusů|szt|stück|pcs?|units?|pièces?))?(?=$|[\s.,;:)])|(?<![\p{L}\p{N}.,])(\p{Nd}+)\s*(?:ks|kusy?|kusů|szt\.?|stück|pcs?|units?|pièces?)\s+(?:voln\p{L}*|dostupn\p{L}*|k dispozici|available|(?:frei )?verfügbar|dostępne|disponibles?)(?!\p{L}))/giu))counts.add(match[1]??match[2]);
    }
    if(hasTotal&&!hasFreeCount)descriptor.stockSourceHint='total-without-availability';
    if(counts.size)descriptor.availabilityCounts=[...counts];
    if(lowerBounds.size)descriptor.availabilityLowerBounds=[...lowerBounds];
    if(kind==='branch-stock'&&/(?<!\p{L})(?:(?:pouze|jen|iba|len|výhradně|výlučne) (?:na (?:webu|webe|internetu|internete)|k odeslání|na odoslanie|s doručením|v centrálním skladu?|v centrálnom sklade)|centrálním skladu?|centrálnom sklade|(?:web|shipping|delivery)[ -]only|only online|(?:pouze|jen) (?:na |v )?e-?shopu|není (?:možné vyzvednutí|k odběru)|supplier|central warehouse|online only|dodavatel(?:e)?|dodávateľ(?:a)?|zentrallager|lieferant|entrepôt central|dostawca|centr[aá]ln[íy] sklad|extern[íý] sklad|(?:pouze|iba|jen) online|skladem v e-?shopu)(?!\p{L})/iu.test(source))
     descriptor.stockSourceHint='outside-branch';
    else if(delayed||denied||unavailable||negative.test(source)||/(?<!\p{L})(?:prodej ukončen|nicht verfügbar|rupture de stock|brak w magazynie|vyprodáno|vypredané|(?:za)?rezervov\p{L}*|nedostupn\p{L}*|sold out|unavailable|out of stock|reserved|reservations?|rezervace|v rezervac(?:i|ích)|ausverkauft|reserviert|wyprzedan\p{L}*|zarezerwow\p{L}*|épuisé|réservé\p{L}*|na objedn[aá]vku)(?!\p{L})/iu.test(source))
     descriptor.stockSourceHint='availability-conflict';
    else if(uncertainPickup&&!descriptor.stockSourceHint)descriptor.stockSourceHint='pickup-not-confirmed';
   }
  }
  if(kind==='current-price'||kind==='former-price'){
   const lang=attr(nearest(field.node,'[lang]'),'lang');
   if(lang&&lang.length<=64)descriptor.language=lang;
   descriptor.fieldHint=[attr(field.node,'class'),attr(field.node,'data-testid')].filter(Boolean).join(' ').slice(0,200).toWellFormed();
   const generated=[];
   const neighbors=[],qualifiers=[];
   const addQualifier=value=>{
    if(!value)return;
    if(value.length>256||qualifiers.length>=16)descriptor.numericConflict=true;
    else qualifiers.push(value);
   };
   const rendered=visibleText(field.node,undefined,undefined,generated,false,provenance);
   // A selected field may still be useful even when adjacent evidence is
   // too large to classify. Never feed this preview to the decision path.
   const limitedPrice=detail=>({...descriptor,...detail,...(rendered.state==='observed'?
    {pricePreview:{text:rendered.text,source:'selected-rendered-text',comparison:'unverified'}}:{})});
   // Inspect only the path of a relevant numeric fragment. A clipped
   // decorative sibling must not invalidate a visible price.
   if(rendered.state==='observed'){
    const walker=document.createTreeWalker(field.node,NodeFilter.SHOW_TEXT);
    const checked=new Set();
    let previousDigits=false;
    for(let text=walker.nextNode();text;text=walker.nextNode()){
     if(!visible(text.parentElement))continue;
     // Adjacent digit runs in separate elements can encode an unmarked
     // fraction. Never infer the decimal place from font size alone.
     const annotated=nearest(text.parentElement,'sup.fraction,[class*="fraction" i],.a-price-fraction,[data-price-fraction],[class*="price__after" i]');
     if(source!=='price-parts'&&previousDigits&&/^\p{Nd}{1,2}(?!\p{Nd})/u.test(text.data)&&!annotated)descriptor.numericConflict=true;
     previousDigits=/\p{Nd}$/u.test(text.data);
     if(!/[\p{Nd}.,]/u.test(text.data))continue;
     const ink=getComputedStyle(text.parentElement);
     const range=document.createRange();range.selectNodeContents(text);
     const boxes=Array.from(range.getClientRects());
     for(const box of boxes){
      const risk=paintRisk(text.parentElement,box,obscured,n=>parentOf(n),true);
      if(risk){descriptor.visualClip='numeric-path';descriptor.paintRisk=risk;break;}
     }
     if(!boxes.length||/^(?:rgba\(.*,\s*0\)|transparent)$/iu.test(ink.webkitTextFillColor||ink.color))descriptor.visualClip='numeric-path';
     for(let el=text.parentElement;el;el=parentOf(el)){
      if(el===document.documentElement)break;
      const css=getComputedStyle(el);
      if(css.display==='contents'||css.display==='inline'||viewportOverflow(el))continue;
      const cut=v=>paintClip(css)||['hidden','clip','auto','scroll'].includes(v);
      if(!cut(css.overflowX)&&!cut(css.overflowY))continue;
      const b=geometryOf(el);
      if(boxes.some(r=>cut(css.overflowX)&&Math.min(b.right,r.right)-Math.max(b.left,r.left)<r.width*.95||
         cut(css.overflowY)&&Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)<r.height*.6))descriptor.visualClip='numeric-path';
     }
     for(let el=text.parentElement;el&&!checked.has(el);el=parentOf(el)){
      if(checked.size>=256){descriptor.visualClip='path-limit';break;}
      checked.add(el);
      const css=getComputedStyle(el);
      if(css.display!=='contents'&&(obscured(css)||paintClip(css)&&(!geometryOf(el).width||!geometryOf(el).height)||
          css.clipPath&&css.clipPath!=='none'||css.clip&&css.clip!=='auto'||!viewportOverflow(el)&&(
         ['hidden','clip'].includes(css.overflowX)&&!geometryOf(el).width||
         ['hidden','clip'].includes(css.overflowY)&&!geometryOf(el).height)))descriptor.visualClip='numeric-path';
      if(el!==field.node&&np.contains.call(field.node,el)){
       const alt=attr(el,'aria-label');
       addQualifier(alt);addQualifier(el.title);
       if(ep.hasAttribute.call(el,'aria-labelledby')){
        const label=declaredRoleLabel(el);
        if(label.state==='observed')addQualifier(label.text);
        else if(label.state!=='empty')descriptor.numericConflict=true;
       }
       if(alt&&/\p{Nd}/u.test(alt)&&(alt.length>256||alt.trim()!==el.textContent.trim()))descriptor.numericConflict=true;
       if(source!=='price-parts'&&!ep.matches.call(el,'sup.fraction,[class*="fraction" i],.a-price-fraction,[data-price-fraction],[class*="price__after" i]')&&
          /^(super|sub)$/u.test(css.verticalAlign)&&/^\d{1,2}$/u.test(el.textContent.trim()))descriptor.numericConflict=true;
       for(const side of ['::before','::after']){
        const pseudo=getComputedStyle(el,side);
        if(pseudo.display!=='none'&&pseudo.visibility==='visible'&&Number(pseudo.opacity)>0&&/[\p{Nd}.,+\-−]/u.test(pseudo.content))descriptor.numericConflict=true;
       }
      }
     }
    }
   }
   addQualifier(titleOf(field.node));
   for(let price=field.node,depth=0;depth<=2&&price!==card.node;depth++){
    for(const direction of ['previousSibling','nextSibling']){
     let other=price[direction];
     for(let skip=0;other&&skip<8&&(other.nodeType===8||other.nodeType===3&&!other.nodeValue.trim());skip++)other=other[direction];
     if(!other||other.nodeType===1&&request.offerOwnerSelector&&ownerFor(other)!==descriptor.owner)continue;
     // An independently selected field has its own meaning. Do not treat
     // its expected value as evidence that the amount carries that condition.
     if(other.nodeType===1&&request.fields.some(f=>f.selector!==selector&&select(card.node,f.selector).node===other))continue;
     // An explicitly separate stock row may include a lower bound (e.g. ≥ 4 ks).
     // Only exclude the declared row that actually owns the selected stock field.
     if(other.nodeType===1&&request.stockRecordSelector&&request.fields.some(f=>f.kind==='branch-stock'&&
      nearest(select(card.node,f.selector).node,request.stockRecordSelector)===other))continue;
     const seen=other.nodeType===3?bounded(other.nodeValue):other.nodeType===1?visibleText(other,undefined,request.stockRecordSelector):null;
     // A skipped limit here would erase membership or basket restrictions,
     // even if both native snapshots happened to omit the same label.
     const limit=priceLimit(seen,'adjacent-price');
     if(limit)return limitedPrice(limit);
     if(seen?.state==='observed'&&seen.text.length>160)
      return limitedPrice({state:'field-text-limit',limitStage:'adjacent-price',reason:'adjacent-length',observedCodeUnits:seen.text.length,maxCodeUnits:160});
     if(seen?.state==='observed'){
       neighbors.push(seen.text);
       if(direction==='previousSibling'&&/^(?:od|from|ab)\s+(?:do|to|bis)\s+\p{Nd}/iu.test(seen.text.trim()))descriptor.adjacentRange=true;
       const connector=direction==='nextSibling'?/^(?:[‐‑‒–—−~～…-]|až\b|až\s|to\b|bis\b|do\b|à\s|through\b)\s*[€$£]?\s*\p{Nd}/iu:
        /\p{Nd}\s*(?:\p{L}{1,4}|\p{Sc})?\s*(?:[‐‑‒–—−~～…-]|až|to|bis|do|à|through)$/iu;
       if(connector.test(seen.text.trim()))descriptor.adjacentRange=true;
      }
    }
    const parent=parentOf(price);
    if(!parent||parent===card.node||parent.childElementCount!==1||request.offerOwnerSelector&&ownerFor(parent)!==descriptor.owner)break;
    addQualifier(attr(parent,'aria-label'));
    addQualifier(titleOf(parent));
    price=parent;
   }
   let context;
   if(priceContextSelector){
    try{
     const owner=nearest(field.node,priceContextSelector);
     context=owner&&insideCard(owner)?visibleText(owner):{state:'scope-not-found'};
    }catch(error){if(error.name!=='SyntaxError')throw error;context={state:'invalid-selector'};}
   }
   descriptor.roleEvidence={rendered,...(qualifiers.length?{qualifiers}:{}),declaredLabel:declaredRoleLabel(field.node),...(context?{context}:{}),
    ...(generated.length?{generated}:{}),...(neighbors.length?{nearbyLabel:neighbors[0],neighbors}:{})};
   const style=getComputedStyle(field.node);
   // CSS decoration propagates through inline descendants even when their
   // own computed text-decoration-line is none. Do not inspect siblings.
   let decorated=!!nearest(field.node,'del,s,strike,[role~="deletion" i]');
   for(let p=field.node;p;p=parentOf(p)){
    const css=p===field.node?style:getComputedStyle(p);
    if(css.textDecorationLine.includes('line-through')){decorated=true;break;}
    if(p===card.node||/^(inline-block|inline-flex|inline-grid|inline-table)$/.test(css.display)||
       css.position==='absolute'||css.position==='fixed'||css.float!=='none')break;
   }
   if(decorated)descriptor.structuralPriceRole='former';
   if(descriptor.roleEvidence.rendered.state==='observed'&&field.node.childElementCount&&!descriptor.structuralPriceRole){
    const former=struckDescendants(field.node);
    const formerLimit=priceLimit(former,'former-price');
    if(formerLimit)return {...descriptor,...formerLimit};
    if(former.state==='unavailable'||former.text.length)descriptor.roleEvidence.formerDescendants=former;
   }
   if(style.clip!=='auto'&&style.clip!=='')descriptor.visualClip='css-clip';
   if(style.clipPath!=='none'&&style.clipPath!=='')descriptor.visualClip='css-clip-path';
 const limit=priceLimit(rendered,'rendered-price')??priceLimit(descriptor.roleEvidence.declaredLabel,'declared-price')??
  priceLimit(context,'price-context');
 if(limit)return {...descriptor,...limit};
 const witness=priceWitness(field.node);
 if(witness.limitStage)return {...descriptor,...witness};
 Object.assign(descriptor,witness);
  }
  if(source==='selected-option'){
   if(!visible(field.node))return {...descriptor,state:'not-css-visible'};
   if(field.node.tagName!=='SELECT'||field.node.selectedOptions.length!==1)return {...descriptor,state:'single-selected-option-unavailable'};
   const option=field.node.selectedOptions[0];
   provenance(option);
   if(option.value.length>256)return {...descriptor,state:'field-text-limit'};
   return {...descriptor,...bounded(option.label),selectedValue:option.value,controlDisabled:ep.matches.call(field.node,':disabled')||ep.matches.call(option,':disabled')||!!nearest(option,'optgroup:disabled,[aria-disabled="true"],[hidden],[inert]')};
  }
  if(source==='checked-radio'){
   const radio=field.node;
   if(radio.tagName!=='INPUT'||radio.type!=='radio')return {...descriptor,state:'checked-radio-unavailable'};
   const controlLabel=declaredRoleLabel(radio);
   for(const label of radio.labels??[])provenance(label);
   if(!visible(radio)&&controlLabel.state!=='observed')return {...descriptor,state:'not-css-visible'};
   const observation={checked:radio.checked,controlDisabled:ep.matches.call(radio,':disabled'),...(controlLabel.state==='observed'?{controlLabel:controlLabel.text}:{})};
   if(!radio.checked||!ep.hasAttribute.call(radio,'value'))return {...descriptor,...observation,state:'checked-radio-unavailable'};
   if(!radio.value.trim()||radio.value.length>256)return {...descriptor,state:'field-text-limit'};
   return {...descriptor,...observation,...bounded(controlLabel.text??radio.value),selectedValue:radio.value};
  }
  if(source==='price-parts'){
   const fragments={};
   for(const [part,selector] of Object.entries(parts)){
    const match=select(field.node,selector);
    const note=nearest(match.node,'[role="doc-noteref"],a,[role="link"]');
    const reference=note&&(!note.contains(field.node)||ep.matches.call(note,'[role="doc-noteref"]'));
    fragments[part]={selector,...(reference?{state:'reference'}:match.node?visibleText(match.node,undefined,undefined,undefined,true,provenance):match)};
   }
 for(const [part,read] of Object.entries(fragments)){
 const limit=priceLimit(read,'price-part-'+part);
 if(limit)return {...descriptor,...limit,fragments};
 }
 return {...descriptor,state:Object.values(fragments).every(part=>part.state==='observed')?'observed':'fragment-unresolved',fragments};
  }
  // The actual accessibility representation is captured separately by
  // Playwright. The DOM scope must uniquely resolve before that read.
  if(source==='native-aria'){
   if(!accessibleScope(field.node))return {...descriptor,state:'not-css-visible'};
   const admission=inspectSource(field.node,sourceBudget);
   if(admission.error)return {...descriptor,state:'field-source-limit',reason:admission.error};
   const refs=(attr(field.node,'aria-labelledby')??'').trim().split(/\s+/u).filter(Boolean);
   if(refs.length>8)return {...descriptor,state:'aria-source-limit'};
   const referenced=[];
   for(const id of refs){
    const node=document.getElementById(id);
    if(node&&inspectSource(node,sourceBudget).error)return {...descriptor,state:'aria-source-limit'};
    if(node)provenance(node);
    referenced.push(node?.outerHTML??null);
   }
   return {...descriptor,state:'native-pending',nativeWitness:{markup:field.node.outerHTML,referenced}};
  }
  // The text walk can veto the descriptor. Copy it only after the walk.
  const observed=descriptor.roleEvidence?.rendered??visibleText(field.node,undefined,undefined,undefined,!!verification,provenance);
  if(observed.state==='observed'&&fieldLabels.size){
   const normal=text=>text.normalize('NFC').replace(/\s+/gu,' ').trim();
   if([...fieldLabels].some(label=>normal(label)!==normal(observed.text)))descriptor.identityLabelConflict=true;
  }
  return {...descriptor,...observed};
 });
 return result;
}

const valueKey=({currency,amount,qualifier})=>JSON.stringify([currencyCode(currency)??currency,amount.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,''),qualifier==='from'?'from':null]);
const sharedCurrencies={'$':['USD','CAD','AUD','NZD','SGD','HKD','MXN','ARS','CLP','COP','UYU','TWD','BND','FJD','JMD','NAD','BSD','BBD','BMD','BZD','SBD','TTD','XCD'],
 '¥':['JPY','CNY'],kr:['SEK','NOK','DKK','ISK'],'Fr.':['CHF']};
const compatibleCurrency=(symbol,code)=>Object.hasOwn(sharedCurrencies,symbol)&&sharedCurrencies[symbol].includes(code);
const couponTerm=/(?<!\p{L})(?:promo(?:tional)? code|(?:po (?:použití|zadání)|se zadáním) (?:slevového )?kódu|coupon|voucher(?:\s+code)?|kup[oó]n(?:em|om|u)?|kupon|s\s+kódem|s\s+kódom|mit\s+code)(?!\p{L})/iu;
const membershipTerm=/\bmember(?:s?[-\s]+only|s?[-\s]+price|ship)\b|\bclub(?:card)?[-\s]+price\b|\b(?:with\s+prime|prime\s+exclusive(?:\s+price)?)\b|\bnur\s+(?:für\s+mitglieder|mit\s+(?:der\s+)?app)\b|\bmit\s+kundenkarte\b|věrnostní\s+kart|vernostn[áeou]+\s+kart|\bs\s+(?:penny|klubovou)\s+kartou\b|klub\s+bez\s+starost[ií]|(?:tylko\s+)?(?:cena\s+)?dla\s+klubowiczów|réserv[ée]e?\s+aux\s+(?:membres|adhérents)|(?:prix\s+avec\s+la\s+carte|avec\s+(?:(?:la|une)\s+)?carte\s+de\s+fidélité)|tikai\s+biedriem|kun\s+for\s+medlemmer|slechts\s+voor\s+leden/iu;
// Compatibility normalization is useful for price notation, never for identity.
const identity=(kind,s='')=>['sku','ean'].includes(kind)?s:
 ['variant','stock-variant','seller','stock-seller','branch','stock-source','fulfilment','pickup'].includes(kind)?
 s.normalize('NFC').replace(/\s+/gu,' ').trim():label(s);
const label=(s='')=>s.normalize('NFKC').replace(/\s+/gu,' ').trim();
const couponCode=new RegExp(String.raw`(?:${couponTerm.source})\s*[:=]?\s*(?<code>[\p{L}\d_-]{2,64})(?![\p{L}\d_.,-]|\s*\p{Sc})`,'giu');
const quantityConditions=[
 /(?:při\s+odběru|pri\s+odbere)\s+(?:(?:nejméně|najmenej|minimálně|minimálne|min\.|přesně|presne)\s+)?(\d+)\s*(ks|kus\p{L}*)(?![\p{L}\p{N}])/iu,
 /(?:při\s+koupi|pri\s+kúpe|\bod)\s+(\d+)\s*(ks|kus\p{L}*)(?![\p{L}\p{N}])/iu,
 /(?:when you buy|with purchase of)\s+(\d+)(?![\d.,])(?:\s+(items?|packs?))?/iu,
 /\bab\s+(\d+)\s+(packungen?|stück|tassen?|becher|flaschen?|dosen?)(?!\p{L})/iu,
 /(?:przy\s+zakupie|\bod)\s+(\d+)\s*(szt\.?|sztuk\p{L}*|opakowa\p{L}+)(?!\p{L})/iu,
 /(?:dès|à\s+partir\s+de)\s+(\d+)\s+(articles?|pièces?|paquets?|bouteilles?|boîtes?)(?!\p{L})/iu,
];
const eligibilityTerm=/pouze\s+pro\s+(?:zaměstnance|nové\s+zákazníky)|nur\s+für\s+mitarbeiter|employees\s+only|first\s+order\s+only|new\s+customers\s+only|aux\s+titulaires\s+d(?:e\s+|['’])(?:une\s+|la\s+)?carte/iu;
const localMembership=/(?<!\p{L})(?:pro\s+členy\s+(?:[\p{L}\p{N}-]+\s+)?klubu|tylko\s+z\s+kartą\s+lojalnościową)(?!\p{L})/iu;
const localEligibility=/(?<!\p{L})(?:(?:platí\s+pouze\s+)?s\s+(?:mobilní\s+)?aplikací|pro\s+držitele\s+karty|při\s+osobním\s+odběru)(?!\p{L})/iu;
const wordQuantity=new Map(Object.entries({
 dvě:2,dvou:2,tři:3,tří:3,čtyři:4,čtyř:4,pět:5,pěti:5,
 dva:2,dvoch:2,tri:3,troch:3,štyri:4,štyroch:4,päť:5,piatich:5,
 zwei:2,drei:3,vier:4,fünf:5,two:2,three:3,four:4,five:5,
 deux:2,trois:3,quatre:4,cinq:5,dwóch:2,trzech:3,czterech:4,pięciu:5,
}));
const quantityWords=[
 /(?:při\s+koupi|pri\s+kúpe)\s+(\p{L}+)\s+(ks|kus\p{L}*)(?!\p{L})/giu,
 /\bab\s+(\p{L}+)\s+(packungen?|stück|tassen?|becher|flaschen?|dosen?)(?!\p{L})/giu,
 /(?:dès|à\s+partir\s+de)\s+(\p{L}+)\s+(unités?|articles?|pièces?|paquets?|bouteilles?|boîtes?)(?!\p{L})/giu,
 /(?:when you buy|with purchase of)\s+(\p{L}+)\s+(items?|packs?)(?!\p{L})/giu,
 /przy\s+zakupie\s+(\p{L}+)\s+(sztuk\p{L}*|opakowa\p{L}+)(?!\p{L})/giu,
];
const netTax=/exkl\.?\s*(?:ust|mwst)\b|\+\s*(?:dph|vat|mwst)|bez dan[ěe]|(?<!\p{L})(?:EUR|CZK|USD|CHF|PLN)\s+HT(?!\p{L})|nezahrnuje dph|(?:before|excluding) tax(?:es)?|(?:plus|zzgl\.?|zuzüglich)\s*(?:mwst|vat|dph)|bez\s+(?:dph|vat)|ex(?:cl(?:uding)?)?\.?\s*vat|vat\s+excluded|ohne\s+(?:\d+(?:[.,]\d+)?\s*%\s*)?(?:mwst|ust)\.?\b|\bnetto\b|ekskl\.?\s*moms|hors\s+taxes|\d\s*\p{Sc}\s*HT\b|\bHT\s+\p{Sc}?\s*\d|\b(?:sin|sem)\s+IVA\b|\bIVA\s+esclusa\b/iu;
const grossTax=/včetně\s+dph|vč\.?\s*dph|vrátane\s+dph|\bs\s+dph|incl(?:uding)?\.?\s*vat|vat\s+included|inkl\.?\s*(?:\d+(?:[.,]\d+)?\s*%\s*)?(?:mwst|moms|ust)\.?\b|\b(?:w\s+tym|z)\s+vat\b|\bbrutto\b|\bT\.?T\.?C\b|toutes\s+taxes\s+comprises|\bIVA\s+inclu(?:s[ao]|id[ao]|íd[ao])\b/iu;
const taxBases=value=>[netTax.test(value)?'net':null,grossTax.test(value)?'gross':null].filter(Boolean);
const czechFormerLabel=String.raw`(?:(?:běžná|původní|pôvodná|dřívější|předchozí)\s+cena|nejnižší\s+cena\s+(?:za|z)\s+(?:(?:posledních|předchozích)\s+)?30\s+d[nň][íiůu](?:\s+před\s+poskytnutím\s+slevy)?)`;
const adjacentCzechFormer=new RegExp(`^${czechFormerLabel}\\s*[:：]?$`,'iu');
const inlineCzechFormer=new RegExp(String.raw`(?<!\p{L})${czechFormerLabel}(?!\p{L})`,'iu');
const unitPattern=String.raw`(\d+(?:[.,]\d+)?)?\s*(kilogram(?:m|y|ů|ov|s|mes)?|gram(?:m|y|ů|ov|s|mes)?|kg|g|l|ml|cl|dl|ks|liter|litr|(?:cm|m)[23]|kwh|metr(?:y|ů)?|metres?|meters?|m)`;
const unitRate=new RegExp(String.raw`(?:[/÷]\s*|\b(?:pro|za|per|je)\s+)`+unitPattern+String.raw`(?![\p{L}\p{N}])`,'giu');
// NFKC maps superscript minus one to U+2212 and ASCII 1.
const reciprocalRate=new RegExp(String.raw`(?:[·⋅/×*]|\s)\s*`+unitPattern+String.raw`\s*(?:\^\s*)?[−-]1(?![\p{L}\p{N}])`,'giu');
const exactUnit=new RegExp('^'+unitPattern+'$','iu');
function normalizedUnit(match){
 if(!match)return null;
 const name=match[2].toLowerCase();
 const count=(match[1]??'1').replace(',','.').replace(/^0+(?=\d)/u,'').replace(/(\.\d*?)0+$/u,'$1').replace(/\.$/u,'');
 return `${count} ${['liter','litr'].includes(name)?'l':name.startsWith('met')?'m':name.startsWith('kilogram')?'kg':name.startsWith('gram')?'g':name}`;
}
const deliveryTerm=/(?<![\p{L}\p{N}])(?:shipping|delivery|versand(?:kosten|gebühr(?:en)?)?|lieferkosten|doprav[ayu]|doručen[íi]e?|poštovné\s+a\s+balné|za\s+zaslání|dostawa|koszty\s+dostawy|livraison|frais\s+de\s+port)(?![\p{L}\p{N}])/iu;
const includedDelivery=/(?<![\p{L}\p{N}])(?:(?:inkl(?:usive)?[.\s]+|einschließlich\s+)(?:versand(?:kosten)?|lieferkosten)|(?:including|incl[.]?)\s+(?:shipping|delivery)|(?:shipping|delivery)\s+included|(?:včetně|vrátane)\s+(?:dopravy|doručení|doručenia)|(?:doprava|doručen[íi]e?)\s+v\s+cen[ěe]|dostawa\s+w\s+cenie|livraison\s+incluse)(?![\p{L}\p{N}])/giu;
const excludedDelivery=/(?<![\p{L}\p{N}])(?:(?:product|item)\s+price\s+before\s+(?:delivery|shipping)|(?:zzgl[.]?|zuzüglich|excl(?:uding)?[.]?|plus)\s+(?:shipping|delivery|versand(?:kosten)?|lieferkosten)|bez\s+(?:dopravy|doručení|doručenia)|hors\s+livraison)(?![\p{L}\p{N}])/giu;
const freeDeliveryPhrase=String.raw`(?:(?:doprava|doručení|doručenie)\s*:?\s+zdarma|bezplatná\s+doprava|free\s+(?:shipping|delivery)|(?:shipping|delivery)\s*:?\s+free|kostenloser\s+versand|versand\s*:?\s+kostenlos|darmowa\s+dostawa|livraison\s+gratuite)`;
const freeDeliveryClause=new RegExp(String.raw`(?<=\s)\(${freeDeliveryPhrase}\)(?=\s*(?:"?$|[·•|]))|(?:^|\s+[·•|]\s+)${freeDeliveryPhrase}(?=\s*(?:"?$|[·•|]))`,'giu');
function withoutDeliveryClause(value){
 // Remove only a standalone benefit. A label such as "shipping fee 8 €"
 // must still describe the amount even if another benefit appears nearby.
 value=value.replace(new RegExp(String.raw`(?<=[\p{Nd}\p{Sc}]|\b(?:eur|kč|usd|pln))\s+(?:with\s+)?${freeDeliveryPhrase}\s*$`,'iu'),' ')
  .replace(freeDeliveryClause,' ').replace(/^with\s+free\s+(?:shipping|delivery)$/iu,' ');
 const included=value.replace(includedDelivery,' ');
 const excluded=value.replace(excludedDelivery,' ');
 return included!==value&&excluded!==value?value:included!==value?included:excluded;
}
function quantityMeaning(text){
 const basis=/^(?:při\s+odběru|pri\s+odbere)\s/iu.test(text)?'take':'purchase';
 const comparison=/(?:^|\s)(?:přesně|presne)\s/iu.test(text)?'exact':
  /^(?:ab|od|dès|à partir de)\s|(?:^|\s)(?:nejméně|najmenej|minimálně|minimálne|min\.)\s/iu.test(text)?'minimum':'unspecified';
 return {basis,comparison};
}
// Compare conditions over a local price label, not a whole card. Unqualified
// club names and payment cards alone do not establish an eligibility rule.
// Keep the inflections and qualifiers identical for requirements and their
// local negations. A waiver must not cancel an independent restriction.
const memberActionEN=/be (?:(?:a|an) )?(?:(?:club|active|loyalty|prime|registered|rewards?) ){0,2}members?/.source;
const memberActionPL=/(?:(?:muszę|musisz|musi|musimy|musicie|muszą|trzeba) być (?:aktywnym |aktywnymi )?członk(?:iem|ami|inią|iniami))/.source;
const memberConditions=[
 // Requirements framed as something the customer must do. Bind the
 // verb to membership or the card, not to an unrelated action in the label.
 /(?:pouze|jen(?:om)?|iba|výhradne|len) (?:s|se) (?:(?:naší|vaší|našou|vašou|platnou|touto) )?(?:(?:věrnostní|zákaznickou|členskou|klubovou|zákazníckou|vernostnou) )?kartou/iu,
 /(?:pouze|jen(?:om)?|iba|výhradne|len) (?:jako|ako) člen(?:ka|ové|ovia)?|(?:musíte|musíš) b[ýy][tť] člen(?:kou|em|om)/iu,
 new RegExp("(?:must|have to|need to|(?:are|is) required to|must not|cannot|mustn['’]t) "+memberActionEN,'iu'),
 new RegExp(memberActionPL,'iu'),
 /(?:muss|musst|müssen) (?:ein )?(?:aktives |registriertes )?(?:club|klub)?mitglied sein/iu,
 /(?:dois|doit|devez|doivent|faut) être (?:un |une )?(?:membres?|adhérent(?:e)?s?)/iu,
 /(?<!\p{L})(?:nur mit (?:der )?karte|mit (?:der )?karte (?:zum (?:vorteils|sonder|aktions|vorzugs)preis|günstiger|sparen)|(?:vorteils|sonder|aktions|vorzugs)preis (?:nur )?mit (?:der )?karte)(?!\p{L})/iu,
 /(?:only (?:with|for)|exclusively for) (?:(?:our|your|a|the) )?(?:(?:store|rewards?|loyalty|club) )?card(?: holders?)?|(?:store|club|loyalty|rewards?) card(?:s| holders?)?|card[- ]?holders? (?:only|price|exclusive)/iu,
 /(?:cena )?(?:dla|tylko dla) posiadaczy kart[ay]|(?:kunden|club|klub|treue)karten(?:preis|rabatt)|réservé(?:e)? aux (?:adhérents|détenteurs (?:de la|d'une) carte)/iu,
 /(?:pouze |jen |jenom )?(?:pro (?:registrované )?(?:členy|držitele (?:věrnostní |klubové |zákaznické )?karty)|se (?:zákaznickou|členskou) kartou)|členství(?: (?:je )?(?:povinné|nutné|vyžadováno))?|členská cena|s kartou (?:klubu|věrnostního programu)/iu,
 /(?:iba |výhradne |len )?(?:pre (?:registrovaných )?(?:členov|držiteľ(?:a|ov) (?:vernostnej |klubovej |zákazníckej )?karty)|s (?:klubovou|zákazníckou|členskou) kartou)|členstvo|členská zľava/iu,
 /(?:exclusive(?:ly)? (?:to|for)|(?:only )?for) (?:registered |prime |club |loyalty |rewards? )?members?|(?:loyalty|club|membership|member|rewards?) card(?: holders?)?|(?:prime|club|registered) members?|members pay|member discount|members?' pricing/iu,
 /(?:adhésion|carte de fidélité|prix (?:des? |pour les )?membres?|pour les (?:membres|adhérents)|offre adhérents?)/iu,
 /(?:członkostwo|dla członków|(?:z |za okazaniem )?kart[ąay] (?:klubow[ąae]j?|lojalnościow[ąae]j?)|cena klubowa)/iu,
 /(?:mitglied(?:s|er)preis|mitgliedschaft|(?:für |nur für |exklusiv für )?(?:club|klub)mitglieder|für (?:mitglieder|karteninhaber|registrierte (?:kunden|nutzer|käufer))|(?:club|klub|treue|kunden)karte|mitgliedsausweis)/iu
];
// Strip a positive pair as one clause. A requirement elsewhere must stay visible.
const cardAlternatives=/(?<![\p{L}\p{N}])(?:s (?:(?:klubovou|členskou|věrnostní|zákaznickou|vernostnou) )?kartou (?:i|a|nebo|či|aj|alebo) bez (?:ní|nej|karty)|z kartą (?:lub|i|albo) bez (?:niej|karty)|with (?:or|and) without (?:a |an |your )?(?:(?:loyalty|member(?:ship)?|club|rewards?|store) )?card|mit (?:und|oder) ohne (?:kunden|mitglieds|club|klub|treue)?karte|avec (?:ou|et) sans (?:la )?carte(?: de fidélité)?)(?![\p{L}\p{N}])/giu;
const membershipWaivers=[
 /(?:nepotřebujete|nepotrebujete) (?:věrnostní|zákaznickou|klubovou|členskou|vernostnú|zákaznícku) kartu|(?:věrnostní|zákaznickou|klubovou|členskou|vernostnú|zákaznícku) kartu (?:nepotřebujete|nepotrebujete)/iu,
 /členst(?:ví|vo) (?:v klub[ue] )?(?:není|nie je) (?:podm[ií]nkou|podmienkou|nutn[ée]|povinné)/iu,
 new RegExp('nie '+memberActionPL,'iu'),
 new RegExp("(?:no need to|(?:do not|don['’]t|does not|doesn['’]t) (?:need|have) to|(?:are|is) not required to|needn['’]t) "+memberActionEN,'iu'),
 /(?:do not|don['’]t) (?:need(?: to)?|have to) (?:(?:a|your|the) )?(?:store|loyalty|club|rewards?|membership|member) card/iu,
 /(?:brauche|brauchst|brauchen|benötigen|benötigst) keine (?:club|klub|treue|kunden)karte|nie (?:potrzebujesz|potrzebujecie) karty (?:klubowej|lojalnościowej)/iu,
 /sans obligation (?:d['’]adhésion|de présenter (?:une |la )?carte de fidélité)/iu,
 /(?:members and non[- ]members|non[- ]members and members) pay the same(?: price)?|same price for (?:members and non[- ]members|non[- ]members and members)/iu,
 /no need for (?:a |an )?(?:(?:loyalty|store|club|membership|rewards?) card|(?:club |prime )?membership)|(?:store|club|loyalty|rewards?|membership) card (?:is )?not (?:necessary|required|needed|mandatory)|pas besoin (?:de (?:la |votre )?carte de fidélité|d['’]adhésion)/iu,
 /(?:no (?:club |prime )?membership (?:is )?(?:required|needed|mandatory)|(?:a )?(?:club|store|loyalty|rewards?) card is not required)/iu,
 /(?:členství (?:v klubu |ve věrnostním programu )?|členstvo v klube )(?:není|nie je) (?:nutné|vyžadováno|vyžadované|potřebné|potrebné|povinné)|(?:věrnostní|klubová|členská|zákaznická) karta není (?:nutná|vyžadována|povinná|potřebná)/iu,
 /karta (?:klubowa|lojalnościowa) nie jest (?:wymagana|konieczna)|aucune (?:carte de fidélité|adhésion) (?:n'est |n’est )?(?:requise|nécessaire)/iu,
 /bez (?:nutnosti )?(?:členství|členstva|(?:věrnostní|klubové|zákaznické|členské|vernostnej|klubovej|zákazníckej) karty)|členství (?:není (?:vyžadováno|nutné|povinné)|je (?:volitelné|nepovinné))|členstvo (?:sa nevyžaduje|nie je (?:potrebné|povinné))/iu,
 /(?:no (?:prime |club )?membership (?:required|needed)|(?:prime |club )?membership (?:is )?(?:optional|not (?:required|needed|mandatory))|(?:without (?:a |an )?|no )(?:loyalty|club|membership|rewards?) card(?: (?:required|needed))?|(?:loyalty|club|membership|rewards?) card (?:is )?(?:optional|not (?:required|needed)))/iu,
 /sans (?:(?:une |la )?carte de fidélité|adhésion)|(?:adhésion|carte de fidélité) (?:non requise|facultative|non obligatoire)/iu,
 /bez karty (?:klubowej|lojalnościowej)|członkostwo (?:nie jest wymagane|opcjonalne)/iu,
 /(?:auch )?ohne (?:mitgliedschaft|(?:kunden|club|klub|treue)karte)|keine? (?:mitgliedschaft|mitgliedsausweis|(?:kunden|club|klub|treue)karte) (?:nötig|erforderlich|notwendig)|(?:mitgliedschaft|(?:kunden|club|klub|treue)karte) (?:ist )?nicht (?:nötig|erforderlich|notwendig)/iu
].map(re=>new RegExp('(?<![\\p{L}\\p{N}])(?:'+re.source+')(?![\\p{L}\\p{N}])','giu'));
// Look in both directions inside one short clause. A missing benefit
// without the card requires the card, even when the phrase starts with
// wording that alone could waive it. Do not remove separate conditions.
const absentCard=String.raw`(?:bez (?:této |tejto |tej )?(?:(?:věrnostní|klubové|klubovej|vernostnej|zákaznické) )?karty(?: klubowej| lojalnościowej)?|ohne (?:die |ihre? )?(?:kunden|mitglieds|club|klub|treue)?karte|without (?:(?:our|your|a|the) )?(?:(?:loyalty|club|membership|member|rewards?|store) )?card|sans (?:la |votre |une )?carte(?: de fidélité)?)`;
const excludedBenefit=String.raw`(?:nelze|nemůžete|nemôžete|nezísk[áa]\p{L}*|nedostan\p{L}*|neplatí|neplatn[áýé]|nepřizná\p{L}*|nie (?:skorzysta\p{L}*|uzyska\p{L}*|obowiązuje|otrzyma\p{L}*)|kein(?:e[nrsm]?)? (?:rabatt|vorteil)|nicht (?:gültig|möglich|verfügbar)|gilt (?:der |dieser )?(?:preis |rabatt )?nicht|does(?: not|n['’]t) apply|cannot (?:claim|buy|order|get)|not (?:available|valid|applicable|eligible)|non (?:valable|valide|applicable|disponible)|ne s['’]applique pas|impossible)`;
const nearbyWords=String.raw`(?:[\s,:]+[\p{L}’'-]+){0,5}[\s,:]+`;
const missingBenefit=new RegExp(String.raw`(?<!\p{L})(?:`+absentCard+nearbyWords+excludedBenefit+'|'+excludedBenefit+nearbyWords+absentCard+String.raw`)(?!\p{L})`,'iu');
function membershipText(value){
 // Strip only explicit waivers. Other conditions on the same line still apply.
 let unclaimed=value.normalize('NFKC').replace(cardAlternatives,' ').replace(/[\u2010-\u2015\u2212]/gu,'-')
   .replace(/\bisn['’]t\b/giu,'is not');
 // A denial of eligibility without the card is not a waiver.
 if(/(?:not (?:available|valid|applicable)|cannot (?:buy|order)|unavailable|nelze(?: koupit| objednat)?|neplatí|není možn[áýé]|nemožno|nicht möglich|impossible|pas disponible|niedostępna) (?:without|bez|ohne|sans)\b/iu.test(unclaimed)||
    /(?:without|bez|ohne|sans) [^.,;·]{1,48} (?:not (?:available|valid)|nelze|neplatí|není možn[áéý]|nicht möglich|impossible)/iu.test(unclaimed))return unclaimed;
 for(const waiver of membershipWaivers)unclaimed=unclaimed.replace(waiver,' ');
 return unclaimed.replace(/(?<![\p{L}\p{N}])(?:non[- ]members?(?:[- ]price)?|without (?:a )?(?:club )?membership|(?:club )?membership (?:is )?not (?:required|needed)|no (?:club )?membership (?:required|needed))(?![\p{L}\p{N}])/giu,' ');
}
function observedPriceConditions(value){
 const unwaived=membershipText(value);
 const deniedBenefit=value.normalize('NFKC').match(missingBenefit)?.[0];
 const generic=/^(?:required|code|discount|only|price|nutný|povinný)$/iu;
 const codes=Array.from(value.matchAll(couponCode),match=>match.groups.code).filter(code=>!generic.test(code));
 const quantities=quantityConditions.flatMap(pattern=>Array.from(
  value.matchAll(new RegExp(pattern.source,pattern.flags+'g')),found=>({
   kind:'quantity',value:found[1].replace(/^0+(?=\d)/u,''),...quantityMeaning(found[0]),
   ...(found[2]?{unit:found[2].toLowerCase().replace(/\.$/u,'')}:{})
  })));
 return [
  ...(couponTerm.test(value)?(codes.length?codes:[null]).map(code=>({kind:'coupon',value:code})):[]),
  ...[membershipTerm,localMembership,...memberConditions.map(pattern=>new RegExp('(?<![\\p{L}\\p{N}])(?:'+pattern.source+')(?![\\p{L}\\p{N}])',pattern.flags))].flatMap(pattern=>Array.from(
   unwaived.matchAll(new RegExp(pattern.source,pattern.flags+'g')),match=>({kind:'membership',value:match[0].toLowerCase()}))),
  ...(deniedBenefit?[{kind:'membership',value:deniedBenefit.toLowerCase()}]:[]),
  ...quantities,
  ...quantityWords.flatMap(pattern=>Array.from(value.matchAll(pattern),match=>({
   kind:'quantity',value:wordQuantity.has(match[1].toLowerCase())?String(wordQuantity.get(match[1].toLowerCase())):null,
   unit:match[2].toLowerCase(),...quantityMeaning(match[0])
  }))),
  ...[eligibilityTerm,localEligibility].flatMap(pattern=>Array.from(
   value.matchAll(new RegExp(pattern.source,pattern.flags+'g')),match=>({kind:'eligibility',value:match[0].toLowerCase()}))),
 ];
}
// Only use a short adjacent label without an amount. A neighbouring
// offer, a struck-out price or a reference amount is not a label.
// Bare adverbs need a nearby amount, not just a word in a product name.
const recurringAmount=/(?:\p{Nd}[\p{Zs}\t]*(?:\p{Sc}|kč|zł|eur|czk|pln|usd|gbp|chf)?[\s,]*(?:denně|denne|týdně|týždenne|ročně|ročne|täglich|wöchentlich|jährlich|dziennie|tygodniowo|rocznie|quotidien(?:ne)?|hebdomadaire|mensuel(?:le)?|annuel(?:le)?|daily|weekly|monthly|annually|yearly)(?!\p{L})|(?:\/\s*|(?:za|per|par|na|pro|jede[nmsr]?)\s+)(?:týden|týždeň|rok|měsíc|miesiąc|tydzień|semaine|an|année|yr|wk|woche|jahr)(?!\p{L}))/iu;
const additionalRoles=[
 ['basket',/(?<!\p{L})(?:(?:konečná |celková |výsledná |finální )?(?:suma|částka|hodnota|cena) (?:celé |celej |celého )?(?:objednávky|košíku|košíka|nákupu)|(?:grand |sub[- ]?)?total (?:payable |due )?(?:for |on |of )?(?:(?:the|your|this) )?(?:(?:entire|whole) )?(?:cart|basket|order)|(?:gesamt|zwischen|end)?summe (?:der|ihrer|dieser) bestellung)(?!\p{L})/iu],
 ['basket',/(?<!\p{L})(?:(?:súčet|součet|spolu|celkem|celkom|dohromady) za (?:celý )?nákup|(?:łącznie|suma|razem|do zapłaty) za (?:zakupy|wszystkie (?:zakupy|produkty|pozycje|towary)))(?!\p{L})/iu],
 ['basket',/(?<!\p{L})(?:celková (?:suma|částka) (?:objednávky|košíku|košíka)|(?:łącznie|suma|(?:kwota )?do zapłaty) za (?:całe )?zamówienie|(?:gesamt)?summe (?:für )?alle[rn]? (?:artikel|produkte)|total de (?:votre|cette|la) commande)(?!\p{L})/iu],
 ['estimate',/^(?:cena (?:již |už )?od|prix à partir de|price from|preis ab|až do|od|ab|from)\s*[:：]?$|(?:cena (?:již |už )?od|price from|prix à partir de|preis ab)\s*[:：]?\s*(?=[\p{Sc}\p{Nd}])|\p{Nd}\s*(?:kč|czk|eur|usd|pln|zł|\p{Sc})\s+od$/iu],
 ['former',/(?:nejlevněji|nejnižší(?: cena)?|najnižšia(?: cena)?) (?:za|v|během|počas) (?:(?:posledn[íý]ch|předchozích) )?\d+ (?:dní|dnů|dnech)|prix (?:précédent|antérieur)|ancien prix|regular price|(?:obvyklá|ceníková|doporučená) cena|empfohlener verkaufspreis|poprzednia cena/iu],
 ['discount',/ušetř(?:ili(?: jste)?|ete|eno)|ušetr(?:ili|íte|ené)|odpočet|vrátíme vám|zaoszczędzono|montant de la remise|savings|you saved|ersparnis/iu],
 ['basket',/(?<!\p{L})(?:za (?:celou |celú )?(?:objednávku|košík)|celková (?:cena|hodnota) (?:objednávky|košíku|košíka)|(?:součet|súčet|celkem|spolu) (?:za )?(?:všechny položky|košík[ua]?|objednávk[auy])|(?:warenkorb|bestell)(?:summe|wert|gesamt(?:betrag)?)|gesamtpreis der bestellung|suma koszyka|razem za zamówienie|(?:montant |prix )?total (?:du panier|de la commande)|total (?:for |of )?(?:(?:your|the|this) )?(?:(?:entire|whole) )?(?:basket|cart|order|all items)|(?:cart|basket|order) (?:grand )?total)(?!\p{L})/iu],
 ['basket',/součet položek|súčet položiek|k úhradě za objednávku|k úhrade za objednávku|order total|total de la commande|bestellsumme|suma zamówienia|suma częściowa|sub[- ]?total|celkem k úhradě|gesamtbetrag|sous-total/iu],
 ['fee',/^\s*\+\s*(?=[\p{Sc}\p{Nd}])|pojištění|predĺžená záruka|prodloužená záruka|(?:extended )?warranty|insurance|assurance|příplatek|záruka(?=\s*[:\d])/iu],
 ['financing',/výše úvěru|výška úveru|loan amount|ratenzahlung|montant du crédit|subscription|předplatné|predplatné/iu],
 ['credit',/kredit|poukaz v hodnotě|bonus(?=\s*[:\d])/iu],
 ['conditional',/klubová(?: cena)?|code required|après (?:le )?code|z kodem|po zadaní kódu/iu],
 ['basket',/(?<!\p{L})(?:košík|nákupní košík|v košíku celkem|(?:shopping )?cart(?: total| subtotal)?|warenkorb|panier|koszyk)(?!\p{L})/iu],
 ['shipping',/k dopravě zdarma (?:ještě )?(?:zbývá|chybí)|(?:zbývá|chybí).{0,48}do dopravy zdarma|za přepravu|za dostawę|versandkosten|until free shipping/iu],
 ['fee',/(?<!\p{L})(?:dobírka|platba na dobírku|bankovní převod|hotově|cash on delivery|payment fee)(?!\p{L})/iu],
 ['former',/(?<!\p{L})(?:star[áa] cena|nejnižší za (?:posledních )?\d+ dní|běžně|namísto|místo(?=\s*[:\d])|old price|alter preis|was previously)(?!\p{L})/iu],
 ['discount',/(?<!\p{L})(?:výše slevy|refund|discount amount)(?!\p{L})/iu],
 ['unit',/(?<!\p{L})(?:měrná cena|grundpreis|unit price)(?!\p{L})/iu],
 ['lower-bound',/(?<!\p{L})(?:more than|over|více než)\s*(?=[\p{Nd}\p{Sc}])/iu],
 ['preorder',/(?<!\p{L})(?:předobjednávka|predobjednávka|vorbestellung|przedsprzedaż|précommande|pre[- ]?order)(?!\p{L})/iu],
 ['shipping',/přepravné|porto|versandpauschale|odeslání přes|osobní odběr za|cena za odvoz/iu],
 ['financing',/měsíční nájem|při pronájmu|půjčovné|mietpreis|down payment|due today|\d+\s*krát\s*\d+/iu],
 ['fee',/cena (?:za (?:instalaci|montáž)|služby)/iu],
 ['deposit',/zálohu/iu],
 ['former',/najniższa cena z \d+ dni/iu],
 ['time-rate',/na \d+ měsíců|(?:za|je|par) kilogram(?:m|me)?/iu],
 ['conditional',/s kartičkou|po uplatnění kódu|pri nákupe (?:dvoch|\d+) kusov|refurbished price/iu],
 ['fee',/zbývá doplatit|vratný obal|einmalige gebühr/iu],
 ['discount',/po odečtení cashbacku|après remboursement/iu],
 ['net',/preis ohne umsatzsteuer|hors tva/iu],
 ['former',/již prodáno|prodáno za|vydraženo za|sold for|včera|minulá cena|bývalo|poprzednia cena|doporučená (?:maloobchodní )?cena|přeškrtnutá cena|rrp|prix conseillé/iu],
 ['auction-bid',/nejvyšší nabídka|aktuální nabídka v aukci|starting bid/iu],
 ['unavailable',/skončeno|není k dispozici/iu],
 ['discount',/kredit zpět|úspora|po vrácení peněz|sie sparen|rabat|korting/iu],
 ['trade-in',/s výkupem|za starý přístroj|po vrácení starého|avec reprise/iu],
 ['time-rate',/\/\s*(?:kus|km|hod|mies|\d+ (?:dní|days))|p\.a\.|za běžný metr|price per pound|co miesiąc|pro übernachtung|je angefangene stunde|alle zwei wochen|toutes les deux semaines|à la semaine/iu],
 ['conditional',/po p[řr]ihl[áa][šs]en[íi]|pro (?:přihlášené|registrované)|po zadání kódu|slevov[ýé]m? kód(?:u|em)?|se slevovým kódem|členská cena|klubová cena|s registrací|pre členov|iba s aplikáciou|dla zalogowanych|po wpisaniu kodu|cena klubowa|mit gutschein|avec (?:le code|la carte)|sur présentation de la carte|tarif abonné|prix membre|only for members|loyalty card price|(?:jen|pouze) s tarifem|předplatné od|subscription price|sur abonnement|abonnement mensuel|for the first month|with \d+ month contract/iu],
 ['bundle',/druhý kus|při odběru (?:alespoň )?(?:dvou|\d+) balení|bei abnahme von (?:\d+|zwei|drei|vier|fünf) stück|when you buy (?:two|three|four|five)(?!\s*(?:items?|packs?))/iu],
 ['estimate',/nejméně|nejvýše|maximálně|přibližně|orientačně|odhad(?:em)?|cca|as low as|estimated price|up to|less than|at least|více než|a více|nebo méně|pod|poniżej|jusqu[’']à|už od/iu],
 ['shipping',/(?<!\p{L})(?:poštovné|balné|dopravné|cena přepravy|za wysyłkę|liefergebühr)(?!\p{L})/iu],
 ['financing',/akontace|monthly payment|monatliche rate|pronájem|pronajmout za/iu],
 ['auction-bid',/příhoz|vyvolávací cena/iu],
 ['former',/(?<!\p{L})(?:statt|au lieu de|was|p[ůô]vodn[íá] cena|před akcí|včerejší cena|historické minimum|nejnižší cena za|cena regularna)(?!\p{L})/iu],
 ['discount',/(?<!\p{L})(?:sleva|zľava|ušetř[ií]te|ušetríte|ersparnis|you save|oszczędzasz|économisez|de réduction)(?!\p{L})/iu],
 ['trade-in',/výkup(?:u|ní|ním)?|trade[- ]in/iu],
 ['fee',/cena opravy/iu],
 ['unavailable',/prodej ukončen|vyprodáno|sold out|nicht verfügbar|rupture de stock|brak w magazynie/iu],
 ['conditional',/(?:s lidl plus|s clubcard|(?:pouze|jen|jenom|iba|len) s kartou|s (?:věrnostní kartou|kartou(?! (?:lze|je možné|můžete|môžete|možno) (?:za)?plati[tť](?!\p{L})))|z kartą|z kodem|po odečtení slevového kódu|pro členy|pro nové zákazníky|jen v aplikaci|s mobilní aplikací|nur mit kundenkarte|members only|subscription only|réservé aux membres|coupon\s+\w+|při (?:koupi|nákupu)|pri kúpe|przy zakupie|ab \d+ stück|buy \d+ or more)/iu],

 ['time-rate',recurringAmount],
 ['time-rate',/\/\s*(?:d|wk|wks|yrs?|mo|mos)(?![\p{L}\p{N}])/iu],
 ['conditional',/\p{Nd}\s*[%％]\s*(?:z|ze|of|von|de)\s+(?:\p{Sc}\s*|\p{L}{1,3}\s+)?\p{Nd}/iu],
 ['former',/(?:dříve|před\s+slevou|previous(?:\s+lowest)?\s+price|(?:usual|list|old|original)\s+price|preis\s+zuvor|(?:ehemaliger|alter)\s+preis|prix\s+(?:initial|barré)|było|przed\s+obniżką|cena\s+przed\s+rabatem)/iu],
 ['financing',/(?:\/\s*(?:kalendářní\s+měsíc|týždeň|miesiąc)|(?:na\s+měsíc|im\s+monat|por\s+mes|al\s+mese|per\s+(?:maand|fortnight|annum)|each\s+(?:month|year|week)|every\s+\d+\s+(?:weeks?|months?)|billed\s+(?:monthly|annually)))/iu],
 ['fee',/(?:příplatek|doplatek|opłata\s+serwisowa|pakuotės\s+mokestis|frais\s+de\s+dossier|(?:handling|service)\s+fee|import\s+charges)/iu],
 ['deposit',/leergutpfand/iu],
 ['shipping',/koszt\s+wysyłki/iu],
 ['credit',/(?:rückerstattung|cashback|after\s+rebate)/iu],
 ['trade-in',/with\s+trade[- ]in/iu],
 ['conditional',/(?:při\s+(?:odběru\s+nad|platbě\s+předem)|pouze\s+(?:v\s+aplikaci|pro\s+registrované)|pro\s+předplatitele|tylko\s+w\s+aplikacji|mit\s+app|für\s+neukunden|nur\s+mit\s+anmeldung|prix\s+adhérent|pour\s+les\s+abonnés|in\s+app\s+only|with\s+(?:subscription|loyalty\s+card))/iu],
].map(([name,re])=>[name,new RegExp('(?:(?<!\\p{L})|(?=/))(?:'+re.source+')(?!\\p{L})','iu')]);
function priceRoles(field,contextText){
 const hint=label(field.fieldHint);
 const clean=value=>label(value).normalize('NFKC').replace(/\p{Default_Ignorable_Code_Point}/gu,'')
  .replace(/(?<!\p{L})(?:poštovné zdarma|sleva (?:už je|již) započtena|bez nutnosti výkupu|žádná akontace|no (?:trade[- ]in|deposit) required|není nutný slevový kód|bez (?:(?:slevového )?kódu|kup[oó]nu)|without (?:a )?(?:coupon|promo code)|no promo code (?:required|needed))(?!\p{L})/giu,' ').replace(/\s+/gu,' ').replace(/\bno (?:coupon|membership|code) (?:required|needed)\b/giu,'')
  .replace(/(?:^|\s)(?:bez kup[oó]nu|bez akontace|no deposit|zdarma doprava|sleva již započtena)["']?\s*$/iu,'').trim();
 const text=clean(field.text??field.roleEvidence?.rendered.text);
 const neighbors=(field.roleEvidence?.neighbors??[]).map(clean).filter(v=>v&&!priceCandidates({state:'observed',text:v}).candidates.length||
  /^(?:při nákupu nad|minimum order)/iu.test(v));
 const additional=[clean(field.roleEvidence?.rendered.text),clean(field.roleEvidence?.declaredLabel.text),clean(contextText),...(field.roleEvidence?.qualifiers??[]).map(clean),...(field.roleEvidence?.generated??[]).map(clean),...neighbors]
  .filter(value=>value&&value!==text);
 // An invisible boundary can occur inside a word or between two words.
 const spaced=[field.text,field.roleEvidence?.rendered.text,field.roleEvidence?.declaredLabel.text,contextText,...(field.roleEvidence?.qualifiers??[]),...(field.roleEvidence?.generated??[]),...(field.roleEvidence?.neighbors??[])]
  .filter(v=>v&&/\p{Default_Ignorable_Code_Point}/u.test(v)).map(v=>clean(v.replace(/\p{Default_Ignorable_Code_Point}/gu,' ')));
 additional.push(...spaced);
 const terms=[text,...additional];
 const packageSizes=[...new Set(terms.flatMap(t=>[...t.matchAll(/(?<!\p{L})(?:balení po|balenie po|pack of|lot de)\s+([1-9]\d{0,6})(?:\s*(?:ks|kusů|kusy|pieces|pièces|units?))?(?![\p{L}\d.,])/giu)].map(m=>Number(m[1]))))];
 const conditionEvidence=[...new Map(terms.flatMap(observedPriceConditions).map(entry=>[JSON.stringify(entry),entry])).values()];
 const conditions=[...new Set(conditionEvidence.map(entry=>entry.kind))];
 const taxBasis=[...new Set(terms.flatMap(taxBases))];
 const units=[...new Set(terms.flatMap(value=>[
  ...[...value.matchAll(unitRate),...value.matchAll(reciprocalRate)].map(normalizedUnit),
   ...(/(?<!\p{L})(?:za (?:(?:jeden|1) )?kus|per (?:item|piece)|(?:je|pro) stück|za sztukę|einzelpreis|prix unitaire|cena jednostkowa)(?!\p{L})/iu.test(value)?['1 ks']:[]),
  ...(/\b(?:le|au)\s+kilo\b/iu.test(value)?['1 kg']:[]),
 ]))];
 const adjacentShipping=/^(?:(?:cena|poplatek\s+za)\s+doprav[yu]|versandkosten|lieferkosten|(?:shipping|delivery)\s+(?:cost|fee)|koszty\s+dostawy)\s*[:：]?$/iu.test(label(field.roleEvidence?.nearbyLabel));
 const nearby=neighbors[0]??'';
 const adjacentFormer=adjacentCzechFormer.test(nearby);
 // Two accepted payment methods do not, on their own, state a fee.
 const tenderChoice=/(?<!\p{L})(?:kartou (?:nebo|či|i) hotově|hotově (?:nebo|či|i) kartou)(?!\p{L})/giu;
 const roleText=value=>value.replace(cardAlternatives,' ').replace(tenderChoice,' ');
 const roleTerms=terms.map(roleText);
 const uncertainAmount=terms.some(t=>/^(?:až|bis|do|od|ab|max\.?|s kódem)\s*[:：]?$|(?:^|\s)(?:až|bis|do|max\.?|[≤≥<>≈~])\s*(?:\p{Sc}\s*)?\p{Nd}|\p{Nd}\s*(?:\p{Sc}|kč|eur|pln|usd)?\s*\+\s*$|\p{Nd}\s*(?:…|\.{2,3}|→)\s*\p{Nd}/iu.test(t));
 if(nearby&&!/[\p{Nd}\p{Sc}]/u.test(nearby))roleTerms.push(roleText(nearby));
 // A matching numeric quote does not establish its purpose. Check the
 // amount, its labels and its structural role on every fresh observation.
 // Do not combine words from different fields into a synthetic claim.
 const contextual=[
  ['former',/(?<!\p{L})(?:původní|pôvodn[áý]|dřívější|předchozí|predchádzajúca|historická nabídka|formerly|previous(?:ly)?|old price|original price)(?=$|[\s:：]*[\p{Sc}\p{N}:：])/iu],
  ['pending',/(?<!\p{L})(?:aktualizuji|aktualizujeme|aktualizuje sa|aktualizuje se|updating|price pending|calculating)(?!\p{L})/iu],
  ['contradictory',/^(?:zdarma|zadarmo|free|gratis|gratuit|kostenlos)[.!]?$/iu],
  ['cashback',/(?<!\p{L})(?:zp[eě]t|naspäť|cash[\s-]?back|rebate|money back|Geld zurück|remboursés?)(?!\p{L})/iu],
  ['credit',/(?<!\p{L})(?:(?:do|na|ve|v) kredit(?:u|ech)|(?:získáte|získate|obdržíte|earn)(?:\s+only)?\s*[\p{Sc}\p{Nd}]|in credits?)(?!\p{L})/iu],
  ['discount',/(?:[\p{Nd}]\s*%?\s+off(?!\p{L})|(?<!\p{L})(?:taniej|zľava na|discount of)(?!\p{L}))/iu],
  ['lower-bound',/(?<!\p{L})(?:cena začín[áa](?: na| od)?|starts? at|starting at|from only|(?:od|ab)(?=\p{Nd})|& up|and up)(?!\p{L})/iu],
  ['estimate',/(?<!\p{L})(?:bis zu|höchstens|at most)(?=$|[\s:：]*[\p{Sc}\p{N}:：])/iu],
  ['introductory',/(?<!\p{L})(?:(?:na|za|pro|při) prvn[íi] (?:objednáv\p{L}*|měsíc|týden|rok|nákup)|first (?:order|month|purchase) only)(?!\p{L})/iu],
  ['bundle',/(?<![\p{L}\p{N}.,])(?:[2-9]|[1-9]\d+)\s+(?:(?:ks|kusy|kusů|items?|pcs\.?)\s+)?(?:za|for|für|pour)\s*[\p{Sc}\p{Nd}]/iu],
  ['conditional',/(?<!\p{L})(?:s (?:kartou )?isic|with (?:the )?code|with membership|mit code)(?!\p{L})/iu],
  ['net',/(?<!\p{L})(?:plus (?:sales )?tax|tax excluded|before tax)(?!\p{L})/iu]
 ];
 const contextRoles=[...contextual,...additionalRoles].filter(([,re])=>roleTerms.some(t=>re.test(t.normalize("NFC")))).map(([role])=>role);
 const roles=[...new Set([...(uncertainAmount?['estimate']:[]),...contextRoles,...(field.structuralPriceRole?[field.structuralPriceRole]:[]),...(adjacentShipping?['shipping']:[]),...(adjacentFormer?['former']:[]),...(conditions.length?['conditional']:[]),...(units.length?['unit']:[]),...[
  ['financing',/payment-option|installment|instalment|monatlich|měsíčně|mesačne|miesięcznie|spl[aá]tk|erste\s+rate|\b(?:rata|rat)\b|\d\s*[×x]\s*[$€£]|\ben\s+\d+\s+fois\b|(?:\/|(?<![\p{L}\p{M}])(?:per|pro|je|za|par|a)\s+)\s*(?:months?|mo|mois|mesia[cč]|mesač|měsíc|monate?|jahr|woche|years?|weeks?)(?![\p{L}\p{M}\p{N}_])/iu],
  ['time-rate',/(?:\/\s*|(?<!\p{L})(?:per|pro|je|za|na|par)\s+)(?:days?|nights?|hours?|den|deň|noc|hodin[auy]|doba|dzien|dzień|dobę|noce?|godzinę|tag(?:e)?|nacht|stunden?|jours?|nuits?|heures?)(?!\p{L})|(?<!\p{L})à\s+la\s+(?:journée|nuit)(?!\p{L})/iu],
  ['person-rate',/(?:\/\s*|(?<!\p{L})(?:per|pro|je|za|par)\s+)(?:persons?|people|guests?|osob[ęuay]|personen?|personnes?)(?!\p{L})/iu],
  ['trade-in',/po\s+(?:výkupu\s+starého|odkupie\s+starego)|(?:nur\s+)?bei\s+inzahlungnahme|avec\s+reprise\s+de\s+votre|after\s+trade[- ]in/iu],
  ['trade-in',/(?<!\p{L})(?:len\s+)?pri\s+výkupe\s+starého\s+zariadenia(?!\p{L})/iu],
  ['bundle',/(?<!\p{L})(?:při\s+nákupu\s+(?:druhého|třetího|čtvrtého)\s+kusu|pri\s+nákupe\s+(?:druhého|tretieho|štvrtého)\s+kusu|przy\s+zakupie\s+(?:drugiej|trzeciej)\s+sztuki)(?!\p{L})/iu],
  ['trade-in',/(?:cena\s+s\s+výkupním\s+bonusem|sleva\s+při\s+vrácení\s+starého\s+zařízení)/iu],
  ['financing',/\/\s*m[ěe]s\.?(?!\p{L})/iu],
  ['cashback',/\bcena\s+s\s+cashback\b/iu],
  ['rental',/(?<!\p{L})(?:pronajmout\s+za|cena\s+pronájmu)(?!\p{L})/iu],
  ['time-rate',/(?:\/\s*|(?<!\p{L})(?:per|pro|je|za|par)\s+)(?:\d+(?:[.,]\d+)?\s*)?(?:noc|nacht|minut[auy]?|min\.?|hodin[auy]|hrs?\.?|h)(?![\p{L}\p{N}])|(?<!\p{L})à\s+la\s+minute(?!\p{L})|\bbilled\s+daily\b/iu],
  ['person-rate',/(?<!\p{L})(?:p\.\s*p\.(?!\p{L})|(?:per|pour|na|za)\s+(?:1\s+)?(?:adults?|personnes?|osob[ęuay])(?!\p{L}))/iu],
  ['preorder',/pendant\s+la\s+précommande|pre[- ]order\s+(?:price|only)|nur\s+bei\s+vorbestellung|pouze\s+(?:při\s+předobjednávce|na\s+předobjednávku)|cena\s+při\s+předobjedn[aá]n[íi]/iu],
  ['former',/(?<!\p{L})(?:ancien prix|avant|vorher|streichpreis|msrp|regular price before discount)(?!\p{L})/iu],
  ['conditional',/(?<!\p{L})(?:mit rabattcode|avec (?:la )?carte (?:de )?fidélité)(?!\p{L})/iu],
  ['fee',/\btax only\b/iu],
  ['unit',/(?<!\p{L})(?:par (?:litre|kilo)|pr\.\s*(?:kg|l))(?!\p{L})/iu],
  ['time-rate',/\/\s*\d+\s*(?:tage?|jours?|days?|wochen?)(?!\p{L})/iu],
  ['estimate',/(?<!\p{L})\/\s*\d+\s*$|(?<!\p{L})(?:dès|et plus|od(?=\s+\p{Nd}))(?!\p{L})/iu],
  ['shipping',deliveryTerm],
  ['deposit',/(?<!\p{L})(?:pfand(?:betrag)?|anzahlung|deposit|záloha|kauce|kaucia|kaucja|acompte|dépôt\s+de\s+garantie)(?!\p{L})/iu],
  ['credit',/(?<!\p{L})(?:počáteční\s+kredit|počiatočný\s+kredit|startguthaben|initial\s+credit|store\s+credit|(?:odložte|našetřete)(?:\s+[^.]{1,80})?\s+na\s+(?:další|příští)\s+nákup)(?!\p{L})/iu],
  ['fee',/éco-part|surcharge|poplatek|buyer\s+protection\s+fee|ochran[ay]\s+kupujíc[ií]ch|ochrona\s+kupujących|frais\s+de\s+protection/iu],
  ['auction-bid',/aktuáln[íy]\s+(?:příhoz|príhoz|ponuka\s+v\s+aukcii)|aktuelle[sn]?\s+(?:gebot|höchstgebot)|aktualna\s+oferta\s+licytacji|obecna\s+oferta\s+licytacji|current\s+bid|enchère\s+actuelle/iu],
  ['loyalty-conversion',/(?:za\s+každých|za\s+každ[ée])\s+\d.+(?:bod|penn[ií]k)|[=]\s*\d+\s+.*(?:active\s+beauty|body|bod|punkte?)|\d+\s*(?:kč|€|zł|eur)\s+(?:za|per)\s+(?:bod|point|punkt)/iu],
  ['order-threshold',/minim[aá]ln[íay]\s+(?:hodnota|cena|výška)\s+objedn[aá]vky|mindestbestellwert|minimum\s+order(?:\s+value)?|minimalna\s+wartość\s+zamówienia|minimum\s+d['’]achat/iu],
  ['net',netTax],
  ['basket',/(?<!\p{L})(?:(?:stav|obsah|hodnota|v|cena) košík[ua]|celkem (?:za )?objednávk[au]|mezisoučet|medzisúčet|zwischensumme|(?:bag|basket|order) (?:sub)?total|subtotal|sous[- ]total|wartość koszyka|razem w koszyku)(?!\p{L})/iu],
  ['conditional',/(?<!\p{L})(?:s (?:poukazem|poukazom|poukázkou|voucherem|kup[oó]nem)|po uplatnění (?:slevového )?kódu|(?:app[- ]only|only (?:in (?:the )?app|with (?:a )?code))|hodnota poukazu)(?!\p{L})/iu],
  ['unit',/(?<!\p{L})(?:les \d+ (?:g|kg|ml|l)|(?:za )?(?:balení po|balenie po|pack of|lot de) \d+)(?!\p{L})/iu],
  ['former',/(?<!\p{L})(?:former price|ursprünglicher preis|unverbindliche preisempfehlung|niedrigster preis|prix le plus bas|lowest price|(?:najnižšia|nejnižší|najniższa)(?: cena)? (?:za|z|v|w|počas))(?!\p{L})/iu],
  ['savings',/(?<!\p{L})(?:ušetřeno|ušetrené|you saved|économies|rabatt)(?!\p{L})/iu],
  ['shipping',/(?<!\p{L})(?:wysyłka)(?!\p{L})/iu],
  ['insurance',/(?<!\p{L})pojištění(?!\p{L})/iu],
  ['recurring',/(?<!\p{L})za každý měsíc(?!\p{L})/iu],
  ['tax',/(?<!\p{L})tax(?:\s*[:：]|\s+(?=[\p{Nd}\p{Sc}]))/iu],
  ['former',inlineCzechFormer],
  ['former',/presavingsprice|vergleichspreis|\buvp\b|prix\s+de\s+référence|najniższa\s+cena\s+z\s+ostatnich|\b(?:was|původně|pôvodne)\s+(?:[$€£]|\d)/iu],
  ['discount',/(?:^|\s)(?:save|ušetříte|ušetríte|oszczędzasz|économisez)\s+(?:[$€£]|\d)|\d\s*(?:€|£|\$)\s+off\b|mail[-\s]in\s+rebate/iu],
  ['approximate',/^(?:\s*(?:cca|ca\.?|approx\.?|environ)\s+)(?:\p{Sc}\s*)?\d/iu],
  ['lower-bound',/^(?:price\s+)?(?:from|starting at|od|ab|desde|vanaf|à partir de|a partire da)$/iu],
 ].flatMap(([role,re])=>{
  const shipping=role==='shipping';
  const primary=shipping?withoutDeliveryClause(text):text;
  if(role==='basket'){
   const meaningful=v=>v.replace(/(?:přidat do košíku|do košíku|add to cart|in den warenkorb|ajouter au panier|do koszyka)/giu,'');
   return re.test(meaningful(text))||additional.some(v=>re.test(meaningful(v)))||
    /(?:^|[-_ ])(?:cart|basket|kosik)[-_ ](?:total|price|amount|sum)(?:$|[-_ ])/iu.test(hint)?[role]:[];
  }
  return re.test(primary===text?`${hint} ${text}`:primary)||
   additional.some(value=>re.test(shipping?withoutDeliveryClause(value):value))?[role]:[];
 })])];
 return {roles,conditions,conditionEvidence,units,taxBasis,packageSizes};
}
function agreesWithPriceConditions(selected, expected){
 if(!selected.length||!expected.length)return false;
 if([...selected,...expected].some(term=>term.kind==='quantity'&&term.value===null))return false;
 const matches=(a,b)=>a.kind===b.kind&&a.value===b.value&&a.unit===b.unit&&a.basis===b.basis&&a.comparison===b.comparison;
 // A generic corroborating label can coexist with a specific value, but
 // cannot establish that value or override a contradictory specific one.
 return expected.every(term=>selected.some(item=>matches(item,term)))&&selected.every(item=>
  expected.some(term=>matches(item,term)||item.kind===term.kind&&item.value===null));
}
function stockAmount(value){
 const digits=decimalEvidence(value);
 if(digits.ambiguous)return null;
 const text=digits.text.normalize('NFC').replace(/[！-～]/gu,ch=>String.fromCodePoint(ch.codePointAt(0)-0xfee0))
  .replace(/\p{Zs}/gu,' ').trim().toLowerCase();
 const parsed=/^(?:(?:(?:(?:tato )?prodejna|pobočka|predajňa) m[áa] )?sklad[eo]m\s*:?\s*)?(?:(≥|>=|>|přes |více než |more than |nejméně |at least )\s*)?(\d{1,10}|[1-9]\d{0,2}(?: \d{3}){1,3})(\+)?\s*(?:ks(?:\s+skladem)?|kus(?:y|ů|ov)?|szt\.?|stück(?: verfügbar)?|pcs\.?|units?|pièces?|in stock)$/u.exec(text);
 if(!parsed)return null;
 const [,operator,grouped,plus]=parsed,number=grouped.replaceAll(' ','');
 if(operator&&plus||number.length>10)return null;
 const exclusive=/^(?:>|přes |více než |more than )$/u.test(operator);
 return {units:Number(number)+(exclusive?1:0),basis:operator||plus?'lower-bound':'exact'};
}
function verifyMinimumStock(stock,fields,owners,expected){
 const quantities=fields.filter(field=>field.kind===stock.kind);
 const evidence=fields.filter(field=>['stock-source',...['fulfilment','pickup'].filter(k=>Object.hasOwn(expected,k)),...(stock.kind==='branch-stock'?['branch']:[])].includes(field.kind));
 const [quantity]=quantities;
 const sameRecord=field=>field.state==='observed'&&owners.has(field.owner)&&field.stockRecord===quantity.stockRecord;
 const amount=quantity?.state==='observed'?stockAmount(quantity.text):null;
 const declaredVariants=fields.filter(field=>field.kind==='stock-variant');
 const variants=declaredVariants.length?declaredVariants:fields.filter(field=>field.kind==='variant'&&field.stockRecord===quantity?.stockRecord);
 const variantBinding=!quantity||quantity.stockRecord==null||!variants.length||variants.some(field=>!sameRecord(field))?'unverified':
  variants.every(field=>identity('variant',field.selectedValue??field.text)===identity('variant',expected.variant))?'matched':'conflict';
 // A card-wide seller label may describe an offer, while a seller inside a
 // stock record applies to that row only. Never combine competing records.
 const sellers=fields.filter(f=>f.kind==='stock-seller'||f.kind==='seller'&&f.stockRecord!=null);
 const sellerBinding=!sellers.length?'not-checked':
  !quantity||quantity.stockRecord==null||sellers.some(f=>!sameRecord(f))?'unverified':
  !expected.seller?'not-checked':
  sellers.every(f=>identity('seller',f.selectedValue??f.text)===identity('seller',expected.seller))?'matched':'conflict';
 const observedUnits=amount?.units??null,quantityBasis=amount?.basis??null;
 const exact=new Set((quantity?.availabilityCounts??[]).map(Number));
 if(quantityBasis==='exact')exact.add(observedUnits);
 const bounds=quantity?.availabilityLowerBounds??[];
 const conflict=exact.size>1||[...exact].some(n=>!Number.isSafeInteger(n)||n<observedUnits||bounds.some(min=>n<min));
 const recordVerified=!conflict&&['matched','not-checked'].includes(sellerBinding)&&quantities.length===1&&quantity.stockRecord!=null&&owners.size===1&&owners.has(quantity.owner)&&
  evidence.length>0&&evidence.every(field=>sameRecord(field)&&identity(field.kind,field.text)===identity(field.kind,expected[field.kind]))&&
  evidence.some(field=>field.kind==='stock-source')&&
  !quantity.stockSourceHint&&(stock.kind!=='branch-stock'||evidence.some(field=>field.kind==='branch'));

 return {kind:'minimum-stock',stockKind:stock.kind,minimumUnits:stock.units,observedUnits,quantityBasis,variantBinding,sellerBinding,...(conflict?{reason:'availability-count-conflict'}:quantity?.stockSourceHint?{reason:quantity.stockSourceHint}:{}),
  state:!amount||!recordVerified||variantBinding!=='matched'?'unverified':observedUnits>=stock.units?'matched':quantityBasis==='exact'?'insufficient':'unverified'};
}
// The merchant calendar uses the host clock and an explicit zone, never page time.
export function offerDay(timeZone,now=Date.now()){
 return merchantClock(timeZone,now).day;
}
const limitedField=f=>['aria-read-budget','aria-text-limit','aria-source-limit','field-source-limit','field-text-limit'].includes(f.state);
function verifyOffer(request,fields,price,publicVariant,source,comparison){
 const origin=source?.origin;
 const expected=request.expected??{};
 const checks=Object.entries(expected).map(([kind,value])=>{
  const observed=fields.filter(f=>f.kind===kind&&f.state==='observed').map(f=>identity(kind,f.selectedValue??f.text));
  if(fields.some(f=>f.kind===kind&&f.identityControl))return {kind,state:'unverified',reason:'identity-control'};
  const expectedTax=kind==='tax'?taxBases(label(value)):[];
  if(fields.some(f=>f.kind===kind&&limitedField(f)))return {kind,state:'unverified',reason:'field-read-limit'};
  return {kind,state:!observed.length?'missing':observed.every(x=>expectedTax.length===1?
   JSON.stringify(taxBases(x))===JSON.stringify(expectedTax):x===identity(kind,value))?'matched':'conflict'};
 });
 const blockers=checks.filter(check=>check.state!=='matched').map(check=>`${check.kind}-${check.state}`);
 if(!checks.some(x=>['sku','ean'].includes(x.kind)&&x.state==='matched'))blockers.push('offer-identity-unverified');
 if(request.expectedOrigin!==undefined){
  const state=!origin?'missing':origin===request.expectedOrigin?'matched':'conflict';
  checks.push({kind:'document-origin',state});
  if(state!=='matched')blockers.push('document-origin-'+state);
 }
 const needs=(kind,state)=>{
  checks.push({kind,state});
  if(state!=='matched')blockers.push(kind+'-'+state);
 };
 if(request.validTodayIn!==undefined){
  const clock=merchantClock(request.validTodayIn,Date.now(),request.minimumTzdb), day=clock.day, dates=fields.filter(f=>f.kind==='validity');
  const state=clock.problem?'unverified':!dates.length||dates.some(d=>d.state!=='observed')?'missing':
   dates.every(d=>label(d.text)===day)?'matched':'conflict';
  checks.push({kind:'market-day',state,...clock});
  if(state!=='matched')blockers.push('market-day-'+state);
 }
 if(request.generationReference){
  const kinds=['current-price',...(request.minimumStock?[request.minimumStock.kind]:[])];
  const refs=fields.filter(f=>kinds.includes(f.kind));
  needs('generation-reference',fields.some(f=>f.generationState==='conflict')?'conflict':
   kinds.every(k=>refs.some(f=>f.kind===k))&&refs.every(f=>f.state==='observed'&&f.generationState==='matched')?'matched':'missing');
 }
 if(request.requirePriceReference&&!request.priceReference)needs('price-reference','missing');
 if(request.expectedProductUrls){
  needs('product-url',!origin||!source?.url?'missing':request.expectedProductUrls.includes(source.url)?'matched':'conflict');
 }
 if(request.priceReference){
  const current=fields.filter(f=>f.kind==='current-price');
  needs('price-reference',current.some(f=>f.referenceState==='conflict')?'conflict':
   current.length&&current.every(f=>f.referenceState==='matched')?'matched':'missing');
 }
 if(fields.some(f=>f.identityLabelConflict))blockers.push('offer-field-label-conflict');
 if(fields.some(f=>f.provenanceIncomplete))blockers.push('offer-provenance-incomplete');
 if(fields.some(f=>f.updatePending&&(f.kind==='current-price'||f.kind==='currency-code'||Object.hasOwn(expected,f.kind)||request.validTodayIn&&f.kind==='validity'||
    request.minimumStock&&[...stockEvidenceKinds,'seller-stock','supplier-stock','variant','stock-variant','stock-seller','seller'].includes(f.kind))))
  blockers.push('offer-update-in-progress');
 if(request.expectedPublicVariant!==undefined){
  const state=publicVariant?.state!=='observed'?'missing':publicVariant.value===request.expectedPublicVariant?'matched':'conflict';
  checks.push({kind:'public-variant',state});
  if(state!=='matched')blockers.push(`public-variant-${state}`);
 }
 const amounts=fields.filter(f=>f.kind==='current-price'&&f.state==='observed'&&f.candidates?.length);
 if(price?.state!=='candidate-observed')blockers.push('current-price-unresolved');
 if(fields.some(f=>f.kind==='current-price'&&(f.state!=='observed'||!f.candidates?.length)))blockers.push('current-price-field-unresolved');
 const owners=new Set(amounts.map(field=>field.owner));
 if(owners.size!==1||owners.has(null)||fields.some(f=>f.state==='observed'&&
  (Object.hasOwn(expected,f.kind)||request.validTodayIn&&f.kind==='validity'||f.kind==='currency-code')&&!owners.has(f.owner)))blockers.push('offer-owner-unverified');
 if(Object.hasOwn(expected,'branch-stock')||request.minimumStock?.kind==='branch-stock'){
  const relevant=fields.filter(f=>f.state==='observed'&&stockEvidenceKinds.includes(f.kind)&&
   (Object.hasOwn(expected,f.kind)||f.kind==='branch-stock'&&request.minimumStock?.kind==='branch-stock'));
  const records=new Set(relevant.map(field=>field.stockRecord));
  if(!checks.some(check=>check.kind==='branch'&&check.state==='matched')||
     records.size!==1||records.has(null)||records.has(undefined))blockers.push('branch-stock-record-unverified');
  if(relevant.some(field=>field.stockSourceHint))blockers.push('branch-stock-source-conflict');
 }
 if(request.minimumStock){
  const check=verifyMinimumStock(request.minimumStock,fields,owners,expected);
  checks.push(check);
  if(check.state!=='matched')blockers.push(`minimum-stock-${check.state}`);
  if(fields.some(field=>field.kind==='variant'&&field.controlDisabled===true))blockers.push('variant-control-disabled');
 }
 const roles=new Set(amounts.flatMap(f=>f.priceRoles??[]));
 if(amounts.some(f=>f.candidates.some(c=>c.amount.startsWith('-'))))blockers.push('negative-purchase-price');
 if(amounts.some(f=>f.priceFragment))blockers.push('price-fragment');
 if(amounts.some(f=>f.numericConflict))blockers.push('price-fragment-conflict');
 if(amounts.some(f=>f.adjacentRange))blockers.push('price-adjacent-range');
 if(amounts.some(f=>f.visualClip))blockers.push('price-visual-clip-unverified');
 if(amounts.some(f=>f.representationConflict))blockers.push('price-representations-disagree');
 if(amounts.some(f=>f.priceContext&&f.priceContext!=='bound'))blockers.push('price-context-unverified');
 if(amounts.some(f=>f.generatedNumeric))blockers.push('price-generated-number-unverified');
 if(fields.some(f=>f.kind==='current-price'&&f.mixedPriceStructure))blockers.push('price-structure-mixed');
 if(amounts.some(f=>!['observed','empty'].includes(f.roleEvidence?.declaredLabel.state)))blockers.push('price-label-unverified');
 if(amounts.some(f=>f.candidates.some(c=>c.qualifier==='parenthesized')))blockers.push('price-sign-unverified');
 if(amounts.some(f=>(f.source==='price-parts'&&(f.roleEvidence?.rendered.state!=='observed'||
  !['observed','empty'].includes(f.roleEvidence?.declaredLabel.state)))||
  f.candidates.some(c=>c.basis==='unlabelled-superscript-heuristic')))blockers.push('price-fragment-role-unverified');
 if(amounts.some(f=>f.candidates.some(c=>c.qualifier==='from')))blockers.push('lower-bound');
 const expectedTax=taxBases(label(expected.tax));
 const observedTax=new Set(amounts.flatMap(f=>f.priceTaxBasis??[]));
 const expectedConditions=observedPriceConditions(label(expected['price-condition']));
 if(expectedConditions.length&&amounts.some(field=>!agreesWithPriceConditions(field.priceConditionEvidence??[],expectedConditions)))
  blockers.push('price-condition-not-bound');
 if(observedTax.size>1||expectedTax.length===1&&observedTax.size&&!observedTax.has(expectedTax[0]))
  blockers.push('price-tax-basis-conflict');
 for(const role of roles){
  const contextField=role==='unit'?'unit':role==='net'?'tax':'price-condition';
  const missingCondition=role==='conditional'&&amounts.some(field=>!agreesWithPriceConditions(field.priceConditionEvidence??[],expectedConditions));
  const expectedUnit=role==='unit'?normalizedUnit(exactUnit.exec(label(expected.unit))):null;
  const unitMismatch=role==='unit'&&amounts.some(field=>!expectedUnit||!field.priceUnits?.length||field.priceUnits.some(value=>value!==expectedUnit));
  if(!['unit','net','conditional'].includes(role)||request.acceptQualifiedPrice!==true||!checks.some(x=>x.kind===contextField&&x.state==='matched')||
   missingCondition||unitMismatch||role==='net'&&(expectedTax.length!==1||expectedTax[0]!=='net'))
   blockers.push(`qualified-price-${role}`);
 }
 const inferred=new Set(amounts.flatMap(f=>f.candidates.filter(c=>c.basis!=='caller-declared-currency').map(c=>currencyCode(c.currency)).filter(Boolean)));
 const declared=fields.filter(f=>f.kind==='currency-code'&&f.state==='observed').map(f=>currencyCode(label(f.text)));
 if(declared.some(code=>!code))blockers.push('currency-declaration-unrecognized');
 const codes=new Set([...inferred,...declared.filter(Boolean)]);
 if(amounts.some(f=>f.candidates.some(c=>c.basis==='caller-declared-currency'&&!declared.includes(c.currency))))blockers.push('currency-hint-not-corroborated');
 if(codes.size===0)blockers.push('currency-unverified');
 if(codes.size>1||request.currencyCode&&codes.size===1&&!codes.has(request.currencyCode))blockers.push('currency-conflict');
 if(codes.size===1){
  const [code]=codes;
  const ambiguous=amounts.flatMap(f=>f.candidates).filter(c=>!currencyCode(c.currency));
  if(ambiguous.some(c=>!compatibleCurrency(c.currency,code)))blockers.push('currency-symbol-conflict');
 }
 // A rejected pair contains no reusable values. This is uncertainty about
 // the source, not a series of independent findings that fields are absent.
 if(comparison){
  for(const check of checks){
   if(check.kind==='price-reference'&&request.requirePriceReference&&!request.priceReference)continue;
   check.state='unverified';
   check.reason=comparison.reason;
  }
  blockers.splice(0,blockers.length,comparison.reason==='field-read-limit'?'offer-source-unverified':'offer-source-changed',
    ...checks.map(check=>check.kind+'-'+check.state));
 }
 return {state:blockers.length?'needs-evidence':'matched-requested-evidence',comparable:blockers.length===0,
  checks,blockers,currencyCode:codes.size===1?[...codes][0]:null,
  scope:'Selected evidence only. This does not establish a checkout total or the absence of additional terms.'};
}

// Preserve semantic evidence returned with the saved offer. Ordering,
// whitespace and equivalent amount spellings are immaterial.
export function comparableOfferSnapshot(offer){
 const current=offer?.prices?.['current-price']?.values??[];
 const ordered=values=>[...new Set(values.map(value=>JSON.stringify(value)))].sort();
 const axes=new Set([...evidenceKinds,'pickup','seller-stock','supplier-stock','stock-variant','stock-seller','order-limit']);
 const fields=offer?.fields??[];
 const observed=fields.filter(field=>axes.has(field.kind)).map(field=>{
  const text=identity(field.kind,field.selectedValue??field.text);
  const parsed=field.kind==='delivery-charge'&&field.state==='observed'?priceCandidates({...field,text}):null;
  const value=parsed?.candidates.length===1&&!parsed.unresolved?valueKey(parsed.candidates[0]):text;
  return [field.kind,field.state,value,field.stockSourceHint??null,field.availabilityCounts??null,field.availabilityLowerBounds??null,field.controlDisabled??null,field.stockContextDigest??null];
 });
 const terms=fields.filter(field=>field.kind==='current-price').map(field=>[
  field.contextDigest??null,field.shipping??null,ordered(field.priceConditions??[]),ordered(field.priceConditionEvidence??[]),
  ...(field.packageSizes?.length?[ordered(field.packageSizes)]:[]),ordered(field.priceTaxBasis??[]),ordered(field.priceUnits??[]),ordered(field.priceRoles??[]),
 ]);
 return [ordered(current.map(valueKey)),offer?.verification?.currencyCode??null,offer?.publicVariant??null,
  ordered(observed),ordered(terms),offer?.source?.origin??null];
}

export const productOfferMethods={
 async readProductOffer(tabId,request={}){
  validateProductOffer(request);
  const claim=originalClaimGuard083(this,tabId);
  const {offer:sample,href,limits}=await runTargetRead(this,tabId,`
   const req=${scriptValue(request)};
   const passive=()=>target.evaluate(o=>({offer:(${sampleOffer.toString()})(o,(${inspectObservationSource.toString()}),${paintRisk.toString()},${decimalEvidence.toString()}),href:location.href}),req);
   const before=await passive(),offer=before.offer;
   if(offer.state!=='observed'||!offer.fields.some(field=>field.state==='native-pending'))return before;
   const card=target.locator('css='+req.selector),snapshots=new Map();
   const now=()=>globalThis.performance?.now()??Date.now(),deadline=now()+1500;
   let pending=offer.fields.filter(f=>f.state==='native-pending').length;
   for(const [index,field] of offer.fields.entries()){
    if(field.state!=='native-pending')continue;
    // Share one deadline across the scope check and the native snapshot.
    // A single field can use the full budget. Leave time for later fields.
    const start=now(),until=Math.min(deadline,start+Math.max(450,(deadline-start)/pending--));
    const remaining=()=>Math.floor(until-now());
    const timeout=remaining();
    if(timeout<=0){snapshots.set(index,{state:'aria-read-budget'});continue;}
    try{
     const node=card.locator('css='+field.selector);
     const scoped=await node.evaluate((el,{root,field})=>document.querySelector(root)?.querySelector(field)===el,
      {root:req.selector,field:field.selector},{timeout});
     if(!scoped){snapshots.set(index,{state:'aria-scope-changed'});continue;}
     const snapshotMs=remaining();
     if(snapshotMs<=0){snapshots.set(index,{state:'aria-read-budget'});continue;}
     const text=await node.ariaSnapshot({timeout:snapshotMs});
     if(now()>=until){snapshots.set(index,{state:'aria-read-budget'});continue;}
     snapshots.set(index,text.length>1024?{state:'aria-text-limit'}:text.trim()?{state:'observed',text:text.toWellFormed()}:{state:'empty'});
    }catch(error){
     if(error.name!=='TimeoutError'&&!/strict mode violation|parser|selector/i.test(error.message))throw error;
     snapshots.set(index,{state:'aria-unavailable'});
    }
   }
   const after=await passive();
   const comparable=({observedAt,...record})=>record;
   if(before.href!==after.href||JSON.stringify(comparable(offer))!==JSON.stringify(comparable(after.offer))){
    const limited=${limitedField.toString()};
    const gaps=(row,phase)=>(row.fields??[]).flatMap((f,index)=>limited(f)?
     [{phase,index,kind:f.kind,state:f.state,reason:f.reason??f.state,...(f.limitStage?{limitStage:f.limitStage}:{})}]:[]);
    const limits=[...gaps(offer,'before'),...gaps(after.offer,'after')];
    const changedFields=req.fields.flatMap(({kind},index)=>
     JSON.stringify(offer.fields?.[index])===JSON.stringify(after.offer.fields?.[index])?[]:[{index,kind}]);
    // Never return the old amounts, the new values, URLs or the raw markup.
    const nativeComparison={reason:limits.length?'field-read-limit':'observations-differ',
     before:offer.state,after:after.offer.state,locationChanged:before.href!==after.href,changedFields};
    return {offer:{state:limits.length?'source-unverified':'source-changed',nativeComparison},limits};
   }
   return {href:before.href,offer:{...offer,fields:offer.fields.map(({nativeWitness:ignored,...field},index)=>({...field,...snapshots.get(index)}))}};
  `,{admissionGuard:claim.check,maxOutputBytes:128*1024});
  claim.check();
  const fields=(sample.fields??[]).map((field,index)=>{
   if(field.stockContext!==undefined){
    const {stockContext,...details}=field;
    return {...details,stockContextDigest:createHash('sha256').update(stockContext).digest('hex')};
   }
   if(!priceKinds.includes(field.kind))return field;
   const parsedPrice=priceCandidates({...field,currencyHint:request.fields[index].currencyHint,accountingNegative:request.accountingNegative},request.priceLocale);
   const observedCurrencyFields=(sample.fields??[]).filter(other=>other.kind==='currency-code'&&other.state==='observed'&&
    field.owner!==null&&field.owner!==undefined&&other.owner===field.owner);
   const unit=resolveIskUnit({texts:[field.text,field.roleEvidence?.rendered?.text,field.roleEvidence?.declaredLabel?.text,
    field.roleEvidence?.context?.text,...observedCurrencyFields.map(other=>other.text)],url:href,locale:request.priceLocale});
   const blockedUnit=unit&&!['fiat-unit-observed','fiat-unit-inferred'].includes(unit.state);
   const candidates=blockedUnit?parsedPrice.candidates.filter(candidate=>currencyCode(candidate.currency)!=='ISK'):parsedPrice.candidates;
   const ranges=blockedUnit?[]:parsedPrice.ranges;
   const {unresolved}=parsedPrice;
   const visual=field.roleEvidence?.rendered;
   const declared=field.roleEvidence?.declaredLabel;
   const distinctKeys=values=>JSON.stringify([...new Set(values.map(valueKey))].sort());
   const representationConflict=candidates.length>0&&[visual,declared,...(field.roleEvidence?.qualifiers??[]).map(text=>({state:'observed',text}))].some(evidence=>{
    if(evidence?.state!=='observed')return false;
    const alternate=priceCandidates({...field,source:'rendered-text',text:evidence.text,
     accountingNegative:request.accountingNegative},request.priceLocale);
    return Boolean(alternate.ranges?.length)||alternate.candidates.length>0&&distinctKeys(alternate.candidates)!==distinctKeys(candidates);
   });
   const generatedNumeric=field.roleEvidence?.generated?.some(value=>{
    const text=label(value);
    return /^[-−+–—.,()\s\p{Sc}\p{Nd}]+$/u.test(text)&&/[-−+.,()\p{Sc}\p{Nd}]/u.test(text)||Boolean(currencyCode(text));
   });
   const context=field.roleEvidence?.context;
   let priceContext;
   if(context){
    const observed=context.state==='observed'?priceCandidates({...field,source:'rendered-text',state:'observed',text:context.text,minorFragment:undefined,declaredLabel:undefined,
     accountingNegative:request.accountingNegative},request.priceLocale):null;
    priceContext=observed&&candidates.length===1&&observed.candidates.length===1&&!observed.unresolved&&!observed.ranges?.length&&
     distinctKeys(observed.candidates)===distinctKeys(candidates)?'bound':'unverified';
   }
   const {roles,conditions,conditionEvidence,units,taxBasis,packageSizes}=priceRoles(field,priceContext==='bound'?context.text:undefined);
   const former=field.roleEvidence?.formerDescendants;
   const mixedPriceStructure=former?.state==='unavailable'||former?.text?.some(text=>
    priceCandidates({...field,source:'rendered-text',state:'observed',text,minorFragment:undefined,declaredLabel:undefined},request.priceLocale).candidates.length||
      /^\s*[\p{Nd}.,\p{Zs}]+\s*$/u.test(text));
   const nested=field.source==='native-aria'&&field.state==='observed'&&!candidates.length&&
    field.text.split('\n').some(line=>/^\s+- /u.test(line));
   const displayed=field.roleEvidence?.rendered.text??'';
   const included=displayed.replace(includedDelivery,' ')!==displayed;
   const excluded=displayed.replace(excludedDelivery,' ')!==displayed;
   const shipping=included&&excluded?'conflict':included?'included':excluded?'additional':null;
   // Keep comparison material, without exporting unsolicited sibling text.
   const {neighbors,nearbyLabel,qualifiers,...roleEvidence}=field.roleEvidence??{};
   const residual=[displayed,...(neighbors??[]),...(qualifiers??[])].map(v=>label(v.replace(includedDelivery,' ').replace(excludedDelivery,' '))
    .replace(/[\p{Nd}\p{Sc}.,\s]+/gu,' ').trim().toLowerCase()).filter(Boolean);
   const declaredMeaning=label(declared?.text).replace(/[\p{Nd}\p{Sc}.,\s]+/gu,' ').trim().toLowerCase();
   if(declaredMeaning)residual.push(['declared',declaredMeaning]);
   const contextDigest=createHash('sha256').update(JSON.stringify(residual)).digest('hex');
   return {...field,...(field.roleEvidence?{roleEvidence}:{}),contextDigest,candidates,...(unit?{amountUnit:unit}:{}),...(priceContext?{priceContext}:{}),...(representationConflict?{representationConflict:true}:{}),...(generatedNumeric?{generatedNumeric:true}:{}),
    ...(packageSizes.length?{packageSizes,packageBasis:'items-per-pack-only',unitComparison:'Check identical contents, order minimum and stock unit separately.'}:{}),
    ...(field.numericConflict||unresolved&&field.minorFragment?{priceNext:'Inspect the same offer using price-parts and the currency label. Plain text may join superscript digits.'}:{}),
    ...(mixedPriceStructure?{mixedPriceStructure:true}:{}),
    ...(roles.length?{priceRoles:roles}:{}),...(conditions.length?{priceConditions:conditions,priceConditionEvidence:conditionEvidence}:{}),
    ...(units.length?{priceUnits:units}:{}),...(taxBasis.length?{priceTaxBasis:taxBasis}:{}),...(shipping?{shipping}:{}),...(ranges?.length?{ranges}:{}),
    ...(nested?{candidateState:'native-aria-nested-scope'}:{}),...(unresolved?{candidateState:'numeric-format-unresolved',...(parsedPrice.reason?{candidateReason:parsedPrice.reason}:{})}:{}),
    ...(blockedUnit?{candidateState:unit.state}:{})};
  });
  const prices=Object.fromEntries(priceKinds.filter(kind=>fields.some(field=>field.kind===kind)).map(kind=>{
   const amounts=fields.filter(field=>field.kind===kind);
   // A selected field containing multiple distinct amounts remains ambiguous.
   // A nearby label cannot attribute each amount in that field separately.
   if(kind==='current-price'){
    const blocked=amounts.find(field=>['ambiguous-unit','game-unit-observed','conflicting-unit-evidence'].includes(field.candidateState));
    if(blocked)return [kind,{state:blocked.candidateState,values:[]}];
    if(amounts.some(field=>field.priceContext==='unverified'))return [kind,{state:'role-context-unverified',values:[]}];
    const observedRole=['former','credit'].find(role=>amounts.some(field=>field.priceRoles?.includes(role)&&new Set(field.candidates.map(valueKey)).size===1));
    if(observedRole)return [kind,{state:'role-mismatch',values:[],observedRole}];
   }
   const declared=new Set(fields.filter(f=>f.kind==='currency-code'&&f.state==='observed'&&amounts.every(amount=>amount.owner===f.owner))
    .map(f=>currencyCode(label(f.text))).filter(Boolean));
   const code=declared.size===1?[...declared][0]:null;
   const candidates=amounts.flatMap(field=>field.candidates);
   const distinct=new Map(candidates.map(candidate=>{
    const currency=code&&compatibleCurrency(candidate.currency,code)?code:candidate.currency;
    return [valueKey({...candidate,currency}),{...candidate,currency}];
   }));
   const uncertain=amounts.some(field=>['numeric-format-unresolved','ambiguous-unit','game-unit-observed','conflicting-unit-evidence'].includes(field.candidateState)||field.mixedPriceStructure);
   const ranges=fields.filter(field=>field.kind===kind).flatMap(field=>field.ranges??[]);
   return [kind,{state:distinct.size===1&&!uncertain&&!ranges.length?'candidate-observed':distinct.size>1?'competing-candidates':ranges.length&&!distinct.size?'range-observed':'unresolved',
    values:[...distinct.values()].map(({amount,currency})=>({amount,currency})),...(ranges.length?{ranges}:{})}];
  }));
  const verification=request.verifyOffer?verifyOffer(request.verifyOffer,fields,prices['current-price'],sample.publicVariant,sample.source,sample.nativeComparison):null;
  const purchaseContext=fields.filter(field=>contextFields.includes(field.kind)||['currency-code','branch','branch-stock','delivery-charge'].includes(field.kind))
   .map(({kind,selector,state,text,stockRecord})=>({kind,selector,state,...(text!==undefined?{text}:{}),
    ...(stockRecord!==undefined?{stockRecord}:{}),basis:'selected-field'}));
  const partial=sample.state!=='observed'||fields.some(field=>field.state!=='observed'||field.candidates?.length===0)||
   Object.values(prices).some(price=>price.state!=='candidate-observed')||
   sample.publicVariant!==undefined&&sample.publicVariant.state!=='observed'||verification?.comparable===false;
const limitedFields=limits??fields.filter(limitedField).map(({kind,state,reason,limitStage})=>({kind,state,reason:reason??state,...(limitStage?{limitStage}:{})}));
 const needsScope=s=>s==='scope-not-found'||s==='scope-ambiguous';
 const unresolvedField=fields.find(f=>needsScope(f.state));
 const selectorReview=needsScope(sample.state)?{scope:'card',state:sample.state}:
  unresolvedField?{scope:'field',kind:unresolvedField.kind,state:unresolvedField.state}:null;
 const nextStep=selectorReview?{method:'browser.readPage',tabId,reuseClaim:true,
   selectorReview:{...selectorReview,automaticReplay:false},...(limitedFields.length?{limitedFields}:{}),
   options:{selector:'body',visibility:'css-visible',collectControls:false,urlMode:'path',maxNodes:500,maxChars:1500},
   reason:'The card or field is missing or ambiguous. Check for loading, a changed layout or a visible access marker. Use a unique stable attribute within the same product and recheck its variant, seller and currency before comparing. A row number may change.'}:
   {method:'browser.readProductOffer',tabId,reuseClaim:true,options:request,
     ...(limitedFields.length?{limitedFields}:{}),
   reason:sample.nativeComparison?.reason==='observations-differ'?'The two readings around the native snapshot differ. Recheck the intended card and document before making a new observation.':
    limitedFields.length?(fields.some(f=>f.pricePreview)?
      'Read pricePreview only as a lead. Inspect the limit, narrow the selector with a stable attribute and recheck the same product, price role and currency row before comparing.':
      'Incomplete field measurement. Inspect the limit and narrow the selector or remeasure the settled field. This does not prove absence.'):
    verification?.blockers.includes('offer-update-in-progress')?'The selected evidence is marked busy. Wait for the update to finish and recheck the same offer.':
      verification?.blockers.some(x=>x.startsWith('market-day-'))?'Read the current ISO calendar day on this exact offer in the selected market time zone. Do not reuse a prior date.':
      verification?.blockers.some(x=>x.startsWith('product-url-'))?'Verify the final product page. A listing or redirect on the same origin is insufficient.':
      verification?.blockers.some(x=>x.startsWith('generation-reference-'))?'Read the public selection generation on the price and the requested stock row. Reconcile a late update before using the offer.':
      verification?.blockers.some(x=>x.startsWith('price-reference-'))?'Verify that each current price carries the expected public quote reference. An unchanged amount cannot bind a new offer.':
      verification?.blockers.some(x=>x.startsWith('document-origin-'))?'Check the actual page origin and offer identity before comparing a price.':
      fields.some(f=>f.numericConflict||f.generatedNumeric)?'Check visible digits and separators. Compare explicit price-parts and the accessible label before proceeding.':
      fields.some(field=>['ambiguous-unit','game-unit-observed','conflicting-unit-evidence'].includes(field.candidateState))?
     'Check the unit of this exact amount. Game balances are not fiat prices. Select a separate charge or confirm the actual currency and numeric locale.':
     prices['current-price']?.state==='role-mismatch'?'Select the current amount separately. The observed amount and its role remain in the field evidence.':
     prices['current-price']?.state==='role-context-unverified'?'Use a narrower price context that contains the selected amount and its own terms. Inspect neighboring amounts separately.':
     verification?.blockers.includes('offer-owner-unverified')?'Narrow the card to one product or specify offerOwnerSelector. A shared outer container does not establish a shared offer.':
     fields.some(field=>field.candidateState==='native-aria-nested-scope')?
     'The native snapshot has nested entries and no top-level price candidate. Select the intended price node within the same card and read it directly.':
     sample.state==='observed'?'Check the same card and variant. If the displayed locale is known, supply priceLocale. For split amounts, compare explicit major/minor/currency parts or read the price node through native ARIA.':'Check the selected card in the same claimed tab. If the intended card is still loading, re-read only that scope when it is present.'};
  const result={kind:'product-offer-evidence',tabId,selector:request.selector,...sample,
   decisionScope:{price:!partial&&verification?.comparable===true?'comparable-within-checked-fields':'unverified',
    localAvailability:'unverified',purchase:'unverified',
    generationBinding:verification?.checks.find(c=>c.kind==='generation-reference')?.state??'not-checked',
    quoteBinding:verification?.checks.find(c=>c.kind==='price-reference')?.state??'not-checked',
    marketDay:verification?.checks.find(c=>c.kind==='market-day')?.state??'not-checked',
    ...(request.verifyOffer?.expected?.variant&&!request.verifyOffer.priceReference?
     {variantCaution:'A matching variant and amount may still show the previous quote. Use requirePriceReference with a known public priceReference before relying on a changed selection.'}:{}),
    next:'Bind the same product, variant, price, currency, terms and validity period to a specific store and stock record. A branch label or unchanged price alone is insufficient.'},
   ...(sample.state==='observed'?{state:partial?'partial':'observed',fields,prices,
    ...(purchaseContext.length?{purchaseContext}:{}),
    contentTrust:pageContentTrust108(fields.map(field=>{
     const fragments=Object.values(field.fragments??{}).map(part=>part.text??'').join(' ');
     return [...new Set([field.text,field.roleEvidence?.rendered.text,field.roleEvidence?.declaredLabel.text,fragments])]
      .filter(Boolean).join('\n');
    }).join('\n'))}:{}),
   ...(verification?{verification}:{}),
   ...(partial?{nextStep}:{}),
   coverage:{scope:'One uniquely selected main-document light-DOM card',requestsMade:0,
    limits:'Field selectors and claim meanings are caller-supplied. Separate visible and native accessibility views can differ. The result preserves distinct candidates. Currency symbols, tax treatment, stock scope and purchase outcomes require their own evidence.'}};
  if(typeof href==='string'&&typeof sample.source?.document==='string')projectedReadSources.set(result,[{url:href,document:sample.source.document}]);
  return result;
 }
};
