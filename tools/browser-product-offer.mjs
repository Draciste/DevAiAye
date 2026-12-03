import {createRequire} from 'node:module';
import {scriptValue} from './script-data.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';
import {runTargetRead} from './browser-read-failure.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {pageContentTrust108} from './page-safety108.mjs';
import {inspectObservationSource} from './observation-source.mjs';
import {projectedReadSources} from './result-completeness086.mjs';

import {currencyCode,priceCandidates} from './offer-money.mjs';

const priceKinds=['current-price','former-price'];
const selectorText={type:'string',minLength:1,maxLength:512,pattern:'\\S'};
const typedObject=(properties,required)=>({type:'object',additionalProperties:false,properties,required});
const priceParts=typedObject({major:selectorText,minor:selectorText,currency:selectorText},['major','currency']);
const evidenceKinds=['sku','ean','variant','seller','tax','unit','quantity','condition','price-condition','currency-code','branch','branch-stock','delivery-charge'];
export const productOfferSchema=typedObject({
 selector:selectorText,
 priceLocale:{type:'string',minLength:2,maxLength:64,description:'Known locale of the displayed price; otherwise the selected field language may resolve ambiguous separators.'},
 accountingNegative:{type:'boolean',description:'Interpret parentheses as negative only for an explicitly established accounting convention.'},
 verifyOffer:typedObject({
  expected:typedObject(Object.fromEntries(evidenceKinds.map(kind=>[kind,{type:'string',minLength:1,maxLength:256}]))),
  currencyCode:{type:'string',pattern:'^[A-Z]{3}$'},
  acceptQualifiedPrice:{type:'boolean',description:'Allow explicitly labelled price conditions when the expected price-condition or unit is corroborated.'}
 }),
 fields:{type:'array',minItems:1,maxItems:12,items:{...typedObject({
  kind:{enum:[...evidenceKinds,...priceKinds,'discount','order-limit','loyalty-points','seller-stock','supplier-stock','pickup','access-marker']},
  selector:selectorText,
  currencyHint:{type:'string',pattern:'^[A-Z]{3}$',description:'Caller-supplied currency for a price field without a printed currency. Independent currency evidence is still required for verification.'},
  source:{enum:['rendered-text','native-aria','price-parts','selected-option']},
  parts:priceParts
 },['kind','selector']),allOf:[
  {if:{required:['source'],properties:{source:{enum:['price-parts','native-aria']}}},then:{properties:{kind:{enum:priceKinds}}}},
  {if:{required:['source'],properties:{source:{const:'price-parts'}}},then:{required:['parts']},else:{not:{required:['parts']}}},
  {if:{required:['currencyHint']},then:{properties:{kind:{enum:priceKinds},source:{enum:['rendered-text','native-aria']}}}},
  {if:{required:['source'],properties:{source:{const:'selected-option'}}},then:{properties:{kind:{const:'variant'}}}}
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
 return request;
}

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
 const visibilityOptions={opacityProperty:true,visibilityProperty:true};
 function visible(node){
  if(node.checkVisibility)return node.checkVisibility(visibilityOptions);
  if(!node.getClientRects().length||getComputedStyle(node).visibility!=='visible')return false;
  for(let parent=node;parent;parent=parent.parentElement)if(Number(getComputedStyle(parent).opacity)===0)return false;
  return true;
 }
 const accessibleScope=node=>visible(node)||getComputedStyle(node).display==='contents';
 const bounded=text=>text.length>512?{state:'field-text-limit'}:text.trim()?{state:'observed',text:text.toWellFormed()}:{state:'empty'};
 const sourceBudget={source:'aria',limits:{nodes:250,attributes:500,codeUnits:8192,scanMs:50}};
 function visibleText(node,omit){
  if(!accessibleScope(node)&&getComputedStyle(node).visibility==='visible')return {state:'not-css-visible'};
  const admission=inspectSource(node,sourceBudget);
  if(admission.error)return {state:'field-source-limit',reason:admission.error};
  const deadline=performance.now()+sourceBudget.limits.scanMs;
  const range=document.createRange(),chunks=[];
  let filtered=!visible(node)||!!omit,seenVisible=false,overBudget=false;
  function collect(element){
   if(performance.now()>=deadline){overBudget=true;return;}
   if(element===omit)return;
   if(/^(?:SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(element.tagName))return;
   const style=getComputedStyle(element),boxless=style.display==='contents';
   if(style.display==='none')return;
   if(style.contentVisibility==='hidden'||Number(style.opacity)===0){
    filtered=true;
    if(!boxless&&element.getClientRects().length)chunks.push(' ');
    return;
   }
   const selfVisible=visible(element),block=element.namespaceURI!=='http://www.w3.org/2000/svg'&&!boxless&&!style.display.startsWith('inline')&&style.display!=='ruby';
   if(!selfVisible){
    filtered=true;
    if(!boxless&&style.visibility==='visible')return;
   }else seenVisible=true;
   if(block||element.tagName==='BR')chunks.push('\n');
   for(const child of element.childNodes){
    if(overBudget)break;
    if(child.nodeType===1)collect(child);
    if(child.nodeType!==3||style.visibility!=='visible')continue;
    range.selectNodeContents(child);
    if((selfVisible||boxless)&&Array.from(range.getClientRects()).some(rect=>rect.width>0&&rect.height>0)){
     chunks.push(child.nodeValue);
     seenVisible=true;
    }else if(child.nodeValue.trim())filtered=true;
   }
   if(block)chunks.push('\n');
  }
  // A display:contents node has no box of its own. Its text still inherits
  // non-rendering ancestors and composited opacity.
  for(let parent=node.parentElement;parent;parent=parent.parentElement){
   if(performance.now()>=deadline)return {state:'field-source-limit',reason:'time'};
   const style=getComputedStyle(parent);
   if(style.display==='none'||style.contentVisibility==='hidden'||Number(style.opacity)===0)return {state:'not-css-visible'};
  }
  collect(node);
  if(overBudget)return {state:'field-source-limit',reason:'time'};
  if(!seenVisible)return {state:'not-css-visible'};
  if(filtered||typeof node.innerText!=='string')return {...bounded(chunks.join('').trim()),textSource:'css-filtered-dom-text'};
  return bounded(node.innerText);
 }
 function priceWitness(node){
  const label=node.getAttribute('aria-label');
  const explicit='sup.fraction,sup[class*="cent" i],sup[class*="fraction" i],.a-price-fraction,[data-price-fraction],[class*="price__after" i]';
  const selectors='sup,'+explicit;
  const minor=select(node,selectors);
  const value=minor.node?visibleText(minor.node):null;
  const major=value?.state==='observed'?visibleText(node,minor.node):null;
  return {
   ...(label&&label.length<=256?{declaredLabel:label.toWellFormed()}:{}),
   ...(value?.state==='observed'&&/^\p{Nd}{1,4}$/u.test(value.text)?
    {minorFragment:value.text,minorRole:minor.node.matches(explicit)?'fraction':'unlabelled-superscript',...(major?.state==='observed'?{majorFragment:major.text}:{})}:{}),
   ...(node.matches(`${selectors},[class*="price__after" i]`)?{priceFragment:true}:{})
  };
 }
 const card=select(document,request.selector);
 if(!card.node)return {...result,...card};
 if(!accessibleScope(card.node)&&getComputedStyle(card.node).visibility==='visible')return {...result,state:'not-css-visible'};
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
  if(kind==='current-price'||kind==='former-price'){
   const lang=field.node.closest('[lang]')?.getAttribute('lang');
   if(lang&&lang.length<=64)descriptor.language=lang;
   descriptor.fieldHint=[field.node.getAttribute('class'),field.node.getAttribute('data-testid')].filter(Boolean).join(' ').slice(0,200).toWellFormed();
   Object.assign(descriptor,priceWitness(field.node));
  }
  if(source==='selected-option'){
   if(!visible(field.node))return {...descriptor,state:'not-css-visible'};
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
   if(!accessibleScope(field.node))return {...descriptor,state:'not-css-visible'};
   const admission=inspectSource(field.node,sourceBudget);
   if(admission.error)return {...descriptor,state:'field-source-limit',reason:admission.error};
   const refs=(field.node.getAttribute('aria-labelledby')??'').trim().split(/\s+/u).filter(Boolean);
   if(refs.length>8)return {...descriptor,state:'aria-source-limit'};
   const referenced=[];
   for(const id of refs){
    const node=document.getElementById(id);
    if(node&&inspectSource(node,sourceBudget).error)return {...descriptor,state:'aria-source-limit'};
    referenced.push(node?.textContent??null);
   }
   return {...descriptor,state:'native-pending',nativeWitness:{text:field.node.textContent,visible:visibleText(field.node),referenced}};
  }
  return {...descriptor,...visibleText(field.node)};
 });
 return result;
}

const valueKey=({currency,amount,qualifier})=>JSON.stringify([currencyCode(currency)??currency,amount.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,''),qualifier==='from'?'from':null]);
const label=(s='')=>s.normalize('NFKC').replace(/\s+/gu,' ').trim();
function priceRoles(field){
 const words=`${field.fieldHint??''} ${field.text??''}`;
 return [
  ['financing',/payment-option|installment|monatlich|spl[aá]tk|\brata\b|\d\s*[×x]\s*[$€£]|(?:\/|per\s+)month/iu],
  ['shipping',/\b(?:shipping|delivery|versand|doprava|dostawa)\b/iu],
  ['deposit',/\b(?:pfand|deposit|záloha)\b/iu],
  ['fee',/éco-part|surcharge|poplatek/iu],
  ['net',/bez\s+dph|ex(?:cl)?\.?\s*vat|ohne\s+mwst|\bnetto\b/iu],
  ['unit',/\/\s*(?:kg|l|ml|ks)\b|\b(?:pro|za|per)\s+(?:kg|liter|litr|kg)\b/iu],
  ['conditional',/coupon|kupon|s\s+kódem|s\s+kódom|member price|mit\s+code/iu],
  ['former',/presavingsprice|vergleichspreis|\buvp\b|\b(?:was|původně|pôvodne)\s+(?:[$€£]|\d)/iu],
  ['discount',/(?:^|\s)(?:save|ušetříte|oszczędzasz)\s+(?:[$€£]|\d)|\d\s*(?:€|£|\$)\s+off\b/iu],
 ].flatMap(([role,re])=>re.test(words)?[role]:[]);
}
function verifyOffer(request,fields,price){
 const expected=request.expected??{};
 const checks=Object.entries(expected).map(([kind,value])=>{
  const observed=fields.filter(f=>f.kind===kind&&f.state==='observed').map(f=>label(f.selectedValue??f.text));
  return {kind,state:!observed.length?'missing':observed.every(x=>x===label(value))?'matched':'conflict'};
 });
 const blockers=checks.filter(check=>check.state!=='matched').map(check=>`${check.kind}-${check.state}`);
 if(!checks.some(x=>['sku','ean'].includes(x.kind)&&x.state==='matched'))blockers.push('offer-identity-unverified');
 const amounts=fields.filter(f=>f.kind==='current-price'&&f.state==='observed'&&f.candidates?.length);
 if(price?.state!=='candidate-observed')blockers.push('current-price-unresolved');
 const roles=new Set(amounts.flatMap(f=>f.priceRoles??[]));
 if(amounts.some(f=>f.priceFragment))blockers.push('price-fragment');
 if(amounts.some(f=>f.candidates.some(c=>c.basis==='unlabelled-superscript-heuristic')))blockers.push('price-fragment-role-unverified');
 if(amounts.some(f=>f.candidates.some(c=>c.qualifier==='from')))blockers.push('lower-bound');
 for(const role of roles){
  const contextField=role==='unit'?'unit':role==='net'?'tax':'price-condition';
  if(!['unit','net','conditional'].includes(role)||request.acceptQualifiedPrice!==true||!checks.some(x=>x.kind===contextField&&x.state==='matched'))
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
  const compatible={'$':['USD','CAD','AUD','NZD','SGD','HKD','MXN','ARS','CLP','COP','UYU','TWD','BND','FJD','JMD','NAD','BSD','BBD','BMD','BZD','SBD','TTD','XCD'],
   '¥':['JPY','CNY'],kr:['SEK','NOK','DKK','ISK'],'Fr.':['CHF']};
  if(ambiguous.some(c=>!Object.hasOwn(compatible,c.currency)||!compatible[c.currency].includes(code)))blockers.push('currency-symbol-conflict');
 }
 return {state:blockers.length?'needs-evidence':'matched-requested-evidence',comparable:blockers.length===0,
  checks,blockers,currencyCode:codes.size===1?[...codes][0]:null,
  scope:'Selected evidence only. This does not establish a checkout total or the absence of additional terms.'};
}

export const productOfferMethods={
 async readProductOffer(tabId,request={}){
  validateProductOffer(request);
  const claim=originalClaimGuard083(this,tabId);
  const {offer:sample,href}=await runTargetRead(this,tabId,`
   const req=${scriptValue(request)};
   const passive=()=>target.evaluate(o=>({offer:(${sampleOffer.toString()})(o,(${inspectObservationSource.toString()})),href:location.href}),req);
   const before=await passive(),offer=before.offer;
   if(offer.state!=='observed'||!offer.fields.some(field=>field.state==='native-pending'))return before;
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
    return {offer:{state:'source-changed'}};
   return {href:before.href,offer:{...offer,fields:offer.fields.map(({nativeWitness:ignored,...field},index)=>({...field,...snapshots.get(index)}))}};
  `,{admissionGuard:claim.check,maxOutputBytes:128*1024});
  claim.check();
  const fields=(sample.fields??[]).map((field,index)=>{
   if(!priceKinds.includes(field.kind))return field;
   const {candidates,unresolved,ranges}=priceCandidates({...field,currencyHint:request.fields[index].currencyHint,accountingNegative:request.accountingNegative},request.priceLocale);
   const roles=priceRoles(field);
   const nested=field.source==='native-aria'&&field.state==='observed'&&!candidates.length&&
    field.text.split('\n').some(line=>/^\s+- /u.test(line));
   return {...field,candidates,...(roles.length?{priceRoles:roles}:{}),...(ranges?.length?{ranges}:{}),
    ...(unresolved?{candidateState:'numeric-format-unresolved'}:{}),...(nested?{candidateState:'native-aria-nested-scope'}:{})};
  });
  const prices=Object.fromEntries(priceKinds.filter(kind=>fields.some(field=>field.kind===kind)).map(kind=>{
   const candidates=fields.filter(field=>field.kind===kind).flatMap(field=>field.candidates);
   const distinct=new Map(candidates.map(candidate=>[valueKey(candidate),candidate]));
   const uncertain=fields.some(field=>field.kind===kind&&field.candidateState==='numeric-format-unresolved');
   const ranges=fields.filter(field=>field.kind===kind).flatMap(field=>field.ranges??[]);
   return [kind,{state:distinct.size===1&&!uncertain&&!ranges.length?'candidate-observed':distinct.size>1?'competing-candidates':ranges.length&&!distinct.size?'range-observed':'unresolved',
    values:[...distinct.values()].map(({amount,currency})=>({amount,currency})),...(ranges.length?{ranges}:{})}];
  }));
  const verification=request.verifyOffer?verifyOffer(request.verifyOffer,fields,prices['current-price']):null;
  const partial=sample.state!=='observed'||fields.some(field=>field.state!=='observed'||field.candidates?.length===0)||
   Object.values(prices).some(price=>price.state!=='candidate-observed')||
   sample.publicVariant!==undefined&&sample.publicVariant.state!=='observed'||verification?.comparable===false;
  const narrowFields=request.fields.filter(({kind},index)=>['sku','ean','variant'].includes(kind)||
   fields[index]?.state!=='observed'||prices[kind]?.state&&prices[kind].state!=='candidate-observed');
  const nextStep=sample.state==='scope-not-found'?{method:'browser.readPage',tabId,reuseClaim:true,
   options:{selector:'body',visibility:'css-visible',collectControls:false,urlMode:'path',maxNodes:500,maxChars:1500},
   reason:'If the card scope is unclear, inspect this bounded view of the current document before selecting another scope. Check separately for loading or a visible access marker.'}:
   {method:'browser.readProductOffer',tabId,reuseClaim:true,options:{...request,fields:narrowFields.length?narrowFields:request.fields},
    reason:fields.some(field=>field.candidateState==='native-aria-nested-scope')?
     'The native snapshot has nested entries and no top-level price candidate. Select the intended price node within the same card and read it directly.':
     sample.state==='observed'?'Check the same card and variant. If the displayed locale is known, supply priceLocale. For split amounts, compare explicit major/minor/currency parts or read the price node through native ARIA.':'Check the selected card in the same claimed tab. If the intended card is still loading, re-read only that scope when it is present.'};
  const result={kind:'product-offer-evidence',tabId,selector:request.selector,...sample,
   ...(sample.state==='observed'?{state:partial?'partial':'observed',fields,prices,
    contentTrust:pageContentTrust108(fields.map(field=>field.text??Object.values(field.fragments??{}).map(part=>part.text??'').join(' ')).join('\n'))}:{}),
   ...(verification?{verification}:{}),
   ...(partial?{nextStep}:{}),
   coverage:{scope:'One uniquely selected main-document light-DOM card',requestsMade:0,
    limits:'Field selectors and claim meanings are caller-supplied. Separate visible and native accessibility views can differ. The result preserves distinct candidates. Currency symbols, tax treatment, stock scope and purchase outcomes require their own evidence.'}};
  if(typeof href==='string'&&typeof sample.source?.document==='string')projectedReadSources.set(result,[{url:href,document:sample.source.document}]);
  return result;
 }
};
