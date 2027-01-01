import {guideFields} from './guide-resources.mjs';
import {attachMcpSchemaId085,browserMcpInvocation085} from './browser-entry-contract085.mjs';
import {runtimeIdentity083} from './runtime-identity083.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {withinCodePoints} from './utf16-slice.mjs';
import {browserActionForMethod} from './browser-entry-contract085.mjs';
import {peer074Schemas,peer074OfflineSchemas,peer074Families} from './peer074.mjs';
import {opencli073Schemas,opencli073OfflineSchemas,opencli073Families} from './opencli073.mjs';
import {googleChrome071OfflineSchemas} from './googlechrome071.mjs';
import {fieldRecipes069,fieldResultHints069,fieldResultContracts079,scopedFieldRecipes069} from './field-recipes069.mjs';
import {fieldEvidence069Schemas} from './field-evidence069.mjs';
import {lighthouse064Dispatch} from './lighthouse/provider.mjs';
import {expansion062Schemas,expansion062OfflineSchemas} from './evidence-expansion062.mjs';
import {expansionWorkflow062Schemas,expansionWorkflow062OfflineSchemas} from './workflow-expansion062.mjs';
import {expansionMedia062Schemas,expansionMedia062OfflineSchemas} from './media-expansion062.mjs';
import {pageTools062Schemas} from './page-tools062.mjs';
import {BrowserAccess} from './browser-access.mjs';
import {developerRegistry} from './developer-features.mjs';
import {localArtifactDispatch} from './local-dispatch.mjs';
import {describeParityContract} from './parity-contract.mjs';
import {cliHelp,cliCommandSyntax} from './cli/help.mjs';
import {scopedTargetDiscovery100} from './scoped-control-capability100.mjs';

// Navigation metadata, not a second dispatcher or a claim of runtime support.
const families={
 read:{purpose:'Read, extract and compare selected content',guide:'docs/MINING_WORKFLOWS.md',small:['browser.readPage','browser.extract','browser.readBatch'],expanded:['browser.observe','browser.extractSubtree','browser.captureDOM'],boundary:'Compact observe can acquire the full representation before trimming. Prefer source-bounded extract for small output; full is still selected-source coverage.'},
 interact:{purpose:'Targets, input, forms, dialogs and foreground',guide:'docs/PARITY045_WORKFLOWS.md',small:['browser.preflight','browser.actOn','browser.controlCandidates'],expanded:['browser.fillForm','browser.guardedRoutineAction','browser.uploadFiles'],boundary:'Actions change state; focus checks and command completion do not make a server transaction atomic.'},
 workflow:{purpose:'Batches, progress, recovery and evidence',guide:'docs/BATCH047_WORKFLOWS.md',small:['browser.batchPreflight','browser.runWorkflow','parity.batchStatus'],expanded:['parity.batchInvalidate','parity.batchReconcile','browser.createTaskCapsule'],boundary:'Compact state versus full local evidence; unresolved effects need reconciliation, never blind replay.'},
 network:{purpose:'Network summaries, traces and passive routes',guide:'docs/NETWORK_SCOPE.md',small:['browser.networkSummary','browser.discoverRoutes','browser.diagnoseRoutes'],expanded:['browser.openNetworkTrace','browser.readNetworkTrace','browser.networkDetails'],boundary:'HIGH COST / SENSITIVE: full traces may contain URLs, headers and bodies; explicit capture scope and acknowledgement remain required.'},
 assets:{purpose:'Downloads, resources, archives and media files',guide:'docs/ACCESS_WORKFLOWS.md',small:['browser.loadedResources','browser.downloadStatus','browser.readResponses','local.inspectAssetManifestFile'],expanded:['browser.exportObservedResponse','browser.downloadMediaAsset','browser.collectMediaAssets','browser.retrieveResource','local.inspectPortableMedia','cli.asset'],boundary:'retrieveResource makes an explicit same-origin GET in an isolated Chrome context and refuses redirects. Verify downloaded files independently of browser download completion.'},
 media:{purpose:'Audio/video, GIS, 3D and rich application models',guide:'docs/RICH040_WORKFLOWS.md',small:['browser.mediaInfo','browser.mediaCapabilities','browser.richAppSnapshot'],expanded:['browser.sampleMedia','browser.captureMediaFrames','browser.openRichAppObserver'],boundary:'Richer sampling/collection can be expensive. Loaded models and reported codec support do not prove complete server data or physical output.'},
 diagnostics:{purpose:'Browser, runtime, environment and debugging',guide:'docs/DIAGNOSTICS_AND_DISCOVERY.md',small:['browser.doctor','browser.pageHealth','browser.performanceSnapshot'],expanded:['browser.layeredDiagnostics','browser.deepDiagnosticBundle','browser.startCPUProfile','browser.captureParityHeap'],boundary:'HIGH COST / POSSIBLE SHARED SCOPE: profiling, heap and full diagnostics require supported providers and explicit scope; metadata is not runtime proof.'},
 addons:{purpose:'Extensions, sign-in and interference',guide:'docs/SERVICE046_WORKFLOWS.md',small:['browser.addonInventory','browser.loginSurface','browser.sessionAuth'],expanded:['browser.addonInterference','browser.addonOperation'],boundary:'Inventory can be self-only; authentication UI is a hint. Add-on changes require actual management permissions and normal confirmation.'},
 local:{purpose:'Local artifacts, validation and comparisons',guide:'docs/PARITY045_WORKFLOWS.md',small:['local.validateExtracted','local.compareVisual'],expanded:['local.writeRunManifest','local.openLocalTraceViewer','local.closeLocalTraceViewer'],boundary:'Offline analysis is not browser observation. Check the exact contract for file writes, tool launches or temporary loopback listeners.'},
 gateway:{purpose:'Session lifecycle and advanced native/CDP/library access',guide:'docs/ACCESS_WORKFLOWS.md',small:['browser.info','browser.capabilities','browser.nativeDescribe'],expanded:['browser.nativeCall','browser.cdp','browser.evaluateIsolated'],boundary:'ADVANCED: no universal read-only guarantee. Native permissions, CDP limits and trusted-caller code gates still apply; library routes are not automatically MCP tools.'}
};
const adoption061Browser=new Set(['readCompactBundle','startupStatus','auditPages','resolveMappedLogpoint','setMappedLogpoint','runSiteAdapter','saveValidatedPlan','runValidatedPlan','processAcquisitionQueue']);
const googleChrome071Families={summarizePerformanceBaseline071:'diagnostics',analyzeOffline071:'network',diagnoseExtensionLifecycle071:'addons'};
const lighthouse064Local=new Set(Object.keys(lighthouse064Dispatch));
const matchingCliCommands = {
 reader:'reader', extract:'extract', discoverRepresentations:'discover', readBatch:'batch',
 authenticatedFetch:'fetch', retrieveResource:'resource', streamResponse:'response',
 loadedResources:'resources', searchLoadedResource:'resource-search', exportLoadedResource:'loaded-resource',
 captureDOM:'capture', captureArchive:'capture', capturePDF:'capture', exportBlob:'blob',
 attach:'attach', open:'open', closeOwned:'close', discover:'tabs', detach:'detach',
 doctor:'doctor', pageHealth:'work', performanceSnapshot:'performance', observe:'observe',
 release:'release', effect:'act', reconcileOperation:'reconcile',
 runSourceRecipe:'recipe',
 nativeDescribe:'native', nativeCall:'native', cdp:'cdp', capabilities:'capabilities',
};
const lighthouse064Active=new Set(['runLighthouseFlow','collectLighthouseArtifacts']);
const activeDiagnostic061=new Set(['runLighthouseAudit','captureProviderHeap',...lighthouse064Active]);
const diagnostic061Local=new Set(['analyzePerformanceTrace','analyzeHeapSnapshot',...activeDiagnostic061]);
const adoption061Local=new Set(['browserQuickStart','compareSiteAudits','saveSiteAdapter','loadSiteAdapter','listSiteAdapters','exportWorkflow061','bindWorkflow061','compareWorkflow061','resolveQueue061','readQueue061','analyzePerformanceTrace','analyzeHeapSnapshot','runLighthouseAudit','captureProviderHeap']);
const expansion062Browser=new Set([...Object.keys(expansion062Schemas),...Object.keys(expansionWorkflow062Schemas),...Object.keys(expansionMedia062Schemas),...Object.keys(pageTools062Schemas)]);
const expansion062Local=new Set([...Object.keys(expansion062OfflineSchemas),...Object.keys(expansionWorkflow062OfflineSchemas),...Object.keys(expansionMedia062OfflineSchemas)]);
const expansion062Family=name=>/Asset|Bundle/.test(name)?'assets':/Spatial|spatial/.test(name)?'media':/pageTool|PageTool|observeAfter/.test(name)?'interact':/discoverCapabilities|Search|Snippets|Lens|Views/.test(name)?'read':'workflow';
const classify=name=>name==='inspectAccessSurface081'||name==='reconcileTab'?'diagnostics':name==='observeElement079'?'diagnostics':name==='visualSourceBundle079'?'read':name==='findScrollContainers078'?'interact':name==='pointerGesture'?'interact':peer074Families[name]??opencli073Families[name]??(['startVitals071','readVitals071','closeVitals071','probeCompute071','probeComputeAdapters071','navigationStatus072'].includes(name)?'diagnostics':name==='offlineSnapshot071'?'network':name==='verifyOwnedTabClosure070'?'workflow':expansion062Browser.has(name)?expansion062Family(name): /^(readCompactBundle|runSiteAdapter)$/.test(name)?'read':/^(saveValidatedPlan|runValidatedPlan|processAcquisitionQueue)$/.test(name)?'workflow':/^(startupStatus|auditPages|resolveMappedLogpoint|setMappedLogpoint)$/.test(name)?'diagnostics':  /^(inspectPageSafety|inspectPageMechanics|inspectCaptureConstraints|inspectEventInterference|inspectPageState|observePageTransition|prepareCapture|comparePrintMedia|releasePrintMedia)$/.test(name)?'diagnostics'
 :/Readiness|ContentObservation|^observeContent$|^continueContent$|^openProgressive$|^delayedRead$|^timedObservations$|^runTimedCommands$|batch|workflow|handoff|capsule|observeFormOutcome|recovery|reconcile|evidence|BrowserJob|Measurement|Metrics|^metrics$/i.test(name)?'workflow'
 :/addon|login|sessionAuth|Interference/i.test(name)?'addons'
 :/network|routes|realtime|trace/i.test(name)?'network'
 :/download|asset|response|resource|captureArchive|capturePDF|exportBlob|authenticatedFetch/i.test(name)?'assets'
 :/media|Audio|rtc|timeline|richApp|map053|virtual|Numeric/i.test(name)?'media'
 :/captureBrowserWindow|DisplayProfile|displayProfiles|testResponsive|diagnos|doctor|health|performance|profile|sourceMap|scriptSource|logpoint|css|style|heap|environment|qualify|visual|accessibility|testMock|testState|testStorage|testClipboard/i.test(name)?'diagnostics'
 :/actOn|followCollectionLink|routineAction|fillForm|preflight|Target|focus|dialog|popup|upload|dropFiles|editor|compose|waitForState|controlCandidates|semanticControls|semanticOptions|semanticResolve|semanticAction|formSummary|scrollPage/i.test(name)?'interact'
 :/readScoped|publicServiceHints|inspectResearchSurface|observeCollection|readPage|readFrame|readProductOffer|waitAndRead|reader|readArticle|readingSession|verifyText|inspectSections|readSections|readBatch|extract|observe$|captureDOM|discoverRepresentations|imageSources|ImageManifest|SourceRecipe|sourceRecon|subtree|frames|frameSummary|traverse/i.test(name)?'read':'gateway');
const guidance={read:'docs/MINING_WORKFLOWS.md',interact:'docs/PARITY045_WORKFLOWS.md',workflow:'docs/BATCH047_WORKFLOWS.md',network:'docs/NETWORK_SCOPE.md',assets:'docs/ACCESS_WORKFLOWS.md',media:'docs/RICH040_WORKFLOWS.md',diagnostics:'docs/DIAGNOSTICS_AND_DISCOVERY.md',addons:'docs/SERVICE046_WORKFLOWS.md',local:'docs/PARITY045_WORKFLOWS.md',gateway:'docs/ACCESS_WORKFLOWS.md'};
const internals=new Set(['executorInitialize073','executorOperation073','executorStatus073','siteRelease073','call','run','warn','bridgeCall','persistLeases','pageProviderBinding092','pageProviderCall092','loadPersistedLeases','targetCode','responseCall','observedCall','developerFeature','parityTraceDetachStatus','ensureSessionOrigin']);

// Search vocabulary describes existing methods, never new executable names.
const aliases={
 'browser.publicServiceHints':'public WMS WMTS map service tile WFS youtube oembed video metadata short text compare placeholder service hints služby mapy názvy videí',
 'browser.readScoped':'scope structured AI accessibility snapshot compare aria content changes frame and article Mozilla Readability reader článek výřez porovnání',
 'browser.reconcileTab':'reconcile tab lease binding stale after timeout provider page lost budget slow site session signal obnova zámek karty připojení',
 'browser.inspectResearchSurface':'viewer research archive main image preview page links printed extent positions public identifier form declaration filters login search results notifications map warning access signals snímky kronika rozsah záznamy překryv',
 'browser.observeCollection':'enumerate rows records suggestions collection link inventory count identities attachments links compare order duplicates pagination cursor seznam záznamy řádky odkazy odkazu našeptávač columns header table exact pagination recheck druhé čtení tabulka tabulky sloupec',
 'browser.followCollectionLink':'open exact public linkRef navigation hidden parameters selected result without exposing query otevřít odkaz parametry cíl',
 'browser.uploadFiles':'výběr souboru',
 'mcp.updateStatus':'zkontrolovat aktualizace',
 'cli.update':'zkontrolovat aktualizace',
 'browser.tabs':'přepnout kartu switch tab available tabs seznam karet',
 'browser.open':'open page navigate new owned tab url otevřít stránku',
 'local.inspectPortableMedia':'ffmpeg ffprobe ffmpeg.wasm mediabunny alternative audio video offline media file tracks streams decode metadata compare cross-check',
 'local.inspectAssetManifestFile':'HLS m3u8 DASH MPD GLB glTF asset manifest declaration variant language variantIds representationKeys manifestSha256 inspect offline',
 'browser.collectMediaAssets':'HLS m3u8 DASH MPD GLB glTF asset manifest collection variantIds representationKeys manifestSha256 audio subtitle languages dependencies',
 'cli.asset':'HLS DASH MPD m3u8 GLB glTF asset manifest collect inspect derive ffprobe ffmpeg streamIndices decode remux transcode',
 'browser.openCDPTools074':'WebMCP CDP tool discovery registration',
 'browser.readCDPTools074':'WebMCP CDP registered tools',
 'browser.invokeCDPTool074':'invoke WebMCP CDP tool exact registration operation',
 'browser.readCDPInvocation074':'read WebMCP CDP invocation terminal result reconcile operation',
 'browser.cancelCDPInvocation074':'cancel WebMCP CDP tool invocation operation',
 'browser.resolveMappedLogpoint':'source map original typescript tsx generated breakpoint resolution logpoint child session',
 'browser.setMappedLogpoint':'source mapped logpoint exact script binding child session',
 'browser.readLogpoint':'logpoint child session retained samples',
 'browser.closeLogpoint':'logpoint child session cleanup',
 'local.readGuide':'documentation handbook manual guide pack section read instructions notes historical release',
 'browser.stopCPUProfile':'CPU trace cleanup finish export finishExportId profiler stream recovery',
 'browser.scriptSources':'CDP child session script inventory',
 'browser.sourceMapInfo':'CDP child session source map',
 'browser.detach':'Chrome group cleanup saved tab group',
 'browser.discover':'browser.tabs tabs list session capacity discarded native visibility',
 'browser.traverseVirtualList':'virtual rows expectedRows requireOrder ranking independent reference export stable content drift pořadí řádků',
 'local.compareVisual':'stable changes animation region repeat frame screenshots',
 'browser.developerFeature':'browser.dev dispatch developer method',
 'browser.openProgressive':'delayed navigation slow server precommit redirect human verification pending intermediate same tab no replay',
 'browser.pageReadiness':'jsem člověk are you human redirects delayed content readiness pending loading challenge busy refresh interstitial provisional diagnostics human verification čekání na člověka ověření člověka',
 'browser.observeContent':'delayed content wait goal human verification grace same tab continuation no reload',
 'browser.continueContent':'continue pending live current tab after redirect without reload repeated action',
 'browser.delayedRead':'wait delay milliseconds seconds read later single command',
 'browser.timedObservations':'timed delayed reads schedule offsets after previous multiple snapshots',
 'browser.runTimedCommands':'wait read steps timed batch pause delay sequential',
 'browser.observeElement079':'temporal stability moving geometry rAF timeout background focus animation',
 'browser.visualSourceBundle079':'image original download permalink canvas backing CSS bundle',
 'browser.findScrollContainers078':'scroll container geometry overflow viewport virtual grid read only discovery',
 'local.analyzeEndpoints073':'AST JavaScript static request endpoint discovery GraphQL method syntax source worker',
 'local.indexResponseStructure073':'response JSON nested structure schema fields exact selection continuation',
 'local.validateOutputContract073':'business data contract validation identity units timestamp count completeness contamination',
 'local.auditConformance073':'schema CLI MCP projection options silent loss advisory lint',
 'local.saveEvidenceHandoff073':'retained evidence durable artifact checkpoint quality estimate heuristic uncertainty',
 'local.loadEvidenceHandoff073':'retained evidence recovery restore identity integrity age no recollection',
 'browser.compoundControls073':'native form input constraints date time file select metadata',
 'browser.frameAccessibility073':'AX accessibility frame exact backend node association reference',
 'browser.annotatedCapture073':'screenshot annotated labels references PNG visual source geometry',
 'browser.targetDiagnostics073':'target stale remount recovery candidates occlusion sample points heuristic',
 'browser.waitForDOMQuiet073':'mutation observer quiet window cleanup not task completion',
 'browser.readiness073':'connection ready profile claim transport diagnosis monotonic deadline',
 'browser.runExecutorOperation073':'executor command journal identity same ID lost result deduplicate',
 'browser.siteAcquire073':'cowork shared site account cooperative lease queue coordination',
 'browser.navigationStatus072':'navigation outcome interstitial HTTPS First TLS DNS browser error chrome-error access gate blank frameset SPA login challenge HTTP429 Retry-After download receipt',
 'browser.startVitals071':'web-vitals web vitals attributed event INP CLS LCP candidates raw observer lifecycle bfcache recent buffer',
 'browser.readVitals071':'web vitals observation records pagination retention sequence stop',
 'browser.closeVitals071':'web vitals observer cleanup dispose own session',
 'browser.offlineSnapshot071':'workbox offline service worker cache background sync registration waiting worker',
 'browser.probeCompute071':'GPU WebGPU CPU Wasm actual dispatch readback warmup bounded compute probe power preference adapter',
 'browser.qualifyEnvironment':'WebGL WebGL2 GPU canvas renderer media browser capability qualification',
 'browser.probeComputeAdapters071':'GPU multiple multi adapters power preference low-power high-performance sequential compute selection',
 'local.summarizePerformanceBaseline071':'lhci lighthouse repeated performance baseline warmup outlier MAD budget eligibility',
 'local.analyzeOffline071':'offline background sync queue replay observations anomalies',
 'local.diagnoseExtensionLifecycle071':'extension addon MV3 MV2 manifest background service worker lifecycle',
 'local.assessHostileSignals067':'hostile attack disruption frozen hang DoS deadline crash debugger symptoms evidence defenses resources',
 'browser.valueEnvironment066':'locale timezone time zone calendar clock epoch timestamp CSS pixels units metadata',
 'local.inspectValueContext066':'date time timezone DST epoch seconds milliseconds metric imperial SI US units decimal ambiguity invalid',
 'browser.observeResponses':'observe passive response GraphQL API learn discovery future network',
 'browser.readResponses':'response observer records cursor gaps body handle requests network sit pozadavky odpovedi udalosti',
 'browser.exportObservedResponse':'response retained body save artifact no replay full data JSON',
 'browser.prepareDownload':'download prepare observer native file GUID',
 'browser.downloadStatus':'download status progress GUID waiting artifact duplicate notices delivery conflicts beginEvents terminalEvents distinctGuids fileDelivery duplicitní stažení',
 'browser.waitDownload':'download wait completion interruption timeout',
 'browser.openNetworkTrace':'raw full network diagnostics headers payload all Network events diagnostic data HAR alternative CDP',
 'browser.readNetworkTrace':'raw full network diagnostics headers payload unfiltered original HAR alternative CDP',
 'browser.prepareFieldDownload069':'download export new tab blank popup prepare GUID observer',
 'browser.activateFieldDownload069':'download export click once operation journal',
 'browser.inspectFieldDownload069':'download file without GUID local artifact reconcile expired popup',
 'browser.diagnoseFieldAction069':'context focus syntax selector failure diagnose read only',
 'browser.richAppSnapshot':'sparse array holes declared length sampled own indices model collection cardinality',
 'browser.freezeObservedRead069':'form multipart urlencoded FormData immutable observed GraphQL request template capture shape',
 'browser.executeObservedRead069':'form multipart urlencoded FormData source echo positive control explicit observed read acquisition template variables response identity',
 'local.inspectFieldArtifact069':'artifact JSON durable local hash query summary restore full data',
 'local.assessFieldCoverage069':'coverage identity sets namespace duplicates missing IDs sections completeness',
 'local.summarizeFieldRoutes069':'object representation routes access outcomes context time list detail',
 'local.summarizeFieldImages069':'image photo variants dimensions placeholder 1x1 duplicate hash original preview',
 'browser.probePopupOptions':'popup custom dropdown select options portal aria controls roleless loading read only',
 'browser.waitAndRead068':'wait read anchored semantic object SPA hydration source continuity scoped content',
 'browser.applicationState':'selected frame model maplibre openseadragon openlayers readiness rendered persisted version predicates',
 'browser.waitApplicationState':'wait selected frame model maplibre openseadragon openlayers readiness rendered persisted version predicates',
 'browser.virtualViewSummary':'virtual grid table rendered window rows declared total header index gaps duplicates',
 'local.assessRepresentations065':'original preview image manifest quality resolution region dimensions provenance compare',
 'browser.readCompactBundle':'low roundtrip bounded selected text values fields batch',
 'browser.runSiteAdapter':'versioned website recipe adapter structured data',
 'browser.saveValidatedPlan':'validated reusable action plan checkpoint guard source record',
 'browser.runValidatedPlan':'plánovač cached validated workflow plan record auth invalidation',
 'browser.processAcquisitionQueue':'origin paced queue resumable deduplication retry after',
 'browser.auditPages':'site multi page audit screenshots compare sitemap',
 'browser.startupStatus':'onboarding first use doctor connection status',
 'local.browserQuickStart':'onboarding small task recipes first use',
 'local.analyzePerformanceTrace':'trace long tasks layout loading thread insights',
 'local.analyzeHeapSnapshot':'heap dominators retainers retaining path comparison',
 'local.runLighthouseAudit':'lighthouse audit performance accessibility seo',
 'local.captureProviderHeap':'authorized local direct cdp heap capture',
 'local.compareSiteAudits':'site audit compare text screenshots',
 'local.saveSiteAdapter':'save versioned site adapter registry',
 'local.loadSiteAdapter':'load site adapter exact revision',
 'local.listSiteAdapters':'list discover site adapter registry origin pagination',
 'local.compareWorkflow061':'compare repeated test workflow selected values with original checkpoint results',
 'local.bindWorkflow061':'bind exported workflow placeholders recipe',
 'local.resolveQueue061':'reconcile acquisition queue uncertain blocked outcome',
 'local.readQueue061':'read paginated acquisition queue results',
 'local.exportWorkflow061':'export reproducible recipe test workflow',
 'browser.comparePrintMedia':'print media emulation compare styles reset tisk',
 'browser.releasePrintMedia':'print media explicit reset recovery',
 'local.assessBrowserEvidence':'fidelity freshness outcome pagination progress risks cache prompt injection locale evidence',
 'local.inspectBrowserArtifact':'offline script font pdf static metadata read embedded text page PDF.js',
 'browser.inspectPageState':'page state selection viewport cache lifecycle',
 'browser.observePageTransition':'bounded page state transition samples',
 'browser.prepareCapture':'bounded scroll capture restoration',
 'browser.inspectPageSafety':'passive safety malicious content signals script URL mixed content sandbox download refresh dangerous declarations security hardening',
 'browser.inspectPageMechanics':'dirty tricks hidden overlay occlusion inert honeypot pseudo content selection clipboard visibility iframe sandbox navigation link mismatch hydration diagnostic triky prekryv',
 'browser.inspectCaptureConstraints':'copy print save screenshot constraints user-select media capture policy kopirovani tisk stahovani snimek',
 'browser.inspectEventInterference':'event listeners copy contextmenu selectstart pointer interception delegated metadata handler blokovani posluchace',
 'browser.inspectDOMHazards':'DOM clobbering duplicate IDs label target collision named form malformed identifiers ARIA IDREF references Unicode normalization shadow tree diagnostika kolize',
 'local.analyzeEncodedArtifact':'obfuscation deobfuscation decode base64 gzip brotli javascript AST literals unicode source map kodovani rozbalit obfuskace',
 'local.assessAccessOutcome':'entity record ID access login paywall membership upsell representation redirect pristup zaznam',
 'local.assessExtractionCoverage':'datamining records completeness duplicates pagination virtualized coverage count pocet uplnost',
 'local.compareImageEvidence':'image preview original pixels dimensions quality rozliseni nahled',
 'browser.checkTargetSyntax':'syntax generated wrapper lexical scope raw body compile',
 'browser.reconcileMediaDownload':'image download file original preview dimensions reconciliation',
 'browser.acquireFocusEmulation057':'hidden renderer background focus emulation visibility rAF diagnostics',
 'browser.releaseFocusEmulation057':'restore reset cleanup focus emulation lease',
 'browser.reconcileFocusEmulation057':'SPA same document URL hash history route focus emulation cleanup original handle',
 'browser.verifyText':'verify long text hash local file artifact field value postcondition raw readback compare dlouhy text shoda overit obsah',
 'browser.observeFormOutcome':'form submit result challenge returned validation handoff navigation wait cekani odeslani formular vysledek consent cookie banner captcha human verification challenge expired verification partial success ambiguous result error outcome visible hidden souhlas overeni',
 'browser.formSummary':'form summary fields select options textarea password checkbox preflight formular souhrn moznosti',
 'browser.inspectSections':'scope landmark detail records tree breadcrumb archive oblasti archiv strom navigace',
 'browser.readSections':'selected record breadcrumb parent children archive detail strom metadata archiv',
 'local.checkRawSyntax':'raw syntax parse JavaScript effect validate syntaxe kontrola kod',
 'local.selectEventWindow':'time window timeline event schedule elapsed elapsedMs until interval started overlap overlapping uncertainOverlap conflictingIds UTC offset čas časové okno začátek překryv playlist skladby rádio',
 'local.summarizeWorkflowEvents':'receipt event prepared dispatch observed verified history current historie stav udalosti',
 'browser.extractSubtree':'subtree shadow frame iframe selected source detail podstrom',
 'browser.inspectFrames':'frames iframe shadow frame tree source owner ramce',
 'browser.controlCandidates':'shadow form placeholder visibility locatorPath input type formular viditelnost pole',
 'browser.observeRetained082':'original snapshot same source immutable retain compact full reading cache',
 'browser.observeAria':'scoped accessibility snapshot compact aria computed role name without retention',
 'browser.auditParityAccessibility':'axe-core wcag accessibility audit frame coverage keyboard review accessibility testing pristupnost',
 'browser.readObservation082':'original snapshot same source immutable retained paging query full cache',
 'local.writeArtifact':'CSV spreadsheet safe derived exact artifact export',
 'browser.readingSession':'suppress UI representation filtering noise view TTL reset cteni potlaceni komentare',
 'browser.verifyDownloadArtifact':'export download GLB actual file hash checksum size verify local soubor stazeni',
 'browser.map053State':'load map tile geometry imagery loaded viewport GIS spatial panorama streetview historical aerial capture date daylight mapa dlaždice datum snimku',
 'browser.map053Action':'map panorama layer scene rotate zoom hash query URL transition guard mapa vrstva otoceni',
 'browser.semanticAction':'exact reference button image fill select ovladac presna reference',
 'browser.routineAction':'pointer mouse mys kurzor hover drag pretahnout prave kliknuti dvojklik',
 'browser.inspectNode':'coordinate coordinates point souradnice bod pointer mouse mys',

 'browser.findTargets':'pointer mouse mys cil tlacitko najit ovladac',
 'browser.waitForState':'readiness app-ready marker ready login challenge error empty loading consent cookie banner captcha human verification expired verification partial success prihlaseni vyzva chyba prazdny nacitani souhlas overeni',
 'browser.preflight':'hit test center overlap overlay actionable consent cookie banner captcha human verification control visibility bod prekryv kontrola souhlas overeni',
 'browser.diagnoseAction':'overlap clipping center hit diagnostika prekazka',
 'browser.captureVisual':'canvas screenshot image snimek',
 'browser.addonInterference':'extension addon interference blocked by client chrome-extension consent cookie banner captcha human verification diagnostics ruseni rozsireni',
 'browser.setDisplayProfile':'viewport resolution rozliseni velikost mobil desktop tablet 4k 8k orientation orientace',
 'browser.displayProfiles':'presets sizes viewport rozliseni mobil tablet 4k 8k',
 'browser.testResponsive':'responsive responsivni responzivni breakpoint overflow layout pretekani',
 'browser.captureParityVisual':'screenshot snimek viewport fullPage cela stranka vyrez clip 8k visual input receipt',
 'browser.captureBrowserWindow':'screenshot window browser chrome UI okno lista zalozky snimek',
 'browser.actOn':'click consent cookie banner caller selected choice explicit postcondition captcha human verification observation klik kliknout stisknout tlacitko ovladat souhlas',
 'browser.readPage':'kurzovní lístek kurzy tabulka přečíst stránku viditelný text skrytý text stínový DOM shadow slots composed read visible main cist precist stranka text scope role accessible name label aria-labelledby semantic locator visual inventory canvas widget combobox aria-controls table grid pagination',
 'browser.readProductOffer':'shopping ceny zboží původní cena ceník read product offer card SKU EAN sale price decimal split native ARIA variant stock supplier branch availability pickup tax přečti cenu nabídky cena produktu v e-shopu cena ceny cen porovnat srovnat porównaj Preis pro Variante vergleichen Preise Preisvergleich prezzo prezzi prix vanaf prijs akciós ár sklad pobočka vyzvednutí na prodejně seller stock-seller stock record generationReference priceReference requirePriceReference minimumStock validTodayIn expectedProductUrls generationBinding sellerBinding quote',
 'browser.mediaInfo':'video duration audio length metadata tempo playback dimensions rozměry délka videa zvuk',
 'browser.closeScopedPopup':'popup tab cleanup close child page window zavřít vyskakovací okno',
 'browser.closeOwned':'zavřít kartu uzavření vlastní karty beforeunload leave site unsaved changes dismiss close dialog keep discard opustit web neuložené změny zrušit zavření',
 'browser.verifyOwnedTabClosure070':'zavření PDF ověřit úklid karet closed tab absent absence verification original creation cleanup no replay beforeunload reconcile pending close dialog verify original tab ověřit zavření původní karty',
 'browser.pointerGesture':'coordinate coordinates point souradnice bod pointer mouse gesture canvas draw kreslit tah drag path screenshot-bound visual input orderCheck reorder sort permutation before after lost item změna pořadí',
 'local.readWorkflowRun084':'checkpoint durable status progress recover revision poll wait batch run',
 'local.exportWorkflowReplay084':'export independent evidence replay timeline checkpoint bundle batch',
 'local.listDisposableScenarios084':'offline fixture synthetic oracle scenarios kanban canvas booking',
 'local.runDisposableScenario084':'isolated browser fixture outcome oracle verification cleanup stop kanban canvas booking' ,
 'browser.extract':'extract extrakce vybrat ziskat text data',
 'browser.readRealtime':'realtime udalosti stream websocket',
 'browser.semanticControls':'control controls ovladac ovladace formular slider hodnota',
 'browser.semanticResolve':'reference ref resolve ovladac reference detail',
 'browser.scrollPage':'scroll scrolling wheel viewport container DOM-scrollBy rolovat posun kontejner',
 'browser.frameSummary':'frames iframe consent cookie banner captcha human verification provider top site execution frame ramce souhrn',
 'browser.readFrame050':'frames iframe frameset read selected document nested frame ramce cist',
 'browser.releaseDirectoryUpload':'upload directory lifetime copies cleanup release uvolnit kopie adresar',
 'browser.directoryUploadStatus':'upload directory retained copies cleanup stav kopie',
 'browser.semanticOptions':'options select moznosti vyber fondy',
 'browser.inspectAccessSurface081':'access surface consent cookie banner CMP captcha recaptcha hcaptcha turnstile human verification expired verification provider controls frames exact heuristic souhlas overeni',
 'browser.sessionAuth':'consent captcha human verification expired verification session login expiry indicators prihlaseni overeni vyprseni',
 'browser.recoverySummary':'cancellation cancel stop scopes recovery operation journal already dispatched effect unknown interruption reconcile zruseni zastaveni obnova',
 'browser.readBrowserJob':'cancellation cancel stop scopes job status requested acknowledged stopped already dispatched effect unknown zruseni zastaveni',
 'browser.cancelBrowserJob':'cancellation cancel stop scopes owned job cooperative requested acknowledged stopped effect unknown zruseni zastaveni',
 'browser.closeBrowserJob':'cancellation cancel stop scopes owned job cleanup listener lifetime zruseni zastaveni',
 'browser.closeOwnBrowserJobs':'cancellation cancel stop scopes owned jobs cleanup cursor continuation historical handles zruseni zastaveni',
 'browser.openDiagnostics':'consent cookie banner captcha human verification raw full original diagnostic observer console exceptions network',
 'browser.readDiagnostics':'consent cookie banner captcha human verification raw full original diagnostics compact observer console exceptions network',
};
const resourceDiscoveryFallback={
 action:'dev',request:{method:'diagnoseRoutes',options:{includePerformance:true}},
 requires:['session','tabId'],
 scope:'Main-document declarations and buffered Resource Timing. No CDP frame/resource IDs or body export.'
};
const domReadFallback={
 action:'dev',request:{method:'readPage',options:{}},requires:['session','tabId'],
 scope:'Bounded main-document text and controls. No native DOM snapshot, layout or flattened shadow tree.'
};
const resourceInventoryRequirement={capability:'cdp.send',commands:['Page.getResourceTree'],fallback:resourceDiscoveryFallback};
const pageDownloadRequirement={capability:'watch.open',commands:['Page.enable'],fallback:{method:'browser.readPage',
 requires:['session','tabId','a visible public direct link or authorized saved bytes'],preserves:['exact link in the selected document'],
 omits:['download events','Blob contents','Save As UI','proof of local file completion']}};
const isolatedRead={capability:'cdp.send',commands:['Page.getFrameTree','Page.createIsolatedWorld','Runtime.evaluate'],fallback:domReadFallback};
const nativeRequirements={
 'browser.focusInfo':{capability:'legacy-connection-page'},
 'browser.representationInfo':isolatedRead,
 'browser.extractTargets':isolatedRead,
 'browser.diagnoseAction':isolatedRead,
 'browser.readTargetReference':isolatedRead,
 'browser.loadedResources':resourceInventoryRequirement,
 'browser.searchLoadedResource':{capability:'cdp.send',commands:['Page.getResourceTree','Page.searchInResource']},
 'browser.exportLoadedResource':{capability:'cdp.send',commands:['Page.getResourceTree','Page.getResourceContent']},
 'browser.captureDOM':{capability:'cdp.send',commands:['DOMSnapshot.captureSnapshot'],fallback:domReadFallback},
 'browser.captureArchive':{capability:'cdp.send',commands:['Page.captureSnapshot']},
 'browser.capturePDF':{capability:'cdp.send',commands:['Page.printToPDF','IO.read']},
 'browser.prepareDownload':pageDownloadRequirement,
 'browser.prepareFieldDownload069':pageDownloadRequirement,
 'browser.extractSubtree':{capability:'cdp.send',commands:['Page.getFrameTree','Page.createIsolatedWorld','Runtime.evaluate'],fallback:domReadFallback},
 'browser.startParityActionTrace':{capability:'legacy-connection-page'},
 'browser.stopParityActionTrace':{capability:'legacy-connection-page'},
 'browser.retrieveResource':{capability:'cdp.send',commands:['Page.getFrameTree','Runtime.evaluate']},
 'browser.exportBlob':{capability:'cdp.send',commands:['Runtime.evaluate','IO.resolveBlob','IO.read']},
 'browser.streamResponse':{capability:'legacy-response-bridge'},
 'browser.inspectFrames':{capability:'cdp.send',commands:['Page.getFrameTree'],fallback:{action:'dev',request:{method:'frameSummary',options:{includeReadTargets:true}},requires:['session','tabId'],preserves:['assigned Playwright frame hierarchy','targets for readFrame050'],omits:['CDP frame IDs and native frame diagnostics']}},
 'browser.frameAccessibility073':{capability:'cdp.send',commands:['Page.getFrameTree','Accessibility.getFullAXTree'],fallback:{
  action:'dev',request:{method:'frameSummary',options:{includeReadTargets:true}},requires:['session','tabId'],
  preserves:['assigned Playwright frames','targets for selecting a bounded DOM read'],omits:['computed AX tree','exact backend-node associations']}},
 'browser.armDialog':{capability:'cdp.send',commands:['Page.enable'],fallback:{method:'browser.routineAction',requires:['session','tabId','explicit dialog disposition'],omits:['persistent native watch','browser security UI']}},
 'browser.armPopups':{capability:'watch.open',fallback:{method:'browser.routineAction',requires:['session','tabId','explicit observePopupMs'],omits:['persistent native opener watch','popup ownership or a claim']}}
};
nativeRequirements['browser.targetGraph']=nativeRequirements['browser.inspectFrames'];
const cliNativeTargets={
 'cli.resources':['browser.loadedResources'],
 'cli.resource-search':['browser.searchLoadedResource'],
 'cli.loaded-resource':['browser.exportLoadedResource'],
 'cli.capture':['browser.captureArchive','browser.captureDOM','browser.capturePDF'],
 'cli.resource':['browser.retrieveResource'],
 'cli.blob':['browser.exportBlob'],
 'cli.response':['browser.streamResponse']
};
const requiredCapability=id=>(nativeRequirements[id]??nativeRequirements[cliNativeTargets[id]?.[0]])?.capability;
const surfaces=['dev','parity','library','cli','mcp'];
const matchesSurface=(row,surface)=>surface==='mcp'?!!row.invoke.mcp:row.surface===surface;
const mcpEntrypoints=[attachMcpSchemaId085,'browser.open','browser.tabs','browser.claim','browser.dev'];
function providerRoute(row,provider){
 if(!provider)return {};
 const requirement=nativeRequirements[row.id];
 const operations=cliNativeTargets[row.id];
 if(requirement||operations)return {providerFit:{
  provider,state:'native-route-unavailable',reason:requiredCapability(row.id),
  ...(operations?{operations:[...operations]}:{}),
  ...(requirement?.commands?{commands:[...requirement.commands]}:{}),
  ...(requirement?.fallback?{fallback:structuredClone(requirement.fallback)}:{}),
  meaning:requiredCapability(row.id)==='legacy-response-bridge'
   ? 'This response capture needs the legacy connection-page observer. Select a provider with that observer for this result.'
   : requirement?.capability==='legacy-connection-page'
    ? 'This method needs the legacy connection page. The scoped provider does not expose it.'
    : 'This provider exposes the assigned Playwright Pages without a separate CDP session. Use an authorized CDP-capable connection for the native result.'
 }};
 if(row.name==='diagnoseSharedCapture074')return {providerFit:{provider,state:'scoped-page-route',
  meaning:'Diagnosis only. Generic CDP send and shared capture watches are unavailable on this provider.'}};
 if(row.name==='findTargets')return {providerFit:{provider,state:'native-route-unavailable',...scopedTargetDiscovery100()}};
 if(['pageReadiness','observeContent','continueContent','closeContentObservation','navigationStatus072','frameSummary','readFrame050','diagnoseRoutes','waitAndRead068','scrollPage','routineAction','claimScopedPopup','closeScopedPopup','readPage','release',
  'inspectDOMHazards','inspectPageSafety','preflight','observeAria','observeRetained082','readProductOffer','auditParityAccessibility'].includes(row.name))return {providerFit:{provider,state:'scoped-page-route',meaning:'Uses the selected Playwright Page. Native events, independent CDP identity and server-side effects require separate evidence.'}};
 const navigation={action:'open',waitUntil:'commit',requires:['session','url'],
  preserves:['owned tab creation','navigation commit as the wait milestone'],omits:['progressive readiness observations','native navigation watch','continuation receipts']};
 const variants={
  open:{condition:'progressive:true',fallback:navigation},openProgressive:{fallback:navigation},
  scriptSources:{},sourceWindow074:{},openCDPTools074:{}
 };
 if(!Object.hasOwn(variants,row.name))return {providerFit:{provider,state:'not-qualified',meaning:'No static provider profile for this method. Try the registered route on a suitable target when its prerequisites are available.'}};
 return {providerFit:{provider,state:'native-route-unavailable',...variants[row.name],meaning:'Based on declared provider. A DOM read observes the current document only; completion and native diagnostics require separate evidence.'}};
}
function methodWarning(row) {
 if(row.name==='inspectBrowserArtifact')return 'Use kind:pdf-text on a local file with page and expectedSha256 for embedded text. Metadata, URL and fingerprint cannot establish document content. Scans may require separate OCR.';
 if(row.name==='readProductOffer')return 'Use unique DOM CSS selectors, not Playwright >> nth= syntax. Inspect state and verification before comparing. Pin expectedProductUrls for redirects and priceReference for a public quote ID. Use generationReference on the price and stock row for repeated selections, stock-seller with minimumStock, requirePriceReference after selection and validTodayIn for a market day.';
 if(row.name==='traverseVirtualList')return 'Use expectedRows for an independent content comparison. Matching IDs alone cannot detect substitutions. Add requireOrder for a ranked export.';
 if(row.name==='discover')return 'Check creationCapacity on the scoped provider. A missing page does not establish native tab absence.';
 if(row.name==='compareVisual')return 'Use stability with independent repeat captures to distinguish visual change from motion.';
 if(row.name==='semanticAction')return 'Use recordBinding for recycled row controls. Verify opening, selection and committed effects separately from focus or filling.';
 if(row.name==='waitForState'||row.name==='actOn')return 'Use textMode equals on a unique status node for a full text check. Substrings can match negative messages. UI feedback does not certify a durable or exactly-once effect.';
 if(row.name==='inspectResearchSurface')return 'Compare selected roles, simultaneous data and warnings, declarations, viewer positions and matching images without acting. Optional second reading. No inference of file bytes or access rights.';
 if(row.name==='observeCollection')return 'Read mounted rows, table cells and link occurrences in source order. Distinguish the reply window, captured prefix, site paging and transient zero. Recheck without replay.';
 if(row.name==='auditParityAccessibility') return 'HIGH COST: runs axe in selected documents. Requires acknowledgeCost:true. Use include and budgets to limit collection. Check state, coverage and manualChecks before relying on a finding.';
 if(row.name==='release')return 'MCP release accepts a borrowed claim and leaves the page open. On the scoped provider the underlying browser permission remains until disconnect or reassignment.';
 if(row.name==='retrieveResource') return 'NEW GET: isolated same-origin Fetch, with redirect refusal and a decoded output byte limit. Requires acknowledgeCost:true.';
 if(row.name==='pointerGesture') return families.interact.boundary;
 if(row.name==='exportObservedResponse') return 'Reads the observed response body; Chrome may allocate the whole body. A lost body cannot be recovered by this operation.';
 if(row.name==='indexResponseStructure073') return 'Indexes caller-supplied response data locally within its input budget.';
 return row.limits;
}
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const queryWords=value=>normalize(value).match(/[\p{L}\p{N}]+/gu)??[];
function matchesQuery(query,value){
 const normalized=normalize(value+' '+value.replace(/([a-z0-9])([A-Z])/g,'$1 $2'));
 const words=new Set(normalized.split(/[^\p{L}\p{N}]+/u));
 const terms=queryWords(query);
 return terms.length>0&&terms.every(term=>term.length<=3?words.has(term):normalized.includes(term));
}
const intentHints=[
 {prefer:true,all:[/^\s*(?:cena a dostupnost|kolik (?:to )?stoji|spatna cena)\s*[?.]?\s*$/],ids:['browser.readProductOffer'],recipe:'compare-product-offers'},
 {prefer:true,all:[/^\s*(?:(?:precti|precist|cteni|precteni|read|extract)(?: mi| a| prosim)? (?:text z |obsah |text from )?pdf(?: soubor| dokument)?|pdf text)\s*[?.]?\s*$/],ids:['local.inspectBrowserArtifact','browser.navigationStatus072','browser.verifyDownloadArtifact'],recipe:'read-pdf-text',next:'Use the original authorized file. Check its digest, then inspect one page with kind:pdf-text. Metadata alone does not read it. If text is missing or incomplete, review that page for OCR.'},
 {prefer:true,all:[/^\s*dokumenty\s*$/],ids:['local.inspectBrowserArtifact','browser.navigationStatus072']},
 {prefer:true,all:[/^\s*(?:(?:nekonecny|nekonecne (?:nacitany|posouvany)) seznam|nekonecne (?:nacitani|rolovani|posouvani)|infinite (?:list|scroll(?:ing)?))\s*[?.]?\s*$/],ids:['browser.traverse','browser.traverseVirtualList'],recipe:'scan-growing-list',next:'Use traverse for appended results or traverseVirtualList for recycled rows. Check keys, bounds and stop evidence.'},
 {prefer:true,all:[/^\s*(?:(?:prepnuti|prepnout|prepni)(?: na)? (?:zalozk[yu]|karty)|zalozka|switch (?:a |the )?tab)\s*[?.]?\s*$/],ids:['browser.tabs','browser.claim','browser.controlCandidates','browser.semanticAction'],recipe:'choose-tab',next:'For browser tabs, list and claim the exact tab. Claim does not switch foreground focus. For an in-page tab, inspect its controls and verify the selected panel. A saved bookmark is a different object.'},
 {prefer:true,all:[/^\s*(?:(?:show |get |read |what is (?:the )?)?current url|aktualni (?:url|adresa(?: stranky)?))\s*[?.]?\s*$/],ids:['browser.identity','browser.tabs'],next:'Use identity on a claimed target for a document URL, or list browser tabs and match the exact target. Page identity and a provider listing have distinct scopes.'},
 {prefer:true,all:[/^\s*stahnout original\s*$/],ids:['browser.activateFieldDownload069','browser.verifyDownloadArtifact']},
 {prefer:true,all:[/^\s*(?:karta|karty)\s*$/],ids:['browser.tabs','browser.claim']},
 {prefer:true,all:[/^\s*(?:pockat(?: na vysledek)?|pozdni nacteni)\s*$/],ids:['browser.waitForState','browser.pageReadiness']},
 {prefer:true,all:[/^\s*(?:ramecek|ramce)\s*$/],ids:['browser.frameSummary','browser.readFrame050']},
 {prefer:true,all:[/^\s*presmerovani\s*$/],ids:['browser.navigationStatus072']},
 {prefer:true,all:[/^\s*(?:webove tabulky|pocet vysledku)\s*$/],ids:['browser.readPage','browser.traverse']},
 {prefer:true,all:[/^\s*virtualni seznam\s*$/],ids:['browser.traverseVirtualList']},
 {prefer:true,all:[/^\s*posunout\s*$/],ids:['browser.scrollPage','browser.findScrollContainers078']},
 {prefer:true,all:[/^\s*(?:stav formulare|rozeviraci nabidka)\s*$/],ids:['browser.controlCandidates','browser.inspectNode']},
 {prefer:true,all:[/^\s*psat po znacich\s*$/],ids:['browser.actOn']},
 {prefer:true,all:[/^\s*mapy\s*$/],ids:['browser.map053State','browser.richAppSnapshot']},
 {prefer:true,all:[/^\s*mistni cas\s*$/],ids:['local.selectEventWindow','browser.environmentScenario']},
 {prefer:true,all:[/^\s*rtl\s*$/],ids:['browser.environmentScenario','browser.inspectNode']},
 {prefer:true,all:[/^\s*katalog\s*$/],ids:['cli.catalog']},
 {prefer:true,all:[/^\s*(?:odkaz[y]?|odkazu|linky|najdi odkaz|links?)\s*$/],ids:['browser.readPage']},
 {prefer:true,all:[/^\s*(?:tooltip|napoveda prvku|popisek prvku)\s*$/],ids:['browser.controlCandidates','browser.inspectNode']},
 {prefer:true,all:[/^\s*(?:(?:prepni|prepnout)(?: na)? kartu|switch tabs?)\s*$/],ids:['browser.tabs','browser.claim']},
 {prefer:true,all:[/^\s*(?:vyber varianty|vybrat variantu|zvol variantu)\s*$/],ids:['browser.actOn','browser.readProductOffer']},
 {prefer:true,all:[/^\s*(?:overeni ucinku|over vysledek|verify effect)\s*$/],ids:['browser.waitForState']},
 {prefer:true,all:[/^\s*(?:doprava|postovne|old price|puvodni cena)\s*$/],ids:['browser.readProductOffer']},
 {prefer:true,all:[/^\s*(?:fotka|fotografie|obrazek)\s*$/],ids:['browser.imageSources']},
 {prefer:true,all:[/^\s*pdf\s*$/],ids:['local.inspectBrowserArtifact','browser.navigationStatus072','browser.capturePDF'],recipe:'read-pdf-text'},
 {prefer:true,all:[/^\s*(?:(?:precti|precist|zjisti|najdi)(?: mi)? cenu|zbozi skladem|dostupnost zbozi|skladova dostupnost|dostupnost|pobocky|vyzvednuti|cen[au] (?:za (?:litr|kus)|(?:bez|s) dph|dopravy)|nejnizsi cena(?: za 30 dni)?|price per lit(?:er|re)|preis|lagerbestand|prix|disponibilite|dostepnosc)\s*[?.]?\s*$/],ids:['browser.readProductOffer'],recipe:'compare-product-offers'},
 {prefer:true,all:[/^\s*(?:precti )?tabulk[auy]\s*$/],ids:['browser.readPage']},
 {prefer:true,all:[/^\s*(?:lokalita|(?:prepnout )?jazyk|mena)\s*$/],ids:['browser.environmentScenario','browser.readProductOffer']},
 {prefer:true,all:[/^\s*vyfot(?:it)? stranku\s*$/],ids:['browser.captureParityVisual','browser.annotatedCapture073']},
 {prefer:true,all:[/^\s*vypln formular\s*$/],ids:['browser.fillForm','browser.actOn']},
 {prefer:true,all:[/^\s*klikni\s*$/],ids:['browser.actOn']},
 {prefer:true,all:[/^\s*(?:chybove hlaseni|overeni vysledku|kontrola po kliknuti)\s*$/],ids:['browser.waitForState','browser.pageReadiness','local.assessBrowserEvidence']},
 {prefer:true,all:[/^\s*modalni okno\s*$/],ids:['browser.armDialog','browser.routineAction']},
 {prefer:true,all:[/^\s*posunout dolu\s*$/],ids:['browser.scrollPage','browser.findScrollContainers078']},
 {prefer:true,all:[/^\s*(?:nacist dalsi|(?:weitere|nachste) seite)\s*$/],ids:['browser.traverse','browser.traverseVirtualList']},
 {prefer:true,all:[/^\s*stah(?:ni soubor|nout pdf)\s*$/],ids:['browser.activateFieldDownload069','browser.downloadStatus','browser.verifyDownloadArtifact']},


 {prefer:true,all:[/^\s*(?:cena(?: (?:vyrobku|produktu|zbozi))?|skladem|price|in stock|stock status)\s*$/],ids:['browser.readProductOffer'],recipe:'compare-product-offers'},
 {prefer:true,all:[/\b(?:autocomplete|typeahead|naseptavac\w*|keydelayms|stabilityms)\b/],ids:['browser.actOn']},
 {prefer:true,all:[/\b(?:snimek obrazovky|screenshot|zachytit obrazovku)\b/],ids:['browser.captureParityVisual','browser.annotatedCapture073']},
 {prefer:true,all:[/\b(?:vyplnit formular|vyplnovani formulare|fill (?:a )?form)\b/],ids:['browser.fillForm','browser.actOn']},
 {prefer:true,all:[/^\s*(?:strankovani|dalsi stranka|pagination|next page)\s*$/],ids:['browser.traverse','browser.traverseVirtualList']},

 {all:[/\bpdf\b/,/\b(?:text|read|cist|lesen|extract|viewer|prohlizec\w*)\b/],ids:['local.inspectBrowserArtifact','browser.navigationStatus072'],recipe:'read-pdf-text',prefer:true},
 {all:[/\b(?:sha-?256|hash|checksum|otisk\w*|prufsumme)\b/,/\b(?:download\w*|staz\w*|soubor\w*|file|datei)\b/],ids:['browser.verifyDownloadArtifact'],prefer:true},
 {all:[/\b(?:offline|cache|mezipamet\w*|worker)\b/,/\b(?:inspect|state|stav|observ\w*|over\w*|pruf\w*|status|cache)\b/],ids:['browser.offlineSnapshot071','local.analyzeOffline071'],prefer:true},
 {all:[/\b(?:continuation|pagination|paginated|pagin\w*|strank\w*|pokra\w*|resume|cursor)\b/,/\b(?:json|structure|strukt\w*|travers\w*|extract\w*)\b/],ids:['local.indexResponseStructure073'],prefer:true},
 {all:[/\b(?:record|item|sku|polozk\w*|zaznam\w*|row)\b/,/\b(?:recycled|reused|identity|identit\w*|zmen\w*|binding)\b/],ids:['browser.semanticAction','browser.semanticResolve'],prefer:true},
 {all:[/\b(?:compare|porovnat|porovnej|porovnani|vergleichen|comparer|porownac)\b/,/\b(?:screenshots?|snimk\w*|captures?|bildschirmfotos?|zrzut\w*)\b/],ids:['local.compareVisual'],prefer:true},
 {all:[/\b(?:beforeunload|unsaved|neulozen\w*)\b/,/\b(?:close|closing|zavrit|zavren\w*|beforeunload)\b/],ids:['browser.closeOwned','browser.sessionStatus']},
 {all:[/\b(?:vide[ou]|medii|media|hls)\b/,/\b(?:buffer\w*|seek\w*|nacten\w*|puffer\w*)\b/],ids:['browser.mediaInfo']},
 {all:[/\b(?:video|media|youtube|player)\b/,/\b(?:transcript\w*|prepis\w*|titulky|captions?|untertitel|sous.titres)\b/],ids:['browser.mediaInfo','browser.readPage'],recipe:'inspect-player-transcript'},
 {all:[/\b(?:oai[ -]?pmh|listrecords|listidentifiers|listmetadataformats|resumptiontoken|badverb|badargument)\b/],ids:['local.inspectBrowserArtifact'],recipe:'verify-public-document'},
 {all:[/\b(?:doi|crossref|article|clank\w*|artykul\w*|artyk[uł]\w*|publikation\w*)\b/u,/\b(?:retract\w*|correct\w*|oprav\w*|stazen\w*|erratum|updated.by|update.to|wycofan\w*|widerruf\w*)\b/u],ids:['browser.readPage','local.indexResponseStructure073'],recipe:'verify-publication-relation'},
 {all:[/\b(?:eve|game|killboard|kills|ingame|in.game|hern\w*|isl\w*)\b/,/\b(?:isk|currency|amount|unit\w*|men\w*)\b/],ids:['browser.readProductOffer','local.inspectValueContext066'],recipe:'compare-product-offers',prefer:true},
 {all:[/\b(?:map\w*|chart\w*|graf\w*|canvas|flutter)\b/,/\b(?:paint\w*|render\w*|loading|pixels?|tooltip|vykresl\w*)\b/],ids:['browser.visualSourceBundle079','browser.captureParityVisual','browser.observeContent'],recipe:'nontext-content'},
 {all:[/\b(?:killboard|leaderboard|table\w*|tabulk\w*|grid)\b/,/\b(?:period|scope|cursor|range|row\w*|obdobi|strank\w*)\b/],ids:['browser.readPage','browser.frameSummary'],recipe:'same-tab-recheck'},
 {all:[/\b(?:stock|warehouse|sklad\w*|pickup|odber\w*)\b/,/\b(?:branch|location|poboc\w*|vydejn\w*|ean|sku)\b/],ids:['browser.readProductOffer'],recipe:'compare-product-offers'},
 {all:[/\b(?:virtual\w*|mounted|virtualiz\w*)\b/,/\b(?:grid|table\w*|rows?|tabulk\w*)\b/],ids:['browser.virtualViewSummary','browser.findScrollContainers078','browser.readPage'],prefer:true},
 {all:[/\b(?:karta|karty|tab|tabs)\b/,/\b(?:zavr\w*|clos\w*|cleanup)\b/],ids:['browser.closeOwned','browser.verifyOwnedTabClosure070','browser.detach'],prefer:true},
 {all:[/\b(?:cist|prect\w*|cteni|read|nacti|nested|lesen)\b/,/\b(?:ramec|ramc\w*|iframes?|frames?)\b/],ids:['browser.readFrame050','browser.frameSummary']},
 {all:[/\b(?:stran\w*|page|document)\b/,/\b(?:priprav\w*|ready|shell)\b/],ids:['browser.pageReadiness','browser.observeContent']},
 {all:[/\b(?:chrome|browser|prohlizec\w*)\b/,/\b(?:blok\w*|stuck|blocked|unresponsive|dialog)\b/],ids:['browser.sessionStatus','browser.recoverySummary','browser.pageReadiness']},
 {all:[/\b(?:datum|cas|timestamp|time)\b/,/\b(?:timezone|zimni|letni|daylight|overlap)\b/],ids:['local.inspectValueContext066']},
 {all:[/\b(?:table\w*|tabel\w*|tabulk\w*)\b/,/(?:\b(?:headers?|zahlav\w*)\b|nag[łl]owk\w*)/u],ids:['browser.readPage','browser.inspectDOMHazards']},
 {all:[/\b(?:verify|reconcile|over\w*)\b/,/\b(?:retry\w*|repeat|opakov\w*)\b/,/\b(?:change|effect|action|zmen\w*|ucinek)\b/],ids:['browser.reconcileOperation'],recipe:'same-tab-recheck'},
 {prefer:true,all:[/\b(?:compare|porov\w*|srov\w*)\b/,/\b(?:prices?|cen\w*)\b/],ids:['browser.readProductOffer'],recipe:'compare-product-offers'},
 {prefer:true,all:[/\b(?:wait|cekat|pock\w*)\b/,/\btext\w*\b/],ids:['browser.waitForState'],recipe:'delayed-content'},
 {all:[/\b(?:cen\w*|price|prix|preis)\b/,/\b(?:person|personne|osob\w*)\b/],ids:['browser.readProductOffer'],recipe:'compare-product-offers'},
 {all:[/\b(?:aria-ai|readability|structured aria)\b/],ids:['browser.readScoped']},
 {all:[/\b(?:oembed|wms|wfs|wmts|youtube)\b/],ids:['browser.publicServiceHints','local.inspectBrowserArtifact']},
 {all:[/\b(?:timeout|blocking|closed|binding|stale|slow|unreachable|nedostupn\w*|pomale|pomaly|chyba)\b/,/\b(?:lease|provider|document|tab|page|kart\w*|web)\b/],ids:['browser.reconcileTab','browser.navigationStatus072']},
 {all:[/\b(?:viewer|archive|archiv\w*|kronik\w*|image|obraz\w*|snim\w*|research)\b/,/\b(?:id|main|hlavni|preview|pages?|stran\w*|rozsah|extent|odkaz\w*|zaznam\w*|detail|dekod\w*|surface)\b/],ids:['browser.inspectResearchSurface','browser.observeCollection']},
 {all:[/\b(?:forms?|formular\w*|map\w*|login|prihlas\w*|suggestions|naseptav\w*)\b/,/\b(?:declaration|deklar\w*|warnings?|varovan\w*|results?|vysled\w*|overlay)\b/],ids:['browser.inspectResearchSurface','browser.observeCollection']},
 {all:[/\b(?:inventory|identity|opaque|compare|diff|enumerate|porovnat|rozdil|inventar|shodn\w*|duplicit\w*)\b/,/\b(?:rows?|records?|links?|results?|suggestions?|radk\w*|zaznam\w*|odkaz\w*|naseptav\w*)\b/],ids:['browser.observeCollection','browser.readPage']},
 {all:[/\b(?:open|otevrit|follow)\b/,/\b(?:linkref|odkaz\w*|opaque|exact link)\b/],ids:['browser.followCollectionLink','browser.observeCollection']},
 {all:[/\b(?:viditeln\w*|visible)\b/,/\b(?:odkaz\w*|links?)\b/],ids:['browser.readPage','browser.controlCandidates']},
 {all:[/\b(?:cist|prect\w*|cteni|read)\b/,/\b(?:obsah\w*|stran\w*|content|page)\b/],ids:['browser.readPage']},
 {all:[/\b(?:cekat|pock\w*|wait)\b/,/\b(?:nacteni|obsah\w*|content|loading)\b/],ids:['browser.pageReadiness','browser.waitForState'],recipe:'delayed-content'},
 {all:[/\b(?:cen\w*|prices?|produktpreis\w*|preis\w*|prix|filialbestand)\b/,/\b(?:produkt\w*|produit\w*|nabidk\w*|sklad\w*|poboc\w*|filial\w*|handler\w*|lager\w*|disponibilite|magasin|dostepnosc|product|offer|stock)\b/],ids:['browser.readProductOffer'],recipe:'compare-product-offers'},
 {all:[/\b(?:dostupn\w*|dostepn\w*|bestand|verfugbarkeit|disponibilite|availability)\b/,/\b(?:psc|psč|postcode|postal|postleitzahl|plz|pocztow\w*|postal\w*|branche|branch|predajn\w*|prodejn\w*)\b/],ids:['browser.readProductOffer','browser.waitForState'],recipe:'compare-product-offers'},
 {all:[/\b(?:jazyk\w*|langue|sprache|jezyk\w*|language|men\w*|walut\w*|waehrung|wahrung|currency|devise)\b/,/\b(?:doruc\w*|dostaw\w*|versand\w*|liefer\w*|livraison|delivery|market\w*|trh\w*)\b/],ids:['browser.readProductOffer','browser.readPage','browser.waitForState'],recipe:'compare-product-offers'},
 {all:[/\b(?:otevr\w*|open)\b/,/\b(?:kart\w*|zalozk\w*|tabs?)\b/],ids:['browser.open']},
 {all:[/\b(?:vysledek|ucinek|outcome)\b/,/\b(?:klik\w*|akce|action)\b/],ids:['browser.waitForState','browser.actOn'],recipe:'verify-result'},
 {all:[/\b(?:audit\w*|kontrol\w*|check)\b/,/\b(?:pristupnost\w*|accessibility)\b/],ids:['browser.auditParityAccessibility']},
];
function invocationReadiness(row,invoke){
 const route=invoke?.mcp;
 if(!route)return {route:'outside-mcp',availability:'not-probed'};
 const args=route.exampleArguments,query=args?.request;
 const provided=row.schemaArgument==='options'?query?.options:row.schemaArgument==='handle'?query?.handle:query??args;
 const missing=(row.inputSchema?.required??[]).filter(key=>!Object.hasOwn(provided??{},key));
 const template=route.exampleKind==='request-template'||!args||!!missing.length;
 return {route:'mcp',availability:'not-probed',sample:template?'template':'example-with-placeholders',
  missingRequiredKeys:missing,needsLiveHandle:!!route.exampleBindings?.['request.handle'],
  next:!row.schemaAvailable?'Read the named method guide for input constraints and check the provider, permissions and live target before use.':'Bind the session, target and inputs. Check the method schema, provider, permissions and live target before use. Listed keys exclude conditional requirements.'};
}
const fields=(o,ks)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!ks.includes(k)))throw Error('Invalid catalogue request');};
let cached;
function registry(){
 if(cached)return cached;
 const typed=new Map(describeParityContract().methods.filter(x=>x.id.startsWith('local.')).map(x=>[x.method,describeParityContract(x.id)]));
 const rows=Object.getOwnPropertyNames(BrowserAccess.prototype).filter(n=>n!=='constructor'&&typeof BrowserAccess.prototype[n]==='function').map(name=>{
   const action=browserActionForMethod(name);
   const contract=action?describeParityContract('browser.'+action):null;
   const d=developerRegistry[name],family=action?'gateway':['valueEnvironment066','applicationState','waitApplicationState','virtualViewSummary','auditAgentReadiness','auditDiagnosticWindow'].includes(name)?'diagnostics':classify(name),schema=d?.inputSchema??contract?.inputSchema;
   const mcp=d?browserMcpInvocation085('dev',{method:name,kind:d.kind,inputSchema:schema,schemaArgument:d.schemaArgument}):action?browserMcpInvocation085(action):null;
   const id='browser.'+name;
   const capability=requiredCapability(id);
   return {id,name,family,surface:d?'dev':'library',guide:contract?.guide??(['scriptSources','sourceMapInfo'].includes(name)?d.guide:name==='valueEnvironment066'?'docs/HARDENING066.md':['applicationState','waitApplicationState','virtualViewSummary'].includes(name)?'docs/PEER065.md':['auditAgentReadiness','auditDiagnosticWindow'].includes(name)?'docs/LIGHTHOUSE064.md':expansion062Browser.has(name)?'docs/EXPANSION062.md':adoption061Browser.has(name)?'docs/ADOPTION061.md':d?.guide??(name==='readingSession'?'docs/READING053.md':guidance[family])),...(capability?{requiredCapability:capability}:{}),schemaAvailable:!!schema,role:internals.has(name)?'internal-low-level':'operation',scope:d?.kind??'method-specific',inputSchema:schema,...(schema?{schemaArgument:d?.schemaArgument??contract?.schemaArgument??'options'}:{}),
    invoke:d?{library:`BrowserAccess.${name}`,cli:d.kind==='global'?'dev --request-file JSON':'dev TAB_ID --request-file JSON',request:{method:name,...(d.kind==='handle'?{handle:'consult method contract',options:'consult method contract; required fields are in inputSchema when schemaArgument is options'}:{options:name==='auditParityAccessibility'?{acknowledgeCost:true}:'consult method contract'})},mcp}:{library:`BrowserAccess.${name}`,mcp},
    limits:d?(d.kind==='global'?'Global session operation; no tab claim required. MCP still requires an explicitly attached session. Registration is not runtime availability.':'Registration is conditional; underlying method validates actual rights, inputs and target.'):(action?'MCP wrapper available; registration is not live availability.':'Library entry only unless a separate CLI wrapper is listed. Inspect implementation/guide signature; no generated input contract or runtime guarantee.'),implementation:'tools/browser-access.mjs (prototype composed from browser modules)',...(fieldResultHints069['browser.'+name]?{resultHint:fieldResultHints069['browser.'+name]}:{}),...(fieldResultContracts079['browser.'+name]?{resultContract:fieldResultContracts079['browser.'+name]}:{})};
 });
 for(const [id,limits] of [
  [attachMcpSchemaId085,'Attach the named session using its authorized connection. The library attach options use a separate schema.'],
  ['browser.tabs','List tabs visible to the attached session. Listing does not claim a tab. Check creationCapacity and tabCoverage.'],
  ['browser.dev','Run one registered developer method. Use its own input contract and supply a claim for a tab or handle method.'],
  ['browser.sessionStatus','Read-only status and last direct capture receipt for this named session. No browser command or replay. Lost processes require ordinary recovery.']
 ]){
  const {method:name,guide,inputSchema,mcp}=describeParityContract(id);
  rows.push({id,name,family:name==='sessionStatus'?'workflow':'gateway',surface:'mcp',role:'operation',
   scope:'named session in the same MCP process',guide,schemaAvailable:true,inputSchema,
   schemaArgument:'arguments',invoke:{mcp},limits,implementation:'tools/devaiaye-mcp.mjs'});
 }
 for(const name of Object.keys(localArtifactDispatch)){
  const c=typed.get(name),workflowEvidence=['listDisposableScenarios084','runDisposableScenario084','readWorkflowRun084','exportWorkflowReplay084'].includes(name);rows.push({id:'local.'+name,name,family:workflowEvidence?'workflow':peer074Families[name]??opencli073Families[name]??(googleChrome071Families[name]?googleChrome071Families[name]:lighthouse064Local.has(name)?'diagnostics':expansion062Local.has(name)?expansion062Family(name):diagnostic061Local.has(name)?'diagnostics':name.startsWith('batch')||/^(saveSiteAdapter|loadSiteAdapter|listSiteAdapters)$/.test(name)?'workflow':/Addon/.test(name)?'addons':'local'),surface:'parity',role:'operation',guide:name==='selectEventWindow'?'docs/WORKFLOWS056.md':name==='readGuide'?'CATALOG.md':workflowEvidence?'docs/CUA_INSPIRED084.md':name==='writeArtifact'?'docs/guides/media-diagnostics.md#media-diagnostics':peer074OfflineSchemas[name]?'docs/PEER074.md':opencli073OfflineSchemas[name]?'docs/OPENCLI073.md':googleChrome071OfflineSchemas[name]?'docs/GOOGLECHROME071.md':fieldEvidence069Schemas[name]?'docs/FIELD069.md':name==='assessHostileSignals067'?'docs/ATTACK067.md':name==='inspectValueContext066'?'docs/HARDENING066.md':name==='assessRepresentations065'?'docs/PEER065.md':lighthouse064Local.has(name)?'docs/LIGHTHOUSE064.md':expansion062Local.has(name)?'docs/EXPANSION062.md':adoption061Local.has(name)?'docs/ADOPTION061.md':name==='inspectBrowserArtifact'?'docs/ARTIFACT059.md':name==='assessBrowserEvidence'?'docs/guides/observation-evidence.md#evidence':['analyzeEncodedArtifact','assessAccessOutcome','compareImageEvidence','assessExtractionCoverage'].includes(name)?'docs/DATAMINING057.md':['checkRawSyntax','summarizeWorkflowEvents'].includes(name)?'docs/WORKFLOWS056.md':name.startsWith('batch')?'docs/BATCH047_WORKFLOWS.md':/Addon/.test(name)?'docs/SERVICE046_WORKFLOWS.md':'docs/PARITY045_WORKFLOWS.md',schemaAvailable:!!c?.inputSchema,inputSchema:c?.inputSchema??null,...(c?.inputSchema?{schemaArgument:'request'}:{}),scope:activeDiagnostic061.has(name)?'authorized-local-browser-provider':'local',...(c?.activity?{activity:c.activity}:{}),invoke:{cli:`parity ${name} --request-file JSON`,mcp:{tool:'devaiaye_artifact',method:name}},limits:activeDiagnostic061.has(name)?(name==='runLighthouseAudit'||lighthouse064Active.has(name)?'HIGH COST: connects to an explicitly authorized local browser provider and navigates/reloads the selected URL; requests and state changes can occur. Sensitive report is written to a fresh artifact.':'HIGH COST: connects to an explicitly authorized local browser provider and captures a heap snapshot; target pauses and sensitive data and memory overhead are possible.'):c?.description??'Local operation; may write artifacts or invoke explicitly selected tools. Inspect exact input contract.',implementation:'tools/local-dispatch.mjs',...(fieldResultHints069['local.'+name]?{resultHint:fieldResultHints069['local.'+name]}:{})});
 }
 const portable=rows.find(row=>row.id==='local.inspectPortableMedia');
 Object.assign(portable,{
  family:'assets',guide:'docs/guides/media-diagnostics.md#media-diagnostics',
  limits:'Offline scoped subprocess, 64 MiB regular file, 120 s maximum. Mediabunny reports structural A/V evidence and can decode the supported PCM WAV profile. Track ordinals are reader-local. Always inspect the decode and crossCheck states.',
  activity:{browserContact:'none',network:'none',subprocess:'yes',localWrite:'none'}
 });
 portable.invoke.relatedCli={id:'cli.asset',syntax:['asset inspect --request-file ABS_JSON'],meaning:'Same portable read with an explicit provider. The full CLI also offers native reads and expected fields.'};
 const manifest=rows.find(row=>row.id==='local.inspectAssetManifestFile');
 Object.assign(manifest,{
  family:'assets',guide:'docs/RICH040_WORKFLOWS.md',
  limits:'Reads only a bounded local manifest. Resolves declarations against the supplied URL without network requests. Sensitive URLs require acknowledgement.',
  activity:{browserContact:'none',network:'none',localWrite:'none'}
 });
 manifest.invoke.relatedCli={id:'cli.asset',syntax:['asset manifest --request-file ABS_JSON'],meaning:'Same local manifest inspection. Inspect before selecting declared variants and dependencies.'};
 const collector=rows.find(row=>row.id==='browser.collectMediaAssets');
 Object.assign(collector,{
  guide:'docs/RICH040_WORKFLOWS.md',
  limits:'New requests and local storage for selected declared dependencies. Requires acknowledgeCost:true and a current claimed target. Select browser or node transport explicitly when scope differs.'
 });
 collector.invoke.relatedCli={id:'cli.asset',syntax:['asset collect --request-file ABS_JSON'],meaning:'CLI asset collect uses direct Node acquisition. Browser claim and cookie context are specific to the browser route.'};
 for (const row of rows) {
  if (!row.id.startsWith('browser.')) continue;
  const command = matchingCliCommands[row.name];
  if (command) {
   const syntax=cliCommandSyntax(command);
   row.invoke.relatedCli={id:'cli.'+command,
    syntax:row.name==='runSourceRecipe'?syntax.filter(line=>line.startsWith('recipe run ')):syntax,
    meaning:row.name==='runSourceRecipe'?'Runs the active revision from an explicit registry on a claimed tab in --session OWN. See docs/FIELD_ENGINE.md.':'Related CLI route; inspect its own options and scope.'};
  }
 }
 const commands=new Map();for(const line of cliHelp.commands)for(const segment of line.split(' | ')){const m=/^([a-z][a-z-]*)\b/.exec(segment);if(m)commands.set(m[1],[...(commands.get(m[1])??[]),line]);}
 commands.set('version',['--version | version']);
 for(const [name,syntax] of commands){
  const id='cli.'+name;
  const capability=requiredCapability(id);
  rows.push({id,name,family:['catalog','guide','schema','methods','advise','provider','version'].includes(name)?'gateway':classify(name),surface:'cli',role:'command-family',scope:'command-specific',schemaAvailable:false,guide:'CATALOG.md',...(capability?{requiredCapability:capability}:{}),invoke:{cli:[...new Set(syntax)],mcp:null},limits:'CLI command family; this description does not expose it as an MCP action. Inspect subcommand and options.',implementation:'tools/devaiaye.mjs'});
 }
 const cliAsset=rows.find(row=>row.id==='cli.asset');
 const maintenance=rows.find(row=>row.id==='cli.update');
 Object.assign(maintenance,{family:'workflow',guide:'docs/updates.md',scope:'installation-specific',implementation:'tools/update/cli.mjs'});
 rows.push({id:'mcp.updateStatus',name:'updateStatus',family:'workflow',surface:'mcp',role:'operation',scope:'local cache',schemaAvailable:false,guide:'docs/updates.md',
  invoke:{cli:['update status'],mcp:{tool:'devaiaye_update_status',arguments:{}}},limits:'Cached upstream observations, notification decisions, installation receipt and reporting process identity. CLI update skip, snooze or remind targets an exact offer. CLI update verify checks fresh local clients. CLI update check refreshes upstream versions.',implementation:'tools/update/notice.mjs'});
 cliAsset.guide='docs/RICH040_WORKFLOWS.md';
 cliAsset.workflow=[
  {command:'asset manifest',meaning:'Read a local declaration first. Select observed variantIds, or static DASH representationKeys with the manifestSha256.'},
  {command:'asset collect',meaning:'Acquire chosen dependencies to an explicitly fresh directory using direct Node transport.'},
  {command:'asset inspect',meaning:'Inspect a local artifact under maxInputBytes and one timeoutMs deadline. Choose native, auto, ffmpeg.wasm or mediabunny, optionally crossCheck. Use reader-local indices for optional decode.'},
  {command:'asset derive',meaning:'Use native, auto or ffmpeg.wasm to stage a fresh single-file derivative under maxDerivativeBytes and one timeoutMs deadline. Inspect the published file independently.'}
 ];
 // Navigation aliases remain one source of descriptive metadata; validate against real entries.
 for(const f of Object.values(families))for(const k of ['small','expanded'])f[k]=f[k].map(id=>id.replace(/^parity\./,'local.'));
 for (const row of rows) {
  const dev=row.id.startsWith('browser.')?developerRegistry[row.name]:undefined;
  if(row.surface==='library'&&!row.schemaAvailable){
   const source=Function.prototype.toString.call(BrowserAccess.prototype[row.name]);
   const formals=/^[^(]*\(([^()]*)\)\s*\{/u.exec(source.slice(0,1024));
   if(formals){
    row.invoke.signature=row.name+'('+formals[1].trim()+')';
    row.invoke.example='await client.'+row.name+(formals[1].trim()?'(...args)':'()');
    row.invoke.preconditions='Prepare args from the signature. Check method-specific types, permissions, session and claim requirements before calling.';
   }
  }
  if(row.id==='browser.armDialog'){
   row.guide='docs/READINESS084.md';
   row.limits+=' Check cdp.send before dispatch. If unsupported, inspect routineAction with an explicit disposition. Browser security UI is outside this scope.';
  }
  if(['browser.frameSummary','browser.readFrame050'].includes(row.id))
   row.limits+=' Use frameSummary to locate the frame, then readFrame050 with a fresh target. Detailed CDP access is separate.';
  if(['browser.analyzeVirtualWindows','browser.collectRecords062','browser.actOn','browser.readProductOffer'].includes(row.id))
   row.guide='docs/FIELD100.md';
  if(row.id==='browser.traverseVirtualList')row.guide='docs/RICH040_WORKFLOWS.md';
  if(['browser.networkDetails','browser.networkSummary','browser.closeNetworkScope','browser.closeNetworkTrace'].includes(row.id))row.guide='docs/NETWORK_SCOPE.md';
  if(['browser.armPopups','browser.claimPopup','browser.popupStatus'].includes(row.id))row.guide='docs/OUTCOME056.md';
  if(row.id==='local.writeRunManifest')row.guide='docs/WORKFLOWS056.md';
  if(row.id==='browser.listDirectoryUploads')row.guide='docs/DIRECTORY_UPLOAD_LIFETIME.md';
  if(['browser.configureMetrics','browser.finishMeasurement','browser.metrics'].includes(row.id))row.guide='docs/COMMUNITY030_WORKFLOWS.md';
  if(['browser.openDiagnostics','browser.closeDiagnostics'].includes(row.id))row.guide='docs/ACCESS_WORKFLOWS.md';
  if(row.id==='local.compareWorkflow061')row.guide='docs/WORKFLOW061.md';
  if(dev?.guideAnchor && row.guide===dev.guide) Object.assign(row,{guideId:dev.guideId,guideAnchor:dev.guideAnchor});
  else Object.assign(row,guideFields(row.guide));
 }
 cached=rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);return cached;
}
export function catalogueCoverage(){const rows=registry();const local=rows.filter(x=>x.surface==='parity');const provider=local.filter(x=>x.activity?.browserContact==='local-authorized').length;const localProcess=local.filter(x=>x.activity?.browserContact==='may-launch-local').length;return {total:rows.length,developer:Object.keys(developerRegistry).length,local:local.length,offline:local.length-provider-localProcess,localProcess,provider,library:rows.filter(x=>x.invoke.library).length,cli:rows.filter(x=>x.surface==='cli').length,typed:rows.filter(x=>x.schemaAvailable).length};}
function depthRoutes080(depth,rows,surface){
 const route=id=>{const row=rows.find(x=>x.id===id);return row?{id,via:row.surface,typed:row.schemaAvailable,...(row.requiredCapability?{requiredCapability:row.requiredCapability}:{}),invoke:structuredClone(row.invoke),availability:'registered-not-runtime-probed',detail:'catalog --method '+id}:{id,via:'unavailable',availability:'not-in-current-catalogue'};};
 const compatible = ids => surface ? ids.filter(id => rows.some(row => row.id === id && matchesSurface(row,surface))) : [...ids];
 const small = surface==='mcp'&&depth===families.gateway?[...mcpEntrypoints,...compatible(depth.small)]:compatible(depth.small);
 if (surface === 'dev' && depth === families.diagnostics) small.push('browser.valueEnvironment066');
 const expanded = compatible(depth.expanded);
 return {...structuredClone(depth),small,expanded,routeHints:{small:small.map(route),expanded:expanded.map(route)},routeMeaning:'Examples for this function family' + (surface?' on the selected surface; an empty tier leaves the matching list available.':'; routeHints includes actual invocation surfaces.')};
}
const noCatalogueFields = (...fields) => ({not:{anyOf:fields.map(field => ({required:[field]}))}});
const catalogueModeRules = [
 {if:{required:['recipeSurface']},then:{required:['recipe']}},
 {if:{required:['provider']},then:{anyOf:[{required:['id']},{required:['recipe']}]}},
 {if:{required:['id']},then:{...noCatalogueFields('query','family','surface','offset','limit','recipe'),properties:{full:{const:false}}}},
 {if:{required:['recipe']},then:{...noCatalogueFields('query','family','surface','offset','limit','id'),properties:{full:{const:false},minimal:{const:false}}}},
 {if:{required:['full'],properties:{full:{const:true}}},then:noCatalogueFields('offset','limit')},
 {if:{required:['minimal'],properties:{minimal:{const:true}}},then:{required:['id']}},
];
function describeCatalogueCore083(o={}){
 fields(o,['query','family','surface','id','offset','limit','full','recipe','recipeSurface','minimal','provider']);
 if(o.recipeSurface!==undefined&&(o.recipeSurface!=='mcp'||o.recipe===undefined))throw Error('MCP recipe surface requires an exact recipe');
 if(o.provider!==undefined && (o.provider!=='playwright-extension-pages'||!o.id&&!o.recipe))throw Error('Provider comparison requires an exact method or recipe and a known provider');
 for(const key of ['query','family','surface','id'])if(o[key]!==undefined&&(typeof o[key]!=='string'||!o[key].trim()||!withinCodePoints(o[key],256)))
  throw Object.assign(new TypeError('Invalid catalogue filter'),{code:'INVALID_CATALOGUE_INPUT',dispatch:'not-attempted',effectUnknown:false});
 if(o.minimal!==undefined&&typeof o.minimal!=='boolean')throw Error('Invalid minimal flag');
 if(o.minimal===true&&!o.id)throw Error('Minimal detail requires an exact method ID');
 if(o.full!==undefined&&typeof o.full!=='boolean')throw Error('Invalid full flag');
 if(o.full===true&&(o.id!==undefined||o.offset!==undefined||o.limit!==undefined))throw Error('Choose full listing, exact method, or pagination');
 if(o.family!==undefined&&!Object.hasOwn(families,o.family))throw Error('Unknown catalogue family');if(o.surface!==undefined&&!surfaces.includes(o.surface))throw Error('Unknown catalogue surface');
 for(const [k,max] of [['offset',100000],['limit',40]])if(o[k]!==undefined&&(!Number.isSafeInteger(o[k])||o[k]<(k==='limit'?1:0)||o[k]>max))throw Error('Invalid catalogue page');
 const all=registry(),coverage=catalogueCoverage();
 if(o.recipe!==undefined){
  if(typeof o.recipe!=='string'||!Object.hasOwn(fieldRecipes069,o.recipe)||['query','family','surface','id','offset','limit'].some(k=>o[k]!==undefined)||o.full===true)throw Error('Select one known recipe without other filters');
  const recipe=structuredClone(fieldRecipes069[o.recipe]);
  if(recipe.guide)Object.assign(recipe,guideFields(recipe.guide));
  const variant=o.provider&&Object.hasOwn(scopedFieldRecipes069,o.recipe)?scopedFieldRecipes069[o.recipe]:null;
  const steps=(variant?structuredClone(variant.steps):recipe.steps).map(step=>{
   if(!step.method)return step;
   const row=all.find(x=>x.id===step.method);
   if(!row)return {...step,availableInCatalogue:false};
   const route=variant&&step.method==='browser.open'?{providerFit:{provider:o.provider,state:'scoped-page-route',
    meaning:'This recipe uses ordinary open, followed by a separate Page observation.'}}:providerRoute(row,o.provider);
   const invoke=structuredClone(row.invoke);
   if(step.exampleOptions&&invoke?.mcp?.exampleArguments?.request?.options)
    invoke.mcp.exampleArguments.request.options=structuredClone(step.exampleOptions);
   return {...step,availableInCatalogue:true,via:row.surface,typed:row.schemaAvailable,
    ...(row.inputSchema?{schemaArgument:row.schemaArgument,inputFields:Object.keys(row.inputSchema.properties??{}),requiredFields:[...new Set([...(row.inputSchema.required??[]),...(step.requiredFields??[])])]}:{}),
    detail:'catalog --method '+row.id,invoke,preparation:invocationReadiness(row,invoke),...route,
    ...(row.resultHint?{resultHint:row.resultHint}:{}),...(row.resultContract?{resultContract:row.resultContract}:{})};
  });
  const outsideMcp=steps.filter(step=>step.method&&!step.invoke?.mcp).map(step=>step.method);
  const excluded=o.recipeSurface==='mcp'?steps.filter(step=>step.method&&!step.invoke?.mcp):[];
  const unavailable=steps.filter(step=>step.providerFit?.state==='native-route-unavailable');
  return {kind:'task-recipe069',id:o.recipe,mcpRoute:{outsideMcp,registrationComplete:!outsideMcp.length,availability:'not-probed'},guide:'docs/FIELD069.md',...recipe,steps:steps.filter(step=>!excluded.includes(step)),...(o.provider?{provider:o.provider}:{}),
   ...(variant?.goalCoverage?{goalCoverage:structuredClone(variant.goalCoverage)}:{}),
   ...(o.provider?{providerCoverage:{state:unavailable.length?'known-gaps':'no-known-native-gaps',
    unavailable:unavailable.map(({method,providerFit})=>({method,...providerFit})),
    meaning:'Declared provider fit only. Check registration, prerequisites and live target access separately.'}}:{}),
   ...(o.recipeSurface?{recipeSurface:o.recipeSurface,surfaceCoverage:{complete:excluded.length===0,excluded:excluded.map(({method,via})=>({method,via})),meaning:'Registration on MCP only. Read provider requirements and excluded steps before executing a reduced recipe.'}}:{}),
   ...(!o.provider&&Object.hasOwn(scopedFieldRecipes069,o.recipe)?{providerSelection:'Choose the actual provider. For a scoped Chrome connection, query this recipe with provider:playwright-extension-pages.'}:{}),
   availability:'Recipes are navigation, not provider qualification or mandatory execution.'};
 }
 if(o.id){if(o.query||o.family||o.surface||o.offset!==undefined||o.limit!==undefined)throw Error('Select exact ID or filters, not both');let matches=all.filter(x=>x.id===o.id);if(!matches.length)matches=all.filter(x=>x.name===o.id&&x.id!==attachMcpSchemaId085);if(matches.length!==1)throw Object.assign(Error(matches.length?'Ambiguous method; use exact catalogue ID':'Unknown catalogue ID'),{code:matches.length?'CATALOGUE_ID_AMBIGUOUS':'CATALOGUE_ID_UNKNOWN',dispatch:'not-attempted',effectUnknown:false});const item=matches[0];return {kind:'function-detail',item:{...structuredClone(item),preparation:invocationReadiness(item,item.invoke),...providerRoute(item,o.provider)},...(o.minimal?{}:{depth:depthRoutes080(families[item.family],all)}),schema:item.schemaAvailable?'included':'not-available; method implementation/guide authoritative',availability:'not-probed',warning:methodWarning(item),familyBoundary:families[item.family].boundary};}
 const inScope=all.filter(x=>(!o.family||x.family===o.family)&&(!o.surface||matchesSurface(x,o.surface)));
 const filtered=inScope.filter(x=>!o.query||matchesQuery(o.query,`${x.id} ${x.family} ${x.guide?.split('/').at(-1)} ${x.guideId??''} ${x.guideAnchor??''} ${families[x.family].purpose} ${aliases[x.id]??''}`));
 const directCount=filtered.length;
 const normalizedQuery=o.query?normalize(o.query):'';
 const inferred=normalizedQuery?intentHints.filter(hint=>(!filtered.length||hint.prefer)&&hint.all.every(pattern=>pattern.test(normalizedQuery))):[];
 const inferredIds=new Set(inferred.flatMap(hint=>hint.ids));
 if(inferredIds.size){const matchedIds=new Set(filtered.map(row=>row.id));filtered.push(...inScope.filter(row=>inferredIds.has(row.id)&&!matchedIds.has(row.id)));}
 if(o.surface==='mcp'||o.query){
  const priority=new Map(mcpEntrypoints.map((id,index)=>[id,index]));
  const rank=row=>priority.get(row.id)??mcpEntrypoints.length;
  const relevance=row=>o.query?queryWords(o.query).reduce((score,term)=>
   score+(Object.hasOwn(row.inputSchema?.properties??{},term)?6:queryWords(row.id+' '+(aliases[row.id]??'')).includes(term)?5:matchesQuery(term,row.id)?3:matchesQuery(term,aliases[row.id]??'')?2:0),0):0;
  filtered.sort((a,b)=>Number(b.id===o.query)-Number(a.id===o.query)||Number(inferredIds.has(b.id))-Number(inferredIds.has(a.id))||relevance(b)-relevance(a)||rank(a)-rank(b));
 }
 const words=o.query?queryWords(o.query).filter(word=>word.length>2):[];
 const suggestions=words.length&&!filtered.length?inScope.map(x=>({x,score:words.reduce((score,word)=>score+
   (matchesQuery(word,aliases[x.id]??'')?3:matchesQuery(word,x.id)?1:0),0)})).filter(x=>x.score>0)
  .sort((a,b)=>b.score-a.score).slice(0,5).map(({x})=>({id:x.id,detail:'catalog --method '+x.id,meaning:'Partial-word suggestion within the selected filters. No invocation attempted.'})):[];
 const relatedRecipes=o.query?Object.entries(fieldRecipes069).filter(([id,r])=>matchesQuery(o.query,`${id} ${r.purpose} ${r.tags??''}`)).map(([id])=>({id,detail:'catalog --recipe '+id})):[];
 for(const {recipe} of inferred)if(recipe&&Object.hasOwn(fieldRecipes069,recipe)&&!relatedRecipes.some(row=>row.id===recipe))
  relatedRecipes.push({id:recipe,detail:'catalog --recipe '+recipe});
 const brief=x=>({id:x.id,...(o.query?{matchedBy:x.id===o.query?'exact-id':inferredIds.has(x.id)?'intent':'catalogue-text'}:{}),via:x.surface,typed:x.schemaAvailable,...(x.requiredCapability?{requiredCapability:x.requiredCapability}:{}),...(x.role==='internal-low-level'?{advanced:true}:{}),
  ...(x.invoke.mcp&&(o.surface==='mcp'||x.invoke.mcp.schemaId)?{invoke:{mcp:structuredClone(x.invoke.mcp)}}:{}),
  ...(o.query&&aliases[x.id]?{invoke:structuredClone(x.invoke),boundary:methodWarning(x),familyBoundary:families[x.family].boundary}:{})});
 if(o.full)return {kind:'full-function-manifest',warning:'HIGH CONTEXT OUTPUT: entire selected registry with scope/route metadata; input schemas are still fetched one method at a time.',coverage,matched:filtered.length,items:filtered.map(({inputSchema,...x})=>structuredClone(x)),depth:Object.fromEntries(Object.entries(families).map(([id,depth])=>[id,depthRoutes080(depth,all,o.surface)])),availability:'registration only; no execution or probing'};
 if(o.query||o.family||o.surface||o.offset!==undefined||o.limit!==undefined){const offset=o.offset??0,limit=o.limit??20;return {kind:'function-page',...(o.query?{catalogueTextMatches:directCount,intentAdditions:filtered.length-directCount}:{}),matched:filtered.length,offset,returned:filtered.slice(offset,offset+limit).length,nextOffset:offset+limit<filtered.length?offset+limit:null,items:filtered.slice(offset,offset+limit).map(brief),detail:'catalog --method EXACT_ID',...(inferredIds.size&&filtered.length?{queryBasis:'heuristic-intent-match',queryNext:inferred.find(h=>h.next)?.next??'Inspect the exact method and provider requirements before invoking.'}:{}),...(suggestions.length?{suggestions}:{}),...(o.query?{relatedRecipes:{matched:relatedRecipes.length,items:relatedRecipes.slice(0,5),limits:'At most five task recipes matching query words; independent of method family/surface filters.'}}:{}),...(o.family?{depth:depthRoutes080(families[o.family],all,o.surface)}:{}),limits:'Filtered page, not complete catalogue; registration is not runtime availability.'};}
 return {kind:'function-index',coverage,mcpEntrypoints:{ids:mcpEntrypoints.slice(),list:{surface:'mcp',family:'gateway'}},recipes:{ids:Object.keys(fieldRecipes069),detail:'catalog --recipe NAME; optional task routes over existing methods'},families:Object.entries(families).map(([id,f])=>({id,purpose:f.purpose,count:all.filter(x=>x.family===id).length})),next:'catalog --family NAME | --query WORDS | --method EXACT_ID; --full for complete metadata (HIGH OUTPUT)',guidance:'CATALOG.md',readGuide:'guide ID [--full] | devaiaye_artifact readGuide {id, full?}',limits:'Discovery only. Full/complex routes remain available; compact output does not imply cheap acquisition or complete data.'};
}
export function describeCatalogue(o={}){inspectData066(o,{maxBytes:262144,phase:'input'});if(o.runtime!==undefined&&typeof o.runtime!=='boolean')throw Error('Invalid runtime flag');const {runtime,...request}=o;const result=describeCatalogueCore083(request);return runtime?{...result,runtimeIdentity:runtimeIdentity083()}:result;}
const catalogueText={type:'string',minLength:1,maxLength:256,pattern:'\\S'};
export const catalogueInputSchema={allOf:catalogueModeRules,type:'object',additionalProperties:false,properties:{provider:{enum:['playwright-extension-pages'],description:'Opt-in compatibility guidance for an exact method or recipe and caller-identified provider; no live probe.'},minimal:{type:'boolean',description:'Exact method detail without redundant family-depth routes; method schema and boundaries remain.'},runtime:{type:'boolean',description:'Opt-in running version/source identity and current disk selector; may disclose local installation path. No browser contact.'},query:catalogueText,family:{enum:Object.keys(families)},surface:{enum:surfaces,description:'mcp selects rows with a registered MCP invocation. via retains the original catalogue surface.'},id:catalogueText,recipe:{enum:Object.keys(fieldRecipes069)},recipeSurface:{const:'mcp',description:'For an exact recipe, show MCP-registered steps and list steps requiring a different interface separately.'},offset:{type:'integer',minimum:0,maximum:100000},limit:{type:'integer',minimum:1,maximum:40},full:{type:'boolean'}}};
