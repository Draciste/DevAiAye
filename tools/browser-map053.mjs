import {waitForReadInterval} from './read-contract.mjs';
import {scriptValue} from './script-data.mjs';
import {validateMapTransition,permitsMapURL,map054GuardRuntime,mapTransitionSchema} from './map054-transition.mjs';
// Explicit DOM observations composed with the existing journalled routine action.
import {routineSchemas} from './browser-routine.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
const fields=['provider','mode','center','scene','zoom','fov','heading','pitch','layer','requestedPeriod','captureDate','daylight','readiness','viewport','minimap'];
const actionFields={selectLayer:['layer'],enterPanorama:['mode','scene'],panoramaStep:['scene','center'],rotateView:['heading','pitch'],zoomView:['zoom','fov'],panMap:['center'],selectCapturePeriod:['requestedPeriod'],setDaylight:['daylight'],returnToMap:['mode']};
const str=v=>typeof v==='string'&&v.length>0&&withinCodePoints(v,1024);
function validate(q){
 if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).some(k=>!['fields','detail','tiles'].includes(k)))throw Error('Invalid map observation options');
 if(q.detail!==undefined&&!['small','full'].includes(q.detail))throw Error('Invalid detail');
 if(!q.fields||typeof q.fields!=='object'||Array.isArray(q.fields)||Object.keys(q.fields).length>fields.length)throw Error('Explicit field selectors required');
 for(const [name,s] of Object.entries(q.fields)){if(!fields.includes(name)||!s||typeof s!=='object'||Array.isArray(s)||Object.keys(s).some(k=>!['selector','read','attribute'].includes(k))||!str(s.selector)||!['text','dom-text','value','checked','attribute','box'].includes(s.read)||s.read==='attribute'&&!str(s.attribute)||s.read!=='attribute'&&s.attribute!==undefined)throw Error('Invalid map field '+name);}
 const tiles=q.tiles;
 if(tiles!==undefined&&(!tiles||typeof tiles!=='object'||Array.isArray(tiles)||Object.keys(tiles).some(k=>!['viewport','selector','maxTiles'].includes(k))||
   !str(tiles.viewport)||!str(tiles.selector)||tiles.maxTiles!==undefined&&(!Number.isInteger(tiles.maxTiles)||tiles.maxTiles<1||tiles.maxTiles>512)))throw Error('Invalid map tile scope');
}
// Runs in the observed document. The legacy selection criterion is layout-based,
// not optical visibility; preserve its behavior and expose its limits explicitly.
export function map053Runtime(q){
 const out={};for(const [name,s] of Object.entries(q.fields)){let nodes;try{nodes=Array.from(document.querySelectorAll(s.selector));}catch{out[name]={status:'unknown',reason:'invalid-selector'};continue;}
  const visible=nodes.filter(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.display!=='none'&&c.visibility==='visible';});
  if(visible.length!==1){out[name]={status:'unknown',reason:visible.length?'ambiguous-visible-elements':'no-visible-element',matches:visible.length};continue;}
  const e=visible[0],r=e.getBoundingClientRect();let value=s.read==='text'?(e.innerText??(e.children.length===0?e.textContent:undefined)):s.read==='dom-text'?e.textContent:s.read==='value'?e.value:s.read==='checked'?e.checked:s.read==='attribute'?e.getAttribute(s.attribute):{x:r.x,y:r.y,width:r.width,height:r.height};
  if(typeof value==='string'){value=value.trim();if(value.length>2048){out[name]={status:'unknown',reason:'value-too-long'};continue;}}
  if(value===undefined||value===null){out[name]={status:'unknown',reason:'value-unavailable'};continue;}
  out[name]={status:'observed',value,source:{kind:'visible-dom',visibility:{criterion:'nonzero layout box; own computed display != none and visibility == visible',opacity:'not-used-as-filter',occlusion:'not-checked',renderedPixels:'not-established'},selector:s.selector,read:s.read,...(s.attribute?{attribute:s.attribute}:{})}};
 }return out;
}
function mapTileSample({viewport,selector,maxTiles=128}){
 try{
  const views=document.querySelectorAll(viewport);
  if(views.length!==1)return {state:'viewport-unresolved',matches:views.length,
   ...(views.length===0&&document.querySelector('iframe,frame')?{nextStep:{method:'browser.frameSummary',options:{includeReadTargets:true}}}:{})};
  const panel=views[0],view=panel.getBoundingClientRect();
  if(view.width<=0||view.height<=0)return {state:'viewport-unresolved',matches:1};
  const nodes=panel.querySelectorAll(selector),counts={loaded:0,pending:0,failed:0,missingSource:0,nonImage:0,outside:0};
  const left=Math.max(0,view.left),top=Math.max(0,view.top),right=Math.min(innerWidth,view.right),bottom=Math.min(innerHeight,view.bottom);
  for(let i=0;i<Math.min(nodes.length,maxTiles);i++){
   const node=nodes[i],box=node.getBoundingClientRect();
   if(right<=left||bottom<=top||box.width<=0||box.height<=0||box.right<=left||box.bottom<=top||box.left>=right||box.top>=bottom){counts.outside++;continue;}
   if(node.localName!=='img'){counts.nonImage++;continue;}
   if(node.complete&&node.naturalWidth>0)counts.loaded++;
   else if(!node.currentSrc&&!node.getAttribute('src')&&!node.getAttribute('srcset'))counts.missingSource++;
   else if(!node.complete)counts.pending++;
   else counts.failed++;
  }
  return {state:'sampled',matched:nodes.length,examined:Math.min(nodes.length,maxTiles),complete:nodes.length<=maxTiles,
   selectionScanComplete:nodes.length<=maxTiles,viewportState:right<=left||bottom<=top?'outside-browser-viewport':nodes.length===0?'empty-selection':'intersecting-viewport',counts,
   tileLoadState:nodes.length>maxTiles?'partial-selection':counts.pending?'pending':counts.failed||counts.missingSource?'resource-issues':
    counts.loaded?'selected-images-loaded':'no-loaded-selected-images',
   viewport:{x:view.x,y:view.y,width:view.width,height:view.height},
   scope:'Caller-selected images intersecting the map and browser viewport. Resource state only. Occlusion, painted pixels and tile-set completeness are unverified.'};
 }catch{return {state:'invalid-selector'};}
}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function compareMap053(action,before,after){
 const candidates=actionFields[action];if(!candidates)throw Error('Invalid map action');
 const known=k=>before[k]?.status==='observed'&&after[k]?.status==='observed';
 const changed=candidates.filter(k=>known(k)&&!equal(before[k].value,after[k].value));
 const changes={};for(const k of fields)if(known(k)&&!equal(before[k].value,after[k].value))changes[k]={before:before[k].value,after:after[k].value};
 let state=changed.length?'observed-change':'unknown';
 if(action==='rotateView'&&known('scene')&&!equal(before.scene.value,after.scene.value))state='unknown';
 // Enter/return require explicitly read mode; arbitrary scene changes are insufficient.
 if(action==='enterPanorama'||action==='returnToMap'){
  const expected=action==='enterPanorama'?'panorama':'map';
  state=known('mode')&&after.mode.value===expected&&!equal(before.mode.value,after.mode.value)?'observed-change':'unknown';
 }
 return {state,evidenceFields:state==='observed-change'?changed:[],changes,meaning:'Observed values only; they do not prove causation or rendered pixels.'};
}
export const map053Methods={
 async map053State(tabId,q={}){
  validate(q);if(!this.leases?.has(tabId))throw Error('Claim required');const lease=this.leases.get(tabId),before=await this.identity(tabId);
  const sample=await this.run(await this.targetCode(tabId,`return target.evaluate(options=>{const urlBefore=location.href;const fields=(${map053Runtime.toString()})(options);const tiles=options.tiles?(${mapTileSample.toString()})(options.tiles):null;return {urlBefore,urlAfter:location.href,fields,tiles};},${scriptValue({fields:q.fields,tiles:q.tiles??null})});`));
  const after=await this.identity(tabId);
  if(before.document!==after.document||before.url!==after.url||sample?.urlBefore!==before.url||sample?.urlAfter!==after.url||this.leases.get(tabId)!==lease)
   throw Object.assign(Error('Source changed during map observation'),{code:'MAP_SOURCE_CHANGED',dispatch:'observation-incomplete',effectUnknown:false,
    diagnostic:{kind:'map-observation',reason:'source-changed',
     sourceRelation:this.leases.get(tabId)!==lease?'claim-changed':before.document!==after.document?'document-changed':
      before.url!==after.url?'same-document-url-changed':'renderer-source-unverified',
     next:'Revalidate the original claim. Take a new passive sample of the currently displayed map or panorama before repeating any input.',
     ...(this.leases.get(tabId)===lease?{nextStep:{method:'browser.readPage',tabId,reuseClaim:true,
      options:{selector:'body',collectControls:false,urlMode:'path',visualContentHint:true,maxNodes:1200,maxChars:1800}}}:{})}});
  const observed=sample.fields;
  const values={};for(const name of fields)values[name]=observed[name]??{status:'unknown',reason:'not-requested'};
  return {kind:'map053-state',evidence:{controls:'selected-DOM-fields',scene:'not-established',rendering:'not-established',timeSemantics:{requestedPeriod:'requested-selection',captureDate:'observed-label-not-independent-imagery-date',daylight:'UI-or-simulation-setting-not-imagery-capture-time'}},source:{tabId,document:after.document,url:after.url,observedAt:new Date().toISOString()},fields:q.detail==='full'?values:observed,...(sample.tiles?{tiles:sample.tiles}:{}),coverage:{visibilityCriterion:'nonzero layout box; own computed display != none and visibility == visible',opacity:'not-used-as-filter',occlusion:'not-checked',renderedPixels:'not-established',ancestorStyles:'not-independently-traversed',scope:'caller-selected main-document DOM fields'},rendering:'unknown: DOM or app state does not establish rendered pixels',limitations:['Caller-selected DOM fields satisfying the stated layout criterion only; opacity and occlusion are not evaluated, so an observed field does not establish readable pixels. No URL interpretation or provider detection.','Requested period, capture date and daylight are independent fields.']};
 },
 async map053Action(tabId,{action,observation,input,expectedDocument,settleMs=0,detail='small',expectedURLTransition}={}){
  if(!actionFields[action]||!str(expectedDocument)||!Number.isSafeInteger(settleMs)||settleMs<0||settleMs>5000||!['small','full'].includes(detail))throw Error('Invalid map action');
  validate(observation);validateMapTransition(expectedURLTransition);if(!input||!['click','doubleClick','press','drag'].includes(input.kind))throw Error('Explicit bounded routine input required');
  const initialLease=this.leases?.get(tabId),trusted=await this.effectIdentity(tabId);
  const initial=await this.map053State(tabId,observation),afterInitial=await this.effectIdentity(tabId);
  if(initial.source.document!==expectedDocument||initial.source.url!==trusted.url||afterInitial.url!==trusted.url||afterInitial.document!==trusted.document||this.leases?.get(tabId)!==initialLease)
   throw Error('Stale document');
  const guard=expectedURLTransition?.guard;
  if(!actionFields[action].some(k=>initial.fields[k]?.status==='observed'))throw Error('Relevant observable precondition required');
  if((action==='enterPanorama'||action==='returnToMap')&&initial.fields.mode?.status!=='observed')throw Error('Observed mode required');
  const guardCode=guard?`const g=await target.evaluate(${map054GuardRuntime.toString()},${scriptValue(guard)});if(!g.matched||g.url!==${scriptValue(trusted.url)}||target.url()!==${scriptValue(trusted.url)})throw Error('Map application guard failed before dispatch');`:'';
  const client=this,proxy=Object.create(client);
  proxy.effect=async(id,o)=>{
   if(client.leases?.get(tabId)!==initialLease)throw Error('Claim changed before map dispatch');
   return client.effect(id,{...o,code:`async target=>{if(target.url()!==${scriptValue(trusted.url)})throw Error('Stale map source before dispatch');${guardCode}return (${o.code})(target);}`},undefined,{effectDocument:trusted.document,url:trusted.url});
  };
  let dispatch;try{dispatch=await this.routineAction.call(proxy,tabId,input);}catch(e){e.replay='Reconcile operation journal and current state before retry';throw e;}
  if(settleMs)await waitForReadInterval(settleMs);let after;
  const uncertain=reason=>({kind:'map053-action',action,dispatch,state:'unknown',reason,replay:'Reconcile before retry',...(after?{after}:{}),...(detail==='full'?{before:initial}:{}),rendering:'unknown'});
  try{
   const postBefore=await this.effectIdentity(tabId);
   after=await this.map053State(tabId,observation);
   const post=await this.effectIdentity(tabId);
   if(postBefore.document!==trusted.document||post.document!==trusted.document||postBefore.url!==after.source.url||post.url!==after.source.url)return uncertain('source-changed');
  }catch{return uncertain('post-observation-unavailable');}
  if(after.source.document!==expectedDocument||this.leases?.get(tabId)!==initialLease)return uncertain('source-changed');
  if(!permitsMapURL(initial.source.url,after.source.url,expectedURLTransition))return uncertain('unexpected-url-transition');
  if(guard){
   let g,post;
   try{
    g=await this.run(await this.targetCode(tabId,`return target.evaluate(${map054GuardRuntime.toString()},${scriptValue(guard)});`));
    post=await this.effectIdentity(tabId);
   }catch{return uncertain('post-guard-unavailable');}
   if(!g.matched||g.url!==after.source.url||post.url!==after.source.url||post.document!==trusted.document||this.leases?.get(tabId)!==initialLease)return uncertain('post-guard-mismatch');
  }
  const comparison=compareMap053(action,initial.fields,after.fields);return {kind:'map053-action',action,dispatch,...comparison,evidence:{controls:'observed-before-and-after',scene:'not-established',rendering:'not-established',causation:'not-established',timeSemantics:'Requested period, capture label and simulation/daylight are separate observations'},replay:'Reconcile before retry',...(detail==='full'?{before:initial,after}:{}),rendering:'unknown'};
 }
};
const fieldSpec={type:'object',additionalProperties:false,required:['selector','read'],properties:{selector:{type:'string',minLength:1,maxLength:1024},read:{enum:['text','dom-text','value','checked','attribute','box']},attribute:{type:'string',minLength:1,maxLength:1024}},if:{properties:{read:{const:'attribute'}}},then:{required:['attribute']},else:{not:{required:['attribute']}}};
const observation={type:'object',additionalProperties:false,required:['fields'],properties:{fields:{type:'object',additionalProperties:false,properties:Object.fromEntries(fields.map(k=>[k,fieldSpec]))},detail:{enum:['small','full']},
 tiles:{type:'object',additionalProperties:false,required:['viewport','selector'],properties:{viewport:fieldSpec.properties.selector,selector:fieldSpec.properties.selector,maxTiles:{type:'integer',minimum:1,maximum:512}}}}};
export const map053Schemas={map053State:observation,map053Action:{type:'object',additionalProperties:false,required:['action','observation','input','expectedDocument'],properties:{expectedURLTransition:mapTransitionSchema,action:{enum:Object.keys(actionFields)},observation,input:{...routineSchemas.routineAction,properties:{...routineSchemas.routineAction.properties,kind:{enum:['click','doubleClick','press','drag']}}},expectedDocument:{type:'string',minLength:1,maxLength:1024},settleMs:{type:'integer',minimum:0,maximum:5000},detail:{enum:['small','full']}}}};
