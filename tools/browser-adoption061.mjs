import {scriptValue} from './script-data.mjs';
import {createHash} from 'node:crypto';
import {mkdir,realpath,writeFile} from 'node:fs/promises';
import {readBounded061} from './read061-diagnostic.mjs';
import path from 'node:path';
import {parseSafeXML087} from './safe-xml087.mjs';
import {domNative057} from './dom-native057.mjs';
import {withArtifact} from './browser-exports.mjs';
import {compareVisual} from './parity-artifacts.mjs';
import {readBoundedJSON} from './bounded-json.mjs';
import {dataError066,dataProperty066,stringifyData066} from './data-boundary066.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {targetReadError} from './browser-read-failure.mjs';
import {sliceUTF16,splitsSurrogatePair} from './utf16-slice.mjs';
import {attachMcpSchemaId085} from './browser-entry-contract085.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';

const hash=s=>createHash('sha256').update(s).digest('hex');
const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const same=(a,b)=>a?.document===b?.document&&a?.url===b?.url;
const url=s=>{const u=new URL(s);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Explicit HTTP(S) URL without credentials required');return u.href;};
const safeURL=s=>{try{const u=new URL(s);u.username='';u.password='';u.search='';u.hash='';return u.href;}catch{return '[unavailable]';}};

// One synchronous page task; collection bounds are separate from selector matching.
export function compactBundle061(o,access){
  const clip=s=>{let out='',truncated=false;for(const c of String(s??'')){if(out.length+c.length>o.maxChars){truncated=true;break;}out+=c;}return /[\uD800-\uDFFF]/u.test(out)?{status:'invalid-unicode',truncated:true,reason:'unpaired-surrogate'}:{value:out,truncated};};
  const items=[];let bytes=0,outputTruncated=false;
  for(const r of o.reads){
    let matches,row;
    try{matches=access.query(document,r.selector);}
    catch(error){
      if(typeof DOMException!=='function'||!(error instanceof DOMException)||error.name!=='SyntaxError')throw error;
      row={id:r.id,status:'invalid-selector',errorCode:'INVALID_SELECTOR'};
    }
    if(!row)row={id:r.id,status:matches.length===1?'observed':matches.length?'ambiguous':'missing',matches:matches.length};
    if(matches?.length===1){const e=matches[0];
      if(r.kind==='text'){
        let n=access.prop(e,'firstChild'),seen=0,text='',reason=null;const stack=[];
        while(n&&seen<o.maxNodes){seen++;const next=access.prop(n,'nextSibling'),skip=access.prop(n,'nodeType')===1&&['SCRIPT','STYLE'].includes(access.prop(n,'tagName'));const child=skip?null:access.prop(n,'firstChild');
          if(access.prop(n,'nodeType')===3){
            const length=Object.getOwnPropertyDescriptor(CharacterData.prototype,'length').get.call(n),take=Math.min(length,o.maxChars-text.length);
            text+=CharacterData.prototype.substringData.call(n,0,take);
            if(take<length){reason='text-budget';break;}
          }
          if(child){if(next)stack.push(next);n=child;}else n=next||stack.pop()||null;
        }
        if(!reason&&n)reason='node-budget';
        if(reason&&/[\uD800-\uDBFF]$/.test(text))text=text.slice(0,-1);
        if(/[\uD800-\uDFFF]/u.test(text))row={...row,status:'invalid-unicode',visited:seen,truncated:true,reason:'unpaired-surrogate'};
        else row={...row,value:text,visited:seen,truncated:reason!==null,...(reason?{reason}:{})};
      }else if(r.kind==='attribute'){const v=access.attr(e,r.attribute);row={...row,...(v===null?{value:null,truncated:false}:clip(v))};}
      else if(r.kind==='box'){const b=access.boxOf(e);row.value={x:b.x,y:b.y,width:b.width,height:b.height};}
      else if(r.kind==='value'){
        let v=null;
        if(e instanceof HTMLInputElement){const t=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'type').get.call(e);if(['password','hidden'].includes(t))row.status='sensitive-type-excluded';else v=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').get.call(e);}
        else if(e instanceof HTMLTextAreaElement)v=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').get.call(e);
        else row.status='unsupported-element';
        if(v!==null)row={...row,...clip(v)};
      }
    }
    const size=new TextEncoder().encode(JSON.stringify(row)).length;
    if(bytes+size>o.maxBytes){outputTruncated=true;break;}bytes+=size;items.push(row);
  }
  const resolved=items.filter(item=>item.status==='observed'&&!item.truncated).length;
  const unresolved=items.length-resolved;
  return {identity:{url:location.href,document:String(performance.timeOrigin)},items,coverage:{
   requested:o.reads.length,returned:items.length,resolved,unresolved,itemsBytes:bytes,outputTruncated,
   truncated:outputTruncated||unresolved>0,
   incompleteReasons:[...(outputTruncated?['output-byte-budget']:[]),...(unresolved?['unresolved-or-partial-items']:[])]
  },limits:'Unique selected main-document elements only; no frames/shadow traversal. Selector matching and native input values can materialize more data than returned. Page prototypes may be modified; no atomic application/server snapshot.'};
}

const compactReadId=/^[-\w]{1,64}(?![\s\S])/;
const compactAttribute=/^[-:\w]{1,128}(?![\s\S])/;
const compactSelectorLimit=512;
const compactResultLimit=1048576;
const compactReadKinds=['text','attribute','box','value'];

function validCompactSelector(selector){
  return typeof selector==='string'&&selector.length>0&&selector.length<=2*compactSelectorLimit&&
    Buffer.byteLength(selector)<=4*compactSelectorLimit&&Array.from(selector).length<=compactSelectorLimit;
}

function bundleOptions(o, maxResultBytes){
  if(o&&typeof o==='object'&&!Object.hasOwn(o,'reads'))throw schemaFailure082([
   {instancePath:'',keyword:'required',params:{missingProperty:'reads'}}
  ],{method:'readCompactBundle'});
  if(!o||Object.keys(o).some(k=>!['reads','maxChars','maxNodes','maxBytes','maxResultBytes'].includes(k))||!Array.isArray(o.reads)||!integer(o.reads.length,1,32)||!integer(o.maxChars??2000,1,10000)||!integer(o.maxNodes??500,1,5000)||!integer(o.maxBytes??65536,1024,262144)||maxResultBytes!==undefined&&!integer(maxResultBytes,1024,compactResultLimit))throw Object.assign(Error('Invalid compact bundle bounds'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
  const ids=new Set();for(const r of o.reads){if(!r||Object.keys(r).some(k=>!['id','kind','selector','attribute'].includes(k))||typeof r.id!=='string'||!compactReadId.test(r.id)||ids.has(r.id)||!compactReadKinds.includes(r.kind)||!validCompactSelector(r.selector)||r.kind==='attribute'&&(typeof r.attribute!=='string'||!compactAttribute.test(r.attribute))||r.kind!=='attribute'&&r.attribute!==undefined)throw Object.assign(Error('Invalid compact read'),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});ids.add(r.id);}
  return {reads:o.reads,maxChars:o.maxChars??2000,maxNodes:o.maxNodes??500,maxBytes:o.maxBytes??65536};
}

function compactResult(r,itemsLimitBytes,maxResultBytes){
 const coverage={...r.coverage,itemsLimitBytes,resultBytes:0,...(maxResultBytes===undefined?{}:{resultLimitBytes:maxResultBytes})};
 const result={...r,kind:'compact-bundle',coverage};
 // Measure the full library JSON including the decimal byte count itself.
 const withoutCount=Buffer.byteLength(JSON.stringify(result))-1;
 let bytes=withoutCount+1;
 while(bytes!==withoutCount+String(bytes).length)bytes=withoutCount+String(bytes).length;
 coverage.resultBytes=bytes;
 if(maxResultBytes!==undefined&&bytes>maxResultBytes)
  throw Object.assign(dataError066('bytes-budget',{phase:'output',field:'maxResultBytes',limit:maxResultBytes,observed:bytes}),{effectUnknown:false});
 return result;
}

function compactReadError(message,tabId,stage,category,claimPresent,cause){
 return Object.assign(Error(message,cause?{cause}:undefined),{
  code:'READ_OPERATION_FAILED',tabId,effectUnknown:false,
  readDiagnostic:{stage,category,claim:claimPresent?'present-locally':'unverified'}
 });
}

const knownCompactSource=s=>typeof s?.document==='string'&&s.document.length>0&&typeof s?.url==='string'&&s.url.length>0;

export const adoption061Methods={
  async readCompactBundle(tabId,options={}){
    const maxResultBytes=options?.maxResultBytes,o=bundleOptions(options,maxResultBytes);
    if(!this.leases?.has(tabId))throw Error('Claim required');
    const guard=originalClaimGuard083(this,tabId);
    let stage='pre-read-identity',before,r,after;
    try{
      before=await this.identity(tabId);
      stage='target-preparation';
      guard.check();
      const code=await this.targetCode(tabId,`return target.evaluate(o=>(${compactBundle061.toString()})(o,(${domNative057.toString()})()),${scriptValue(o)});`);
      stage='read-command';
      guard.check();
      r=await this.run(code,{admissionGuard:guard.check});
      stage='post-read-identity';
      guard.check();
      after=await this.identity(tabId);
      guard.check();
    }catch(cause){
      try{guard.check();}catch{throw compactReadError('Compact read claim changed',tabId,stage,'source-unverified',false,cause);}
      throw await targetReadError(this,tabId,stage,cause,guard.lease);
    }
    if(![before,after,r?.identity].every(knownCompactSource))
      throw compactReadError('Compact read source could not be verified',tabId,stage,'source-unverified',true);
    if(!same(before,after)||!same(before,r.identity))
      throw compactReadError('Compact read source changed',tabId,!same(before,after)?stage:'read-command','source-changed',true);
    return compactResult(r,o.maxBytes,maxResultBytes);
  },
  async startupStatus(tabId,{verifyConnection=true}={}){
    if(typeof verifyConnection!=='boolean')throw Error('Invalid connection choice');
    const status=await this.doctor(verifyConnection?tabId:undefined,{browser:verifyConnection,configuration:true,versions:true,timings:true});
    return {kind:'startup-status',...browserQuickStart({task:'read'}),status,meaning:'On-demand diagnosis; does not attach, navigate, change permissions or prove another method works.'};
  },
  async auditPages(tabId,{urls=[],sitemap,outputDirectory,capture=false,maxPages=5,maxChars=1000,timeoutMs=20000,acknowledgeNavigation=false}={}){
    if(!this.leases?.get(tabId)?.owned||acknowledgeNavigation!==true)throw Error('Task-owned tab and acknowledgeNavigation:true required');
    const guard=originalClaimGuard083(this,tabId,{requireOwned:true});
    if(!Array.isArray(urls)||urls.length>20||!integer(maxPages,1,20)||!integer(maxChars,1,10000)||!integer(timeoutMs,1000,60000)||typeof capture!=='boolean'||capture&&!outputDirectory)throw Error('Invalid audit options');
    let list=urls.map(url),sitemapCoverage=null;
    if(outputDirectory){if(!path.isAbsolute(outputDirectory))throw Error('Absolute fresh output directory required');await mkdir(outputDirectory,{recursive:false,mode:0o700});}
    if(sitemap){if(!outputDirectory||!sitemap.url)throw Error('Sitemap requires URL and fresh output directory');
      const source=await this.effectIdentity(tabId,guard),u=url(sitemap.url);
      if(new URL(u).origin!==new URL(source.url).origin)throw Error('Sitemap fetch must be same origin as owned page');
      const output=path.join(outputDirectory,'sitemap.xml'),maxBytes=2*1024*1024;
      const r=await this.authenticatedFetch(tabId,u,{output,maxBytes,timeoutMs:Math.min(timeoutMs,30000)},{source,guard});if(!r.httpOK)throw Error('Sitemap HTTP failure; artifact retained');
      const bytes=await readBounded061(output,maxBytes);if(bytes.length!==r.artifact.bytes||hash(bytes)!==r.artifact.sha256)throw Error('Sitemap artifact changed');const xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes);if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Sitemap declarations unsupported');
      const d=parseSafeXML087(xml,{ignoreAttributes:true});const entries=d.urlset?.url;const rows=entries===undefined?[]:Array.isArray(entries)?entries:[entries];
      const from=rows.slice(0,1000).map(x=>url(x.loc));if(from.some(x=>new URL(x).origin!==new URL(u).origin))throw Error('Cross-origin sitemap entries require explicit URL list');list.push(...from);sitemapCoverage={entries:rows.length,truncated:rows.length>1000,indexUnsupported:!!d.sitemapindex};
    }
    list=[...new Set(list)];if(!list.length)throw Error('At least one explicit URL or urlset entry required');
    const pages=[];let stop='complete';
    for(const [index,u] of list.slice(0,maxPages).entries()){
      try{guard.check();}catch{stop='lease-changed';break;}
      const code=`const events=[];const safe=s=>{try{const u=new URL(s);u.username='';u.password='';u.search='';u.hash='';return u.href;}catch{return '[unavailable]'}};const push=x=>{if(events.length<100)events.push(x)};const onConsole=m=>{if(['error','warning'].includes(m.type()))push({kind:'console',type:m.type()})};const onFail=r=>push({kind:'request-failed',url:safe(r.url())});const onResponse=r=>{if(r.status()>=400)push({kind:'http-error',status:r.status(),url:safe(r.url())})};target.on('console',onConsole);target.on('requestfailed',onFail);target.on('response',onResponse);try{const response=await target.goto(${scriptValue(u)},{waitUntil:'domcontentloaded',timeout:${timeoutMs}});const state=await target.evaluate(o=>{const splitsSurrogatePair=${splitsSurrogatePair.toString()};const clip=${sliceUTF16.toString()};const text=String(document.body?.innerText??'');const prefix=clip(text,0,o.maxChars);return {identity:{url:location.href,document:String(performance.timeOrigin)},title:document.title,text:prefix,textTruncated:prefix.length<text.length,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio}};},${scriptValue({maxChars})});return {state,status:response?.status()??null,events,coverage:{eventLimit:100,eventsAtLimit:events.length===100,scope:'Events delivered to this Page through domcontentloaded and selected state read; later or other-target events may be absent'}};}finally{target.off('console',onConsole);target.off('requestfailed',onFail);target.off('response',onResponse);}`;
      try{const r=await this.run(await this.targetCode(tabId,code),{timeoutMs:timeoutMs+10000,admissionGuard:guard.check,sensitiveCode:true}),after=await this.identity(tabId);guard.check();if(!same(after,r?.state?.identity))throw Error('Audit document changed');
        const text=r.state.text,title=sliceUTF16(r.state.title,0,512);if(!text.isWellFormed()||!title.isWellFormed())throw Error('Audit text contains an unpaired Unicode surrogate');const p={index,requestedURL:safeURL(u),observedURL:safeURL(after.url),
   destination:{matchesRequest:u===after.url,requestedRedacted:safeURL(u)!==u,observedRedacted:safeURL(after.url)!==after.url},
   state:'observed',status:r.status,title,titleTruncated:r.state.title.length>title.length,textSha256:hash(text),textChars:text.length,textTruncated:r.state.textTruncated,textPrefixBoundary:'unicode-code-point-in-utf16',viewport:r.state.viewport,events:r.events,coverage:r.coverage};
        if(capture){
          guard.check();
          const output=path.join(outputDirectory,`page-${index}.png`);
          const result=await this.captureParityVisual(tabId,{output,mode:'viewport',acknowledgeCost:true});
          const {identity,kind,environment,coverage,clip,startedAt,finishedAt,clockDomain,dimensions,bytes,sha256,warnings}=result;
          p.capture={kind,output,identity:identity?{document:identity.document,url:safeURL(identity.url)}:null,environment,coverage,clip,startedAt,finishedAt,clockDomain,dimensions,bytes,sha256,warnings};
          let claimCurrent=true;try{guard.check();}catch{claimCurrent=false;}
          if(!same(identity,after)||!claimCurrent){p.state='partial';p.captureAssociation='source-changed';stop='capture-source-changed';pages.push(p);break;}
          p.captureAssociation='same-observed-document';
        }
        pages.push(p);
      }catch{pages.push({index,requestedURL:safeURL(u),state:'unverified',navigationEffectUnknown:true});stop='operation-unknown';break;}
    }
    const report={kind:'site-audit061',pages,coverage:{requested:list.length,observed:pages.filter(x=>x.state==='observed').length,truncated:stop!=='complete'||pages.some(x=>x.state!=='observed'||x.titleTruncated||x.textTruncated||x.coverage?.eventsAtLimit)||pages.length<list.length||!!sitemapCoverage?.truncated||!!sitemapCoverage?.indexUnsupported,stop,sitemap:sitemapCoverage},limits:'Selected pages only; no whole-site guarantee or native printer/clipboard verification. Navigation may execute site code and alter state. URLs omit query/fragment; source index retains list mapping. Text digests cover bounded prefixes. Redirects, dynamic data, fonts and timings constrain comparison.'};
    if(outputDirectory){report.reportPath=path.join(outputDirectory,'audit.json');await writeFile(report.reportPath,stringifyData066(report,{maxBytes:2*1024*1024,phase:'output'}),{flag:'wx',mode:0o600});}return report;
  }
};

export function browserQuickStart({task='read',failureCode}={}){
  if(!['read','interact','extract','diagnose'].includes(task)||failureCode!==undefined&&(typeof failureCode!=='string'||!/^[-\w]{1,80}$/.test(failureCode)))throw Error('Invalid quick-start choice');
  const methods={read:['readCompactBundle','reader'],interact:['semanticControls','semanticAction'],extract:['runSiteAdapter','extract'],diagnose:['startupStatus','inspectPageMechanics']};
  const mcpMethods={read:['browser.readPage'],interact:['browser.semanticControls','browser.semanticAction'],extract:['browser.readPage','browser.runSiteAdapter'],diagnose:['browser.pageReadiness','browser.inspectPageMechanics']};
  return {kind:'browser-quick-start',task,entry:'CATALOG.md',releaseEntry:'RELEASE.json',methods:methods[task].map(name=>'browser.'+name),methodNames:methods[task],steps:['Use an existing authorized connection; attach only if needed.','Claim the intended tab; use your own tab for navigation or effects.','Discover one exact method/schema, execute and assess coverage/effects.','Close owned disposable tabs and detach only your session.'],
   mcp:{catalogue:{surface:'mcp',family:'gateway'},attachSchema:attachMcpSchemaId085,
    existingTab:['browser.tabs','browser.claim'],newTab:'browser.open',methods:mcpMethods[task],
    scopedProvider:{provider:'playwright-extension-pages',open:{waitUntil:'commit'},next:'Use ordinary open followed by pageReadiness in the same claimed tab. Inspect the provider fit of any native operation separately.'}},
   ...(failureCode?{failure:{code:failureCode,hint:/TOKEN|AUTH/.test(failureCode)?'Check local extension enrollment and actual authentication separately; do not print credentials.':/CONNECT|TIMEOUT/.test(failureCode)?'Check browser/connection and possible consent; do not infer a site block or replay an uncertain action.':'Inspect the selected operation receipt and narrowly scoped doctor output before retry.'}}:{}),limits:'Guidance only; no implicit setup, browser launch, new permission or runtime verification.'};
}

function checkAuditPageIndices(report){
  const indices=new Set();
  for(const page of report.pages){
    const index=page?.index;
    if(!Number.isSafeInteger(index)||index<0||index>20||indices.has(index))throw Error('Unique numeric site audit page indices required');
    indices.add(index);
  }
}

async function scopedCapture(capture,source,root){
  if(root!==undefined&&!path.isAbsolute(root))throw Error('Absolute artifact root required');
  root??=typeof source==='string'?path.dirname(path.resolve(source)):null;
  if(!root||!path.isAbsolute(capture.output)||!Number.isSafeInteger(capture.bytes)||capture.bytes<1||!/^([a-f0-9]{64})$/.test(capture.sha256??''))throw Error('Capture root, path and evidence required');
  const base=await realpath(root);
  const originalRoot=typeof source==='string'?path.dirname(path.resolve(source)):null;
  let candidate=capture.output;
  if(originalRoot&&path.resolve(root)!==originalRoot){
    const relative=path.relative(originalRoot,candidate);
    if(relative&&!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative))candidate=path.join(root,relative);
  }
  const resolved=await realpath(candidate);
  const relative=path.relative(base,resolved);
  if(!relative||relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))throw Error('Capture is outside the approved root');
  return resolved;
}

function eventSummary(page) {
 const counts=new Map();
 if(!Array.isArray(page.events)||page.events.length>100)return null;
 for(const e of page.events){
  let key;
  if(e?.kind==='console'&&['warning','error'].includes(e.type))key='console:'+e.type;
  else if(e?.kind==='http-error'&&integer(e.status,400,599)&&typeof e.url==='string')key='http:'+e.status+' '+safeURL(e.url);
  else if(e?.kind==='request-failed'&&typeof e.url==='string')key='request-failed '+safeURL(e.url);
  else return null;
  counts.set(key,(counts.get(key)??0)+1);
 }
 return counts;
}
function compareEvents(p,q) {
 const a=eventSummary(p),b=eventSummary(q);
 if(!a||!b)return {changed:null,complete:false,delta:[]};
 const delta=[...new Set([...a.keys(),...b.keys()])].sort()
  .filter(key=>a.get(key)!==b.get(key))
  .map(key=>({key,baseline:a.get(key)??0,current:b.get(key)??0}));
 const complete=[p,q].every(x=>x.coverage?.eventsAtLimit===false&&x.events.length<100);
 return {changed:delta.length?true:complete?false:null,complete,delta};
}
function pairAudits(a,b,mapping) {
 const pairs=new Map(),claimed=new Set();
 if(mapping!==undefined){
  if(!Array.isArray(mapping)||!mapping.length||mapping.length>20)throw Error('Explicit page pairs required');
  for(const entry of mapping){
   const q=b.pages.find(p=>p.index===entry?.currentIndex);
   if(!q||!a.pages.some(p=>p.index===entry?.baselineIndex)||pairs.has(entry.baselineIndex)||claimed.has(q.index))
    throw Error('Map each existing audit page at most once');
   pairs.set(entry.baselineIndex,{q,matching:'caller-mapped'});claimed.add(q.index);
  }
  return pairs;
 }
 const clear=p=>p?.destination?.requestedRedacted===false&&typeof p.requestedURL==='string'&&
   safeURL(p.requestedURL)!=='[unavailable]'&&safeURL(p.requestedURL)===p.requestedURL;
 for(const p of a.pages){
  if(!clear(p))continue;
  const same=r=>clear(r)&&p.requestedURL===r.requestedURL;
  const matches=b.pages.filter(same);
  if(a.pages.filter(same).length!==1||matches.length!==1)continue;
  const q=matches[0];
  pairs.set(p.index,{q,matching:'unique-requested-url'});claimed.add(q.index);
 }
 for(const p of a.pages)if(!pairs.has(p.index)){
  const q=b.pages.find(r=>r.index===p.index&&!claimed.has(r.index));
  if(q)pairs.set(p.index,{q,matching:'index-only-unverified'});
 }
 return pairs;
}

export async function compareSiteAudits({baseline,current,baselineArtifactRoot,currentArtifactRoot,visualOutputDirectory,pagePairs}={}){
 const read=source=>typeof source==='string'?readBoundedJSON(source,{maxBytes:2*1024*1024}):
    JSON.parse(stringifyData066(source,{maxBytes:2*1024*1024,phase:'input'}));
  const a=await read(baseline),b=await read(current);
  if(!a||!b||a.kind!=='site-audit061'||b.kind!=='site-audit061'||!Array.isArray(a.pages)||!Array.isArray(b.pages)||a.pages.length>20||b.pages.length>20)throw Error('Bounded site audit reports required');
  checkAuditPageIndices(a);checkAuditPageIndices(b);
  if(visualOutputDirectory){if(!path.isAbsolute(visualOutputDirectory))throw Error('Absolute fresh visual directory required');await mkdir(visualOutputDirectory,{mode:0o700});}
  const pages=[],pairs=pairAudits(a,b,pagePairs);
  for(const p of a.pages){
    const {q,matching}=pairs.get(p.index)??{};
    if(!q){pages.push({index:p.index,state:'missing',textChanged:null,titleChanged:null,statusChanged:null});continue;}
    const observed=p.state==='observed'&&q.state==='observed';
    const prefixOnly=p.textTruncated===true||q.textTruncated===true;
    const comparableText=observed&&typeof p.textSha256==='string'&&typeof q.textSha256==='string'&&
      (prefixOnly?p.textPrefixBoundary==='unicode-code-point-in-utf16'&&q.textPrefixBoundary===p.textPrefixBoundary&&Number.isSafeInteger(p.textChars)&&p.textChars===q.textChars:p.textTruncated===false&&q.textTruncated===false);
    const measuredTitle=page=>typeof page.title==='string'&&(page.titleTruncated===false||page.titleTruncated===undefined&&page.title.length<512);
    const matched=x=>x.destination?.matchesRequest===true&&typeof x.requestedURL==='string'&&
      safeURL(x.requestedURL)===x.requestedURL&&x.observedURL===x.requestedURL;
    const targetVerified=observed&&matching!=='index-only-unverified'&&matched(p)&&matched(q);
    const eventDelta=observed?compareEvents(p,q):{changed:null,complete:false,delta:[]};
    const pair={index:p.index,currentIndex:q.index,state:!observed?'unverified':targetVerified?'compared':'destination-unverified',
      baselineURL:safeURL(p.requestedURL),currentURL:safeURL(q.requestedURL),matching,targetVerified,
      baselineDestination:safeURL(p.observedURL),currentDestination:safeURL(q.observedURL),
      destinationChanged:observed&&p.observedURL&&q.observedURL&&
        (p.destination?.matchesRequest!==q.destination?.matchesRequest||safeURL(p.observedURL)!==safeURL(q.observedURL))?
        true:targetVerified&&matching==='unique-requested-url'?false:null,
      eventsChanged:eventDelta.changed,events:eventDelta,
      textChanged:comparableText?p.textSha256!==q.textSha256:null,
      textScope:comparableText?(prefixOnly?'equal-length-observed-prefixes':'complete-captured-text'):'unavailable-or-incompatible',
      titleChanged:observed&&measuredTitle(p)&&measuredTitle(q)?p.title!==q.title:null,
      statusChanged:observed&&Number.isSafeInteger(p.status)&&Number.isSafeInteger(q.status)?p.status!==q.status:null,prefixOnly};
    if(visualOutputDirectory){
      if(!p.capture||!q.capture)pair.visual={state:'unavailable-or-incompatible'};
      else try{pair.visual=await compareVisual({baseline:await scopedCapture(p.capture,baseline,baselineArtifactRoot),current:await scopedCapture(q.capture,current,currentArtifactRoot),baselineEvidence:{bytes:p.capture.bytes,sha256:p.capture.sha256},currentEvidence:{bytes:q.capture.bytes,sha256:q.capture.sha256},baselineEnvironment:p.capture.environment,currentEnvironment:q.capture.environment,output:path.join(visualOutputDirectory,`diff-${p.index}.png`)});}
      catch{pair.visual={state:'unavailable-or-incompatible'};}
    }
    pages.push(pair);
  }
  const addedIndices=b.pages.filter(x=>!pages.some(y=>y.currentIndex===x.index)).map(x=>x.index);
  const complete=report=>report.pages.length>0&&report.coverage?.observed===report.pages.length&&
    report.coverage?.requested===report.pages.length&&report.coverage?.truncated===false;
  const partial=!complete(a)||!complete(b)||addedIndices.length>0||
    pages.some(x=>x.state!=='compared'||!x.events?.complete||x.prefixOnly||x.textChanged===null||x.titleChanged===null||x.statusChanged===null||visualOutputDirectory&&x.visual?.state!=='compared');
  return {kind:'site-audit-comparison061',pages,addedIndices,partial,limits:'Unique unredacted requests or explicit pagePairs determine counterparts. Index alone is unverified. Event deltas cover only observations in the bounded window and use redacted URLs. Null marks missing or incompatible observations. A comparison of equal-length text prefixes or captured pixels does not establish equivalence of complete pages.'};
}

const i=(minimum,maximum)=>({type:'integer',minimum,maximum}),s={type:'string',minLength:1};
export const adoption061Schemas={
  readCompactBundle:{type:'object',additionalProperties:false,required:['reads'],properties:{
    reads:{type:'array',minItems:1,maxItems:32,items:{
      type:'object',additionalProperties:false,required:['id','kind','selector'],properties:{
        id:{...s,maxLength:64,pattern:compactReadId.source,description:'Unique within the bundle; checked at runtime.'},
        kind:{enum:compactReadKinds},
        selector:{...s,maxLength:compactSelectorLimit,description:'Unicode code points; runtime also bounds the selector to 2048 UTF-8 bytes.'},
        attribute:{...s,maxLength:128,pattern:compactAttribute.source}
      },
      if:{required:['kind'],properties:{kind:{const:'attribute'}}},
      then:{required:['attribute']},else:{not:{required:['attribute']}}
    }},
    maxChars:i(1,10000),maxNodes:i(1,5000),
    maxBytes:{...i(1024,262144),description:'UTF-8 bytes summed over individually serialized items. Excludes JSON envelope and source identity.'},
    maxResultBytes:{...i(1024,compactResultLimit),description:'Optional ceiling for the complete library JSON result. Exceeding it rejects delivery; excludes outer CLI/MCP envelope.'}
  }},
  startupStatus:{type:'object',additionalProperties:false,properties:{verifyConnection:{type:'boolean'}}},
  auditPages:{type:'object',additionalProperties:false,required:['acknowledgeNavigation'],properties:{urls:{type:'array',maxItems:20,items:s},sitemap:{type:'object',additionalProperties:false,required:['url'],properties:{url:s}},outputDirectory:s,capture:{type:'boolean'},maxPages:i(1,20),maxChars:i(1,10000),timeoutMs:i(1000,60000),acknowledgeNavigation:{const:true}}}
};
export const adoption061OfflineSchemas={browserQuickStart:{type:'object',additionalProperties:false,properties:{task:{enum:['read','interact','extract','diagnose']},failureCode:s}},compareSiteAudits:{type:'object',additionalProperties:false,required:['baseline','current'],properties:{baseline:{anyOf:[s,{type:'object'}]},current:{anyOf:[s,{type:'object'}]},visualOutputDirectory:s,baselineArtifactRoot:s,currentArtifactRoot:s,pagePairs:{type:'array',minItems:1,maxItems:20,items:{type:'object',additionalProperties:false,required:['baselineIndex','currentIndex'],properties:{baselineIndex:i(0,20),currentIndex:i(0,20)}}}}}};
export const adoption061OfflineDispatch={browserQuickStart,compareSiteAudits};
