import {createRequire} from 'node:module';
import {scriptValue} from './script-data.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';
import {runTargetRead} from './browser-read-failure.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {pageContentTrust108} from './page-safety108.mjs';
import {inspectObservationSource} from './observation-source.mjs';

const priceKinds=['current-price','former-price'];
const selectorText={type:'string',minLength:1,maxLength:512,pattern:'\\S'};
const typedObject=(properties,required)=>({type:'object',additionalProperties:false,properties,required});
const priceParts=typedObject({major:selectorText,minor:selectorText,currency:selectorText},['major','minor','currency']);
export const productOfferSchema=typedObject({
 selector:selectorText,
 fields:{type:'array',minItems:1,maxItems:12,items:{...typedObject({
  kind:{enum:['sku','ean','variant',...priceKinds,'discount','tax','seller-stock','supplier-stock','branch-stock','pickup','access-marker']},
  selector:selectorText,
  source:{enum:['rendered-text','native-aria','price-parts','selected-option']},
  parts:priceParts
 },['kind','selector']),allOf:[
  {if:{required:['source'],properties:{source:{enum:['price-parts','native-aria']}}},then:{properties:{kind:{enum:priceKinds}}}},
  {if:{required:['source'],properties:{source:{const:'price-parts'}}},then:{required:['parts']},else:{not:{required:['parts']}}},
  {if:{required:['source'],properties:{source:{const:'selected-option'}}},then:{properties:{kind:{const:'variant'}}}}
 ]}},
 publicVariantQueryKey:{type:'string',maxLength:64,pattern:'^[A-Za-z0-9_.-]+$',description:'One explicitly selected public variant key. Omit for sensitive or unknown query state.'}
},['selector','fields']);
const Ajv=createRequire(new URL('../runtime/package.json',import.meta.url))('ajv');
const validate=new Ajv({strict:false,allErrors:true}).compile(productOfferSchema);

// Keep DOM fields within the single caller-selected light-DOM card. The
// renderer checks full URL continuity without returning the full URL.
function sampleOffer(request,inspectSource){
 const result={state:'observed',source:{document:String(performance.timeOrigin)},
  observedAt:new Date().toISOString()};
 const url=new URL(location.href);
 result.source.url=['http:','https:'].includes(url.protocol)?url.origin+url.pathname:url.protocol;
 if(result.source.url.length>2048)result.source.url=null;
 function select(root,selector){
  try{
   const matches=root.querySelectorAll(selector);
   return matches.length===1?{node:matches[0]}:
    {state:matches.length?'scope-ambiguous':'scope-not-found',matches:matches.length};
  }catch(error){if(error.name==='SyntaxError')return {state:'invalid-selector'};throw error;}
 }
 const visible=node=>node.checkVisibility?.({opacityProperty:true,visibilityProperty:true})??node.getClientRects().length>0;
 const bounded=text=>text.length>512?{state:'field-text-limit'}:text.trim()?{state:'observed',text:text.toWellFormed()}:{state:'empty'};
 const sourceBudget={source:'aria',limits:{nodes:250,attributes:500,codeUnits:8192,scanMs:50}};
 function visibleText(node){
  if(!visible(node))return {state:'not-css-visible'};
  const admission=inspectSource(node,sourceBudget);
  return admission.error?{state:'field-source-limit',reason:admission.error}:bounded(node.innerText??'');
 }
 const card=select(document,request.selector);
 if(!card.node)return {...result,...card};
 if(!visible(card.node))return {...result,state:'not-css-visible'};
 const key=request.publicVariantQueryKey;
 if(key!==undefined){
  const values=url.searchParams.getAll(key);
  result.publicVariant={key,state:values.length>1?'ambiguous':values.length===0?'absent':values[0].length>256?'value-limit':values[0]?'observed':'empty',
   ...(values.length===1&&values[0]&&values[0].length<=256?{value:values[0]}:{})};
 }
 result.fields=request.fields.map(({kind,selector,source='rendered-text',parts})=>{
  const descriptor={kind,selector,source};
  const field=select(card.node,selector);
  if(!field.node)return {...descriptor,...field};
  if(!visible(field.node))return {...descriptor,state:'not-css-visible'};
  if(source==='selected-option'){
   if(field.node.tagName!=='SELECT'||field.node.selectedOptions.length!==1)return {...descriptor,state:'single-selected-option-unavailable'};
   const option=field.node.selectedOptions[0];
   if(option.value.length>256)return {...descriptor,state:'field-text-limit'};
   return {...descriptor,...bounded(option.label),selectedValue:option.value};
  }
  if(source==='price-parts'){
   const fragments={};
   for(const [part,selector] of Object.entries(parts)){
    const match=select(field.node,selector);
    fragments[part]={selector,...(match.node?visibleText(match.node):match)};
   }
   return {...descriptor,state:Object.values(fragments).every(part=>part.state==='observed')?'observed':'fragment-unresolved',fragments};
  }
  // The actual accessibility representation is captured separately by
  // Playwright. The DOM scope must uniquely resolve before that read.
  if(source==='native-aria'){
   const admission=inspectSource(field.node,sourceBudget);
   return {...descriptor,...(admission.error?{state:'field-source-limit',reason:admission.error}:{state:'native-pending'})};
  }
  return {...descriptor,...visibleText(field.node)};
 });
 return result;
}

const currencies=new Set(Intl.supportedValuesOf('currency'));
const knownCurrency=token=>!/^[A-Z]{3}$/.test(token)||currencies.has(token);
const amountFormat=/^(?<whole>\d{1,3}(?<group>[,. \u00a0\u202f])\d{3}(?:\k<group>\d{3})*|\d+)(?:(?<decimal>[,.])(?<fraction>\d{1,2}))?$/u;
function decimalAmount(raw){
 const numeric=amountFormat.exec(raw)?.groups;
 if(!numeric||numeric.decimal===numeric.group&&numeric.decimal!==undefined)return null;
 const whole=numeric.whole.replace(/\D/g,'').replace(/^0+(?=\d)/,'');
 return numeric.fraction===undefined?whole:whole+'.'+numeric.fraction;
}
const currencyToken='(?:[A-Z]{3}|Kč|(?:(?:CA|AU|NZ|HK|SG|US|C|A)?\\$)|\\p{Sc})';
const amountToken='(?:\\d{1,3}(?:[,. \\u00a0\\u202f]\\d{3})+|\\d+)(?:[,.]\\d{1,2})?';
const money=new RegExp(`(?<![\\p{L}+−-])(?<pre>${currencyToken})[ \\t\\u00a0\\u202f]*(?<leading>${amountToken})(?!\\d|[.,]\\d)|(?<![\\p{L}\\d.,+−-])(?<trailing>${amountToken})[ \\t\\u00a0\\u202f]*(?<post>${currencyToken})(?!\\p{L})`,'gu');
const tokenOnly=new RegExp(`^${currencyToken}$`,'u');
const valueKey=({currency,amount})=>JSON.stringify([currency,amount.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'')]);
function priceCandidates(field){
 if(field.state!=='observed')return [];
 if(field.source==='price-parts'){
  const major=field.fragments.major.text.trim(),minor=field.fragments.minor.text.trim(),currency=field.fragments.currency.text.trim();
  const whole=decimalAmount(major);
  return whole!==null&&!whole.includes('.')&&/^\d{2}$/.test(minor)&&tokenOnly.test(currency)&&knownCurrency(currency)?
   [{amount:whole+'.'+minor,currency,raw:[major,minor,currency]}]:[];
 }
 const evidence=field.source==='native-aria'?field.text.split('\n').filter(line=>line.startsWith('- ')).join('\n'):field.text;
 return [...evidence.matchAll(money)].flatMap(match=>{
  const {pre,leading,trailing,post}=match.groups;
  const currency=pre??post,amount=decimalAmount(leading??trailing);
  return amount!==null&&knownCurrency(currency)?[{amount,currency,raw:match[0]}]:[];
 });
}

export const productOfferMethods={
 async readProductOffer(tabId,request={}){
  inspectData066(request,{maxBytes:48*1024,maxNodes:256,maxDepth:8,phase:'input'});
  if(!validate(request))throw schemaFailure082(validate.errors,{method:'readProductOffer',schemaId:'browser.readProductOffer'});
  const claim=originalClaimGuard083(this,tabId);
  const sample=await runTargetRead(this,tabId,`
   const req=${scriptValue(request)};
   const passive=()=>target.evaluate(o=>({offer:(${sampleOffer.toString()})(o,(${inspectObservationSource.toString()})),href:location.href}),req);
   const before=await passive(),offer=before.offer;
   if(offer.state!=='observed'||!offer.fields.some(field=>field.state==='native-pending'))return offer;
   const card=target.locator('css='+req.selector),snapshots=new Map(),deadline=Date.now()+1500;
   for(const [index,field] of offer.fields.entries()){
    if(field.state!=='native-pending')continue;
    const timeout=Math.min(450,deadline-Date.now());
    if(timeout<=0){snapshots.set(index,{state:'aria-read-budget'});continue;}
    try{
     const node=card.locator('css='+field.selector);
     const scoped=await node.evaluate((el,{root,field})=>document.querySelector(root)?.querySelector(field)===el,
      {root:req.selector,field:field.selector},{timeout});
     if(!scoped){snapshots.set(index,{state:'aria-scope-changed'});continue;}
     const text=await node.ariaSnapshot({timeout});
     snapshots.set(index,text.length>1024?{state:'aria-text-limit'}:text.trim()?{state:'observed',text:text.toWellFormed()}:{state:'empty'});
    }catch(error){
     if(error.name!=='TimeoutError'&&!/strict mode violation|parser|selector/i.test(error.message))throw error;
     snapshots.set(index,{state:'aria-unavailable'});
    }
   }
   const after=await passive();
   const comparable=({observedAt,...record})=>record;
   if(before.href!==after.href||JSON.stringify(comparable(offer))!==JSON.stringify(comparable(after.offer)))
    return {state:'source-changed'};
   return {...offer,fields:offer.fields.map((field,index)=>({...field,...snapshots.get(index)}))};
  `,{admissionGuard:claim.check,maxOutputBytes:128*1024});
  claim.check();
  const fields=(sample.fields??[]).map(field=>priceKinds.includes(field.kind)?{...field,candidates:priceCandidates(field)}:field);
  const prices=Object.fromEntries(priceKinds.filter(kind=>fields.some(field=>field.kind===kind)).map(kind=>{
   const candidates=fields.filter(field=>field.kind===kind).flatMap(field=>field.candidates);
   const distinct=new Map(candidates.map(candidate=>[valueKey(candidate),candidate]));
   return [kind,{state:distinct.size===1?'candidate-observed':distinct.size>1?'competing-candidates':'unresolved',
    values:[...distinct.values()].map(({amount,currency})=>({amount,currency}))}];
  }));
  const partial=sample.state!=='observed'||fields.some(field=>field.state!=='observed'||field.candidates?.length===0)||
   Object.values(prices).some(price=>price.state!=='candidate-observed')||
   sample.publicVariant!==undefined&&sample.publicVariant.state!=='observed';
  const narrowFields=request.fields.filter(({kind},index)=>['sku','ean','variant'].includes(kind)||
   fields[index]?.state!=='observed'||prices[kind]?.state&&prices[kind].state!=='candidate-observed');
  const nextStep=sample.state==='scope-not-found'?{method:'browser.readPage',tabId,reuseClaim:true,
   options:{selector:'body',visibility:'css-visible',collectControls:false,urlMode:'path',maxNodes:500,maxChars:1500},
   reason:'If the card scope is unclear, inspect this bounded view of the current document before selecting another scope. Check separately for loading or a visible access marker.'}:
   {method:'browser.readProductOffer',tabId,reuseClaim:true,options:{...request,fields:narrowFields.length?narrowFields:request.fields},
    reason:sample.state==='observed'?'Check the unresolved claim under the same card. Narrow the field selector, confirm the active variant, and compare explicit price parts or native ARIA where available.':'Check the selected card in the same claimed tab. If the intended card is still loading, re-read only that scope when it is present.'};
  return {kind:'product-offer-evidence',tabId,selector:request.selector,...sample,
   ...(sample.state==='observed'?{state:partial?'partial':'observed',fields,prices,
    contentTrust:pageContentTrust108(fields.map(field=>field.text??Object.values(field.fragments??{}).map(part=>part.text??'').join(' ')).join('\n'))}:{}),
   ...(partial?{nextStep}:{}),
   coverage:{scope:'One uniquely selected main-document light-DOM card',requestsMade:0,
    limits:'Field selectors and claim meanings are caller-supplied. Separate visible and native accessibility views can differ. The result preserves distinct candidates. Currency symbols, tax treatment, stock scope and purchase outcomes require their own evidence.'}};
 }
};
