import {actionEligibility,checkFieldValueSource,guardProviderSource} from './field-value.mjs';
import {targetClock as actionClockCode} from './target-clock.mjs';
import {scriptValue} from './script-data.mjs';
import {projectFailedPreflight,projectPostconditionReason,projectPredicateEvidence} from './error-redaction.mjs';
import {mapVisualInput084,visualGeometry084,visualInput084Schema} from './visual-input084.mjs';
import {requireCodePointText,withinCodePoints} from './utf16-slice.mjs';
import {beginCollectionObservation} from './browser-collection.mjs';
import {documentSurface,surfaceSummary,outcomeSurface} from './document-surface.mjs';
import {popupCommand,projectActionTabs,formRoute} from './action-tabs.mjs';
import {actionContext,projectContext,targetEvidence} from './action-evidence.mjs';
import {interactionHints063} from './interaction-hints063.mjs';
import {domNative057} from './dom-native057.mjs';
import {unambiguousOption,select057,selectReceiptCode057,selectBySchema057,selectValueSchema057} from './browser-select057.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {dataProperty066} from './data-boundary066.mjs';
import {audit078Schemas,postconditionSchema078,unsatisfiedBaselineSchema078,validateAudit078} from './audit078.mjs';
import {orderCheckSchema,sampleOrder,validateOrderCheck} from './pointer-order.mjs';
import {fieldRuntimeSource,visibleTextSource} from './field-runtime.mjs';
import {pageContentTrust108} from './page-safety108.mjs';
import {runTargetRead as read} from './browser-read-failure.mjs';
import {assessReadiness084,sampleReadiness084} from './readiness-signals084.mjs';
import {verificationFactorySource107} from './verification-signals107.mjs';
import {verificationControl081} from './verification-control081.mjs';
import {prefixUTF16} from './utf16-slice.mjs';

// Private evidence for projected reads. Keeping it off the result object also
// keeps it out of stdout, retained artifacts and structural inspections.
import {activeSourceAdvice,projectedReadSources} from './result-completeness086.mjs';
export {projectedReadSources};
export const gridReadRecovery=Object.freeze({
 grid_scope_required:'Select one DOM table, grid, row group, row or listbox. Use gridStructure for a selected cell and its row context.',
 grid_document_changed:'Restart paging in the current document.',
 grid_continuation_changed:'The selected structural scope, cursor format, paging options or guarded prefix changed. Restart paging from the current scope.',
 grid_continuation_unverified:'The traversal could not verify the preceding rows within the current bounds. Increase the node budget or start from a narrower scope.'
});
export function controlBudgetRecovery(coverage,method){
 if(coverage?.endReason!=='maxItems'||!coverage.representations?.dom?.reasons?.includes('control-item-limit'))return;
 return {method,reuseScope:true,optionsPatch:{collectControls:false},
  reason:'The control inventory stopped the text traversal. Read the same scope without collecting controls. Use a separate control inspection if needed.'};
}
export function partialScopeRecovery(read){
 const coverage=read?.coverage;
 if(!coverage||Object.keys(coverage.required??{}).length)return;
 if(coverage.textOmitted||coverage.endReason==='maxChars'||coverage.endReason==='maxNodes')
  return 'scope-budget-reached';
 if(typeof read.text==='string'&&!read.text.trim()&&!coverage.truncated&&coverage.endReason==='end-of-scope'&&
    !read.grid&&!read.widget&&!read.listboxOptions&&!read.visualInventory?.items?.length&&!read.items?.length)
  return 'scope-without-text';
}
export function gridPageNextStep(result,request,{method='browser.readPage',maxItems=1000,maxChars=100000,maxNodes=100000}={}){
 const page=result?.gridPage;
 const required=result?.coverage?.required?.['active-option'];
 const activeRecovery=required?.state==='unresolved';
 const advice=activeRecovery?activeSourceAdvice(required):null;
 if(advice)return {method,reason:advice,reuseScope:false};
 if(!page||!request.gridPage){
  if(!activeRecovery)return null;
  const reason=required.reason;
  if(reason==='multiple-active-option-owners')return {method,reason:'Select one of the returned listboxes before repeating.',reuseScope:false};
  if(reason==='active-option-value-unavailable'||reason==='active-option-not-in-returned-rows'){
   const maxCharsPatch=Math.min(maxChars,request.maxChars*2);
   const maxItemsPatch=Math.min(maxItems,request.maxItems*2);
   const maxNodesPatch=Math.min(maxNodes,request.maxNodes*2);
   const optionsPatch={};
   if(maxCharsPatch>request.maxChars)optionsPatch.maxChars=maxCharsPatch;
   if(maxItemsPatch>request.maxItems)optionsPatch.maxItems=maxItemsPatch;
   if(maxNodesPatch>request.maxNodes)optionsPatch.maxNodes=maxNodesPatch;
   return {method,reason:'Read the active option in this listbox with a sufficient budget for its row and value.',
    reuseScope:true,...(Object.keys(optionsPatch).length?{optionsPatch}:{})};
  }
  return null;
 }
 if(page.completeWithinPage===false){
  const optionsPatch={};
  if(page.reasons?.includes('grid-items-limit')&&request.maxItems<maxItems)optionsPatch.maxItems=Math.min(maxItems,Math.max(request.maxItems*2,request.gridPage.rows,page.visitedCells??0));
  if(page.reasons?.includes('grid-text-limit')&&request.maxChars<maxChars)optionsPatch.maxChars=Math.min(maxChars,request.maxChars*2);
  if(page.reasons?.includes('maxNodes')&&request.maxNodes<maxNodes)optionsPatch.maxNodes=Math.min(maxNodes,request.maxNodes*2);
  return {method,reason:'The current page is incomplete. Keep the original selection and page reference when retrying, or restart with a narrower scope.',
   reuseScope:true,...(Object.keys(optionsPatch).length?{optionsPatch}:{})};
 }
 if(page.nextOffset==null){
  if(activeRecovery&&required.reason==='active-option-not-in-returned-rows'){
   return {method,reason:'The active option is outside this last page. Restart at the beginning of the same listbox or omit gridPage for a bounded unpaged read.',
    reuseScope:true,optionsPatch:{gridPage:{rows:request.gridPage.rows,expectedDocument:page.document,
     ...(request.gridPage.keyAttribute?{keyAttribute:request.gridPage.keyAttribute}:{}),
     ...(request.gridPage.guardContinuation||request.gridPage.cursor?{guardContinuation:true}:{})}}};
  }
  return null;
 }
 if(page.cursorUnavailable)return {method,reason:'Guarded evidence was unavailable. Narrow the scope or explicitly choose unguarded paging.'};
 const gridPage=page.nextCursor?{rows:request.gridPage.rows,cursor:page.nextCursor}:
  {rows:request.gridPage.rows,offset:page.nextOffset,expectedDocument:page.document};
 if(request.gridPage.keyAttribute)gridPage.keyAttribute=request.gridPage.keyAttribute;
 return {method,reason:'Continue within the same selected scope.',reuseScope:true,optionsPatch:{gridPage}};
}

// Serialized independently into the page. Document hit testing retargets shadow
// descendants to their host; descend available open roots before diagnosing overlays.
export function pointerHitRuntime082(el,x,y){
 const ep=globalThis.Element?.prototype,np=globalThis.Node?.prototype;
 const assigned=ep&&Object.getOwnPropertyDescriptor(ep,'assignedSlot')?.get;
 const ancestor=np&&Object.getOwnPropertyDescriptor(np,'parentElement')?.get;
 const parent=n=>ancestor?assigned?.call(n)||ancestor.call(n)||np.getRootNode.call(n).host||null:
  n.assignedSlot||n.parentElement||n.getRootNode?.().host||null;
 const contains=(a,b)=>{let hops=0;for(let n=b;n;n=parent(n)){
  if(n===a)return true;
  if(++hops>512){unknown=true;break;}
 }return false;};
 let top=document.elementFromPoint(x,y),depth=0,unknown=false;
 while(top?.shadowRoot&&depth<16){const root=top.shadowRoot;if(typeof root.elementFromPoint!=='function'){unknown=true;break;}const next=root.elementFromPoint(x,y);if(!next||next===top){unknown=true;break;}top=next;depth++;}
 if(depth===16&&top?.shadowRoot)unknown=true;
 const matched=!!top&&contains(el,top),retargeted=!matched&&top&&contains(top,el);
 return {centerHit:matched?true:unknown||retargeted?null:false,overlay:top&&!matched&&!unknown&&!retargeted?{tag:String(top.tagName).toLowerCase(),id:typeof top.id==='string'&&top.id||null}:null,hitTest:{openShadowDepth:depth,state:matched?'matched':unknown||retargeted?'unknown-retargeted':'observed-other',scope:'Main-frame center point; open shadow roots only; closed roots and unavailable nested hit testing remain unknown'}};
}
import {describeTarget} from './target-description.mjs';
import {postActionCode} from './post-action.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';
import {actionRecovery076,playwrightSelectorSyntaxError} from './feedback076.mjs';
const positive=(v,name,max)=>{if(!Number.isSafeInteger(v)||v<1||v>max)throw new Error('Invalid '+name);};
const selector=(value,name='selector')=>requireCodePointText(value,name,4096);
// A bounded read of visible row keys. The action never traverses the dataset.
async function scrollRowSample(root,witness,waitMs){
 const identity={url:location.href,document:String(performance.timeOrigin)};
 if(!root||!root.isConnected)return {...identity,state:'source-changed',keys:[]};
 try{root.matches(witness.selector);}catch{return {...identity,state:'invalid-selector',keys:[]};}
 const clip=root===document.scrollingElement?{top:0,left:0,right:innerWidth,bottom:innerHeight}:root.getBoundingClientRect();
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT),candidates=[];
 let node,visited=0,limit=null;
 while((node=walker.nextNode())){
  if(visited>=2000){limit='node-cap';break;}
  visited++;
  if(!node.matches(witness.selector))continue;
  const box=node.getBoundingClientRect();
  if(box.width<=0||box.height<=0||box.right<=Math.max(0,clip.left)||box.left>=Math.min(innerWidth,clip.right)||box.bottom<=Math.max(0,clip.top)||box.top>=Math.min(innerHeight,clip.bottom)||node.checkVisibility?.({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true})===false)continue;
  if(candidates.length===100){limit='intersection-candidate-cap';break;}
  candidates.push(node);
 }
 if(candidates.length&&typeof IntersectionObserver!=='function')return {...identity,state:'unavailable',keys:[],coverage:{reason:'intersection-observer-unavailable'}};
 const intersections=candidates.length?await new Promise(resolve=>{
  const seen=new Map();
  const settle=value=>{clearTimeout(timer);observer.disconnect();resolve(value);};
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries)seen.set(entry.target,entry.isIntersecting&&entry.intersectionRect.width>0&&entry.intersectionRect.height>0);
   if(seen.size===candidates.length)settle(seen);
  });
  const timer=setTimeout(()=>settle(null),waitMs);
  for(const candidate of candidates)observer.observe(candidate);
 }):new Map();
 if(!root.isConnected||identity.url!==location.href||identity.document!==String(performance.timeOrigin))return {...identity,state:'source-changed',keys:[]};
 if(!intersections)return {...identity,state:'unavailable',keys:[],coverage:{reason:'intersection-timeout'}};
 const keys=[];
 let unstable=false;
 for(const node of candidates){
  if(!root.contains(node)){unstable=true;continue;}
  if(!intersections.get(node))continue;
  const key=node.getAttribute(witness.keyAttribute);
  if(!key||key.length>128||!key.isWellFormed()||keys.includes(key)){unstable=true;continue;}
  if(keys.length===25){limit??='row-key-cap';break;}
  keys.push(key);
 }
 return {...identity,state:unstable?'unavailable':'observed',keys,
  coverage:{complete:!limit&&!unstable,reason:unstable?'unstable-or-duplicate-key':limit,visited,intersectionCandidates:candidates.length}};
}
async function scrollWithinPage(element,{witness,deltaX,deltaY,viewport,waitMs,remainingMs},sampleRows){
 const root=viewport?document.scrollingElement:element,rect=viewport?null:element.getBoundingClientRect();
 if(!root||!root.isConnected||rect&&!(rect.width>0&&rect.height>0))return {refused:'no-layout-box'};
 const deadline=performance.now()+remainingMs;
 let rows=witness?await sampleRows(root,witness,waitMs):null;
 let beforeIntersectionRetries=0;
 // Reserve time for the requested movement and its observation.
 if(rows?.coverage?.reason==='intersection-timeout'&&deadline-performance.now()>=2*waitMs){
  const first=rows;
  beforeIntersectionRetries=1;
  rows=await sampleRows(root,witness,waitMs);
  if(rows.url!==first.url||rows.document!==first.document)return {refused:'source-changed'};
 }
 if(rows?.state==='invalid-selector')return {refused:rows.state};
 if(!root.isConnected)return {refused:'container-gone'};
 if(rows?.state==='source-changed')return {refused:'source-changed'};
 if(witness&&performance.now()>=deadline)return {refused:'deadline-before-scroll'};
 const before={x:root.scrollLeft,y:root.scrollTop};
 const geometry={coordinateSystem:'main-frame viewport CSS pixels',viewport:{width:innerWidth,height:innerHeight},container:rect?{x:rect.x,y:rect.y,width:rect.width,height:rect.height}:null,before};
 (viewport?window:element).scrollBy({left:deltaX,top:deltaY,behavior:'instant'});
 return {geometry:{...geometry,after:{x:root.scrollLeft,y:root.scrollTop}},rows,beforeIntersectionRetries};
}
// Runs inside the provider callback on its clock. A sample at the deadline is late.
export async function pollPostcondition(matches,now,deadline,pause,stabilityMs=0){
 let observed,since;
 while(now()<deadline){
  observed=await matches();
  const current=now(),left=deadline-current;
  if(left<=0)return {reason:'observation-after-deadline',sample:observed};
  if(observed.matched===true){
   since??=current;
   if(current-since>=stabilityMs)return {matched:true,sample:observed};
  }else since=undefined;
  await pause(Math.min(100,left,since===undefined?100:stabilityMs-(current-since)));
 }
 return {sample:observed,reason:since!==undefined?'stability-window-incomplete':observed?.reason??'observation-deadline'};
}
function checkPostconditionResult(result,receipt,mode){
 if(result?.postconditionReceipt!==receipt)return;
 const {baselineSatisfied}=result;
 if(!(baselineSatisfied===null||typeof baselineSatisfied==='boolean'))return;
 const sample=projectPredicateEvidence(result.sample);
 const reason=projectPostconditionReason(result.reason,sample.complete===false?'visible-text-incomplete':'predicate-not-matched');
 const evidence={...sample,...projectPredicateEvidence({sampleReason:result.sample?.reason,baselineReason:result.baselineReason}),
   ...(reason==='observation-after-deadline'?{late:true}:{}),
   ...(reason==='stability-window-incomplete'?{stabilityIncomplete:true}:{})};
 const unknown=reason==='baseline-unknown';
 const message=reason==='already-satisfied'?'The condition already held before the command; a new transition was not verified':unknown?'The final condition held and its baseline was unavailable':reason==='stability-window-incomplete'?'The condition was observed but the stability window did not finish before the deadline':reason==='observation-after-deadline'?'Application postcondition observation returned after the deadline':'Application postcondition not observed before deadline';
 throw Object.assign(Error(message),{code:unknown?'ACTION_TRANSITION_BASELINE_UNKNOWN':'ACTION_POSTCONDITION_NOT_OBSERVED',stage:'application-verification',dispatch:'completed',effectUnknown:false,outcomeEvidence:{command:'completed',ui:'unconfirmed',serverCommit:'unverified',exactlyOnce:'unverified',automaticReplay:false,next:'Reconcile by operation ID before any replay. A completed command does not prove a durable result.'},applicationVerification:unknown?'transition-baseline-unknown':'not-observed',postconditionCheck:{reason,baselineSatisfied,mode,...evidence},afterAction:outcomeSurface(result.afterAction)});
}
// Serialized with its predicate: failed/truncated observation is never negative evidence.
export async function observePostcondition075(target,p,predicate){
 try{
  const identity=()=>target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
  const before=typeof target.evaluate==='function'?await identity():null;
  const unchanged=async()=>{if(!before)return true;const after=await identity();return before.url===after.url&&before.document===after.document;};
  if(p.url!==undefined){
   const current=before?before.url:target.url();
   let matched=current===p.url;
   if(p.urlMatch==='origin-path'){
    const observed=new URL(current),expected=new URL(p.url);
    matched=observed.origin===expected.origin&&observed.pathname===expected.pathname;
   }
   if(!matched)return await unchanged()?{matched:false,complete:true,reason:'url-not-matched'}:{matched:null,complete:false,reason:'source-changed'};
  }
  if(p.selector===undefined)return await unchanged()?{matched:true,complete:true}:{matched:null,complete:false,reason:'source-changed'};
  const loc=target.locator(p.selector),count=await loc.count();
  if(p.count!==undefined||p.atLeast!==undefined||count!==1){
   if(!await unchanged())return {matched:null,complete:false,reason:'source-changed'};
   if(p.count!==undefined||p.atLeast!==undefined)return (p.atLeast!==undefined?count>=p.atLeast:count===p.count)?{matched:true,complete:true}:{matched:false,complete:true,reason:'count-mismatch'};
   return {matched:false,complete:true,reason:count===0?'selector-not-found':'selector-ambiguous'};
  }
  // Strict evaluate resolves the unique current node once. The callback collects
  // visible text, attribute and value without another asynchronous locator read.
  const sample=await loc.evaluate(predicate,{...p,...(before?{source:before}:{})});
  if(!await unchanged())return {matched:null,complete:false,reason:'source-changed'};
  const property=p.value===undefined?{}:{propertyMatched:sample.propertyMatched,visible:sample.visible,possibleReplacement:sample.possibleReplacement,
     ...(p.valueMode?{valueMode:p.valueMode}:{})};
   if(Number.isSafeInteger(sample.sampledUnits)&&sample.sampledUnits>=0&&sample.sampledUnits<=100000)property.sampledUnits=sample.sampledUnits;
   if(sample.textBound==='characters'||sample.textBound==='nodes-or-composition')property.textBound=sample.textBound;
   if(sample.incomplete||typeof sample.matched!=='boolean')return {...property,matched:null,complete:false,reason:sample.reason||'text-read-incomplete'};
  return sample.matched===true?{...property,matched:true,complete:true}:{...property,matched:false,complete:true,reason:sample.reason||'predicate-not-matched'};
 }catch{return {matched:null,complete:false,reason:'observation-failed'};}
}
function locatorSpec(spec, fallback){
 if(spec===undefined){selector(fallback);return `target.locator(${scriptValue(fallback)})`;}
 if(!spec||typeof spec!=='object'||Array.isArray(spec)||Object.keys(spec).some(k=>!['selector','role','name','label','text','within','nth'].includes(k)))throw new Error('Invalid target');
 const types=['selector','role','label','text'].filter(k=>spec[k]!==undefined);if(types.length!==1||spec.name!==undefined&&types[0]!=='role')throw new Error('Target requires exactly one selector, role, label or text');
 for(const k of [...types,...(spec.name!==undefined?['name']:[]),...(spec.within!==undefined?['within']:[])])selector(spec[k],k);
 if(spec.nth!==undefined&&(!Number.isSafeInteger(spec.nth)||spec.nth<0||spec.nth>10000))throw new Error('Invalid nth');
 let base=spec.within===undefined?'target':`target.locator(${scriptValue(spec.within)})`, expr;
 if(spec.selector!==undefined)expr=`${base}.locator(${scriptValue(spec.selector)})`;
 else if(spec.role!==undefined)expr=`${base}.getByRole(${scriptValue(spec.role)},${scriptValue(spec.name===undefined?{}:{name:spec.name,exact:true})})`;
 else if(spec.label!==undefined)expr=`${base}.getByLabel(${scriptValue(spec.label)},{exact:true})`;
 else expr=`${base}.getByText(${scriptValue(spec.text)},{exact:true})`;
 return spec.nth===undefined?expr:`${expr}.nth(${spec.nth})`;
}
function postcondition(p){
 if(!p||typeof p!=='object'||Array.isArray(p))throw new Error('Explicit postcondition required');
 const keys=Object.keys(p);
 if(!keys.length||keys.some(k=>!['selector','text','textMode','url','urlMatch','attribute','value','valueMode','count','atLeast'].includes(k)))throw new Error('Invalid postcondition');
 if(p.selector!==undefined)selector(p.selector,'postcondition selector');
 if(p.text!==undefined&&(typeof p.text!=='string'||!p.text||!withinCodePoints(p.text,4096)||!p.selector))throw new Error('Postcondition text requires selector');
 assertions(p);
 if(p.url!==undefined&&(typeof p.url!=='string'||!p.url||!withinCodePoints(p.url,8192)))throw new Error('Invalid postcondition URL');
 if(p.urlMatch!==undefined&&(p.url===undefined||!['exact','origin-path'].includes(p.urlMatch)))throw new Error('URL matching mode requires an explicit URL');
 if(p.urlMatch==='origin-path'){
  const expected=URL.parse(p.url);
  if(!expected||!['http:','https:'].includes(expected.protocol)||expected.username||expected.password||expected.search||expected.hash)
   throw new Error('origin-path requires a full HTTP(S) URL with no credentials, query or fragment');
 }
}
function assertions(p){
 if(p.valueMode!==undefined&&(p.valueMode!=='dom-property'||p.value===undefined||p.text!==undefined))throw Error('Property-only observation requires a value and cannot include text');
 if(p.textMode!==undefined&&(!p.text||!['exact','rendered','equals','rendered-equals'].includes(p.textMode)))throw Error('Invalid text mode');
 if(p.attribute!==undefined){const a=p.attribute;if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!['name','value'].includes(k))||typeof a.name!=='string'||! /^[a-zA-Z_:][a-zA-Z0-9_.:-]{0,127}$/.test(a.name)||typeof a.value!=='string'||!withinCodePoints(a.value,4096)||!p.selector)throw new Error('Invalid attribute assertion');}
 if(p.value!==undefined&&(typeof p.value!=='string'||!withinCodePoints(p.value,4096)||!p.selector))throw new Error('Invalid value assertion');
 if(p.atLeast!==undefined&&(!Number.isSafeInteger(p.atLeast)||p.atLeast<1||p.atLeast>10000||!p.selector||['count','text','attribute','value'].some(k=>p[k]!==undefined)))throw Error('Invalid minimum count assertion');
 if(p.count!==undefined&&(!Number.isSafeInteger(p.count)||p.count<0||p.count>10000||!p.selector||p.text!==undefined||p.attribute!==undefined||p.value!==undefined))throw new Error('Invalid count assertion');
}
export function validateWaitForState(options={}){
  validateAudit078('waitForState',options);
  const {selector:sel,text,textMode,attribute,value,valueMode,count,atLeast,expectedURL,ready,empty,error,login,challenge,loading,timeoutMs=10000,pollMs=200}=options;
  if(sel!==undefined)selector(sel);for(const [name,s] of Object.entries({ready,empty,error,login,challenge,loading}))if(s!==undefined)selector(s,name);
  assertions({selector:sel,text,textMode,attribute,value,valueMode,count,atLeast});if(text!==undefined&&(typeof text!=='string'||!text||!withinCodePoints(text,4096)||!sel))throw new Error('Text requires a selector');if(expectedURL!==undefined&&(typeof expectedURL!=='string'||!expectedURL||!withinCodePoints(expectedURL,8192)))throw new Error('Invalid expectedURL');if(!sel&&!expectedURL&&!ready&&!empty&&!error&&!login&&!challenge&&!loading)throw new Error('At least one predicate required');positive(timeoutMs,'timeoutMs',30000);positive(pollMs,'pollMs',5000);
  return {selector:sel,text,textMode,attribute,value,valueMode,count,atLeast,expectedURL,ready,empty,error,login,challenge,loading,timeoutMs,pollMs};
}
export const workflowSchemas={scrollPage:{type:'object',additionalProperties:false,properties:{id:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,96}$'},selector:{type:'string',minLength:1,maxLength:4096,pattern:'\\S'},rowWitness:{type:'object',additionalProperties:false,required:['selector','keyAttribute'],properties:{selector:{type:'string',minLength:1,maxLength:4096,pattern:'\\S'},keyAttribute:{type:'string',pattern:'^(?:id|aria-rowindex|data-[a-zA-Z0-9_-]{1,64})$'}}},deltaX:{type:'integer',minimum:-100000,maximum:100000},deltaY:{type:'integer',minimum:-100000,maximum:100000},timeoutMs:{type:'integer',minimum:1,maximum:30000},postcondition:postconditionSchema078},anyOf:[{required:['deltaX'],properties:{deltaX:{not:{const:0}}}},{required:['deltaY'],properties:{deltaY:{not:{const:0}}}}]}};
export function validateReadPageOptions(options={}){
 validateAudit078('readPage',options);
 const {selector:sel='body',target:spec,exclude=[],includeFormValues=false,gridPage=null,collectControls=gridPage===null,maxNodes=10000,maxChars=16000,maxItems=100,independentBudgets=false,gridStructure=false,visibility='dom',frameOwnerHint=false,visualContentHint=false,visualInventory=0,visualTypes,widgetState=false,relatedContext=false,maxContextNodes=1000,maxContextChars=4000,urlMode='raw',composed=false,textBlocks=false,textSegments=0,compactWhitespace=false,requireResolved=[]}=options;
 if(!Number.isInteger(textSegments)||textSegments<0||textSegments>128||textSegments&&gridPage)throw Object.assign(new Error('textSegments must be 0–128 and requires an unpaged readPage'),{code:'INVALID_REQUEST',dispatch:'not-attempted',effectUnknown:false});
 selector(sel);
 if(!Array.isArray(exclude)||exclude.length>50)throw Error('Invalid exclude');
 exclude.forEach(s=>selector(s,'exclude'));
 if(typeof includeFormValues!=='boolean'||typeof collectControls!=='boolean')throw Error('Invalid readPage options');
 positive(maxNodes,'maxNodes',100000);positive(maxChars,'maxChars',100000);positive(maxItems,'maxItems',1000);
 if(typeof independentBudgets!=='boolean'||typeof gridStructure!=='boolean'||!['dom','css-visible'].includes(visibility)||typeof frameOwnerHint!=='boolean'||typeof visualContentHint!=='boolean')throw Error('Invalid readPage options');
 if(typeof composed!=='boolean'||composed&&(gridPage||gridStructure||widgetState||textSegments||relatedContext))
  throw Object.assign(Error('composed requires an unpaged read without grid, widget, text segments or related context'),{code:'INVALID_REQUEST',dispatch:'not-attempted',effectUnknown:false});
 if(typeof relatedContext!=='boolean')throw Error('Invalid relatedContext');
 if(!['raw','path'].includes(urlMode))throw Error('Invalid readPage urlMode');
 positive(maxContextNodes,'maxContextNodes',10000);positive(maxContextChars,'maxContextChars',100000);
 if(gridPage?.keyAttribute&&!gridPage.guardContinuation&&!gridPage.cursor)throw Error('gridPage.keyAttribute requires guarded continuation');
 const locator=locatorSpec(spec,sel);
 const gridBinding=gridPage&&(gridPage.guardContinuation||gridPage.cursor)?
  createHash('sha256').update(JSON.stringify(['fields-v5',locator,exclude,visibility,gridPage.rows,includeFormValues,gridPage.keyAttribute??null])).digest('hex'):null;
 const selectorField=spec?.within!==undefined?(spec.selector!==undefined?'target.within-or-selector':'target.within'):spec?.selector!==undefined?'target.selector':'selector';
 return {locator,selectorField,defaultScope:options.selector===undefined&&spec===undefined,
  req:{selector:sel,exclude,includeFormValues,collectControls,maxNodes,maxChars,maxItems,
   independentBudgets:gridPage!==null||independentBudgets,gridStructure:gridPage!==null||gridStructure,
   visibility,frameOwnerHint,visualContentHint,visualInventory,visualTypes,gridPage,gridBinding,
   widgetState:widgetState||requireResolved.includes('widget')||gridPage===null&&requireResolved.includes('active-option'),
   relatedContext:relatedContext||requireResolved.includes('description'),maxContextNodes,maxContextChars,
   urlMode,composed,textBlocks,textSegments,compactWhitespace,requireResolved}};
}
export {actionEligibility};
export const workflowMethods={
 async preflight(tabId,options={},guard){
  validateAudit078('preflight',options);
  const {selector:sel,target:spec,maxCandidates=10,describe=false}=options;
  const locator=locatorSpec(spec,sel);positive(maxCandidates,'maxCandidates',100);if(typeof describe!=='boolean')throw new Error('Invalid describe');
  let result=await read(this,tabId,`const identify=${guard?'readTrustedTarget':'async()=>null'};
   const before=${Boolean(guard)}?await identify():null;
   const loc=${locator};const count=await loc.count(),candidates=[];for(let i=0;i<Math.min(count,${maxCandidates});i++){const item=loc.nth(i);const visible=await item.isVisible(),enabled=await item.isEnabled().catch(()=>null),editable=await item.isEditable().catch(()=>false),box=await item.boundingBox();const hit=await item.evaluate(el=>{const access=(${domNative057.toString()})();const detail=${describe}?{description:(${describeTarget.toString()})(el,access)}:{};detail.eligibility=(${actionEligibility.toString()})(el);detail.context=(${actionContext.toString()})(el,access);detail.domTree=access.prop(access.rootOf(el),'nodeType')===11?'shadow-root':'document';detail.interactionHints=(${interactionHints063.toString()})(el,access);const r=access.boxOf(el);if(!(r.width>0&&r.height>0))return {...detail,inViewport:null,centerHit:null,hitTest:{state:'no-layout-box'}};const x=r.left+r.width/2,y=r.top+r.height/2;if(x<0||y<0||x>=innerWidth||y>=innerHeight)return {...detail,inViewport:false,centerHit:null};return {...detail,inViewport:true,...(${pointerHitRuntime082.toString()})(el,x,y)};});const eligibility=hit.eligibility,effective=eligibility.inert||eligibility.ariaDisabled||eligibility.disabled?false:!eligibility.complete?null:enabled;
   candidates.push({index:i,providerVisible:visible,providerEnabled:enabled,visible:visible&&eligibility.complete&&!eligibility.hidden&&!eligibility.transparent,
    enabled:effective,disabled:effective===null?null:!effective,editable,box,...hit,...(enabled===null?{actionabilityFeedback:{state:'provider-enabled-check-unavailable',next:'Verify the selected control with an independent locator or DOM diagnostics before acting.'}}:{}),...(hit.interactionHints?.inputCapabilities?{inputCapabilities:hit.interactionHints.inputCapabilities}:{})});}const after=before?await identify():null;
   return {kind:'preflight',source:after,sourceChanged:!!before&&(before.document!==after.document||before.url!==after.url),count,candidates,truncated:count>${maxCandidates},url:target.url(),meaning:'Point-in-time evidence; Playwright checks actionability at dispatch.'};`,guard?{admissionGuard:guard.check,sensitiveCode:true}:undefined,guard?{trustedDocument:true}:undefined);
  if(Array.isArray(result?.candidates)){
   for(const candidate of result.candidates)if(candidate?.context)candidate.context=projectContext(candidate.context);
   result.targetEvidence=targetEvidence(result);
  }
  if(result?.count===0&&!result.sourceChanged){
   const simpleSelector=spec===undefined||(spec.selector!==undefined&&spec.within===undefined&&spec.nth===undefined);
   return {...result,nextStep:{
    method:simpleSelector?'browser.waitForState':'browser.preflight',
    tabId,
    reason:'Zero matches at this instant. If the control is still loading, observe the same tab again after a bounded wait.'
   },alternatives:[
    {method:'browser.semanticControls',reason:'Find candidates by role, name or nearby context on the current page.'},
    {method:'browser.frameSummary',options:{includeReadTargets:true},reason:'If the control is embedded, select the actual child document before reading it.'}
   ]};
  }
  if(result?.count>1&&!result.sourceChanged)result={...result,targetFeedback:{
   state:'ambiguous',matches:result.count,
   next:'Use a narrower, independently confirmed parent or label. Current candidate order may change.',
   diagnostics:['browser.inspectDOMHazards','browser.observeAria']
  }};
  if(result?.candidates?.some(candidate=>candidate.hitTest?.state==='unknown-retargeted'))
   return {...result,visualFollowup:{method:'browser.captureVisual',reason:'Center-point hit testing could not resolve the retargeted element. A selected viewport capture can show its visual context.'}};
  return result;
 },
 async readPage(tabId,options,transport){
  const {locator,req,defaultScope,selectorField}=validateReadPageOptions(options);
  const {readinessHint=false,tableInventory=false,publicResearch=false,linkContext=false}=options??{};
  if(typeof linkContext!=='boolean'||linkContext&&!req.collectControls)throw Error('linkContext requires control collection');
  req.linkContext=linkContext;
  if(publicResearch){
   if(defaultScope||['html','body',':root','*'].includes(req.selector.trim().toLowerCase())&&options?.target===undefined||req.includeFormValues)
    throw Object.assign(Error('Public research requires an explicit content scope and omits form values. Inspect the layout and supply one verified public section, for example main, [role=main], article or the exact site-specific content selector. Check for personalized descendants before reading.'),{code:'READ_PUBLIC_SCOPE_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
   req.exclude=[...req.exclude,'header, nav, [role~="banner" i], [role~="navigation" i]'];
  }
  if(tableInventory){req.gridStructure=true;req.tableInventory=true;}
  const timing=transport?.timing052;
  const guard=timing?originalClaimGuard083(this,tabId):null;
  const evaluate=req.urlMode==='path'||timing||readinessHint? `(root,{req,timing})=>{
   const source=()=>{const url=location.href;return {url:url.length<=8192?url:null,document:String(performance.timeOrigin)};};
   const before=source();
   if(timing?.requiredOrigin!==undefined&&(!before.url||location.origin==='null'||location.origin!==timing.requiredOrigin))return {temporalRejected:'TEMPORAL_ORIGIN_CHANGED'};
   if(timing?.expected&&(before.document!==timing.expected.document||before.url!==timing.expected.url))return {temporalRejected:'TEMPORAL_SOURCE_CHANGED'};
   const startedAt=timing?Date.now():null;
   const page=${fieldRuntimeSource}(req,root);
   const readiness=${readinessHint}?(${sampleReadiness084.toString()})({markers:{},goal:null,maxNodes:3000,budgetMs:50},
    ${visibleTextSource},${verificationControl081.toString()},${prefixUTF16.toString()},${verificationFactorySource107}(),(${documentSurface.toString()})):null;
   return {page,sources:[before,source()],...(readiness?{readiness}:{}),...(timing?{rendererCapture:{startedAt,endedAt:Date.now()}}:{})};
  }` : `(root,{req})=>${fieldRuntimeSource}(req,root)`;
  const acquired=await read(this,tabId,`
   let loc=${locator},count,scopeChoice=${defaultScope}?'body':'explicit';
   try{count=await loc.count();}
   catch(error){
    if((${playwrightSelectorSyntaxError.toString()})(error.message))return {error:'invalid_selector',scopeChoice,selectorField:${scriptValue(selectorField)}};
    throw error;
   }
   if(count===0&&(${defaultScope}||${scriptValue(options?.target===undefined&&options?.selector?.trim()==='body')})){
    const root=await target.evaluate(()=>({exists:!!document.documentElement,body:document.body?.tagName??null}));
    if(${defaultScope}&&root.exists&&root.body===null){loc=target.locator(':root');count=await loc.count();scopeChoice='document-root';}
    else if(root.body==='FRAMESET')scopeChoice='frameset';
   }
   const fallbackSurface=async()=>{try{return await target.evaluate(${documentSurface.toString()});}catch{return null;}};
   if(count!==1){
    const bodyProbe=count>1&&(${defaultScope}||${scriptValue(options?.target===undefined&&['body','html > body'].includes(options?.selector?.trim()))});
    const mainBody=bodyProbe&&await target.evaluate(()=>document.contentType==='text/html'&&document.body?.tagName==='BODY')
     &&await target.locator(':root > body').count()===1;
    return {mainBody,...(!count&&!${publicResearch}?{surface:await fallbackSurface()}:{}),error:count?'scope_ambiguous':'scope_not_found',matches:count,childFrames:target.frames().length-1,scopeChoice};
   }
   try{
    const sample=(root,request)=>{
     // Playwright may fail before the callback when a named form control
     // hides its geometry method. Re-resolve the exact single form only.
     if(Array.isArray(root)){
      if(root.length!==1)return {error:root.length?'scope_ambiguous':'scope_not_found',matches:root.length};
      if(!(root[0] instanceof HTMLFormElement)||typeof root[0].getBoundingClientRect==='function')return {error:'source_changed'};
      root=root[0];
     }
     return (${evaluate})(root,request);
    };
    const request=${scriptValue({req,timing})};
    let page,recovered=false;
    try{page=await loc.evaluate(sample,request,{timeout:2000});}
    catch(error){
     const message=String(error?.message);
     const geometryFailure=message.startsWith('locator.evaluate: TypeError: element.getBoundingClientRect is not a function')
      &&(message.includes('isElementVisible')||message.includes("In 'element.getBoundingClientRect()', 'element.getBoundingClientRect' is an instance of "));
     if(!geometryFailure||typeof loc.evaluateAll!=='function')throw error;
     page=await loc.evaluateAll(sample,request);recovered=true;
    }
    const data=page.page??page, required=data.coverage?.required?.['active-option'];
    if(recovered&&data.coverage)data.coverage.scopeRecovery='named-form-geometry';
    if(required?.fields?.id===true&&required.fields.label===true){
     const owner=data.widget?.controls?.find(control=>control.state==='observed'&&control.layoutVisible&&control.activeReference?.state==='unique');
     const reference=data.listboxActiveReference?.state==='unique'?
      data.listboxOptions?.find(option=>option.active===true)??data.activeOption:
      owner?.options?.find(option=>option.active===true)??owner?.activeOption;
     if(reference?.idLocator?.state==='unique'&&typeof reference.idLocator.nativeSelector==='string'){
      const byId=target.locator('css='+reference.idLocator.nativeSelector);
      const byName=target.getByRole('option',{name:reference.label,exact:true});
      const matches=await byName.count();
      const expected=await byId.count()===1&&await byId.and(byName).count()===1;
      const document=await target.evaluate(()=>String(performance.timeOrigin));
      if(document!==data.identity.document)return {error:'source_changed',scopeChoice};
      reference.labelEvidence=matches===1&&expected?'exact-role-locator-matched':
       matches>1?'exact-role-locator-ambiguous':'exact-role-locator-unconfirmed';
      required.fields.label=reference.labelEvidence==='exact-role-locator-matched';
     }
    }
    if(${defaultScope&&!timing&&!publicResearch}&&typeof data.text==='string'&&data.text.trim().length<128){
     const surface=page.readiness?.surface??await fallbackSurface();
     if(surface?.document&&surface.document===data.identity?.document)page.fallbackSurface=surface;
    }
    return {...page,scopeChoice};
   }catch(error){
    if(error.name!=='TimeoutError')throw error;
    let matchesAfter=null;
    try{matchesAfter=await loc.count();}catch{}
    return {error:'scope_evaluation_timeout',stage:'locator-evaluation',matchesAfter,scopeChoice};
   }`,guard?{admissionGuard:guard.check}:transport);
  guard?.check();
  if(acquired?.temporalRejected)throw Object.assign(Error('Source changed before the scheduled read; no content was acquired.'),{code:acquired.temporalRejected,effectUnknown:false});
  const page=dataProperty066(acquired,'page');
  const result=page??acquired;
  if(result?.error){
   const surface=surfaceSummary(result.surface);
   const frameHint=result.error==='scope_not_found'&&acquired.scopeChoice==='frameset'&&result.childFrames>0?
    'Use frameSummary with includeReadTargets and readFrame050 for a selected child document.':null;
   const bodyHint=result.error==='scope_ambiguous'&&(acquired.mainBody===true)?
    'Check :root > body for a unique main HTML body after mounting components. Confirm the result before using it. For XML select its verified data element with visibility dom on this same page.':null;
   const e=new Error('Read failed: '+result.error+(frameHint||bodyHint?'. '+(frameHint||bodyHint):''));
   if(surface)e.surface=surface;
   const shadowHint=surface?.counts.contentHosts>0?'Inspect the visible open components in the intended region. Use a composed read and verify the service identifier, heading and body together.':null;
   Object.assign(e,{code:'READ_PAGE_'+result.error.toUpperCase(),effectUnknown:false,dispatch:'attempted-result-unusable',
    diagnostic:{kind:'semantic-scope',reason:result.error,scope:acquired.scopeChoice,matches:result.matches,field:result.selectorField,
     ...(result.error==='invalid_selector'?{phase:'locator-resolution',selectorDialect:'playwright'}:{}),
     ...(result.error==='scope_not_found'?{childFrames:result.childFrames}:{}),
     ...(result.stage?{phase:result.stage,matchesAfter:result.matchesAfter}:{}),
     ...(bodyHint?{nextStep:{method:'browser.readPage',options:{selector:':root > body'}}}:{}),
     ...(frameHint?{nextStep:{method:'browser.frameSummary',options:{includeReadTargets:true}}}:{}),next:frameHint??shadowHint??bodyHint??(
     result.error==='invalid_selector'?'Correct the Playwright locator in the indicated field. Confirm a unique match before reading.':
     result.error==='scope_evaluation_timeout'?'The selector initially had one match. Recheck the target and current document before retrying; matchesAfter is a separate observation.':
     result.error==='scope_ambiguous'?'For a set use observeCollection with a single enclosing region and a row selector. For one element verify the target independently in the current document before narrowing.':
      Object.hasOwn(gridReadRecovery,result.error)?gridReadRecovery[result.error]:
       result.error==='scope_not_found'?'Verify the current document and selector on the same tab. Inspect a frame only if the intended content is known to be embedded.':'Check the explicit selector and the current document.')}});
   throw e;
  }
  const nextSteps=[];const coverage=result?.coverage;
  if(coverage){
   coverage.scope=req.composed?'selected-open-shadow-slots-at-sample':'selected-light-dom-at-sample';
   coverage.datasetCompleteness='not-established';
  }
  if(coverage?.openShadowHosts>0&&!req.composed){
   nextSteps.push({method:'browser.readPage',reason:coverage.emptyTextHint??'light-dom-may-omit-shadow-content',
    optionsHint:{...(options?.target?{target:structuredClone(options.target)}:defaultScope?{}:{selector:req.selector}),
     visibility:'css-visible',composed:true,collectControls:false,maxChars:req.maxChars,maxNodes:req.maxNodes,
     ...(publicResearch?{publicResearch:true}:{}),...(options?.exclude?.length?{exclude:[...options.exclude]}:{}),urlMode:req.urlMode}});
  }
  const controlsRetry=controlBudgetRecovery(coverage,'browser.readPage');
  if(controlsRetry)nextSteps.push(controlsRetry);
  if(coverage?.controlsOmitted)nextSteps.push({method:'browser.semanticControls',surface:'developer and library',reason:'Control metadata omitted; inspect the selected control scope without repeating all prose.',optionsHint:'Choose selectorDetail hints/none and includeContext/includeCandidates only when needed.',detail:'catalog --method browser.semanticControls'});
  if(coverage?.textOmitted||coverage?.endReason==='maxNodes'||coverage?.endReason==='maxChars')nextSteps.push({method:'browser.readPage',surface:'developer and library',reason:'Selected text or traversal incomplete; choose a narrower meaningful scope or explicit larger budget.',detail:'catalog --method browser.readPage'});
  if(coverage&&typeof result.text==='string'&&!result.text.trim()){
   coverage.emptyTextMeaning='No text returned in this scope and representation. Absence of the requested content is unverified.';
  }
  const paging=gridPageNextStep(result,req);
  if(partialScopeRecovery(result)==='scope-without-text'&&!(coverage?.openShadowHosts&&coverage?.emptyTextHint)&&!publicResearch){
   nextSteps.push({method:'browser.readPage',reason:'The selected scope yielded no text. Check the actual document and the intended panel or frame before assuming the requested content is absent.',reuseScope:false,
    options:{selector:'body',collectControls:false,frameOwnerHint:true,visualContentHint:true,urlMode:'path',maxNodes:500,maxChars:1500}});
  }
  if(coverage?.endReason==='scope-excluded')nextSteps.push({method:'browser.readPage',reason:'Requested scope was excluded. Check the original selector and exclusions before repeating.',reuseScope:false});
  else if(paging)nextSteps.push(paging);
  else if(coverage?.representations?.grid?.complete===false||coverage?.representations?.listbox?.complete===false)nextSteps.push({method:'browser.readPage',reason:'Selected rows or options are incomplete. Review the coverage reasons and inspect a narrower scope or increase the relevant budget.'});
  if(coverage?.emptyTextMeaning&&!nextSteps.length&&coverage.endReason!=='scope-excluded'&&(publicResearch||partialScopeRecovery(result)!=='scope-without-text'))
    nextSteps.push({method:'browser.readPage',reason:'Confirm the selected document, frame and intended region. Check shadow or visual content without widening the authorized scope.',reuseScope:false});
  if(req.relatedContext)nextSteps.push({method:'browser.observeAria',reason:'For the browser-derived accessible name, set the selector for this same control and inspect the ARIA snapshot separately.'});
  if(coverage?.endReason==='maxItems'&&!req.independentBudgets)nextSteps.push({method:'browser.readPage',reason:'The control limit may also have ended the text scan. Use independentBudgets or collectControls:false with the same scope.'});
  if(coverage?.representations?.links?.complete===false)nextSteps.push({method:'browser.readPage',reason:'The selected link inventory is incomplete. Refine the scope to the intended file or result list and compare returned targets and observed identifiers before drawing conclusions.'});
  if(result?.visualInventory?.items?.length)nextSteps.push({method:'browser.captureVisual',reason:'Capture the current viewport or target for pixel evidence. Use diagnoseRoutes for passive resource observations.'});
  const output={kind:'page-read',...result,scopeChoice:acquired.scopeChoice,contentTrust:pageContentTrust108(result.text),...(nextSteps.length?{coverage:{...coverage,nextSteps}}:{})};
  if(acquired.fallbackSurface){
   delete output.fallbackSurface;
   const surface=surfaceSummary(acquired.fallbackSurface);
   if(surface){
    output.surface=surface;
    if(surface.counts.frames)nextSteps.push({method:'browser.frameSummary',options:{includeReadTargets:true,preview:{}},
     reason:'Compare frame title, region, path and sampled controls. A donation frame may be unrelated.'});
    if(surface.counts.canvas)nextSteps.push({method:'browser.captureVisual',reason:'Inspect the visible canvas. Text coverage does not establish pixel content.'});
    if(nextSteps.length)output.coverage={...coverage,nextSteps};
   }
  }
  if(publicResearch)output.publicResearch={scope:'explicit content locator with navigation exclusions and no form values',personalizedContent:'possible',
   followUp:'Before sharing, check the selected content and link targets for profile-specific history or identifiers.'};
  if(readinessHint){
   const sample=acquired.readiness,orig=acquired.sources?.[0],end=acquired.sources?.[1];
   if(sample&&orig?.document===sample.before?.document&&end?.document===sample.after?.document&&
      orig?.url===sample.before?.url&&end?.url===sample.after?.url&&orig?.url===end?.url&&result.identity?.document===end?.document){
    const observed=assessReadiness084(sample);
    output.readinessHint={state:observed.state,evidence:observed.evidence,...(observed.interstitial?{interstitial:observed.interstitial}:{}),...(observed.accessRoute?{accessRoute:observed.accessRoute}:{}),hints:observed.hints,coverage:observed.coverage,
     http:observed.navigationTiming??result.navigationTiming??{status:null,source:'unavailable'},
     document:{readyState:sample.readyState??null,coverage:coverage?.endReason??null,textObserved:!!result.text?.trim()},
     task:{state:'not-checked',next:{method:'browser.pageReadiness',reuseClaim:true,requires:'Set a goal for the intended content.'}},
     meaning:'One shot sampled after the read on the same document. Navigation response, sampled render and task success are separate.'};
   }else output.readinessHint={state:'source-unavailable-or-changed'};
  }
  if(tableInventory&&output.grid){
   output.tableInventory={tables:output.grid.owners.slice(0,32).map(owner=>({...owner,headers:[...new Set(output.grid.rows
    .filter(row=>row.grid===owner.index).flatMap(row=>row.cells.filter(cell=>['columnheader','rowheader','th'].includes(cell.role)).map(cell=>cell.text)).filter(Boolean))].slice(0,16)})),
    truncated:output.grid.truncated||output.grid.owners.length>32,
    meaning:'Sampled headers and owners. Revalidate suggested selectors in the same document before using them.'};
   if(!options.gridStructure&&!options.gridPage)delete output.grid;
  }
  if(req.urlMode==='path'&&page!==undefined){
   const sources=dataProperty066(acquired,'sources');
   if(Array.isArray(sources)&&sources.length===2)projectedReadSources.set(output,sources);
  }
  if(timing)return {value:output,sources:acquired.sources,rendererCapture:acquired.rendererCapture};
  return output;
 },
 async waitForState(tabId,options,{expectedSource}={}){
  const req=validateWaitForState(options);
  return read(this,tabId,`const p=${scriptValue(req)};
${actionClockCode}
const started=now(),end=started+p.timeoutMs;
let last,original=${scriptValue(expectedSource?{url:expectedSource.url,document:expectedSource.document}:null)};
const coverage={...(p.text!==undefined&&(p.textMode??'exact')==='exact'?{textMatchSemantics:'Literal substring, case-sensitive. Use equals or rendered-equals for a whole status.'}:{}),effectiveTextMode:p.text!==undefined?p.textMode??'exact':null,selectorEngine:'playwright-locator',frame:'main',openShadowRoots:'included by Playwright CSS selectors',closedShadowRoots:'not covered',childFrames:'not covered',markerLimitPerSelector:1000,markerSample:'successive reads; not one atomic DOM snapshot'};
const identity=()=>target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
const late=(stage,sample)=>({kind:'state',state:'timeout',reason:'observation-after-deadline',
 observationTiming:{state:'received-after-deadline',stage,elapsedMs:now()-started,timeoutMs:p.timeoutMs},
 observed:last??null,...(sample?{lateObservation:sample}:{}),coverage});
while(now()<end){
 const before=await identity();
 if(now()>=end)return late('initial-identity');
 if(original&&(original.document!==before.document||original.url!==before.url))return {kind:'state',state:'source-changed',before:original,observed:before,coverage};
 original??=before;
 const marker={};
 let markerIncomplete=false,markerReason='marker-limit';
 for(const k of ['ready','empty','error','login','challenge','loading']){
  marker[k]=false;
  if(!p[k])continue;
  const loc=target.locator(p[k]),count=await loc.count();
  if(now()>=end)return late('marker-count');
  if(count>1000)markerIncomplete=true;
  for(let i=0;i<Math.min(count,1000);i++){
   if(now()>=end)return {kind:'state',state:'incomplete',reason:'marker-time-budget',observed:last,coverage};
   try{
    const sample=await loc.nth(i).evaluate(${visibleTextSource});
    if(now()>=end)return late('marker-sample');
    if(sample.visible){marker[k]=true;break;}
    if(sample.incomplete){markerIncomplete=true;markerReason='marker-visibility-incomplete';}
   }catch{
    if(now()>=end)return late('marker-sample');
    markerIncomplete=true;markerReason='marker-observation-unavailable';
   }
  }
 }
 let predicateSample,selected=false,textIncomplete=false,selectedCount=null;
 if(p.selector){
  const loc=target.locator(p.selector);
  selectedCount=await loc.count();
  if(now()>=end)return late('selector-count');
  if(p.atLeast!==undefined)selected=selectedCount>=p.atLeast;
  else if(p.count!==undefined)selected=selectedCount===p.count;
  else if(selectedCount===1){
   try{
    const result=await loc.evaluate(${visibleTextSource},{...p,source:before});
    if(now()>=end)return late('selector-sample');
    selected=result.matched===true;textIncomplete=result.incomplete;
    predicateSample={matched:result.incomplete?null:selected,complete:!result.incomplete,
     ...(result.reason?{reason:result.reason}:{}),...(p.value===undefined?{}:{propertyMatched:result.propertyMatched,
     visible:result.visible,possibleReplacement:result.possibleReplacement,...(p.valueMode?{valueMode:p.valueMode}:{})})};
    if(result.reason==='source-changed')return {kind:'state',state:'source-changed',before,observed:result,coverage};
   }catch{
    if(now()>=end)return late('selector-sample');
    selected=false;textIncomplete=true;
   }
  }
 }
 const after=await identity();
 const sample={marker,selected,selectedCount,textIncomplete,markerIncomplete,...(predicateSample?{predicate:predicateSample}:{}),...(p.text?{textMode:p.textMode??'exact',matchKind:p.textMode?.endsWith('equals')?'equality':'substring',tree:'open-shadow-slots'}:{}),...after};
 if(now()>=end)return late('final-identity',{...sample,sourceRelation:before.document===after.document&&before.url===after.url?'same-url-and-document':'source-changed'});
 last=sample;
 if(before.document!==after.document||before.url!==after.url)return {kind:'state',state:'source-changed',observed:last,before,coverage};
 if(markerIncomplete)return {kind:'state',state:'incomplete',reason:markerReason,observed:last,coverage};
 const m=marker;
 let state=m.challenge?'challenge':m.login?'login':m.error?'error':m.empty?'empty':null;
 if(!state&&p.count===undefined&&p.atLeast===undefined&&last.selectedCount>1)state='ambiguous';
 if(!state&&m.loading)state='loading';
 const dataMatch=(!p.selector||last.selected)&&(!p.expectedURL||last.url===p.expectedURL)&&(!p.ready||m.ready);
 if(!state&&dataMatch&&(p.selector||p.expectedURL||p.ready))state='ready';
 if(state&&state!=='loading')return {kind:'state',state,...(last.matchKind?{matchKind:last.matchKind,
  ...(last.matchKind==='substring'?{confirmationHint:'A substring can also occur in a negative status. Use equals or rendered-equals and require the intended transition.'}:{})}:{}),observed:last,coverage};
 const left=end-now();
 if(left>0)await pause(Math.min(p.pollMs,left));
}
return {kind:'state',state:last?.textIncomplete?'incomplete':'timeout',...(last?.textIncomplete?{reason:'visible-text-incomplete'}:{}),observed:last,coverage};`,{timeoutMs:req.timeoutMs+5000});
 },
 async actOn(tabId,options={}){
  validateAudit078('actOn',options,{direct:true});
  let {id,kind,selector:sel,target:spec,value,by,keyDelayMs,postcondition:post,postconditionMode='state',requireUnsatisfiedBaseline=false,timeoutMs=10000,postconditionTimeoutMs,stabilityMs,observeAfter,focusTarget=false,acknowledgeFocusChange=false}=options;
  if(!['state','transition'].includes(postconditionMode)||typeof requireUnsatisfiedBaseline!=='boolean')throw Error('Invalid postcondition mode or admission policy');
  if(keyDelayMs!==undefined&&(kind!=='fill'||typeof value!=='string'||!value||value.length>512||!value.isWellFormed()||/[\r\n\t]/.test(value)||!Number.isSafeInteger(keyDelayMs)||keyDelayMs<1||keyDelayMs>500||value.length*keyDelayMs>=timeoutMs))
   throw Object.assign(Error('keyDelayMs requires a short fill and sufficient timeout'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
  // Actions should not accept a negated status as a positive transition.
  if(post?.text!==undefined&&(post.textMode===undefined||post.textMode==='exact'))post={...post,textMode:'equals'};
  if(post===undefined)throw schemaFailure082([{keyword:'required',instancePath:'',params:{missingProperty:'postcondition'}}],{method:'actOn'});
  const locator=locatorSpec(spec,sel);if(!['click','fill','select','check','scroll'].includes(kind))throw new Error('Invalid action kind');if(id!==undefined&&(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,96}$/.test(id)))throw new Error('Invalid operation id');positive(timeoutMs,'timeoutMs',30000);postcondition(post);const observation=postActionCode(observeAfter);if(observeAfter?.full)this.warn?.('HIGH OUTPUT COST: expanded post-action observation selected; source bounds and coverage still apply.');
  if(stabilityMs!==undefined){
   positive(stabilityMs,'stabilityMs',30000);
   if(!post||stabilityMs>=(postconditionTimeoutMs??timeoutMs))throw Error('stabilityMs needs a postcondition and time for a second observation');
  }
  if(postconditionTimeoutMs!==undefined)positive(postconditionTimeoutMs,'postconditionTimeoutMs',30000);
  if(typeof focusTarget!=='boolean'||typeof acknowledgeFocusChange!=='boolean'||focusTarget&&!acknowledgeFocusChange)throw Error('Focus change requires explicit focusTarget and acknowledgeFocusChange');if(focusTarget)this.warn?.('FOCUS CHANGE: target will be brought to foreground for this action.');
  if(kind==='select')select057(value,by);else if(by!==undefined||(kind==='fill'?typeof value!=='string'||value.length>100000:value!==undefined))throw Error('Invalid action value');const selection=kind==='select'?select057(value,by):null;
  const guard=originalClaimGuard083(this,tabId);
  const diagnosis=await this.preflight(tabId,{selector:sel,target:spec,maxCandidates:8},guard);
  guard.check();
  const candidate=diagnosis.candidates?.[0];
  const allowTransparent=options.allowTransparentTarget===true;
  const deliberate=allowTransparent&&candidate?.providerVisible===true&&candidate.eligibility?.complete===true&&
     candidate.eligibility.transparent===true&&candidate.eligibility.hidden===false;
  const original=diagnosis.source;
  if(!diagnosis.sourceChanged&&diagnosis.count===1&&kind!=='scroll'&&candidate?.interactionHints?.flags?.includes('explicit-inert-subtree'))
   throw Object.assign(Error('The selected control is in an explicitly inert subtree'),{
    code:'ACTION_PREFLIGHT_INERT',dispatch:'not-attempted',effectUnknown:false,
    targetDiagnostic:{stage:'preflight',reason:'explicit-inert-subtree'}
   });
  if(diagnosis.sourceChanged||typeof original?.document!=='string'||typeof original.url!=='string'||diagnosis.count!==1||!candidate||(!candidate.visible&&!deliberate)||(kind!=='scroll'&&!candidate.enabled)||(kind==='fill'&&!candidate.editable)){
   const e=new Error(candidate?.eligibility?.transparent&&!allowTransparent?'Target or ancestor has zero opacity. Check the visible proxy first. Use allowTransparentTarget only for an intentional control.':
    'Action preflight did not identify one actionable control; no operation was dispatched.');e.code='ACTION_PREFLIGHT_FAILED';e.dispatch='not-attempted';e.effectUnknown=false;e.preflight=projectFailedPreflight(diagnosis);e.stage='preflight';throw e;
  }
  const observeResults=await beginCollectionObservation(this,tabId,options.observeResults,guard,original.url);
  // Only a returned receipt for this call can establish command completion.
  const receipt='DEVAIAYE_DISPATCH_'+randomUUID().replaceAll('-','');
  const operation=kind==='click'?`await chosen.click({timeout:${timeoutMs}})` :kind==='fill'?keyDelayMs?`
 // Keep one handle and sample focus, identity and the exact prefix between
 // strokes. A single type(text) would blindly continue in another field.
 let prefix='',sent=0;
 const stop=issue=>({verified:false,fieldReceipt:${scriptValue(receipt)},started:true,issue,sent});
 const intact=async()=>await sameSource()&&await field.evaluate((n,expected)=>{
  if(!n.isConnected||n.getRootNode().activeElement!==n||n.matches(':disabled,[readonly]')||n.closest('[inert]'))return false;
  for(let root=n.getRootNode();root.host;root=root.host.getRootNode())
   if(root.host.getRootNode().activeElement!==root.host)return false;
  if(n.selectionStart!=null&&(n.selectionStart!==expected.length||n.selectionEnd!==expected.length))return false;
  return (n.isContentEditable?n.innerText:n.value)===expected;
 },prefix).catch(()=>false);
 await field.focus();
 // Focus can leave during one keydown, or during beforeinput when the
 // browser inserts Unicode without any keydown. Cancel the in-flight default
 // action while the old event still belongs to this field. Never undo edits.
 const guard=await field.evaluateHandle((n,ttl)=>{
  const controller=new AbortController(),signal=controller.signal;
  let active=null,blocked=false;
  const cancel=e=>{blocked=true;if(e?.cancelable)e.preventDefault()};
  const lost=()=>{if(active&&active.eventPhase)cancel(active);blocked=true};
  n.addEventListener('blur',lost,{capture:true,signal});
  for(const name of ['keydown','keypress','beforeinput']){
   window.addEventListener(name,e=>{
    if(!e.composedPath().includes(n))return;
    active=e;
    if(blocked)cancel(e);
   },{capture:true,signal});
   window.addEventListener(name,e=>{
    if(e!==active)return;
    if(blocked||!n.isConnected||n.getRootNode().activeElement!==n||
       n.selectionStart!=null&&(n.selectionStart!==n.value.length||n.selectionEnd!==n.selectionStart))cancel(e);
    active=null;
   },{signal});
  }
  const timer=setTimeout(()=>controller.abort(),ttl+500);
  return ()=>{clearTimeout(timer);controller.abort()};
 },budget());
 try{
 for(const char of ${scriptValue(value)}){
  if(!await intact())return stop('field-focus-or-value-changed');
  if(now()+${keyDelayMs}>=deadline)return stop('field-budget-exhausted');
  await target.keyboard.type(char,{delay:${keyDelayMs}});
  prefix+=char;sent++;
 }
 if(!await intact())return stop('field-focus-or-value-changed');
 }finally{await guard.evaluate(clear=>clear()).catch(()=>{});await guard.dispose().catch(()=>{});}
`:`await field.fill(${scriptValue(value)},{timeout:budget()})`:kind==='select'?`await chosen.selectOption(${scriptValue(selection.argument)},{timeout:Math.max(1,deadline-now())})`:kind==='check'?`await chosen.check({timeout:${timeoutMs}})`:`await chosen.scrollIntoViewIfNeeded({timeout:${timeoutMs}})`;
  const beforeSubmit=formRoute(candidate.context);
  let popupResult;
  const actionCode=`async ${options.observePopups?'(target,begin)':'target'}=>{${actionClockCode}let deadline=now()+${timeoutMs};const loc=${locator};const count=await loc.count();if(count!==1)return {verified:false,preActionReceipt:${scriptValue(receipt)},targetCount:count};const p=${scriptValue(post)};
// The result region and provider checks can wait. Keep the one recipient
// across both, so a locator cannot switch to a replacement on a retry.
const ineligible=()=>({verified:false,preActionReceipt:${scriptValue(receipt)},targetIneligible:true});
const [chosen]=await loc.first().elementHandles();
if(!chosen)return ineligible();
try{
const operationStart=now();
const matches=async()=>{
 const sample=await (${observePostcondition075.toString()})(target,p,${visibleTextSource});
 sample.observedAfterMs=Math.max(0,Math.round(now()-operationStart));
 return sample;
};
const baseline=await matches();if(${requireUnsatisfiedBaseline}&&baseline.matched!==false)return {verified:false,preActionReceipt:${scriptValue(receipt)},baselineSatisfied:baseline.matched};
const original=${scriptValue(original)},sameSource=async()=>{try{const current=await readTrustedTarget();return current.document===original.document&&current.url===original.url;}catch{return false;}};
const readAfterFailure=async()=>{
 let timer;
 const attempt=async()=>{
  const before=await readTrustedTarget();
  const surface=await target.evaluate(${documentSurface.toString()});
  const after=await readTrustedTarget();
  if(before.document!==after.document||before.url!==after.url||typeof surface.document!=='string')return {state:'changed'};
  return {state:'observed',origin:new URL(after.url).origin,previousOrigin:new URL(original.url).origin,
   documentChanged:after.document!==original.document,urlChanged:after.url!==original.url,surface};
 };
 try{return await Promise.race([attempt(),new Promise(resolve=>{timer=setTimeout(()=>resolve({state:'unavailable'}),450);})]);}
 catch{return {state:'unavailable'};}finally{clearTimeout(timer);}
};
const sourceRefusal=()=>({verified:false,preActionReceipt:${scriptValue(receipt)},sourceChanged:true});
if(!await sameSource())return sourceRefusal();
if(${focusTarget}){await target.bringToFront();if(!await sameSource())return {verified:false,preActionReceipt:${scriptValue(receipt)},sourceChanged:true,focusChanged:true};}
${kind==='fill'?`const budget=()=>Math.max(1,Math.floor(deadline-now()));
const field=chosen;
 const issue=await field.evaluate(${checkFieldValueSource},{...${scriptValue({value,sequential:!!keyDelayMs})},guardProvider:${guardProviderSource}});
 if(issue||now()>=deadline||!await sameSource())return {verified:false,fieldReceipt:${scriptValue(receipt)},issue:issue??'field-admission-expired'};
`:''}
${selection?`const until=Math.min(deadline-50,now()+1000);
for(;;){
 const status=await loc.evaluate(${unambiguousOption.toString()},${scriptValue({mode:selection.mode,value,inspect:true})},{timeout:Math.max(1,deadline-now())});
 if(!await sameSource())return sourceRefusal();
 if(status===true&&now()<deadline)break;
 if(status!=='disabled'||now()>=until)return {verified:false,fieldReceipt:${scriptValue(receipt)},issue:status==='disabled'?'field-option-disabled':status?'field-admission-expired':'field-option-not-unique'};
 await pause(Math.min(50,until-now()));
}`:''}
if(!await sameSource())return sourceRefusal();
const finalTarget=await loc.evaluateAll((nodes,{chosen,url})=>{
 if(nodes.length!==1||nodes[0]!==chosen||location.href!==url||
    Object.getOwnPropertyDescriptor(Node.prototype,'ownerDocument').get.call(chosen)!==document)return null;
 ${selection?`if((${unambiguousOption.toString()})(chosen,${scriptValue({mode:selection.mode,value,inspect:true})})!==true)return null;`:''}
 return (${actionEligibility.toString()})(chosen);
},{chosen,url:original.url}).catch(()=>null);
if(!finalTarget?.complete||finalTarget.hidden||finalTarget.transparent&&!${allowTransparent}||
 (${kind!=='scroll'}&&(finalTarget.disabled||finalTarget.inert||finalTarget.ariaDisabled)))return ineligible();
try{${options.observePopups?'begin();':''}${operation};}catch(error){
 if(error?.name!=='TimeoutError')throw error;
 const log=typeof error.message==='string'?error.message.slice(0,16384):'';
 return {verified:false,afterAction:await readAfterFailure(),commandTimeoutReceipt:${scriptValue(receipt)},
  interceptionReported:/ intercepts pointer events(?:\\x1b\\[\\d+m)*(?:\\r?\\n|$)/.test(log)};
}
${kind==='fill'?`const mismatch=await field.evaluate(${checkFieldValueSource},${scriptValue({value,after:true,sequential:!!keyDelayMs})}).catch(()=>'field-detached');
 if(mismatch)return {verified:false,fieldReceipt:${scriptValue(receipt)},issue:mismatch,started:true};
`:''}
${selection?selectReceiptCode057('chosen',selection.mode,value,{requireConnected:true}):''}
${postconditionTimeoutMs===undefined?'':`deadline=now()+${postconditionTimeoutMs};`}
const check=await (${pollPostcondition.toString()})(matches,now,deadline,pause,${stabilityMs??0});
const postFailure=async reason=>({verified:false,afterAction:await readAfterFailure(),postconditionReceipt:${scriptValue(receipt)},baselineSatisfied:baseline.matched,reason,sample:check.sample,baselineReason:baseline.reason});
if(!check.matched)return postFailure(check.reason);
${selection?`if(selection.match!=='match'||!await chosen.evaluate(${unambiguousOption.toString()},${scriptValue({mode:selection.mode,value,selected:true})},{timeout:Math.max(1,Math.floor(deadline-now()))}).catch(()=>false))return postFailure('selection-changed');`:''}
${kind==='fill'?`const fieldState=await loc.evaluate((n,expected)=>({
 inputEvidence:'Value readback does not establish keyup delivery, suggestion selection or application acceptance.',
 valueRetained:(n.isContentEditable?n.innerText:n.value)===expected,
 valid:n.willValidate?n.validity.valid:null
}),${scriptValue(value)},{timeout:budget()}).catch(()=>null);
if(fieldState?.valueRetained===false||(${Boolean(keyDelayMs)}&&!fieldState))return {verified:false,fieldReceipt:${scriptValue(receipt)},started:true,issue:'field-value-reverted'};`:''}
if(${scriptValue(postconditionMode)}==='transition'&&baseline.matched!==false)return postFailure(baseline.matched===null?'baseline-unknown':'already-satisfied');
return {${selection?'selection,':kind==='fill'?'fieldState,':''}verified:true,dispatch:'completed',postcondition:'observed',outcomeEvidence:{command:'completed',ui:p.valueMode?'unverified':'observed',stabilityMs:${stabilityMs??0},serverCommit:'unverified',exactlyOnce:'unverified',automaticReplay:false},${stabilityMs?`sampledStabilityMs:${stabilityMs},`:''}verificationMode:${scriptValue(postconditionMode)},baselineSatisfied:baseline.matched,baselineObservation:baseline,observedTransition:baseline.matched===null?null:baseline.matched===false,verificationScope:{command:'completed',predicate:'observed-at-check',...(p.valueMode?{valueMode:p.valueMode,visible:check.sample?.visible,propertyMatched:check.sample?.propertyMatched,renderedState:'unverified'}:{}),effectiveTextMode:p.textMode??null,${post.text!==undefined&&(post.textMode??'exact')==='exact'?"textMatch:'substring-preserving-whitespace',advice:'For the entire state use equals or rendered-equals. A negative phrase can contain the desired word.',":''}${kind==='fill'?"inputScope:'Value only. Verify popup opening and committed selection separately before any keyboard input.',":''}mode:${scriptValue(postconditionMode)},transition:baseline.matched===false?'observed':baseline.matched===true?'not-observed-already-satisfied':'unknown',causality:'not-established'},causality:'not-established',coverage:{selectorEngine:'playwright-locator',frame:'main',openShadowRoots:'included by Playwright CSS selectors',closedShadowRoots:'not covered',childFrames:'not covered'},observation:${observation}};
}finally{await chosen.dispose().catch(()=>{});}}`;
  const code=popupCommand(actionCode,options.observePopups,guard,tabId);
  const transport=options.observePopups?{timeoutMs:Math.max(30000,timeoutMs+(postconditionTimeoutMs??0)+(options.observePopups.windowMs??300)+6500)}:postconditionTimeoutMs===undefined&&timeoutMs<=25000?{}:{timeoutMs:Math.max(30000,timeoutMs+(postconditionTimeoutMs??0)+5000)};
  try{const action=await this.effect(tabId,{...(id===undefined?{}:{id}),summary:`${kind} on selected control`,code,...(kind==='fill'?{sensitiveCode:true}:{}),...transport},guard,{effectDocument:original.document,url:original.url},{checkActionResult:result=>{
    if(options.observePopups)popupResult=projectActionTabs(result?.actionTabs);
    if(result?.fieldReceipt===receipt){
     const sent=result.started===true;
     throw Object.assign(Error(sent?'The entered value was not confirmed. Read the field again before more input.':result.issue==='field-provider-name-collision'?'The form shadows a browser member. If suitable, explicitly choose native-dom in fillForm for this text field. Verify the result.':'Input refused before writing. Check value, type, editability and initial content.'),{
      code:sent?'ACTION_FIELD_UNCONFIRMED':'ACTION_FIELD_BLOCKED',dispatch:sent?'attempted-effect-unknown':'not-attempted',effectUnknown:sent,
      targetDiagnostic:{...(Number.isSafeInteger(result.sent)?{sentCodePoints:result.sent}:{}),stage:sent?'field-readback':'field-preflight',reason:/^field-[a-z-]{1,36}$/.test(result.issue)?result.issue:'unavailable'}});
    }
    checkPostconditionResult(result,receipt,postconditionMode);
    if(result?.commandTimeoutReceipt===receipt)throw Object.assign(Error('Provider action timed out before it supplied a completion receipt.'),{
     code:'ACTION_COMMAND_TIMEOUT',tabId,afterAction:outcomeSurface(result.afterAction),effectUnknown:true,dispatch:'attempted-effect-unknown',
     diagnostic:{kind:'action-command',phase:'browser-command',reason:result.interceptionReported===true?'pointer-interception-reported':'provider-timeout',
      ...(candidate.centerHit===false?{preflightCenterHit:false}:{}),
      next:'Read the original tab and verify the intended change. Inspect a fresh locator and possible overlay before issuing more input.'}
    });
    if(result?.preActionReceipt!==receipt)return;
    if(result.sourceChanged)throw Object.assign(Error(result.focusChanged?'Focus changed before the target source changed. Inspect the current document.':'Target source changed before control dispatch'),{
     code:'ACTION_PREFLIGHT_SOURCE_CHANGED',...(result.focusChanged?{}:{dispatch:'not-attempted',effectUnknown:false})
    });
    if(result.targetIneligible)throw Object.assign(Error('Interaction eligibility changed after preflight. Inspect the current target before acting.'),{
     code:'ACTION_TARGET_CHANGED',dispatch:'not-attempted',effectUnknown:false,targetDiagnostic:{stage:'target-before-action',reason:'eligibility-not-observed'}});
    if(Number.isSafeInteger(result.targetCount)&&result.targetCount>=0&&result.targetCount!==1){
     throw Object.assign(Error('Action target changed after preflight. No control action or focus change was dispatched.'),{code:'ACTION_TARGET_CHANGED',dispatch:'not-attempted',effectUnknown:false,targetDiagnostic:{stage:'target-before-action',count:result.targetCount}});
    }
    if(!requireUnsatisfiedBaseline)return;
    const reason=result.baselineSatisfied===true?'already-satisfied':'baseline-unknown';
    throw Object.assign(Error('Action skipped because baseline was '+reason),{code:'ACTION_BASELINE_GATE',dispatch:'not-attempted',effectUnknown:false,postconditionCheck:{reason,baselineSatisfied:result.baselineSatisfied,mode:postconditionMode}});
   }});
   if(popupResult)action.actionTabs=popupResult;
   if(beforeSubmit)action.formSubmission=beforeSubmit;
   if(observeResults)action.resultsObservation=await observeResults();
   return action;
  }catch(e){
   if(popupResult)e.actionTabs=popupResult;
   if(beforeSubmit)e.formSubmission=beforeSubmit;
   if(observeResults&&((e?.stage==='application-verification'&&e.dispatch==='completed')||e?.code==='ACTION_COMMAND_TIMEOUT'))
    e.resultsObservation=(await observeResults()).summary;
   else if(observeResults&&e?.effectUnknown===true)
    e.resultsObservation=(await observeResults({unconfirmed:true})).summary;
   if(e?.stage==='application-verification'||e?.code==='ACTION_COMMAND_TIMEOUT')e.preflight=projectFailedPreflight(diagnosis);
   if(e?.stage==='application-verification'&&e.dispatch==='completed'&&e.effectUnknown===false&&e.postconditionCheck){
    if(post.text!==undefined)e.postconditionCheck.effectiveTextMode=post.textMode;
    if(kind==='fill'&&keyDelayMs&&/[^\x20-\x7e]/u.test(value)){
     e.postconditionCheck.inputCaveat='key-events-unverified';
     e.message+=' The field value and application response are separate. Check both before retrying. Non-ASCII text may arrive without matching key events.';
    }
    const {reason,baselineSatisfied}=e.postconditionCheck;
    e.tabId=tabId;
    const popup=candidate.interactionHints?.popupHints;
    if(kind==='click'&&baselineSatisfied===false&&post.selector&&post.url===undefined&&post.value===undefined
       &&(post.count===undefined||post.count>0)&&(!post.attribute||post.attribute.name==='aria-expanded'&&post.attribute.value==='true')
       &&['selector-not-found','not-visible','text-not-matched','attribute-not-matched','count-mismatch'].includes(reason)
       &&(popup?.inlineHoverHandler===true||popup?.menuControl===true)){
     e.actionFollowup=popup.inlineHoverHandler===true?'inline-hover-handler':'menu-control';
     e.actionRecovery=actionRecovery076(e);
    }else{
     e.actionFollowup='same-tab-read';
     e.actionRecovery=actionRecovery076(e);
    }
   }else if(e?.effectUnknown===true){
    e.tabId=tabId;e.actionFollowup='same-tab-read';
   }
   throw e;
  }
 },
 async scrollPage(tabId,{id,selector:sel,deltaX=0,deltaY=0,postcondition:post,rowWitness,timeoutMs=10000}={}){
  if(id!==undefined&&(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,96}$/.test(id)))throw Error('Invalid operation id');
  if(sel!==undefined)selector(sel);for(const delta of [deltaX,deltaY])if(!Number.isSafeInteger(delta)||Math.abs(delta)>100000)throw Error('Invalid scroll delta');
  if(deltaX===0&&deltaY===0)throw Error('A nonzero scroll delta is required');positive(timeoutMs,'timeoutMs',30000);if(post!==undefined)postcondition(post);
  if(rowWitness!==undefined){
   if(!rowWitness||Object.keys(rowWitness).some(k=>!['selector','keyAttribute'].includes(k))||typeof rowWitness.selector!=='string'||typeof rowWitness.keyAttribute!=='string'||! /^(?:id|aria-rowindex|data-[a-zA-Z0-9_-]{1,64})$/.test(rowWitness.keyAttribute))throw Error('Invalid row witness');
   selector(rowWitness.selector,'row witness selector');
  }
  const receipt='DEVAIAYE_SCROLL_'+randomUUID().replaceAll('-','');
  const code=`async target=>{${actionClockCode}
   const p=${scriptValue(post??null)},witness=${scriptValue(rowWitness??null)},selector=${scriptValue(sel??null)},deadline=now()+${timeoutMs},receipt=${scriptValue(receipt)};
   const refuse=(reason,count)=>({verified:false,preScrollReceipt:receipt,reason,count});
   const move=(element,args)=> (${scrollWithinPage.toString()})(element,args,(${scrollRowSample.toString()}));
   let element;
   try{
    if(selector!==null){const loc=target.locator(selector),count=await loc.count();if(count!==1)return refuse(count===0?'container-not-found':'container-ambiguous',count);
     const remaining=Math.floor(deadline-now());if(remaining<=0)return refuse('deadline-before-scroll');
     element=await loc.elementHandle({timeout:Math.max(1,Math.min(1000,remaining))});if(!element)return refuse('container-gone');}
    const waitMs=()=>Math.max(1,Math.min(250,Math.floor(deadline-now())));
    const args={witness,deltaX:${deltaX},deltaY:${deltaY},viewport:!element,waitMs:waitMs(),remainingMs:Math.max(0,deadline-now())};
    const moved=element?await element.evaluate(move,args):await target.evaluate(args=>(${scrollWithinPage.toString()})(null,args,(${scrollRowSample.toString()})),args);
    if(moved.refused)return refuse(moved.refused);
    const {geometry,rows}=moved;geometry.moved=geometry.before.x!==geometry.after.x||geometry.before.y!==geometry.after.y;
    const base={verified:true,dispatch:'completed',applicationPostcondition:'not-checked',method:'DOM scrollBy',geometry,
     scrollEffect:{offset:geometry.moved?'changed':'unchanged',rows:witness?'unverified':'not-requested',meaning:'A completed scroll command does not establish that the application changed its rendered rows.'}};
    const check=p?await (${pollPostcondition.toString()})(()=> (${observePostcondition075.toString()})(target,p,${visibleTextSource}),now,deadline,pause):null;
    if(witness){
     let latest=null,observedChange=false,afterStopReason=null,afterIntersectionRetries=0,emptySamples=0;
     if(rows.state==='observed'&&now()<deadline)try{do{
      const request={witness,waitMs:waitMs()};
      const sample=element?await element.evaluate((root,{witness,waitMs})=>(${scrollRowSample.toString()})(root,witness,waitMs),request):await target.evaluate(({witness,waitMs})=>(${scrollRowSample.toString()})(document.scrollingElement,witness,waitMs),request);
      if(sample.document!==rows.document||sample.url!==rows.url||sample.state==='source-changed'){latest=sample;break;}
      if(sample.coverage?.reason==='intersection-timeout'){
       if(latest?.state==='observed'){afterStopReason='later-intersection-timeout';break;}
       latest=sample;
       if(!afterIntersectionRetries&&now()<deadline){afterIntersectionRetries=1;continue;}
       break;
      }
      if(now()>=deadline&&sample.state==='observed'){afterStopReason='probe-outside-budget';break;}
      latest=sample;
      if(latest.state!=='observed')break;
      if(rows.keys.length&&!latest.keys.length){afterStopReason='empty-post-scroll-sample';emptySamples++;}
      else if(afterStopReason==='empty-post-scroll-sample')afterStopReason=null;
      if(latest.keys.some(key=>!rows.keys.includes(key))){observedChange=true;break;}
      if(!geometry.moved)break;
      const remaining=deadline-now();if(remaining<=0)break;await pause(Math.min(100,remaining));
     }while(now()<deadline);}catch{}
     const comparable=latest?.state==='observed'&&latest.document===rows.document&&latest.url===rows.url;
     const complete=comparable&&rows.coverage?.complete&&latest.coverage?.complete;
     const same=comparable&&JSON.stringify(latest.keys)===JSON.stringify(rows.keys);
     base.rowProgress={state:observedChange?(complete?'keys-changed':'partial-samples-differ'):same&&rows.keys.length?(complete?'keys-unchanged-at-sample':'partial-samples-agree'):'unverified',
      movement:geometry.moved?'observed':'not-observed',
      newKeys:comparable?latest.keys.filter(key=>!rows.keys.includes(key)):null,
      before:rows.state==='observed'||rows.keys.length?rows.keys:null,after:comparable?latest.keys:null,
      coverage:{complete:!!complete,before:rows.coverage??null,after:latest?.coverage??null,
       ...(moved.beforeIntersectionRetries?{beforeIntersectionRetries:moved.beforeIntersectionRetries}:{}),
       ...(afterIntersectionRetries?{afterIntersectionRetries}:{}),...(emptySamples?{emptySamples}:{}),...(afterStopReason?{afterStopReason}:{})},
      ...(geometry.moved&&!observedChange&&latest?.state!=='source-changed'?{nextStep:{method:'browser.readPage',reuseClaim:true,
       reason:'The scroll offset changed. The virtual row keys have not been verified to change at this sample. Read the original container again before repeating the scroll.'}}:{}),
      scope:'CSS-visible row keys with positive viewport intersection after ancestor clipping. Occlusion, dataset completeness and causality remain unverified.'};
     base.scrollEffect.rows=base.rowProgress.state;
    }
    if(!p)return base;
    if(check.matched)return {...base,applicationPostcondition:'observed',causality:'not-established',coverage:{frame:'main',openShadowRoots:'included by Playwright CSS selectors',closedShadowRoots:'not covered',childFrames:'not covered'}};
    return {...base,verified:false,postconditionReceipt:receipt,baselineSatisfied:null,reason:check.reason,sample:check.sample};
   }finally{if(element)await element.dispose().catch(()=>{});}}`;
  try{return await this.effect(tabId,{...(id===undefined?{}:{id}),summary:'Scroll selected container or viewport',code,...(!post&&!rowWitness?{}:{timeoutMs:Math.max(30000,timeoutMs+5000)})},undefined,undefined,{checkActionResult:result=>{
   if(result?.preScrollReceipt===receipt&&['container-not-found','container-ambiguous','no-layout-box','invalid-selector','deadline-before-scroll','container-gone','source-changed'].includes(result.reason))throw Object.assign(Error('Scroll was not dispatched: '+result.reason+'. Use findScrollContainers078 to inspect the current scope.'),{code:'SCROLL_PRECONDITION_FAILED',dispatch:'not-attempted',effectUnknown:false,targetDiagnostic:{stage:'target-before-action',reason:result.reason,count:result.count}});
   checkPostconditionResult(result,receipt,'state');
  }});}
  catch(e){if(e?.stage==='application-verification')e.tabId=tabId;else if(e?.effectUnknown===true){e.tabId=tabId;e.actionFollowup='same-tab-read';}throw e;}
 },
 async tabRoles(){
  const info=await this.info();const ids=Array.isArray(info.tabIds)?info.tabIds:[];const tabs=ids.map(tabId=>{const lease=this.leases.get(tabId);const role=tabId===info.welcomeId?'connection':lease?.owned?'owned':lease?'borrowed':'user';return {tabId,role,cleanup:role==='owned'?'closeOwned or release':role==='borrowed'?'release':role==='connection'?'detach session':'leave unchanged'};});return {kind:'tab-roles',connectionDocument:info.connectionDocument,tabs,coverage:'Tabs in current connection; other browser tabs not enumerated.'};
 }
};

const point075={type:'object',additionalProperties:false,required:['x','y'],properties:{x:{type:'number',minimum:-10000000,maximum:10000000},y:{type:'number',minimum:-10000000,maximum:10000000}}};
workflowSchemas.pointerGesture={type:'object',additionalProperties:false,required:['kind','points'],properties:{id:{type:'string',pattern:'^[A-Za-z0-9_-]{1,96}$'},kind:{enum:['move','click','drag']},points:{type:'array',minItems:1,maxItems:128,items:point075},coordinateSystem:{enum:['viewport','document']},button:{enum:['left','right','middle']},durationMs:{type:'integer',minimum:0,maximum:10000},steps:{type:'integer',minimum:1,maximum:1000},hitSelector:{type:'string',minLength:1,maxLength:4096},planOnly:{type:'boolean'},executionTimeoutMs:{type:'integer',minimum:1,maximum:120000},visualInput:visualInput084Schema,orderCheck:orderCheckSchema,postcondition:workflowSchemas.scrollPage.properties.postcondition}};
workflowMethods.pointerGesture=async function(tabId,o={}){
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!Object.hasOwn(workflowSchemas.pointerGesture.properties,k)))throw Error('Invalid pointer gesture');
 const {id,kind,points,coordinateSystem='viewport',button='left',durationMs=0,steps=1,hitSelector,planOnly=false,executionTimeoutMs=10000,postcondition:post,orderCheck}=o;
 validateOrderCheck(kind,orderCheck);
 if(id!==undefined&&(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,96}$/.test(id))||!['move','click','drag'].includes(kind)||!['viewport','document'].includes(coordinateSystem)||!['left','right','middle'].includes(button)||!Number.isSafeInteger(durationMs)||durationMs<0||durationMs>10000||!Number.isSafeInteger(steps)||steps<1||steps>1000||!Array.isArray(points)||!points.length||points.length>128||kind==='drag'&&points.length<2||kind==='click'&&points.length!==1)throw Error('Invalid pointer shape or timing');
 for(const p of points)if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['x','y'].includes(k))||![p.x,p.y].every(x=>Number.isFinite(x)&&Math.abs(x)<=10000000))throw Error('Finite bounded CSS coordinates required');
 if(typeof planOnly!=='boolean'||!Number.isSafeInteger(executionTimeoutMs)||executionTimeoutMs<1||executionTimeoutMs>120000)throw Error('Invalid pointer execution deadline or planOnly');
 const visualInput=o.visualInput;
 const mapped=visualInput===undefined?points:mapVisualInput084(visualInput,tabId,points);
 if(visualInput!==undefined&&coordinateSystem!=='viewport')throw Error('Visual input uses screenshot pixels mapped to viewport CSS coordinates.');
 if(hitSelector!==undefined)selector(hitSelector,'hitSelector');if(post!==undefined)postcondition(post);
 const moveCount=1+(points.length-1)*steps,buttonCount=kind==='move'?0:1,dispatchEstimate={move:moveCount,down:buttonCount,up:buttonCount,total:moveCount+buttonCount*2};
 const beforeDown=(visualInput!==undefined||orderCheck)&&buttonCount?1:0,geometryReads=1+moveCount+beforeDown;
 const hitReads=hitSelector===undefined?0:orderCheck?2:1,hitCalls=hitReads*2,postIdentityReads=post===undefined?0:2,postLocatorCounts=post?.selector===undefined?0:1,postLocatorEvaluations=post?.selector!==undefined&&post.count===undefined&&post.atLeast===undefined?1:0;
 const orderReads=orderCheck?3:0;
 const rpcEstimate={...(orderCheck?{orderCheck:{initial:1,beforePress:1,after:1,total:orderReads}}:{}),nativeInput:dispatchEstimate,identityAndGeometry:{initial:1,beforeEachMove:moveCount,...(beforeDown?{beforeButtonDown:beforeDown}:{}),total:geometryReads},locatorHit:{count:hitReads,evaluate:hitReads,total:hitCalls},postcondition:{identity:postIdentityReads,locatorCount:postLocatorCounts,locatorEvaluate:postLocatorEvaluations,total:postIdentityReads+postLocatorCounts+postLocatorEvaluations},totalMinimum:dispatchEstimate.total+orderReads+geometryReads+hitCalls+postIdentityReads+postLocatorCounts+postLocatorEvaluations,
  basis:'Lower-bound explicit remote Playwright calls for a complete successful path and one matching postcondition observation; failed/partial paths may exit earlier. Provider internals can add calls.',scope:'Serialized gesture body; input deadline is checked between commands. The outer CLI/effect identity, source and journal preparation are excluded. This counts remote operations, not host CLI invocations.'};
 const requestedDelayMs=points.length>1?durationMs:0,warnings=moveCount>1000?[{code:'HIGH_OVERHEAD',message:'HIGH OVERHEAD: explicit path plans '+moveCount+' native move commands plus button commands. Dispatch latency is unknown; execution deadline may stop a partial path.'}]:[];
 warnings.push(requestedDelayMs>=executionTimeoutMs?{code:'POINTER_BUDGET_MAY_BE_INSUFFICIENT',message:'Requested path pacing alone meets or exceeds the execution deadline, before '+rpcEstimate.totalMinimum+' planned remote calls. Choose timing/deadline deliberately; partial input may occur.'}:{code:'POINTER_BUDGET_UNVERIFIED',message:'Deadline headroom is unknown for at least '+rpcEstimate.totalMinimum+' planned serial remote calls; even a short path can exceed the budget. Inspect applicable connection timing or deliberately choose a suitable deadline/path.'});
 const plan={kind:'pointer-gesture-plan',planOnly:true,visualInputRequested:visualInput!==undefined,requestedKind:kind,coordinateSystem,pointCount:points.length,interpolationSteps:steps,requestedDurationMs:durationMs,executionTimeoutMs,warnings,dispatchEstimate,rpcEstimate,latencyEstimate:null,
  latencyEvidence:{state:'unknown',perRoundTripMs:null,estimatedExecutionMs:null,reason:'No applicable recent same-connection measurement of these individual remote operations is available to this planner. Host CLI elapsed means are not per-RPC measurements.'},
  budgetAssessment:{state:requestedDelayMs>=executionTimeoutMs?'requested-pacing-at-or-over-deadline':'unknown',potentiallyInsufficient:true,requestedDelayMs,nominalRemainingForRemoteCallsMs:Math.max(0,executionTimeoutMs-requestedDelayMs),meaning:'Requested pacing is nominal, not measured elapsed time. Unknown remote latency prevents a sufficient-budget claim; no deadline or interpolation is changed.'},
  nextSteps:[...(kind==='drag'&&!orderCheck?['For a sortable list, verify the full order with orderCheck or an independent read. A single destination match can hide a lost item.']:[]),'Use existing applicable same-connection remote-operation timing if available; no calibration or provider call was made by this plan.','Choose executionTimeoutMs or an intentionally different steps/path according to the task; fidelity is never reduced automatically.','After partial or unknown input, observe actual application/input state before deliberately issuing another gesture.'],
  meaning:'Read-only arithmetic plan; no page, geometry, actionability, dispatch latency or application completion observed. Deadline guards between native input commands; an in-flight command and release can finish later.'};
 if(planOnly)return plan;
 for(const warning of warnings)process.emitWarning(warning.message,{code:warning.code});
 const receipt='DEVAIAYE_POINTER_'+randomUUID().replaceAll('-',''),progressReceipt=receipt+'_PROGRESS_',q={kind,points:mapped,visualInput,coordinateSystem,button,durationMs,steps,hitSelector,post,orderCheck,executionTimeoutMs,warnings};
 const orderReader=orderCheck?`(args=> (${sampleOrder.toString()})(args,${visibleTextSource}))`:'null';
 const code=`async target=>{const q=${scriptValue(q)},started=Date.now(),deadline=started+q.executionTimeoutMs;const progress={attempted:{move:0,down:0,up:0},completed:{move:0,down:0,up:0},release:'not-needed',stopReason:null,executionTimeoutMs:q.executionTimeoutMs,warnings:q.warnings};let pressed=false;const guard=()=>{if(Date.now()>=deadline){progress.stopReason='execution-deadline';throw Error('Pointer execution deadline reached; reconcile partial effects');}};try{guard();const before=await target.evaluate(visual=>({document:String(performance.timeOrigin),url:location.href,visual:visual?(${visualGeometry084.toString()})():null,width:innerWidth,height:innerHeight,scrollX,scrollY,visibility:typeof document==='object'?document.visibilityState:null}),Boolean(q.visualInput));if(q.visualInput&&(before.document!==q.visualInput.document||before.url!==q.visualInput.url||Object.keys(q.visualInput.geometry).some(k=>before.visual[k]!==q.visualInput.geometry[k]))){progress.stopReason='visual-input-changed';throw Error('Capture geometry or document changed; take a fresh screenshot before input.');}const points=q.points.map(p=>({x:p.x-(q.coordinateSystem==='document'?before.scrollX:0),y:p.y-(q.coordinateSystem==='document'?before.scrollY:0)}));if(points.some(p=>p.x<0||p.y<0||p.x>=before.width||p.y>=before.height))throw Error('Pointer path is outside the current main-frame viewport; no pointer input dispatched');
const checkHit=async beforePress=>{
 if(!q.hitSelector)return;
 try{
  guard();
  const loc=target.locator(q.hitSelector),count=await loc.count();
  if(count!==1)throw Error('Selected initial pointer hit must be unique; no pointer input dispatched');
  const hit=await loc.evaluate((el,p)=>(${pointerHitRuntime082.toString()})(el,p.x,p.y),points[0]);
  if(hit.centerHit!==true)throw Error('Selected initial pointer hit was not observed; no pointer input dispatched');
 }catch(e){
  if(!beforePress||progress.stopReason)throw e;
  progress.stopReason='hit-before-press';
  throw Error('The selected pointer hit could not be confirmed after moving. No button press was sent.');
 }
};
if(q.hitSelector)await checkHit(false);
const checkOrder=async phase=>{
 if(!q.orderCheck)return;
 guard();
 const rows=progress.orderCheck??={};
 const isFinal=phase==='after';
 let sample;
 try{
  sample=await target.evaluate(${orderReader},{selector:q.orderCheck.selector,expected:isFinal?q.orderCheck.after:q.orderCheck.before,documentId:before.document,url:before.url});
 }catch{sample={matched:null,reason:'read-unavailable'};}
 rows[phase]=sample;
 if(sample?.matched!==true){
  progress.stopReason=isFinal?'order-not-observed':'order-before-input';
  if(isFinal)throw Error(${scriptValue(receipt)});
  throw Error('Expected item order was not established before the drag. No button press was sent.');
 }
 guard();
};
const checkGeometry=async()=>{guard();const current=await target.evaluate(visual=>({document:String(performance.timeOrigin),url:location.href,visual:visual?(${visualGeometry084.toString()})():null,width:innerWidth,height:innerHeight,scrollX,scrollY,visibility:typeof document==='object'?document.visibilityState:null}),Boolean(q.visualInput));guard();if(Object.keys(before).some(k=>k==='visual'?JSON.stringify(current.visual)!==JSON.stringify(before.visual):current[k]!==before[k])){progress.stopReason='geometry-changed';throw Error('Document or viewport geometry changed during pointer input; reconcile effects');}};const move=async p=>{await checkGeometry();progress.attempted.move++;await target.mouse.move(p.x,p.y,{steps:1});progress.completed.move++;};
try{if(q.orderCheck)await checkOrder('initial');await move(points[0]);if(q.kind==='drag'||q.kind==='click'){if(q.orderCheck){
 await checkOrder('beforePress');
 if(q.hitSelector)await checkHit(true);
}
if(q.visualInput||q.orderCheck)await checkGeometry();guard();pressed=true;progress.attempted.down++;await target.mouse.down({button:q.button});progress.completed.down++;}for(let i=1;i<points.length;i++)for(let step=1;step<=q.steps;step++){guard();if(q.durationMs){await new Promise(r=>setTimeout(r,Math.min(q.durationMs/((points.length-1)*q.steps),Math.max(0,deadline-Date.now()))));guard();}const t=step/q.steps;await move({x:points[i-1].x+(points[i].x-points[i-1].x)*t,y:points[i-1].y+(points[i].y-points[i-1].y)*t});}}finally{if(pressed){progress.attempted.up++;try{await target.mouse.up({button:q.button});progress.completed.up++;progress.release='acknowledged';}catch{progress.release='unknown';progress.stopReason='release-unknown';throw Error('Pointer release outcome unknown; reconcile input state before another gesture');}}}
guard();const observed=q.post?await (${observePostcondition075.toString()})(target,q.post,${post?visibleTextSource:'null'}):null;
if(q.orderCheck)await checkOrder('after');
if(observed&&observed.matched!==true)throw Error(${scriptValue(receipt)});progress.elapsedMs=Date.now()-started;return {verified:true,kind:'pointer-gesture',requestedKind:q.kind,inputEnvironment:{visibilityState:before.visibility,meaning:'Observed page visibility, not physical window focus; input delivery is not application completion'},dispatch:'command-completed',visualInputChecked:Boolean(q.visualInput),applicationPostcondition:observed||q.orderCheck?'observed':'not-checked',postconditionObservation:observed,...(q.kind==='drag'?{orderVerification:q.orderCheck?'observed':'not-checked'}:{}),coordinateSystem:'main-frame viewport CSS pixels',requestedCoordinateSystem:q.coordinateSystem,pointCount:points.length,interpolationSteps:q.steps,requestedDurationMs:q.durationMs,release:progress.release,pointerProgress:progress,warnings:q.warnings,causality:'not-established',coverage:(q.orderCheck?'Same-document rendered labels in DOM order before moving, before pressing and after release. Optional hit checked again before pressing. Samples do not establish persistent storage or causality. ':'')+'Explicit main-frame path; deadline checked between actual native moves, not inside an in-flight command; release can finish after deadline. No automatic coordinate search, frame projection or application success inference.'};}catch(e){progress.elapsedMs=Date.now()-started;throw Error(String(e.message)+' '+${scriptValue(progressReceipt)}+encodeURIComponent(JSON.stringify(progress))+'_END');}}`;
 try{return await this.effect(tabId,{...(id===undefined?{}:{id}),summary:'Explicit '+kind+' pointer path',code,timeoutMs:executionTimeoutMs+5000});}
 catch(e){if(typeof e?.message==='string'){const start=e.message.indexOf(progressReceipt),end=start<0?-1:e.message.indexOf('_END',start);if(start>=0&&end>=0){try{const progress=JSON.parse(decodeURIComponent(e.message.slice(start+progressReceipt.length,end)));e.pointerProgress=progress;e.release=progress.release;if(progress.stopReason==='hit-before-press')e.code='POINTER_HIT_CHANGED';if(progress.stopReason==='order-before-input')e.code='POINTER_ORDER_PRECONDITION_FAILED';if(progress.stopReason==='visual-input-changed')e.code='VISUAL_INPUT_CHANGED';const attempted=Object.values(progress.attempted).reduce((a,b)=>a+b,0),completed=Object.values(progress.completed).reduce((a,b)=>a+b,0);e.dispatch=attempted===0?'not-attempted':completed>0?'partial':'attempted';e.effectUnknown=attempted>0;e.message=e.message.slice(0,start)+e.message.slice(end+4);}catch{}}if(e.message.includes(receipt)){e.dispatch='completed';e.applicationVerification='not-observed';if(e.code)e.causeCode=e.code;e.code='ACTION_POSTCONDITION_NOT_OBSERVED';e.stage='application-verification';e.message=e.message.replaceAll(receipt,'Pointer input completed; selected application condition was false or unknown');}}throw e;}
};

// One contract for the public validator, catalog and embedded workflow.
workflowSchemas.actOn=audit078Schemas.actOn;
