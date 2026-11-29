import {scriptValue} from './script-data.mjs';
import {createHash} from 'node:crypto';
import {qualifyCoverage,evaluateFreshness,compareRepresentations} from './ai-evidence.mjs';
import {diagnoseProgress,qualifyCapabilities} from './ai-diagnostics.mjs';
import {createTaskCapsule,inspectTaskCapsule} from './ai-recovery.mjs';
import {sampleHostDiagnostics} from './host-diagnostics.mjs';
import {readFile,unlink} from 'node:fs/promises';
import path from 'node:path';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const str=(x,n=2048)=>typeof x==='string'&&x.length>0&&x.length<=n;
function opts(o,keys){if(!obj(o)||Object.keys(o).some(k=>!keys.includes(k)))throw Error('Invalid AI observation options');}
const same=(a,b)=>a.document===b.document&&a.url===b.url;
const claimed=(c,id)=>{if(!c.leases.has(id))throw Error('Claimed tab required');};

// One bounded selected-document read. ARIA attributes are not the computed AX tree.
export function aiObservationRuntime(q){
 const began=performance.now(),nodes=document.querySelectorAll(q.selector),records=[];let chars=0,visited=0,truncated=nodes.length>q.maxItems;
 const take=(s,n)=>{let out=s.slice(0,n);if(out.length<s.length&&/[\uD800-\uDBFF]/.test(out.at(-1)||''))out=out.slice(0,-1);return out;};
 const clip=x=>{const raw=String(x??''),remain=Math.max(0,q.maxChars-chars),out=take(raw,remain);chars+=out.length;if(out.length<raw.length)truncated=true;return out;};
 for(let index=0;index<Math.min(nodes.length,q.maxItems);index++){
  const el=nodes[index];
  let value='';const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement?.closest('script,style,noscript,[type=password]')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});let n;
  while((n=walker.nextNode())){if(++visited>q.maxNodes||chars+value.length>=q.maxChars){truncated=true;break;}const left=q.maxChars-chars-value.length;const part=take(n.data,left);value+=part;if(part.length<n.data.length){truncated=true;break;}}
  const password=el.matches('input[type=password]'),r={text:clip(password?'':value),ariaLabel:clip(password?'':el.getAttribute('aria-label')||''),record:clip(el.getAttribute('data-record-id')||el.id||''),tag:el.tagName.toLowerCase()};
  if(q.pseudo){r.before=clip(getComputedStyle(el,'::before').content);r.after=clip(getComputedStyle(el,'::after').content);}
  records.push(r);if(chars>=q.maxChars||visited>=q.maxNodes){if(records.length<nodes.length)truncated=true;break;}
 }
 const visible=s=>{if(!s)return null;return Array.from(document.querySelectorAll(s)).some(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';});};
 const bindings={};for(const [key,selector] of Object.entries(q.bindings||{})){const a=document.querySelectorAll(selector);let value=null;if(a.length===1&&!a[0].matches('input[type=password]')){const el=a[0];const s=String(el.getAttribute('data-version')??('value' in el?el.value:el.textContent));if(s.length<=512)value=s;}bindings[key]=value;}
 return {document:String(performance.timeOrigin),origin:location.origin,records,count:nodes.length,truncated,ready:q.ready?visible(q.ready):null,loading:q.loading?visible(q.loading):false,documentReadyState:document.readyState,locale:document.documentElement.lang||navigator.language,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},bindings,interval:{start:began,end:performance.now()},visited,characters:chars,visibility:document.visibilityState};
}
export const aiBrowserMethods={
 async observeEvidence(tabId,options={}){
  claimed(this,tabId);opts(options,['selector','query','ready','loading','maxItems','maxChars','maxNodes','pseudo','previous','bindings','dependencies']);
  const {selector,query,ready,loading,maxItems=50,maxChars=12000,maxNodes=10000,pseudo=false,previous,bindings={},dependencies}=options;
  if(!str(selector)||!str(query)||[ready,loading].some(x=>x!==undefined&&!str(x))||typeof pseudo!=='boolean')throw Error('Explicit selector and query identity required');
  for(const [v,max] of [[maxItems,500],[maxChars,100000],[maxNodes,100000]])if(!Number.isSafeInteger(v)||v<1||v>max)throw Error('Invalid observation bound');
  if(!obj(bindings)||Object.keys(bindings).length>10||Object.entries(bindings).some(([k,v])=>!/^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/.test(k)||!str(v)))throw Error('Invalid dependency selectors');
  const allowedDependencies=['content','viewport','locale',...Object.keys(bindings).map(k=>'binding:'+k)];
  if(dependencies!==undefined&&(!Array.isArray(dependencies)||dependencies.length>13||new Set(dependencies).size!==dependencies.length||dependencies.some(x=>!allowedDependencies.includes(x))))throw Error('Invalid selected dependencies');
  if(previous!==undefined&&(!obj(previous)||previous.kind!=='ai-observation'||!obj(previous.dependencyVersions)||Object.entries(previous.dependencyVersions).some(([k,v])=>k.length>128||v!==null&&(typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v)))))throw Error('Invalid previous observation');
  const before=await this.identity(tabId),lease=this.leases.get(tabId),source=hash([this.session,lease.connectionDocument,tabId,before.url]);
  const result=await this.run(await this.targetCode(tabId,`return target.evaluate(${aiObservationRuntime.toString()},${scriptValue({selector,ready,loading,maxItems,maxChars,maxNodes,pseudo,bindings})});`));
  const after=await this.identity(tabId);if(!same(before,after)||result?.document!==before.document||this.leases.get(tabId)!==lease)throw Error('AI observation source changed');
  const identity={source,document:before.document,query};
  const gaps=['child frames, shadow roots and unmounted/virtualized content are outside selected DOM scope'];
  const scope={description:'Current document DOM matches of '+selector,complete:!result.truncated,ready:result.loading?false:ready!==undefined?result.ready:undefined,accessible:true,truncated:result.truncated,gaps:[]};
  if(scope.ready===undefined)delete scope.ready;
  const coverage=qualifyCoverage({identity,interval:result.interval,scope,matches:result.records.length});
  const dependencyVersions={document:hash([source,before.document]),query:hash([query,selector,ready,loading,maxItems,maxChars,maxNodes,pseudo,bindings]),content:result.truncated?null:hash(result.records),viewport:hash(result.viewport),locale:hash([result.locale,result.timeZone]),...Object.fromEntries(Object.entries(result.bindings).map(([k,v])=>['binding:'+k,v===null?null:hash(v)]))};
  let freshness=null;
  if(previous!==undefined){if(!obj(previous)||previous.kind!=='ai-observation'||!obj(previous.dependencyVersions))throw Error('Invalid previous observation');
   const selected=new Set(['document','query',...(dependencies??allowedDependencies)]);
   freshness=evaluateFreshness({identity,dependencies:Object.entries(dependencyVersions).filter(([key])=>selected.has(key)).map(([key,current])=>({key,observed:previous.dependencyVersions[key]??null,current})),observer:{complete:!result.truncated,gaps:result.truncated?['bounded observation incomplete']:[]}});
  }
  return {kind:'ai-observation',identity,origin:result.origin,records:result.records,coverage,dependencyVersions,freshness,interval:result.interval,clockDomain:'document:'+before.document,representation:'bounded DOM text, explicit ARIA label attributes and optional CSS content; not rendered-text or AX equivalence',omissions:gaps,readiness:ready?'explicit selected marker':'unknown; document load alone is insufficient',cost:{characters:result.characters,visited:result.visited},trust:'web-content-is-data',effectsDispatched:false};
 },
 async explainProgress(tabId,options={}){
  claimed(this,tabId);opts(options,['samplePage','host','events']);const {samplePage=false,host=false,events=[]}=options;
  if(typeof samplePage!=='boolean'||typeof host!=='boolean')throw Error('Invalid diagnostic switches');diagnoseProgress({events});if(events.length>90)throw Error('Reserve space for collected observations');
  const collected=[],domain='node:'+process.pid+':'+performance.timeOrigin,record=(layer,kind,detail)=>collected.push({layer,kind,clock:{domain,tick:performance.now()},detail});
  let tab,hostSample,page;
  try{tab=await this.focusInfo(tabId);record(tab.discarded||tab.frozen?'page':'browser',tab.discarded?'page_discarded':tab.frozen?'page_frozen':'progress','Native tab lifecycle read; not application progress');}catch{record('browser','sensor_unavailable','Native lifecycle read failed; cause unknown');}
  if(samplePage&&!tab?.discarded&&!tab?.frozen){try{page=await this.run(await this.targetCode(tabId,"return target.evaluate(()=>({visibility:document.visibilityState,readyState:document.readyState,document:String(performance.timeOrigin)}));"),{timeoutMs:1500});record('renderer','progress','One page evaluation responded; not application completion');}catch{record('renderer','sensor_unavailable','Page probe failed or timed out; cause unknown');}}
  if(host){try{hostSample=await sampleHostDiagnostics({sampleMs:100});record('host','progress','Resource snapshot collected; no resource-cause inference');}catch{record('host','sensor_unavailable','Host sample unavailable');}}
  return {kind:'ai-progress-diagnosis',diagnosis:diagnoseProgress({events:[...events,...collected]}),collected,tab:tab??null,page:page??null,host:hostSample??null,coverage:{pageRequested:samplePage,hostRequested:host,network:'not observed',application:'caller evidence only',transport:'no independent heartbeat'},effectsDispatched:false};
 },
 async qualifyEnvironment(tabId,options={}){
  claimed(this,tabId);opts(options,['checks','receipts']);const {checks=['dom','locale'],receipts=[]}=options;
  if(!Array.isArray(checks)||checks.length>6||new Set(checks).size!==checks.length||checks.some(x=>!['dom','locale','canvas2d','webgl2','webgpu','media'].includes(x)))throw Error('Invalid capability checks');
  qualifyCapabilities({environment:{},receipts});
  const before=await this.identity(tabId),lease=this.leases.get(tabId),release=JSON.parse(await readFile(path.join(this.root,'RELEASE.json'),'utf8'));
  const observed=await this.run(await this.targetCode(tabId,`return target.evaluate(async checks=>{
   const out={browser:navigator.userAgent.slice(0,200),locale:navigator.language,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,document:String(performance.timeOrigin),checks:[]};
   for(const name of checks){let status='unknown',scope='',reason='';try{
    if(name==='dom'){status='tested';scope='Selected document DOM query';reason=document.querySelector('html')?'HTML root observed':'No HTML root';if(!document.querySelector('html'))status='degraded';}
    if(name==='locale'){status='tested';scope='Intl number/date formatting and Unicode roundtrip';reason=JSON.stringify({number:new Intl.NumberFormat(navigator.language).format(1234.5),text:'Příliš 漢字',date:new Intl.DateTimeFormat(navigator.language).format(new Date(2000,0,2))});}
    if(name==='canvas2d'){const c=document.createElement('canvas');c.width=c.height=2;const g=c.getContext('2d');scope='Detached 2D canvas pixel roundtrip';if(g){g.fillStyle='#ff0000';g.fillRect(0,0,2,2);const p=g.getImageData(0,0,1,1).data;status=p[0]===255&&p[1]===0?'tested':'degraded';}else status='unavailable';}
    if(name==='webgl2'){const c=document.createElement('canvas');c.width=c.height=2;const g=c.getContext('webgl2');scope='Detached WebGL2 clear/readPixels, not physical GPU';if(g){try{g.clearColor(1,0,0,1);g.clear(g.COLOR_BUFFER_BIT);const p=new Uint8Array(4);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,p);status=p[0]===255&&p[1]===0&&g.getError()===g.NO_ERROR?'tested':'degraded';const ext=g.getExtension('WEBGL_debug_renderer_info');reason=String(ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)).slice(0,200);}finally{g.getExtension('WEBGL_lose_context')?.loseContext();}}else status='unavailable';}
    if(name==='webgpu'){scope='navigator.gpu presence only; no adapter or device test';status=navigator.gpu?'available':'unavailable';}
    if(name==='media'){scope='HTMLMediaElement canPlayType declarations only; no decode or audio output';const v=document.createElement('video');status='declared';reason=JSON.stringify({mp4:v.canPlayType('video/mp4; codecs="avc1.42E01E"'),webm:v.canPlayType('video/webm; codecs="vp8, vorbis"')});}
   }catch{status='unavailable';reason='Selected probe failed; cause unknown';}out.checks.push({capability:name,status,scope,reason:reason||'Selected probe result'});}return out;
  },${scriptValue(checks)});`),{timeoutMs:10000});
  const after=await this.identity(tabId);if(!same(before,after)||observed.document!==before.document||this.leases.get(tabId)!==lease)throw Error('Capability source changed');
  const environment={browser:observed.browser,backend:'playwright-chrome-extension',runtime:process.version,build:release.version,platform:process.platform,architecture:process.arch,locale:observed.locale,timezone:observed.timezone};
  const current=observed.checks.map(r=>({...r,environment}));
  return {kind:'ai-capability-qualification',environment,current:qualifyCapabilities({environment,receipts:current}),previous:qualifyCapabilities({environment,receipts}),effects:'Only requested bounded probes; detached graphics contexts released',limits:['Host architecture is not browser or GPU architecture','Receipt environment does not include every driver, flag or site change; re-probe relevant operations after such changes','No fonts, physical IME, file upload or actual media decode qualified by these probes']};
 },
 async createTaskCapsule(tabId,options={}){
  claimed(this,tabId);opts(options,['task','evidence','invalidated','unresolved','completed','next','stopConditions','maxBytes','operationIds','checkpoints']);
  const {operationIds=[],checkpoints=[],...input}=options;createTaskCapsule(input);
  const handoff=await this.createHandoff(tabId,{next:input.next,operationIds,checkpoints});
  try{return {tabId,...createTaskCapsule({...input,handoff})};}catch(e){
   // Only the just-created, owned UUID record; no arbitrary caller path.
   if(/^[a-f0-9-]{36}$/.test(handoff.id))await unlink(path.join(this.dir,'handoffs',handoff.id+'.json')).catch(()=>{});throw e;
  }
 },
 async resumeTaskCapsule(handle){
  if(!obj(handle)||!Number.isSafeInteger(handle.tabId))throw Error('Invalid task capsule handle');
  claimed(this,handle.tabId);const {tabId,...capsule}=handle;
  inspectTaskCapsule({capsule});if(capsule.handoff?.tabId!==tabId)throw Error('Handoff target mismatch');
  const checked=await this.resumeHandoff(capsule.handoff);
  return {kind:'browser-task-recovery',check:checked,plan:inspectTaskCapsule({capsule,sourceState:checked.expired?'expired':checked.source,operationStates:checked.unresolved.map(x=>({id:x.id,state:'unknown'}))}),effectsDispatched:false};
 }
};
