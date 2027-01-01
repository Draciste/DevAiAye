import {marketClockInfo} from './market-clock.mjs';
import {inspectDirectPlaywright} from './direct-playwright.mjs';
import {configuredDevtools} from './update/devtools-package.mjs';
import {open,stat,lstat,realpath} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {performance} from 'node:perf_hooks';
import {activeSuffix} from './public-suffix-cache.mjs';
import {inspectSuffixAge} from './public-suffix.mjs';
import {inspectRuntimeEnvironment} from './runtime-environment.mjs';
import {hasConnectionToken077,connectionTokenState077} from './connection077.mjs';
import {mediaToolNames,resolveMediaTool,configuredMediaPair,installedMediaDirectory} from './media-toolchain.mjs';
import {loadSharp} from './sharp-runtime.mjs';
import {inspectFileIdentity} from './update/diagnostics.mjs';
import {inspectRegistryCompatibility} from './attach-collision.mjs';
import {readBoundedJSON} from './bounded-json.mjs';

// Bound the read itself, including when the file grows after stat.
async function manifestResult(file,limit=65536){
 let handle;
 try{
  handle=await open(file,'r');const info=await handle.stat();
  if(!info.isFile())return {value:null,reason:'unreadable',limitBytes:limit};
  if(info.size>limit)return {value:null,reason:'oversized',limitBytes:limit};
  const buffer=Buffer.alloc(limit+1);let used=0;
  while(used<buffer.length){const {bytesRead}=await handle.read(buffer,used,buffer.length-used,null);if(!bytesRead)break;used+=bytesRead;}
  if(used>limit)return {value:null,reason:'oversized',limitBytes:limit};
  try{return {value:JSON.parse(buffer.subarray(0,used).toString('utf8')),reason:null,limitBytes:limit};}
  catch{return {value:null,reason:'invalid',limitBytes:limit};}
 }catch(e){return {value:null,reason:e?.code==='ENOENT'?'missing':'unreadable',limitBytes:limit};}
 finally{await handle?.close().catch(()=>{});}
}
async function manifest(file){return (await manifestResult(file)).value;}
const version=v=>typeof v==='string'&&/^[0-9]+\.[0-9]+\.[0-9]+(?:[-+][0-9A-Za-z.-]+)?$/.test(v)&&v.length<=80?v:null;
const result=(state,evidence)=>({state,evidence});
const safeCode=e=>['DEBUGGER_NOT_ATTACHED','TARGET_UNAVAILABLE','CONNECTION_CLOSED','CONTEXT_MISMATCH','TARGET_DENIED','SOURCE_CHANGED'].includes(e?.code)?e.code:null;
// Executed in the existing extension connection document; never returns raw grants.
export async function extensionSettingsRuntime(){
 const unavailable=()=>({state:'unavailable',value:null});
 const read=(owner,name,convert)=>new Promise(resolve=>{
  if(typeof owner?.[name]!=='function'){resolve(unavailable());return;}
  let done=false;const finish=v=>{if(done)return;done=true;clearTimeout(timer);resolve(v);};
  const timer=setTimeout(()=>finish(unavailable()),750);
  try{owner[name](value=>{if(chrome.runtime?.lastError){finish(unavailable());return;}try{finish(convert(value));}catch{finish(unavailable());}});}catch{finish(unavailable());}
 });
 const [permissions,incognito,file]=await Promise.all([
  read(chrome.permissions,'getAll',p=>{if(!Array.isArray(p?.permissions)||!Array.isArray(p?.origins))return unavailable();return {state:'observed',value:{debugger:p.permissions.includes('debugger'),tabs:p.permissions.includes('tabs'),storage:p.permissions.includes('storage'),allUrls:p.origins.includes('<all_urls>')}};}),
  read(chrome.extension,'isAllowedIncognitoAccess',v=>typeof v==='boolean'?{state:'observed',value:v}:unavailable()),
  read(chrome.extension,'isAllowedFileSchemeAccess',v=>typeof v==='boolean'?{state:'observed',value:v}:unavailable())
 ]);
 return {permissions,incognitoAllowed:incognito,fileSchemeAllowed:file};
}
export function configSummary(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const values={},invalid=[],known=new Set(['extension','tabGroup','webmcp','saveSession','browser','timeout','capabilities','redactUrlParams','console']);let unknown=0;
 for(const key of Object.keys(raw))if(!known.has(key))unknown++;
 for(const key of ['extension','tabGroup','webmcp','saveSession'])if(key in raw){if(typeof raw[key]==='boolean')values[key]=raw[key];else invalid.push(key);}
 if('browser'in raw){const b=raw.browser;if(!b||typeof b!=='object'||Array.isArray(b))invalid.push('browser');else{
  for(const k of Object.keys(b))if(!['browserName','launchOptions'].includes(k))unknown++;
  if('browserName'in b){if(['chromium','firefox','webkit'].includes(b.browserName))values.browserName=b.browserName;else invalid.push('browser.browserName');}
  if('launchOptions'in b){const o=b.launchOptions;if(!o||typeof o!=='object'||Array.isArray(o))invalid.push('browser.launchOptions');else{for(const k of Object.keys(o))if(!['headless','executablePath'].includes(k))unknown++;if('headless'in o){if(typeof o.headless==='boolean')values.headless=o.headless;else invalid.push('browser.launchOptions.headless');}if('executablePath'in o){if(typeof o.executablePath==='string'&&o.executablePath.length>0)values.executableConfigured=true;else invalid.push('browser.launchOptions.executablePath');}}}
 }}
 if('timeout'in raw){const o=raw.timeout;if(!o||typeof o!=='object'||Array.isArray(o))invalid.push('timeout');else for(const k of Object.keys(o)){if(!['action','navigation'].includes(k)){unknown++;continue;}if(Number.isSafeInteger(o[k])&&o[k]>=0&&o[k]<=3600000)(values.timeouts??={})[k]=o[k];else invalid.push('timeout.'+k);}}
 if('capabilities'in raw){const c=raw.capabilities,allowed=['vision','pdf','devtools','testing'];if(Array.isArray(c)&&c.length<=20&&c.every(x=>typeof x==='string'&&allowed.includes(x)))values.capabilities=[...new Set(c)];else invalid.push('capabilities');}
 if('redactUrlParams'in raw){if(Array.isArray(raw.redactUrlParams)&&raw.redactUrlParams.length<=100&&raw.redactUrlParams.every(x=>typeof x==='string'))values.redactUrlParamsConfigured=true;else invalid.push('redactUrlParams');}
 if('console'in raw){const c=raw.console;if(c&&typeof c==='object'&&!Array.isArray(c)){for(const k of Object.keys(c))if(k!=='level')unknown++;if('level'in c){if(['error','warning','info','debug'].includes(c.level))values.consoleLevel=c.level;else invalid.push('console.level');}}else invalid.push('console');}
 return {values,invalid,unknownKeys:unknown};
}

export async function effectiveBridgeConfiguration(root){
 const config=configSummary(await readBoundedJSON(path.join(root,'bridge.config.json'),{maxBytes:65536,maxDepth:10,maxNodes:2000}));
 if(!config||config.invalid.length||config.values.extension===false)throw Error('Invalid bridge configuration');
 return config.values;
}

export const doctorMethods={
 async doctor(tabId,options={}){
  if(tabId!==undefined&&(!Number.isSafeInteger(tabId)||tabId<0))throw new Error('Invalid tab id');
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['browser','timeoutMs','configuration','versions','imageCodec','assets','cache','timings','environment','assetMaxAgeDays'].includes(k))||['browser','configuration','versions','imageCodec','assets','cache','timings','environment'].some(k=>options[k]!==undefined&&typeof options[k]!=='boolean'))throw new Error('Invalid doctor options');
  const assetMaxAgeDays=options.assetMaxAgeDays??7;if(typeof assetMaxAgeDays!=='number'||!Number.isFinite(assetMaxAgeDays)||assetMaxAgeDays<0||assetMaxAgeDays>3650)throw new Error('Invalid asset maximum age');
  const started=options.timings?performance.now():0, phases={};
  const phaseStart=options.timings?performance.now():0;
  const timeoutMs=options.timeoutMs??5000;if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000)throw new Error('Invalid doctor timeout');
  if(tabId!==undefined&&options.browser===false)throw new Error('Target diagnostics require browser diagnostics');
  const root=this.root;
  const [release,config,lock,cli,mcp,entry]=await Promise.all([
   manifest(path.join(root,'RELEASE.json')),manifest(path.join(root,'runtime','package.json')),manifestResult(path.join(root,'runtime','package-lock.json'),1048576),
   manifest(path.join(root,'runtime','node_modules','@playwright','cli','package.json')),manifest(path.join(root,'runtime','node_modules','@playwright','mcp','package.json')),
   stat(path.join(root,'runtime','node_modules','@playwright','cli','playwright-cli.js')).then(s=>s.isFile()).catch(()=>false)
  ]);
  if(options.timings)phases.localManifestsMs=Math.min(3600000,Math.round((performance.now()-phaseStart)*100)/100);
  const checks={};
  const [nodeMajor,nodeMinor]=process.versions.node.split('.').map(Number);checks.node=result(nodeMajor>22||nodeMajor===22&&nodeMinor>=19?'ok':'unsupported',{version:process.versions.node,minimumMajor:22,minimumVersion:'22.19.0',marketClock:marketClockInfo(),platform:process.platform,architecture:process.arch});
  const identity=await inspectFileIdentity(path.join(root,'RELEASE.json'),'doctor-release');
  checks.fileIdentity=result(identity.state,identity);
  const releaseVersion=version(release?.version);
  checks.release=result(release?.name==='DevAiAye'&&releaseVersion?'available':'unavailable',{version:releaseVersion,basis:'local RELEASE.json'});
  const runtime=path.join(root,'runtime');
  const components=[
   ['cli','@playwright/cli',cli,'playwright-cli.js','Microsoft Playwright CLI for the profile bridge'],
   ['mcp','@playwright/mcp',mcp,'cli.js','Microsoft Playwright MCP, independent backup server'],
   ['playwright','playwright',null,'index.mjs','Microsoft Playwright for isolated engines'],
   ['devaiayeMcp','@modelcontextprotocol/sdk',null,'dist/cjs/server/index.js','DevAiAye stdio server, default SDK']
  ];
  const direct=async(key,name,current,file,role)=>{
   const dir=path.join(runtime,'node_modules',name);
   const pin=version(config?.dependencies?.[name]),locked=version(lock.value?.packages?.[`node_modules/${name}`]?.version);
   const item=current?{value:current}:await manifestResult(path.join(dir,'package.json'));
   const installed=item.value,actual=version(installed?.version);
   const present=installed?.name===name&&actual!==null;
   const activeFile=path.join(dir,file);
   let entryState='unverified';
   try{
    const canonical=path.join(await realpath(runtime),'node_modules',name);
    const local=async f=>(await lstat(f)).isFile()&&path.relative(path.join(canonical,path.relative(dir,f)),await realpath(f))==='';
    entryState=await local(path.join(dir,'package.json'))&&await local(activeFile)?'present':'displaced';
   }catch(e){if(e.code==='ENOENT')entryState='missing';}
   const state=item.reason==='missing'?'missing':!pin||!locked?'unavailable':
    !present||entryState!=='present'?'invalid':pin===locked&&locked===actual?'matched':'mismatch';
   checks[key]=result(state,{name,role,pin,locked,installed:present?actual:null,entry:entryState,
    manifest:item.reason??(present?'read':'identity-invalid'),running:'not-checked',
    lockRead:{reason:lock.reason??(!locked?'missing-package-or-version':null),limitBytes:lock.limitBytes},
    basis:'local package manifests and direct entry presence only. No file integrity or runtime check.'});
  };
  await Promise.all(components.map(c=>direct(...c)));
  try{
   const pw=await inspectDirectPlaywright(runtime);
   checks.playwright.evidence.core=pw.core;
   checks.playwright.evidence.resolution='local';
  }catch{
   checks.playwright.evidence.resolution='unverified';
   if(checks.playwright.state==='matched')checks.playwright.state='invalid';
  }
  const sdk=(this.env??process.env).DEVAIAYE_MCP_SDK??'1';
  checks.devaiayeMcp.evidence.requestedGeneration=/^[12]$/.test(sdk)?Number(sdk):'invalid';
  checks.devaiayeMcp.evidence.verify='Call devaiaye_update_status on the actual server and inspect serverRuntime.';
  checks.attachRegistry=await inspectRegistryCompatibility(root);
  checks.cliEntry=result(entry?'available':'unavailable',{basis:'local CLI entry file presence'});
  const axeLocation='node_modules/axe-core';
  const axePin=version(config?.dependencies?.['axe-core']);
  const axeLock=version(lock.value?.packages?.[axeLocation]?.version);
  const axeManifest=await manifest(path.join(runtime,axeLocation,'package.json'));
  const axeInstalled=axeManifest?.name==='axe-core'?version(axeManifest.version):null;
  const axeBundle=await stat(path.join(runtime,axeLocation,'axe.min.js')).then(file=>file.isFile()&&file.size>0&&file.size<=4000000,()=>false);
  checks.axeCore=result(!axeInstalled||!axeBundle?'unavailable':axePin===axeLock&&axeLock===axeInstalled?'matched':'mismatch',{
   directPin:axePin,locked:axeLock,installed:axeInstalled,browserBundle:axeBundle?'present':'missing-or-invalid',
   basis:'local dependency manifests and browser bundle file presence',
  });
  if(options.versions||options.imageCodec){
   let sharp;
   try{sharp=loadSharp();}
   catch(error){checks.imageCodec=result('unavailable',{code:error.code,basis:'local Sharp native module load',next:'Run npm run setup with optional dependencies enabled for this platform.'});}
   if(sharp&&options.imageCodec){
    try{
     const pixel=Buffer.from([16,32,64,255]);
     const png=await sharp(pixel,{raw:{width:1,height:1,channels:4}}).png().toBuffer();
     const decoded=await sharp(png).raw().toBuffer();
     checks.imageCodec=result(decoded.equals(pixel)?'verified':'failed',{basis:'local 1×1 RGBA → PNG → RGBA round trip',...(!decoded.equals(pixel)?{reason:'pixel-mismatch'}:{})});
    }catch{checks.imageCodec=result('failed',{basis:'local PNG round trip',reason:'codec-operation-failed'});}
   }else if(sharp)checks.imageCodec=result('loadable',{version:version(sharp.versions?.sharp),basis:'local Sharp native module load; image decoding and encoding not checked'});
  }
  if(options.configuration){
   checks.admission=result('observed',{tokenPresent:hasConnectionToken077(this.env),tokenState:connectionTokenState077(this.env),basis:'current client/server environment only; credential value omitted',extensionAcceptance:'not-checked',meaning:'A launcher/stdio SDK may filter environment variables. Token presence is not agreement with the current extension token or proof of admission.'});
   const summary=configSummary(await manifest(path.join(root,'bridge.config.json')));checks.configuration=summary?result(summary.invalid.length||summary.unknownKeys?'warning':'available',{...summary,basis:'allowlisted local bridge.config.json; executable path and other values omitted'}):result('unavailable',{reason:'missing, unreadable, oversized or invalid local configuration'});
   let locale=null;try{const l=Intl.DateTimeFormat().resolvedOptions().locale;if(/^[A-Za-z0-9-]{1,50}$/.test(l))locale=l;}catch{}
   const mode=['project-local','explicit-user-state'].includes(this.paths?.mode)?this.paths.mode:null;let cwdRelation='unknown';try{cwdRelation=path.resolve(process.cwd())===path.resolve(root)?'tool-root':'other';}catch{}
   checks.environment=result('available',{platform:process.platform,architecture:process.arch,locale,cwdRelation,stateMode:mode,transportGraceMs:Number.isSafeInteger(this.transportGraceMs)&&this.transportGraceMs>=0&&this.transportGraceMs<=60000?this.transportGraceMs:null,extensionTokenPresent:hasConnectionToken077(this.env),sessionConfigured:typeof this.session==='string'&&this.session.length>0,leaseCount:this.leases instanceof Map?this.leases.size:null,basis:'local process and client state; no secret values or paths'});
  }
  if(options.versions){
   const devtools=await configuredDevtools(this.env??process.env,root).catch(()=>null);
   checks.chromeDevtoolsMcp=result(devtools?.installed?'configured':'unverified',{
    name:'Google Chrome DevTools MCP',binding:devtools?.binding??'unresolved',installed:version(devtools?.installed),
    role:'Chrome diagnostic backup. Built-in DevTools follow the browser. The separate MCP needs host configuration and browser consent.',
    running:'not-checked',privacyFlags:devtools?.privacyFlags??null,
    basis:'selected configuration only. Two opt-out flags checked for direct Codex entries. No command, arguments or running policy returned'});
   const preview=await Promise.all(['server','core'].map(async name=>{
    const pkg=await manifest(path.join(runtime,'mcp-v2','node_modules','@modelcontextprotocol',name,'package.json'));
    return [name,pkg?.name==='@modelcontextprotocol/'+name?version(pkg.version):null];
   }));
   checks.mcpPreview=result(preview.every(([,v])=>v?.startsWith('2.'))?'present':'unverified',{
    ...Object.fromEntries(preview),optional:true,basis:'isolated generation 2 manifests only. Running protocol must be observed at the client.'});
   const witness=await manifest(path.join(root,'tools/tab-witness/manifest.json'));
   checks.tabWitness=result(witness?.name==='DevAiAye Tab Witness'&&version(witness.version)?'packaged':'unavailable',{
    optional:true,version:version(witness?.version),running:'not-checked',basis:'Packaged extension only. Verify a fresh, paired observation separately.'});
   checks.playwrightExtension=result('not_checked',{basis:'A local admission token does not demonstrate a connected extension.'});
   checks.contentFilter=result('unknown',{basis:'Record the active profile and filter for each observation. Compare with a clean disposable profile if a filter could change the result.'});
   const lighthouse=await manifest(path.join(runtime,'node_modules','lighthouse','package.json'));
   const lighthousePin=version(config?.dependencies?.lighthouse),lighthouseInstalled=version(lighthouse?.version);
   checks.lighthouse=result(!lighthouseInstalled?'missing':lighthousePin===lighthouseInstalled?'matched':'mismatch',{
    pin:lighthousePin,installed:lighthouseInstalled,basis:'local package manifests; module execution not checked'
   });
   let lighthouseAxe=null;
   if(lighthouseInstalled)try{
    const resolveForLighthouse=createRequire(path.join(runtime,'node_modules','lighthouse','package.json'));
    const axePath=resolveForLighthouse.resolve('axe-core/package.json');
    const installed=await manifest(axePath);
    if(installed?.name==='axe-core')lighthouseAxe={installed:version(installed.version),
     source:path.relative(runtime,axePath).split(path.sep).join('/').replace(/\/package\.json$/,'')};
   }catch{}
   checks.axeCore.evidence.lighthouse={state:lighthouseAxe?.installed?'available':'unavailable',...lighthouseAxe,
    basis:'Lighthouse package resolution and installed manifest'};
   let pair,selection,locationsMedia=[];
   try{
    pair=await configuredMediaPair();
    locationsMedia=await Promise.all(mediaToolNames.map(name=>resolveMediaTool(undefined,name,runtime,{pair}).catch(()=>null)));
    selection=pair?{state:'qualified-local-pair',owner:pair.owner,build:pair.build,checkedAt:pair.checkedAt,
      basis:'receipt, both file hashes and architecture. Rerun qualification if shared libraries changed.'}:
     {state:'files-only',source:locationsMedia.map(file=>!file?'missing':path.dirname(file)===installedMediaDirectory(runtime)?'managed':'external')};
   }catch{
    selection={state:'invalid-local-pair',next:'Requalify the selected pair or set DEVAIAYE_MEDIA_PAIR=managed.'};
   }
   const present=mediaToolNames.map((_,i)=>Boolean(locationsMedia[i]));
   checks.mediaTools=result(present.every(Boolean)?'available':'incomplete',{
    ...Object.fromEntries(mediaToolNames.map((name,index)=>[name,present[index]])),selection,basis:'configured or managed executable file presence; execution not checked'
   });
   const locations={playwright:'node_modules/playwright/node_modules/playwright-core',direct:'node_modules/playwright-core',cli:'node_modules/@playwright/cli/node_modules/playwright-core',mcp:'node_modules/@playwright/mcp/node_modules/playwright-core'};
   const cores=Object.fromEntries(await Promise.all(Object.entries(locations).map(async([key,location])=>{
    const pkg=await manifest(path.join(root,'runtime',location,'package.json'));
    return [key,{location,installed:pkg?.name==='playwright-core'?version(pkg.version):null,locked:version(lock.value?.packages?.[location]?.version)}];
   })));
   checks.runtimeVersions=result('observed',{node:process.versions.node,v8:process.versions.v8,uv:process.versions.uv,basis:'current Node process'});
   checks.playwrightCore=result(cores.direct.installed?'available':'unavailable',{version:cores.direct.installed,locations:cores,basis:'local installed manifests and lock paths; no runtime invocation or integrity proof'});
   checks.backend=result('declared',{name:'existing-playwright-extension',basis:'DevAiAye bridge implementation'});
   checks.engineVersion=result('not_checked',{reason:'a matching claimed target is required'});
  }
  if(options.environment)checks.runtimeEnvironment=result('observed',await inspectRuntimeEnvironment());
  if(options.assets){
   const t=options.timings?performance.now():0;
   try{
    const {source,storage,maintenance}=await activeSuffix(root);
    checks.assets=result('available',{asset:'public-suffix-list',storage,maintenance,...inspectSuffixAge(source,assetMaxAgeDays),sha256:source.sha256,downloadedAt:source.downloadedAt,version:source.version,commit:source.commit,ruleCount:source.ruleCount,basis:'validated local PSL and source metadata; age is advisory, not live freshness or authenticity'});
   }catch(e){checks.assets=result(e?.message==='PSL source hash mismatch'?'integrity-mismatch':'unavailable',{asset:'public-suffix-list',reason:e?.message==='PSL source hash mismatch'?'local data and metadata hash differ':e?.code==='ENOENT'?'local asset or metadata missing':'local asset or metadata unreadable or invalid',basis:'local validation only; cause undetermined'});}
   if(options.timings)phases.assetsMs=Math.min(3600000,Math.round((performance.now()-t)*100)/100);
  }
  if(options.cache){
   const t=options.timings?performance.now():0, cached=this.cache;
   if(!cached||typeof cached!=='object'||Array.isArray(cached))checks.cache=result('unavailable',{scope:'current client memory only',reason:'no in-memory capability cache'});
   else{
    const age=Number.isFinite(cached.checkedAt)?Date.now()-cached.checkedAt:null;
    checks.cache=result('observed',{scope:'current client memory only',schema: Number.isSafeInteger(cached.schema)&&cached.schema>=0&&cached.schema<=100?cached.schema:null,schemaMatch:cached.schema===2,featuresRevision:Number.isSafeInteger(cached.featuresRevision)&&cached.featuresRevision>=0&&cached.featuresRevision<=100000?cached.featuresRevision:null,featureRevisionMatch:'not_checked',releaseMatch:releaseVersion&&version(cached.release)?releaseVersion===cached.release:null,ageMs:age!==null&&age>=0?Math.min(age,Number.MAX_SAFE_INTEGER):null,ageState:age===null?'unknown':age<0?'future':age<300000?'within-cache-window':'expired',connectionIdentityMatch:'not_checked',extensionVersionMatch:'not_checked',basis:'declared local cache fields only; no current connection identity or runtime health checked'});
   }
   if(options.timings)phases.cacheMs=Math.min(3600000,Math.round((performance.now()-t)*100)/100);
  }
  const browser=tabId!==undefined||options.browser===true;
  checks.connection=result('not_checked',{reason:'browser diagnostics not requested'});
  checks.target=result('not_checked',{reason:tabId===undefined?'target not requested':'connection not checked'});
  if(options.configuration)checks.browserSettings=result(browser?'unavailable':'not_checked',{reason:browser?'connection check unavailable':'browser diagnostics not requested'});
  if(browser){
   let info;
   try{
    // Explicit timeout through the normal session transport; do not attach or enumerate tabs in output.
    const scoped=await this.pageProviderBinding092?.();
    info=scoped?await this.pageProviderCall092('info',scoped,{}, {timeoutMs}):await this.run(`async page=>{const pages=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html'));if(pages.length!==1)throw new Error('Connection page unavailable or ambiguous');return pages[0].evaluate(async()=>{const self=await chrome.tabs.getCurrent();const status=await chrome.runtime.sendMessage({type:'getConnectionStatus'});const own=status.connections.filter(c=>c.connectedTabIds.includes(self.id));if(own.length!==1)throw new Error('Connection unavailable or ambiguous');const contexts=await chrome.runtime.getContexts({contextTypes:['TAB'],tabIds:[self.id]});const doc=contexts.find(c=>c.documentId)?.documentId;if(!doc)throw new Error('Connection identity unavailable');const settings=${options.configuration?`await (${extensionSettingsRuntime.toString()})()`:'null'};return {connectionDocument:doc,tabIds:own[0].connectedTabIds,extensionVersion:chrome.runtime.getManifest().version,settings};});}`,{timeoutMs});
    if(!info||typeof info.connectionDocument!=='string'||!Array.isArray(info.tabIds))throw new Error('Malformed connection response');
    checks.connection=result('observed',{extensionVersion:version(info.extensionVersion),basis:scoped?'Playwright session-scoped page connection':'existing session connection response'});
    if(options.versions&&version(info.extensionVersion))checks.playwrightExtension=result('observed',{
     connectedVersion:version(info.extensionVersion),basis:checks.connection.evidence.basis});
    if(options.configuration&&scoped)checks.browserSettings=result('unavailable',{reason:'Connected Page provider does not expose browser-wide extension settings'});
    if(options.configuration&&!scoped){const valid=x=>x?.state==='observed'&&typeof x.value==='boolean'?{state:'observed',value:x.value}:{state:'unavailable',value:null};const p=info.settings?.permissions;const v=p?.value;checks.browserSettings=result('observed',{permissions:p?.state==='observed'&&['debugger','tabs','storage','allUrls'].every(k=>typeof v?.[k]==='boolean')?{state:'observed',value:{debugger:v.debugger,tabs:v.tabs,storage:v.storage,allUrls:v.allUrls}}:{state:'unavailable',value:null},incognitoAllowed:valid(info.settings?.incognitoAllowed),fileSchemeAllowed:valid(info.settings?.fileSchemeAllowed),basis:'existing extension connection; allUrls denotes exact <all_urls> grant only'});}
   }catch{info=null;checks.connection=result('unavailable',{reason:'connection or transport check failed; cause undetermined'});checks.target=result('not_checked',{reason:'connection unavailable or indeterminate'});}
   if(info&&tabId!==undefined){
    const lease=this.leases?.get(tabId);
    if(!lease)checks.target=result('not_checked',{reason:'target has no local claim'});
    else if(lease.connectionDocument!==info.connectionDocument||!info.tabIds.includes(tabId))checks.target=result('unavailable',{reason:'claim does not match current connection'});
    else try{
     const code=await this.targetCode(tabId,options.versions?"return target.evaluate(()=>({readyState:document.readyState,chromeVersion:(navigator.userAgent.match(/(?:Chrome|Chromium)\\/([0-9.]+)/)||[])[1]||null}));":"return target.evaluate(()=>({readyState:document.readyState}));");
     const observed=await this.run(code,{timeoutMs});
     const readyState=['loading','interactive','complete'].includes(observed?.readyState)?observed.readyState:null;
     checks.target=readyState?result('observed',{readyState,basis:'claimed target document read'}):result('unavailable',{reason:'unexpected target response'});
     if(options.versions){const v=observed?.chromeVersion;checks.engineVersion=typeof v==='string'&&/^\d+(?:\.\d+){1,3}$/.test(v)&&v.length<=40?result('observed',{browserVersion:v,basis:'Chrome or Chromium token from navigator.userAgent; may be reduced or spoofed; not an engine build verification'}):result('unavailable',{reason:'Chrome or Chromium version token unavailable in claimed target user agent'});}
    }catch(e){const code=safeCode(e);checks.target=result('unavailable',{reason:'target mapping, document or transport check failed; cause undetermined',...(code?{code}:{})});if(options.versions)checks.engineVersion=result('unavailable',{reason:'claimed target observation failed; cause undetermined'});}
   }
  }
  if(options.timings)checks.timings=result('observed',{...phases,totalMs:Math.min(3600000,Math.round((performance.now()-started)*100)/100),basis:'monotonic elapsed diagnostic phases; total includes any requested browser checks, not a benchmark'});
  const media=checks.mediaTools?.state??'not_checked';
  try{
   const {dir,...evidence}=await (await import('./portable-media.mjs')).portableStatus();
   checks.portableMedia=result(evidence.ready?'available':'incomplete',evidence);
  }catch(e){checks.portableMedia=result('unavailable',{required:true,ready:false,code:safeCode(e)});}
  const readiness={mediaFiles:media,portableMedia:checks.portableMedia.state,
   ...(checks.portableMedia.state!=='available'?{portableNext:'Run node tools/setup-portable-media.mjs check. Install or repair the required shared pack.'}:{}),connection:checks.connection?.state??'not_checked',target:checks.target?.state??'not_checked',
   ...(media==='incomplete'?{next:'Inspect checks.mediaTools for missing ffmpeg or ffprobe. Run npm run setup in the installation and recheck doctor with versions before media operations.'}:{}),
   scope:'A completed diagnostic does not establish a working browser or executable media tools.'};
  return {kind:'doctor',checks,readiness,limits:['On demand only; no attach, navigation or new request.', 'Local manifest agreement and entry presence do not establish integrity or successful execution.', 'Connection and target checks are point-in-time observations; failures do not establish a site block or its cause.']};
 }
};
export function installDoctorMethods(BrowserAccess){Object.assign(BrowserAccess.prototype,doctorMethods);return BrowserAccess;}
