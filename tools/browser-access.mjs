import {applicationObservation} from './operation-journal.mjs';
import {scriptValue} from './script-data.mjs';
import {readiness084Methods,cleanupReadiness084} from './browser-readiness084.mjs';
import {temporal084Methods} from './browser-temporal084.mjs';
import {persistOpenReceipt,progressive084Methods} from './browser-open084.mjs';
import {redactError} from './error-redaction.mjs';
import {validateResultDeliveryPolicy} from './result-delivery049.mjs';
import {observation082Methods,retainObservation082,retainedObservationValue082,releaseObservation082} from './observation082.mjs';
import {pageContentTrust108} from './page-safety108.mjs';
import {accessSurface081Methods} from './access-surface081.mjs';
import {field079Methods} from './field079.mjs';
import {audit078Methods} from './audit078.mjs';
import {recordWarnings076,playwrightSelectorSyntaxError} from './feedback076.mjs';
import {attachOptions077} from './connection077.mjs';
import {types} from 'node:util';
import {AsyncLocalStorage} from 'node:async_hooks';
import {peer074Methods} from './peer074.mjs';
import {recordTransportFault074} from './peer-fault074.mjs';
import {opencli073Methods} from './opencli073.mjs';
import {navigation072Methods} from './browser-navigation072.mjs';
import {commandObservation072,projectCommandObservation072,commandSummary} from './command-observation072.mjs';
import {makeNavigationReceipt072,saveNavigationReceipt072} from './navigation-receipt072.mjs';
import {runTargetRead} from './browser-read-failure.mjs';
import {openResponse072} from './open-response072.mjs';
import {downloadHandoff072,pdfHandoff072} from './navigation-assessment072.mjs';
import {googleChrome071Methods,cleanupVitals071} from './googlechrome071.mjs';
import {fieldDownload069Methods} from './browser-field-download069.mjs';
import {closureEvidence070,normalizeClosure,ownedLifecycle070Methods} from './owned-lifecycle070.mjs';
import {request069Methods} from './browser-request069.mjs';
import {readBoundedJSON} from './bounded-json.mjs';
import {createRequire} from 'node:module';
import {browserPopup068Methods} from './browser-popup068.mjs';
import {browserSource068Methods} from './browser-source068.mjs';
import {valueEnvironment066Methods} from './browser-value-context066.mjs';
import {inspectData066,stringifyData066,parseJSON066,dataProperty066} from './data-boundary066.mjs';
import {inspectObservationSource,observationLines,observationLimits,observationSourceLimit} from './observation-source.mjs';
import {browserApplication065Methods} from './browser-application065.mjs';
import {virtualView065Methods} from './browser-virtual065.mjs';
import {browserAudit064Methods} from './browser-audit064.mjs';
import {expansion062Methods} from './evidence-expansion062.mjs';
import {expansionWorkflow062Methods} from './workflow-expansion062.mjs';
import {expansionMedia062Methods} from './media-expansion062.mjs';
import {pageTools062Methods,cleanupPageTools062} from './page-tools062.mjs';
import {adoption061Methods} from './browser-adoption061.mjs';
import {workflow061Methods} from './workflow-adoption061.mjs';
import {browserPrint059Methods} from './browser-print059.mjs';
import {browserObservation059Methods} from './browser-observation059.mjs';
import {browserMechanics058Methods} from './browser-mechanics058.mjs';
import {browserCapture058Methods} from './browser-capture058.mjs';
import {pageSafety108Methods} from './page-safety108.mjs';
import {productOfferMethods} from './browser-product-offer.mjs';
import {browserEventHints058Methods} from './browser-event-hints058.mjs';
import {domHazards057Methods} from './dom-hazards057.mjs';
import {mining057Methods} from './datamining057.mjs';
import {focusEmulation057Methods} from './focus-emulation057.mjs';
import {text056Methods} from './browser-text056.mjs';
import {outcome056Methods} from './browser-outcome056.mjs';
import {reading056Methods} from './browser-reading056.mjs';
import {checkRawSyntax} from './workflow-local056.mjs';
import {reading053Methods} from './browser-reading053.mjs';
import {export053Methods} from './browser-export053.mjs';
import {map053Methods} from './browser-map053.mjs';
import {window051Methods} from './browser-window051.mjs';
import {display051Methods} from './browser-display051.mjs';
import {responsive051Methods} from './browser-responsive051.mjs';
import {targetFailure050} from './target-failure050.mjs';
import {frameSummaryMethods} from './browser-frame-summary050.mjs';
import {semanticMethods} from './browser-semantic.mjs';
import {batch047Methods} from './browser-batch047.mjs';
import {addon046Methods} from './browser-addons046.mjs';
import {session046Methods} from './browser-session046.mjs';
import {installRoutes046Methods} from './browser-routes046.mjs';
import {inspectAttachCollision,withAttachCollisionGuard,withAttachRegistryFlight} from './attach-collision.mjs';
import {routineMethods} from './browser-routine.mjs';
import {parityBrowserMethods} from './browser-parity-artifacts.mjs';
import {browserTestStateMethods} from './browser-test-state.mjs';
import {enrollWelcome,scheduleWelcomeCleanup} from './welcome-lifecycle.mjs';
import {acquireSessionFlight} from './session-flight.mjs';
import {spawn} from 'node:child_process';
import {StringDecoder} from 'node:string_decoder';
import {mkdir, readFile, writeFile,rename,unlink,open,lstat,mkdtemp,rmdir,link,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash, randomUUID} from 'node:crypto';
import {createSnapshot, writeSnapshotArtifact} from './access-output.mjs';
import {createOperation, readOperation, updateOperation,validateOperationSummary} from './operation-journal.mjs';
import {extensionPageProvider092,extensionPageTarget092,unavailablePageCapability092} from './extension-page-provider092.mjs';
import {prefixUTF16,requireCodePointText} from './utf16-slice.mjs';
import {openBootstrapCloseWitness} from './bootstrap-close-witness.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {projectWatchIdentity} from './watch-identity.mjs';
import {browserRuntime,tabScopedNativeMethods} from './browser-runtime.mjs';
import {exportMethods,withArtifact,writeAll} from './browser-exports.mjs';
import {downloadMethods} from './browser-downloads.mjs';
import {responseMethods} from './browser-response.mjs';
import {inspectionMethods} from './browser-inspection.mjs';
import {diagnosticsMethods} from './browser-diagnostics.mjs';
import {extractionMethods} from './browser-extraction.mjs';
import {observedMethods} from './browser-observed.mjs';
import {traversalMethods} from './browser-traversal.mjs';
import {sessionPaths,ensureSessionOrigin} from './platform-paths.mjs';
import {atomicReplace} from './atomic-replace.mjs';
import {reconciliationBudget,reconciliationMethods,noteAttempt} from './tab-recovery.mjs';
import {serviceMethods} from './public-services.mjs';
import {scopedMethods} from './scoped-readers.mjs';
import {collectionMethods} from './browser-collection.mjs';
import {workflowMethods} from './browser-workflow.mjs';
import {subtreeMethods} from './browser-subtrees.mjs';
import {pipelineMethods} from './browser-pipeline.mjs';
import {effectiveBridgeConfiguration,installDoctorMethods} from './browser-doctor.mjs';
import {installDiscoveryMethods} from './browser-discovery.mjs';
import {networkScopeMethods} from './browser-network-scope.mjs';
import {domWatchMethods} from './browser-dom-watch.mjs';
import {jobMethods} from './browser-jobs.mjs';
import {domDevMethods} from './browser-dom-dev.mjs';
import {inputDevMethods} from './browser-input-dev.mjs';
import {debugDevMethods} from './browser-debug-dev.mjs';
import {createExecutionMetrics,recordExecution,executionSnapshot,finishExecutionMeasurement} from './execution-metrics.mjs';
import {developerMethods} from './developer-features.mjs';
import {mediaMethods} from './browser-rich-media.mjs';
import {richAppMethods} from './browser-rich-apps.mjs';
import {layeredDiagnosticMethods} from './browser-layered-diagnostics.mjs';
import {browserAssetMethods} from './browser-asset-transfer.mjs';
import {mediaCollectionMethods} from './media-collection.mjs';
import {aiBrowserMethods} from './browser-ai.mjs';

const FEATURES_REVISION=41;
export const DEVAIAYE_VERSION=createRequire(import.meta.url)('../RELEASE.json').version;
import {connectionReleaseStatus083} from './runtime-identity083.mjs';
const ROOT=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PW='mmlmfjhmonkocbjadbfplnigmagldckm';
const idOK=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,96}$/.test(s);
const hash=s=>createHash('sha256').update(s).digest('hex');
const json=s=>stringifyData066(s,{maxBytes:16777216,phase:'input'});
const now=()=>new Date().toISOString();
const WELCOME=`const welcomes=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://${PW}/connect.html')); if(welcomes.length!==1)throw new Error('Ambiguous connection page'); const welcome=welcomes[0];`;
const INFO=`async ()=>{const self=await chrome.tabs.getCurrent();const status=await chrome.runtime.sendMessage({type:'getConnectionStatus'});const own=status.connections.filter(c=>c.connectedTabIds.includes(self.id));if(own.length!==1)throw new Error('Connection unavailable');const contexts=await chrome.runtime.getContexts({contextTypes:['TAB'],tabIds:[self.id]});const doc=contexts.find(c=>c.documentId)?.documentId;if(!doc)throw new Error('Connection document identity unavailable');const used=globalThis.__devaiayeV2?.connectionDocument===doc?(globalThis.__devaiayeV2.createdTabs?.size??0):0;return {connectionDocument:doc,welcomeId:self.id,tabIds:own[0].connectedTabIds,extensionVersion:chrome.runtime.getManifest().version,creationCapacity:{used,remaining:Math.max(0,128-used),limit:128,basis:'historical creations in connection document; closed records retained against replay'}};}`;
const trustedDocument=value=>typeof value==='string'&&/^(?:cdp-frame:[A-Za-z0-9_-]{1,128}:[A-Za-z0-9_-]{1,128}|pw-document:[a-f0-9-]{36}:[0-9]{1,16})$/.test(value);

// Serialized into the Playwright provider. Frame and loader ids are supplied
// by Chrome, outside the target renderer's JavaScript environment.
function chromeEffectDocument(result){
 const frame=result?.frameTree?.frame;
 const id=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(value);
 if(!id(frame?.id)||!id(frame?.loaderId)||typeof frame.url!=='string'||!frame.url||
  (frame.urlFragment!==undefined&&typeof frame.urlFragment!=='string'))throw Error('Chrome main-frame document identity unavailable');
 return {document:`cdp-frame:${frame.id}:${frame.loaderId}`,url:frame.url+(frame.urlFragment??'')};
}

function chromeEffectTargetCode(tabId,lease,body){
 return `async page=>{
  ${WELCOME}
  const tabId=${scriptValue(tabId, json)},connectionDocument=${scriptValue(lease.connectionDocument, json)};
  const readNative=async()=>{
   const result=await welcome.evaluate(async ({tabId,connectionDocument})=>{
    const info=await (${INFO})();
    if(info.connectionDocument!==connectionDocument||info.welcomeId===tabId||!info.tabIds.includes(tabId))throw Error('Stale or released tab lease');
    return chrome.debugger.sendCommand({tabId},'Page.getFrameTree',{});
   },{tabId,connectionDocument});
   return (${chromeEffectDocument.toString()})(result);
  };
  const inspect=async candidate=>{
   const cdp=await page.context().newCDPSession(candidate);
   try{return (${chromeEffectDocument.toString()})(await cdp.send('Page.getFrameTree'));}
   finally{await cdp.detach();}
  };
  const same=(a,b)=>a.document===b.document&&a.url===b.url;
  const native=await readNative();
  const candidates=page.context().pages().filter(candidate=>candidate!==welcome&&!candidate.isClosed()&&candidate.url()===native.url);
  if(!candidates.length||candidates.length>16)throw Error('Ambiguous trusted tab mapping; no action performed');
  const matches=[];
  for(const candidate of candidates){
   try{if(same(await inspect(candidate),native))matches.push(candidate);}catch{}
  }
  if(matches.length!==1)throw Error('Ambiguous trusted tab mapping; no action performed');
  const target=matches[0];
  const readTrustedTarget=async()=>{
   const pageDocument=await inspect(target),current=await readNative();
   if(target.isClosed()||target.url()!==current.url||!same(pageDocument,current))throw Error('Trusted tab mapping or document changed');
   return current;
  };
  return await (async()=>{${body}
  })();
 }`;
}

export {redactError};
export {readGuide} from './guide-resources.mjs';
const browserAdmission = new AsyncLocalStorage();
export function withBrowserAdmission(signal, work) {
 return browserAdmission.run(signal, work);
}
export function checkBrowserAdmission() {
 if(browserAdmission.getStore()?.aborted)throw Object.assign(Error('The request was cancelled before this command.'),{code:'REQUEST_CANCELLED',dispatch:'not-attempted',effectUnknown:false});
}
function transportNotStarted(error,stage){
 const systemCode=typeof error?.code==='string'&&/^[A-Z][A-Z0-9_]{1,39}$/.test(error.code)?error.code:undefined;
 return Object.assign(Error(stage==='process-start'?'Playwright CLI process did not start.':'Playwright CLI command preparation failed.'),{
  code:stage==='process-start'?'TRANSPORT_START_FAILED':'TRANSPORT_PREPARATION_FAILED',dispatch:'not-attempted',effectUnknown:false,
  diagnostic:{kind:'data-boundary066',state:'unavailable',phase:'transport',reason:stage,...(systemCode?{systemCode}:{}),
   next:stage==='process-start'?'Check Node.js and the working directory. On Windows, ENOENT can also indicate a long working path. Try a short existing directory before retrying.':'Check the temporary directory and available storage before retrying.'}
 });
}
export async function nativeCommand(session,args,{root=ROOT,cwd=root,timeoutMs=35000,env=process.env,maxOutputBytes=96*1024*1024,sensitiveCode=false,admissionGuard}={}){
 if(!idOK(session))throw new Error('A unique safe session name is required');
 try{inspectData066(args,{maxBytes:67108864,maxNodes:1000,phase:'input'});if(!Array.isArray(args)||args.length>128||args.some(a=>typeof a!=='string'))throw Error('String transport arguments required');args=args.slice();}catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>2147483647)throw new Error('Invalid transport timeout budget');
 if(!Number.isSafeInteger(maxOutputBytes)||maxOutputBytes<1||maxOutputBytes>96*1024*1024)throw new Error('Invalid transport byte budget');
 if(typeof sensitiveCode!=='boolean')throw new Error('Invalid sensitive-code transport option');
 if(admissionGuard!==undefined&&typeof admissionGuard!=='function')throw Error('Invalid admission guard');
 let codeDir,codeFile,preparationStage;
 try{
 // Even short scripts can carry a URL, field value or document identity.
 // Keep source out of the process argument list for all run-code calls.
 if(args[0]==='run-code'&&typeof args[1]==='string'&&!args[1].startsWith('--')){
  if(Buffer.byteLength(args[1],'utf8')>64*1024*1024)throw new Error('Run-code input exceeds 64 MiB transport budget');
  preparationStage='temporary-directory';
  codeDir=await mkdtemp(path.join(tmpdir(),'devaiaye-code-'));codeFile=path.join(codeDir,'run.js');
  preparationStage='script-write';
  await writeFile(codeFile,args[1],{flag:'wx',mode:0o600});
  args=['run-code','--filename='+codeFile,...args.slice(2)];
  preparationStage=undefined;
 }
 return await new Promise((resolve,reject)=>{
  try{checkBrowserAdmission();admissionGuard?.();}
  catch(error){error.dispatch??='not-attempted';error.effectUnknown??=false;reject(error);return;}
  let child;
  try{child=spawn(process.execPath,[path.join(root,'runtime/node_modules/@playwright/cli/playwright-cli.js'),'-s='+session,...args,'--json'],{cwd,windowsHide:true,env:{...env,NO_UPDATE_NOTIFIER:'1',PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:'1',DEBUG:''}});}
  catch(error){reject(transportNotStarted(error,'process-start'));return;}
  let stdout='',stderr='',stdoutBytes=0,stderrBytes=0,reason=null;let done=false,out=null,envelopeReceived=false,closeCode=null;
  const startedAt=performance.now();let spawned=false;
  child.once('spawn',()=>{spawned=true;});
  const decoder=new TextDecoder('utf-8',{fatal:true}),errorDecoder=new StringDecoder('utf8');
  let killTimer,cleanupTimer;
  const observation=()=>Object.assign(commandObservation072({envelope:out,envelopeReceived,exitCode:closeCode,command:args[0],transportReason:reason??(out?.isError?'command_error_reported':closeCode!==null&&closeCode!==0?'nonzero_exit':null)}),{elapsedMs:Math.round(performance.now()-startedAt)});
  const failure=message=>Object.assign(new Error(redactError(message,env.PLAYWRIGHT_MCP_EXTENSION_TOKEN)),{code:'TRANSPORT_RESULT_UNAVAILABLE',effectUnknown:true,dispatch:'attempted-effect-unknown',commandObservation:observation(),diagnostic:{kind:'data-boundary066',state:'unavailable',phase:'transport',reason:typeof message==='string'&&/^[a-z_]+$/.test(message)?message:'native-command-failed',next:'Inspect existing operation state before replay; no automatic retry.'}});
  const clearTimers=()=>{clearTimeout(timer);clearTimeout(killTimer);clearTimeout(cleanupTimer);};
  const abort=why=>{
   if(done||reason)return;reason=why;
   // Only the CLI child is ours. Closing our pipe ends prevents unrelated
   // descendants holding inherited descriptors from holding this call open.
   child.stdout.destroy();child.stderr.destroy();
   if(child.exitCode===null&&child.signalCode===null)try{child.kill();}catch{}
   killTimer=setTimeout(()=>{if(child.exitCode===null&&child.signalCode===null)try{child.kill('SIGKILL');}catch{}},250);
   cleanupTimer=setTimeout(()=>{if(done)return;done=true;clearTimers();reject(failure(reason));},1250);
  };
  const timer=setTimeout(()=>abort('transport_timeout_effect_unknown'),timeoutMs);
  // A failure of spawn may also deliver a late error on any of the pipes.
  // Keep the listeners until the streams themselves are collected.
  for(const stream of [child.stdin,child.stdout,child.stderr]){
   stream?.on('error',()=>abort('transport_stream_error'));
  }
  child.stdout.on('data',b=>{
   if(done||reason)return;
   stdoutBytes+=b.length;
   if(stdoutBytes>maxOutputBytes){abort('response_limit_effect_unknown');return;}
   try{stdout+=decoder.decode(b,{stream:true});}catch{abort('invalid_response_utf8_effect_unknown');}
  });
  child.stderr.on('data',b=>{
   if(done||stderrBytes>=20000)return;
   const part=b.subarray(0,20000-stderrBytes);stderrBytes+=part.length;stderr+=errorDecoder.write(part);
  });
  child.once('error',error=>{
   if(done)return;
   done=true;clearTimers();
   reject(spawned?failure(reason??'child_process_error'):transportNotStarted(error,'process-start'));
  });
  child.once('close',code=>{
   if(done)return;done=true;closeCode=code;clearTimers();
   if(!reason)try{stdout+=decoder.decode();}catch{reason='invalid_response_utf8_effect_unknown';}
   stderr+=errorDecoder.end();
   try{if(!reason&&stdout.trim()){out=parseJSON066(stdout,{maxBytes:maxOutputBytes,maxNodes:1000000,phase:'transport'});envelopeReceived=out!==null&&typeof out==='object'&&!Array.isArray(out);}}catch(e){if(!reason&&(code===0||e.diagnostic?.reason!=='invalid-json')){e.effectUnknown=true;e.dispatch='attempted-effect-unknown';e.commandObservation=observation();reject(e);return;}}
   // A completed nonzero exit can carry a useful CLI error. Treat that text as
   // untrusted explanation only; it cannot establish dispatch/cancellation or
   // weaken deadline, byte, UTF-8 or structural limits. Never accept a result
   // merely because the child printed a success-shaped object before exit1.
   const reportedError=out&&typeof out==='object'&&!Array.isArray(out)&&Object.hasOwn(out,'isError')&&out.isError===true&&Object.hasOwn(out,'error')&&typeof out.error==='string'&&out.error.trim()?(out.error.length>16384?'CLI error message exceeds safe reporting budget; raw message omitted':out.error.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'\ufffd')):null;
   if(reason||code!==0||out?.isError||!out){
    const modal=observation().modal;
    const error=failure(reason||(modal?'Playwright CLI reported a blocking '+(modal.kind==='file-chooser'?'file chooser':modal.type+' dialog')+' on its current Page.':reportedError)||stderr||'native_command_failed');
    // A provider message is a recovery hint only. Preserve dispatch uncertainty.
    if(!modal&&!reason&&code!==0&&(reportedError??stderr.trim())==="The browser '"+session+"' is not open, please run open first"){
     error.commandObservation.providerSignal='session-not-open';
     error.message='Playwright reports that this session is not open. Inspect existing state, then attach this session before use. Do not retry an uncertain operation automatically.';
     error.diagnostic.next='Inspect the original session and operation receipts. Use attach to connect, not open.';
    }
    if(modal)Object.assign(error,{code:modal.kind==='file-chooser'?'PLAYWRIGHT_FILE_CHOOSER_REPORTED':'PLAYWRIGHT_PAGE_DIALOG_REPORTED',
     diagnostic:{kind:'browser-modal',state:'blocked',reason:modal.type,phase:'provider-command',next:modal.next}});
    error.commandSummary=commandSummary(error.commandObservation);
    reject(error);return;
   }
   const recognized=['result','session','sessions','status','version','help','installed','deleted','closed','killed','pids','pid','endpoint','snapshot','code','console','network'].some(k=>Object.hasOwn(out,k));
   const dialogReplyKeys=['text','code','tabs','page','snapshot','inlineSnapshot','events','modalState','paused','result'];
   if(envelopeReceived&&['dialog-dismiss','dialog-accept'].includes(args[0])&&
      Object.entries(out).every(([key,value])=>key==='isError'?value===false:dialogReplyKeys.includes(key)&&typeof value==='string')){
    resolve({kind:'playwright-dialog-command',command:args[0],providerReply:'returned',dialogEffect:'unverified',
     next:'Observe the original authorized Page or its closure before taking another action.'});
    return;
   }
   if(!envelopeReceived || !recognized || (args[0]==='run-code'&&!Object.hasOwn(out,'result')) || (Object.hasOwn(out,'isError')&&out.isError!==false)){reject(failure('invalid_provider_envelope_effect_unknown'));return;}
   let value=out.result; if(typeof value==='string'){try{value=parseJSON066(value,{maxBytes:maxOutputBytes,maxNodes:1000000,phase:'transport'});}catch(e){if(e.diagnostic?.reason!=='invalid-json'||/^[\s]*[\[{]/.test(value)){e.effectUnknown=true;e.dispatch='attempted-effect-unknown';e.commandObservation=observation();reject(e);return;}}}
   resolve(value===undefined?out:value);
  });
 });
 }catch(error){if(preparationStage)throw transportNotStarted(error,preparationStage);throw error;}
 finally{if(codeFile)await unlink(codeFile).catch(()=>{});if(codeDir)await rmdir(codeDir).catch(()=>{});}
}

// No new transport: every browser operation uses the existing Playwright CLI session.
function requireNavigatedClaim(lease){
 if(lease?.navigationNotAttempted)throw Object.assign(Error('Creation succeeded but its navigation was never sent. Reconcile or close this exact creation before reading the requested site.'),{
  code:'OPEN_RECONCILE_REQUIRED',tabId:lease.tabId,creationId:lease.creationId,dispatch:'not-attempted',creationDispatch:'command-completed',navigationDispatch:'not-attempted',effectUnknown:false
 });
}

export class BrowserAccess {
 #bootstrapClosure092;
 constructor(session,{root=ROOT,stateRoot,env=process.env,command=nativeCommand,onWarning,transportGraceMs=env.DEVAIAYE_TRANSPORT_GRACE_MS===undefined?0:Number(env.DEVAIAYE_TRANSPORT_GRACE_MS)}={}){
  if(!idOK(session))throw new Error('Safe session required');
  if(!Number.isSafeInteger(transportGraceMs)||transportGraceMs<0||transportGraceMs>60000)throw new Error('Invalid transport grace budget');
  this.transportGraceMs=transportGraceMs;
  this.session=session;this.root=path.resolve(root);this.env=env;this.command=command;
  this.paths=sessionPaths({root:this.root,session,stateRoot,env});this.dir=this.paths.dir;this.leases=new Map();this.cache=null;this.onWarning=onWarning||((warnings)=>{for(const w of warnings)process.stderr.write('!!! DevAiAye WARNING: '+w+' !!!\n');});
 }
 configureMetrics({enabled=true,reset=true}={}){if(typeof enabled!=='boolean'||typeof reset!=='boolean')throw Error('Invalid metrics configuration');this.executionMetrics=enabled?(reset||!this.executionMetrics?createExecutionMetrics():this.executionMetrics):null;return {enabled:!!this.executionMetrics};}
 metrics(){return executionSnapshot(this.executionMetrics);}
 finishMeasurement(options){return finishExecutionMeasurement(this.executionMetrics,options);}
 async ensureSessionOrigin(){return ensureSessionOrigin({root:this.root,session:this.session,paths:this.paths,env:this.env});}
 async call(args,options={}){
  const metrics=this.executionMetrics,start=performance.now();
  let failed=true,flight,commandStarted=false,dispatchAt;
  try{
   let budget=options;
   if(this.transportGraceMs){
    const base=options.timeoutMs??35000;
    if(!Number.isSafeInteger(base)||base<1||base>3600000)throw Error('Invalid transport timeout budget');
    budget={...options,timeoutMs:base+this.transportGraceMs};
   }
   await this.ensureSessionOrigin();
   if(this.command===nativeCommand)flight=await acquireSessionFlight(this.dir,'transport');
   if(this.paths.mode==='explicit-user-state')await mkdir(this.paths.cwd,{recursive:true,mode:0o700});
   if(options.admissionGuard!==undefined&&typeof options.admissionGuard!=='function')throw Error('Invalid admission guard');
   checkBrowserAdmission();options.admissionGuard?.();
   if(options[reconciliationBudget]!==undefined){
    const timeLeft=Math.floor(options[reconciliationBudget]-performance.now());
    if(timeLeft<1)throw Object.assign(Error('Observation budget exhausted before dispatch'),{code:'READ_BUDGET_EXHAUSTED'});
    budget={...budget,timeoutMs:Math.min(options.timeoutMs,timeLeft)};
   }
   dispatchAt=performance.now();commandStarted=true;
    const commandEnv=options.useExtensionPicker===true?{...this.env}:this.env;
   if(options.useExtensionPicker===true)delete commandEnv.PLAYWRIGHT_MCP_EXTENSION_TOKEN;
   const result=await this.command(this.session,args,{root:this.root,cwd:this.paths.cwd,env:commandEnv,...budget});
   try{inspectData066(result??null,{maxBytes:budget.maxOutputBytes??100663296,maxNodes:1000000,phase:'output'});}
   catch(e){e.effectUnknown=true;e.dispatch='attempted-result-unusable';throw e;}
   failed=false;
   return result;
  }catch(e){
   if(!commandStarted){e.dispatch??='not-attempted';e.effectUnknown??=false;}
   const measured=commandStarted&&projectCommandObservation072(dataProperty066(e,'commandObservation'));
   if(measured&&Object.isExtensible(e)&&Object.getOwnPropertyDescriptor(e,'commandObservation')?.writable){
    e.commandObservation={...measured,preparationMs:Math.round(dispatchAt-start),elapsedMs:Math.round(performance.now()-dispatchAt)};
    e.commandSummary=commandSummary(e.commandObservation);
   }
   recordTransportFault074(this,e);
   throw e;
  }finally{
   if(flight)await flight.release().catch(e=>this.warn('Session single-flight cleanup failed: '+e.code));
   if(metrics)recordExecution(metrics,{elapsedMs:performance.now()-start,failed});
  }
 }
 async run(code,options){
  if(typeof code==='string'&&code.includes(".url().startsWith('chrome-extension://"+PW+"/connect.html')")&&await this.pageProviderBinding092())
   throw unavailablePageCapability092('Legacy connection-page bridge');
  return this.#runTransport(code,options);
 }
 async #runTransport(code,options){
  try{return await this.call(['run-code',code],options);}catch(e){const hint=targetFailure050(e?.message);if(hint)e.targetDiagnostic=hint;throw e;}
 }
 async pageProviderBinding092(){
  if(!this.dir)return null;
  const record=await this.#readAttachment();
  if(!record||record.state==='ready'&&record.phase==='complete'&&record.pageBinding===undefined)return null;
  if(record.state==='ready'&&record.phase==='complete'&&/^[a-f0-9]{64}$/.test(record.pageBinding??''))return record.pageBinding;
  throw Object.assign(Error('Attachment does not identify a ready provider. Inspect the original session.'),{code:'ATTACH_RECOVERY_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
 }
 async pageProviderCall092(action,binding,options={},transport){
  const extension=this.env?.DEVAIAYE_TAB_WITNESS_ID;
  const witness=['tab.create','tab.closeCreated'].includes(action)&&/^[a-p]{32}$/.test(extension??'')
   ?{extension,challenge:randomUUID().replaceAll('-',''),marker:randomUUID()}:null;
  const request={...options,action,binding,...(witness?{witness}:{})};
  const r=await this.run(`async page=>(${extensionPageProvider092.toString()})(page,${scriptValue(request, json)},(${prefixUTF16.toString()}))`,transport);
  if(!r?.ok){
   const notAttempted=r?.error?.attempted===false;
   throw Object.assign(Error(r?.error?.message||'Scoped Playwright provider unavailable'),{
    code:r?.error?.code||'PROVIDER_RESULT_UNAVAILABLE',dispatch:notAttempted?'not-attempted':'attempted-effect-unknown',effectUnknown:!notAttempted
   });
  }
  // A successful owned-page close can also observe the exact initial Page.
  // Keep the positive receipt in this client without another provider command.
  if(action==='tab.closeCreated'&&r.result?.closed===true&&r.bootstrapClosureObserved===true&&this.#bootstrapClosure092?.binding!==binding){
   const attachment=await this.#readAttachment().catch(()=>null);
   if(attachment?.state==='ready'&&attachment.bootstrap==='owned-initial-blank'
      &&attachment.pageBinding===binding&&/^[a-f0-9]{64}$/.test(attachment.registration??'')){
    this.#bootstrapClosure092={binding,registration:attachment.registration,receipt:{
     state:'original-page-already-closed',scope:'Playwright Page',evidence:'observed-during-owned-page-close',receiptObservedAtUTC:now()
    }};
   }
  }
  return ['tab.closeCreated','tab.verifyCreatedClosed'].includes(action)?normalizeClosure(r.result,true):r.result;
 }
 async info({allowMissingConnectionPage=false}={}){
  const binding=await this.pageProviderBinding092();
  if(binding)return this.pageProviderCall092('info',binding);
  return this.#legacyInfo(allowMissingConnectionPage);
 }
 async #legacyInfo(allowMissingConnectionPage){
  const result=await this.#runTransport(`async page=>{
   const w=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://${PW}/connect.html'));
   if(w.length!==1)return {connectionPageCount:w.length};
   return w[0].evaluate(${INFO});
  }`);
  if(result?.connectionPageCount===0&&allowMissingConnectionPage)return result;
  if(Number.isSafeInteger(result?.connectionPageCount)){
   const count=result.connectionPageCount;
   throw Object.assign(Error(count===0?'No legacy connection page is present':'Multiple legacy connection pages are present'),{
    code:count===0?'CONNECTION_PAGE_MISSING':'CONNECTION_PAGE_MULTIPLE',connectionPageCount:count,dispatch:'not-attempted',effectUnknown:false
   });
  }
  return result;
 }
 async #recordAttachment(attempt){
  const file=path.join(this.dir,'attachment.json'),tmp=file+'.'+randomUUID()+'.tmp';
  await mkdir(this.dir,{recursive:true,mode:0o700});
  try{
   await writeFile(tmp,JSON.stringify({...attempt,updatedAt:now()}),{flag:'wx',mode:0o600});
   await atomicReplace(tmp,file);
   this.attachAttempt077=attempt;
  }finally{await unlink(tmp).catch(()=>{});}
 }
 async #readAttachment({memory=true}={}){
  if(memory&&this.attachAttempt077)return this.attachAttempt077;
  try{
   const file=path.join(this.dir,'attachment.json');
   if(!(await lstat(file)).isFile())throw Error('Nonregular attachment record');
   const record=await readBoundedJSON(file,{maxBytes:65536,maxNodes:2048,maxDepth:14});
   if(record?.session!==this.session||!['pending','not-started','uncertain','accepted','ready','disconnected'].includes(record.state)||typeof record.phase!=='string')throw Error('Invalid attachment record');
   return record;
  }catch(e){
   if(e.code==='ENOENT')return null;
   throw Object.assign(Error('Attachment evidence is unreadable. Preserve it and reconcile the original session.'),{code:'ATTACH_RECOVERY_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
  }
 }
 async attach(options={}){
  const prior=this.attachAttempt077;
  const admission=attachOptions077(options,this.env);
  let attempt={session:this.session,state:'not-started',phase:'collision-preflight'};
  let dispatched='not-attempted',commandStarted=false;
  if(admission.interactiveConsent)this.warn('INTERACTIVE CHROME ADMISSION: normal extension consent may need the user; the attach command has a finite deadline. Later info/enrollment calls have their own transport budgets. No permission controls are clicked.');
  try{
   return await withAttachCollisionGuard({root:this.root,cwd:this.paths.cwd,env:this.env,session:this.session},async scope=>{
    await this.ensureSessionOrigin();
    const previous=await this.#readAttachment({memory:false});
    if(previous?.session===this.session&&['pending','uncertain'].includes(previous.state))throw Object.assign(Error('A previous attach attempt has unverified effects. Reconcile its original connection before retrying; a fresh task may use a fresh session name.'),{code:'ATTACH_RECOVERY_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
    if(previous?.state==='ready'){
     const claims=await this.#ownedTabsForDetach(previous);
     if(claims.length||(await this.#unresolvedCreations(previous,claims)).length)
      throw Object.assign(Error('The previous connection retains owned creation evidence. Reconcile it or use a fresh task session.'),{code:'ATTACH_RECOVERY_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
    }
    try{
     attempt={...attempt,phase:'configuration-preflight'};
     let useTabGroup=false;
     if(this.command===nativeCommand){
      try{
       useTabGroup=(await effectiveBridgeConfiguration(this.root)).tabGroup===true;
      }catch{
       throw Object.assign(Error('Effective bridge.config.json unavailable or invalid; inspect doctor and configure this release using bridge.example.json.'),{code:'BRIDGE_CONFIGURATION_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false});
      }
     }
     attempt={...attempt,state:'pending',phase:'attach-command',tabGroupRequested:useTabGroup};
     await this.#recordAttachment(attempt);
     commandStarted=true;
     await this.call(['attach','--extension=chrome',...(useTabGroup?[]:['--no-tab-group']),'--config',path.join(this.root,'bridge.config.json')],{timeoutMs:admission.timeoutMs,useExtensionPicker:admission.interactiveConsent});
     dispatched='command-completed';
     attempt={...attempt,state:'accepted',phase:'provider-registration'};
     const registration=await inspectAttachCollision({...scope,registration:true});
     if(!registration.identity)throw Object.assign(Error('Attach returned successfully but its registration could not be established'),{code:'ATTACH_REGISTRATION_UNAVAILABLE'});
     attempt={...attempt,registration:registration.identity,phase:'connection-info'};
     await this.#recordAttachment(attempt);
     let info=await this.#legacyInfo(true);
     if(info?.connectionPageCount===0){
      const binding=hash('playwright-page-scope:'+registration.identity);
      attempt={...attempt,phase:'page-provider-binding'};
      await this.#recordAttachment(attempt);
      info=await this.pageProviderCall092('bind',binding,{automaticAdmission:!admission.interactiveConsent});
      attempt={...attempt,pageBinding:binding,bootstrap:info.bootstrap};
     }
     if(typeof info?.connectionDocument!=='string'||!Array.isArray(info.tabIds))throw Object.assign(Error('Connection provider did not identify the accepted session'),{code:'CONNECTION_IDENTITY_UNAVAILABLE'});
     attempt={...attempt,phase:attempt.pageBinding?'page-provider-ready':'welcome-enrollment',connectionDocument:info.connectionDocument};
     if(!attempt.pageBinding)await enrollWelcome(this,info,code=>this.#runTransport(code));
     attempt={...attempt,phase:'claim-retirement'};
     await this.#retireClaims(info.connectionDocument);
     attempt={...attempt,state:'ready',phase:'complete'};
     await this.#recordAttachment(attempt);
     return {...info,...(attempt.pageBinding?{providerLimits:{
      backgroundTabCreation:false,nativeTabAndGroupVerification:false,
      pairedTabObservation:/^[a-p]{32}$/.test(this.env?.DEVAIAYE_TAB_WITNESS_ID??'')?'configured-not-yet-paired':'off',
      sessionAdvice:'Shared Chrome profile and transport. Concurrent sessions can contend. Reconcile an uncertain outcome in its original session before using a serial follow-up.'
     }}:{}),releaseStatus:await connectionReleaseStatus083()};
    }catch(e){
     if(commandStarted&&dispatched==='not-attempted'&&e.dispatch!=='not-attempted'&&e.dispatch!=='not-dispatched')dispatched='attempted-effect-unknown';
     attempt={...attempt,state:dispatched==='not-attempted'?'not-started':dispatched==='command-completed'?'accepted':'uncertain'};
     if(attempt.phase==='complete')attempt.phase='ready-persistence';
     this.attachAttempt077=attempt;
     await this.#recordAttachment(attempt).catch(()=>{});
     throw e;
    }
   });
  }catch(e){
   if(!commandStarted)this.attachAttempt077=prior??null;
   e.dispatch=dispatched;
   e.effectUnknown=dispatched!=='not-attempted';
   e.connectionDiagnostic={kind:'connection077',phase:attempt.phase,attachDispatch:dispatched,attachmentState:attempt.state,...admission,attachCommandTimeoutMs:admission.timeoutMs+this.transportGraceMs,next:e.code==='ATTACH_FILE_IDENTITY'?'No browser command was sent. Check doctor.fileIdentity and doctor.attachRegistry on the affected volume. Compare Node and libuv in a fresh process. Preserve the session.':e.code==='ATTACH_REGISTRY_UNSUPPORTED'?'No browser command was sent. Check doctor.attachRegistry and the Playwright CLI runtime. A new session or consent cannot fix incompatible registry code.':e.code==='ATTACH_REGISTRY_UNKNOWN'?'No browser command was sent. Check doctor.attachRegistry and registry readability. Preserve existing session evidence.':'Reconcile the original session before retry. Token presence is not extension acceptance. An uncertain attempt without a verified provider registration cannot authorize detach by name. The timeout applies to the attach command; it does not prove daemon or Welcome shutdown.'};
   throw e;
  }
 }
 warn(warnings){const projected=recordWarnings076(warnings,s=>redactError(s,this.env.PLAYWRIGHT_MCP_EXTENSION_TOKEN));try{const returned=this.onWarning(projected.warnings);if(types.isPromise(returned))returned.catch(()=>recordWarnings076('Warning callback failed; operation outcome is unchanged.'));}catch{recordWarnings076('Warning callback failed; operation outcome is unchanged.');}}
 async bridgeCall(action,payload={},transportOptions={}){
  // Inspect inert data before a recursive scan, property reads or provider calls.
  try{inspectData066(payload,{maxBytes:16777216,maxNodes:200000,maxDepth:64,phase:'input'});payload=structuredClone(payload);}catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
  const prior=transportOptions.admissionGuard,guards=[];
  let binding;
  if(prior!==undefined&&typeof prior!=='function')throw Error('Invalid admission guard');
  if(payload.tabId!==undefined)guards.push(originalClaimGuard083(this,payload.tabId));
  const watchClaimTabId=action==='watch.open'?(payload.watchClaimTabId??payload.tabId):
   ['watch.read','watch.close'].includes(action)?payload.handle?.claimTabId:undefined;
  let watchClaim;
  if(watchClaimTabId!==undefined){
   watchClaim=guards.find(g=>g.lease.tabId===watchClaimTabId)??originalClaimGuard083(this,watchClaimTabId);
   if(!guards.includes(watchClaim))guards.push(watchClaim);
   if(typeof watchClaim.generation!=='string'||action!=='watch.open'&&
      (payload.handle.claimGeneration!==watchClaim.generation||payload.handle.connectionDocument!==watchClaim.connection))
    throw Object.assign(Error('Watch belongs to a previous tab claim'),{code:'STALE_WATCH_HANDLE',dispatch:'not-attempted',effectUnknown:false});
   await this.verifyOriginalWatchClaim(watchClaim);
  }
  // Claim checks cover the tab references understood by the native gateway;
  // generic Chrome APIs remain an explicitly authorized low-level escape route.
  if(action==='native.call'){
   const ids=new Set(), seen=new Set();
   const add=id=>{if(Number.isSafeInteger(id))ids.add(id);};
   const scan=x=>{if(!x||typeof x!=='object'||seen.has(x))return;seen.add(x);for(const [k,v] of Object.entries(x)){if(k==='tabId')add(v);else if(k==='tabIds')for(const id of (Array.isArray(v)?v:[v]))add(id);else scan(v);}};
   const args=payload.args;
   if(Array.isArray(args)){
    for(const arg of args)scan(arg);
    if(tabScopedNativeMethods.includes(payload.method))for(const id of (Array.isArray(args[0])?args[0]:[args[0]]))add(id);
   }
   if(payload.tabId!==undefined)add(payload.tabId);
   for(const id of ids)if(id!==payload.tabId)guards.push(originalClaimGuard083(this,id));
   binding=await this.pageProviderBinding092();
   if(binding)throw unavailablePageCapability092(action);
   const current=(await this.info()).connectionDocument;
   if(guards.some(g=>!current||g.connection!==current))throw Object.assign(Error('Target claim belongs to a different connection'),{code:'CLAIM_CHANGED',dispatch:'not-attempted',effectUnknown:false});
   const records=await this.#readLeaseFile();
   for(const guard of guards){
    const stored=records.get(guard.lease.tabId);
    if((stored&&stored.claimGeneration!==guard.generation)||(!stored&&this.#persistedLeases.has(guard.lease.tabId)))
     throw Object.assign(Error('Persisted native target claim changed'),{code:'CLAIM_CHANGED',dispatch:'not-attempted',effectUnknown:false});
   }
  }
  if(action!=='tab.closeCreated')for(const guard of guards)requireNavigatedClaim(guard.lease);
  if(binding===undefined)binding=await this.pageProviderBinding092();
  if(binding&&!['tab.create','tab.creation','tab.closeCreated','tab.verifyCreatedClosed'].includes(action))
   throw unavailablePageCapability092(action);
  if(guards.length||prior)transportOptions={...transportOptions,admissionGuard:()=>{prior?.();for(const guard of guards)guard.check();}};
  for(const guard of guards)guard.check();
  const lease=payload.tabId===undefined?null:this.leases.get(payload.tabId);
  if(payload.tabId!==undefined&&!lease)throw new Error('Explicit claim required');
  if(binding){
   if((lease&&lease.connectionDocument!==binding)||(payload.expectedConnectionDocument!==undefined&&payload.expectedConnectionDocument!==binding))throw Object.assign(Error('Target claim belongs to a different connection'),{code:'CLAIM_CHANGED',dispatch:'not-attempted',effectUnknown:false});
   return this.pageProviderCall092(action,binding,{tabId:payload.tabId,creationId:payload.creationId,background:payload.background,verifyAbsent:payload.verifyAbsent,
    ...(action==='tab.closeCreated'?{dialogRef:randomUUID(),...((payload.closeDialog)?{closeDialog:payload.closeDialog}:{})}:{})},transportOptions);
  }
  const connectionDocument=watchClaim?.connection||lease?.connectionDocument||payload.expectedConnectionDocument||(await this.info()).connectionDocument;
  const req={...payload,watchClaimTabId,claimGeneration:watchClaim?.generation,protocol:2,connectionDocument,action};
  const r=await this.run(`async page=>{${WELCOME}return welcome.evaluate(req=>(${browserRuntime.toString()})(req,${scriptValue(tabScopedNativeMethods)}),${scriptValue(req, json)});}`,transportOptions);
  if(!r?.ok){this.cache=null;await unlink(path.join(this.dir,'capabilities.json')).catch(()=>{});const e=new Error(r?.error?.message||'Browser runtime unavailable');e.code=r?.error?.code||'RUNTIME_UNAVAILABLE';e.warnings=r?.error?.warnings;if(['not-attempted','attempted-effect-unknown'].includes(r?.error?.dispatch)){e.dispatch=r.error.dispatch;e.effectUnknown=r.error.effectUnknown===true;}if(action==='cdp.send'&&payload.diagnosticDetail===true&&payload.acknowledgeDiagnosticDetails===true&&r?.error?.diagnostic)e.diagnostic=r.error.diagnostic;if(e.warnings)this.warn(e.warnings);throw e;}
  if(watchClaim)await this.verifyOriginalWatchClaim(watchClaim);
  return r.result;
 }
 async nativeDescribe(method,options={}){return this.bridgeCall('native.describe',{...options,method});}
 async nativeCall(method,args=[],options={}){
  try{inspectData066(options,{maxBytes:16777216,phase:'input'});if(Object.hasOwn(options,'method')||Object.hasOwn(options,'args'))throw Error('Native method and args must be specified once');}
  catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
  return this.bridgeCall('native.call',{...options,method,args});
 }
 async cdp(tabId,method,params={},options={}){
  if((options.diagnosticDetail!==undefined&&typeof options.diagnosticDetail!=='boolean')||(options.acknowledgeDiagnosticDetails!==undefined&&typeof options.acknowledgeDiagnosticDetails!=='boolean'))throw Object.assign(Error('Diagnostic flags must be booleans'),{code:'INVALID_REQUEST'});
  if(options.diagnosticDetail===true&&options.acknowledgeDiagnosticDetails!==true)throw Object.assign(Error('Diagnostic details require acknowledgeDiagnosticDetails:true'),{code:'WARNING_ACK_REQUIRED'});
  const costly=['Network.loadNetworkResource','Fetch.enable','Fetch.takeResponseBodyAsStream'];
  if(costly.includes(method))this.warn(['HIGH OVERHEAD / INTRUSIVE: '+method+' may issue a new request, hold traffic or buffer large bodies; no automatic fallback.']);
  const {admissionGuard,sensitiveCode,...browserOptions}=options;return this.bridgeCall('cdp.send',{...browserOptions,tabId,method,params},{admissionGuard,sensitiveCode});
 }
 async watch(tabId,cdpEvents,options={}){return this.bridgeCall('watch.open',{...options,tabId,cdpEvents});}
 async nativeWatch(nativeEvent,options={}){return this.bridgeCall('watch.open',{...options,nativeEvent});}
 async readWatch(handle,options={}){return this.#useWatch('watch.read',handle,options);}
 async closeWatch(handle){return this.#useWatch('watch.close',handle);}
 async #useWatch(action,handle,options){
  if(!projectWatchIdentity(handle))throw Object.assign(Error('Exact watch handle required; a tab ID is not a handle'),{code:'INVALID_WATCH_HANDLE',dispatch:'not-attempted',effectUnknown:false});
  try{return await this.bridgeCall(action,{...options,handle});}
  catch(error){
   if(['STALE_WATCH_HANDLE','CLAIM_CHANGED'].includes(error.code))return {closed:true,reset:true,entries:[],dropped:0,reason:'stale-claim'};
   throw error;
  }
 }
 async capabilities({refresh=false}={}){
  const info=await this.info();
  if(info.provider==='playwright-extension-pages')return {
   schema:2,release:DEVAIAYE_VERSION,checkedAt:Date.now(),backend:info.provider,idScope:info.idScope,
   connectionDocument:info.connectionDocument,creationCapacity:info.creationCapacity,cached:false,
   capabilities:{
    page:{state:'available',scope:'Only pages assigned to this client by the official extension. IDs are local to this connection.'},
    native:{state:'unavailable',scope:'Generic Chrome APIs require the older connection-page bridge.'},
    cdp:{state:'unavailable',scope:'This extension relay restricts separate CDP attachment; no fallback or change of permissions.'},
    authenticatedFetch:{state:'conditional',scope:'Same-origin page requests; browser policy remains in effect.'},
    diagnostics:{state:'conditional',scope:'Page-level inspection and independent local diagnostics remain available.'}
   }
  };
  if(!refresh&&!this.cache){try{this.cache=await readBoundedJSON(path.join(this.dir,'capabilities.json'),{maxBytes:1048576});}catch{}}
  if(!refresh&&this.cache?.schema===2&&this.cache.featuresRevision===FEATURES_REVISION&&this.cache.release===DEVAIAYE_VERSION&&this.cache.connectionDocument===info.connectionDocument&&this.cache.extensionVersion===info.extensionVersion&&Number.isFinite(this.cache.checkedAt)&&Date.now()>=this.cache.checkedAt&&Date.now()-this.cache.checkedAt<300000)return {...this.cache,cached:true,permissionSample:{checkedAt:this.cache.checkedAt,expiresAt:this.cache.checkedAt+300000,refresh:'capabilities({refresh:true})',meaning:'Sampled permissions may have changed; browser permissions apply to each invocation'},capabilities:{...this.cache.capabilities,native:{...this.cache.capabilities?.native,scope:'Chrome APIs granted at checkedAt; cached sample, presence is not successful invocation'}},creationCapacity:info.creationCapacity};
  const native=await this.nativeDescribe('tabs.get',{expectedConnectionDocument:info.connectionDocument});
  this.cache={schema:2,featuresRevision:FEATURES_REVISION,release:DEVAIAYE_VERSION,checkedAt:Date.now(),observedAt:now(),connectionDocument:info.connectionDocument,extensionVersion:info.extensionVersion,
   backend:'existing-playwright-extension',cached:false,permissionSample:{checkedAt:Date.now(),expiresAt:Date.now()+300000,refresh:'capabilities({refresh:true})',meaning:'Permissions sampled during this check; browser permissions apply to each invocation'},manifest:native.manifest,granted:native.granted,capabilities:{
   discovery:{entry:'catalog',guide:'CATALOG.md',availability:'offline descriptions; individual capabilities remain scoped'},
   page:{state:'available',evidence:'active connection; individual operations may fail'},
   native:{state:'available',scope:'Chrome APIs granted when sampled; presence is not successful invocation'},
   cdp:{state:'conditional',scope:'Chrome debugger allowed domains on claimed connected tabs; Browser domain unavailable'},
   authenticatedFetch:{state:'available',scope:'GET/HEAD same-origin, browser credentials, no redirects; buffered local export'},
   parity045:{state:'conditional',guide:'docs/PARITY045_WORKFLOWS.md',evidence:'docs/REPOSITORY_CHECKS.md',methods:['routine inputs/forms','bounded target finding','lazy schemas and optional MCP','visual comparison','JSON Schema extraction validation','scoped mocks/storage','action trace','axe accessibility'],heap:'HeapProfiler unavailable through extension; explicit caller-owned Chromium adapter only',portable:'separate disposable test provider, not a full BrowserAccess backend'},downloads:{state:'conditional',provider:'Page.downloadWillBegin/downloadProgress',evidence:'owned research fixtures qualified; deprecated browser protocol, subscribe before effect',unavailable:['actual final path','pause/resume','detailed failure reason','profile download history']},
   rich040:{state:'conditional',entry:'dev; asset; numeric; host',guide:'docs/RICH040_WORKFLOWS.md',evidence:'docs/REPOSITORY_CHECKS.md',methods:['media state/cues/temporal samples','WebAudio/explicit RTC','versioned timeline/model/job','map/scene/plot/graph/virtual-list','layered page/tab/client/host diagnostics','streamed binary and HLS/DASH/glTF collection','local native probe/decode/derivative','independent numeric and expected-content comparison'],scope:'Opt-in explicit references and budgets; selected providers only. New live qualification Windows Chrome; no universal physical output, protected media, server intent or other-platform proof.'},
   fieldEngine:{state:'conditional',entry:'work',methods:['scoped semantic read','action preflight','visible data-state wait','guarded action','frame/shadow collection','image manifest','source recipes','source recon','passive route discovery','on-demand environment/runtime doctor','network domain scope','full acknowledged network trace','navigation and heap health','isolated DOM change signals/content','selector description','local JSON structure','request trace explanation','developer diagnostics/input/debug/jobs/handoff'],evidence:'docs/REPOSITORY_CHECKS.md',scope:'Individual target and transport capabilities differ.'},
   mining:['bounded extraction/reader/batch','passive token-first adviser','observed response export without replay','source-bound checkpointed traversal','local artifact queries/keyed diff','representation discovery','bounded realtime events'],inspections:['loaded resource inventory/search/content (loader can fetch)','DOM/CSS/font/AX node inspection','isolated-world evaluation','bounded diagnostics','performance metrics'],exports:['MHTML','DOMSnapshot','Blob IO','PDF IO','CDP response-body representation','isolated same-origin resource export (NEW GET; redirects refused)'],outputModes:['compact','full','diff']}};
  await mkdir(this.dir,{recursive:true,mode:0o700});const temp=path.join(this.dir,'capabilities-'+randomUUID()+'.tmp');
  try{await writeFile(temp,JSON.stringify(this.cache),{flag:'wx',mode:0o600});await rename(temp,path.join(this.dir,'capabilities.json'));}finally{await unlink(temp).catch(()=>{});}
  return {...this.cache,creationCapacity:info.creationCapacity};
 }
 async discover(){const binding=await this.pageProviderBinding092();if(binding)return this.pageProviderCall092('tabs',binding);return this.run(`async page=>{${WELCOME}return welcome.evaluate(async()=>{const i=await (${INFO})();return {connectionDocument:i.connectionDocument,tabCoverage:{scope:'connected-tabs',nativeAbsence:'unverified'},tabs:await Promise.all(i.tabIds.filter(id=>id!==i.welcomeId).map(async id=>{const t=await chrome.tabs.get(id);const u=new URL(t.url);return {id,title:t.title,discarded:t.discarded??null,groupId:t.groupId??null,url:u.origin+u.pathname};}))};});}`);}
 async claim(tabId,{owned=false}={},admissionGuard){
  if(!Number.isSafeInteger(tabId))throw new Error('Numeric tab handle from this session required');
  const i=await this.info();if(tabId===i.welcomeId||!i.tabIds.includes(tabId))throw new Error('Tab outside this connection');
  admissionGuard?.();
  const existing=this.leases.get(tabId);
  if(existing?.owned===true&&existing.creationId&&existing.connectionDocument===i.connectionDocument)return existing;
  const lease={tabId,owned,...(owned?{ownershipBasis:'caller-asserted'}:{}),connectionDocument:i.connectionDocument,claimedAt:now(),claimGeneration:randomUUID()};
  this.leases.set(tabId,lease);return lease;
 }
 #persistedLeases=new Map();
 async verifyOriginalWatchClaim(guard){
  guard.check();
  if(this.#persistedLeases.has(guard.lease.tabId)){
   const current=(await this.#readLeaseFile()).get(guard.lease.tabId);
   if(current?.claimGeneration!==guard.generation||current?.connectionDocument!==guard.connection)
    throw Object.assign(Error('Persisted watch claim changed in another client'),{code:'STALE_WATCH_HANDLE',dispatch:'not-attempted',effectUnknown:false});
  }
  guard.check();
 }
 async #readLeaseFile(){
  try{return new Map((await readBoundedJSON(path.join(this.dir,'claims.json'))).map(lease=>[lease.tabId,lease]));}
  catch(e){if(e.code==='ENOENT')return new Map();throw e;}
 }
 async loadPersistedLeases(){
  const records=await this.#readLeaseFile();
  this.leases=new Map(records);
  this.#persistedLeases=new Map([...records].map(([id,lease])=>[id,JSON.stringify(lease)]));
 }
 async persistLeases(requiredTab){
  const before=this.#persistedLeases;
  const local=new Map([...this.leases].map(([id,lease])=>[id,JSON.stringify(lease)]));
  const changes=[...new Set([...before.keys(),...local.keys()])]
   .filter(id=>before.get(id)!==local.get(id));
  if(!changes.length&&requiredTab===undefined)return;
  const flight=await acquireSessionFlight(this.dir,'claims');
  try{
   const records=await this.#readLeaseFile();
   if(requiredTab!==undefined&&!changes.includes(requiredTab)&&
      (!local.has(requiredTab)||JSON.stringify(records.get(requiredTab))!==local.get(requiredTab))){
    throw Object.assign(Error('Persisted claim changed in another client; inspect the same session before retry'),{code:'CLAIM_PERSIST_CONFLICT',tabId:requiredTab});
   }
   if(!changes.length)return;
   for(const id of changes){
    const current=records.has(id)?JSON.stringify(records.get(id)):undefined;
    const wanted=local.get(id);
    if(current===wanted)continue;
    if(current!==before.get(id))throw Object.assign(Error('Persisted claim changed in another client; inspect the same session before retry'),{code:'CLAIM_PERSIST_CONFLICT',tabId:id});
    if(wanted===undefined)records.delete(id);else records.set(id,JSON.parse(wanted));
   }
   const temp=path.join(this.dir,'claims-'+randomUUID()+'.tmp');
   try{
    await writeFile(temp,JSON.stringify([...records.values()]),{flag:'wx',mode:0o600});
    await atomicReplace(temp,path.join(this.dir,'claims.json'));
    this.#persistedLeases=local;
   }finally{await unlink(temp).catch(()=>{});}
  }finally{await flight.release().catch(e=>this.warn('Claims single-flight cleanup failed: '+e.code));}
 }
 async #retireClaims(document,{detach=false}={}){
  const flight=await acquireSessionFlight(this.dir,'claims');
  try{
   const records=await this.#readLeaseFile();
   if(!document&&detach){
    if(records.size||this.leases.size)throw Error('Claim connection unverified');
    return {state:'unchanged',retired:0};
   }
   const matches=lease=>detach?lease.connectionDocument===document:lease.connectionDocument!==document;
   const retired=[...records].filter(([,lease])=>matches(lease));
   if(retired.length){
    const data=JSON.stringify(retired.map(([,lease])=>lease));
    const history=path.join(this.dir,'claims-archived');
    await mkdir(history,{recursive:true,mode:0o700});
    const file=path.join(history,hash(data)+'.json'),tmp=file+'.'+randomUUID()+'.tmp';
    try{
     await writeFile(tmp,data,{flag:'wx',mode:0o600});
     try{await link(tmp,file);}catch(e){
      if(e.code!=='EEXIST'||JSON.stringify(await readBoundedJSON(file,{maxBytes:16777216}))!==data)throw e;
     }
    }finally{await unlink(tmp).catch(()=>{});}
    for(const [tabId] of retired)records.delete(tabId);
    const temp=path.join(this.dir,'claims-'+randomUUID()+'.tmp');
    try{
     await writeFile(temp,JSON.stringify([...records.values()]),{flag:'wx',mode:0o600});
     await atomicReplace(temp,path.join(this.dir,'claims.json'));
    }finally{await unlink(temp).catch(()=>{});}
   }
   for(const [id,lease] of this.leases)if(matches(lease))this.leases.delete(id);
   for(const [id,lease] of this.#persistedLeases)if(matches(JSON.parse(lease)))this.#persistedLeases.delete(id);
   return {state:retired.length?'archived':'unchanged',retired:retired.length,remaining:records.size};
  }finally{await flight.release().catch(e=>this.warn('Claims single-flight cleanup failed: '+e.code));}
 }
 async open(url,{id=randomUUID(),timeoutMs=30000,background=false,waitUntil='load'}={}){
  const openedAt=performance.now();
  const u=new URL(url);if(!['http:','https:','about:'].includes(u.protocol)||u.username||u.password)throw new Error('Unsupported tab URL');
  if(typeof background!=='boolean'||!idOK(id)||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>300000||!['commit','domcontentloaded','load'].includes(waitUntil))throw new Error('Invalid open operation/budget');
  await this.ensureSessionOrigin?.();
  const flight=await acquireSessionFlight(this.dir,'tab-lifecycle');
  let finishNavigation;
  try {
  const before=await this.info();
  const receiptPath=path.join(this.dir,'open-'+id+'.json'),lastOpen=path.join(this.dir,'last-open.json');
  const prepared={id,connectionDocument:before.connectionDocument,state:'prepared',urlHash:hash(u.href)};
  await mkdir(this.dir,{recursive:true,mode:0o700});
  try{await persistOpenReceipt(receiptPath,prepared,{reserve:true});}
  catch(e){if(e.code==='EEXIST')throw Object.assign(Error('Creation already has a local receipt; reconcile its original navigation.'),{code:'OPEN_RECONCILE_REQUIRED',creationId:id,dispatch:'not-attempted',creationDispatch:'not-attempted',navigationDispatch:'not-attempted',effectUnknown:false});throw e;}
  let created,creationError;
  try{created=await this.bridgeCall('tab.create',{creationId:id,background,expectedConnectionDocument:before.connectionDocument});}catch(e){if(['not-attempted','not-dispatched'].includes(e.dispatch)||['CREATION_LIMIT','ENROLLMENT_UNAVAILABLE','PROVIDER_CAPABILITY_UNAVAILABLE'].includes(e.code)){e.dispatch='not-attempted';e.effectUnknown=false;e.creationId=id;e.creationDispatch='not-attempted';e.navigationDispatch='not-attempted';await persistOpenReceipt(receiptPath,{...prepared,state:'not-dispatched',creationDispatch:'not-attempted',navigationDispatch:'not-attempted'}).catch(()=>{});throw e;}creationError=e;try{created=await this.bridgeCall('tab.creation',{creationId:id,expectedConnectionDocument:before.connectionDocument});}catch{}}
  if(!Number.isSafeInteger(created?.tabId)){const e=new Error('Created-tab identity unknown; no automatic create retry.');e.code='CREATED_IDENTITY_UNKNOWN';e.creationId=id;e.creationDispatch='attempted-effect-unknown';e.navigationDispatch='not-attempted';e.effectUnknown=true;e.cause=creationError;throw e;}
  if(created.reused&&!creationError)throw Object.assign(Error('Creation already exists; reconcile its original navigation and lease.'),{code:'OPEN_RECONCILE_REQUIRED',tabId:created.tabId,creationId:id,creationState:created.state,creationDispatch:'command-completed',navigationDispatch:'not-attempted',navigation:'prior-effect-unknown',currentDispatch:'none'});
  const lease={tabId:created.tabId,owned:true,creationId:id,connectionDocument:before.connectionDocument,claimedAt:now(),claimGeneration:randomUUID(),enrolled:created.state==='enrolled',...(created.tabWitness?{tabWitness:created.tabWitness}:{})};this.leases.set(lease.tabId,lease);let leasePersistence='failed';
  try{await this.persistLeases();leasePersistence='saved';const enrolled={...prepared,tabId:lease.tabId,state:created.state,
    ...(lease.tabWitness?.state==='paired'&&Number.isSafeInteger(lease.tabWitness.nativeTabId)?{pairedNativeTabId:lease.tabWitness.nativeTabId}:{})};await persistOpenReceipt(receiptPath,enrolled);await persistOpenReceipt(lastOpen,enrolled).catch(()=>this.warn('Last-open hint unavailable; per-creation evidence was saved.'));}
  catch(cause){
   lease.navigationNotAttempted=true;
   if(leasePersistence==='saved')await this.persistLeases(lease.tabId).catch(()=>this.warn?.('Navigation barrier was retained in this client only.'));
   const evidence={...prepared,tabId:lease.tabId,state:'ownership-persistence-failed',creationDispatch:'command-completed',navigationDispatch:'not-attempted'};
   await persistOpenReceipt(receiptPath,evidence).catch(()=>this.warn?.('Creation receipt remains prepared. Reconcile this exact creation on the original connection.'));
   throw Object.assign(Error('Tab created; navigation was not sent. Stop dependent reads and reconcile the original creation before retrying.'),{
    code:'OPEN_PERSIST_FAILED',tabId:lease.tabId,creationId:id,lease,navigation:'not-dispatched',dispatch:'command-completed',
    creationDispatch:evidence.creationDispatch,navigationDispatch:evidence.navigationDispatch,effectUnknown:false,creationState:created.state,leasePersistence,cause});
  }
  if(creationError)throw Object.assign(Error('The original creation was found. Inspect the retained tab before continuing.'),{code:'OPEN_RECONCILE_REQUIRED',tabId:lease.tabId,creationId:id,lease,creationState:created.state,creationDispatch:'command-completed',navigationDispatch:'not-attempted',navigation:'not-dispatched',dispatch:'command-completed',effectUnknown:false,leasePersistence});
  if(!lease.enrolled)throw Object.assign(Error('Own tab created but enrollment unavailable; exact ownership retained.'),{code:'CREATED_NOT_ENROLLED',tabId:lease.tabId,creationId:id,lease,creationDispatch:'command-completed',navigationDispatch:'not-attempted',navigation:'not-dispatched',currentDispatch:'none'});
  const guard=originalClaimGuard083(this,lease.tabId,{requireOwned:true});
  const originalLease={...lease};
  const startedAtUTC=now(),navigationAt=performance.now();let navResult,navigationStarted=false;
  const timings=()=>({navigationTimeoutMs:timeoutMs,providerExecutionTimeoutMs:timeoutMs+3000,
   setupMs:Math.round(navigationAt-openedAt),navigationAndReceiptMs:Math.round(performance.now()-navigationAt),
   totalUntilReceiptMs:Math.round(performance.now()-openedAt),meaning:'Local elapsed time through receipt handling. The navigation timeout governs goto only.'});
   try{const navigationCode=await this.targetCode(lease.tabId,`return await (${openResponse072.toString()})(target,${scriptValue(url,json)},${scriptValue({timeout:timeoutMs,waitUntil},json)});`);guard.check();navigationStarted=true;navResult=await this.run(navigationCode,{timeoutMs:timeoutMs+3000,admissionGuard:guard.check});
   if(navResult?.navigated===false&&(navResult.targetAccess==='provider-page-lost'||navResult.mainResponse?.source==='same-page-navigation-event'||
     navResult.downloadCandidate===true||navResult.transfer?.correlation==='request-url-match')){
    const code=typeof navResult.navigationErrorCode==='string'&&/^ERR_[A-Z0-9_]{1,100}$/.test(navResult.navigationErrorCode)?navResult.navigationErrorCode:null;
    throw Object.assign(Error(code??'Navigation command returned an error'),{commandObservation:{kind:'command-observation072',resultEnvelopeReceived:true,commandErrorObserved:true,
     navigationOperation:'goto',navigationErrorCode:code,cancellationUnknown:true,downloadCandidate:navResult.downloadCandidate===true,
     providerSignal:navResult.downloadCandidate?'download-candidate':navResult.targetAccess==='provider-page-lost'?'provider-closed':'navigation-error'}});
   }
   if(navResult?.navigated!==true)throw Error('Navigation command result unavailable.');
  }
  catch(cause){
   const refused=!navigationStarted||['not-attempted','not-dispatched'].includes(cause.dispatch)&&cause.effectUnknown!==true;
   noteAttempt(lease,cause,'opening');
   const receipt=makeNavigationReceipt072({session:guard.session,lease:originalLease,requestedUrl:url,startedAtUTC,error:cause,notDispatched:refused,
    result:!refused&&navResult?.navigated===false?navResult:null});
   const saved=await saveNavigationReceipt072(this,receipt);
   const download=refused?null:downloadHandoff072(receipt,receipt);
   const summary=refused?'Navigation was not dispatched; owned tab remains. ':receipt.response?.contentType==='application/pdf'?
    'The original navigation observed a PDF response. Verify the original document with a permitted PDF reader; the Chrome viewer Page may be unavailable. ':
    download?
    'Browser reported a download start. File completion is unobserved; owned tab lease retained. ':
    'Navigation failed or its effect is unknown; own tab lease retained. ';
   const e=new Error(summary+redactError(cause.message,this.env.PLAYWRIGHT_MCP_EXTENSION_TOKEN));
   Object.assign(e,{code:refused?'OPEN_NAVIGATION_NOT_DISPATCHED':'OPEN_NAVIGATION_UNCERTAIN',tabId:lease.tabId,lease,
    creationDispatch:'command-completed',navigationDispatch:refused?'not-attempted':'attempted-effect-unknown',
    navigation:refused?'not-dispatched':'failed-or-unknown',effectUnknown:!refused,commandObservation:cause.commandObservation,
    ...(['TRANSPORT_PREPARATION_FAILED','TRANSPORT_START_FAILED'].includes(cause.code)?{diagnostic:cause.diagnostic}:{}),
    navigationReceipt:receipt,navigationReceiptPersistence:saved,navigationTiming:timings(),cause});
   e.dispatch=e.navigationDispatch;
   if(download)e.download=download;
   const pdf=pdfHandoff072(receipt,receipt);
   if(pdf)e.documentHandoff=pdf;
   throw e;
  }
  const receipt=makeNavigationReceipt072({session:guard.session,lease:originalLease,requestedUrl:url,startedAtUTC,result:navResult});
  const saved=await saveNavigationReceipt072(this,receipt);
  finishNavigation=()=>{
   try{guard.check();}catch(cause){
    throw Object.assign(Error('Navigation command completed on the original claim. The claim changed before the result could be used for further work.'),
     {code:'OPEN_CLAIM_CHANGED_AFTER_NAVIGATION',tabId:originalLease.tabId,creationId:id,
      dispatch:'command-completed',creationDispatch:'command-completed',navigationDispatch:'command-completed',
      navigation:'completed',effectUnknown:false,navigationReceipt:receipt,navigationReceiptPersistence:saved,cause});
   }
   const nextStep=receipt.response?.contentType==='application/pdf'?{method:'local.inspectBrowserArtifact',
    reason:'The response declared application/pdf. Use kind:pdf for metadata and kind:pdf-text with page and expectedSha256 on the authorized local file. Reading the viewer DOM cannot verify document text.'}:
    receipt.targetAccess==='provider-page-lost'?{method:'browser.navigationStatus072',tabId:originalLease.tabId,options:{includePage:false},
    reason:'The provider lost the original Playwright Page. Inspect the saved attempt before another navigation. Native tab state and task success are unverified.'}:
    receipt.snapshotState==='unavailable'?{method:'browser.readPage',tabId:originalLease.tabId,reason:'Read the current document on the same tab. The navigation command completed but a subsequent document snapshot was unavailable.'}:null;
   const pdf=pdfHandoff072(receipt,receipt);
   const download=downloadHandoff072(receipt,receipt);
   return {...originalLease,navigation:'succeeded',navigationScope:'command',
    ...(download?{download}:{}),
    ...(before.creationCapacity?.remaining<=9?{creationCapacityBeforeOpen:before.creationCapacity,capacityAdvice:'Check remaining capacity with discover before opening more tabs. Closing tabs does not reset the limit.'}:{}),
    targetAccess:receipt.targetAccess??(receipt.snapshotState==='unavailable'?'snapshot-unavailable':'not-rechecked'),
    ...(receipt.targetAccess==='provider-page-lost'?{
     accessRecovery:'Inspect navigationStatus072 without page access. Reconcile ownership and identity before another operation. Never retry by URL alone.',
     resolution:'provider-page-lost',documentReadable:false,nativeTabState:'unverified',groupState:'unverified',automaticReplay:false}:{}),...(nextStep?{nextStep}:{}),...(pdf?{documentHandoff:pdf}:{}),waitUntil,navigationReceipt:receipt,navigationReceiptPersistence:saved,navigationTiming:timings(),taskPostcondition:'not-checked'};
  };
  } finally { await flight.release().catch(e=>this.warn?.('Tab lifecycle single-flight cleanup failed: '+e.code)); }
  return finishNavigation();
 }
 async targetCode(tabId,body,{trustedDocument:requireTrustedDocument=false}={}){
  const lease=this.leases.get(tabId);if(!lease)throw new Error('Explicit claim required');
  requireNavigatedClaim(lease);
  const binding=await this.pageProviderBinding092();
  if(binding){
   if(lease.connectionDocument!==binding)throw Object.assign(Error('Target claim belongs to a different connection'),{code:'CLAIM_CHANGED',dispatch:'not-attempted',effectUnknown:false});
   // Project methods using the legacy native wrapper cannot run on this provider.
   if(/\bwelcome\s*\.\s*evaluate\s*\(/.test(body))throw unavailablePageCapability092('Legacy extension-native operation');
   return extensionPageTarget092(binding,tabId,body,requireTrustedDocument?randomUUID():undefined);
  }
  if(requireTrustedDocument)return chromeEffectTargetCode(tabId,lease,body);
  return `async page=>{${WELCOME}const i=await welcome.evaluate(${INFO});if(i.connectionDocument!==${scriptValue(lease.connectionDocument, json)}||!i.tabIds.includes(${tabId}))throw new Error('Stale or released tab lease');const readNative=()=>welcome.evaluate(async id=>{const r=await chrome.debugger.sendCommand({tabId:id},'Runtime.evaluate',{expression:'JSON.stringify({url:location.href,document:String(performance.timeOrigin)})',returnByValue:true});if(r.exceptionDetails||typeof r.result?.value!=='string')throw new Error('Native document unavailable');return JSON.parse(r.result.value);},${tabId});const native=await readNative();const matches=[];for(const candidate of page.context().pages().filter(p=>p!==welcome&&p.url()===native.url)){try{if(await candidate.evaluate(()=>String(performance.timeOrigin))===native.document)matches.push(candidate);}catch{}}if(matches.length!==1)throw new Error('Ambiguous tab mapping; no action performed');const target=matches[0];const latest=await readNative();if(latest.document!==native.document||latest.url!==native.url)throw new Error('Document changed during target mapping; no action performed');return await (async()=>{${body}
})();}`;

 }
 async effectIdentity(tabId,guard=originalClaimGuard083(this,tabId),{includeObservation=false,timeoutMs}={}){
  try{
   guard.check();
   const body=includeObservation?`const before=await readTrustedTarget();
    const observation=await target.evaluate(()=>({document:String(performance.timeOrigin),url:location.href}));
    const after=await readTrustedTarget();
    if(before.document!==after.document||before.url!==after.url||observation?.url!==after.url||typeof observation.document!=='string')
     throw Error('Page observation changed during identity read');
    return {...after,observation};`:'return await readTrustedTarget();';
   const code=await this.targetCode(tabId,body,{trustedDocument:true});
   guard.check();
   const value=await this.run(code,{admissionGuard:guard.check,sensitiveCode:true,...(timeoutMs===undefined?{}:{timeoutMs})});
   guard.check();
   if(!trustedDocument(value?.document)||typeof value.url!=='string'||!value.url)throw Error('Provider identity unavailable');
   return value;
  }catch(cause){
   if(cause.code==='CLAIM_CHANGED')throw cause;
   throw Object.assign(Error('Provider-owned target document identity unavailable'),{
    code:'EFFECT_DOCUMENT_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false,cause});
  }
 }
 async identity(tabId){
  if(await this.pageProviderBinding092()){
   const guard=originalClaimGuard083(this,tabId);
   const code=await this.targetCode(tabId,'return target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));');
   guard.check();
   const value=await this.run(code,{admissionGuard:guard.check});
   guard.check();
   if(typeof value?.document!=='string'||typeof value?.url!=='string')throw Error('Current target document unavailable');
   return value;
  }
  const r=await this.cdp(tabId,'Runtime.evaluate',{expression:'({url:location.href,document:String(performance.timeOrigin)})',returnByValue:true});if(r.exceptionDetails||typeof r.result?.value?.document!=='string')throw new Error('Current target document unavailable');return r.result.value;}

 async observe(tabId,{mode='compact',source='aria',selector=null,maxItems,previous=null,previousHandle,artifact=null,retainOriginal=false,retention,selection='unique',selectorWaitMs=0}={}){
  if(retainOriginal)validateResultDeliveryPolicy(retention);
  if(typeof retainOriginal!=='boolean')throw Error('retainOriginal must be boolean');
  if(!['aria','dom'].includes(source))throw new Error('Unsupported snapshot source');
  if(selector!==null)requireCodePointText(selector,'selector',4096);
  if(!['unique','first'].includes(selection)||!Number.isSafeInteger(selectorWaitMs)||selectorWaitMs<0||selectorWaitMs>10000)throw Error('Invalid snapshot selection or wait');
  const guard=originalClaimGuard083(this,tabId);
  if(previousHandle!==undefined){
   if(typeof previousHandle!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(previousHandle)||mode!=='diff'||previous!==null)throw Error('Use one session-owned previousHandle only in diff mode');
   previous=retainedObservationValue082(this,previousHandle);
  }
  if(mode==='diff'&&previous&&(previous.coverage?.selection??'unique')!==selection)throw Error('Diff requires the same selection policy');
  if(maxItems!==undefined&&(!Number.isSafeInteger(maxItems)||maxItems<0))throw RangeError('maxItems must be a non-negative safe integer');
  const args=scriptValue({selector,source,limits:observationLimits,selection,selectorWaitMs},json);
  const collected=await runTargetRead(this,tabId,`const input=${args};
   const inspect=${inspectObservationSource.toString()};
   const identify=()=>String(performance.timeOrigin);
   if(input.source==='dom'){
    const before=input.selector&&input.selectorWaitMs?await target.evaluate(identify):null;
    if(before!==null){
     try{
      const observed=await target.waitForFunction(selector=>{
       try{return document.querySelector(selector)!==null;}
       catch(error){if(error.name==='SyntaxError')return 'invalid-selector';throw error;}
      },input.selector,{timeout:input.selectorWaitMs});
      try{if(await observed.jsonValue()==='invalid-selector')return {error:'invalid-selector'};}
      finally{await observed.dispose();}
     }catch(error){if(error.name!=='TimeoutError')throw error;}
    }
    return target.evaluate(({input,before})=>{
     if(before!==null&&before!==String(performance.timeOrigin))return {error:'source_changed'};
     let matches;
     try{matches=input.selector?document.querySelectorAll(input.selector):null;}
     catch(error){if(error.name==='SyntaxError')return {error:'invalid-selector'};throw error;}
     const count=matches?.length??Number(!!document.documentElement);
     if(count>1&&input.selection==='unique')return {error:'ambiguous-match',matches:count};
     const root=matches?matches[0]:document.documentElement;
     return {...(${inspectObservationSource.toString()})(root,input),matches:count};
    },{input,before});
   }
   const initial=await target.evaluate(()=>({document:String(performance.timeOrigin),selector:document.body?'body':':root'}));
   const chosen=input.selector||initial.selector;
   const locator=target.locator(chosen);
   let count;
   try{count=await locator.count();}
   catch(error){if((${playwrightSelectorSyntaxError.toString()})(error.message))return {error:'invalid-selector'};throw error;}
   if(count===0&&input.selectorWaitMs){
    try{await locator.first().waitFor({state:'attached',timeout:input.selectorWaitMs});}
    catch(error){if(error.name!=='TimeoutError')throw error;}
    count=await locator.count();
   }
   if(await target.evaluate(identify)!==initial.document)return {error:'source_changed'};
   if(!count)return {error:'no-match',matches:0};
   if(count>1&&input.selection==='unique')return {error:'ambiguous-match',matches:count};
   const targetLocator=input.selection==='first'?locator.first():locator;
   const readTimeoutMs=1000;
   let phase='source-preflight';
   try{
    const first=await targetLocator.evaluate(inspect,input,{timeout:readTimeoutMs});
    if(first.error)return first;
    phase='aria-snapshot';
    const text=await targetLocator.ariaSnapshot({timeout:readTimeoutMs});
    if(text.length>input.limits.codeUnits)return {error:'code-units'};
    const after=await target.evaluate(identify);
    if(first.document!==initial.document||first.document!==after)return {error:'source_changed'};
    return {document:after,text,matches:count};
   }catch(error){
    if(await target.evaluate(identify)!==initial.document)return {error:'source_changed'};
    if(error.name==='TimeoutError'||/strict mode violation/i.test(error.message)){
     const matches=await locator.count();
     if(await target.evaluate(identify)!==initial.document)return {error:'source_changed'};
     if(matches===0)return {error:'no-match',matches};
     if(matches>1&&input.selection==='unique')return {error:'ambiguous-match',matches};
     if(error.name==='TimeoutError')return {error:'read-timeout',phase,matches,readTimeoutMs};
     return {error:'selection-changed',matches};
    }
    throw error;
   }`,{admissionGuard:guard.check,maxOutputBytes:observationLimits.transportBytes});
  guard.check();
  if(collected?.error==='source_changed')throw Object.assign(Error('Document changed during observation; no snapshot or diff was produced.'),{code:'SOURCE_CHANGED',dispatch:'attempted-result-unusable',effectUnknown:false});
  if(collected?.error==='invalid-selector')throw Object.assign(Error('The snapshot selector has invalid syntax.'),{
   code:'OBSERVATION_INVALID_SELECTOR',dispatch:'attempted-result-unusable',effectUnknown:false,
   diagnostic:{kind:'observation-selector',state:'unavailable',phase:'collection',reason:'invalid-selector',next:'Correct the selector and repeat on the same document.'}});
  if(['nodes','code-units','attributes','time'].includes(collected?.error))throw observationSourceLimit(collected.error);
  if(collected?.error==='read-timeout')throw Object.assign(Error('The ARIA read timed out. The selector still matched during the follow-up check.'),{
   code:'OBSERVATION_READ_TIMEOUT',dispatch:'attempted-result-unusable',effectUnknown:false,
   diagnostic:{kind:'observation-selector',state:'unavailable',phase:collected.phase,reason:'provider-timeout',matches:collected.matches,limit:collected.readTimeoutMs,
    next:'Read the same target again after rendering settles, or use a smaller scope. A matching count alone cannot establish element identity.'}});
  if(['no-match','ambiguous-match','selection-changed'].includes(collected?.error)){
   const reason=collected.error;
   const message={'no-match':'Selector not found','ambiguous-match':'Selector is ambiguous','selection-changed':'Selection changed before it could be read'}[reason];
   throw Object.assign(Error(message),{code:reason==='no-match'?'OBSERVATION_SELECTOR_NOT_FOUND':reason==='ambiguous-match'?'OBSERVATION_SELECTOR_AMBIGUOUS':'OBSERVATION_SELECTOR_CHANGED',dispatch:'attempted-result-unusable',effectUnknown:false,
    diagnostic:{kind:'observation-selector',state:'unavailable',phase:'collection',reason,matches:collected.matches,
     next:reason==='ambiguous-match'?'Use a narrower, independently confirmed selector. Use first-match selection only when current ordering is the intended criterion.':'Check the selected document and use a bounded selectorWaitMs if the element is still loading.'}});
  }
  if(typeof collected?.document!=='string'||typeof collected?.text!=='string')throw new Error('Invalid observation result');
  const lease=guard.lease,documentKey=hash(`${lease.connectionDocument}:${tabId}:${collected.document}`);
  const lines=observationLines(collected.text);
  const sourceIdentity={hash:hash(Buffer.from(collected.text,'utf16le')),encoding:'utf-16le',codeUnits:collected.text.length};
  const snapshot=createSnapshot({documentKey,items:lines,selector,source,sourceComplete:true,mode,previous,maxItems:maxItems??(mode==='compact'?40:Math.max(lines.length,1))});
  const full=retainOriginal||artifact?createSnapshot({documentKey,items:lines,selector,source,sourceComplete:true,mode:'full',maxItems:Math.max(lines.length,1)}):null;
  const contentTrust={...pageContentTrust108(collected.text),representation:source,sample:'acquired-representation-before-output-projection'};
  for(const view of full?[full,snapshot]:[snapshot]){
   view.contentTrust=contentTrust;
   view.sourceIdentity=sourceIdentity;
   view.originalTextChanged=mode==='diff'&&previous?.sourceIdentity?.encoding===sourceIdentity.encoding
    ?previous.sourceIdentity.hash!==sourceIdentity.hash:null;
   view.sourceChangedWithoutItemChanges=view.originalTextChanged===true&&view.changes?.length===0;
   view.coverage.completeWithinSource=view.coverage.sourceComplete===true&&!view.coverage.truncated&&view.mode!=='diff';
   view.coverage.selection=selection;
   view.coverage.matches=Number.isSafeInteger(collected.matches)?collected.matches:null;
   view.coverage.complete=false;view.coverage.wholeDocumentComplete=false;
   view.coverage.basis=source==='aria'?'Accessible representation of selected main-frame region':'Serialized DOM of selected main-frame region';
   view.coverage.omissions=source==='aria'?['inaccessible DOM','closed shadow internals','child-frame contents not separately collected']:['shadow roots','child-frame document contents','runtime JS state'];
  }
  snapshot.cost={collection:'bounded selected representation before item projection',sourceLimits:observationLimits,billedTokens:'unknown'};
  if(retainOriginal||artifact)full.originalText=collected.text;
  if(retainOriginal)snapshot.retainedOriginal=retainObservation082(this,{...full,capturedAt:new Date().toISOString()},retention);
  if(artifact){
   try{snapshot.artifact=await writeSnapshotArtifact(full,path.resolve(artifact));}
   catch(error){
    if(snapshot.retainedOriginal?.retained)releaseObservation082(this,snapshot.retainedOriginal.handle);
    throw error;
   }
  }
  return snapshot;
 }
 async authenticatedFetch(tabId,url,{method='GET',headers={},maxBytes=16*1024*1024,output,timeoutMs=25000}={},selection){
  if(!output)throw new Error('Explicit local output path required; response body is not sent to the model');
  if(!['GET','HEAD'].includes(method)||!Number.isSafeInteger(maxBytes)||maxBytes<0||maxBytes>64*1024*1024)throw new Error('Unsupported fetch method/body bound');
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000)throw new Error('Invalid fetch deadline');
  const requestUrl=new URL(url);if(!['http:','https:'].includes(requestUrl.protocol)||requestUrl.username||requestUrl.password)throw new Error('HTTP(S) URL without embedded credentials required');
  for(const key of Object.keys(headers))if(!['accept','if-none-match','if-modified-since'].includes(key.toLowerCase()))throw new Error('Unsupported explicit header');
  const guard=selection?.guard??originalClaimGuard083(this,tabId);
  const changed=()=>Object.assign(Error('Authorized fetch document or route changed'),{code:'FETCH_SOURCE_CHANGED'});
  let fetchAttempted=false,responseReceived=false;
  try{
  const same=(a,b)=>a.document===b.document&&a.url===b.url;
  const before=await this.effectIdentity(tabId,guard);
  guard.check();
  if(selection&&!same(before,selection.source))throw changed();
  if(new URL(before.url).origin!==requestUrl.origin)throw Object.assign(Error('Authorized browser fetch requires same-origin HTTP(S)'),{code:'FETCH_ORIGIN_MISMATCH'});
  const expected=scriptValue(before,json);
  const saved=await withArtifact(output,async file=>{
  const code=await this.targetCode(tabId,`const source=await readTrustedTarget(),expected=${expected};
   if(source.document!==expected.document||source.url!==expected.url)return {sourceChanged:true};
   return target.evaluate(async opts=>{
   if(location.href!==opts.sourceURL||location.origin!==opts.origin)return {sourceChanged:true};
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),opts.timeoutMs);
   try{
    const r=await fetch(opts.url,{method:opts.method,headers:opts.headers,mode:'same-origin',credentials:'same-origin',redirect:'manual',signal:controller.signal,cache:'no-store'});
    if(r.type==='opaqueredirect')return {redirectBlocked:true};
    const meta={status:r.status,ok:r.ok,contentType:r.headers.get('content-type'),finalURL:r.url,headers:{contentLength:r.headers.get('content-length'),retryAfter:r.headers.get('retry-after'),contentDisposition:r.headers.get('content-disposition')}};
    const chunks=[];let size=0;
    if(r.body){const reader=r.body.getReader();while(true){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>opts.maxBytes){controller.abort();return {...meta,limitExceeded:true,bytes:size};}chunks.push(x.value);}}
    const b=new Uint8Array(size);let offset=0;for(const c of chunks){b.set(c,offset);offset+=c.length;}
    let binary='';for(let n=0;n<b.length;n+=16384)binary+=String.fromCharCode(...b.subarray(n,n+16384));return {...meta,bytes:size,bodyBase64:btoa(binary)};
   }finally{clearTimeout(timer);}
  },${scriptValue({url:requestUrl.href,sourceURL:before.url,origin:requestUrl.origin,method,headers,maxBytes,timeoutMs}, json)});`,{trustedDocument:true});
  guard.check();fetchAttempted=true;const data=await this.run(code,{timeoutMs:timeoutMs+10000,admissionGuard:guard.check,sensitiveCode:true});
  if(data?.sourceChanged===true){fetchAttempted=false;throw changed();}
  responseReceived=true;guard.check();
  if(!same(before,await this.effectIdentity(tabId,guard)))throw changed();
  if(data.redirectBlocked===true)throw Object.assign(Error('Browser fetch stopped at a redirect. Determine the authorized same-origin destination before retrying.'),{code:'FETCH_REDIRECT_BLOCKED',acquisition:{redirect:'observed-not-followed'}});
  if(data.limitExceeded){const e=new Error('Response exceeds explicit maxBytes; no partial success');e.code='RESPONSE_LIMIT';e.acquisition={status:data.status,headers:data.headers,finalURL:data.finalURL,observedBytes:data.bytes};throw e;}
  const bytes=Buffer.from(data.bodyBase64,'base64');if(bytes.length!==data.bytes)throw new Error('Transfer size mismatch');
  await file.writeFile(bytes);
  return {status:data.status,httpOK:data.ok,contentType:data.contentType,finalURL:data.finalURL,headers:data.headers,representation:{type:"browser-fetch decoded response body",wireBytes:false},bytes:bytes.length,sha256:hash(bytes),scope:'browser same-origin fetch; no redirects, no cookie export'};
  });const {output:destination,bytes,sha256,...rest}=saved;return {...rest,artifact:{path:destination,bytes,sha256}};
  }catch(e){
   if(responseReceived){e.dispatch='command-completed';e.effectUnknown=false;e.responseReceived=true;e.artifactPublished=false;}
   else e.dispatch ||= fetchAttempted?'attempted-effect-unknown':'not-dispatched';
   throw e;
  }
 }

 // Internal wrappers may carry an earlier claim guard across local preparation.
 async effect(tabId,{id=randomUUID(),summary,code,diagnostics,validateSyntax=false,sensitiveCode=false,timeoutMs}={},originalGuard,preflightSource,{admissionGuard,checkActionResult}={}){
  const checkAdmission=()=>{guard.check();admissionGuard?.();};
  let guard;try{guard=originalGuard??originalClaimGuard083(this,tabId);checkAdmission();validateOperationSummary(summary);
  if(typeof code!=='string'||!code.trim())throw new Error('Trusted caller code required; never use page-supplied code');
  if(timeoutMs!==undefined&&(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>360000))throw Error('Invalid effect transport timeout');
  if(typeof sensitiveCode!=='boolean')throw Error('sensitiveCode must be boolean');if(typeof validateSyntax!=='boolean')throw Error('validateSyntax must be boolean');if(validateSyntax&&!(await checkRawSyntax({code})).valid)throw Object.assign(Error('Caller JavaScript syntax rejected before dispatch'),{code:'JS_SYNTAX_INVALID',phase:'parse',dispatch:'not-attempted',effectUnknown:false});
  if(diagnostics!==undefined&&(!diagnostics||typeof diagnostics!=='object'||Array.isArray(diagnostics)||Object.keys(diagnostics).some(k=>!['output','maxBytes','includeReason'].includes(k))||(diagnostics.output!==undefined&&(typeof diagnostics.output!=='string'||!path.isAbsolute(diagnostics.output)))||(diagnostics.includeReason!==undefined&&typeof diagnostics.includeReason!=='boolean')||!Number.isSafeInteger(diagnostics.maxBytes??65536)||(diagnostics.maxBytes??65536)<1||(diagnostics.maxBytes??65536)>1048576))throw Error('Invalid effect diagnostics; explicit absolute output and 1..1048576 byte bound');
  }catch(e){e.dispatch='not-attempted';e.effectUnknown=false;e.phase??='effect-preparation';throw e;}
  let op,attempted=false,flight,completion,verification;const lease=guard.lease,dir=path.join(this.dir,'operations');let i;
  try{
   await this.ensureSessionOrigin();
   flight=await acquireSessionFlight(dir,'effect',id);
   guard.check();i=await this.effectIdentity(tabId,guard);guard.check();
   await this.persistLeases(tabId);guard.check();
   const preflightDocument=preflightSource?.effectDocument??(preflightSource?.frameId&&preflightSource?.loaderId?`cdp-frame:${preflightSource.frameId}:${preflightSource.loaderId}`:null);
   if(preflightSource){
    const observed=preflightDocument?null:await this.identity(tabId);
    guard.check();
    if(i.url!==preflightSource.url||(preflightDocument?i.document!==preflightDocument:observed.document!==preflightSource.document||observed.url!==i.url))
     throw Object.assign(Error('Target document changed after preflight'),{code:'ACTION_PREFLIGHT_SOURCE_CHANGED'});
   }
   op=await createOperation(dir,{id,identity:{session:guard.session,browser:guard.connection,tab:String(tabId),document:i.document,...(typeof i.url==='string'?{routeHash:hash(i.url)}:{}),...(guard.generation?{claimGeneration:guard.generation}:{})},summary});guard.check();
   op=await updateOperation(dir,id,{expectedRevision:op.revision,state:'dispatched'});guard.check();
   const sourceReceipt=randomUUID();
   const checkSource=`let source;
    try{source=await readTrustedTarget();}catch{return {sourceRefusal:${scriptValue(sourceReceipt, json)},sourceUnavailable:true};}
    if(source.document!==${scriptValue(i.document, json)}||source.url!==${scriptValue(i.url, json)})return {sourceRefusal:${scriptValue(sourceReceipt, json)}};`;
   const body=await this.targetCode(tabId,`${checkSource}return (${code})(target);`,{trustedDocument:true});guard.check();
   checkAdmission();attempted=true;const result=await this.run(body,{sensitiveCode,admissionGuard:checkAdmission,...(timeoutMs===undefined?{}:{timeoutMs})});
   try{guard.check();}catch(cause){
    throw Object.assign(Error('Claim changed after action dispatch; reconcile the original operation'),{code:'CLAIM_CHANGED_AFTER_DISPATCH',effectUnknown:true,cause});
   }
   if(result?.sourceRefusal===sourceReceipt)throw Object.assign(
    Error(result.sourceUnavailable?'Provider-owned document identity unavailable before action':'Document or route changed before action'),
    {code:result.sourceUnavailable?'EFFECT_DOCUMENT_UNAVAILABLE':'ACTION_PREFLIGHT_SOURCE_CHANGED',dispatch:'not-attempted',effectUnknown:false});
   try{checkActionResult?.(result);}catch(e){
    // Only the trusted result checker may attest completion after a returned action receipt.
    if(e?.stage==='application-verification'&&e.dispatch==='completed'&&e.effectUnknown===false)
     completion={state:'command-completed',applicationVerification:e.applicationVerification,postconditionCheck:e.postconditionCheck};
    throw e;
   }
   if(result?.verified!==true){
    const error=new Error('Caller postcondition was not explicitly verified');
    const detail={state:'unverified',reasonCode:'caller-postcondition-not-verified',observedAt:now(),clock:'host receipt after caller returned; page observation time is caller-defined',operationId:id,source:{tabId,connectionDocument:lease.connectionDocument,dispatchDocument:i.document,returnedDocument:'not-checked'},artifact:{state:'not-requested'}};
    if(diagnostics?.includeReason&&typeof result?.reason==='string')detail.reason=redactError(result.reason,this.env.PLAYWRIGHT_MCP_EXTENSION_TOKEN).slice(0,500);
    if(diagnostics?.output){
     try{const {artifact:ignored,...observation}=detail;const bytes=Buffer.from(stringifyData066({kind:'unverified-effect-observation',...observation,result},{maxBytes:diagnostics.maxBytes??65536,phase:'output'}),'utf8');
      if(bytes.length>(diagnostics.maxBytes??65536))detail.artifact={state:'limit-exceeded',bytes:bytes.length,maxBytes:diagnostics.maxBytes??65536};
      else {await withArtifact(diagnostics.output,async file=>{await writeAll(file,bytes);return {};});detail.artifact={state:'saved',path:diagnostics.output,bytes:bytes.length,sha256:hash(bytes)};}
     }catch(e){if(e?.code==='DATA_LIMIT_EXCEEDED')detail.artifact={state:'limit-exceeded',maxBytes:diagnostics.maxBytes??65536};else detail.artifact={state:'save-failed',path:diagnostics.output,meaning:'No action replay. Exclusive artifact write failed; cleanup was attempted for our own file only. Inspect path before reuse.'};}
    }
    error.effectDiagnostic=detail;throw error;
   }
   const reported=applicationObservation(result);
   verification={state:'observed',basis:'caller-returned-verified',operationId:id,tabId,dispatchDocument:i.document,observedAt:now(),
    dispatch:['not-attempted','not-dispatched'].includes(result.dispatch)?'not-attempted':'command-completed',
    applicationVerification:reported};
   op=await updateOperation(dir,id,{expectedRevision:op.revision,state:'confirmed'});return {operation:op,result,meaning:'Caller function completed; application success requires its explicit postcondition'};
  }catch(e){
   const notAttempted=!attempted||e.dispatch==='not-attempted'||e.dispatch==='not-dispatched';
   // A failed create may refer to somebody else's existing ID. Never transition it.
   if(!op){
    if(e.operationIdConflict)throw Object.assign(Error(`Operation ${id} already exists. Read the original operation before any retry.`),{
     code:'OPERATION_RECONCILE_REQUIRED',operationId:id,dispatch:'not-attempted',effectUnknown:false,phase:'effect-preparation'
    });
    e.dispatch='not-attempted';e.effectUnknown=false;e.phase='effect-preparation';throw e;
   }
   // A journal update can commit before lock cleanup fails. Read before any further transition.
   let observed=null,journalError=null;
   try{observed=await readOperation(dir,id);}catch(readError){journalError=readError;}
   if(observed&&['prepared','dispatched'].includes(observed.state)&&observed.id===op.id&&JSON.stringify(observed.identity)===JSON.stringify(op.identity)&&observed.summary===op.summary&&(observed.revision===op.revision||(!attempted&&op.state==='prepared'&&observed.state==='dispatched'&&observed.revision===op.revision+1))){
    try{observed=await updateOperation(dir,id,{expectedRevision:observed.revision,...(verification?{state:'confirmed'}:completion??{state:notAttempted?'failed':'unknown'})});}catch(updateError){journalError=updateError;try{observed=await readOperation(dir,id);}catch{}}
   }
   const observedOriginal=observed?.id===op.id&&JSON.stringify(observed.identity)===JSON.stringify(op.identity)&&observed.summary===op.summary;
   const confirmed=observedOriginal&&observed.state==='confirmed';
   const err=new Error(`Operation ${id} ${verification?'returned explicit verification before journal completion failed':completion?'command completed':confirmed?'was recorded confirmed, but journal completion failed':notAttempted?'was not dispatched; inspect preparation evidence before reuse':'has unknown effect'}; never auto-replay. ${redactError(e.message,this.env.PLAYWRIGHT_MCP_EXTENSION_TOKEN)}`);
   if(e.targetDiagnostic)err.targetDiagnostic=e.targetDiagnostic;
   if(e.effectDiagnostic)err.effectDiagnostic=e.effectDiagnostic;
   if(e.postconditionCheck)err.postconditionCheck=e.postconditionCheck;
   if(e.resultsObservation)err.resultsObservation=e.resultsObservation;
   if(e.preflight)err.preflight=e.preflight;
   if(e.afterAction&&['ACTION_COMMAND_TIMEOUT','ACTION_POSTCONDITION_NOT_OBSERVED','ACTION_TRANSITION_BASELINE_UNKNOWN'].includes(e.code))
    err.afterAction=e.afterAction;
   if(e.diagnostic)err.diagnostic=e.diagnostic;
    const commandObservation=projectCommandObservation072(e.commandObservation);
    if(commandObservation){err.commandObservation=commandObservation;err.commandSummary=commandSummary(commandObservation);}
   if(e.code)err.code=e.code;
   err.operationId=id;err.tabId=tabId;err.effectUnknown=!completion&&!confirmed&&!notAttempted;err.dispatch=completion?'completed':notAttempted?'not-attempted':confirmed?'command-completed':'attempted-effect-unknown';err.operation=observed;err.phase=completion?'application-verification':confirmed?'journal-commit-or-cleanup':notAttempted?'effect-preparation':'effect-or-journal';
   if(completion){err.stage='application-verification';err.applicationVerification=completion.applicationVerification;}
   if(verification){
    err.code=confirmed?'OPERATION_JOURNAL_CLEANUP_UNCONFIRMED':'OPERATION_JOURNAL_COMMIT_UNCONFIRMED';
    err.phase='journal-commit-or-cleanup';err.dispatch=verification.dispatch;err.effectUnknown=false;err.applicationVerification=verification.applicationVerification;
    err.operationVerification={...verification,journalPersistence:confirmed?'confirmed':'unconfirmed',
     observedJournalState:observedOriginal?observed.state:null,observedJournalRevision:observedOriginal?observed.revision:null};
   }
   if(journalError)err.journalError=redactError(journalError.message,this.env.PLAYWRIGHT_MCP_EXTENSION_TOKEN);
   throw err;
  }finally{if(flight)await flight.release().catch(e=>this.warn('Operation single-flight cleanup failed: '+e.code));}
 }
 async reconcileOperation(id,tabId,checkCode){
  if(typeof checkCode!=='string'||!checkCode.trim())throw Error('Trusted reconciliation code required');const guard=originalClaimGuard083(this,tabId);
  await this.ensureSessionOrigin();
  const dir=path.join(this.dir,'operations'),flight=await acquireSessionFlight(dir,'effect',id);
  try{
  let op=await readOperation(dir,id);
  guard.check();
  if(!['unknown','dispatched'].includes(op.state)||op.identity.session!==this.session||op.identity.tab!==String(tabId))throw new Error('Operation not eligible for reconciliation');
  if(!trustedDocument(op.identity.document)||!op.identity.routeHash)throw Object.assign(
   Error('Operation lacks provider-owned document evidence; explicit independent reconciliation required'),
   {code:'RECONCILIATION_DOCUMENT_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false});
  const lease=guard.lease,current=await this.effectIdentity(tabId,guard);guard.check();
  if(!lease||lease.connectionDocument!==op.identity.browser||current.document!==op.identity.document)throw new Error('Operation belongs to another connection/document; explicit independent reconciliation required');
  if(op.identity.routeHash&&op.identity.routeHash!==hash(current.url))throw Object.assign(Error('Original application route differs; reconcile independently using the operation record.'),{code:'RECONCILIATION_SOURCE_CHANGED',dispatch:'not-attempted'});
  if(op.identity.claimGeneration&&op.identity.claimGeneration!==guard.generation)throw Object.assign(Error('Original claim generation is unavailable; independent reconciliation required.'),{code:'RECONCILIATION_CLAIM_CHANGED',dispatch:'not-attempted'});
  const sourceReceipt=randomUUID();
  const code=await this.targetCode(tabId,`const checkSource=async()=>{
    try{const actual=await readTrustedTarget();return actual.document===${scriptValue(op.identity.document, json)}&&actual.url===${scriptValue(current.url, json)};}catch{return false;}
   };if(!await checkSource())return {sourceRefusal:${scriptValue(sourceReceipt, json)}};
   const result=await (${checkCode})(target);
   if(!await checkSource())return {sourceRefusal:${scriptValue(sourceReceipt, json)}};
   return result;`,{trustedDocument:true});guard.check();
  const result=await this.run(code,{admissionGuard:guard.check,sensitiveCode:true});guard.check();
  const after=await this.effectIdentity(tabId,guard);guard.check();
  if(result?.sourceRefusal===sourceReceipt||after.document!==op.identity.document||after.url!==current.url)throw Object.assign(Error('Operation document changed during reconciliation; original evidence remains unresolved'),{code:'RECONCILIATION_SOURCE_CHANGED'});
  if(!result||!['confirmed','failed','unknown'].includes(result.state))throw new Error('Explicit reconciliation state required');
  if(result.state!=='unknown')op=await updateOperation(dir,id,{expectedRevision:op.revision,state:result.state});
  return {operation:op,result,reconciliationEvidence:op.identity.routeHash&&op.identity.claimGeneration?'original-route-and-claim':'legacy-record-limited'};
  }finally{await flight.release().catch(e=>this.warn('Operation single-flight cleanup failed: '+e.code));}
 }
 async release(tabId,{borrowedOnly=false}={}){
  await this.ensureSessionOrigin?.();
  const flight=await acquireSessionFlight(this.dir,'tab-lifecycle');
  try {
  const guard=originalClaimGuard083(this,tabId);
  if(borrowedOnly&&guard.lease.owned!==false)throw Object.assign(Error('MCP release requires a borrowed claim. Use closeOwned for an owned test tab.'),{code:'RELEASE_BORROWED_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
  const binding=await this.pageProviderBinding092();
  const code=binding?null:await this.targetCode(tabId,`return welcome.evaluate(async ({tabId})=>{const self=await chrome.tabs.getCurrent();const t=await chrome.tabs.get(tabId);if(self.groupId<0||t.groupId!==self.groupId)return {leaseReleased:true,browserDetached:false,requiresSessionDetach:true,closed:false};await chrome.tabs.ungroup(tabId);return {leaseReleased:true,browserDetached:true,closed:false};},{tabId:${tabId}});`);
  guard.check();
  if(binding&&guard.connection!==binding)throw Object.assign(Error('Target claim belongs to a different connection'),{code:'CLAIM_CHANGED',dispatch:'not-attempted',effectUnknown:false});
  const result=binding?await this.pageProviderCall092("release",binding,{tabId},{admissionGuard:guard.check}):await this.run(code,{admissionGuard:guard.check});
  try{guard.check();}catch{
   throw Object.assign(Error('The original release command returned after claim replacement. The replacement lease was preserved; reconcile browser membership.'),{code:'CLAIM_CHANGED_AFTER_RELEASE',dispatch:'command-completed',effectUnknown:true});
  }
  this.leases.delete(tabId);
  try{await this.persistLeases();}
  catch(cause){
   throw Object.assign(Error('Browser release returned, but local lease persistence failed; reconcile session state before retry',{cause}),{
    code:'CLAIM_RELEASE_PERSIST_FAILED',phase:'lease-persistence',dispatch:'command-completed',
    effectUnknown:false,tabId,leasePersistence:'failed',
    release:{leaseReleased:result?.leaseReleased===true,browserDetached:result?.browserDetached===true,
     requiresSessionDetach:result?.requiresSessionDetach===true}
   });
  }
  return result;
  } finally { await flight.release().catch(e=>this.warn?.('Tab lifecycle single-flight cleanup failed: '+e.code)); }
 }
 async closeOwned(tabId,options={}){
  inspectData066(options,{maxBytes:1024,maxNodes:16,maxDepth:3,phase:'input'});if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['verifyAbsent','acknowledgeManualOwnership','closeDialog','controlTabIndex'].includes(k)))throw Error('Invalid owned close options');
  const {verifyAbsent=false,acknowledgeManualOwnership=false,closeDialog,controlTabIndex}=options;
  if(typeof verifyAbsent!=='boolean'||typeof acknowledgeManualOwnership!=='boolean')throw Error('Invalid owned close options');
  if(closeDialog!==undefined&&(!closeDialog||typeof closeDialog!=='object'||Array.isArray(closeDialog)||Object.keys(closeDialog).length!==2||
    !['keep','discard'].includes(closeDialog.decision)||typeof closeDialog.ref!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(closeDialog.ref)))
   throw Object.assign(Error('An exact observed close dialog reference and keep or discard decision are required'),{code:'INVALID_CLOSE_DIALOG_DECISION',dispatch:'not-attempted',effectUnknown:false});
  const lease=this.leases.get(tabId);if(!lease?.owned)throw new Error('Only a task-owned disposable tab can be closed');
  const creationId=lease.creationId,guard=originalClaimGuard083(this,tabId,{requireOwned:true});
  if(verifyAbsent&&!creationId)throw Error('Verified closure requires this connection\'s original creation record');
  if(!creationId&&!acknowledgeManualOwnership)
   throw Object.assign(Error('Owned close requires a recorded creation or explicit trusted-library acknowledgement of manual ownership'),{code:'OWNED_CREATION_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
  const priorClose=creationId&&lease.closeReconciliationPending===true;
  if(closeDialog&&(!priorClose||!await this.pageProviderBinding092()))throw Object.assign(Error('Use the original scoped Page and a recorded pending close to resolve a dialog'),{code:'CLOSE_DIALOG_NOT_CURRENT',dispatch:'not-attempted',effectUnknown:false});
  if(controlTabIndex!==undefined){
   const binding=await this.pageProviderBinding092();
   if(!Number.isSafeInteger(controlTabIndex)||controlTabIndex<0||!creationId||!binding||guard.connection!==binding)
    throw Object.assign(Error('An explicit Playwright CLI control tab index requires the original scoped connection and owned creation'),{code:'INVALID_CLOSE_CONTROL_TAB',dispatch:'not-attempted',effectUnknown:false});
   // Select is separate from the modal-guarded run-code path. It can change
   // focus. The provider still verifies the original Page and dialog ref.
   await this.call(['tab-select',String(controlTabIndex)],{timeoutMs:6500,admissionGuard:guard.check});
  }
  const retainClose=async()=>{
   if(!creationId||priorClose||this.leases.get(tabId)!==lease)return 'unchanged';
   lease.closeReconciliationPending=true;
   try{await this.persistLeases();return 'saved';}catch{return 'failed';}
  };
  let r;
  try{
   if(closeDialog){
    r=await this.bridgeCall('tab.closeCreated',{creationId,tabId,verifyAbsent:true,closeDialog},{timeoutMs:6500,admissionGuard:guard.check});
   }else if(priorClose){
    const observed=await this.bridgeCall('tab.verifyCreatedClosed',{creationId,expectedConnectionDocument:guard.connection});
    const valid=observed?.creationId===creationId&&observed.verification?.tabId===tabId;
    r=valid?{...observed,closed:['absent-observed','page-closure-observed'].includes(observed.verification.state),reconciled:true}:null;
   }else if(creationId){
    r=await this.bridgeCall('tab.closeCreated',{creationId,tabId,...(verifyAbsent?{verifyAbsent:true}:{})});
   }else{
    r=await this.nativeCall('tabs.remove',[tabId],{mode:'promise',acknowledgeImpact:true});
   }
  }catch(e){
   const notDispatched=['not-attempted','not-dispatched'].includes(e.dispatch)||['TARGET_DENIED','INVALID_REQUEST'].includes(e.code);
   const leasePersistence=(!notDispatched||e.code==='CLOSE_RECONCILIATION_REQUIRED')?await retainClose():'unchanged';
   e.ownedCloseReceipt={tabId,creationId:creationId??null,closeRequest:priorClose?'unknown':notDispatched?'not-dispatched':'unknown',verificationState:'unknown',leasePersistence};
   e.effectUnknown??=!notDispatched||!!priorClose;
   throw e;
  }
  r=normalizeClosure(r);
  if(priorClose&&['kept-open','present-after-external-dialog'].includes(r?.closePhase)&&r.retryAllowed===true&&r.creationId===creationId&&r.verification?.tabId===tabId&&r.verification.state==='present'){
   guard.check();delete lease.closeReconciliationPending;
   try{await this.persistLeases();}catch(e){lease.closeReconciliationPending=true;throw e;}
   return closureEvidence070({...r,leasePersistence:'saved'},{tabId,creationId,scoped:true});
  }
  if(closeDialog&&r?.closed===false&&r.verification?.tabId===tabId){
   guard.check();return closureEvidence070({...r,leasePersistence:'retained'},{tabId,creationId,scoped:true});
  }
  if(priorClose&&r?.reconciled&&r.closed===false){
   guard.check();
   return closureEvidence070({...r,leasePersistence:'retained'},{tabId,creationId});
  }
  if(!priorClose&&r?.closed===false&&r.closePhase&&r.verification?.tabId===tabId){
   guard.check();
   const leasePersistence=await retainClose();
   return closureEvidence070({...r,leasePersistence},{tabId,creationId,scoped:true});
  }
  const verificationState=r?.verification?.state;
  if(creationId&&(r?.closed!==true||(r.creationId!==undefined&&r.creationId!==creationId)
    ||(r.verification?.tabId!==undefined&&r.verification.tabId!==tabId))){
   const leasePersistence=await retainClose();
   throw Object.assign(Error('Owned close acknowledgement is missing or does not match the original creation. Inspect it before another close.'),{
    code:'OWNED_CLOSE_RESULT_UNAVAILABLE',dispatch:'attempted-effect-unknown',effectUnknown:true,
    ownedCloseReceipt:{tabId,creationId,closeRequest:'unknown',verificationState:'unknown',leasePersistence}
   });
  }
  const verified=['absent-observed','page-closure-observed'].includes(verificationState);
  const receipt={tabId,creationId:creationId??null,closeRequest:r?.closeRequest??'accepted',verificationState:verificationState??(verifyAbsent?'unknown':'not-requested')};
  try{guard.check();if(lease.creationId!==creationId)throw Error('Original creation changed');}
  catch{throw Object.assign(Error('The original close command returned after the claim changed. Inspect the original creation before any repeat.'),{code:'OWNED_CLOSE_CLAIM_CHANGED',phase:'claim-postcheck',dispatch:'command-completed',effectUnknown:!verified,tabId,ownedCloseReceipt:{...receipt,leasePersistence:'unchanged'}});}
  if(verifyAbsent&&!verified){
   await retainClose();
   return closureEvidence070({...r,verification:r.verification??{state:'unknown'},leasePersistence:'retained'},{tabId,creationId});
  }
  if(r?.tabWitness&&(!lease.tabWitness||lease.tabWitness.nativeTabId!==r.tabWitness.nativeTabId))
   r={...r,tabWitness:{state:'unverified',reason:'binding-mismatch'}};
  const pairedNativeTabId=lease.tabWitness?.state==='paired'?lease.tabWitness.nativeTabId:undefined;
  const outcome=closureEvidence070(r||{closed:true},{tabId,creationId,pairedNativeTabId});
  const witnessConfirmed=r?.tabWitness?.state==='removed'&&!outcome.nativeReconciliationRequired;
  this.leases.delete(tabId);
  try{await this.persistLeases();}
  catch(cause){
   if(!this.leases.has(tabId))this.leases.set(tabId,lease);
   throw Object.assign(Error('Browser close returned, but local lease persistence failed; inspect the original creation before replay',{cause}),{code:'OWNED_CLOSE_PERSIST_FAILED',phase:'lease-persistence',dispatch:'command-completed',effectUnknown:true,tabId,ownedCloseReceipt:{...receipt,leasePersistence:'failed'}});
  }
  if(verified&&idOK(creationId)){
   const file=path.join(this.dir,'open-'+creationId+'.json');
   try{
    const open=await readBoundedJSON(file,{maxBytes:8192,maxNodes:64,maxDepth:4});
    if(open.id===creationId&&open.connectionDocument===lease.connectionDocument&&(open.tabId==null||open.tabId===tabId))
     await persistOpenReceipt(file,{...open,tabId,closureVerification:witnessConfirmed?'absent-observed':verificationState,closureObservedAtUTC:now(),
      ...(witnessConfirmed?{closureBasis:'paired-tab-witness'}:{}),
      ...(outcome.reconciliationReference?{reconciliationReference:outcome.reconciliationReference}:{}),
      ...(r?.closeRequest==='already-closed'?{providerCloseDispatch:'not-dispatched-page-already-closed'}:{}),
      ...(lease.navigationNotAttempted?{state:'closed-verified',verification:verificationState,navigationDispatch:'not-attempted'}:{})});
   }catch{this.warn?.('The closure is verified. Per-creation receipt reconciliation remains available on the original connection.');}
  }
  return outcome;
 }
 async #ownedTabsForDetach(attempt){
  const document=attempt.connectionDocument??attempt.pageBinding;
  const records=await this.#readLeaseFile();
  for(const [id,lease] of this.leases){
   if(lease.connectionDocument!==document||lease.owned!==true)continue;
   const baseline=this.#persistedLeases.get(id);
   if(baseline===undefined)continue;
   const current=records.get(id);
   if(current&&JSON.stringify(current)===baseline)continue;
   if(JSON.stringify(lease)!==baseline)throw Error('Local and persisted claims differ');
   this.leases.delete(id);
   this.#persistedLeases.delete(id);
  }
  for(const [id,lease] of records){
   if(lease.connectionDocument!==document||lease.owned!==true)continue;
   const local=this.leases.get(id);
   const serialized=JSON.stringify(lease);
   if(local&&JSON.stringify(local)!==serialized)throw Error('Local and persisted claims differ');
   if(!local)this.leases.set(id,lease);
   this.#persistedLeases.set(id,serialized);
  }
  return [...this.leases.values()].filter(lease=>lease.owned===true&&lease.connectionDocument===document);
 }
 async #unresolvedCreations(attempt,targets,registered,ownedTabs,rememberNativeUnverified){
  const names=(await readdir(this.dir)).filter(name=>/^open-[A-Za-z0-9_-]{1,96}\.json$/.test(name));
  if(names.length>4096)throw Error('Owned creation inventory exceeds the inspection bound');
  const accounted=new Map(targets.map(lease=>[lease.creationId,lease]));
  const remaining=[];
  const document=attempt.connectionDocument??attempt.pageBinding;
  for(const name of names){
   const creationId=name.slice(5,-5);
   const local=accounted.get(creationId);
   if(local&&!local.navigationNotAttempted)continue;
   const record=await readBoundedJSON(path.join(this.dir,name),{maxBytes:8192,maxNodes:64,maxDepth:4});
   const saved=record?.closureVerification??(record?.state==='closed-verified'?record.verification:null);
   const prior=attempt.pageBinding&&saved==='absent-observed'&&record.closureBasis!=='paired-tab-witness'?'page-closure-observed':saved;
   if(!local&&record?.connectionDocument===document&&record.id===creationId&&Number.isSafeInteger(record.tabId)&&
      ['absent-observed','page-closure-observed'].includes(prior)){
    ownedTabs.priorObservedClosures??={nativeAbsentObserved:0,providerPageClosureOnly:0};
    ownedTabs.priorObservedClosures[prior==='absent-observed'?'nativeAbsentObserved':'providerPageClosureOnly']++;
    if(prior==='page-closure-observed')rememberNativeUnverified(record.tabId,creationId,record.providerCloseDispatch,record.reconciliationReference);
   }
   if(record?.connectionDocument===document&&['prepared','ownership-persistence-failed'].includes(record.state)){
    if(record.id!==creationId)throw Error('Creation receipt identity differs from its filename');
    let reason='creation-effect-unverified';
    if(registered)try{
     if(!await registered())throw Error('registration-changed');
     const expected={creationId,expectedConnectionDocument:document};
     const known=await this.bridgeCall('tab.creation',expected);
     const matches=known?.creationId===creationId&&known.connectionDocument===document&&Number.isSafeInteger(known.tabId)&&known.tabId>=0&&
      (record.tabId==null||record.tabId===known.tabId)&&(!local||known.tabId===local.tabId);
     if(matches&&known.state==='closed'){
      const checked=normalizeClosure(await this.bridgeCall('tab.verifyCreatedClosed',expected),!!attempt.pageBinding),v=checked?.verification;
      if(checked?.creationId===creationId&&v?.tabId===known.tabId&&['absent-observed','page-closure-observed'].includes(v.state)&&await registered()){
       if(local){
        // Keep the existing lease until closeOwned verifies the exact closure and commits its removal.
        local.closeReconciliationPending=true;
        await this.persistLeases(local.tabId);
        continue;
       }
       await persistOpenReceipt(path.join(this.dir,name),{...record,tabId:known.tabId,state:'closed-verified',verification:v.state});
       ownedTabs.observedClosed++;
       if(v.state==='absent-observed')ownedTabs.nativeAbsentObserved++;
       else {ownedTabs.providerPageClosureOnly++;rememberNativeUnverified(known.tabId,creationId);}
       continue;
      }
     }
     if(matches&&!local&&record.state==='ownership-persistence-failed'&&record.tabId===known.tabId&&
        known.state==='enrolled'&&!this.leases.has(known.tabId)&&!(await this.#readLeaseFile()).has(known.tabId)&&await registered()){
      const recovered={tabId:known.tabId,owned:true,creationId,connectionDocument:document,claimedAt:now(),claimGeneration:randomUUID(),enrolled:true,navigationNotAttempted:true};
      this.leases.set(known.tabId,recovered);
      try{await this.persistLeases(known.tabId);}
      catch(error){this.leases.delete(known.tabId);throw error;}
      targets.push(recovered);
      continue;
     }
    }catch{reason='creation-reconciliation-unverified';}
    if(local)continue;
    remaining.push({tabId:record.tabId??null,creationId,reason});
   }
  }
  return remaining;
 }
 async detach({historicalOnly=false}={}){
  const groupCleanup={openGroup:'not-observed',savedGroup:'not-observed',removal:'not-requested',meaning:'Tab closure does not establish Chrome group state. A saved group may remain available after its tabs close.'};
  const incomplete=(reason,daemon='unverified')=>({kind:'connection-recovery077',complete:false,dispatch:'not-attempted',bridgeCleanup:'not-run',welcome:'unverified',daemon,reason,groupCleanup,
   ...(reason==='original-provider-registration-unverified'?{connectionOutcome:'unverified',automaticReplay:false,
    next:'Inspect the original connection page, extension permission and session status before retrying. Missing registration does not establish a refusal or a closed tab. Do not close a page by URL or session name.'}:{}),meaning:'Recover through the original connection or normal Chrome extension controls. No detach was sent by session name.'});
  const historical=attempt=>({kind:'connection-recovery077',complete:attempt.detachment?.complete??false,
   result:{session:this.session,status:'not-attached'},historical:true,daemon:'not-checked',welcome:'unverified',
   groupCleanup,nativeCleanupState:attempt.detachment?.nativeCleanup?.state??'not-observed',
   nativeReconciliationRequired:attempt.detachment?.nativeCleanup?.state==='unverified',
   nativeCleanup:attempt.detachment?.nativeCleanup??null,detachment:attempt.detachment??null,
   meaning:'Previously saved detach evidence only. No current provider or tab status was checked.'});
  let original;
  try{original=await this.#readAttachment();}
  catch{return incomplete('attachment-evidence-unreadable');}
   if(historicalOnly)return original?.state==='disconnected'?historical(original):incomplete('historical-detachment-unavailable');
  if(!original?.registration)return incomplete('original-provider-registration-unverified');
  if(typeof original.tabGroupRequested==='boolean')groupCleanup.creationRequest=original.tabGroupRequested?'grouped':'ungrouped';
  return withAttachRegistryFlight({root:this.root,cwd:this.paths.cwd,env:this.env,session:this.session},async scope=>{
   let attempt;
   try{attempt=await this.#readAttachment({memory:false});}
   catch{return incomplete('attachment-evidence-unreadable');}
   if(!attempt||attempt.registration!==original.registration)return incomplete('attachment-generation-changed');
   if(attempt?.state==='disconnected')return historical(attempt);
   if(attempt?.session!==this.session||!['accepted','ready'].includes(attempt.state)||!(/^[a-f0-9]{64}$/.test(attempt.registration??'')))return incomplete('original-provider-registration-unverified');
   await this.ensureSessionOrigin();
   const flight=await acquireSessionFlight(this.dir,'tab-lifecycle');
   try {
   const lookup=()=>inspectAttachCollision({...scope,registration:true});
   let current=await lookup();
   if(current.state!=='absent'&&current.identity!==attempt.registration)return incomplete('provider-registration-changed');
   this.attachAttempt077=attempt;
   let targets,remaining;
   const ownedTabs={observedClosed:0,nativeAbsentObserved:0,providerPageClosureOnly:0,unresolved:0,groupStatus:'not-observed'};
   const nativeUnverifiedCreations=[];let skippedProviderCloses=0;
   const rememberNativeUnverified=(tabId,creationId,providerCloseDispatch,reference)=>{
    const original=reference?.tabId===tabId&&reference.creationId===creationId&&reference.historical===true;
    const c=original&&reference.childEvents;
    const related=c&&Number.isInteger(c.opened)&&c.opened>0&&c.opened<=64&&Number.isInteger(c.withoutRemoval)&&
     c.withoutRemoval>=0&&c.withoutRemoval<=c.opened&&typeof c.incomplete==='boolean';
    if(providerCloseDispatch==='not-dispatched-page-already-closed')skippedProviderCloses++;
    if(nativeUnverifiedCreations.length<128)nativeUnverifiedCreations.push({tabId,creationId,
     ...(original&&Number.isSafeInteger(reference.pairedNativeTabId)&&reference.pairedNativeTabId>=0?
      {pairedNativeTabId:reference.pairedNativeTabId,historical:true,authority:'none'}:{}),
     ...(related?{childEvents:{opened:c.opened,withoutRemoval:c.withoutRemoval,incomplete:c.incomplete,ownership:'unverified'}}:{}),
     ...(providerCloseDispatch==='not-dispatched-page-already-closed'?{providerCloseDispatch}:{})});
   };
   try{
    targets=await this.#ownedTabsForDetach(attempt);
    remaining=await this.#unresolvedCreations(attempt,targets,async()=>(await lookup()).identity===attempt.registration,ownedTabs,rememberNativeUnverified);
   }
   catch{return incomplete('owned-claims-unverified');}
   for(const lease of targets){
    let reason='original-registration-absent';
    let closeEvidence;
    if(current.identity===attempt.registration){
     reason='manual-ownership';
     if(lease.creationId)try{
      const closed=await this.closeOwned(lease.tabId,{verifyAbsent:true});
      if(['absent-observed','page-closure-observed'].includes(closed?.verification?.state)){
       ownedTabs.observedClosed++;
       if(closed.nativeCleanupState==='absent-observed'&&!closed.nativeReconciliationRequired)ownedTabs.nativeAbsentObserved++;
       else {ownedTabs.providerPageClosureOnly++;rememberNativeUnverified(lease.tabId,lease.creationId,closed.closureEvidence?.providerCloseDispatch,closed.reconciliationReference);}
       current=await lookup();
       continue;
      }
      reason=closed?.verification?.state==='present'?'still-present':'verification-unavailable';
      closeEvidence={phase:closed?.closePhase??'unverified',verification:closed?.verification?.state??'unverified',
       ...(closed?.dialog?.type==='beforeunload'?{dialog:'beforeunload-observed',decision:'preserve-or-close',
       recovery:{tabId:lease.tabId,observeOnly:'closeOwned with verifyAbsent:true',
         ...(closed.dialog.state==='open'&&closed.dialog.ref?{cancelDialog:{action:'closeOwned',tabId:lease.tabId,closeDialog:{ref:closed.dialog.ref,decision:'keep'}}}:{}),
         keepPage:{action:'release',tabId:lease.tabId,preserveOwned:true}}}:{}),
       next:'Observe the original tab and its close status before retrying. If Chrome is showing a leave confirmation, check for unsaved work. Use release with preserveOwned:true to keep the page, then detach.'};
     }catch(e){
      reason=typeof e.code==='string'&&/^[A-Z][A-Z0-9_]{0,95}$/.test(e.code)?e.code:'close-unverified';
      const modal=projectCommandObservation072(e.commandObservation)?.modal;
      if(modal)closeEvidence={phase:'provider-blocked',verification:'unverified',modal,next:modal.next};
     }
    }
    remaining.push({tabId:lease.tabId,creationId:lease.creationId??null,reason,...(closeEvidence?{closeEvidence}:{})});
    current=await lookup();
   }
   ownedTabs.unresolved=remaining.length;
   if(remaining.length)return {...incomplete('owned-tabs-unresolved'),ownedTabs,remaining,
    phases:{ownedTabCleanup:ownedTabs.observedClosed>0?'partially-observed':'unresolved',providerDetach:'not-attempted'},
    meaning:'The original owned claims were retained. Inspect their exact creation receipts before any retry. Chrome group state has not been checked.'};
   if(current.state!=='absent'&&current.identity!==attempt.registration)return {...incomplete('provider-registration-changed'),ownedTabs};
   const cached=this.#bootstrapClosure092;
   const observedBootstrap=cached?.binding===attempt.pageBinding&&cached?.registration===attempt.registration?cached.receipt:null;
   let cleanup=attempt.pageBinding?{bridgeCleanup:'not-applicable-page-provider',welcome:'extension-managed',bootstrap:observedBootstrap??{state:'cleanup-unverified',reason:'original-registration-absent',scope:'Playwright Page'}}:{bridgeCleanup:'original-registration-absent',welcome:'unverified'},result={session:this.session,status:'not-attached'};
   let daemon='original-registration-absent';
   let bootstrapObservation;
   if(current.state!=='absent'){
    const info=attempt.state==='ready'&&!attempt.pageBinding?await this.info().catch(()=>null):null;
    if(attempt.pageBinding){
     let bootstrap=observedBootstrap??{state:attempt.bootstrap??'ownership-unverified'};
     if(!observedBootstrap&&attempt.state==='ready'&&attempt.bootstrap==='owned-initial-blank'){
      const witness=this.command===nativeCommand?await openBootstrapCloseWitness().catch(()=>null):null;
      bootstrapObservation={requestStartedAtUTC:now()};
      try{
       const receipt=await this.pageProviderCall092('cleanupBootstrap',attempt.pageBinding,
        witness?{closeWitness:witness.endpoint}:{},{timeoutMs:6000,...(witness?{sensitiveCode:true}:{})});
       if(receipt?.scope!=='Playwright Page'||!['closed','original-page-already-closed','close-pending',
        'manual-selection','initial-page-unverified','ownership-unverified','preserved-navigated','preserved-source-changed','preserved-adopted'].includes(receipt.state)){
        throw Object.assign(Error('The scoped bootstrap cleanup receipt is unavailable'),{
         code:'BOOTSTRAP_RECEIPT_UNAVAILABLE',dispatch:'attempted-effect-unknown'
        });
       }
       bootstrap=receipt;
       bootstrapObservation.pageReceipt='returned';
      }
      catch(error){
       bootstrap={state:'cleanup-unverified',reason:'cleanup-command-unavailable',scope:'Playwright Page'};
       if(typeof error?.code==='string'&&/^[A-Z][A-Z0-9_]{0,95}$/.test(error.code))bootstrap.cleanupCode=error.code;
       if(['not-attempted','attempted-effect-unknown','command-completed'].includes(error?.dispatch))bootstrap.cleanupDispatch=error.dispatch;
       bootstrapObservation.pageReceipt='unavailable';
       const transport=projectCommandObservation072(error?.commandObservation);
       if(transport)bootstrapObservation.transport={
        resultEnvelopeReceived:transport.resultEnvelopeReceived??null,commandErrorObserved:transport.commandErrorObserved??null,
        exitCode:transport.exitCode,reason:transport.transportReason,
        ...(transport.commandErrorObserved===true&&error.message==='Session closed'?{category:'session-closed-before-reply'}:{})
       };
      }
      finally{
       bootstrapObservation.commandReturnedAtUTC=now();
       try{if(bootstrap.cleanupDispatch==='attempted-effect-unknown')await witness?.waitForReceipt();}
       finally{await witness?.close();}
      }
      // The scoped receipt is evidence even if the CLI failed to send its reply.
      const witnessed=witness?.receipt();
      if(witnessed&&bootstrap.state!=='closed'){
       bootstrap={...witnessed,cleanupCode:bootstrap.cleanupCode,cleanupDispatch:bootstrap.cleanupDispatch};
      }
     }
     cleanup={bridgeCleanup:'not-applicable-page-provider',welcome:'extension-managed',bootstrap};
    }
    else if(info?.connectionDocument&&info.connectionDocument===attempt.connectionDocument)cleanup=await this.#cleanupConnected();
    else cleanup={bridgeCleanup:attempt.state==='ready'?'original-welcome-unverified':'not-run-admission-incomplete',welcome:'unverified'};
    current=await lookup();
    if(bootstrapObservation){
     bootstrapObservation.registrationAfterClose=current.state==='absent'?'absent':current.identity===attempt.registration?'original':'changed';
     bootstrapObservation.registrationObservedAtUTC=now();
     cleanup.bootstrap={...cleanup.bootstrap,observation:bootstrapObservation};
    }
    if(current.state!=='absent'){
     if(current.identity!==attempt.registration)return {...incomplete('provider-registration-changed'),observedCleanup:cleanup};
     result=await this.call(['detach'],{timeoutMs:attempt.state==='ready'?35000:15000});
     if(result?.status!=='detached'&&result?.status!=='not-attached')throw Object.assign(Error('Provider detach acknowledgement is unavailable. Reconcile this registration before replay.'),{code:'DETACH_RESULT_UNAVAILABLE',dispatch:'attempted-effect-unknown',effectUnknown:true});
     daemon='detach-command-returned';
    }
   }
   let claimPersistence={state:'unchanged'},attachmentPersistence={state:'saved'};
   try{claimPersistence=await this.#retireClaims(attempt.connectionDocument??attempt.pageBinding,{detach:true});}catch{claimPersistence={state:'unavailable',meaning:'Original claim evidence may require local reconciliation.'};}
   const bootstrap=cleanup.bootstrap?{state:cleanup.bootstrap.state,scope:'Playwright Page',nativeTabClosure:'unverified'}:null;
   if(bootstrapObservation)bootstrap.observation=bootstrapObservation;
   for(const key of ['reason','cleanupCode','cleanupDispatch','evidence','receiptObservedAtUTC']){
    const value=cleanup.bootstrap?.[key];
    if(typeof value==='string'&&value.length<=96)bootstrap[key]=value;
   }
   const bridgeUnresolved=!['not-applicable-page-provider','completed'].includes(cleanup.bridgeCleanup);
   const welcomeUnresolved=!attempt.pageBinding&&cleanup.welcome?.state!=='not-owned-no-close'&&cleanup.welcome?.verifiedClosed!==true;
   const nativeUnverified=ownedTabs.providerPageClosureOnly+(ownedTabs.priorObservedClosures?.providerPageClosureOnly??0);
   const nativeCleanup={reportedAtUTC:now(),automaticReplay:false,groupState:'unverified',state:nativeUnverified?'unverified':ownedTabs.nativeAbsentObserved||ownedTabs.priorObservedClosures?.nativeAbsentObserved?'observed-for-recorded-closures':'not-observed',
    providerPageClosureWithoutNativeProof:nativeUnverified,skippedProviderCloses,
    ...(nativeUnverified?{creations:nativeUnverifiedCreations.slice(0,16),truncated:nativeUnverified>16,
     ...(nativeUnverified>16?{additionalPages:Array.from({length:Math.ceil(nativeUnverifiedCreations.length/16)-1},(_,i)=>nativeUnverifiedCreations.slice(16*(i+1),16*(i+2))),
      inventoryComplete:nativeUnverified===nativeUnverifiedCreations.length}:{}),
     next:'Resolve the recorded creations in an independent authorized native inventory, or request manual cleanup. A matching title or URL does not identify a tab. For these Page-only receipts, skippedProviderCloses counts missing Pages. Other provider calls do not prove native removal.'}:{}),
    meaning:'The complete flag describes transport detach and provider cleanup. Native tab and group removal have separate evidence.'};
   const detachment={provider:daemon,originalAttachmentReady:attempt.state==='ready',bootstrap,bridgeCleanup:cleanup.bridgeCleanup??null,claimPersistence:claimPersistence.state,ownedTabs,groupCleanup,nativeCleanup,componentCleanup:cleanup.componentCleanup??[],
    complete:!cleanup.componentCleanup?.length&&attempt.state==='ready'&&claimPersistence.state!=='unavailable'&&!bridgeUnresolved&&!welcomeUnresolved&&!['close-pending','cleanup-unverified','initial-page-unverified','ownership-unverified'].includes(bootstrap?.state)};
   try{await this.#recordAttachment({...attempt,state:'disconnected',phase:'transport-detach',detachment});}catch{attachmentPersistence={state:'unavailable'};}
   const closureDecision={state:nativeUnverified?'review-required':!detachment.complete?'detachment-incomplete':'inspect-native-inventory',
    unresolvedNativeTabs:nativeUnverified,group:'unverified',requiresReview:!!nativeUnverified||!detachment.complete,automaticReplay:false,
    summary:nativeUnverified?'Native tab closure unverified for '+nativeUnverified+' recorded Page closures. Inspect the original tabs independently.':
     !detachment.complete?'Detachment incomplete. Inspect the original registration and any outstanding tabs.':
     'Transport detached. Check the native tab and group inventory separately.'};
   return {closureDecision,...(skippedProviderCloses?{skippedProviderCloses,attention:'No close was sent for missing provider Pages. Inspect the original native tabs independently. Do not retry by title or URL.'}:{}),resolution:nativeUnverified?'native-reconciliation-required':'inspect-detachment',sessionDetached:result?.status==='detached'||result?.status==='not-attached',nativeCleanupState:nativeCleanup.state,nativeReconciliationRequired:nativeUnverified>0,
     ...(nativeUnverified?{next:nativeCleanup.next}:{}),...cleanup,result,claimPersistence,attachmentPersistence,ownedTabs,groupCleanup,nativeCleanup,detachment,kind:'connection-recovery077',complete:detachment.complete&&attachmentPersistence.state==='saved',daemon};
   } finally { await flight.release().catch(e=>this.warn('Tab lifecycle single-flight cleanup failed: '+e.code)); }
  });
 }
 async #cleanupConnected(){
  let contentObservations;try{contentObservations=await cleanupReadiness084(this);}catch{contentObservations={state:"cleanup-unknown"};}const peerCaptures=[];for(const tabId of this.leases.keys()){try{peerCaptures.push({tabId,result:await this.closeOwnCaptures074(tabId,{})});}catch(e){peerCaptures.push({tabId,state:"cleanup-unknown",code:typeof e?.code==="string"?e.code:"UNAVAILABLE"});}}
  let peerPageTools;try{peerPageTools=await this.closeOwnCDPTools074();}catch{peerPageTools={state:"cleanup-unknown"};}
  let vitals;try{vitals=await cleanupVitals071(this);}catch{vitals={state:'unknown'};}
  let pageTools;try{pageTools=await cleanupPageTools062(this);}catch{pageTools={state:'unknown'};}
  let directoryUploads;try{directoryUploads=await this.directoryUploadStatus();}catch{directoryUploads={state:'unknown',meaning:'Retained directory copies may require explicit cleanup.'};}
  let actionTrace;try{actionTrace=await this.parityTraceDetachStatus();}catch{actionTrace={state:'unknown'};}
  let testMocks;try{testMocks=await this.closeOwnTestMocks();}catch{testMocks={state:'unknown'};}
  let jobs;try{jobs=await this.closeAllOwnBrowserJobs();}catch{jobs={state:'unknown'};}
  let domWatches;try{domWatches=await this.closeOwnDOMWatches();}catch(e){domWatches={unknown:true,error:redactError(e.message)};}
  let observed;try{observed=await this.observedCall('runtime.close');}catch(e){observed={state:'unknown',code:e?.code??'UNAVAILABLE'};}
  let responses;try{responses=await this.responseCall('runtime.close');}catch{responses={state:'unknown'};}
  let cleanup;try{cleanup=await this.bridgeCall('runtime.close');}catch(e){cleanup={unknown:true,error:redactError(e.message)};}
  let welcome;try{welcome=await scheduleWelcomeCleanup(this);}catch(e){welcome={state:'unverified-no-close',reason:redactError(e.message)};}
  const components={contentObservations,responses,observed,domWatches,jobs,testMocks,actionTrace,directoryUploads,pageTools,peerCaptures,peerPageTools,vitals};
  const componentCleanup=Object.entries(components).filter(([,receipt])=>incompleteCleanupReceipt(receipt)).map(([name])=>name);
  const bridgeCleanup=cleanup?.closed===true?'completed':'unverified';
  // A scheduled legacy Welcome close is not a confirmed tab removal.
  return {cleanup,bridgeCleanup,componentCleanup,contentObservations,responses,observed,domWatches,jobs,testMocks,actionTrace,directoryUploads,pageTools,peerCaptures,peerPageTools,vitals,welcome};
 }
}

// Traverse only receipt fields defined by the cleanup adapters. Browser payloads
// and opaque handles are not cleanup results and can use the same field names.
function incompleteCleanupReceipt(receipt){
 if(!receipt||typeof receipt!=='object')return false;
 if(Array.isArray(receipt))return receipt.some(incompleteCleanupReceipt);
 if(receipt.unknown===true||receipt.complete===false||receipt.closed===false||receipt.truncated===true||
    (receipt.enumeration!==undefined&&receipt.enumeration!=='complete')||receipt.unreadableSlots?.length>0||
    ['unknown','unavailable','failed','partial','busy','cleanup-unknown','no-current-claim','deferred-to-watch-ttl','pending-or-unknown'].includes(receipt.state)||
    ['unknown','unavailable','cleanup-unknown'].includes(receipt.cleanup))return true;
 return ['results','sessions','owners','result','cleanup'].some(key=>incompleteCleanupReceipt(receipt[key]));
}

Object.assign(BrowserAccess.prototype,reconciliationMethods,peer074Methods,opencli073Methods,navigation072Methods,googleChrome071Methods,ownedLifecycle070Methods,fieldDownload069Methods,request069Methods,browserPopup068Methods,browserSource068Methods,valueEnvironment066Methods,browserApplication065Methods,virtualView065Methods,browserAudit064Methods,expansion062Methods,expansionWorkflow062Methods,expansionMedia062Methods,pageTools062Methods,adoption061Methods,workflow061Methods,browserPrint059Methods,browserObservation059Methods,browserCapture058Methods,pageSafety108Methods,browserMechanics058Methods,browserEventHints058Methods,domHazards057Methods,mining057Methods,focusEmulation057Methods,text056Methods,outcome056Methods,reading056Methods,reading053Methods,export053Methods,map053Methods,window051Methods,display051Methods,responsive051Methods,frameSummaryMethods,semanticMethods,batch047Methods,addon046Methods,session046Methods,exportMethods,downloadMethods,responseMethods,inspectionMethods,diagnosticsMethods,extractionMethods,observedMethods,traversalMethods,workflowMethods,subtreeMethods,pipelineMethods,networkScopeMethods,domWatchMethods,jobMethods,domDevMethods,inputDevMethods,debugDevMethods,developerMethods,mediaMethods,richAppMethods,layeredDiagnosticMethods,browserAssetMethods,mediaCollectionMethods,aiBrowserMethods,routineMethods,parityBrowserMethods,browserTestStateMethods);
installDoctorMethods(BrowserAccess);
installDiscoveryMethods(BrowserAccess);
export {ROOT,PW};

installRoutes046Methods(BrowserAccess);

Object.assign(BrowserAccess.prototype,audit078Methods,field079Methods,accessSurface081Methods,observation082Methods,productOfferMethods);

Object.assign(BrowserAccess.prototype,scopedMethods,serviceMethods,collectionMethods,readiness084Methods,temporal084Methods,progressive084Methods);
