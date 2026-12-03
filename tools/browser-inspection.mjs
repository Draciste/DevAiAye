import {createHash} from 'node:crypto';
import {prefixUTF16} from './utf16-slice.mjs';
import {withArtifact,writeAll} from './browser-exports.mjs';

const digest=b=>createHash('sha256').update(b).digest('hex');
const positive=(n,label,max=Number.MAX_SAFE_INTEGER)=>{if(!Number.isSafeInteger(n)||n<1||n>max)throw new Error('Invalid '+label);};
const publicIdentity=i=>({...i,url:safeResourceURL(i.url)});
const resourceIdentity=(client,tabId,i)=>digest(JSON.stringify([client.session??null,tabId,i.document,i.url]));
const clip=(s,n=1024)=>String(s??'').slice(0,n);
export function safeResourceURL(value){try{const u=new URL(value);u.username='';u.password='';if(u.search)u.search='?<redacted>';if(u.hash)u.hash='#<redacted>';return u.protocol==='data:'?'data:<omitted>':u.href;}catch{return '<non-URL>';}}
// Comparison covers the complete displayed representation, with the same redaction as safeResourceURL.
export function projectResourceURL(value,limit=1024){
 const safe=safeResourceURL(value);
 if(safe.length<=limit)return {url:safe};
 return {url:null,urlPreview:prefixUTF16(safe,limit),urlTruncated:true,redactedURLKey:digest(safe)};
}
const resourceWarnings=['RESOURCE LOADER / FULL BODY: Page.getResourceContent and searchInResource can initialize a loader for other document stylesheets and manifest, causing extra requests; this is not guaranteed cache-only.','Content/search results can contain sensitive data. Chrome returns complete bodies or match sets before local limits are applied; textual bodies are re-encoded UTF-8.'];
function resourceChoice(options){if(typeof options?.frameId!=='string'||!options.frameId||typeof options?.url!=='string')throw new Error('Explicit frameId and loaded-resource URL required');const u=new URL(options.url);if(!['http:','https:','data:','blob:'].includes(u.protocol)||u.username||u.password)throw new Error('Unsupported resource URL');}
function approveResource(client,options){client.warn(resourceWarnings);if(options?.acknowledgeResourceLoad!==true){const e=new Error('Resource loader requires acknowledgeResourceLoad:true; it may make additional requests.');e.code='WARNING_ACK_REQUIRED';throw e;}}
async function resourceContext(client,tabId,options){
 const before=await client.identity(tabId),expected=options.expectedIdentity;
 if(expected&&(before.document!==expected.document||
    (expected.resourceKey!==undefined?resourceIdentity(client,tabId,before)!==expected.resourceKey:before.url!==expected.url)))
  throw new Error('Resource catalog belongs to another document');
 const tree=await client.cdp(tabId,'Page.getResourceTree');let found=false;const visit=n=>{if(n?.frame?.id===options.frameId)found=n.frame.url===options.url||(n.resources||[]).some(r=>r.url===options.url);for(const child of n?.childFrames||[])visit(child);};visit(tree.frameTree);
 if(!found)throw new Error('Resource not listed in requested current target frame; no loader request made');return before;
}
async function unchanged(client,tabId,before){const after=await client.identity(tabId);if(after.document!==before.document||after.url!==before.url)throw new Error('Document changed during resource operation');}
export const inspectionMethods={
 async loadedResources(tabId,{mode='compact',maxItems=200,output}={}){
  if(!['compact','full'].includes(mode))throw new Error('Invalid resource mode');positive(maxItems,'maxItems',10000);
  const before=await this.identity(tabId),tree=await this.cdp(tabId,'Page.getResourceTree'),frames=[],resources=[];
  const visit=node=>{if(!node?.frame)return;frames.push({id:node.frame.id,parentId:node.frame.parentId,url:node.frame.url,loaderId:node.frame.loaderId});for(const resource of node.resources||[])resources.push({frameId:node.frame.id,...resource});for(const child of node.childFrames||[])visit(child);};visit(tree.frameTree);
  const after=await this.identity(tabId);if(after.document!==before.document||after.url!==before.url)throw new Error('Document changed during resource inventory');
  const coverageDetails={source:'Page.getResourceTree',knownFrames:frames.length,observedResources:resources.length,returnedResources:Math.min(resources.length,maxItems),returnedResourceLimit:maxItems,frames:'Frames present in this target tree only; out-of-process frames are not qualified.',workers:'Not qualified by this inventory.',limits:'Fetch/XHR, earlier traffic and retained bodies are not guaranteed.',zeroResults:'Zero listed resources does not establish absence of web resources.',next:[{method:'discoverRoutes',purpose:'Inspect main-document declarations and optionally its resource timing buffer.'},{method:'observeResponses',purpose:'Register for future traffic, then use readResponses; earlier traffic is unavailable.'}]};
  const catalog={kind:'resource-catalog',identity:before,frames,resources,coverage:'Browser Page.getResourceTree, not every fetch/XHR or every out-of-process target.',coverageDetails};
  let artifact;if(output){const b=Buffer.from(JSON.stringify({...catalog,coverageDetails:{...coverageDetails,returnedResources:resources.length,storedResources:resources.length,returnedResourceLimit:null}}));artifact=await withArtifact(output,async file=>{await writeAll(file,b);return {bytes:b.length,sha256:digest(b)};});}
  const selected=resources.slice(0,maxItems).map((r,index)=>mode==='full'?{index,...r}:{index,frameId:r.frameId,type:r.type,mimeType:r.mimeType,url:safeResourceURL(r.url),contentSize:r.contentSize,failed:r.failed,canceled:r.canceled});
  return {kind:catalog.kind,identity:{...publicIdentity(before),resourceKey:resourceIdentity(this,tabId,before)},frames:mode==='full'?frames:frames.map(f=>({...f,url:safeResourceURL(f.url)})),resources:selected,resourceCount:resources.length,truncated:resources.length>maxItems,coverage:catalog.coverage,coverageDetails,...(artifact?{artifact}:{}),warnings:['Inventory does not guarantee body retention. Full catalog includes complete URLs; store it locally with appropriate privacy.']};
 },
 async exportLoadedResource(tabId,options={}){
  approveResource(this,options);resourceChoice(options);const {frameId,url,output,maxBytes=32*1024*1024}=options;positive(maxBytes,'maxBytes');
  return withArtifact(output,async file=>{
   const before=await resourceContext(this,tabId,options);await this.cdp(tabId,'Page.enable');const r=await this.cdp(tabId,'Page.getResourceContent',{frameId,url},{maxPayloadBytes:Math.min(134217728,6*maxBytes+4096)});if(typeof r.content!=='string'||typeof r.base64Encoded!=='boolean')throw new Error('Invalid resource content');
   await unchanged(this,tabId,before);const bytes=Buffer.from(r.content,r.base64Encoded?'base64':'utf8');if(bytes.length>maxBytes)throw new Error('Resource exceeds local maxBytes');await writeAll(file,bytes);
   return {kind:'loaded-resource',bytes:bytes.length,sha256:digest(bytes),base64Encoded:r.base64Encoded,textEncoding:r.base64Encoded?null:'UTF-8 re-encoding; not guaranteed original bytes',warnings:resourceWarnings};
  });
 },
 async searchLoadedResource(tabId,options={}){
  approveResource(this,options);resourceChoice(options);const {frameId,url,query,caseSensitive=false,isRegex=false,maxMatches=100}=options;positive(maxMatches,'maxMatches',10000);
  if(typeof query!=='string'||!query||query.length>4096||typeof caseSensitive!=='boolean'||typeof isRegex!=='boolean')throw new Error('Invalid resource search');
  if(isRegex)this.warn(['REGEX SEARCH: complex expressions over large resources can consume substantial CPU.']);
  const before=await resourceContext(this,tabId,options);await this.cdp(tabId,'Page.enable');const r=await this.cdp(tabId,'Page.searchInResource',{frameId,url,query,caseSensitive,isRegex});if(!Array.isArray(r.result))throw new Error('Invalid resource search result');await unchanged(this,tabId,before);
  return {kind:'resource-search',matchCount:r.result.length,matches:r.result.slice(0,maxMatches).map(m=>({lineNumber:m.lineNumber,lineContent:clip(m.lineContent,2048),lineTruncated:String(m.lineContent).length>2048})),truncated:r.result.length>maxMatches,warnings:resourceWarnings};
 },
 async inspectNode(tabId,{query,point,parts=['box','styles','fonts','accessibility'],includeHTML=false,maxHTMLChars=16000,styleNames=['display','visibility','opacity','pointer-events','position','z-index','font-family','font-size']}={}){
  if(!Array.isArray(parts)||new Set(parts).size!==parts.length||parts.some(p=>!['box','styles','fonts','accessibility','html'].includes(p)))throw new Error('Invalid inspection parts');
  if(parts.includes('html'))includeHTML=true;
  if((typeof query==='string')===!!point)throw new Error('Choose exactly one DOM search query or viewport point');positive(maxHTMLChars,'maxHTMLChars',1000000);
  if(!Array.isArray(styleNames)||styleNames.some(x=>typeof x!=='string'))throw new Error('Invalid styleNames');
  const identity=await this.identity(tabId);let nodeId,backendNodeId,frameId,searchId;
  try{
   await this.cdp(tabId,'DOM.getDocument',{depth:0,pierce:true});
   if(point){if(!Number.isSafeInteger(point.x)||!Number.isSafeInteger(point.y)||point.x<0||point.y<0)throw new Error('Viewport CSS pixel coordinates required');const hit=await this.cdp(tabId,'DOM.getNodeForLocation',{x:point.x,y:point.y,includeUserAgentShadowDOM:false,ignorePointerEventsNone:false});({nodeId,backendNodeId,frameId}=hit);}
   else{if(!query.trim()||query.length>4096)throw new Error('Invalid DOM query');const found=await this.cdp(tabId,'DOM.performSearch',{query,includeUserAgentShadowDOM:false});searchId=found.searchId;if(found.resultCount!==1)throw new Error('DOM query must identify exactly one node; matches='+found.resultCount);({nodeIds:[nodeId]}=await this.cdp(tabId,'DOM.getSearchResults',{searchId,fromIndex:0,toIndex:1}));}
   const ref=nodeId?{nodeId}:backendNodeId?{backendNodeId}:null;if(!ref)throw new Error('DOM node unavailable');
   const {node}=await this.cdp(tabId,'DOM.describeNode',{...ref,depth:0,pierce:true});if(!node)throw new Error('DOM node unavailable');nodeId=node.nodeId||nodeId;backendNodeId=node.backendNodeId||backendNodeId;
   const result={kind:'node-inspection',identity:publicIdentity(identity),node:{nodeName:node.nodeName,localName:node.localName,nodeType:node.nodeType,nodeId,backendNodeId,frameId:node.frameId||frameId},coverage:'One current DOM node; node IDs expire and no universal OOPIF coverage is promised.',parts:{}};
   const attrs={};for(let i=0;i<(node.attributes||[]).length;i+=2)if(['id','class','role','name','type','aria-label','placeholder'].includes(node.attributes[i]))attrs[node.attributes[i]]=clip(node.attributes[i+1]);result.node.attributes=attrs;
   const part=async(name,fn)=>{try{result.parts[name]={state:'available',value:await fn()};}catch(e){result.parts[name]={state:'unavailable',code:e.code||'CDP_REJECTED',meaning:'Unsupported, stale, unrendered or not enabled; unavailable is not an empty result.'};}};
   if(parts.includes('styles')||parts.includes('fonts'))await part('cssDomain',async()=>{await this.cdp(tabId,'CSS.enable');return {enabled:true,sharedDomainNotDisabled:true};});
   if(parts.includes('box'))await part('box',async()=> (await this.cdp(tabId,'DOM.getBoxModel',ref)).model);
   if(nodeId){if(parts.includes('styles'))await part('styles',async()=>Object.fromEntries((await this.cdp(tabId,'CSS.getComputedStyleForNode',{nodeId})).computedStyle.filter(p=>styleNames.includes(p.name)).map(p=>[p.name,p.value])));if(parts.includes('fonts'))await part('fonts',async()=>(await this.cdp(tabId,'CSS.getPlatformFontsForNode',{nodeId})).fonts);}
   if(parts.includes('accessibility'))await part('accessibility',async()=>{const r=await this.cdp(tabId,'Accessibility.getPartialAXTree',{...ref,fetchRelatives:false});return r.nodes.map(n=>({ignored:n.ignored,role:n.role?.value,name:clip(n.name?.value),description:clip(n.description?.value)}));});
   if(includeHTML)await part('html',async()=>{const {outerHTML}=await this.cdp(tabId,'DOM.getOuterHTML',{...ref,includeShadowDOM:true});return {text:outerHTML.slice(0,maxHTMLChars),truncated:outerHTML.length>maxHTMLChars,chars:outerHTML.length};});
   const after=await this.identity(tabId);if(after.document!==identity.document||after.url!==identity.url)throw new Error('Document changed during node inspection');return result;
  }catch(error){
   if(error?.code==='PROVIDER_CAPABILITY_UNAVAILABLE'&&error.dispatch==='not-attempted'){
    error.diagnostic={kind:'inspection-provider',reason:'cdp-unavailable',
     alternatives:query?['browser.controlCandidates','browser.preflight','browser.readPage']:['browser.captureVisual','browser.controlCandidates'],
     note:'Use a DOM selector with readPage, or an explicit role and name with a locator-based method.'};
   }
   throw error;
  }finally{if(searchId)await this.cdp(tabId,'DOM.discardSearchResults',{searchId}).catch(()=>{});}
 },
 async evaluateIsolated(tabId,{expression,frameId,maxChars=16000,timeoutMs=3000,admissionGuard}={}){
  if(typeof expression!=='string'||!expression.trim())throw new Error('Trusted caller expression required');positive(maxChars,'maxChars',1000000);positive(timeoutMs,'timeoutMs',30000);
  if(admissionGuard!==undefined&&typeof admissionGuard!=='function')throw Error('Admission guard must be a synchronous trusted callback');
  const guard=()=>{admissionGuard?.();};guard();const before=await this.identity(tabId);guard();const tree=await this.cdp(tabId,'Page.getFrameTree');guard();const allowed=[];const walk=n=>{if(n?.frame){allowed.push(n.frame.id);for(const child of n.childFrames||[])walk(child);}};walk(tree.frameTree);frameId??=tree.frameTree?.frame?.id;if(!allowed.includes(frameId))throw new Error('Frame outside current target tree');
  const {executionContextId}=await this.cdp(tabId,'Page.createIsolatedWorld',{frameId,worldName:'DevAiAye:'+this.session,grantUniveralAccess:false});
  guard();
  const r=await this.cdp(tabId,'Runtime.evaluate',{contextId:executionContextId,expression:`(async()=>{let timer;try{const value=await Promise.race([Promise.resolve().then(()=>(${expression})),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('DevAiAye expression observation deadline')),${timeoutMs});})]);const text=JSON.stringify(value);return {type:typeof value,json:text===undefined?null:text.slice(0,${maxChars}),truncated:text!==undefined&&text.length>${maxChars},chars:text?.length??0};}finally{clearTimeout(timer);}})()`,awaitPromise:true,returnByValue:true,timeout:timeoutMs},{admissionGuard});
  if(r.exceptionDetails){const e=new Error('Isolated expression failed; no automatic retry.');e.code='ISOLATED_EVALUATION_FAILED';throw e;}
  const after=await this.identity(tabId);if(after.document!==before.document||after.url!==before.url)throw new Error('Document changed during isolated evaluation');
  const value=r.result?.value;if(!value||typeof value.truncated!=='boolean')throw new Error('Isolated result unavailable');return {kind:'isolated-evaluation',identity:publicIdentity(before),frameId,...value,...(!value.truncated&&value.json!==null?{value:JSON.parse(value.json)}:{}),warnings:['Separate page JavaScript globals, shared DOM. This is not a security sandbox; trusted code can still alter the page.','Output bounds apply after serialization; they do not bound earlier CPU/memory or undo/cancel async side effects after a timeout.','The world is reused by name within the document and ends on navigation; out-of-process frames may be unavailable.']};
 }
};
