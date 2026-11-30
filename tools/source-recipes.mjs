import {validateReadPageOptions} from './browser-workflow.mjs';
import {validateExtractOptions} from './browser-extraction.mjs';
import {imageSourceOptions,manifestOptions,checkManifestRecipeUrl,validManifestOutputPath} from './image-source-options.mjs';
import {stableHash} from './access-output.mjs';
import {jsonSnapshot086,equalJSONSnapshots086} from './json-equality086.mjs';
import {inspectData066,stringifyData066} from './data-boundary066.mjs';
import {readBoundedJSON} from './bounded-json.mjs';
import {mkdir,open,unlink,lstat,realpath} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {atomicReplace} from './atomic-replace.mjs';
import {acquireSessionFlight,inspectSessionFlight,reconcileSessionFlight,inspectRecipeRecoveryMarker} from './session-flight.mjs';
const max=100000;
const registryLimits={maxBytes:600000,maxDepth:24,maxNodes:30000};
const idPattern=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;
const optionKeys={
 read:new Set(['selector','target','exclude','includeFormValues','collectControls','maxNodes','maxChars','maxItems','independentBudgets','visibility','frameOwnerHint','visualContentHint','visualInventory','visualTypes','gridStructure','gridPage','widgetState','relatedContext','maxContextNodes','maxContextChars','urlMode']),
 records:new Set(['rowSelector','scope','fields','stableKey','maxRows','maxChars','maxBytes','maxVisited','maxMs','maxFieldChars']),
 images:new Set(['selector','maxNodes','maxItems','maxChars','maxBytes']),
 manifest:new Set(['url','output','format','maxBytes','minIntervalMs','timeoutMs'])
};
const isRecipeId=id=>typeof id==='string'&&idPattern.test(id);
const hostPattern=/^([a-z0-9-]+\.)*[a-z0-9-]+(?::\d+)?$/i;
function checkContext(host,now){
 if(host!==undefined&&(typeof host!=='string'||host.length>260||!hostPattern.test(host)))throw Error('invalid recipe host context');
 if(!Number.isSafeInteger(now)||Math.abs(now)>8.64e15)throw Error('recipe time must be integer Unix milliseconds');
}
const allowed=new Set(['schemaVersion','id','host','revision','expiresAt','description','strategy','assertions','evidence']);
export function checkSourceRecipeStrategy(recipe){
 const {kind,options}=recipe.strategy;
 if(kind==='read'){
  validateReadPageOptions(options);
  if(options.gridPage&&(options.gridPage.offset>0||options.gridPage.cursor||options.gridPage.expectedDocument!==undefined))
   throw Error('A reusable recipe may request the first grid page. Use the live result to continue in the same claimed document.');
 }
 else if(kind==='records')validateExtractOptions(options);
 else if(kind==='images')imageSourceOptions(options);
 else{
  manifestOptions(options,{forRecipe:true});
  checkManifestRecipeUrl(options.url,recipe.host);
 }
}

function checkRecipe(r){inspectData066(r,{maxBytes:600000,maxDepth:22,maxNodes:20000});if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!allowed.has(k)))throw Error('invalid recipe fields');if(r.schemaVersion!==1||!isRecipeId(r.id)||typeof r.host!=='string'||r.host.length>260||!/^([a-z0-9-]+\.)*[a-z0-9-]+(?::\d+)?$/i.test(r.host)||!Number.isSafeInteger(r.revision)||r.revision<1||(typeof r.expiresAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(r.expiresAt)||!Number.isFinite(Date.parse(r.expiresAt))||new Date(Date.parse(r.expiresAt)).toISOString()!==r.expiresAt.replace(/Z$/,'.000Z').replace(/\.\d{3}\.000Z$/,m=>m.slice(0,4)+'Z')))throw Error('invalid recipe identity');if(!r.strategy||typeof r.strategy!=='object'||Array.isArray(r.strategy)||Object.keys(r.strategy).some(k=>!['kind','options'].includes(k))||!['read','records','images','manifest'].includes(r.strategy.kind)||!r.strategy.options||typeof r.strategy.options!=='object'||Array.isArray(r.strategy.options))throw Error('invalid strategy');if(Object.keys(r.strategy.options).some(k=>!optionKeys[r.strategy.kind].has(k)))throw Error('invalid strategy option');if(!Array.isArray(r.assertions)||!r.assertions.length||r.assertions.length>50)throw Error('assertions required');for(const a of r.assertions){if(!a||typeof a!=='object'||Array.isArray(a)||Object.hasOwn(a,'exists')&&typeof a.exists!=='boolean'||Object.keys(a).some(k=>!['path','equals','exists'].includes(k))||!Array.isArray(a.path)||a.path.length>16||a.path.some(x=>typeof x!=='string'||!/^[\w-]{1,80}$/.test(x)||['__proto__','constructor','prototype'].includes(x))||(!Object.hasOwn(a,'equals')&&!Object.hasOwn(a,'exists')))throw Error('invalid assertion');}const json=stringifyData066(r,{maxBytes:600000,maxDepth:22,maxNodes:20000});if(json.length>max)throw Error('recipe too large');function inspect(v,key='',depth=0){if(depth>20)throw Error('recipe nesting too deep');if(/^(authorization|cookie|password|csrf|token|secret|apiKey|headers|script|code|expression)$/i.test(key))throw Error('prohibited recipe field');if(typeof v==='string'){if(/^(?:javascript|data):/i.test(v)||/https?:\/\/[^\s/]*@/i.test(v)||/[?&](?:token|key|password|secret|csrf|authorization)=/i.test(v))throw Error('prohibited recipe URL');return;}if(v&&typeof v==='object'){if(!Array.isArray(v)&&Object.getPrototypeOf(v)!==Object.prototype)throw Error('invalid recipe value');for(const [k,x] of Object.entries(v)){inspect(x,k,depth+1);}}}for(const [k,v] of Object.entries(r))inspect(v,k);return r;}
// Accept one inert revision at the call boundary. A caller may reuse or edit
// their input while an asynchronous registry write or browser read is pending.
export function prepareSourceRecipe(input){
 const recipe=jsonSnapshot086(input,registryLimits);
 checkRecipe(recipe);
 checkSourceRecipeStrategy(recipe);
 return recipe;
}
export function checkSourceRecipeOutput(recipe,output){
 if(recipe.strategy.kind==='manifest'){
  if(!validManifestOutputPath(output))throw Object.assign(Error('Manifest recipe requires a fresh output path for each run'),{code:'RECIPE_OUTPUT_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
 }else if(output!==undefined){
  throw Object.assign(Error('Recipe output paths apply only to manifest recipes'),{code:'RECIPE_OUTPUT_UNSUPPORTED',dispatch:'not-attempted',effectUnknown:false});
 }
}
// Older writers used the same envelope rules with fewer strategy admission checks.
export function checkStoredSourceRecipe(recipe,host){
 checkRecipe(recipe);
 if(recipe.host.toLowerCase()!==host.toLowerCase())throw Error('host_mismatch');
}
function activationBinding(recipe,validation){
 if(validation&&(Object.hasOwn(validation,'recipeHash')||Object.hasOwn(validation,'revision'))){
  if(validation.revision!==recipe.revision||validation.recipeHash!==stableHash(recipe))throw Error('Recipe activation receipt does not match this revision');
  return 'revision-and-recipe';
 }
 return 'legacy-unbound';
}
export function validateRecipe(recipe,context={}){try{inspectData066(context);const {sample,host,now=Date.now()}=context;checkContext(host,now);checkRecipe(recipe);checkSourceRecipeStrategy(recipe);const failures=[];if(host&&recipe.host.toLowerCase()!==host.toLowerCase())failures.push('host_mismatch');if(Date.parse(recipe.expiresAt)<=now)failures.push('expired');if(sample===undefined)failures.push('sample_required');else for(const a of recipe.assertions){let x=sample;for(const k of a.path){if(x==null||!Object.hasOwn(Object(x),k)){x=undefined;break;}x=x[k];}if(Object.hasOwn(a,'exists')&&(x!==undefined)!==a.exists)failures.push('assertion_exists:'+a.path.join('.'));if(Object.hasOwn(a,'equals')&&(x===undefined||!equalJSONSnapshots086(jsonSnapshot086(x),jsonSnapshot086(a.equals))))failures.push('assertion_equals:'+a.path.join('.'));}return {valid:!failures.length,failures,meaning:'sample assertions are not proof of source truth'};}catch(e){return {valid:false,failures:[e.message],...(e.code?{code:e.code}:{}),...(e.diagnostic?{diagnostic:e.diagnostic}:{}),meaning:'Validation rejected input; no recipe action dispatched.'};}}
export async function createRecipeRegistry(root,{create=true}={}){
 if(create)await mkdir(root,{recursive:true});
 try{root=await realpath(root);}catch(e){if(create||e.code!=='ENOENT')throw e;root=resolve(root);}
 async function read(id){if(!isRecipeId(id))throw Error('invalid recipe id');const p=join(root,id+'.json');try{const s=await lstat(p);if(!s.isFile()||s.isSymbolicLink()||s.size>registryLimits.maxBytes)throw Error('invalid registry file');const record=await readBoundedJSON(p,registryLimits);if(!record||typeof record!=='object'||Array.isArray(record)||!Object.hasOwn(record,'active')||!Object.hasOwn(record,'draft')||record.active&&record.active.recipe?.id!==id||record.draft&&record.draft.id!==id)throw Error('invalid registry record identity');return record;}catch(e){if(e.code==='ENOENT')return null;throw e;}}
 async function mutate(id,fn){
  if(!isRecipeId(id))throw Error('invalid recipe id');
  const lock=await acquireSessionFlight(root,'recipe',id);
  const tmp=join(root,'.'+id+'-'+randomUUID()+'.tmp');
  let owned=false,value,failure,lockCleanup;
  try{
   value=fn(await read(id));
   const text=stringifyData066(value,registryLimits);
   const handle=await open(tmp,'wx',0o600);owned=true;
   try{await handle.writeFile(text);}finally{await handle.close();}
   await atomicReplace(tmp,join(root,id+'.json'));
   owned=false;
  }catch(e){
   failure=e;
  }finally{
   if(owned)await unlink(tmp).catch(()=>{});
   try{lockCleanup=await lock.release();}
   catch(e){lockCleanup={state:'release-unconfirmed',code:e.code??'RECIPE_LOCK_RELEASE_FAILED',next:'Inspect recipe status and lock-status before retrying. A verified dead owner can be recovered with recipe unlock.'};}
  }
  if(failure){if(lockCleanup)failure.lockCleanup=lockCleanup;throw failure;}
  return lockCleanup?{...value,lockCleanup}:value;
 }
 return {
  async draft(recipe,{expectedRevision=0}={}){
   recipe=prepareSourceRecipe(recipe);
   return mutate(recipe.id,old=>{
    const current=Math.max(old?.draft?.revision||0,old?.active?.recipe?.revision||0);
    if(current!==expectedRevision||recipe.revision!==expectedRevision+1)throw Error('revision conflict');
    return {active:old?.active||null,draft:recipe};
   });
  },
  async activate(id,{expectedRevision,sample,host,now}={}){
   if(sample!==undefined)sample=jsonSnapshot086(sample);
   return mutate(id,old=>{
    if(!old?.draft||old.draft.revision!==expectedRevision)throw Error('revision conflict');
    const at=now??Date.now();
    const validation=validateRecipe(old.draft,{sample,host,now:at});
    if(!validation.valid)throw Error('recipe validation failed: '+validation.failures.join(','));
    const receipt={at:new Date(at).toISOString(),sampleHash:createHash('sha256').update(stringifyData066(sample)).digest('hex'),
     revision:expectedRevision,recipeHash:stableHash(old.draft)};
    return {active:{recipe:old.draft,validation:receipt},draft:null};
   });
  },
  async load(id,{host,now=Date.now()}={}){
   checkContext(host,now);
   const record=await read(id);
   if(!record)return null;
   const recipe=record.active?.recipe??null,draft=record.draft??null,validation=record.active?.validation??null;
   let state=recipe?'active':'draft',validationBinding=null,activeIssue,draftIssue;
   if(recipe){
    checkRecipe(recipe);
    validationBinding=activationBinding(recipe,validation);
    try{checkSourceRecipeStrategy(recipe);}catch(e){activeIssue=e.message;state='invalid-strategy';}
    if(state==='active'&&(host&&recipe.host.toLowerCase()!==host.toLowerCase()||Date.parse(recipe.expiresAt)<=now))state='stale';
   }
   if(draft){
    checkRecipe(draft);
    try{checkSourceRecipeStrategy(draft);}catch(e){draftIssue=e.message;}
   }
   return {state,recipe,hostValidated:state==='active'&&host!==undefined,validation,validationBinding,draft,
    ...(activeIssue?{activeIssue}:{}),...(draftIssue?{draftIssue}:{})};
  },
  async status(id){
   const record=await read(id);
   if(!record)return {id,state:'missing',activeRevision:null,draftRevision:null};
   const recipe=record.active?.recipe,draft=record.draft;
   if(recipe){checkRecipe(recipe);activationBinding(recipe,record.active.validation);}
   if(draft)checkRecipe(draft);
   return {id,state:'present',activeRevision:recipe?.revision??null,draftRevision:draft?.revision??null};
  },
  async inspectLock(id){
   if(!isRecipeId(id))throw Error('invalid recipe id');
   const lock=await inspectSessionFlight(root,'recipe',id);
   const recoveryMarker=await inspectRecipeRecoveryMarker(root,id);
   return {id,...(lock??{state:'missing'}),...(recoveryMarker?{recoveryMarker}:{})};
  },
  async recoverLock(id,{token}={}){
   if(!isRecipeId(id))throw Error('invalid recipe id');
   const lock=await inspectSessionFlight(root,'recipe',id);
   if(!lock)return {id,state:'missing',removed:false};
   if(!lock.token)return {id,state:'owner-unverified',removed:false};
   try{return {id,...await reconcileSessionFlight(root,{kind:'recipe',operationId:id,token})};}
   catch(e){if(e.code==='ENOENT'&&!e.recoveryCleanup)return {id,state:'missing',removed:false};throw e;}
  },
  validate:validateRecipe
 };
}
