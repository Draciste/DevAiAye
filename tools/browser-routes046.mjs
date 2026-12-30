import {domReader,withDOMReader} from './dom-native057.mjs';
import {scriptValue} from './script-data.mjs';
import {safeResourceURL} from './browser-inspection.mjs';
import {discoveryRuntime} from './browser-discovery.mjs';
import {frameReadTarget,runSelectedFrame} from './browser-frame-summary050.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {readTargetIdentity,runTargetRead} from './browser-read-failure.mjs';

const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const methods=['get','put','post','delete','options','head','patch','trace'];
const size=x=>Buffer.byteLength(JSON.stringify(x));
const clean=(raw,base)=>{try{if(typeof raw!=='string'||raw.length>4096)return null;const u=new URL(raw,base);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null;return safeResourceURL(u.href).slice(0,2048);}catch{return null;}};
const safeRel=x=>typeof x==='string'?x.toLowerCase().split(/\s+/).filter(v=>['alternate','canonical','next','prev','describedby','service','search','item','collection','license','enclosure'].includes(v)).slice(0,8).join(' ')||null:null;
const safeType=x=>typeof x==='string'&&/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i.test(x)&&x.length<=100?x.toLowerCase():null;
const count=(x,key,max)=>{if(!Number.isSafeInteger(x)||x<1||x>max)throw Error('Invalid '+key);};
export const routes046InputSchema=Object.freeze({type:'object',additionalProperties:false,properties:{openapiText:{type:'string',maxLength:1000000},linkHeaders:{type:'array',maxItems:100,items:{type:'string',maxLength:8192}},maxItems:{type:'integer',minimum:1,maximum:500},maxBytes:{type:'integer',minimum:4096,maximum:262144},maxNodes:{type:'integer',minimum:1,maximum:100000},includePerformance:{type:'boolean'},details:{type:'boolean'},responseHandle:{type:'object'},frameTarget:frameReadTarget},not:{required:['frameTarget','responseHandle']}});
export function validateRoutes046Input(input={}){
 if(!obj(input))throw Error('Invalid route diagnosis input');for(const k of Object.keys(input))if(!Object.hasOwn(routes046InputSchema.properties,k))throw Error('Unknown route diagnosis option: '+k);
 const o={maxItems:100,maxBytes:65536,maxNodes:10000,includePerformance:false,details:false,openapiText:'',linkHeaders:[],...input};count(o.maxItems,'maxItems',500);count(o.maxBytes,'maxBytes',262144);if(o.maxBytes<4096)throw Error('Invalid maxBytes');count(o.maxNodes,'maxNodes',100000);
 if(typeof o.openapiText!=='string'||Buffer.byteLength(o.openapiText)>1000000||!Array.isArray(o.linkHeaders)||o.linkHeaders.length>100||o.linkHeaders.some(x=>typeof x!=='string'||Buffer.byteLength(x)>8192)||typeof o.includePerformance!=='boolean'||typeof o.details!=='boolean'||(o.responseHandle!==undefined&&!obj(o.responseHandle)))throw Error('Invalid route diagnosis input');
 if(o.frameTarget!==undefined){
  if(o.responseHandle!==undefined||!obj(o.frameTarget))throw Error('Selected frame diagnosis requires a frame target and excludes tab-wide response handles');
  inspectData066(o.frameTarget,{maxBytes:4096,maxNodes:64,maxDepth:5,phase:'input'});
 }
 return o;
}
// Conservative subset of RFC 8288: ignore anchored and malformed link-values; no dereference.
function splitHeader(s){let parts=[],start=0,quote=false,angle=false,escape=false;for(let i=0;i<s.length;i++){const c=s[i];if(escape){escape=false;continue;}if(quote&&c==='\\'){escape=true;continue;}if(c==='"'&&!angle)quote=!quote;else if(!quote&&c==='<')angle=true;else if(!quote&&c==='>')angle=false;else if(c===','&&!quote&&!angle){parts.push(s.slice(start,i));start=i+1;}}if(quote||angle)return [];parts.push(s.slice(start));return parts;}
function linkValue(s){const m=s.match(/^\s*<([^<>]+)>\s*((?:;[^]*)?)$/);if(!m)return null;const params=m[2].match(/;\s*([\w*-]+)\s*=\s*("(?:\\.|[^"\\])*"|[^;\s]+)/g)||[];let rel=null,type=null,anchor=false;for(const p of params){const a=p.match(/^;\s*([\w*-]+)\s*=\s*(.*)$/),key=a[1].toLowerCase();let v=a[2];if(v.startsWith('"'))v=v.slice(1,-1).replace(/\\(.)/g,'$1');if(key==='rel'&&rel===null)rel=v;if(key==='type'&&type===null)type=v;if(key==='anchor')anchor=true;}if(!rel||anchor)return null;return {url:m[1],rel:safeRel(rel),type:safeType(type)};}
export function analyzeRoutes046({baseURL,openapiText='',linkHeaders=[],discovery={items:[],coverage:{}},declarations=[],maxItems=100,maxBytes=65536,details=false}={}){
 const opts=validateRoutes046Input({openapiText,linkHeaders,maxItems,maxBytes,details});const base=clean(baseURL);if(!base)throw Error('Valid HTTP baseURL required');if(!obj(discovery)||!Array.isArray(discovery.items)||!Array.isArray(declarations))throw Error('Invalid evidence');
 let truncated=false,skipped=0;const routes=[],seen=new Set();const add=x=>{if(!x.url)return;let k=JSON.stringify(x);if(seen.has(k))return;if(routes.length>=opts.maxItems||size([...routes,x])>opts.maxBytes-3000){truncated=true;return;}seen.add(k);routes.push(x);};
 for(const x of discovery.items.slice(0,1000)){if(!obj(x))continue;const url=clean(x.url,base);if(!url)continue;const kind=['link','link-rel','form','script','performance','response','static-script','openapi'].includes(x.kind)?x.kind:'other';const evidence=['declared-dom','observed-resource','observed-response','candidate','declared-schema'].includes(x.evidence)?x.evidence:'unknown';add({url,kind,evidence,method:typeof x.method==='string'&&/^[A-Za-z]{1,20}$/.test(x.method)?x.method.toUpperCase():null});}if(discovery.items.length>1000)truncated=true;
 for(const x of declarations.slice(0,1000)){if(!obj(x))continue;let url=clean(x.url,base);if(!url)continue;add({url,kind:['form','link','link-rel'].includes(x.kind)?x.kind:'link',evidence:'declared-dom',method:typeof x.method==='string'&&/^[a-z]{1,20}$/i.test(x.method)?x.method.toUpperCase():null,rel:safeRel(x.rel),type:safeType(x.type),download:!!x.download});}if(declarations.length>1000)truncated=true;
 for(const header of linkHeaders)for(const part of splitHeader(header)){const x=linkValue(part);if(!x){skipped++;continue;}add({url:clean(x.url,base),kind:'http-link',evidence:'supplied-header',rel:x.rel,type:x.type,method:null});}
 if(openapiText){let schema;try{schema=JSON.parse(openapiText);}catch{throw Error('Invalid OpenAPI JSON');}if(!obj(schema)||!/^3\.(0|1|2)\.\d+(?:[-+].*)?$/.test(schema.openapi||'')||!obj(schema.paths))throw Error('Expected OpenAPI 3 JSON document with paths');
  const pathEntries=Object.entries(schema.paths);if(pathEntries.length>5000)truncated=true;
  for(const [path,entry] of pathEntries.slice(0,5000)){if(!path.startsWith('/')||path.length>2048||!obj(entry)){skipped++;continue;}if(entry.$ref)skipped++;
   for(const method of methods){const op=entry[method];if(op===undefined)continue;if(!obj(op)){skipped++;continue;}
    const servers=Object.hasOwn(op,'servers')?op.servers:Object.hasOwn(entry,'servers')?entry.servers:Object.hasOwn(schema,'servers')?schema.servers:[{url:'/'}];if(!Array.isArray(servers)||!servers.length){skipped++;continue;}if(servers.length>50)truncated=true;
    for(const server of servers.slice(0,50)){if(!obj(server)||typeof server.url!=='string'||server.url.length>2048){skipped++;continue;}let unresolved=false;const serverURL=server.url.replace(/\{([^{}]+)\}/g,(_,name)=>{const v=server.variables?.[name];if(!obj(v)||typeof v.default!=='string'||v.default.length>256){unresolved=true;return '';}return v.default;});if(unresolved||/[{}]/.test(serverURL)){skipped++;continue;}try{const u=new URL(serverURL,base);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash){skipped++;continue;}u.pathname=u.pathname.replace(/\/$/,'')+path;const url=clean(u.href,base);add({url,kind:'openapi',evidence:'declared-schema',method:method.toUpperCase(),template:/\{[^{}]+\}/.test(path),serverVariablesDefaulted:serverURL!==server.url});}catch{skipped++;}}
   }
  }
 }
 const dom=routes.filter(x=>x.evidence==='declared-dom');const domUrls=new Set(dom.map(x=>x.url));
 const other=routes.filter(x=>['observed-resource','observed-response','declared-schema','supplied-header'].includes(x.evidence));
 const unmatched=other.filter(x=>!domUrls.has(x.url));
 const counts={total:routes.length,uniqueRedactedUrls:new Set(routes.map(x=>x.url)).size,domDeclarations:dom.length,uniqueDomRedactedUrls:domUrls.size,uiDeclarations:dom.length,observed:routes.filter(x=>x.evidence==='observed-resource'||x.evidence==='observed-response').length,declaredApi:routes.filter(x=>x.evidence==='declared-schema').length,headerLinks:routes.filter(x=>x.evidence==='supplied-header').length,otherEvidenceWithoutMatchingUiUrl:unmatched.length,uniqueOtherRedactedUrlsWithoutDomMatch:new Set(unmatched.map(x=>x.url)).size};
 return {kind:'route-diagnosis',summary:counts,...(details?{items:routes}:{items:routes.slice(0,Math.min(10,routes.length)),omittedFromSummary:Math.max(0,routes.length-10)}),coverage:{truncated:truncated||!!discovery.coverage?.truncated,skipped,requestsMade:0,countBasis:'total, domDeclarations and uiDeclarations count retained evidence rows, including hidden DOM and multiple projections; unique fields count their redacted URL strings.',meaning:'Evidence describes declarations or observed traffic, not route access, permissions, correctness or UI completeness. A route without matching UI URL is not itself a defect.',limitations:'Exact redacted URL comparison only; different queries or fragments may appear equal; no template matching, external references, full OpenAPI validation, form control or submitter overrides, child frames, shadow roots or earlier traffic. URL paths can contain secrets; query and fragment values are redacted.'}};
}
function declarationsRuntime({maxNodes,maxItems},domView=domReader()){let n=document.documentElement,visited=0,items=[],truncated=false;while(n&&visited<maxNodes&&items.length<maxItems){visited++;if(domView(n).nodeType===1){const tag=domView(n).tagName?.toLowerCase();if(tag==='a'||tag==='link'||tag==='form'){let raw=tag==='form'?(domView(n).getAttribute('action')||location.href):domView(n).getAttribute('href');if(raw&&raw.length<=4096){try{const u=new URL(raw,document.baseURI);if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password){if(u.search)u.search='?<redacted>';if(u.hash)u.hash='#<redacted>';items.push({url:u.href,kind:tag==='a'?'link':tag==='link'?'link-rel':'form',method:tag==='form'?(domView(n).getAttribute('method')||'get').slice(0,20):null,rel:(domView(n).getAttribute('rel')||'').slice(0,100),type:(domView(n).getAttribute('type')||'').slice(0,100),download:domView(n).hasAttribute('download')});}}catch{}}} }if(domView(n).firstChild){n=domView(n).firstChild;continue;}while(n&&n!==document.documentElement&&!domView(n).nextSibling)n=domView(n).parentNode;if(n===document.documentElement){n=null;break;}n=domView(n)?.nextSibling;}if(n)truncated=true;return {items,truncated};}
export function installRoutes046Methods(clientClass){
 clientClass.prototype.diagnoseRoutes=async function(tabId,input={}){
  const o=validateRoutes046Input(input);
  const {maxNodes,maxItems,maxBytes,includePerformance,responseHandle,frameTarget}=o;
  const analysis={openapiText:o.openapiText,linkHeaders:o.linkHeaders,maxItems,maxBytes,details:o.details};
  if(frameTarget){
   const frame=await runSelectedFrame(this,tabId,frameTarget,{maxNodes,maxItems,maxBytes:maxBytes-2048,includePerformance},
    `options=>{
     if(!['http:','https:'].includes(location.protocol)||location.href.length>8192)return {state:'unavailable'};
     const url=new URL(location.href);url.username='';url.password='';url.search='';url.hash='';
     return {state:'observed',baseURL:url.href,discovery:(${withDOMReader(discoveryRuntime,1)})(options)};
    }`);
   if(frame.state!=='observed')return {kind:'route-diagnosis',state:frame.state,frameTarget,
    coverage:{scope:'selected-child-document',truncated:true,requestsMade:0},
    next:frame.state==='source-changed'?'Refresh frameSummary and select the intended document again.':'Select an HTTP(S) child document with an available bounded URL.'};
   const result=analyzeRoutes046({...analysis,baseURL:frame.baseURL,discovery:{items:frame.discovery.items,coverage:{truncated:frame.discovery.truncated}}});
   result.coverage.discovery={truncated:frame.discovery.truncated,scope:'selected child document light DOM and optional resource timing',visitedNodes:frame.discovery.visited,performance:frame.discovery.performanceState};
   return {...result,state:'observed',frameTarget};
  }
  const before=await readTargetIdentity(this,tabId,'pre-read-identity');
  const discovery=await this.discoverRoutes(tabId,{maxItems,maxBytes,maxNodes,includePerformance,responseHandle});
  const dom=await runTargetRead(this,tabId,`return target.evaluate(${withDOMReader(declarationsRuntime,1)},${scriptValue({maxNodes,maxItems})});`);
  const after=await readTargetIdentity(this,tabId,'post-read-identity');
  if(before.url!==after.url||before.document!==after.document)throw Error('Diagnosis source document changed');
  const result=analyzeRoutes046({...analysis,baseURL:before.url,discovery,declarations:dom.items});
  result.coverage.truncated||=dom.truncated;
  result.coverage.discovery={truncated:!!discovery.coverage?.truncated,scope:'existing discoverRoutes coverage applies'};
  return result;
 };
}


