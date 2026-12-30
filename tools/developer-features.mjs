import {guideFields} from './guide-resources.mjs';
import {advancedRead086Schemas,inputDiscovery087Schemas} from './reading-input-schemas.mjs';
import {readiness084Schemas,readiness084TabNames,readiness084HandleNames} from './browser-readiness084.mjs';
import {temporal084Schemas} from './browser-temporal084.mjs';
import {progressive084Schemas} from './browser-open084.mjs';
import {lifecycle083Schemas} from './lifecycle083-schema.mjs';
import {observation082Schemas} from './observation082.mjs';
import {productOfferSchema} from './browser-product-offer.mjs';
import {accessSurface081Schemas} from './access-surface081.mjs';
import {field079Schemas,field079MethodNames} from './field079.mjs';
import {audit078Schemas,validateAudit078} from './audit078.mjs';
import {peer074Schemas,peer074TabNames,peer074HandleNames,peer074GlobalNames} from './peer074.mjs';
import {opencli073Schemas,opencli073TabNames,opencli073GlobalNames} from './opencli073.mjs';
import {navigationStatus072Schema} from './browser-navigation072.mjs';
import {googleChrome071Schemas,googleChrome071HandleNames,googleChrome071TabNames} from './googlechrome071.mjs';
import {ownedLifecycle070Schemas} from './owned-lifecycle070.mjs';
import {fieldPrimitive069Schemas,fieldPrimitive069HandleNames,fieldPrimitive069TabNames,validateFieldPrimitive069} from './field-primitives069.mjs';
import {fieldDownload069Schemas} from './browser-field-download069.mjs';
import {request069Schemas} from './browser-request069.mjs';
const feature069Schemas={...fieldPrimitive069Schemas,...fieldDownload069Schemas,...request069Schemas};
import {browserPopup068Schemas} from './browser-popup068.mjs';
import {browserSource068Schemas} from './browser-source068.mjs';
const feature068Schemas={...browserPopup068Schemas,...browserSource068Schemas};
import {valueEnvironment066Schemas} from './browser-value-context066.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {browserApplication065Schemas} from './browser-application065.mjs';
import {virtualView065Schemas} from './browser-virtual065.mjs';
const feature065Schemas={...valueEnvironment066Schemas,...browserApplication065Schemas,...virtualView065Schemas};
import {browserAudit064Schemas} from './browser-audit064.mjs';
import {expansion062Schemas} from './evidence-expansion062.mjs';
import {expansionWorkflow062Schemas} from './workflow-expansion062.mjs';
import {expansionMedia062Schemas} from './media-expansion062.mjs';
import {pageTools062Schemas} from './page-tools062.mjs';
const feature062Schemas={...feature068Schemas,...feature065Schemas,...browserAudit064Schemas,...expansion062Schemas,...expansionWorkflow062Schemas,...expansionMedia062Schemas,...pageTools062Schemas};
import {adoption061Schemas} from './browser-adoption061.mjs';
import {workflow061Schemas} from './workflow-adoption061.mjs';
import {validateIdentity061Options,identity061Schemas} from './identity061-schema.mjs';
const feature061Schemas={...adoption061Schemas,...workflow061Schemas,...identity061Schemas};
import {browserPrint059Schemas} from './browser-print059.mjs';
import {browserObservation059Schemas} from './browser-observation059.mjs';
import {browserMechanics058Schemas} from './browser-mechanics058.mjs';
import {browserCapture058Schemas} from './browser-capture058.mjs';
import {pageSafety108Schemas} from './page-safety108.mjs';
import {browserEventHints058Schemas} from './browser-event-hints058.mjs';
const feature058Schemas={...browserMechanics058Schemas,...browserEventHints058Schemas,...browserCapture058Schemas,...pageSafety108Schemas};
import {domHazards057Schemas} from './dom-hazards057.mjs';
import {mining057Schemas} from './datamining057.mjs';
import {focusEmulation057Schemas} from './focus-emulation057.mjs';
const feature057Schemas={...domHazards057Schemas,...mining057Schemas,...focusEmulation057Schemas};
import {text056Schemas} from './browser-text056.mjs';
import {outcome056Schemas} from './browser-outcome056.mjs';
import {reading056Schemas} from './browser-reading056.mjs';
const feature056Schemas={...text056Schemas,...outcome056Schemas,...reading056Schemas};
import {export053Schemas} from './browser-export053.mjs';
import {map053Schemas} from './browser-map053.mjs';
import {window051Schemas} from './browser-window051.mjs';
import {display051Schemas} from './browser-display051.mjs';
import {responsive051Schemas} from './browser-responsive051.mjs';
import {frameSummarySchemas} from './browser-frame-summary050.mjs';
import {workflowSchemas} from './browser-workflow.mjs';
import {semanticSchemas} from './browser-semantic.mjs';
import {addon046Schemas} from './browser-addons046.mjs';
import {batch047Schemas} from './browser-batch047.mjs';
import {session046Schemas} from './browser-session046.mjs';
import {routes046InputSchema} from './browser-routes046.mjs';
const feature046Schemas={...addon046Schemas,...session046Schemas,diagnoseRoutes:routes046InputSchema};
import {routineSchemas} from './browser-routine.mjs';
import {parityBrowserSchemas,parityBrowserValidate} from './browser-parity-artifacts.mjs';
import {virtualTraversalSchema} from './browser-rich-apps.mjs';
import {collectMediaAssetsSchema124} from './media-contracts124.mjs';
import {browserTestStateSchemas} from './browser-test-state.mjs';
const audit050Schemas={...frameSummarySchemas,...workflowSchemas,...semanticSchemas};
const visual051Schemas={...window051Schemas,...display051Schemas,...responsive051Schemas};
const upload052Schemas={releaseDirectoryUpload:{type:'object',properties:{acknowledge:{const:true}},required:['acknowledge'],additionalProperties:false},directoryUploadStatus:{type:'object',properties:{},additionalProperties:false}};
import {additionalOptions} from './developer-schemas.mjs';
import {serviceSchemas} from './public-services.mjs';
import {scopedSchemas} from './scoped-readers.mjs';
import {collectionSchemas} from './browser-collection.mjs';
import {recoverySchemas} from './tab-recovery.mjs';
const paritySchemas={...scopedSchemas,...serviceSchemas,...recoverySchemas,...collectionSchemas,...inputDiscovery087Schemas,...advancedRead086Schemas,...progressive084Schemas,...temporal084Schemas,...readiness084Schemas,...lifecycle083Schemas,...observation082Schemas,...accessSurface081Schemas,...field079Schemas,...audit078Schemas,...peer074Schemas,...opencli073Schemas,navigationStatus072:navigationStatus072Schema,...googleChrome071Schemas,...ownedLifecycle070Schemas,...feature069Schemas,...feature062Schemas,...feature061Schemas,...browserPrint059Schemas,...browserObservation059Schemas,...feature058Schemas,...feature057Schemas,...feature056Schemas,...export053Schemas,...map053Schemas,...upload052Schemas,...visual051Schemas,...audit050Schemas,actOn:audit078Schemas.actOn,...semanticSchemas,...batch047Schemas,...feature046Schemas,...routineSchemas,...parityBrowserSchemas,...browserTestStateSchemas,traverseVirtualList:virtualTraversalSchema,collectMediaAssets:collectMediaAssetsSchema124};
const tabMethods=['extractSubtree','inspectFrames','controlCandidates','diagnoseAction','extractTargets','representationInfo','captureVisual','cssCascade','targetGraph','pickerInfo','uploadFiles','dropFiles','editorText','composeText','webTools','invokeWebTool','environmentScenario','authDiagnostics','resourceUsage','startCPUProfile','scriptSources','sourceMapInfo','setLogpoint','startBrowserJob','createHandoff','focusInfo'];
const handleMethods=['verifyDownloadArtifact','releaseDirectoryUpload','readTargetReference','actOnTargetReference','restoreEnvironment','stopCPUProfile','readLogpoint','closeLogpoint','readBrowserJob','cancelBrowserJob','closeBrowserJob','verifyBrowserJob','resumeHandoff'];
paritySchemas.readProductOffer=productOfferSchema;
const extendedSchemas=additionalOptions(paritySchemas);
Object.assign(paritySchemas,extendedSchemas);
tabMethods.push('observeRetained082','observeAria','readProductOffer');
tabMethods.push(...field079MethodNames,...Object.keys(accessSurface081Schemas));
tabMethods.push('findScrollContainers078');
tabMethods.push('observeEvidence','explainProgress','qualifyEnvironment','createTaskCapsule');
handleMethods.push('resumeTaskCapsule');
tabMethods.push('mediaInfo','sampleMedia','startMediaObserver','mediaCapabilities','rtcStats','timelineState','timelineChange','openWebAudioGraph','webAudioRealtime','captureMediaFrames','richAppSnapshot','richAppAction','waitRichAppState','traverseVirtualList','layeredDiagnostics','deepDiagnosticBundle','downloadMediaAsset','collectMediaAssets');
handleMethods.push('readMediaObserver','closeMediaObserver','readWebAudioGraph','closeWebAudioGraph','closeAssetReader');
tabMethods.push('openRichAppObserver');handleMethods.push('readRichAppObserver','closeRichAppObserver');
handleMethods.push('reconcileDebugStart','abandonDebugStart');
tabMethods.push('routineAction','claimScopedPopup','closeScopedPopup','fillForm','armDialog','findTargets','armPopups','routineSnapshot','captureParityVisual','auditParityAccessibility','captureParityHeap','startParityActionTrace','testStorage','testClipboard','testStateCapabilities','startTestMock','listTestMocks','removeTestMock');
handleMethods.push('dialogStatus','resolveDialog','closeDialogWatch','popupStatus','claimPopup','closePopupWatch','stopParityActionTrace');
tabMethods.push('loginSurface','addonInventory','addonOperation','addonInterference','sessionAuth','acquireFocusLease','diagnoseRoutes');
tabMethods.push('captureBrowserWindow','setDisplayProfile','testResponsive');
tabMethods.push('comparePrintMedia');
handleMethods.push('releasePrintMedia');
tabMethods.push('inspectPageState','observePageTransition','prepareCapture');
tabMethods.push('inspectCaptureConstraints','inspectPageMechanics','inspectEventInterference','inspectDOMHazards','inspectCSSMedia','checkTargetSyntax','acquireFocusEmulation057','inspectPageSafety');
handleMethods.push('releaseFocusEmulation057','reconcileFocusEmulation057','reconcileMediaDownload');
export const originalHandleRecovery = new Set(['releaseFocusLease','releaseFocusEmulation057','releaseDirectoryUpload']);
tabMethods.push(...Object.keys(scopedSchemas),...Object.keys(serviceSchemas),...Object.keys(recoverySchemas),...Object.keys(collectionSchemas));
tabMethods.push('verifyText','observeFormOutcome','formSummary','inspectSections','readSections','map053State','map053Action','readPage','preflight','actOn','waitForState','semanticAction','batchPreflight','runWorkflow','semanticControls','semanticOptions','semanticResolve','scrollPage','pointerGesture','frameSummary','readFrame050');
handleMethods.push('checkFocusLease','guardedRoutineAction','releaseFocusLease');
// One dispatch/description registry. Method-specific validation stays with its
// implementation, rather than duplicating subtly different option schemas.
tabMethods.push(...peer074TabNames,...opencli073TabNames);handleMethods.push(...peer074HandleNames);
tabMethods.push('navigationStatus072');tabMethods.push(...googleChrome071TabNames);handleMethods.push(...googleChrome071HandleNames);
tabMethods.push(...fieldPrimitive069TabNames,...Object.keys(fieldDownload069Schemas),...Object.keys(request069Schemas));
handleMethods.push(...fieldPrimitive069HandleNames);
tabMethods.push(...Object.keys(feature062Schemas),...Object.keys(feature061Schemas));
tabMethods.push(...readiness084TabNames,...Object.keys(temporal084Schemas));handleMethods.push(...readiness084HandleNames);
const guideOverrides085={claimScopedPopup:'docs/EXTENSION092.md',closeScopedPopup:'docs/EXTENSION092.md',readFrame050:'docs/REPAIRS050.md',captureParityVisual:'docs/CUA_INSPIRED084.md',editorText:'docs/COMMUNITY030_WORKFLOWS.md',uploadFiles:'docs/DIRECTORY_UPLOAD_LIFETIME.md',downloadMediaAsset:'docs/guides/media-diagnostics.md#media-evidence',mediaInfo:'docs/guides/media-diagnostics.md#media-evidence',extractSubtree:'docs/FIELD_ENGINE.md',inspectFrames:'docs/FIELD_ENGINE.md',controlCandidates:'docs/FIELD_ENGINE.md',captureVisual:'docs/COMMUNITY030_WORKFLOWS.md',"authDiagnostics":"docs/COMMUNITY030_WORKFLOWS.md","sampleMedia":"docs/guides/media-diagnostics.md#media-evidence","startMediaObserver":"docs/guides/media-diagnostics.md#media-evidence","readMediaObserver":"docs/guides/media-diagnostics.md#media-evidence","closeMediaObserver":"docs/guides/media-diagnostics.md#media-evidence","captureMediaFrames":"docs/guides/media-diagnostics.md#media-evidence","deepDiagnosticBundle":"docs/DIAGNOSTICS040_NOTES.md","reconcileDebugStart":"docs/CONTROL041_NOTES.md","abandonDebugStart":"docs/CONTROL041_NOTES.md",stopCPUProfile:'docs/COMMUNITY030_WORKFLOWS.md'};
Object.assign(guideOverrides085,{
 listDirectoryUploads:'docs/DIRECTORY_UPLOAD_LIFETIME.md',configureMetrics:'docs/COMMUNITY030_WORKFLOWS.md',
 finishMeasurement:'docs/COMMUNITY030_WORKFLOWS.md',metrics:'docs/COMMUNITY030_WORKFLOWS.md',
 openDiagnostics:'docs/ACCESS_WORKFLOWS.md',closeDiagnostics:'docs/ACCESS_WORKFLOWS.md'
});
guideOverrides085.publicServiceHints='docs/COLLECTIONS.md';
for(const name of Object.keys(scopedSchemas))guideOverrides085[name]='docs/SCOPED_READERS.md';
guideOverrides085.reconcileTab='docs/TAB_RECOVERY.md';
for(const name of Object.keys(collectionSchemas))guideOverrides085[name]='docs/COLLECTIONS.md';
guideOverrides085.readProductOffer='docs/FIELD100.md';
guideOverrides085.auditParityAccessibility='docs/PARITY045_WORKFLOWS.md#accessibility-audit';
export const developerRegistry=Object.freeze(Object.fromEntries([...[...peer074GlobalNames,...opencli073GlobalNames,...Object.keys(progressive084Schemas)].map(name=>[name,'global']),...tabMethods.map(name=>[name,'tab']),...handleMethods.map(name=>[name,'handle']),['readObservation082','global'],['closeAllOwnBrowserJobs','global'],['closeOwnBrowserJobs','global'],['directoryUploadStatus','global'],['displayProfiles','global'],['recoverySummary','global'],['verifyOwnedTabClosure070','global']].map(([name,kind])=>[name,Object.freeze({name,kind,implemented:true,availability:'conditional-on-current-provider-and-target',provider:'playwright-chrome-extension',optionsValidation:'implementation-authoritative',...(paritySchemas[name]?{inputSchema:paritySchemas[name],schemaArgument:['dialogStatus','closeDialogWatch','popupStatus','closePopupWatch','checkFocusLease','releaseFocusLease'].includes(name)?'handle':'options'}:{}),...guideFields((['scriptSources','sourceMapInfo'].includes(name)?'docs/COMMUNITY030_WORKFLOWS.md':guideOverrides085[name])??(progressive084Schemas[name]||readiness084Schemas[name]?'docs/READINESS084.md':temporal084Schemas[name]?'docs/TEMPORAL084.md':lifecycle083Schemas[name]?'docs/LIFECYCLE083.md':observation082Schemas[name]?'docs/guides/observation-evidence.md#scoped-observation':accessSurface081Schemas[name]?'docs/SURFACES081.md':name==='readPage'?'docs/FIELD100.md':field079Schemas[name]?'docs/FIELD079.md':audit078Schemas[name]?'docs/UPDATES078.md':name==='pointerGesture'?'docs/UPDATES075.md':peer074Schemas[name]?'docs/PEER074.md':opencli073Schemas[name]?'docs/OPENCLI073.md':name==='navigationStatus072'?'docs/NAVIGATION072.md':googleChrome071Schemas[name]?'docs/GOOGLECHROME071.md':ownedLifecycle070Schemas[name]||name==='reconcileFocusEmulation057'?'docs/PEER070.md':feature069Schemas[name]?'docs/FIELD069.md':feature068Schemas[name]?'docs/PEER068.md':valueEnvironment066Schemas[name]?'docs/HARDENING066.md':feature065Schemas[name]?'docs/PEER065.md':browserAudit064Schemas[name]?'docs/LIGHTHOUSE064.md':feature062Schemas[name]?'docs/EXPANSION062.md':feature061Schemas[name]?'docs/ADOPTION061.md':browserPrint059Schemas[name]?'docs/guides/capture-and-print.md#print-and-restore':browserObservation059Schemas[name]?'docs/guides/observation-evidence.md#observation':pageSafety108Schemas[name]?'docs/SAFETY108.md':browserCapture058Schemas[name]?'docs/guides/capture-and-print.md#capture-constraints':browserMechanics058Schemas[name]?'docs/MECHANICS058.md':browserEventHints058Schemas[name]?'docs/EVENT_HINTS058.md':domHazards057Schemas[name]?'docs/DOM_HARDENING057.md':feature057Schemas[name]?'docs/DATAMINING057.md':text056Schemas[name]?'docs/TEXT056.md':outcome056Schemas[name]?'docs/OUTCOME056.md':reading056Schemas[name]||name==='formSummary'?'docs/READING056.md':export053Schemas[name]?'docs/REPAIRS053.md':map053Schemas[name]?'docs/MAP053.md':name==='semanticAction'?'docs/CONTROLS053.md':upload052Schemas[name]?'docs/DIRECTORY_UPLOAD_LIFETIME.md':(visual051Schemas[name]||name==='captureParityVisual')?'docs/VISUAL051.md':audit050Schemas[name]?'docs/REPAIRS050.md':batch047Schemas[name]?'docs/BATCH047_WORKFLOWS.md':feature046Schemas[name]?'docs/SERVICE046_WORKFLOWS.md':paritySchemas[name]&&!Object.hasOwn(extendedSchemas,name)?'docs/PARITY045_WORKFLOWS.md':/^(observeEvidence|explainProgress|qualifyEnvironment|createTaskCapsule|resumeTaskCapsule)$/.test(name)?'docs/AI044_WORKFLOWS.md':/media|Audio|rtc|timeline|richApp|RichApp|Virtual|MediaAsset|Diagnostics/.test(name)?'docs/RICH040_WORKFLOWS.md':'docs/COMMUNITY030_WORKFLOWS.md')),qualification:'method/platform/version evidence, not registration',cost:'selected method/options; no automatic expensive fallback'})])));
export const developerMethodNames=Object.freeze(Object.keys(developerRegistry));
export function describeDeveloperMethod(name){if(!Object.hasOwn(developerRegistry,name))throw Error('Unknown developer method');return structuredClone(developerRegistry[name]);}
import {validateReadPageOptions} from './browser-workflow.mjs';
import {checkReadOptions} from './read-contract.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const invalid078=(message,code='INVALID_DEVELOPER_REQUEST')=>Object.assign(Error(message),{code,dispatch:'not-attempted',effectUnknown:false});
export function validateDeveloperRequest(request,tabId){
 inspectData066(request,{phase:'input'});
 if(object(request)&&developerMethodNames.includes(request.method)&&Object.keys(request).some(k=>!['method','options','handle'].includes(k)))
  throw invalid078('Place method arguments in request.options alongside request.method. Inspect the published method schema.');
 if(!object(request)||!developerMethodNames.includes(request.method))throw invalid078('Invalid developer feature request');
 const {method,options={},handle}=request;
 const entry=developerRegistry[method];
 if(!object(options)){
  const issue=schemaFailure082([{keyword:'type',instancePath:'/options',schemaPath:'#/properties/options/type'}],
    {method,schemaId:'browser.'+method,code:'INVALID_DEVELOPER_REQUEST'});
  issue.message='request.options must be an object. Omit it only when the method accepts an empty object.';
  throw issue;
 }
 validateFieldPrimitive069(method,options);
 if(method==='readPage')validateReadPageOptions(options);
 else validateAudit078(method,options);
 validateIdentity061Options(method,options);
 // Validate the declared argument before session/claim lookup. Keep all
 // operation-specific checks, including original handle and source binding.
 if(method==='captureParityVisual')parityBrowserValidate(method,options);
 else if(entry.schemaArgument==='options'&&entry.inputSchema!==audit078Schemas[method])
  checkReadOptions(method,entry.inputSchema,options);
 if(entry.kind==='handle'){
  // Claiming a tab can affect the session. Check the carrier and target
  // before making the claim. The operation must still verify the live handle.
  if(!object(handle)||!Object.hasOwn(handle,'tabId')||!Number.isSafeInteger(handle.tabId)||handle.tabId<0||
     tabId!==undefined&&handle.tabId!==tabId){
   const issue=invalid078('Supply the original request.handle for this tab, including its matching numeric tabId.');
   const reason=!object(handle)?'handle-required':!Object.hasOwn(handle,'tabId')||!Number.isSafeInteger(handle.tabId)||handle.tabId<0?
    'handle-tab-invalid':'handle-tab-mismatch';
   issue.diagnostic={kind:'schema-validation082',state:'rejected',phase:'input',field:'handle',reason,
    next:'Use the last handle returned for this operation and its original tab. Do not construct one from a tab ID.'};
   throw issue;
  }
  if(entry.schemaArgument==='handle'&&Object.keys(options).length)
   throw invalid078('Use the original request.handle and omit options for this operation.');
 }else if(handle!==undefined)throw invalid078('Unexpected handle');
 return {method,options,handle};
}
async function dispatchDeveloperCore066(client,tabId,{method,options,handle},context){
 if(typeof client[method]!=='function')throw invalid078('Developer method not installed');
 if(developerRegistry[method].kind==='global'){if(handle!==undefined)throw invalid078('Unexpected handle');return client[method](options);}
 if(method==='releaseDirectoryUpload'){if(!object(handle)||handle.tabId!==tabId)throw invalid078('Same-target upload handle required');const result=await client[method](handle,options);return ['downloadStatus','waitDownload','closeDownload'].includes(method)?{...result,handle}:result;}
 if(method==='releaseFocusLease'||method==='releaseFocusEmulation057'){if(!Number.isSafeInteger(tabId)||!object(handle)||handle.tabId!==tabId)throw invalid078('Same-target cleanup handle required');return client[method](handle);}
 if(!Number.isSafeInteger(tabId)||tabId<0||!client.leases.has(tabId))throw invalid078('Explicit claimed developer target required');
 if(developerRegistry[method].kind==='handle'){if(!object(handle)||handle.tabId!==tabId)throw invalid078('Same-target handle/reference required');const result=await client[method](handle,options);return ['downloadStatus','waitDownload','closeDownload'].includes(method)?{...result,handle}:result;}
 if(handle!==undefined)throw invalid078('Unexpected handle');
 return ['runWorkflow','captureVisual','captureParityVisual'].includes(method)?client[method](tabId,options,context):client[method](tabId,options);
}
export async function dispatchDeveloperFeature(client,tabId,request,context){
 let validated;
 try{validated=validateDeveloperRequest(request,tabId);}catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
 let result;
 try{result=await dispatchDeveloperCore066(client,tabId,validated,context);}
 catch(error){
  if(error.code==='PROVIDER_CAPABILITY_UNAVAILABLE'){
   const next={extractSubtree:'Use readPage or extract for selected DOM content, or visualSourceBundle079 for image sources. Native DOM and closed shadow data remain unavailable.',
    inspectFrames:'Use frameSummary with includeReadTargets:true, then readFrame050 for an assigned frame. This does not supply CDP frame IDs or native frame diagnostics.',
    focusInfo:'Use preflight on the same control and inspect interactionHints.document for visibility and focus.'}[validated.method];
   if(next){error.message+=' '+next;error.diagnostic={kind:'provider-capability',reason:'unavailable',next};}
  }
  throw error;
 }
 try{inspectData066(result??null,{maxBytes:100663296,maxNodes:1000000,phase:'output'});}catch(e){e.dispatch='attempted-result-unusable';e.effectUnknown=true;throw e;}return result;
}
export const developerMethods={async developerFeature(tabId,request,context){return dispatchDeveloperFeature(this,tabId,request,context);}};
