import {scriptValue} from './script-data.mjs';
import {compactReadiness087} from './compact-readiness087.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {inspectData066} from './data-boundary066.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {visibleTextSource} from './field-runtime.mjs';
import {documentSurface} from './document-surface.mjs';
import {sampleReadiness084,assessReadiness084,validateReadinessOptions084} from './readiness-signals084.mjs';
import {verificationControl081} from './verification-control081.mjs';
import {prefixUTF16} from './utf16-slice.mjs';
import {verificationFactorySource107,describeAccess} from './verification-signals107.mjs';
import {retainObservation082} from './observation082.mjs';
import {resultDeliveryPolicySchema,validateResultDeliveryPolicy} from './result-delivery049.mjs';

const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const object=(properties,required=[])=>({type:'object',additionalProperties:false,properties,required});
const selector={type:'string',minLength:1,maxLength:1024};
const goal={...object({selector,text:{type:'string',minLength:1,maxLength:4096},
 textMode:{enum:['rendered','exact','equals','rendered-equals'],description:'Readiness text matching. Rendered (default) collapses ordinary CSS whitespace. Exact preserves whitespace for substring matching. Equals requires the entire selected text. rendered-equals also applies CSS whitespace and case transforms.'},
 attribute:object({name:{type:'string',maxLength:128,pattern:'^[a-zA-Z_:][a-zA-Z0-9_.:-]*$'},value:{type:'string',maxLength:4096}},['name','value']),value:{type:'string',maxLength:4096}},['selector']),
 dependencies:{textMode:['text']}};
const markerNames=['ready','empty','error','login','challenge','loading'];
const verificationLabelSources=new Set(['aria-labelledby','aria-label','button-value-attribute','associated-label','visible-control-text']);
const verificationKinds=new Set(['verification-control-candidate','verification-frame-candidate','checking-interstitial-candidate']);
const verificationProviders=new Set(['cloudflare-turnstile','google-recaptcha','hcaptcha','datadome','anubis']);
const verificationGraceMs=6000;
const nativePendingState=native=>native?.status==='loading'||!!native?.pendingUrl;
const nativeBinding=(s,url)=>!s.native?.url?'scope-unverified':s.native.url===url?'same-url-document-unverified':
 s.transitions.some(t=>t.from===s.native.url)?'prior-source':'scope-unverified';
function nativeEventSummary(entries,tabId,identity){
 if(!Array.isArray(entries))return [];
 const out=[];
 for(const item of entries.slice(-32)){
  const args=item?.params??item?.args;
  if((item?.method??item?.event)!=='tabs.onUpdated'||!Array.isArray(args)||args[0]!==tabId)continue;
  const change=args[1],url=typeof change?.url==='string'?change.url:args[2]?.url;
  const status=['loading','complete','unloaded'].includes(change?.status)?change.status:null;
  if(!status&&typeof change?.url!=='string')continue;
  out.push({event:'tabs.onUpdated',source:'chrome-native-tab-event',...(status?{status}:{}),
   ...(Number.isSafeInteger(item.seq)&&item.seq>=0?{sequence:item.seq}:{}),
   ...(Number.isSafeInteger(item.at)&&item.at>=0?{observedAtMs:item.at,clock:'browser-wall-utc-epoch-ms'}:{}),
   sourceBinding:typeof url==='string'&&url===identity?.url?'same-url-document-unverified':'scope-unverified'});
 }
 return out.slice(-4);
}
export const contentObservation084HandleSchema=object({kind:{const:'content-observation084'},id:{type:'string',pattern:'^[a-f0-9-]{36}$'},tabId:integer(0,Number.MAX_SAFE_INTEGER)},['kind','id','tabId']);
const callProperties={callBudgetMs:integer(1,300000),requireWithinCallBudget:{type:'boolean',description:'Require a coherent sample before the call deadline to establish readiness.'},pollMs:integer(10,5000),capture:{type:'boolean'},detail:{enum:['full','compact']},retention:resultDeliveryPolicySchema};
const properties={...callProperties,goal:{anyOf:[goal,{type:'null'}]},markers:object(Object.fromEntries(markerNames.map(k=>[k,selector]))),expectedURL:{type:'string',minLength:1,maxLength:8192},policy:{enum:['snapshot','adaptive','until-goal']},totalBudgetMs:integer(1,300000),verificationGraceMs:{...integer(0,30000),default:verificationGraceMs,description:'Passive grace per unresolved verification episode in milliseconds, subject to observation budgets.'},allowNavigation:{type:'boolean'},watch:{type:'boolean'},maxNodes:integer(1,20000),budgetMs:integer(1,500)};
const snapshotProperties={...properties,
 policy:{const:'snapshot',description:'One-shot observation. Use observeContent to wait for a goal.'},
 watch:{const:false,description:'One-shot observation has no watcher. Use observeContent for watch support.'},
 pollMs:{...callProperties.pollMs,deprecated:true,description:'Accepted for compatibility. Only observeContent and continueContent poll.'}
};
export const readiness084Schemas={pageReadiness:object(snapshotProperties),observeContent:object(properties),continueContent:object(callProperties),closeContentObservation:object({})};
export const readiness084TabNames=['pageReadiness','observeContent'];
export const readiness084HandleNames=['continueContent','closeContentObservation'];
export const readiness084GlobalNames=[];
const fail=(code,message)=>Object.assign(Error(message),{code,dispatch:'not-attempted',effectUnknown:false});
const identitySame=(a,b)=>a?.url===b?.url&&a?.document===b?.document&&(!a?.loaderId||!b?.loaderId||a.loaderId===b.loaderId);
const boundedCode=e=>typeof e?.code==='string'&&/^[A-Z0-9_-]{1,96}$/.test(e.code)?e.code:'OBSERVATION_UNAVAILABLE';
const digest=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const limits=[
 'Current selected main-document evidence; no generic loaded, server success, future immutability or action causality is established.',
 'Host monotonic deadlines admit each next command. An in-flight transport command may overrun and cannot be cancelled by this observer.',
 'Continuation reobserves this same claimed tab; it never reloads, opens a URL, clicks, submits, solves a challenge or retries the original action.',
 'Native tabs events provide bounded metadata, not response headers, future JavaScript timers, redirect causality or a complete navigation history.',
 'Process-local handles require this exact client instance and original session/claim object/generation. Restart loses the observation; the handle grants no browser access.'
];
function values(o,allowed){inspectData066(o,{maxBytes:32768,maxNodes:2000,maxDepth:8,phase:'input'});if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))throw fail('READINESS_INVALID','Invalid content observation options');}
function uint(v,d,min,max,k){if(v===undefined)v=d;if(!Number.isSafeInteger(v)||v<min||v>max)throw fail('READINESS_INVALID','Invalid '+k);return v;}
function boolean(v,d,k){if(v===undefined)v=d;if(typeof v!=='boolean')throw fail('READINESS_INVALID','Invalid '+k);return v;}
function options(input={}, {continuing=false,single=false}={}){
 values(input,Object.keys(continuing?callProperties:single?snapshotProperties:properties));
 if(input.detail!==undefined&&!['full','compact'].includes(input.detail))throw fail('READINESS_INVALID','Invalid detail');validateResultDeliveryPolicy(input.retention);
 const out={callBudgetMs:uint(input.callBudgetMs,30000,1,300000,'callBudgetMs'),requireWithinCallBudget:boolean(input.requireWithinCallBudget,false,'requireWithinCallBudget'),pollMs:uint(input.pollMs,500,10,5000,'pollMs'),capture:boolean(input.capture,false,'capture'),detail:input.detail??'full',retention:input.retention};
 if(continuing)return out;
 const signal=validateReadinessOptions084({...(input.goal===undefined?{}:{goal:input.goal}),...(input.markers===undefined?{}:{markers:input.markers}),...(input.maxNodes===undefined?{}:{maxNodes:input.maxNodes}),...(input.budgetMs===undefined?{}:{budgetMs:input.budgetMs})});
 const policy=input.policy??(single?'snapshot':'adaptive');
 if(single&&(policy!=='snapshot'||(input.watch!==undefined&&input.watch!==false)))throw fail('READINESS_INVALID','pageReadiness accepts only snapshot policy and watch:false. Use observeContent for waiting or watching.');
 if(input.policy===null||!['snapshot','adaptive','until-goal'].includes(policy))throw fail('READINESS_INVALID','Invalid observation policy');
 if(input.expectedURL!==undefined&&(typeof input.expectedURL!=='string'||!input.expectedURL||input.expectedURL.length>8192))throw fail('READINESS_INVALID','Invalid expectedURL');
 return {...out,...structuredClone(signal),policy,expectedURL:input.expectedURL??null,totalBudgetMs:uint(input.totalBudgetMs,60000,1,300000,'totalBudgetMs'),verificationGraceMs:uint(input.verificationGraceMs,verificationGraceMs,0,30000,'verificationGraceMs'),allowNavigation:boolean(input.allowNavigation,true,'allowNavigation'),watch:boolean(input.watch,!single,'watch')};
}
export function validateReadinessRequest084(input={}){return options(input);}

function incompleteProbeSuggestions(coverage, options) {
 const suggestions = [];
 const limit = coverage?.reason;
 if (limit === 'budgetMs' || limit === 'maxNodes') {
  const maximum = limit === 'budgetMs' ? 500 : 20000;
  if (options[limit] < maximum) {
   suggestions.push({method:'pageReadiness', options:{[limit]:Math.min(maximum, options[limit] * 2)},
    reason:`The DOM probe exhausted its ${limit} limit. Reobserve the same source with the original goal.`});
  }
 }
 suggestions.push({method:'extractSubtree', reason:'Inspect the selected source and its coverage, using a narrower subtree or explicit frame when applicable.'});
 return suggestions;
}

const defaultSensors={
 async native(c,s,ctx){
  if(s.scoped)return null;
  const tab=await ctx.command('native-state',t=>c.bridgeCall('native.call',{tabId:s.tabId,method:'tabs.get',args:[s.tabId],mode:'promise',expectedConnectionDocument:s.guard.connection},t));
  if(tab?.id!==s.tabId)throw fail('TARGET_UNAVAILABLE','Native tab identity unavailable');
  return {id:tab.id,url:typeof tab.url==='string'?tab.url.slice(0,8192):null,pendingUrl:typeof tab.pendingUrl==='string'?tab.pendingUrl.slice(0,8192):null,status:tab.status??'unknown',active:typeof tab.active==='boolean'?tab.active:null,frozen:typeof tab.frozen==='boolean'?tab.frozen:null,discarded:typeof tab.discarded==='boolean'?tab.discarded:null};
 },
 async probe(c,s,ctx){
  const expression=`(${sampleReadiness084.toString()})(${scriptValue({goal:s.options.goal,markers:s.options.markers,maxNodes:s.options.maxNodes,budgetMs:s.options.budgetMs})},(${visibleTextSource}),(${verificationControl081.toString()}),(${prefixUTF16.toString()}),${verificationFactorySource107}(),(${documentSurface.toString()}))`;
  if(s.scoped){
   const code=await c.targetCode(s.tabId,`
    const sample=await target.evaluate(()=>${expression});
    const {endpoint}=${verificationFactorySource107}();
    const frames=target.frames(),main=target.mainFrame();
    const providers=new Set();
    for(const frame of frames.slice(0,65)){
     if(frame===main)continue;
     const signature=endpoint(frame.url());
     if(signature)providers.add(signature.provider);
    }
    return {...sample,...(main===target.mainFrame()&&sample.after?.url===main.url()?
     {providerFrameInventory:{providers:[...providers],truncated:frames.length>65}}:{})};
   `);
   const sample=await ctx.command('scoped-page-probe',t=>c.run(code,t));
   inspectData066(sample,{maxBytes:131072,maxNodes:10000,phase:'output'});
   return sample;
  }
  const send=(phase,method,params)=>ctx.command(phase,t=>c.bridgeCall('cdp.send',{tabId:s.tabId,method,params},t));
  const tree=await send('frame-identity','Page.getFrameTree',{}),frame=tree?.frameTree?.frame;
  if(!frame?.id||typeof frame.loaderId!=='string')throw fail('READINESS_SOURCE_UNAVAILABLE','Main document identity unavailable');
  const frameURL=f=>typeof f?.url==='string'?f.url+(typeof f.urlFragment==='string'&&!f.url.includes('#')?f.urlFragment:''):null;
  const key=JSON.stringify([frame.id,frame.loaderId,frameURL(frame),s.guard.connection]);
  let world=s.world?.key===key?s.world.value:null;
  if(!world){world=await send('isolated-world','Page.createIsolatedWorld',{frameId:frame.id,worldName:'DevAiAye:readiness084:'+digest(s.guard.session).slice(0,16),grantUniveralAccess:false});s.world={key,value:world};}
  if(!Number.isSafeInteger(world?.executionContextId))throw fail('READINESS_SOURCE_UNAVAILABLE','Isolated observation context unavailable');
  let r;try{r=await send('page-probe','Runtime.evaluate',{contextId:world.executionContextId,expression,returnByValue:true,timeout:Math.max(1,Math.floor(ctx.remaining()))});}catch(e){s.world=null;throw e;}
  if(r?.exceptionDetails||!r?.result?.value){s.world=null;throw fail('READINESS_PROBE_FAILED','Current document probe failed');}
  const sample=r.result.value;inspectData066(sample,{maxBytes:131072,maxNodes:10000,phase:'output'});
  const after=await send('frame-recheck','Page.getFrameTree',{}),latest=after?.frameTree?.frame;
  const beforeURL=frameURL(frame),afterURL=frameURL(latest),sampleBefore=sample.before?.url,sampleAfter=sample.after?.url;
  if(latest?.id!==frame.id||latest?.loaderId!==frame.loaderId||afterURL!==beforeURL||sampleBefore!==beforeURL||sampleAfter!==afterURL){s.sourceMismatch={frameBeforeURL:beforeURL,frameAfterURL:afterURL,sampleBeforeURL:typeof sampleBefore==='string'?sampleBefore.slice(0,8192):null,sampleAfterURL:typeof sampleAfter==='string'?sampleAfter.slice(0,8192):null,meaning:'Independent frame-tree and sample identities disagreed; source coherence is not established.'};sample.after={...sample.after,document:'source-changed-during-probe'};}
  sample.loaderId=latest?.loaderId??null;
  return sample;
 },
 async openWatch(c,s,ctx){return ctx.command('watch-arm',t=>c.bridgeCall('watch.open',{tabId:s.tabId,nativeEvent:'tabs.onUpdated',capacity:32,maxBytes:16384,maxEventNodes:200,maxEventDepth:8,ttlMs:Math.max(1,Math.floor(s.deadline-ctx.now()))},t));},
 async readWatch(c,s,ctx){return ctx.command('watch-read',t=>c.bridgeCall('watch.read',{handle:s.watch.handle,expectedConnectionDocument:s.guard.connection,after:s.watch.cursor,limit:32},t));},
 async closeWatch(c,s,ctx){return ctx.command('watch-close',t=>c.bridgeCall('watch.close',{handle:s.watch.handle,expectedConnectionDocument:s.guard.connection},t));},
 async identity(c,s,ctx){
  if(s.scoped){
   const code=await c.targetCode(s.tabId,'return target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));');
   const result=await ctx.command('scoped-capture-identity',t=>c.run(code,t));
   if(typeof result?.url!=='string'||typeof result?.document!=='string')throw fail('READINESS_SOURCE_UNAVAILABLE','Capture identity unavailable');
   return result;
  }
  const r=await ctx.command('capture-identity',t=>c.bridgeCall('cdp.send',{tabId:s.tabId,method:'Runtime.evaluate',params:{expression:'({url:location.href,document:String(performance.timeOrigin)})',returnByValue:true}},t));
  if(r?.exceptionDetails||!r?.result?.value)throw fail('READINESS_SOURCE_UNAVAILABLE','Capture identity unavailable');return r.result.value;
 },
 async capture(c,s,ctx){return ctx.command('capture',transport=>c.readPage(s.tabId,{maxChars:16000,maxNodes:10000,maxItems:100,includeFormValues:false},transport));}
};

/** Dependency injection is for controlled host clocks and sensors, not page input. */
export function createReadiness084Coordinator({now=()=>performance.now(),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)),sensors={}}={}){
 const providers={...defaultSensors,...sensors},stores=new WeakMap(),live=new Set(),busyClients=new WeakSet();
 const mapFor=c=>{let m=stores.get(c);if(!m){m=new Map();stores.set(c,m);}return m;};
 const handle=s=>({kind:'content-observation084',id:s.id,tabId:s.tabId});
 function forget(c,s){mapFor(c).delete(s.id);live.delete(s);s.closed=true;}
 function prune(){const time=now();for(const s of live)if(!s.busy&&(time>=s.deadline||time>=s.expires)){forget(s.client,s);}}
 function check(s){s.guard.check();if(s.closed)throw fail('READINESS_CLOSED','Content observation ended');}
 function find(c,h){
  values(h,['kind','id','tabId']);if(h.kind!=='content-observation084'||typeof h.id!=='string'||!/^[a-f0-9-]{36}$/.test(h.id)||!Number.isSafeInteger(h.tabId)||h.tabId<0)throw fail('READINESS_INVALID_HANDLE','Exact content observation handle required');
  const s=mapFor(c).get(h.id);if(!s||s.tabId!==h.tabId)throw fail('READINESS_UNKNOWN_HANDLE','Observation is unknown, expired, ended or belongs to another client');return s;
 }
 function context(s,callEnd){
  return {now,remaining:()=>Math.max(0,Math.min(callEnd,s.deadline)-now()),command:async(phase,fn)=>{
   check(s);s.phase=phase;const left=Math.floor(Math.min(callEnd,s.deadline)-now());if(left<1)throw fail('READINESS_DEADLINE','Observation deadline before command admission');
   if(s.cost.commandMs>0&&left<s.cost.commandMs){s.admission={phase,remainingMs:left,observedCostMs:s.cost.commandMs,basis:'completed-command-cost',predictionGuarantee:false};throw fail('READINESS_BUDGET_ADMISSION','Remaining observation budget is shorter than an observed command cost');}
   let admitted=false;const admissionGuard=()=>{check(s);if(now()>=Math.min(callEnd,s.deadline))throw fail('READINESS_DEADLINE','Observation deadline before transport admission');if(!admitted){admitted=true;s.callCommands++;}};
   const started=now();s.commandAttempts++;
   try{const r=await fn({timeoutMs:left,maxOutputBytes:262144,admissionGuard});check(s);return r;}
   finally{const elapsed=Math.max(0,now()-started);s.cost.commandMs=Math.max(s.cost.commandMs,elapsed);const metric=s.phaseCosts[phase]??={count:0,totalMs:0,maxMs:0};metric.count++;metric.totalMs+=elapsed;metric.maxMs=Math.max(metric.maxMs,elapsed);metric.lastStartedElapsedMs=Math.max(0,started-s.started);metric.lastEndedElapsedMs=Math.max(0,now()-s.started);}
  }};
 }
 const captureEstimate=s=>Math.max(s.cost.captureMs,s.cost.probeMs+3*s.cost.commandMs);
 const budget=(s,callStart,callEnd,requested)=>({clock:'host-monotonic',unit:'ms',totalBudgetMs:s.options.totalBudgetMs,elapsedMs:Math.max(0,now()-s.started),remainingTotalMs:Math.max(0,s.deadline-now()),callElapsedMs:Math.max(0,now()-callStart),requestedCallBudgetMs:requested,callBudgetMs:Math.max(0,callEnd-callStart),expiredBeforeCallMs:Math.max(0,callStart-s.deadline),overrunMs:(s.callCommands||s.callCustomSensors)?Math.max(0,now()-callEnd):0,admittedCommands:s.callCommands,admissionMeaning:'Commands whose admission guard passed; not independent proof of subprocess/browser dispatch. Later guard rejection can still prevent dispatch.',commandAttempts:s.commandAttempts,customSensorInvocations:s.callCustomSensors,admission:s.admission??null,observedCosts:{...s.cost,captureEstimateMs:captureEstimate(s),meaning:'Completed observation costs guide new-work admission; future command/capture cost and deadline return are not guaranteed. Client idle after expiry is separate from admitted-work overrun.'}});
 async function sensor(s,name,fn){const started=now();s.callSensors++;if(Object.hasOwn(sensors,name==='postCaptureProbe'?'probe':name))s.callCustomSensors++;try{return await fn();}finally{s.sensorTimes[name]={clock:'host-monotonic',unit:'ms',startedElapsedMs:Math.max(0,started-s.started),endedElapsedMs:Math.max(0,now()-s.started),sourceBinding:'See the corresponding native URL or coherent assessment identity; sensors are not simultaneous'};}}
 function present(c,full,call){
  full=structuredClone(full);
  if(call.detail!=='compact')return full;
  const original=retainObservation082(c,full,call.retention);if(!original.retained)return {...full,compactDelivery:{state:'unavailable-full-returned',receipt:original}};
  return compactReadiness087(full,original);
 }
 function epoch(s,identity){
  if(!identity||typeof identity.url!=='string'||identity.url.length>8192||typeof identity.document!=='string'||identity.document.length>1024)throw fail('READINESS_SOURCE_UNAVAILABLE','Invalid document identity');
  const prev=s.identity;if(prev&&!identitySame(prev,identity)){
   if(!s.options.allowNavigation)throw fail('READINESS_SOURCE_CHANGED','Source changed and continuation across navigation is disabled');
   if(prev.document!==identity.document||prev.loaderId&&identity.loaderId&&prev.loaderId!==identity.loaderId)s.documentEpoch++;else s.routeRevision++;
   if(s.documentEpoch+s.routeRevision>12)throw fail('READINESS_EPOCH_LIMIT','Observation epoch limit reached; redirect loop is not established');
   s.transitions.push({documentEpoch:s.documentEpoch,routeRevision:s.routeRevision,from:prev.url,to:identity.url,initiator:'not-observed',clock:'host-monotonic',atMs:Math.max(0,now()-s.started)});
  }
  if(!prev)s.documentEpoch=1;s.identity={url:identity.url,document:identity.document,loaderId:identity.loaderId??null};
 }
 function classify(s,a){
  const active=markerNames.filter(k=>a.markers?.[k]?.matched===true);
  const conflicts=[...(a.conflicts??[])];
  if(active.length>1&&!conflicts.includes('concurrent-explicit-markers'))conflicts.push('concurrent-explicit-markers');
  a.conflicts=conflicts;
  const incomplete=a.state==='incomplete'||a.coverage?.truncated||a.coverage?.invalidSelector||a.goal?.incomplete||Object.values(a.markers??{}).some(v=>v?.incomplete);
  const goalSpecified=!!s.options.goal||!!s.options.markers.ready||!!s.options.expectedURL;
  const urlMatched=!s.options.expectedURL||a.identity?.url===s.options.expectedURL;
  const contentMatched=(!s.options.goal||a.goal?.matched===true)&&(!s.options.markers.ready||a.markers?.ready?.matched===true);
  const goalMatched=goalSpecified&&contentMatched&&urlMatched&&!incomplete;
  const explicitVerification=active.includes('challenge');
  const contentGoalSpecified=!!s.options.goal||!!s.options.markers.ready;
  const candidates=(a.hints??[]).filter(h=>verificationKinds.has(h.kind));
  const observedCandidate=candidates.find(h=>h.kind==='checking-interstitial-candidate')??candidates.find(h=>h.basis?.surface==='challenge')??candidates[0];
  const candidate=contentGoalSpecified&&goalMatched?null:observedCandidate;
  const verificationCandidate=!!candidate;
  const labelSource=candidates.find(h=>verificationLabelSources.has(h.basis?.labelSource))?.basis.labelSource;
  const basis=observedCandidate?.basis;
  const statusText=(a.hints??[]).find(h=>h.kind==='verification-status-text');
  const integrations=[...new Set((a.hints??[]).filter(h=>h.kind==='verification-integration-present'&&verificationProviders.has(h.basis?.provider)).map(h=>h.basis.provider))];
  const providerFrames=a.providerFrameInventory;
  const candidateEvidence=observedCandidate?{kind:observedCandidate.kind,
   ...(['visible-verification-heading-and-slider','visible-status-and-title','visible-status-and-http-error','visible-status-and-provider-path','visible-status-and-provider-frame','visible-status-and-frame-inventory','visible-provider-denial-and-title'].includes(observedCandidate.source)?{corroboration:observedCandidate.source}:{}),
   ...(verificationProviders.has(basis?.provider)?{provider:basis.provider}:{}),
   ...(basis?.presentation==='access-denial'?{presentation:'access-denial',followUp:'Check access and the exact requested content on the same tab. This is a visible denial, not evidence that a check is progressing.'}:{}),
   ...(typeof basis?.language==='string'&&/^[a-z]{2}$/.test(basis.language)?{language:basis.language}:{})}:null;
  const verification=explicitVerification||verificationCandidate;
  const observedAt=now(),observedElapsedMs=Math.max(0,observedAt-s.started);
  // A disappearance/rerender does not reset the episode. Only a clean verified
  // requested goal closes it; an unknown helper inventory receives the same grace.
  if(verification&&!s.verification){
   const episode={startElapsedMs:observedElapsedMs,graceDeadlineElapsedMs:observedElapsedMs+s.options.verificationGraceMs,postGraceSample:null,endElapsedMs:null,evidence:[explicitVerification?'marker':'candidate-hint'],end:'not-observed'};
   if(s.verificationEpisodes.length===4){s.verificationEpisodes.shift();s.verificationDropped++;}
   s.verificationEpisodes.push(episode);s.verification={episode};
  }else if(s.verification){
   const {episode}=s.verification,signal=explicitVerification?'marker':verificationCandidate?'candidate-hint':'not-observed';
   if(verification&&!episode.evidence.includes(signal))episode.evidence.push(signal);
   if(!episode.postGraceSample&&observedElapsedMs>=episode.graceDeadlineElapsedMs)episode.postGraceSample={elapsedMs:observedElapsedMs,signal};
  }
  const graceRemaining=s.verification?Math.max(0,s.verification.episode.graceDeadlineElapsedMs-observedElapsedMs):0;
  const declaredTransition=a.refresh?.some(x=>x.state==='declared')===true;
  const nativePending=nativePendingState(s.native);
  const nativeUnscoped=nativePending&&s.native?.url&&s.native.sourceBinding!=='same-url-document-unverified';
  const pendingHints=(a.hints??[]).filter(h=>h.kind==='busy-declaration'||h.kind==='checking-interstitial-candidate'&&verificationCandidate).map(h=>h.kind);
  const pending=verification||active.includes('loading')||declaredTransition||nativePending||pendingHints.length>0;
  const status=a.navigationTiming?.state==='observed'?a.navigationTiming.status:null;
  const refusal=status===401?'http-unauthorized':status===403?'http-forbidden':status===429?'http-rate-limited':status>=500?'http-server-error':status>=400?'http-client-error':null;
  const accessCandidate=a.accessRoute??a.interstitial;
  const accessInQuestion=!!accessCandidate&&!(contentGoalSpecified&&goalMatched);
  const rendererUnavailable=!!(s.native?.discarded||s.native?.frozen);
  const emptyConfirmed=active.includes('empty')&&!contentGoalSpecified&&urlMatched&&!incomplete&&!pending&&!conflicts.length&&!refusal&&!accessInQuestion&&!rendererUnavailable;
  let state='usable-provisional',reason='snapshot',terminal=false,wait=false;
  if(s.native?.discarded||s.native?.frozen){state='pending';reason=s.native.discarded?'native-discarded':'native-frozen';}
  else if(conflicts.length){state='pending';reason='marker-conflict';wait=true;}
  else if(active.includes('error')){state='failed-observed';reason='explicit-error-marker';terminal=true;}
  else if(candidate?.basis?.presentation==='access-denial'&&graceRemaining<=0){state='needs-interaction';reason='visible-access-denial';terminal=true;}
  else if(verification){state=graceRemaining>0||!explicitVerification?'pending':'needs-interaction';reason=graceRemaining>0?'verification-grace':explicitVerification?'verification-grace-ended':'verification-candidate-unresolved';wait=graceRemaining>0;}
  else if(active.includes('login')){state='needs-interaction';reason='explicit-login-marker';}
  else if(refusal&&!pending){state='failed-observed';reason=refusal;terminal=true;}
  else if(accessInQuestion&&!pending&&!incomplete){state='pending';reason='access-surface-candidate';}
  else if(active.includes('empty')&&!contentGoalSpecified&&!incomplete&&!pending){
   reason=urlMatched?'explicit-empty-marker':'empty-marker-other-route';
   if(!urlMatched&&s.options.policy==='until-goal'){state='pending';wait=true;}
  }
  else if(goalMatched&&!pending){state='usable';reason='goal-observed';terminal=true;if(s.verification){s.verification.episode.endElapsedMs=observedElapsedMs;s.verification.episode.end='goal-observed';}s.verification=null;}
  else if(incomplete){state='observation-unavailable';reason='incomplete-probe';}
  else if(pending||goalSpecified&&!goalMatched){state='pending';reason=nativeUnscoped?'native-loading-source-unverified':pending?'transition-or-loading-evidence':'goal-not-observed';wait=true;}
  else if(active.includes('empty')){reason='explicit-empty-marker';}
  const taskState=emptyConfirmed?'observed-empty':state==='usable'&&goalMatched?'matched-at-sample':goalSpecified&&!incomplete?'not-yet-matched':'unknown';
  return {state,reason,terminal,wait,task:{state:taskState,goalSpecified,
    ...(incomplete?{next:'Observation incomplete. Retry the same document with a narrower scope before deciding absence.'}:{}),
    ...(a.goal?.textMode?{matchKind:a.goal.textMode.endsWith('equals')?'equality':'substring',tree:'open-shadow-slots',readHint:(a.goal.textMode.endsWith('equals')?'':'Substring only, even in exact mode. Use rendered-equals for a whole rendered confirmation. ')+'Use readPage with composed:true and the same selector to check the goal.'}:{}),urlMatched,navigationPredicate:s.options.expectedURL?(urlMatched?'matched':'not-matched'):'not-requested',contentPredicate:contentGoalSpecified?(incomplete?'incomplete':contentMatched?'matched':'not-matched'):'not-requested',...(a.goal?.textMode?{textMode:a.goal.textMode,visibilityBasis:a.goal.visibilityBasis}:{}),emptyMarker:{observed:active.includes('empty'),requestedOperationCorrelation:'not-established'},correlation:{state:goalSpecified?'explicit-current-source-predicate':'not-evaluated',digest:goalSpecified?s.goalDigest:null,causality:'not-established'}},verification:{state:explicitVerification?'observed-marker':verificationCandidate?'verification-candidate':s.verification?'episode-retained':'not-observed',candidateObserved:!!observedCandidate,...(statusText&&!verification?{statusText:{strength:'uncorroborated',language:statusText.basis.language,followUp:'sample the same tab again if the requested content is missing'}}:{}),...(providerFrames?.providers.length?{frameSignal:'provider-frame-observed',frameBlocking:'unverified'}:{}),...(candidateEvidence?{candidateEvidence}:{}),...(integrations.length?{providerIntegrations:integrations}:{}),...(providerFrames?{providerFrameInventory:providerFrames}:{}),...(verificationLabelSources.has(labelSource)?{labelSource}:{}),graceRemainingMs:graceRemaining,actor:'unknown',helperPresence:'not-inspected',completion:'requested-goal-must-be-observed'},transition:{state:declaredTransition?'declared':nativePending?'native-pending':pendingHints.length?'declared-or-inferred-hint':'none-observed',pendingHints,futureTimers:'not-observed'}};
 }
 async function closeOwned(c,s,ctx){
  if(!s.watch?.handle)return {state:'not-required'};
  if(s.uncertain)return {state:'deferred-to-watch-ttl',reason:'upstream-command-may-still-run'};
  try{
   check(s);
   const receipt=await providers.closeWatch(c,s,ctx);
   if(receipt?.closed!==true||typeof receipt.reset!=='boolean')throw fail('READINESS_WATCH_CLOSE_UNVERIFIED','Native watch close receipt unavailable');
   s.watch=null;
   return {state:receipt.reset?'watch-reset':'closed-own-watch'};
  }catch(e){return {state:'deferred-to-watch-ttl',code:boundedCode(e)};}
 }
 async function capture(c,s,ctx){
  if(s.native?.discarded||s.native?.frozen)return {state:'not-attempted',reason:'native-renderer-state'};
  const before=await providers.identity(c,s,ctx);check(s);
   if(!identitySame(before,s.identity))return {state:'source-changed',reason:'source-changed-before-capture',expectedIdentity:s.identity,endIdentity:before,coherence:{identityStable:false,atomicWholePage:false}};
  const content=await sensor(s,'capture',()=>providers.capture(c,s,ctx));check(s);const after=await providers.identity(c,s,ctx);check(s);
   const actual=content?.identity,acquiredIdentity=typeof actual?.url==='string'&&typeof actual?.document==='string'?actual:null;
   if(!identitySame(before,after)||acquiredIdentity&&!identitySame(before,acquiredIdentity))return {state:'source-changed',reason:'capture-acquisition-source-conflict',expectedIdentity:before,acquiredIdentity,endIdentity:after,coherence:{identityStable:false,atomicWholePage:false}};
   if(!acquiredIdentity)return {state:'source-unavailable',reason:'capture-acquisition-source-unavailable',expectedIdentity:before,coherence:{identityStable:null,atomicWholePage:false}};
   const completeness=content.coverage?.truncated===true?'partial':content.coverage?.truncated===false?'complete':'unavailable';
   return {state:'captured',completeness,content,source:{url:acquiredIdentity.url,document:acquiredIdentity.document},acquiredIdentity,coherence:{identityStable:true,atomicWholePage:false,meaning:'Actual acquisition identity and surrounding observations agree; content can change within the same document.'}};
 }
 async function run(c,s,call,{single=false}={}){
  if(busyClients.has(c)||s.busy)throw fail('READINESS_BUSY','An observation call is already running on this client; no parallel sensor commands were dispatched');
  busyClients.add(c);s.busy=true;s.callCommands=0;s.commandAttempts=0;s.callSensors=0;s.callCustomSensors=0;s.phaseCosts={};const callStart=now(),callEnd=Math.max(callStart,Math.min(s.deadline,callStart+call.callBudgetMs)),ctx=context(s,callEnd);let decision=null,content=null,cleanup={state:'not-required'},terminal=false;
  let goalObservationEnd=-1;
  const samplesBefore=s.samples;
  try{
   s.admission=null;s.currentSample=false;s.sourceMismatch=null;
   let recentNativeEvents;
   check(s);if(now()>=s.deadline||now()>=s.expires)throw fail('READINESS_EXPIRED','Observation deadline or TTL expired');
   const binding=await c.pageProviderBinding092?.();check(s);
   if(binding&&binding!==s.guard.connection)throw fail('CLAIM_CHANGED','Readiness provider does not match the original claim');
   s.scoped=!!binding;
   if(s.scoped&&s.options.watch)s.watchCoverage={state:'unsupported',code:'PROVIDER_CAPABILITY_UNAVAILABLE'};
   do{
    const cycleReserve=s.cost.cycleMs;
    if(cycleReserve>0&&ctx.remaining()<cycleReserve){s.admission={phase:'next-observation-cycle',remainingMs:ctx.remaining(),observedCostMs:cycleReserve,basis:'completed-observation-cycle-cost',predictionGuarantee:false};decision={...(decision??{state:'pending',task:{state:'unknown'}}),reason:'insufficient-cycle-budget',wait:false};break;}
    const cycleStart=now();
    s.assessment=null;s.currentSample=false;
    s.phase='native-state';s.native=await sensor(s,'native',()=>providers.native(c,s,ctx));check(s);
    if(now()>=Math.min(callEnd,s.deadline)){decision={state:'budget-exhausted',reason:'call-budget',wait:false};break;}
    if(!single&&!s.scoped&&s.options.watch&&!s.watchAttempted){
     s.watchAttempted=true;try{const watch=await providers.openWatch(c,s,ctx);check(s);if(!watch?.handle)throw fail('READINESS_WATCH_UNAVAILABLE','Native watch unavailable');s.watch={...watch,cursor:0};s.watchCoverage={state:'armed',event:'tabs.onUpdated',lateStart:true,dropped:0};}
     catch(e){if(['API_UNAVAILABLE','SCOPE_UNAVAILABLE','METHOD_RESTRICTED','READINESS_WATCH_UNAVAILABLE'].includes(e?.code))s.watchCoverage={state:'unsupported',code:boundedCode(e)};else throw e;}
    }
    if(s.watch){
     s.phase='watch-read';
     const w=await providers.readWatch(c,s,ctx);check(s);
     recentNativeEvents=w.entries;
     s.watch.cursor=w.cursor??s.watch.cursor;
     const ended=w.reset===true||w.closed===true;
     s.watchCoverage={...s.watchCoverage,dropped:Math.max(s.watchCoverage.dropped,Number.isSafeInteger(w.dropped)?w.dropped:0),
      truncated:w.truncated===true,gap:ended,...(ended?{state:'ended',droppedBasis:'observed-lower-bound',subsequentCoverage:'unavailable'}:{})};
     if(ended)s.watch=null;
    }
    if(s.native?.discarded===true||s.native?.frozen===true){decision={state:'pending',reason:s.native.discarded?'native-discarded':'native-frozen',wait:false,task:{state:'unknown'},transition:{state:'unknown'}};break;}
    const probeReserve=Math.max(s.cost.probeMs,(s.scoped?1:4)*s.cost.commandMs);
    if(probeReserve>0&&ctx.remaining()<probeReserve){s.admission={phase:'page-probe',remainingMs:ctx.remaining(),observedCostMs:probeReserve,basis:'completed-probe-or-four-command-cost',predictionGuarantee:false};decision={state:'pending',reason:'insufficient-probe-budget',wait:false,task:{state:'unknown'}};break;}
    s.phase='page-probe';const probeStart=now(),sample=await sensor(s,'probe',()=>providers.probe(c,s,ctx));check(s);s.cost.probeMs=Math.max(s.cost.probeMs,now()-probeStart);s.samples++;
     const a=assessReadiness084(sample);if(a.state==='source-changed'){s.crossedSamples++;decision={state:'pending',reason:'source-changed-during-probe',sourceContinuity:'crossed-probe',wait:true,task:{state:'unknown'}};}
    else {
     epoch(s,{...a.identity,loaderId:sample.loaderId});s.assessment=a;s.currentSample=true;
     goalObservationEnd=s.sensorTimes.probe.endedElapsedMs;
     if(s.native){
      const binding=nativeBinding(s,a.identity.url);
      if(nativePendingState(s.native)&&s.native.url&&binding!=='same-url-document-unverified'){
       const prior={url:s.native.url,status:s.native.status,sourceBinding:binding,observedElapsedMs:s.sensorTimes.native.endedElapsedMs};
       if(ctx.remaining()>=Math.max(1,s.cost.commandMs)){
        s.native=await sensor(s,'native',()=>providers.native(c,s,ctx));check(s);
        s.native={...s.native,sourceBinding:nativeBinding(s,a.identity.url),priorObservation:prior,recheck:'returned'};
        goalObservationEnd=Math.max(goalObservationEnd,s.sensorTimes.native.endedElapsedMs);
       }else s.native={...s.native,sourceBinding:binding,recheck:'budget-insufficient'};
      }else s.native={...s.native,sourceBinding:binding};
     }
     if(s.watchCoverage)s.watchCoverage={...s.watchCoverage,relevantEvents:nativeEventSummary(recentNativeEvents,s.tabId,a.identity)};
     decision=classify(s,a);
    }
    s.cost.cycleMs=Math.max(s.cost.cycleMs,now()-cycleStart);
    if(s.options.policy==='snapshot')decision.wait=false;
    if(decision.terminal||!decision.wait||single)break;
    const remaining=Math.min(callEnd,s.deadline)-now();if(remaining<=0)break;
    const nextReserve=s.cost.cycleMs+(call.capture?captureEstimate(s):0);
    if(nextReserve>0&&remaining<nextReserve){s.admission={phase:'next-observation-cycle',remainingMs:remaining,observedCostMs:nextReserve,basis:'completed-cycle-and-optional-capture-cost',predictionGuarantee:false};decision={...decision,reason:'insufficient-cycle-budget',wait:false};break;}
    const pause=Math.min(call.pollMs,remaining,decision.verification?.graceRemainingMs>0?decision.verification.graceRemainingMs:Infinity);if(pause>0)await sleep(pause);check(s);
   }while(now()<Math.min(callEnd,s.deadline));
   terminal=decision?.terminal===true;
   if(!decision)decision={state:'budget-exhausted',reason:'call-budget',task:{state:'unknown'}};
   if(now()>=s.deadline){decision={...decision,state:'budget-exhausted',reason:'total-budget'};terminal=true;}
   else if(!terminal&&decision.wait&&now()>=callEnd)decision={...decision,reason:'call-budget'};
   if(call.capture&&s.currentSample&&ctx.remaining()<captureEstimate(s)){
    s.admission={phase:'capture-and-goal-recheck',remainingMs:ctx.remaining(),observedCostMs:captureEstimate(s),basis:s.cost.captureMs>0?'completed-capture-cost':'completed-probe-plus-three-command-costs',predictionGuarantee:false};
    content={state:'not-attempted',reason:'insufficient-capture-budget'};
    if(terminal&&decision.reason==='goal-observed'){terminal=false;decision={...decision,state:'usable-provisional',reason:'insufficient-capture-budget'};}
   }else if(call.capture&&s.currentSample&&now()<Math.min(callEnd,s.deadline)){
    const captureStart=now();
    const beforeRead=decision.task?.state??'unknown';
    const beforeReadReason=decision.reason;
    content=await capture(c,s,ctx);
    if(['source-changed','source-unavailable'].includes(content.state)){
     if(content.state==='source-changed'){s.currentSample=false;s.assessment=null;}
     terminal=false;decision={...decision,state:'pending',reason:content.state==='source-changed'?'source-changed-during-capture':'source-unavailable-during-capture',task:{...decision.task,state:'unknown'}};
    }
    else if(content.state==='captured'){
     content.coherence.predicateAndReadAtomic=false;content.coherence.goalBeforeRead=beforeRead;
     if(now()<Math.min(callEnd,s.deadline)){
      s.phase='post-capture-goal-probe';const probeStart=now(),afterSample=await sensor(s,'postCaptureProbe',()=>providers.probe(c,s,ctx));check(s);s.cost.probeMs=Math.max(s.cost.probeMs,now()-probeStart);s.samples++;
      s.cost.captureMs=Math.max(s.cost.captureMs,now()-captureStart);
      const afterAssessment=assessReadiness084(afterSample);
      const {url,document}=afterAssessment.identity;
      const endIdentity={url,document,loaderId:afterSample.loaderId??null};
      if(afterAssessment.state==='source-changed'||!identitySame(s.identity,endIdentity)){
       const crossed=afterAssessment.state==='source-changed';
       if(crossed)s.crossedSamples++;
       s.currentSample=false;s.assessment=null;terminal=false;
       decision={state:'pending',reason:'source-changed-after-capture',...(crossed?{sourceContinuity:'crossed-probe'}:{}),task:{state:'unknown'}};
       content={state:'source-changed',reason:'source-changed-after-capture',expectedIdentity:s.identity,
        acquiredIdentity:content.acquiredIdentity,endIdentity,coherence:{identityStable:false,atomicWholePage:false,
         predicateAndReadAtomic:false,goalBeforeRead:beforeRead,goalAfterRead:'source-changed'}};
      }else{
       s.assessment=afterAssessment;goalObservationEnd=s.sensorTimes.postCaptureProbe.endedElapsedMs;decision=classify(s,afterAssessment);terminal=decision.terminal===true;
       content.coherence.goalAfterRead=decision.task.state;
       const captureEligible=reason=>['goal-observed','snapshot','explicit-empty-marker'].includes(reason);
       const predicateChanged=decision.task.state!==beforeRead||afterAssessment.conflicts.length>0;
       if(!captureEligible(decision.reason))content.provisional=true;
       else if(predicateChanged||!captureEligible(beforeReadReason)){
        content.provisional=true;terminal=false;
        decision={...decision,state:'usable-provisional',reason:predicateChanged?'predicate-changed-around-read':'readiness-changed-around-read'};
       }
      }
     }else{
      terminal=false;decision={...decision,state:'usable-provisional',reason:'post-capture-goal-not-observed',task:{...decision.task,state:'unknown'}};
      content.provisional=true;content.coherence.goalAfterRead='not-observed-budget';
     }
    }
   }else if(call.capture)content={state:'not-attempted',reason:'no-current-source-or-budget'};
   // Capturing may consume the remaining total budget.
   if(now()>=s.deadline){decision={...decision,state:'budget-exhausted',reason:'total-budget'};terminal=true;}
  }catch(e){
   const code=boundedCode(e);s.uncertain=!(e?.dispatch==='not-attempted'&&e?.effectUnknown===false);terminal=true;
   const transportDeadline=code==='TRANSPORT_RESULT_UNAVAILABLE'&&now()>=callEnd&&
    e?.diagnostic?.reason==='transport_timeout_effect_unknown';
   const missedAdmission=['READINESS_BUDGET_ADMISSION','READINESS_DEADLINE'].includes(code);
   if(missedAdmission&&now()<s.deadline){terminal=false;decision={state:'pending',reason:'insufficient-command-budget',task:{state:'unknown'}};}
   else if(transportDeadline){decision={state:'budget-exhausted',reason:'call-budget-during-transport',
    failure:{phase:s.phase,code,upstreamCommandMayStillRun:s.uncertain,siteFailure:'not-established',
     next:'Reconcile the original operation, then use a larger passive observation budget on the same tab if needed.'},task:{state:'unknown'}};}
   else decision={state:code==='READINESS_EXPIRED'||code==='READINESS_DEADLINE'?'budget-exhausted':'observation-unavailable',reason:code,failure:{phase:s.phase,code,upstreamCommandMayStillRun:s.uncertain,siteFailure:'not-established'},task:{state:'unknown'}};
   if(content?.state==='captured'){
    s.assessment=null;
    content.provisional=true;
    content.coherence.goalAfterRead=missedAdmission?'not-observed-admission-budget':'observation-unavailable';
   }
  }
  try{
   if(s.currentSample&&goalObservationEnd>=0){
    const afterTotal=goalObservationEnd>=s.options.totalBudgetMs;
    const afterCall=goalObservationEnd>=callEnd-s.started;
    if(afterCall||call.requireWithinCallBudget){
     const observationTiming=afterTotal?'received-after-total-deadline':afterCall?'received-after-call-deadline':'within-call-deadline';
     decision.task={...decision.task,observationTiming};
    }
    if(afterCall&&!afterTotal&&call.requireWithinCallBudget&&['usable','usable-provisional'].includes(decision.state)){
     terminal=false;decision={...decision,state:'pending',reason:'observation-after-call-deadline'};
     if(content?.state==='captured')content.provisional=true;
    }
   }
   // Preserve the acquisition identity as historical evidence. A selector match
   // alongside busy or conflicting evidence cannot validate the captured body.
   if(content?.state==='captured'&&(content.provisional||decision.state==='budget-exhausted')){
    content.provisional=true;
    s.currentSample=false;
   }
   const shouldEnd=single||terminal;
   if(shouldEnd)cleanup=await closeOwned(c,s,ctx);
   if(shouldEnd)forget(c,s);
   if(decision.verification)decision.verification.graceRemainingMs=s.verification?Math.max(0,s.verification.episode.graceDeadlineElapsedMs-(now()-s.started)):0;
   const verification={...(decision.verification??{state:'unknown'}),episodes:s.verificationEpisodes.map(e=>({...e,postGraceSample:e.postGraceSample?{...e.postGraceSample}:null,evidence:[...e.evidence],elapsedMs:Math.max(0,(e.endElapsedMs??now()-s.started)-e.startElapsedMs)})),droppedEpisodes:s.verificationDropped,episodeClock:'host-monotonic-elapsed-ms',historyMeaning:'Observed marker/candidate episodes and subsequent goal observations only; no solver, actor or server verification outcome is established.'};
   const full={kind:'content-observation084',state:decision.state,stopReason:decision.reason,...(decision.sourceContinuity?{sourceContinuity:decision.sourceContinuity}:{}),task:decision.task??{state:'unknown'},transition:decision.transition??{state:'unknown'},verification,...(decision.failure?{failure:decision.failure}:{}),source:{tabId:s.tabId,documentEpoch:s.documentEpoch,routeRevision:s.routeRevision,identity:s.identity,identityState:s.currentSample?'current-coherent-sample':'last-coherent-sample-or-unavailable',originalClaim:'exact-object-and-generation',sourceChanges:s.transitions},assessment:s.assessment??null,native:s.native??null,content,budget:budget(s,callStart,callEnd,call.callBudgetMs),diagnostics:{clockOrigin:'observation-start-host-monotonic',sourceBindingMismatch:s.sourceMismatch??null,sensorTimes:structuredClone(s.sensorTimes),phaseCosts:structuredClone(s.phaseCosts),nativeAgeMs:s.sensorTimes.native?Math.max(0,now()-s.started-s.sensorTimes.native.endedElapsedMs):null,meaning:'Each sensor has its own observation interval; native metadata and later DOM evidence need not be simultaneous. Transport durations do not establish site CPU cost.'},continuation:shouldEnd?null:{handle:handle(s),method:'continueContent',next:'observe-live-same-tab',repeatOriginalAction:false,reload:false,remainingTotalMs:Math.max(0,s.deadline-now())},next:shouldEnd?'ended':'live-reobserve-or-close',coverage:{provider:s.scoped?'playwright-extension-pages':'native-sensors',pageRealm:s.scoped?'scoped-main-world':'isolated-or-injected-sensor',samples:s.samples,crossedSamples:s.crossedSamples,nativeEvents:s.watchCoverage??{state:'not-armed'},documentWatch:'not-used',continuousHistory:false,responseHeaders:'not-observed',pageTimers:'not-observed',contentAtomicity:'not-claimed',owner:'this-process-and-client-instance'},cleanup,limits};full.suggestions=decision.reason==='incomplete-probe'?incompleteProbeSuggestions(s.assessment?.coverage,s.options):decision.task?.state==='not-yet-matched'?[{method:'waitAndRead068',reason:'Consider an explicit target contract or frame/subtree read if the goal lies outside main light DOM; no automatic fallback.'}]:[];
   full.assessmentScope={document:'main',goal:full.task.state,content:content?.state??'not-requested',
    targetSample:!s.options.goal?'not-requested':!s.currentSample||!s.assessment?.goal?'unverified':
      s.assessment.goal.firstMatchObserved?'first-match-observed':s.assessment.goal.incomplete?'incomplete':
      s.assessment.coverage?.truncated?'partial':'no-match-at-sample',
    probeLimit:s.assessment?.coverage?.reason??null,maxNodes:s.options.maxNodes,budgetMs:s.options.budgetMs,
    meaning:'Readiness, goal match and content capture are distinct observations. Verify the requested target before relying on the result.'};
   if(!full.suggestions.length&&['observation-unavailable','budget-exhausted'].includes(full.state))
    full.suggestions.push({method:full.continuation?'continueContent':'pageReadiness',
     reason:'Check the current document and observation budget. Inspect a narrower target or frame if applicable. An incomplete sample does not establish absence.'});
   if(verification.candidateObserved&&!full.continuation)full.suggestions.push({method:'pageReadiness',reason:'A possible verification control was visible. Reobserve the same tab if the requested content is still missing.'});
   const goalSample=s.currentSample?s.assessment?.goal:null;
   if(goalSample?.firstMatchObserved)full.goalEvidence={firstSelectedMatchObserved:true,selectorMatchesObserved:goalSample.count,
    uniqueness:goalSample.count>1?'multiple-observed':goalSample.incomplete?'unverified':'unique-at-sample',
    meaning:'Observed match is distinct from complete selector coverage and the requested outcome.'};
   if(s.currentSample&&s.assessment?.accessRoute){
    full.accessRoute=s.assessment.accessRoute;
    if(decision.task?.state!=='matched-at-sample')full.suggestions.push({method:'pageReadiness',
     reason:'A route name or visible form suggests a sign-in or verification surface. Check the intended content with a specific marker in the original tab.'});
   }
   if(s.currentSample&&s.assessment){
    const a=s.assessment;
    full.accessDecision=describeAccess({notice:a.interstitial,route:a.accessRoute,
     challenge:a.hints?.find(h=>verificationKinds.has(h.kind)),
     partial:!!a.coverage?.truncated,status:a.navigationTiming?.state==='observed'?a.navigationTiming.status:null,
     matched:s.options.goal||s.options.markers.ready?decision.task?.state==='matched-at-sample':undefined});
   }
   if(s.currentSample&&s.assessment?.interstitial){
    full.interstitial={...s.assessment.interstitial,taskEffect:decision.task?.state==='matched-at-sample'?'candidate-coexists-with-goal':'unverified'};
    if(decision.task?.state!=='matched-at-sample')full.suggestions.push({method:'pageReadiness',
     reason:'A warning, access check, maintenance page or market selection may explain this document. Inspect the same tab passively. Respect denials and leave any human verification to the user. No interaction was performed.'});
   }
   if(full.continuation&&['insufficient-cycle-budget','insufficient-probe-budget','insufficient-command-budget','insufficient-capture-budget'].includes(decision.reason)){
    const minimum=Math.ceil(s.admission?.observedCostMs??s.cost.cycleMs);
    const estimatedCallBudgetMs=Math.ceil(Math.max(minimum,s.cost.cycleMs+(call.capture?captureEstimate(s):0)));
    const remaining=Math.floor(full.budget.remainingTotalMs);
    const measuredProbeMs=Math.max(s.cost.cycleMs,s.cost.probeMs,(s.scoped?1:4)*s.cost.commandMs);
    const probeBudgetMs=Math.ceil(measuredProbeMs+Math.max(10,measuredProbeMs*0.1));
    const probeFits=probeBudgetMs<=remaining&&probeBudgetMs<=300000;
    full.continuation.recovery={
     reason:decision.reason,newSample:full.source.identityState==='current-coherent-sample',
     estimatedMinimumMs:minimum,estimateGuarantee:false,
     ...(estimatedCallBudgetMs>call.callBudgetMs&&estimatedCallBudgetMs<=remaining&&estimatedCallBudgetMs<=300000
       ?{longerCall:{callBudgetMs:estimatedCallBudgetMs}}:{}),
     ...(call.capture?probeFits
       ?{probeOnly:{capture:false,...(probeBudgetMs>call.callBudgetMs?{callBudgetMs:probeBudgetMs}:{})}}
       :{probeOnlyUnavailable:'estimated-probe-does-not-fit-remaining-budget'}:{})
    };
   }
   full.coverage.samplesThisCall=s.samples-samplesBefore;
   if(decision.task?.navigationPredicate==='not-matched'){
    full.suggestions.push({method:'observeContent',options:{expectedURL:s.options.expectedURL},reason:'The current sample comes from another route. Observe the requested URL with the same goal and markers before using this result.'});
   }
   const navigationStatus=s.assessment?.navigationTiming?.status;
   const exceptionalStatus=navigationStatus===202||Number.isInteger(navigationStatus)&&navigationStatus>=400&&navigationStatus<=599;
   if(exceptionalStatus||nativePendingState(s.native)&&(['pending','failed-observed','needs-interaction'].includes(full.state)||['observed-marker','verification-candidate'].includes(verification.state))){
    full.suggestions.push({method:'navigationStatus072',options:{includePage:false},reason:'Inspect the local navigation receipt for this tab and check its source scope before using any reported HTTP status or Retry-After.'});
   }
   return present(c,full,call);
  }finally{s.busy=false;busyClients.delete(c);}
 }
 function start(c,tabId,input,{single=false}={}){
  const normalized=options(input,{single});if(!Number.isSafeInteger(tabId)||tabId<0)throw fail('READINESS_INVALID','Explicit tab ID required');if(busyClients.has(c))throw fail('READINESS_BUSY','An observation call is already running on this client');prune();
  const map=mapFor(c);if(map.size>=8||live.size>=64)throw fail('READINESS_LIMIT','At most eight observations per client and 64 per process; close or expire an existing observation');
  const guard=originalClaimGuard083(c,tabId);if(typeof guard.connection!=='string'||!guard.connection||typeof guard.session!=='string'||!guard.session)throw fail('READINESS_CLAIM_REQUIRED','Active claimed tab and session required');
  const started=now(),s={id:randomUUID(),client:c,tabId,guard,options:normalized,started,deadline:started+normalized.totalBudgetMs,expires:started+600000,goalDigest:digest({goal:normalized.goal,ready:normalized.markers.ready??null,expectedURL:normalized.expectedURL}),documentEpoch:0,routeRevision:0,transitions:[],samples:0,crossedSamples:0,verificationEpisodes:[],verificationDropped:0,callCommands:0,commandAttempts:0,callSensors:0,callCustomSensors:0,phaseCosts:{},sensorTimes:{},cost:{commandMs:0,probeMs:0,cycleMs:0,captureMs:0}};map.set(s.id,s);live.add(s);return s;
 }
 const methods={
  async pageReadiness(tabId,input={}){const s=start(this,tabId,input,{single:true});return run(this,s,s.options,{single:true});},
  async observeContent(tabId,input={}){const s=start(this,tabId,input);try{return await run(this,s,s.options);}catch(e){forget(this,s);throw e;}},
  async continueContent(h,input={}){const call=options(input,{continuing:true}),s=find(this,h);return run(this,s,{...call,capture:input.capture??s.options.capture,pollMs:input.pollMs??s.options.pollMs,callBudgetMs:input.callBudgetMs??s.options.callBudgetMs,requireWithinCallBudget:input.requireWithinCallBudget??s.options.requireWithinCallBudget,detail:input.detail??s.options.detail,retention:input.retention??s.options.retention});},
  async closeContentObservation(h){const s=find(this,h);if(s.closing)return s.closing;if(s.busy||busyClients.has(this))throw fail('READINESS_BUSY','Observation is running; no conflicting cleanup was dispatched');busyClients.add(this);s.busy=true;s.closing=(async()=>{let cleanup;try{check(s);cleanup=await closeOwned(this,s,context(s,Math.min(s.deadline,now()+Math.max(1000,Math.ceil(s.cost.commandMs*1.5)))));}catch(e){cleanup={state:'deferred-to-watch-ttl',code:boundedCode(e)};}finally{s.busy=false;busyClients.delete(this);}forget(this,s);return {kind:'content-observation-close084',state:'closed',continuation:null,cleanup};})();return s.closing;}
 };
 async function cleanup(c){
  const map=mapFor(c),results=[];
  for(const s of [...map.values()]){
   const observation=handle(s);
   if(busyClients.has(c)||s.busy){
    results.push({handle:observation,tabId:s.tabId,state:'busy',reason:s.busy?'observation-running':'client-in-use'});
   }else if(s.closed){
    results.push({handle:observation,tabId:s.tabId,state:'already-closed'});
   }else{
    const closed=await methods.closeContentObservation.call(c,observation);
    results.push({handle:observation,tabId:s.tabId,...closed});
   }
  }
  return {kind:'content-observation-cleanup084',results,scope:'only this client coordinator watches'};
 }
 async function arm(c,tabId,input={}){
  const s=start(c,tabId,input),callStart=now(),ctx=context(s,Math.min(s.deadline,callStart+s.options.callBudgetMs));
  busyClients.add(c);s.busy=true;
  try{
   s.native=await providers.native(c,s,ctx);check(s);
   if(s.options.watch){s.watchAttempted=true;try{const w=await providers.openWatch(c,s,ctx);check(s);if(!w?.handle)throw fail('READINESS_WATCH_UNAVAILABLE','Native watch unavailable');s.watch={...w,cursor:0};s.watchCoverage={state:'armed',event:'tabs.onUpdated',lateStart:false,dropped:0};}catch(e){if(['API_UNAVAILABLE','SCOPE_UNAVAILABLE','METHOD_RESTRICTED','READINESS_WATCH_UNAVAILABLE'].includes(e?.code))s.watchCoverage={state:'unsupported',code:boundedCode(e)};else throw e;}}
   return {kind:'content-observation-armed084',handle:handle(s),continuation:{handle:handle(s),method:'continueContent'},preNavigationObservation:s.watch?'native-tabs-event-watch':'not-armed',deadlineRemainingMs:Math.max(0,s.deadline-now()),coverage:{pageProbe:'not-run',responseHeaders:'not-observed',pageTimers:'not-observed'}};
  }catch(e){s.uncertain=!(e?.dispatch==='not-attempted'&&e?.effectUnknown===false);forget(c,s);throw e;}
  finally{s.busy=false;busyClients.delete(c);}
 }
 return {methods,cleanup,arm};
}
const coordinator=createReadiness084Coordinator();
export const readiness084Methods=coordinator.methods;
export const cleanupReadiness084=coordinator.cleanup;
export const armContentObservation084=coordinator.arm;
