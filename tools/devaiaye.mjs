import {batchEnvelope} from './browser-extraction.mjs';
import {completeCliReadiness086,endCliReadinessError084} from './cli-readiness084.mjs';
import {cleanupReadiness084} from './browser-readiness084.mjs';
import {describeCliCommand082,validateCli082} from './cli/validation.mjs';
import {errorFeedback076} from './feedback076.mjs';
import {diagnosticsSetupFailure,watchSetupFailure} from './browser-diagnostics.mjs';
import {OUTPUT_CONVENTIONS066} from './value-context066.mjs';
import {stringifyData066,readText066,dataError066,dataProperty066} from './data-boundary066.mjs';
import {mcpErrorResult} from './mcp-result.mjs';
import {surfaceRecovery060} from './surface-recovery060.mjs';
import {readGuide} from './guide-resources.mjs';
import {cliHelp as help} from './cli/help.mjs';
import {describeCatalogue} from './function-catalogue.mjs';
import {readStreamPage} from './cli-stream-page.mjs';
import {localArtifactDispatch as parityArtifactDispatch} from './local-dispatch.mjs';
import {describeParityContract} from './parity-contract.mjs';
import {describeProvider} from './provider-manifest.mjs';
import {acquireSessionFlight} from './session-flight.mjs';
import {readFile,writeFile,mkdir,rename,unlink} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {BrowserAccess,redactError,ROOT} from './browser-access.mjs';
import {readOperation} from './operation-journal.mjs';
import {listMethods} from './method-catalogue.mjs';
import {adviseAccess} from './access-advisor.mjs';
import {inspectAttachFlight} from './attach-collision.mjs';
import {inspectSession,unlockSession} from './session-inspect.mjs';
import {writeArtifact,readArtifact,queryArtifact,diffArtifacts} from './local-artifacts.mjs';
import {parseImageManifest,validateArtifact,createOcrHandoff} from './source-adapters.mjs';
import {checkSourceRecipeOutput,createRecipeRegistry,validateRecipe} from './source-recipes.mjs';
import {compareAcquisition} from './quality-metrics.mjs';
import {reserveCliOutput,withCliEffectReceipt,validateCliWorkOutput,writeCliStdout086} from './cli-output.mjs';
import {compareNetworkSummaries} from './network-scope.mjs';
import {explainNetworkTrace} from './trace-explanation.mjs';
import {inspectJSONFile} from './structured-data.mjs';
import {summarizeCPUProfile,lookupSourceMap} from './profile-analysis.mjs';
import {compareStyles} from './browser-dom-dev.mjs';
import {compareExecutionRuns} from './execution-metrics.mjs';
import {readBoundedJSON} from './bounded-json.mjs';
import {developerMethodNames,describeDeveloperMethod,developerRegistry,validateDeveloperRequest,originalHandleRecovery} from './developer-features.mjs';
import {acquireAsset} from './asset-transfer.mjs';
import {collectMediaAssets,inspectAssetManifestFile} from './media-collection.mjs';
import {inspectMediaArtifact,deriveMediaArtifact,assembleTaskEvidence,inspectMP4Boxes} from './media-artifacts.mjs';
import {compareNumericValues,analyzeVirtualWindows} from './browser-rich-apps.mjs';
import {sampleHostDiagnostics} from './host-diagnostics.mjs';
import {analyzeEvidence} from './ai-analysis.mjs';
import {exportDiagnosticsPage,readDiagnosticsToStdout,acknowledgeDiagnosticsStdout,closeDiagnosticsHandle,withDiagnosticsHandle,recoverCollidingDiagnosticsOutput} from './diagnostics-export072.mjs';
import {acknowledgeWatch,closeWatchHandle,openWatchHandle,readWatchPage} from './watch-checkpoint.mjs';

if(process.argv[2]==='update'){
 await (await import('./update/cli.mjs')).cli(process.argv.slice(3));
 process.exit(process.exitCode??0);
}
if(!['version','--version'].includes(process.argv[2]))await (await import('./update/notice.mjs')).startup();
const argv=process.argv.slice(2),args=[],flags=Object.create(null);
const booleans=new Set(['minimal','progressive','verify-absent','help','refresh','ack-cost','ack-impact','ack-warnings','ack-resource-load','html','manage-domain','full','resume','detail','include-moves','background','measure','diagnostic-reason','diagnostic-detail','ack-diagnostic-details','runtime','interactive-consent','version','retain-original']);
for(let i=0;i<argv.length;i++){
 const a=argv[i];if(!a.startsWith('--')){args.push(a);continue;}
 const [key,...rest]=a.slice(2).split('=');
 const value=rest.length?rest.join('='):booleans.has(key)?true:argv[i+1]&&!argv[i+1].startsWith('--')?argv[++i]:true;
 if(Object.hasOwn(flags,key)&&flags[key]!==value){
  console.error(JSON.stringify({ok:false,error:'Conflicting values for a repeated CLI option',code:'CLI_CONFLICTING_OPTION'}));
  process.exit(1);
 }
 flags[key]=value;
}
if(args[0]==='help'&&args.length===2&&!Object.hasOwn(flags,'help')){args.shift();flags.help=true;}
try{validateCli082(args,flags,booleans);}catch(e){console.error(JSON.stringify({ok:false,...mcpErrorResult(e)}));process.exit(1);}
if(flags.output!==undefined&&(flags.help||flags.version||args[0]==='version')){console.error(JSON.stringify({ok:false,error:'--output is not supported with help or version',code:'CLI_OUTPUT_UNSUPPORTED'}));process.exit(1);}
const offline=['catalog','guide','schema','parity','ai','methods','advise','artifact','file','manifest','ocr','compare','doctor','structure','profile','source-map','styles','benchmark','asset','numeric','host','provider'].includes(args[0])||(args[0]==='trace'&&args[1]==='explain')||(args[0]==='network'&&args[1]==='compare')||(args[0]==='recipe'&&args[1]!=='run')||(args[0]==='session'&&['inspect','unlock'].includes(args[1]));
const num=(key)=>{const v=flags[key];if(v===undefined)return undefined;if(typeof v!=='string'||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(v)||!Number.isFinite(Number(v)))throw dataError066('invalid-numeric-option',{field:key});return Number(v);};
let stdoutBudget;
async function printInfo(value,exitCode=0,raw=false){
 const text=raw?value:JSON.stringify(value,null,2);
 await writeCliStdout086(text,process.stdout,stdoutBudget);
 process.exit(exitCode);
}
try{
 stdoutBudget=num('max-output-bytes')??16777216;if(!Number.isSafeInteger(stdoutBudget)||stdoutBudget<1||stdoutBudget>134217728)throw dataError066('invalid-output-budget');
 if(flags.help&&(args[0]==='version'||flags.version&&args.length===0))await printInfo(describeCliCommand082('version'));
 if(flags.help&&args[0]==='dev'&&!flags.full&&!flags.method)await printInfo(describeCatalogue({surface:'dev'}));
 if(flags.help&&args[0]==='dev')await printInfo(flags.method?describeDeveloperMethod(flags.method):{methods:developerMethodNames,request:{method:'diagnoseAction',options:{selector:'#target'}},handleRequest:{method:'readBrowserJob',handle:'saved handle object',options:{}},guide:'docs/COMMUNITY030_WORKFLOWS.md; docs/PARITY045_WORKFLOWS.md'});
 if(flags.help&&args[0]==='work')await printInfo({usage:'--session OWN work TABID --request-file JSON [--output PATH]',request:{kind:'read',options:{selector:'article',exclude:['.private']}},kinds:['read','article','reader','records','preflight','wait','act','controls','frames','subtree','images','manifest','recon','routes','doctor','health','network','capabilities','tabs'],details:'docs/FIELD_ENGINE.md; precise data, scope and effect outcomes remain explicit'});
 if(flags.help&&!flags.full&&args[0]!==undefined){const selected=describeCliCommand082(args[0],args[1]);if(selected)await printInfo(selected);}
 if(flags.version||args[0]==='version')await printInfo(await readFile(path.join(ROOT,'RELEASE.json'),'utf8'),0,true);
 if(args[0]==='session'&&!flags.session){console.error('Explicit --session required for recovery inspection');process.exit(1);}
 if((!flags.session&&!offline)||flags.help)await printInfo(flags.full?help:{usage:help.usage,...describeCatalogue(),fullHelp:'--help --full'},flags.help?0:1);
}catch(e){console.error(JSON.stringify({ok:false,...mcpErrorResult(e)}));process.exit(1);}
let client,dir;
const load=async file=>readBoundedJSON(file,{decimalRoundTrip:true});
async function persist(file,value){const destination=path.resolve(file),temp=destination+'.'+randomUUID()+'.tmp';try{await writeFile(temp,stringifyData066(value,{maxBytes:16777216,phase:'output'}),{flag:'wx',mode:0o600});await rename(temp,destination);}finally{await unlink(temp).catch(()=>{});}}
let sessionFlight,downloadHandle,result,completedResult,outputReservation,deliverWatch,recipeWriteReceipt,recipeLockCleanup,recipeUnlockReceipt,recipeRecoveryCleanup,failurePhase='pre-dispatch';
try{
 client=new BrowserAccess(flags.session||'offline',{stateRoot:flags['state-root']});dir=client.dir;
 const [command,a,b,c]=args;
 const requestLimits={decimalRoundTrip:true};
 if(command==='parity'&&['exchangeSnapshot074','reconstructSnapshot074'].includes(a))requestLimits.maxDepth=70;
 const request=async()=>flags['request-file']?await readBoundedJSON(flags['request-file'],requestLimits):{};
 const developerRequest=command==='dev'?await request():undefined;
 if(command==='observe'&&flags['retain-original']&&!flags.artifact)throw Object.assign(Error('CLI retention needs --artifact PATH. In-memory observations belong to a persistent library or MCP process.'),{code:'CLI_OBSERVATION_ARTIFACT_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
 if(command==='dev'){
  try{validateDeveloperRequest(developerRequest,Number(a));}catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
 }
 let activeRecipe;
 if(command==='recipe'&&a==='run'){
  if(!flags.registry)throw Error('Explicit local registry path required');
  const registry=await createRecipeRegistry(flags.registry,{create:false});
  const saved=await registry.load(flags.id);
  if(saved?.state!=='active')throw Error('Recipe absent, inactive or stale');
  activeRecipe=saved.recipe;
  checkSourceRecipeOutput(activeRecipe,flags.output);
 }
 const usesActiveSession=!offline&&developerRequest?.method!=='directoryUploadStatus';
 if(usesActiveSession){
  // Do not reserve managed session origins for an unusable CLI. The later
  // guarded attach rechecks the registry under the cooperative flight.
  if(command==='attach')await inspectAttachFlight({root:client.root,cwd:client.paths.cwd,session:client.session,env:client.env});
  await client.ensureSessionOrigin();
  await mkdir(dir,{recursive:true,mode:0o700});
  sessionFlight=await acquireSessionFlight(dir,'cli');
  await client.loadPersistedLeases();
 }
 const claim=async tab=>{if(!client.leases.has(tab))await client.claim(tab);};
 const budget={output:flags.output,maxBytes:num('max-bytes'),chunkBytes:num('chunk-bytes')};
 const workRequest=command==='work'?validateCliWorkOutput(await request(),flags.output):undefined;
 const jsonOutput=flags.output!==undefined&&(['catalog','guide','schema','parity','ai','work','native','cdp','extract','batch','discover','reader','trace','dom-watch','dev','profile','source-map','styles','benchmark','asset','numeric','host','provider','doctor','diagnostics'].includes(command)||command==='scope'&&a==='details');
 const directOutput=['fetch','resource','response','capture','blob','resources','loaded-resource'].includes(command)||command==='observed'&&a==='export'||command==='recipe'&&a==='run';
 if(flags.output!==undefined&&!jsonOutput&&!directOutput)throw Object.assign(Error('--output is not supported for this command'),{code:'CLI_OUTPUT_UNSUPPORTED'});
 let outputCollision;
 if(jsonOutput){
  try{outputReservation=await reserveCliOutput(flags.output);}
  catch(e){
   if(command!=='diagnostics'||a!=='read'||!flags.handle||e.code!=='EEXIST')throw e;
   outputCollision=e;
  }
 }
 if(flags.measure===true)client.configureMetrics({enabled:true});
 failurePhase='dispatch';
 if(command==='dev'){const req=developerRequest;if(developerRegistry[req.method]?.kind!=='global'&&!originalHandleRecovery.has(req.method))await claim(Number(a));result=await client.developerFeature(Number(a),req);}
 else if(command==='guide')result=await readGuide({id:a,full:flags.full,archive:flags.archive});
 else if(command==='catalog')result=describeCatalogue({query:flags.query,family:flags.family,surface:flags.surface,id:flags.method,provider:flags.provider,recipe:flags.recipe,recipeSurface:flags['recipe-surface'],offset:num('offset'),limit:num('limit'),full:flags.full===true,minimal:flags.minimal===true,...(flags.runtime!==undefined?{runtime:flags.runtime}: {})});
 else if(command==='schema')result=a!==undefined||flags.full?describeParityContract(a):{...describeCatalogue(),typedContracts:'schema METHOD; schema --full lists all typed names when METHOD is omitted'};
 else if(command==='parity'){if(!Object.hasOwn(parityArtifactDispatch,a))throw Error('Unknown parity operation');result=await parityArtifactDispatch[a](await request());}
 else if(command==='ai')result=analyzeEvidence(a,await request());
 else if(command==='asset'){const methods={acquire:acquireAsset,collect:collectMediaAssets,manifest:inspectAssetManifestFile,inspect:inspectMediaArtifact,derive:deriveMediaArtifact,mp4:inspectMP4Boxes,evidence:assembleTaskEvidence};if(!methods[a])throw Error('Unknown asset action');result=await methods[a](await request());}
 else if(command==='numeric'){
  const req=await request();
  const keys=a==='compare'?['expected','actual']:a==='virtual-windows'?['windows']:null;
  if(!keys)throw Error('Unknown numeric action');
  if(!req||typeof req!=='object'||Array.isArray(req)||!keys.every(key=>Object.hasOwn(req,key))||
     Object.keys(req).some(key=>key!=='options'&&!keys.includes(key)))
   throw Error('Expected --request-file with '+keys.join(', ')+' and optional options');
  result=a==='compare'?compareNumericValues(req.expected,req.actual,req.options):analyzeVirtualWindows(req.windows,req.options);
 }
 else if(command==='host')result=await sampleHostDiagnostics(await request());
 else if(command==='profile'&&a==='analyze')result=summarizeCPUProfile(await readBoundedJSON(flags.path,{maxBytes:num('max-input-bytes')}),await request());
 else if(command==='source-map'&&a==='lookup'){const r=await request();result=lookupSourceMap(r.map,r.position||{});}
 else if(command==='styles'&&a==='compare'){const r=await request();result=compareStyles(r.before,r.after);}
 else if(command==='benchmark'&&a==='compare'){const r=await request();result=compareExecutionRuns(r.before,r.after);}
 else if(command==='provider')result=await describeProvider({root:client.root,method:flags.method});
 else if(command==='methods'){const rows=listMethods({family:flags.family,id:flags.method,detail:flags.detail===true||!!flags.method});result=flags.family||flags.method||flags.full||flags.detail?rows:{kind:'conceptual-strategy-index',count:rows.length,families:[...new Set(rows.map(x=>x.family))].map(family=>({family,count:rows.filter(x=>x.family===family).length})),detail:'methods --family NAME | --method ID | --full',functions:'catalog',limits:'Strategies are not executable method names; adviser needs caller evidence and unknown costs remain unknown.'};}
 else if(command==='session'&&a==='unlock')result=await unlockSession({root:client.root,session:client.session,stateRoot:flags['state-root']},await request());
 else if(command==='session'&&a==='inspect')result=await inspectSession({root:client.root,session:client.session,stateRoot:flags['state-root'],maxOperations:num('max-items')});
 else if(command==='advise')result=adviseAccess(await request());
 else if(command==='network'&&a==='compare'){const r=await request();result=compareNetworkSummaries(r.before,r.after);}
 else if(command==='structure')result=await inspectJSONFile(flags.path,await request());
 else if(command==='trace'&&a==='explain'){result=explainNetworkTrace(await readBoundedJSON(flags.path,{maxBytes:12582912,maxDepth:64}),await request());}
 else if(command==='dom-watch'){
  if(!flags.handle)throw Error('Explicit DOM watch handle file required');
  if(a==='open'){await claim(Number(b));const opened=await client.openDOMWatch(Number(b),await request());result=opened;try{await writeFile(flags.handle,JSON.stringify(opened.handle),{flag:'wx',mode:0o600});}catch(e){await client.closeDOMWatch(opened.handle).catch(()=>{});throw e;}}
  else{const h=await load(flags.handle);if(a==='read')result=await client.readDOMWatch(h,await request());else if(a==='close')result=await client.closeDOMWatch(h);else throw Error('Unknown DOM watch operation');}
 }
 else if(command==='trace'){
  if(!flags.handle)throw Error('Explicit trace handle file required');
  if(a==='open'){
   await claim(Number(b));
   result=await client.openNetworkTrace(Number(b),{...await request(),acknowledgeCost:flags['ack-cost']===true});
   try{await writeFile(flags.handle,JSON.stringify(result),{flag:'wx',mode:0o600});}
   catch(e){
    throw await watchSetupFailure(e,{stage:'handle-persistence',observer:'openNetworkTrace',tabId:result.tabId,
     watch:result.watch,expiresAt:result.expiresAt},()=>client.closeNetworkTrace(result));
   }
  }
  else{const h=await load(flags.handle);if(a==='read')result=await client.readNetworkTrace(h,{after:num('after'),limit:num('max-items'),acknowledgeCost:flags['ack-cost']===true});else if(a==='close')result=await client.closeNetworkTrace(h);else throw Error('Unknown trace operation');}
 }
 else if(command==='scope'){
  if(!flags.handle)throw Error('Explicit scope handle file required');
  if(a==='open'){await claim(Number(b));result=await client.openNetworkScope(Number(b),await request());try{await writeFile(flags.handle,JSON.stringify(result.handle),{flag:'wx',mode:0o600});}catch(e){await client.closeNetworkScope(result.handle).catch(()=>{});throw e;}}
  else{const h=await load(flags.handle);if(a==='read')result=await client.networkSummary(h,{maxGroups:num('max-groups'),maxBytes:num('max-bytes')});else if(a==='details')result=await client.networkDetails(h,{maxRecords:num('max-items'),acknowledgeCost:flags['ack-cost']===true});else if(a==='close')result=await client.closeNetworkScope(h);else throw Error('Unknown scope operation');}
 }
 else if(command==='doctor'){
  const r=await request();if((a!==undefined||r.browser===true)&&!flags.session)throw Error('Explicit --session required for browser diagnostics');
  if(a!==undefined&&!usesActiveSession)await client.loadPersistedLeases();
  result=await client.doctor(a===undefined?undefined:Number(a),r);
 }
 else if(command==='artifact'){
  const limitBytes=num('max-bytes')??16777216;
  if(a==='write')result=await writeArtifact(await request());
  else if(a==='query'){
   const spec=await request(),read=spec.read??{};
   if(flags.path!==undefined&&read.path!==undefined&&flags.path!==read.path)throw Error('Conflicting artifact input paths');
   if(flags['max-bytes']!==undefined&&read.maxBytes!==undefined&&read.maxBytes>limitBytes)
    throw Error('Artifact read options exceed the explicit CLI byte limit');
   const data=await readArtifact({...read,path:flags.path??read.path,maxBytes:read.maxBytes??limitBytes});
   result=queryArtifact(data,spec.query||spec);
  }
  else if(a==='diff'){const before=await readArtifact({path:flags.before,maxBytes:limitBytes}),after=await readArtifact({path:flags.after,maxBytes:limitBytes});result=diffArtifacts(before,after,{key:flags.key,includeMoves:flags['include-moves']===true});}
  else throw new Error('Unknown local artifact operation');
 }else if(command==='file'&&a==='inspect')result=await validateArtifact({...await request(),path:flags.path});
 else if(command==='manifest'&&a==='parse'){
  result=parseImageManifest(await readText066(flags.path,{maxBytes:8000000}),{url:flags.url,format:flags.format});
 }else if(command==='ocr'&&a==='handoff')result=createOcrHandoff(await request());
 else if(command==='compare'){const r=await request();result=compareAcquisition(r.expected,r.actual,{key:r.key,fields:r.fields});}
 else if(command==='recipe'){
  const r=await request();if(a==='validate')result=validateRecipe(r.recipe,r);
  else if(a==='run'){await claim(Number(b));result=await client.runSourceRecipe(Number(b),activeRecipe,{output:flags.output});}
  else{
   if(!flags.registry)throw Error('Explicit local registry path required');
   const registry=await createRecipeRegistry(flags.registry,{create:a==='draft'||a==='activate'});
   if(a==='draft'){
    result=await registry.draft(r.recipe,{expectedRevision:r.expectedRevision??0});
    recipeWriteReceipt={operation:a,id:result.draft.id,revision:result.draft.revision,state:'committed'};
    recipeLockCleanup=result.lockCleanup;
   }else if(a==='activate'){
    result=await registry.activate(r.id,r);
    recipeWriteReceipt={operation:a,id:result.active.recipe.id,revision:result.active.recipe.revision,state:'committed'};
    recipeLockCleanup=result.lockCleanup;
   }else if(a==='status')result=await registry.status(flags.id);
   else if(a==='lock-status')result=await registry.inspectLock(flags.id);
   else if(a==='unlock'){
    result=await registry.recoverLock(flags.id,r);
    if(result.removed===true)recipeUnlockReceipt={id:result.id,state:result.state,removed:true};
    recipeLockCleanup=result.lockCleanup;
    recipeRecoveryCleanup=result.recoveryCleanup;
   }
   else throw Error('Unknown recipe operation');
  }
 }else if(command==='work'){
  await claim(Number(a));result=await client.work(Number(a),workRequest);
 }else if(command==='attach')result=await client.attach({interactiveConsent:flags['interactive-consent']===true,timeoutMs:num('timeout-ms')??45000});
 else if(command==='capabilities')result=await client.capabilities({refresh:flags.refresh===true});
 else if(command==='tabs')result=await client.discover();
 else if(command==='open'){
  if(flags.progressive===true){if(flags['wait-until']!==undefined)throw Object.assign(Error('Progressive native navigation does not use goto waitUntil; choose a readiness goal'),{code:'CLI_INVALID_OPTION',dispatch:'not-attempted',effectUnknown:false});const openOptions=await request();result=await client.openProgressive({...openOptions,url:a,...(flags.operation!==undefined?{id:flags.operation}:{}),...(flags.background!==undefined?{background:flags.background}:{}),...(num('timeout-ms')!==undefined?{setupTimeoutMs:num('timeout-ms')}:{}),...(num('dispatch-budget-ms')!==undefined?{dispatchBudgetMs:num('dispatch-budget-ms')}:{})});}
  else{if(flags['request-file']!==undefined||flags['dispatch-budget-ms']!==undefined)throw Object.assign(Error('Readiness request/dispatch budget requires --progressive'),{code:'CLI_INVALID_OPTION',dispatch:'not-attempted',effectUnknown:false});result=await client.open(a,{id:flags.operation,timeoutMs:num('timeout-ms'),background:flags.background===true,waitUntil:flags['wait-until']});}
 }
 else if(command==='observe'){
  await claim(Number(a));result=await client.observe(Number(a),{mode:flags.mode||'compact',source:flags.source||'aria',selector:flags.selector||null,selection:flags.selection,selectorWaitMs:num('selector-wait-ms'),maxItems:num('max-items'),previous:flags.previous?await load(flags.previous):null,artifact:flags.artifact||null,retainOriginal:false});
 }else if(['fetch','resource','response'].includes(command)){
  await claim(Number(a));result=await client[command==='fetch'?'authenticatedFetch':command==='resource'?'retrieveResource':'streamResponse'](Number(a),b,{...budget,bufferBytes:num('buffer-bytes'),timeoutMs:num('timeout-ms'),acknowledgeCost:flags['ack-cost']===true,mode:flags.mode||'stream',diagnosticDetail:flags['diagnostic-detail']===true,acknowledgeDiagnosticDetails:flags['ack-diagnostic-details']===true});
 }else if(command==='capture'){
  const method={archive:'captureArchive',dom:'captureDOM',pdf:'capturePDF'}[a];if(!method)throw new Error('Unknown capture method');await claim(Number(b));result=await client[method](Number(b),{...budget,mode:flags.mode||'compact'});
 }else if(command==='blob'){
  await claim(Number(a));result=await client.exportBlob(Number(a),{...budget,expression:await readText066(flags['code-file'],{maxBytes:16777216})});
 }else if(['extract','batch','discover','reader'].includes(command)){
  await claim(Number(a));const opts={maxFieldChars:num('max-field-chars'),maxRows:num('max-rows'),maxChars:num('max-chars'),maxBytes:num('max-bytes'),maxVisited:num('max-visited'),maxMs:num('max-ms')};
  if(command==='extract')result=await client.extract(Number(a),{...await load(flags.recipe),...Object.fromEntries(Object.entries(opts).filter(([,v])=>v!==undefined))});
  else if(command==='batch'){const r=batchEnvelope(await request());result=await client.readBatch(Number(a),r.items,{...r.options,...Object.fromEntries(Object.entries(opts).filter(([,v])=>v!==undefined))});}
  else if(command==='reader')result=await client.reader(Number(a),{...opts,scope:flags.selector});
  else result=await client.discoverRepresentations(Number(a),opts);
 }else if(command==='observed'||command==='realtime'){
  if(!flags.handle)throw new Error('Explicit handle file required');
  if(a==='open'){
   await claim(Number(b));
   result=command==='observed'?await client.observeResponses(Number(b),{url:flags.url,method:flags.method}):await client.openRealtime(Number(b));
   try{await writeFile(flags.handle,JSON.stringify(command==='observed'?result.handle:result),{flag:'wx',mode:0o600});}
   catch(e){
    if(command==='realtime')throw await watchSetupFailure(e,{stage:'handle-persistence',observer:'openRealtime',tabId:result.tabId,
     watch:result.handle,expiresAt:result.expiresAt},()=>client.closeRealtime(result));
    await client.closeResponses(result.handle).catch(()=>{});
    throw e;
   }
  }
  else{const h=await load(flags.handle);if(a==='read')result=await readStreamPage(client,command,h,flags,load);
   else if(a==='close')result=command==='observed'?await client.closeResponses(h):await client.closeRealtime(h);
   else if(command==='observed'&&a==='export'){const list=await client.readResponses(h,{limit:1000});const selected=list.records.find(x=>x.handle.id===flags['response-id']);if(!selected)throw new Error('Original response handle no longer observed; no replay');result=await client.exportObservedResponse(selected.handle,{output:flags.output,maxBytes:num('max-bytes'),acknowledgeCost:flags['ack-cost']===true});}
   else throw new Error('Unknown observation operation');}
 }else if(command==='traverse'){
  await claim(Number(a));result=await client.traverse(Number(a),{recipe:await load(flags.recipe),checkpointPath:flags.checkpoint,budgets:await load(flags.budgets),resume:flags.resume===true,continuityRemap:flags.continuity?await load(flags.continuity):undefined});
 }else if(command==='resources'){
  await claim(Number(a));result=await client.loadedResources(Number(a),{mode:flags.mode||'compact',maxItems:num('max-items'),output:flags.output});
 }else if(command==='loaded-resource'||command==='resource-search'){
  await claim(Number(a));const r=await request();result=await client[command==='loaded-resource'?'exportLoadedResource':'searchLoadedResource'](Number(a),{...r,...(command==='loaded-resource'?Object.fromEntries(Object.entries(budget).filter(([,v])=>v!==undefined)):{}),acknowledgeResourceLoad:flags['ack-resource-load']===true});
 }else if(command==='inspect'){
  await claim(Number(a));result=await client.inspectNode(Number(a),{query:flags.query,point:flags.x!==undefined||flags.y!==undefined?{x:num('x'),y:num('y')}:undefined,includeHTML:flags.html===true,parts:flags.parts?String(flags.parts).split(','):undefined,maxHTMLChars:num('max-chars')});
 }else if(command==='isolated'){
  await claim(Number(a));result=await client.evaluateIsolated(Number(a),{expression:await readText066(flags['code-file'],{maxBytes:16777216}),maxChars:num('max-chars'),timeoutMs:num('timeout-ms'),frameId:flags['frame-id']});
 }else if(command==='performance'){
  await claim(Number(a));result=await client.performanceSnapshot(Number(a),{manageDomain:flags['manage-domain']===true});
 }else if(command==='diagnostics'){
  if(!flags.handle)throw new Error('Explicit local handle file required');
  if(a==='open'){
   await claim(Number(b));
   result=await client.openDiagnostics(Number(b),{sources:flags.sources?String(flags.sources).split(','):undefined});
   try{await writeFile(flags.handle,JSON.stringify({...result.handle,cursor:0}),{flag:'wx',mode:0o600});}
   catch(e){throw await diagnosticsSetupFailure(e,result,'handle-persistence',()=>client.closeDiagnostics(result.handle));}
  }
  else if(outputCollision){
   try{
    result=await withDiagnosticsHandle(flags.handle,(h,handlePath)=>recoverCollidingDiagnosticsOutput(h,handlePath,path.resolve(flags.output)));
   }catch(e){if(e.code==='ENOENT')throw outputCollision;throw e;}
   if(!result)throw outputCollision;
  }
  else result=await withDiagnosticsHandle(flags.handle,async(h,handlePath)=>{
   if(a==='read'){
    if(!outputReservation)return readDiagnosticsToStdout({client,handle:h,handlePath,mode:flags.mode||'compact',stdoutBudget,measure:flags.measure===true,persist});
    const receipt=await exportDiagnosticsPage({client,handle:h,handlePath,output:{reservation:outputReservation,mode:flags.mode||'compact'},persist});
    if(receipt.state==='already-exported')await outputReservation.abort();
    outputReservation=null;
    return receipt;
   }
   if(a==='ack')return acknowledgeDiagnosticsStdout({handle:h,handlePath,ackCursor:num('ack-cursor'),ackPageId:flags['ack-page-id'],persist});
   if(a==='close')return closeDiagnosticsHandle({client,handle:h,handlePath,persist});
   throw Error('Unknown diagnostics operation');
  });
 }else if(command==='native'){
  if(a==='describe')result=await client.nativeDescribe(b);
  else if(a==='call'){const {method,args=[],...options}=await request();if(method!==undefined&&method!==b)throw Error('Native method in request file conflicts with the command');result=await client.nativeCall(b,args,{...options,acknowledgeImpact:flags['ack-impact']===true||options.acknowledgeImpact===true});}
  else throw new Error('Unknown native operation');
 }else if(command==='cdp'&&a==='call'){
  await claim(Number(b));const r=await request();result=await client.cdp(Number(b),c,r.params||{},{childSession:r.childSession,acknowledgeWarnings:flags['ack-warnings']===true});
 }else if(command==='watch'){
  if(!flags.handle)throw new Error('Explicit local handle file required');
  if(a==='open'||a==='native'){
   const options=await request();
   result=await openWatchHandle(client,flags.handle,a,async()=>{
    if(a==='open'){
     await claim(Number(b));
     return client.watch(Number(b),String(flags.events||'').split(',').filter(Boolean),options);
    }
    if(options.tabId!==undefined)await claim(options.tabId);
    return client.nativeWatch(b,options);
   });
  }else if(a==='read')({result,deliver:deliverWatch}=await readWatchPage(client,flags.handle));
  else if(a==='ack')result=await acknowledgeWatch(flags.handle,num('ack-cursor'),flags['ack-page-id'],persist);
  else if(a==='close')result=await closeWatchHandle(client,flags.handle,persist);
  else throw new Error('Unknown watch operation');
 }else if(command==='download'){
  if(!flags.handle)throw new Error('Explicit local handle file required');
  if(a==='prepare'){
   await claim(Number(b));downloadHandle=await client.prepareDownload(Number(b),{url:flags.url});
   try{await writeFile(flags.handle,JSON.stringify(downloadHandle),{flag:'wx',mode:0o600});}
   catch(e){
    const failedHandle=downloadHandle;
    downloadHandle=null;
    throw await watchSetupFailure(e,{stage:'handle-persistence',observer:'prepareDownload',tabId:failedHandle.tabId,
     watch:failedHandle.subscription,expiresAt:failedHandle.expiresAt},()=>client.closeDownload(failedHandle));
   }
   result=downloadHandle;
  }else{
   downloadHandle=await load(flags.handle);
   if(a==='start'){await claim(Number(b));result=await client.startDownload(Number(b),flags.url,{id:flags.operation,handle:downloadHandle,beforeDispatch:async h=>persist(flags.handle,h)});}
   else if(a==='status')result=await client.downloadStatus(downloadHandle,{maxBatches:num('max-batches')});
   else if(a==='wait')result=await client.waitDownload(downloadHandle,{timeoutMs:num('timeout-ms'),maxBatches:num('max-batches')});
   else if(a==='close')result=await client.closeDownload(downloadHandle);
   else throw new Error('Unsupported download operation; Page provider has no pause/resume/cancel');
   await persist(flags.handle,downloadHandle);
  }
 }else if(command==='act'){
  if(!flags.operation||!flags['code-file'])throw new Error('Explicit operation id and trusted code file required');await claim(Number(a));result=await client.effect(Number(a),{id:flags.operation,summary:flags.summary,code:await readText066(flags['code-file'],{maxBytes:16777216}),...((flags['diagnostic-output']||flags['diagnostic-reason'])?{diagnostics:{...(flags['diagnostic-output']?{output:path.resolve(flags['diagnostic-output'])}:{}),...(flags['diagnostic-max-bytes']?{maxBytes:Number(flags['diagnostic-max-bytes'])}:{}),includeReason:flags['diagnostic-reason']===true}}:{})});
 }else if(command==='operation')result=await readOperation(path.join(dir,'operations'),flags.operation);
 else if(command==='reconcile'){
  await claim(Number(a));result=await client.reconcileOperation(flags.operation,Number(a),await readText066(flags['code-file'],{maxBytes:16777216}));
 }else if(command==='close')result=await client.closeOwned(Number(a),{verifyAbsent:flags['verify-absent']===true,
  ...(flags['control-tab-index']!==undefined?{controlTabIndex:num('control-tab-index')}:{}),
  ...(flags['dialog-ref']!==undefined||flags['dialog-decision']!==undefined?{closeDialog:{ref:flags['dialog-ref'],decision:flags['dialog-decision']}}:{})});
 else if(command==='release')result=await client.release(Number(a));
 else if(command==='detach')result=await client.detach();
 else throw new Error('Unknown command; use --help');
 let arrayExecutionMetrics;
 if(flags.measure===true&&!(command==='diagnostics'&&a==='read'&&flags.output===undefined)){
  if(Array.isArray(result))arrayExecutionMetrics=client.metrics();
  else result={...result,executionMetrics:client.metrics()};
 }
 result=await completeCliReadiness086(client,result);completedResult=result;failurePhase='claim-persistence';
 if(usesActiveSession)await client.persistLeases();
 if(outputReservation){
  failurePhase='output-persistence';await outputReservation.write(completedResult);
  if(command==='work')result={output:outputReservation.path,kind:completedResult.kind,coverage:completedResult.coverage,meaning:'Bounded result saved locally; content not implicitly read by AI'};
  else if(completedResult?.kind==='asset-acquisition')result={output:outputReservation.path,kind:completedResult.kind,
   artifact:completedResult.output,receipt:completedResult.output+'.receipt.json',readerCleanup:completedResult.readerCleanup,assetEvidence:completedResult.assetEvidence};
  else if(command==='diagnostics')result=completedResult;
  else if(['native','cdp'].includes(command))result={output:outputReservation.path,meaning:'Raw result saved locally; may contain private data.'};
  else result={output:outputReservation.path,identity:completedResult.identity,coverage:completedResult.coverage,results:completedResult.results?.map(x=>({type:x.type,coverage:x.result?.coverage,error:x.result?.error})),meaning:'Full bounded result saved locally; not implicitly read by AI.'};
 }
 if(command==='artifact'&&a!=='write'&&flags.full!==true){
  const cap=num('max-output-chars')??16000,summary={};if(!Number.isSafeInteger(cap)||cap<1||cap>1000000)throw new Error('Invalid output character budget');let used=0;
  for(const [key,value]of Object.entries(result)){if(!Array.isArray(value)){summary[key]=value;continue;}const chosen=[];for(const item of value){let size;try{size=stringifyData066(item,{maxBytes:Math.min(134217728,Math.max(1,(cap-used)*6)),phase:'output'}).length;}catch(e){if(e.code==='DATA_LIMIT_EXCEEDED')break;throw e;}if(used+size>cap)break;chosen.push(item);used+=size;}summary[key]=chosen;if(chosen.length<value.length){summary.outputTruncated=true;summary[key+'Total']=value.length;}}
  result=summary;
 }
 failurePhase='result-delivery';
 const singleReaderFailed=(command==='reader'||command==='work'&&workRequest.kind==='reader')&&
  !['completed','partial'].includes(completedResult?.itemStatuses?.[0]?.status);
 const stdout=stringifyData066({ok:!singleReaderFailed,result,executionMetrics:arrayExecutionMetrics,valueConventions:OUTPUT_CONVENTIONS066},{maxBytes:stdoutBudget,maxNodes:1000000,phase:'output',...(requestLimits.maxDepth?{maxDepth:requestLimits.maxDepth}:{})});
 const write=()=>writeCliStdout086(stdout,process.stdout,stdoutBudget);
 if(deliverWatch)await deliverWatch(write,persist);
 else await write();
 if(singleReaderFailed)process.exitCode=1;
 if(command==='detach'&&completedResult?.complete===false)process.exitCode=2;
}catch(e){
 if(args[0]==='recipe'){
  recipeLockCleanup??=dataProperty066(e,'lockCleanup');
  if(args[1]==='unlock')recipeRecoveryCleanup??=dataProperty066(e,'recoveryCleanup');
 }
 let failureFeedback080;try{failureFeedback080=errorFeedback076(e,message=>redactError(message,process.env.PLAYWRIGHT_MCP_EXTENSION_TOKEN));e=endCliReadinessError084(withCliEffectReceipt(e,completedResult??result,failurePhase));
 if(recipeWriteReceipt)e.recovery={command:'recipe status',id:recipeWriteReceipt.id,meaning:'Inspect this ID in the same registry before retrying.'};
 if(recipeUnlockReceipt||recipeRecoveryCleanup)e.recovery={command:'recipe lock-status',id:recipeUnlockReceipt?.id??flags.id,meaning:'Inspect the current lock and recovery marker in the same registry.'};
 const {operationVerification,batchLockCleanup}=mcpErrorResult(e);
 await outputReservation?.abort();
 if(downloadHandle&&flags.handle)await persist(flags.handle,downloadHandle).catch(()=>{});
 console.error(stringifyData066({ok:false,recipeWriteReceipt,recipeLockCleanup,recipeUnlockReceipt,recipeRecoveryCleanup,continuationCapability:e.continuationCapability,error:redactError(e.message,process.env.PLAYWRIGHT_MCP_EXTENSION_TOKEN),code:e.code,reporting:e.reporting,operationVerification,batchLockCleanup,...(e.exportId?{exportId:e.exportId,cleanup:e.cleanup}:{}),watchCleanup:e.watchCleanup,setupEffects:e.setupEffects,readerCleanup:e.readerCleanup,retryAfter:e.retryAfter,redirectDispatch:e.redirectDispatch,...(['ASSET_BROWSER_READER_FAILED','ASSET_BROWSER_REDIRECT_BLOCKED','ASSET_REDIRECT_DEFERRED'].includes(e.code)?{readerFailure:e.readerFailure,phase:e.phase}:{}),release:e.release,targetNavigationDispatch:e.targetNavigationDispatch,ownedCloseReceipt:e.ownedCloseReceipt,connectionDiagnostic:e.connectionDiagnostic,commandObservation:e.commandObservation,progressiveNavigation:e.progressiveNavigation,progressiveNavigationPersistence:e.progressiveNavigationPersistence,setupNavigationReceipt:e.setupNavigationReceipt,setupNavigationReceiptPersistence:e.setupNavigationReceiptPersistence,navigationReceipt:e.navigationReceipt,navigationReceiptPersistence:e.navigationReceiptPersistence,defense:e.defense,...(typeof e.effectUnknown==='boolean'?{effectUnknown:e.effectUnknown}:{}),...(e.providerRecovery?.kind==='lighthouse-job'?{providerRecovery:e.providerRecovery}:{}),...(e.code==='PROVIDER_STALE_LOCK'?{reservationPath:e.reservationPath}:{}),...(e.code==='VIEWPORT_CHANGED_DURING_CAPTURE'?{viewport:e.viewport}:{}),diagnostic:e.diagnostic,effectDiagnostic:e.effectDiagnostic,uploadHandle:e.uploadHandle,targetDiagnostic:e.targetDiagnostic,lock:e.lock,operation:e.operation?{id:e.operation.id,state:e.operation.state,revision:e.operation.revision}:undefined,journalError:e.journalError,recoveryCleanup:['diagnostics','watch'].includes(args[0])?e.recoveryCleanup:undefined,operationId:e.operationId,postcheckReason:e.postcheckReason,commandState:e.commandState,allowedSources:e.allowedSources,dispatch:e.dispatch,creationDispatch:e.creationDispatch,navigationDispatch:e.navigationDispatch,applicationVerification:e.applicationVerification,effectReceipt:e.effectReceipt,failurePhase:e.failurePhase,recovery:e.recovery,preflight:e.preflight,tabId:e.tabId,lease:e.lease,navigation:e.navigation,creationId:e.creationId,creationState:e.creationState,leasePersistence:e.leasePersistence,status:e.status,warnings:e.warnings,handle:e.handle,recoveryHandle:e.recoveryHandle,observerHandle:e.observerHandle,...surfaceRecovery060(e),environmentHandle:e.environmentHandle,uncertainSetting:e.uncertainSetting,partial:e.partial,effect:e.effect,output:e.output,checks:e.checks,actual:e.actual,...failureFeedback080,executionMetrics:flags.measure===true?client?.metrics():undefined},{maxBytes:1048576,phase:'output'}));
 }catch(reportError){console.error(JSON.stringify({ok:false,...mcpErrorResult(e),...(['diagnostics','watch'].includes(args[0])?{effectReceipt:e.effectReceipt,output:e.output,recoveryCleanup:e.recoveryCleanup}:{}),...failureFeedback080,recipeWriteReceipt,recipeLockCleanup,recipeUnlockReceipt,recipeRecoveryCleanup,reporting:{state:'partial',reason:'detailed-error-report-unavailable'},next:'Inspect operation receipt before any action replay.'}));}process.exitCode=1;
}finally{if(client)await cleanupReadiness084(client).catch(()=>{});if(sessionFlight)await sessionFlight.release().catch(e=>process.stderr.write(JSON.stringify({warning:'session-flight-cleanup-failed',code:e.code})+'\n'));}
