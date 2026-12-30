import {domReader,withDOMReader} from './dom-native057.mjs';
import {scriptValue} from './script-data.mjs';
import {discoverDataCandidates} from './source-adapters.mjs';
import {projectResourceURL,safeResourceURL} from './browser-inspection.mjs';
import {readTargetIdentity,runTargetRead} from './browser-read-failure.mjs';

const integer=(n,name,max)=>{if(!Number.isSafeInteger(n)||n<1||n>max)throw Error('Invalid '+name);};
const bytes=x=>Buffer.byteLength(JSON.stringify(x));

// Runs in one explicitly selected document. No source text is executed.
export function discoveryRuntime({maxNodes,maxItems,maxBytes,includePerformance},domView=domReader()){
 const items=[];let visited=0,truncated=false;
 const safe=raw=>{try{const u=new URL(raw,document.baseURI);if(!['http:','https:'].includes(u.protocol))return null;u.username='';u.password='';if(u.search)u.search='?<redacted>';if(u.hash)u.hash='#<redacted>';return u.href;}catch{return null;}};
 function add(raw,kind,method){if(!raw)return;if(raw.length>8192){truncated=true;return;}const url=safe(raw);if(!url)return;const item={url,kind,method:method||null,evidence:kind==='performance'?'observed-resource':'declared-dom',verified:false};if(items.length>=maxItems||new TextEncoder().encode(JSON.stringify([...items,item])).length>maxBytes){truncated=true;return;}items.push(item);}
 let node=document.documentElement;
 while(node&&visited<maxNodes&&!truncated){visited++;if(domView(node).nodeType===1){const tag=domView(node).tagName?.toLowerCase();if(tag==='a')add(domView(node).getAttribute('href'),'link');else if(tag==='form')add(domView(node).getAttribute('action')||location.href,'form',(domView(node).getAttribute('method')||'get').toUpperCase().slice(0,20));else if(tag==='link')add(domView(node).getAttribute('href'),'link-rel');else if(tag==='script')add(domView(node).getAttribute('src'),'script');}
  if(domView(node).firstChild){node=domView(node).firstChild;continue;}while(node&&node!==document.documentElement&&!domView(node).nextSibling)node=domView(node).parentNode;if(node===document.documentElement){node=null;break;}node=domView(node)?.nextSibling;
 }
 if(node)truncated=true;
 const domTruncated=truncated;let performanceState=includePerformance?'skipped-dom-limit':'not-requested';
 if(includePerformance&&!truncated){performanceState='buffer-scanned';const entries=performance.getEntriesByType('resource');for(const e of entries){add(e.name,'performance');if(truncated){performanceState='partial-output-limit';break;}}}
 return {items,visited,truncated,domTruncated,performanceState};
}

export function installDiscoveryMethods(clientClass){
 clientClass.prototype.discoverRoutes=async function(tabId,{maxItems=100,maxBytes=65536,maxNodes=10000,includePerformance=false,responseHandle,scriptText='',openapiText=''}={}){
  integer(maxItems,'maxItems',1000);integer(maxBytes,'maxBytes',262144);integer(maxNodes,'maxNodes',100000);if(maxBytes<4096)throw Error('maxBytes must allow the metadata envelope');
  if(typeof includePerformance!=='boolean'||typeof scriptText!=='string'||typeof openapiText!=='string')throw Error('Invalid discovery input');
  if(responseHandle&&responseHandle.tabId!==tabId)throw Error('Observed response handle belongs to another target');
  if(Buffer.byteLength(scriptText)+Buffer.byteLength(openapiText)>1000000)throw Error('Discovery input exceeds byte limit');
  let schema;if(openapiText){schema=JSON.parse(openapiText);if(!schema||typeof schema!=='object'||Array.isArray(schema)||!schema.paths||typeof schema.paths!=='object'||Array.isArray(schema.paths)||!/^3\./.test(schema.openapi||''))throw Error('Expected OpenAPI 3 JSON document with paths');}
  const before=await readTargetIdentity(this,tabId,'pre-read-identity');
  const dom=await runTargetRead(this,tabId,`return target.evaluate(${withDOMReader(discoveryRuntime,1)},${scriptValue({maxNodes,maxItems,maxBytes:maxBytes-2048,includePerformance})});`);
  const responses=responseHandle?await this.readResponses(responseHandle,{limit:Math.min(maxItems,100)}):null;
  const after=await readTargetIdentity(this,tabId,'post-read-identity');if(before.url!==after.url||before.document!==after.document)throw Error('Discovery source document changed');
  const items=[],seen=new Set();let truncated=!!dom.truncated||!!responses&&(responses.state!=='observing'||!!responses.next||(responses.dropped??0)>0);
  const add=(url,kind,evidence,method=null)=>{try{const u=new URL(url,before.url);if(!['http:','https:'].includes(u.protocol))return;const clean=safeResourceURL(u.href),item={url:clean,kind,evidence,method,verified:false};const key=JSON.stringify(item);if(seen.has(key))return;if(items.length>=maxItems||bytes([...items,item])>maxBytes-2048){truncated=true;return;}seen.add(key);items.push(item);}catch{}};
  for(const x of dom.items)add(x.url,x.kind,x.evidence,x.method);
  if(responses)for(const x of responses.records||[]){const method=typeof x.method==='string'&&/^[A-Za-z]{1,20}$/.test(x.method)?x.method.toUpperCase():null;add(x.url,'response','observed-response',method);}
  const hintBase=new URL(before.url);hintBase.username='';hintBase.password='';const hints=discoverDataCandidates({baseURL:hintBase.href,scriptText,maxCandidates:maxItems,maxScriptChars:Math.min(scriptText.length,1000000)});for(const x of hints.candidates)add(x.url,'static-script','candidate');if(hints.coverage.candidatesTruncated||hints.coverage.scriptTruncated)truncated=true;
  let schemaSkipped=false;if(schema){const servers=Array.isArray(schema.servers)?schema.servers:[];let base=new URL('/',before.url).href;if(servers.length){if(typeof servers[0]?.url!=='string'||servers[0].url.includes('{')){base=null;schemaSkipped=true;}else try{base=new URL(servers[0].url,before.url).href;}catch{base=null;schemaSkipped=true;}}for(const [path,entry] of Object.entries(schema.paths)){if(!path.startsWith('/')||!entry||typeof entry!=='object')continue;if(!base||Object.hasOwn(entry,'servers')){schemaSkipped=true;continue;}for(const method of ['get','put','post','delete','options','head','patch','trace'])if(Object.hasOwn(entry,method)){if(entry[method]&&Object.hasOwn(entry[method],'servers')){schemaSkipped=true;continue;}try{const root=new URL(base);root.pathname=root.pathname.replace(/\/$/,'')+path;root.search='';root.hash='';add(root.href,'openapi','declared-schema',method.toUpperCase());}catch{schemaSkipped=true;}}}}
  truncated ||= schemaSkipped;
  return {kind:'route-discovery',identity:{...projectResourceURL(before.url),document:String(before.document).slice(0,128)},items,coverageDetails:{dom:{scope:'main-document-light-dom',state:dom.domTruncated?'partial':'scanned',limits:'Only links, forms, link elements and scripts; no shadow roots or child documents.'},performance:{state:dom.performanceState,scope:'main-document resource timing buffer',limits:'Buffer contents may be incomplete or cleared; workers and other documents are not qualified.'},observer:{state:responses?.state??'not-requested',scope:'retained responses since observer registration',limits:'Earlier, dropped, unrecorded and other-target traffic are not covered.'},zeroResults:'No returned candidates does not establish absence of web resources.',next:[{method:'loadedResources',purpose:'Inspect the current target resource tree; not exhaustive.'},{method:'observeResponses',purpose:'Register for future traffic, then use readResponses; earlier traffic is unavailable.'}]},coverage:{visitedNodes:dom.visited,truncated,performanceIncluded:includePerformance,responseObserver:responses?{state:responses.state,dropped:responses.dropped??null,truncated:!!responses.next,limit:Math.min(maxItems,100)}:null,schemaSkipped,requestsMade:0,scope:'main document only; child frames, shadow roots, workers and earlier or unrecorded traffic are not covered',meaning:'Observed resources and declarations are candidates, not verified endpoints, permissions or complete route discovery; no endpoint was probed.',limitations:'Only the first top-level OpenAPI server is used; templated or overridden servers are skipped. Secrets embedded in URL paths cannot be reliably detected.'}};
 };
}
