import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const req=createRequire(new URL('../runtime/package.json',import.meta.url));
const knownAuditCache=new Map();
export const lhFail064=(code,message)=>Object.assign(Error(message),{code});
export async function resolveLighthouseEndpoint064(endpoint,{allowHTTPS=false,allowDefaultPort=false}={}){
  const base=new URL(endpoint);
  if(!(base.protocol==='http:'||allowHTTPS&&base.protocol==='https:')||!['127.0.0.1','localhost','[::1]'].includes(base.hostname)||!allowDefaultPort&&!base.port||base.username||base.password||base.search||base.hash||base.pathname!=='/')throw lhFail064('PROVIDER_METADATA_INVALID','Explicit loopback HTTP port required');
  const res=await fetch(new URL('/json/version',base),{redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!res.ok||!res.body)throw lhFail064('PROVIDER_UNAVAILABLE','Unable to read authorized loopback provider metadata');
  const chunks=[];let size=0;
  try{for await(const chunk of res.body){size+=chunk.length;if(size>65536)throw lhFail064('PROVIDER_METADATA_INVALID','Provider metadata exceeds bound');chunks.push(chunk);}}
  catch(e){throw e;}
  let ws;try{const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));ws=new URL(data.webSocketDebuggerUrl);}catch{throw lhFail064('PROVIDER_METADATA_INVALID','Invalid provider WebSocket metadata');}
  const portOf=u=>u.port||(['https:','wss:'].includes(u.protocol)?'443':'80');
  if(!['ws:','wss:'].includes(ws.protocol)||!['127.0.0.1','localhost','[::1]'].includes(ws.hostname)||portOf(ws)!==portOf(base)||base.protocol==='https:'&&ws.protocol!=='wss:'||ws.username||ws.password||ws.search||ws.hash)throw lhFail064('PROVIDER_METADATA_INVALID','Provider metadata may not redirect connection outside its authorized loopback port');
  return ws.href;
}
export function lighthouseLocation064(){
  try{return {available:true,entry:req.resolve('lighthouse'),version:req('lighthouse/package.json').version};}
  catch{return {available:false,reason:'Optional compatible Lighthouse provider is not installed; ordinary browser operations and offline result queries remain available.'};}
}
export async function loadLighthouse064(){
  const p=lighthouseLocation064();
  if(!p.available)throw lhFail064('PROVIDER_UNAVAILABLE',p.reason);
  try{return {api:await import(pathToFileURL(p.entry).href),...p};}
  catch{throw lhFail064('PROVIDER_UNAVAILABLE','Optional Lighthouse provider could not load; check Node and provider compatibility.');}
}
export function validateLighthouseOptions064(o={}){
  const mode=o.mode??'navigation',profile=o.profile??'observed',storage=o.storage??'preserve';
  if(!['navigation','snapshot','timespan'].includes(mode)||!['observed','desktop','mobile'].includes(profile)||!['preserve','clear'].includes(storage))throw lhFail064('INVALID_ARGUMENT','Invalid Lighthouse mode, profile or storage policy');
  for(const k of ['categories','audits'])if(o[k]!==undefined&&(!Array.isArray(o[k])||!o[k].length||o[k].length>64||o[k].some(x=>typeof x!=='string'||!/^[-a-z0-9/]{1,120}$/.test(x))))throw lhFail064('INVALID_ARGUMENT',`Invalid ${k}`);
  if(o.categories&&o.audits)throw lhFail064('INVALID_ARGUMENT','Select categories or audits, not both');
  const throttling=o.throttling??(profile==='observed'?'provided':'simulate');
  if(!['provided','simulate','devtools'].includes(throttling))throw lhFail064('INVALID_ARGUMENT','Invalid throttling method');
  if(o.cpuSlowdownMultiplier!==undefined&&(!Number.isFinite(o.cpuSlowdownMultiplier)||o.cpuSlowdownMultiplier<1||o.cpuSlowdownMultiplier>20))throw lhFail064('INVALID_ARGUMENT','CPU slowdown must be between 1 and 20');
  return {mode,profile,storage,throttling};
}
export async function lighthouseConfig064(o={}){
  const selected=validateLighthouseOptions064(o),provider=await loadLighthouse064();
  const config=selected.profile==='mobile'?undefined:provider.api.desktopConfig;
  const flags={logLevel:'silent',disableStorageReset:selected.storage==='preserve',throttlingMethod:selected.throttling,
    ...(selected.profile==='observed'?{screenEmulation:{disabled:true}}:{}),
    ...(o.categories?{onlyCategories:o.categories}:{}),...(o.audits?{onlyAudits:o.audits}:{}),
    ...(o.cpuSlowdownMultiplier!==undefined?{throttling:{cpuSlowdownMultiplier:o.cpuSlowdownMultiplier}}:{})};
  return {...selected,...provider,config,flags};
}
export function lighthouseFlagsForMode064(c,mode){
  const flags={...c.flags};
  if(flags.onlyCategories){
    const requested=flags.onlyCategories;flags.onlyCategories=requested.filter(id=>{const cat=c.api.defaultConfig.categories[id];return cat&&(!cat.supportedModes||cat.supportedModes.includes(mode));});
    if(!flags.onlyCategories.length)throw lhFail064('LIGHTHOUSE_MODE_UNSUPPORTED','None of the selected categories supports this capture mode');
  }
  return flags;
}
export function validateCapturedLighthouseFlags064(flags){
  const allowed=['logLevel','disableStorageReset','throttlingMethod','screenEmulation','onlyCategories','onlyAudits','throttling','name','usePassiveGathering','skipAboutBlank'];
  if(!flags||typeof flags!=='object'||Array.isArray(flags)||Object.keys(flags).some(k=>!allowed.includes(k)))throw lhFail064('CAPTURE_INVALID','Capture contains unsupported executable/configuration flags');
  validateLighthouseOptions064({categories:flags.onlyCategories,audits:flags.onlyAudits,throttling:flags.throttlingMethod,cpuSlowdownMultiplier:flags.throttling?.cpuSlowdownMultiplier});
  if(flags.logLevel!=='silent'||['disableStorageReset','usePassiveGathering','skipAboutBlank'].some(k=>flags[k]!==undefined&&typeof flags[k]!=='boolean')||flags.name!==undefined&&(typeof flags.name!=='string'||flags.name.length>120))throw lhFail064('CAPTURE_INVALID','Invalid capture flags');
  if(flags.screenEmulation!==undefined&&(!flags.screenEmulation||Array.isArray(flags.screenEmulation)||Object.keys(flags.screenEmulation).some(k=>k!=='disabled')||flags.screenEmulation.disabled!==true))throw lhFail064('CAPTURE_INVALID','Unsupported capture screen settings');
  if(flags.throttling!==undefined&&(!flags.throttling||typeof flags.throttling!=='object'||Array.isArray(flags.throttling)||Object.keys(flags.throttling).some(k=>k!=='cpuSlowdownMultiplier')))throw lhFail064('CAPTURE_INVALID','Unsupported capture throttling settings');
}
export async function planLighthouseAudit064(o={}){
  const selected=validateLighthouseOptions064(o),p=lighthouseLocation064();
  if(!p.available)return {kind:'lighthouse-plan',provider:p,selection:selected,browserContacted:false};
  const c=await lighthouseConfig064(o);
  // A pinned, isolated metadata adapter; not required by ordinary browser use.
  // The public audit API still performs the authoritative configuration checks.
  let resolved;
  try{const {initializeConfig}=await import(new URL('./config/config.js',pathToFileURL(c.entry)));
    if(o.categories?.some(id=>!Object.hasOwn(c.api.defaultConfig.categories,id)))throw Error('Unknown Lighthouse category');
    if(o.audits){
      let known=knownAuditCache.get(c.entry);
      if(!known){known=new Set();for(const mode of ['navigation','snapshot','timespan']){const {resolvedConfig}=await initializeConfig(mode,c.config,{logLevel:'silent'});for(const a of resolvedConfig.audits)known.add(a.implementation.meta.id);}knownAuditCache.set(c.entry,known);}
      if(o.audits.some(id=>!known.has(id)))throw Error('Unknown Lighthouse audit identifier');
    }
    resolved=(await initializeConfig(c.mode,c.config,lighthouseFlagsForMode064(c,c.mode))).resolvedConfig;}
  catch(e){throw lhFail064('LIGHTHOUSE_CONFIG_INVALID',String(e.message).slice(0,500));}
  const audits=resolved.audits.map(x=>({id:x.implementation.meta.id,requires:x.implementation.meta.requiredArtifacts??[]}));
  const max=o.maxAudits??30;
  if(!Number.isSafeInteger(max)||max<1||max>200)throw lhFail064('INVALID_ARGUMENT','maxAudits must be 1..200');
  return {kind:'lighthouse-plan',provider:{available:true,version:c.version},selection:selected,browserContacted:false,
    categories:Object.keys(resolved.categories??{}),audits:audits.slice(0,max),coverage:{totalAudits:audits.length,returnedAudits:Math.min(max,audits.length),truncated:audits.length>max},
    gatherers:resolved.artifacts.map(x=>x.id),unavailableAudits:(o.audits??[]).filter(id=>!audits.some(a=>a.id===id)),unavailableCategories:(o.categories??[]).filter(id=>!Object.hasOwn(resolved.categories??{},id)),
    effects:{navigation:c.mode==='navigation'||o.url!==undefined,preparationNavigation:c.mode!=='navigation'&&o.url!==undefined,existingPageSelected:o.pageURL!==undefined,additionalPageRequests:true,storageReset:c.mode==='navigation'&&c.storage==='clear',emulationChanged:c.profile!=='observed',throttling:resolved.settings.throttlingMethod},
    warnings:['HIGH COST / SENSITIVE: acquisition, profiling and retained artifacts can be expensive and contain private data.',
      'Plans describe selected definitions, not browser support, completed audits or proof of absence.',
      'Snapshot does not measure a timeline; timespan does not provide an overall navigation performance score.',
      'Agentic Browsing is evolving. WebMCP checks can be navigation-only; optional discovery metadata is not a site requirement.',
      'Provided throttling preserves external conditions; it does not prove that no external throttling, VM contention or extension interference exists.']};
}
export const lighthouseSelectionProperties064={
  mode:{enum:['navigation','snapshot','timespan']},profile:{enum:['observed','desktop','mobile']},storage:{enum:['preserve','clear']},
  throttling:{enum:['provided','simulate','devtools']},cpuSlowdownMultiplier:{type:'number',minimum:1,maximum:20},
  categories:{type:'array',minItems:1,maxItems:64,items:{type:'string',pattern:'^[-a-z0-9/]{1,120}$'}},
  audits:{type:'array',minItems:1,maxItems:64,items:{type:'string',pattern:'^[-a-z0-9/]{1,120}$'}},maxAudits:{type:'integer',minimum:1,maximum:200}};
export const lighthousePlanSchema064={type:'object',additionalProperties:false,properties:{...lighthouseSelectionProperties064,url:{type:'string'},pageURL:{type:'string'}}};
