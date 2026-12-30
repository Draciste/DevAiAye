import {domReader,withDOMReader} from './dom-native057.mjs';
import {scriptValue} from './script-data.mjs';
import {open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createOriginPacer,createReuseCache} from './acquisition-policy.mjs';
import {parseImageManifest,validateArtifact,discoverDataCandidates,createOcrHandoff} from './source-adapters.mjs';
import {imageSourceOptions,manifestOptions} from './image-source-options.mjs';
import {checkSourceRecipeOutput,prepareSourceRecipe,validateRecipe} from './source-recipes.mjs';
import {dataProperty066,inspectData066} from './data-boundary066.mjs';
import {projectFieldPathURL} from './field-runtime.mjs';
import {projectedReadSources} from './browser-workflow.mjs';
import {extractionSources,trackExtractionSource} from './browser-extraction.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {readBounded061} from './read061-diagnostic.mjs';

const kinds=new Set(['read','article','reader','records','preflight','wait','act','controls','frames','subtree','images','manifest','recon','routes','doctor','health','network','capabilities','tabs','developer']);
function object(v){if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Request must be an object');}
function integer(v,label,max){if(!Number.isSafeInteger(v)||v<1||v>max)throw Error('Invalid '+label);}
function identityKey(i){return JSON.stringify([i.url,i.document]);}
const property=dataProperty066;
function acquiredSources(result){
 try{inspectData066(result);}catch{return [];}
 const identities=[],seen=new Set(),stack=[result];
 while(stack.length){const value=stack.pop();if(!value||typeof value!=='object'||seen.has(value))continue;seen.add(value);
  for(const key of ['identity','identityAfter']){const identity=property(value,key);if(identity!==undefined)identities.push(identity);}
  const nested=property(value,'result');if(nested)stack.push(nested);
  const results=property(value,'results');if(Array.isArray(results))for(let i=0;i<property(results,'length');i++)stack.push(property(results,String(i)));
 }
 return identities;
}
function matchesSource(actual,original){
 if(typeof actual==='string')return actual.length?actual===original.document:null;
 const document=property(actual,'document'),url=property(actual,'url');
 if(typeof document!=='string'||!document||url!==undefined&&typeof url!=='string')return null;
 if(document!==original.document)return false;
 if(url===undefined)return true;
 if(!url||!original.url)return null;
 return url===original.url;
}

function projectSourceIdentity(identity){
 if(!identity||typeof identity!=='object')return identity;
 const url=property(identity,'url');
 return {document:property(identity,'document'),...(typeof url==='string'?{url:projectFieldPathURL(url)??''}:{})};
}

function fullSourceMatch(sources,identity){
 if(sources?.length!==2)return null;
 const matches=sources.map(actual=>{
  const url=property(actual,'url');
  if(typeof url!=='string'||!url)return null;
  return matchesSource(actual,identity);
 });
 return matches.includes(false)?false:matches.includes(null)?null:true;
}
function cloneReadResult(result,sourceMap){
 const copy=structuredClone(result),sources=sourceMap?.get(result);
 if(sources)sourceMap.set(copy,sources);
 return copy;
}

// HTMLAnchorElement.href is a string; SVG exposes an animated value.
export function declaredAnchorHref(node){
 const href=node.href;
 if(typeof href==='string')return href;
 const raw=href?.animVal||href?.baseVal||node.getAttribute('href')||node.getAttribute('xlink:href')||'';
 if(!raw)return '';
 try{return new URL(raw,node.baseURI||globalThis.location?.href).href;}catch{return raw;}
}
export function referenceLength(value,maxCodePoints,maxCodeUnits){
 if(value.length>maxCodeUnits||!value.isWellFormed())return null;
 let count=0;
 for(const ch of value)if(++count>maxCodePoints)return null;
 return count;
}

// Stringified into the current claimed page; bounds apply before transport.
export function imageRuntime({selector,maxNodes,maxItems,maxChars,maxBytes},anchorHref=declaredAnchorHref,lengthOf=referenceLength,domView=domReader()){
 const roots=document.querySelectorAll(selector);if(roots.length!==1)return {error:roots.length?'ambiguous_scope':'scope_missing'};
 const root=roots[0],items=[],reasons=new Set();let node=root,visited=0,chars=0;
 const clip=s=>{let out='';for(const ch of String(s||'')){if(chars>=maxChars||out.length+ch.length>4096){reasons.add('field-limit');break;}out+=ch;chars++;}return out;};
 const references=(url,srcset)=>{
  const item={},omittedFields=[];
  for(const [key,value] of Object.entries({url,srcset})){
   const length=lengthOf(value,maxChars-chars,4096);
   if(length===null){omittedFields.push(key);reasons.add('field-limit');}
   else{item[key]=value;chars+=length;}
  }
  return omittedFields.length?{...item,omittedFields}:item;
 };
 while(node&&visited<maxNodes){visited++;
  if(domView(node).nodeType===1){const tag=domView(node).tagName?.toLowerCase();if(tag==='img'||tag==='source'||tag==='a'&&/\.(dzi|xml|json)(?:[?#]|$)|iiif|manifest|zoomify/i.test(domView(node).getAttribute('href')||domView(node).getAttribute('xlink:href')||'')){
   if(items.length>=maxItems){reasons.add('item-limit');break;}
   const item={tag,...references(tag==='a'?anchorHref(node):node.currentSrc||node.src||'',domView(node).getAttribute('srcset')??''),alt:clip(domView(node).getAttribute('alt')),width:node.naturalWidth||null,height:node.naturalHeight||null,declaredWidth:clip(domView(node).getAttribute('width')),declaredHeight:clip(domView(node).getAttribute('height')),representation:tag==='img'?'currently selected image; not necessarily full-resolution original':'candidate declaration'};
   if(new TextEncoder().encode(JSON.stringify(items.concat(item))).length>maxBytes-2048){reasons.add('byte-limit');break;}items.push(item);
  }}
  if(domView(node).firstChild){node=domView(node).firstChild;continue;}while(node&&node!==root&&!domView(node).nextSibling)node=domView(node).parentNode;if(node===root){node=null;break;}node=domView(node)?.nextSibling;
 }
 if(node&&visited>=maxNodes&&!reasons.has('item-limit')&&!reasons.has('byte-limit'))reasons.add('node-limit');
 return {items,identity:{url:location.href,document:String(performance.timeOrigin)},coverage:{visited,chars,truncated:reasons.size>0,reasons:[...reasons],complete:false,omissions:['child frames','shadow roots','canvas-only data','unloaded or undisclosed resources'],meaning:'Observed declarations, not verified original availability'}};
}

export const pipelineMethods={
 async readArticle(tabId,options={}){
  const result=await this.readPage(tabId,options.target||options.selector?options:{target:{role:'article'},...options});
  return {kind:'article-view',derived:true,result,meaning:'Exact bounded text of selected semantic article, not a whole-source archive or inferred article reconstruction'};
 },
 async imageSources(tabId,options={}){
  const {selector,maxNodes,maxItems,maxChars,maxBytes}=imageSourceOptions(options);
  const before=await this.identity(tabId);
  const result=await this.run(await this.targetCode(tabId,`return target.evaluate(p=>(${withDOMReader(imageRuntime,3)})(p,${declaredAnchorHref.toString()},${referenceLength.toString()}),${scriptValue({selector,maxNodes,maxItems,maxChars,maxBytes})});`));
  const after=await this.identity(tabId);if(identityKey(before)!==identityKey(after))throw Error('Image source document changed');
  if(result?.error)throw Error('Image source read: '+result.error);return {kind:'image-sources',...result};
 },
 async readImageManifest(tabId,options={}){
  const {url,output,format,maxBytes,minIntervalMs,timeoutMs,signal}=manifestOptions(options);
  if(signal?.aborted)throw Object.assign(Error('Acquisition stopped before dispatch'),{name:'AbortError'});if(signal)throw Error('Manifest fetch cannot cancel after dispatch; AbortSignal is unsupported');
  const started=Date.now(),guard=originalClaimGuard083(this,tabId);
  const source=await this.effectIdentity(tabId,guard,{includeObservation:true}),before=source.observation,target=new URL(url,source.url);
  if(target.origin!==new URL(source.url).origin)throw Error('Manifest fetch must use the current same origin; no automatic cross-origin fallback');
  if(!this.sourcePacer){this.sourcePacerInterval=minIntervalMs??0;this.sourcePacer=createOriginPacer({minIntervalMs:this.sourcePacerInterval});}else if(minIntervalMs!==undefined&&minIntervalMs!==this.sourcePacerInterval)throw Error('Conflicting source pacing interval for this session');const remaining=()=>Math.max(0,timeoutMs-(Date.now()-started));const pacing=await this.sourcePacer.beforeRequest(target.href,{timeoutMs:remaining()});
  if(remaining()<1)throw Object.assign(Error('Acquisition timeout before dispatch'),{code:'PACING_TIMEOUT'});let acquisition;try{acquisition=await this.authenticatedFetch(tabId,target.href,{output,maxBytes,timeoutMs:remaining()},{source,guard});}catch(e){if(e.acquisition?.status)this.sourcePacer.afterResponse(target.href,{status:e.acquisition.status,retryAfter:e.acquisition.headers?.retryAfter});throw e;}
  const backoff=this.sourcePacer.afterResponse(target.href,{status:acquisition.status,retryAfter:acquisition.headers?.retryAfter});
  if(!acquisition.httpOK)return {kind:'image-manifest',state:'http-error',acquisition,pacing,backoff,parsed:null};
  const after=await this.effectIdentity(tabId,guard);if(identityKey(source)!==identityKey(after))throw Error('Manifest source changed; output retained for reconciliation');
  const bytes=await readBounded061(output,maxBytes);
  if(bytes.length!==acquisition.artifact?.bytes||createHash('sha256').update(bytes).digest('hex')!==acquisition.artifact?.sha256)throw Error('Manifest differs from acquisition receipt');
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  return {kind:'image-manifest',state:'available',identity:before,acquisition,pacing,parsed:parseImageManifest(text,{url:target.href,format}),representation:{type:'fetched manifest interpreted as UTF-8',wireBytes:false},backoff};
 },
 async sourceRecon(tabId,{observed=[],scriptText='',responseHandle,scriptResource,discover=true,maxCandidates=50,maxScriptChars=200000}={}){
  const identity=await this.identity(tabId);let dom,scriptReceipt,observer;
  if(responseHandle){if(responseHandle.tabId!==tabId)throw Error('Observed response handle belongs to another target');const r=await this.readResponses(responseHandle,{limit:100});observed=observed.concat((r.records||[]).map(record=>({...record,source:'response observer'})));observer={state:r.state??'unknown',cursor:r.cursor??null,next:r.next??null,dropped:r.dropped??null,window:r.window??null,reason:r.reason??null,coverage:r.coverage??null,completeness:r.state!=='observing'||typeof r.next!=='boolean'||!Number.isSafeInteger(r.dropped)?'unknown':r.next||r.dropped>0?'partial':'selected-page-no-known-loss'};}
  if(discover){const r=await this.discoverRepresentations(tabId,{maxRows:Math.min(maxCandidates,100),maxChars:16000,maxBytes:65536,maxVisited:10000});dom=r.results?.[0]?.result;for(const [i,c] of (dom?.candidates||[]).entries())if(['link','link-candidate','image','srcset'].includes(c.kind)&&typeof c.value==='string')observed=observed.concat({url:c.url??c.value,provenance:'observed DOM declaration',locator:'results/0/result/candidates/'+i});}
  if(scriptResource){object(scriptResource);if(scriptResource.acknowledgeResourceLoad!==true||!scriptResource.output)throw Error('Explicit resource-load acknowledgement and new output required');
   const maxBytes=scriptResource.maxBytes??1000000;integer(maxBytes,'script maxBytes',1000000);scriptReceipt=await this.exportLoadedResource(tabId,{...scriptResource,maxBytes});
   const fh=await open(scriptResource.output,'r');try{const b=Buffer.alloc(maxBytes+1);const {bytesRead}=await fh.read(b,0,b.length,0);if(bytesRead>maxBytes)throw Error('Script exceeds static-analysis budget');const payload=b.subarray(0,bytesRead);if(bytesRead!==scriptReceipt.bytes||createHash('sha256').update(payload).digest('hex')!==scriptReceipt.sha256)throw Error('Static script differs from resource receipt');scriptText=new TextDecoder('utf-8',{fatal:true}).decode(payload);}finally{await fh.close();}
  }
  const after=await this.identity(tabId);if(identityKey(identity)!==identityKey(after))throw Error('Recon source document changed');
  const result=discoverDataCandidates({observed,scriptText,baseURL:identity.url,maxCandidates,maxScriptChars});
  return {kind:'source-candidates',identity,...result,coverage:{...result.coverage,requestsMade:scriptReceipt?'unknown; acknowledged resource loader may request':0,dom:dom?.coverage,observer},scriptReceipt,meaning:'Candidates are inert evidence, not verified API contracts; no source-script execution or endpoint probing'};
 },
 async probeOperations(tabId){
  const identity=await this.identity(tabId),checks={};
  for(const [name,method,params] of [['frameTree','Page.getFrameTree',{}],['dom','DOM.getDocument',{depth:0,pierce:true}],['runtime','Runtime.evaluate',{expression:'({agent:navigator.userAgent,language:navigator.language})',returnByValue:true}]]){
   try{const r=await this.cdp(tabId,method,params);const valid=name==='runtime'?!r?.exceptionDetails&&typeof r?.result?.value?.agent==='string'&&typeof r.result.value.language==='string':name==='frameTree'?typeof r?.frameTree?.frame?.id==='string':Number.isSafeInteger(r?.root?.nodeId);if(!valid){checks[name]={state:'unavailable',code:'CDP_RESPONSE_INVALID'};continue;}checks[name]={state:'available',...(name==='runtime'?{value:r.result?.value}:{})};}catch(e){checks[name]={state:'unavailable',code:e.code||'CDP_REJECTED'};}
  }
  const after=await this.identity(tabId);if(identityKey(identity)!==identityKey(after))throw Error('Capability probe document changed');
  return {kind:'operation-capabilities',identity,backend:'existing-playwright-extension',checked:checks,otherBrowsers:'unverified by this connection',limits:['A successful probe qualifies only this method on this current target','No Browser-domain, full OOPIF or all closed-root promise']};
 },
 async runSourceRecipe(tabId,recipe,{reuse,signal,output}={}){
  recipe=prepareSourceRecipe(recipe);
  checkSourceRecipeOutput(recipe,output);
  const session=this.session,lease=this.leases?.get(tabId),connection=lease?.connectionDocument,generation=lease?.claimGeneration;
  const identity=await this.identity(tabId),host=new URL(identity.url).host;
  const sameClaim=()=>this.session===session&&this.leases?.get(tabId)===lease&&lease?.connectionDocument===connection&&lease?.claimGeneration===generation;
  if(recipe.host?.toLowerCase()!==host.toLowerCase()||Date.parse(recipe.expiresAt)<=Date.now())throw Error('Recipe host mismatch or expired');
  const kind=recipe.strategy.kind,options=kind==='manifest'?{...recipe.strategy.options,output}:recipe.strategy.options;
  const request={kind,options,reuse,signal};
  const result=await (kind==='records'?this.work(tabId,request,trackExtractionSource):this.work(tabId,request));
  const sample=property(result,'kind')==='reused-read'?property(result,'result'):result;
  const validation=validateRecipe(recipe,{sample,host});
  let current=null,identityError=null;try{current=await this.identity(tabId);}catch(e){identityError=property(e,'code',{inherit:true})??'SOURCE_IDENTITY_UNAVAILABLE';}
  const project=recipe.strategy.kind==='read'&&options.urlMode==='path';
  const expectedAcquisition=project?projectSourceIdentity(identity):identity;
  const acquired=acquiredSources(result),matches=acquired.map(actual=>matchesSource(actual,expectedAcquisition)),claimChanged=!sameClaim(),currentMatch=matchesSource(current,identity);
  const recordsSources=recipe.strategy.kind==='records'?extractionSources.get(sample):undefined;
  if(project)matches.push(fullSourceMatch(projectedReadSources.get(sample),identity));
  const recordsMatch=recipe.strategy.kind==='records'?fullSourceMatch(recordsSources,identity):undefined;
  if(recordsMatch!==undefined)matches.push(recordsMatch);
  const bindingState=claimChanged||currentMatch===false||matches.includes(false)?'changed':identityError||currentMatch===null||!matches.length||matches.includes(null)?'unknown':'matching-acquisition';
  const state=bindingState==='changed'?'source-changed':!validation.valid?'drift':bindingState==='unknown'?'source-unknown':'verified-sample';
  const sourceBinding={state:bindingState,original:expectedAcquisition,current:project?projectSourceIdentity(current):current,
   acquired:project?acquired.map(projectSourceIdentity):acquired,claim:claimChanged?'changed':'unchanged',
   ...(recordsMatch===true?{acquiredSources:recordsSources.map(actual=>({url:property(actual,'url'),document:property(actual,'document')}))}:{}),
   ...(project?{urlMode:'path'}:{}),...(identityError?{reason:identityError}:{}),meaning:'Compares the acquisition identities with the full before/after source and claim observations. Matching identifiers are not independent source truth or atomicity proof.'};
  return {kind:'source-recipe-result',id:recipe.id,revision:recipe.revision,state,validation,sourceBinding,result,meaning:'Assertions concern this acquired result, not unseen source truth; source changes and unavailable acquisition identities remain explicit'};
 },
 async work(tabId,request,sourceTracking){
  object(request);const {kind,options={},reuse,signal}=request;if(!kinds.has(kind))throw Error('Unknown work kind');object(options);
  if(signal?.aborted)throw Object.assign(Error('Work stopped before dispatch'),{name:'AbortError'});
  let cacheKey,cacheIdentity;
  const project=kind==='read'&&options.urlMode==='path';
  const sourceMap=project?projectedReadSources:kind==='records'?extractionSources:null;
  const claim=this.leases?.get(tabId),session=this.session;
  const connection=claim?.connectionDocument,generation=claim?.claimGeneration;
  const requireCacheClaim=()=>{
   if(!claim||!connection||!generation||this.session!==session||this.leases?.get(tabId)!==claim||claim.connectionDocument!==connection||claim.claimGeneration!==generation)throw Error('Cacheable read requires the original claim');
  };
  if(reuse!==undefined){if(!['read','records','images'].includes(kind))throw Error('Only explicit read results can be reused');object(reuse);integer(reuse.ttlMs,'reuse TTL',300000);if(typeof reuse.rights!=='string'||!reuse.rights||reuse.rights.length>256)throw Error('Explicit rights context required for reuse');
   requireCacheClaim();const identity=await this.identity(tabId);requireCacheClaim();cacheIdentity=identity;cacheKey={identity:JSON.stringify([session,tabId,connection,generation,identityKey(identity)]),query:JSON.stringify([kind,options]),rights:reuse.rights};this.sourceCache??=createReuseCache({maxEntries:20});const cached=this.sourceCache.get(cacheKey);if(cached&&(!sourceMap||fullSourceMatch(sourceMap.get(cached.value),identity)===true))return {kind:'reused-read',expiresAt:cached.expiresAt,result:cloneReadResult(cached.value,sourceMap),meaning:'Explicit bounded in-session cache; caller must refresh after rights/data change'};
  }
  const names={read:'readPage',article:'readArticle',reader:'reader',records:'extract',preflight:'preflight',wait:'waitForState',act:'actOn',controls:'controlCandidates',frames:'inspectFrames',subtree:'extractSubtree',images:'imageSources',manifest:'readImageManifest',recon:'sourceRecon',routes:'discoverRoutes',doctor:'doctor',health:'pageHealth',network:'networkScope',capabilities:'probeOperations',tabs:'tabRoles',developer:'developerFeature'};
  const readOptions={...options,...(signal?{signal}:{})};
  const result=await (kind==='records'&&(sourceTracking===trackExtractionSource||reuse!==undefined)
   ?this.extract(tabId,readOptions,trackExtractionSource):this[names[kind]](tabId,readOptions));
  if(cacheKey){
   requireCacheClaim();const after=await this.identity(tabId);requireCacheClaim();
   if(identityKey(cacheIdentity)!==identityKey(after))throw Error('Document changed during cacheable read');
   if(sourceMap){
    const match=fullSourceMatch(sourceMap.get(result),cacheIdentity);
    if(match===false){
     // Preserve records for diagnostics; the recipe reports source-changed.
     if(kind==='records')return result;
     throw Error('Read identity differs from cache identity');
    }
    if(match===null)return result;
   }
   const expected=project?projectSourceIdentity(cacheIdentity):cacheIdentity;
   const actual=property(result,'identity');
   if(typeof actual==='string'&&actual!==expected.document||actual&&typeof actual==='object'&&(!expected.url||identityKey(actual)!==identityKey(expected)))throw Error('Read identity differs from cache identity');
   this.sourceCache.set(cacheKey,cloneReadResult(result,sourceMap),{ttlMs:reuse.ttlMs});
  }
  return result;
 }
};
export {validateArtifact,parseImageManifest,createOcrHandoff};
