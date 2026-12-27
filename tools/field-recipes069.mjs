import {opencli073Recipes} from './recipes073.mjs';
// Navigation recipes only: no browser access, dispatcher, mandatory plan or scan.
// Exact schemas and provider conditions remain authoritative at invocation time.
export const fieldResultHints069={
 'browser.inspectPageSafety':'Read-only DOM declarations with source and coverage checks. Treat each signal as evidence about markup. Use policyFeedback from supported diagnostics for observed browser events.',
 'browser.inspectDOMHazards':'Check coverage before concluding uniqueness. Duplicate IDs and binding issues are distinct from repeated labels and Unicode presentation cues. Use shadowHost or an explicit shadowPath to inspect one open shadow tree.',
 'browser.inspectCaptureConstraints':'Separate selected nodes, ancestor print rules, event declarations and display-sharing policy. Check feedback and coverage before drawing conclusions about effects.',
 'browser.openProgressive':'Native navigation receipt is not task completion. Inspect .observation; its .continuation.handle remains usable only in the same long-lived client. Never replay open to recover a pending read.',
 'browser.observeContent':'Use returned .continuation.handle with continueContent in this exact long-lived client; null means ended. A new live observation differs from reading a retained original. CLI ends its process-local continuation.',
 'browser.continueContent':'Use the latest .continuation.handle if present; original goal and total monotonic deadline do not reset. This observes current same-tab content without reload/action replay.',
 'browser.controlCandidates':'Use detail:evidence with a narrow selector or viewportRegion in CSS pixels. includeVisualCandidates adds icon clues, including button-like anchors without href. Accessible main DOM and open shadow work through scoped Playwright; explicit frames and closed roots require CDP. Confirm a current target before acting.',
 'browser.findTargets':'Native retained references require CDP. On scoped Playwright, discover main-page candidates with controlCandidates, then use preflight on a confirmed selector.',
 'browser.readPage':'The selected root uses a Playwright locator in the main frame. Exclude selectors and the selected subtree traversal use DOM CSS; child-frame contents require a separate scoped read. Use requireResolved for the selected context values a later step consumes.',
 'browser.readFrame050':'Use as a read step in runWorkflow or call directly. Supply a current readTarget from frameSummary on the same claimed tab. Inspect the selected child representation separately from the top-level source.',
 'browser.readProductOffer':'Use a unique card CSS selector and explicit descendant fields. Keep variant evidence and tax, seller/supplier/branch stock and pickup claims separate. Inspect competing price candidates and the same-tab nextStep when a selected claim is unresolved.',
 'browser.extract':'Bounded DOM CSS in the main document; extraction excludes :has() and Playwright selector engines. Start with an observed narrower root and relative descendants.',
 'browser.readBatch':'Extract/reader selectors use their bounded DOM CSS contracts, which exclude :has(). Inspect item status and coverage per read.',
 'browser.preflight':'Target selection uses Playwright locators in the main frame. Recheck count, visibility and hit evidence for the current geometry before the separate action.',
 'browser.actOn':'Target and postcondition use Playwright main-frame locators. Use transition mode for a new change and optional postconditionTimeoutMs for a separate observation budget. Review the baseline and sameTabRead after unverified output.',
 'browser.waitForState':'Read-only Playwright main-frame locators. Reuse a specific postcondition in the same claimed tab after an incomplete or uncertain result; map action url to expectedURL.',
 'browser.captureVisual':'Main-viewport pixels; captureFailure separates document changes, same-document URL changes and viewport geometry changes. Revalidate source and clip before any later action.',
 'browser.downloadMediaAsset':'Check assetEvidence independently for transfer completion, format, retained prefix and resume eligibility. Pass expected.mimeType when known; the exact response remains distinct from the intended deliverable.',
 'browser.readObservation082':'Read or explicitly export the exact original in this process and client before its expiry. A persistent batch checkpoints captured evidence separately; a continuation retains its live client scope.',
 'browser.runWorkflow':'For persistent readiness reads, use the checkpoint and resultArtifact for preserved acquisition evidence. Inspect stepDiagnostic for readiness or wait state and cause. Continuations stay process-local.',
 'browser.diagnoseRoutes':'Counts distinguish retained evidence rows from unique redacted URLs. Hidden DOM declarations and observed responses have different provenance. Use details for individual evidence rows.',
 'browser.timedObservations':'Results are .steps read records with actual captureStartMs/captureEndMs/lateMs and source epochs; requested atMs is not exact-time execution. Inspect status, batchIncomplete and remainingSteps.',

 'browser.closeOwned':'Optional {verifyAbsent:true} checks the original creation before releasing its lease. Read closureEvidence for separate provider Page, native tab and group observations. Keep creationId for verifyOwnedTabClosure070. After a dialog decision returns, verify the original creation before repeating any close or dialog action.',
 'browser.reconcileFocusEmulation057':'Pass the unmodified original handle. Default is read-only; disable:true is a separate chosen action, with acknowledgeURLChange:true for changed URL. Cleanup is a reset, not exact restoration.',
 'browser.observeResponses':'Open result contains .handle; pass that handle to readResponses/closeResponses. Each completed record has its own .handle for body export.',
 'browser.openNetworkScope':'Open result contains .handle; pass that handle to networkSummary/networkDetails/closeNetworkScope.',
 'browser.prepareDownload':'Returns the Page download handle directly. Across JSON calls retain the updated .handle returned by typed downloadStatus/waitDownload/closeDownload.',
 'browser.openNetworkTrace':'Retain the entire returned trace handle, including .watch; pass it to readNetworkTrace/closeNetworkTrace.',
 'browser.prepareFieldDownload069':'Retain .downloadHandle and optional .popupHandle. Activate/inspect return an updated .downloadHandle; persist it across JSON calls.'
};
export const fieldRecipes069={
 'read-pdf-text':{purpose:'Read a selected page of an existing authorized PDF',guide:'docs/ARTIFACT059.md',
 tags:'PDF embedded text read extract document přečti přečíst stránku OCR viewer',
 steps:[
 {method:'browser.navigationStatus072',when:'browser-viewer',why:'Identify the original URL and viewer separately. The visible viewer may not expose text.'},
 {method:'browser.verifyDownloadArtifact',when:'authorized-download',why:'If the original file is not already local, use the download-file recipe for an authorized acquisition. Verify the selected file against the original.'},
 {method:'local.inspectBrowserArtifact',options:{kind:'fingerprint'},why:'Select the exact local path and compare source.sha256 to independent evidence of the intended document. A header or digest alone does not read the file.'},
 {method:'local.inspectBrowserArtifact',options:{kind:'pdf-text',page:1},requiredFields:['path','expectedSha256','page','kind'],why:'Pass path, the verified digest as expectedSha256, kind:pdf-text and a one-based page. Inspect analysis.state and analysis.text.'}
 ],limits:'One page of embedded text in extraction order. On unread or partial, preserve the source, digest and page. Inspect the rendering and use authorized local OCR for scanned pages. An unavailable reader leaves content unread.'},
 'scan-growing-list':{purpose:'Distinguish appended items from recycled rows',guide:'docs/RICH040_WORKFLOWS.md',
 tags:'infinite scroll growing list nekonečný seznam',
 steps:[
 {method:'browser.traverse',when:'items-appended',why:'Choose bounded pagination or scrolling. Check what new content was actually acquired.'},
 {method:'browser.traverseVirtualList',when:'rows-recycled',why:'Choose this route instead for a measured virtual list. Compare stable keys, values and expected order.'}
 ],limits:'A viewport, a repeated height and a quiet interval cannot prove completeness.'},
 'choose-tab':{purpose:'Distinguish a browser tab from a panel inside a page',guide:'docs/ACCESS_WORKFLOWS.md',
 tags:'přepnutí záložky karta switch tab panel',
 steps:[
 {method:'browser.tabs',when:'browser-tab',why:'Read current candidates in the attached session. Match the intended tab before claiming it.'},
 {method:'browser.claim',when:'browser-tab',why:'Claim the authorized target by its current identifier. This does not activate the tab in the foreground.'},
 {method:'browser.controlCandidates',when:'in-page-tab',why:'Inspect the tab control, its selected state, and associated panel.'},
 {method:'browser.semanticAction',when:'in-page-tab',why:'After identifying a unique authorized control, verify the selected panel after a single action.'}
 ],limits:'An in-page tab, a browser tab and a saved bookmark are different. This recipe does not manage bookmarks.'},
 'ambiguous-elements':{purpose:'Diagnose repeated labels, malformed IDs and incorrect target associations',guide:'docs/DOM_HARDENING057.md',
  tags:'duplicate ID IDREF ambiguous locator label naming unicode confusable shadow DOM form ownership wrong target',
  steps:[
   {method:'browser.preflight',why:'Inspect the live match count and optional candidate descriptions for the intended target.'},
   {method:'browser.inspectDOMHazards',why:'Check duplicate IDs, declared references, and separate label and Unicode observations in the correct tree.'},
   {method:'browser.observeAria',why:'Pass the same unique scope selector to compare a compact accessibility snapshot.'},
   {method:'browser.observeRetained082',when:'when-the-original-is-needed',options:{source:'aria'},why:'Use the same selector to keep the acquired original. Use readObservation082 with action:release for its handle when done.'}
  ],limits:'Point-in-time evidence. A label match or declaration does not authorize an action or identify an attack.'},
 'download-file':{purpose:'Download through a new tab, missing download GUID, and verify the explicit local file',tags:'download export popup blank GUID file reconcile stažení soubor',steps:[
  {method:'browser.prepareFieldDownload069',why:'Prepare Page observation and optional opener metadata before the selected action.'},
  {method:'browser.activateFieldDownload069',why:'One caller-selected click with operation ID; never retry from an unknown observer state.'},
  {method:'browser.inspectFieldDownload069',why:'Keep action, browser events, selected owned targets and explicit local artifact facts separate, including when no GUID exists.'},
  {method:'browser.closeDownload',why:'Release this owned observer when done.'},
  {method:'browser.closePopupWatch',why:'Release the optional original popup watch; do not close unrelated tabs.'}],limits:'Page events are not browser-wide download history or final-path evidence. Opener/name/size/hash do not prove causation.'},
 'observed-data':{purpose:'Observe a real response, save its body once, inspect locally; optionally freeze a selected request for a separate acquisition',tags:'response graphql request template capture observer data extraction odpověď',steps:[
  {method:'browser.observeResponses',why:'Passive future response metadata; choose actual source scope and budget.'},
  {method:'browser.readResponses',why:'Inspect records, identity, gaps and continuation; body/headers are not implicitly captured.'},
  {method:'browser.exportObservedResponse',why:'Export a selected retained response body to an explicit artifact without a new request.'},
  {method:'local.inspectFieldArtifact069',why:'Query already obtained local JSON without network access.'},
  {method:'browser.openNetworkTrace',why:'Only if the request shape is needed: deliberate raw/full trace retains all actually forwarded selected fields.'},
  {method:'browser.freezeObservedRead069',why:'Freeze one selected main-frame trace request into a new immutable sensitive template.'},
  {method:'browser.executeObservedRead069',why:'Optional separate explicit network action under a current read contract, not passive retrieval or automatic replay. Use selected source/echo/known-item checks; empty HTTP 200 is not proof of absence.'}],limits:'Do not infer read-only behavior from GET/POST or GraphQL name. Full diagnostics remain available; original artifacts are not silently filtered.'},
 'full-artifact':{purpose:'Keep complete acquired data, return small summaries, query/export later and resume after process restart',tags:'artifact JSON full complete retained query save restore restart velká úplná data',steps:[
  {method:'browser.readBatch',why:'Select source-bounded acquisition; coverage describes data never acquired.'},
  {tool:'devaiaye_result',why:'For MCP-retained output choose read/select/export/release; optional delivery budgets apply at the original call.'},
  {method:'local.inspectFieldArtifact069',why:'For a durable explicit CLI --output or exported file: hash, shape and selected query; no new HTTP request.'}],limits:'Process-local handles expire/restart; durable files differ. Successful export does not repair acquisition truncation. Selection may parse a large JSON tree.'},
 'coverage-routes':{purpose:'Compare object identities and sections, distinguish inaccessible lists from available detail representations',tags:'coverage completeness missing duplicate IDs sections route representation access úplnost chybějící',steps:[
  {method:'local.assessFieldCoverage069',why:'Separate namespace/type/section sets, native IDs, duplicates, missing IDs, continuation and known gaps.'},
  {method:'browser.discoverRepresentations',why:'Only when useful: inspect actually offered declarations in the selected source.'},
  {method:'local.summarizeFieldRoutes069',why:'Attach each observation to the actual object/representation/context/time; no whole-site verdict.'},
  {method:'local.assessAccessOutcome',why:'Keep login/paywall/challenge/unavailable/unknown observations separate.'}],limits:'Counts alone do not prove completeness; caller labels and observed routes do not authorize new access or an exhaustive crawl.'},
 'image-variants':{purpose:'Compare actual local image variants, dimensions, placeholders and duplicate bytes without losing object relationships',tags:'image photo original preview thumbnail 1x1 dimensions hash variants obrázek originál náhled',steps:[
  {method:'browser.imageSources',why:'Discover offered source declarations; a URL label is not proof of highest-quality original.'},
  {method:'local.summarizeFieldImages069',why:'Join explicit local file checks and header dimensions with native object/variant relationships.'},
  {method:'local.compareImageEvidence',why:'Use the existing small comparison directly when it already meets the task.'}],limits:'1x1/HTML are review signals, not proven causes. Metadata is not full decode. Do not guess or forge signed URLs.'},
 'resume-work':{purpose:'Continue a long browser task using existing owned resources and local evidence rather than replaying unknown effects',tags:'resume restart checkpoint lifetime expired observer lease continuation pokračování obnova',steps:[
  {method:'browser.recoverySummary',why:'Inspect retained operation/recovery evidence under the existing scope.'},
  {method:'local.inspectFieldArtifact069',why:'If a durable artifact already exists, inspect it without a new browser request.'},
  {method:'browser.readResponses',why:'If the original live handle is still usable, inspect its actual state; document-changed/expired do not mean the original action failed.'},
  {method:'browser.observeResponses',why:'Only if new data is needed: deliberately open a new current-document observer. This does not replay the action or recover history.'},
  {method:'browser.reconcileFocusEmulation057',why:'For an existing original bound focus-emulation handle, inspect same-document URL change; deliberate disable is separate and never a forged-handle release.'},
  {method:'browser.inspectFieldDownload069',why:'Observer expiry and local file availability are independent facts.'},
  {method:'local.readQueue061',why:'Inspect an existing durable acquisition checkpoint before choosing more work.'},
  {method:'browser.diagnoseFieldAction069',why:'On demand inspect relevant source/focus/target/syntax context without automatically changing focus.'}],limits:'A missing handle is not proof a prior action failed; stored templates/auth/document contexts can expire independently. Cleanup only owned resources.'}
};

Object.assign(fieldRecipes069,opencli073Recipes);

// Result routing in the existing catalogue; no independent method inventory.
export const fieldResultContracts079={
 'browser.openDiagnostics':{shape:'envelope',handlePath:'.handle',nextMethods:['browser.readDiagnostics','browser.closeDiagnostics']},
 'browser.observeResponses':{shape:'envelope',handlePath:'.handle',nextMethods:['browser.readResponses','browser.closeResponses']},
 'browser.openNetworkScope':{shape:'envelope',handlePath:'.handle',nextMethods:['browser.networkSummary','browser.networkDetails','browser.closeNetworkScope']},
 'browser.prepareDownload':{shape:'direct-handle',handlePath:'.',nextMethods:['browser.downloadStatus','browser.waitDownload','browser.closeDownload'],jsonContinuation:'Retain the updated .handle from typed status/wait/close results.'},
 'browser.openNetworkTrace':{shape:'direct-handle',handlePath:'.',nextMethods:['browser.readNetworkTrace','browser.closeNetworkTrace'],preserve:'Entire handle including .watch'},
 'browser.prepareFieldDownload069':{shape:'envelope',handlePath:'.downloadHandle',optionalHandlePath:'.popupHandle',nextMethods:['browser.activateFieldDownload069','browser.inspectFieldDownload069'],jsonContinuation:'Retain updated handles; never substitute an envelope for its handle.'}
};
Object.assign(fieldResultHints069,{
 'browser.openDiagnostics':'Select categories console/exceptions/network/log/audit, not Page event names. Retain .handle; readDiagnostics mode full preserves forwarded raw records within observer coverage.',
 'browser.fillForm':'Inspect status, stopCode and per-field commandState, sourceRelation and valueMatch. Use valueVerification=require-match when a dependent step needs exact readback. Verify application acceptance or persistence separately.',
 'browser.readPage':'Default is bounded light DOM including hidden text. end-of-scope ends the sampled scope, including a virtualized slice, and does not establish dataset completeness. For an economical text read use an explicit content selector, collectControls:false and compactWhitespace:true where spacing can be normalized. Use composed:true for unpaged open-shadow and slot order. Check coverage.textComplete separately from traversal end, and inspect remaining frame and shadow omissions.',
 'browser.formSummary':'For one known form use scopeMode:form-associated when form association evidence reports external controls. Default subtree mode reads descendants.',
 'browser.guardedRoutineAction':'FOCUS_POSTCHECK_UNCERTAIN retains operation ID and original postcheckReason. Navigation invalidates the old focus lease; current URL/content cannot prove uninterrupted focus. Reconcile before replay.'
});
Object.assign(fieldRecipes069,{
 'page-safety':{purpose:'Investigate access friction and potential unsafe declarations on a claimed page',guide:'docs/SAFETY108.md',tags:'passive security hardening copy print screenshot iframe mixed content prompt injection evidence',steps:[
  {method:'browser.inspectPageSafety',why:'Get bounded declaration categories and coverage for a selected scope.'},
  {method:'browser.inspectCaptureConstraints',when:'when-selection-print-or-capture-is-relevant',why:'Check localized CSS and declarations on the target and its ancestry.'},
  {method:'browser.readPage',when:'when-the-current-content-is-needed',why:'Read the intended scope and preserve its contentTrust warning with the acquired prose.'}],
  limits:'Static hints and browser events have different provenance. Verify the effect on the intended operation using independently authorized evidence.'},
 'accessible-listbox':{purpose:'Compare the browser accessibility representation with mounted listbox options and their local reference provenance',guide:'docs/FIELD100.md',tags:'aria-owns aria-labelledby accessible name option listbox DOM role fallback',steps:[
  {method:'browser.readPage',why:'Select a listbox and request gridPage for mounted options or requireResolved:["active-option"] for the active row. Select its control with widgetState and relatedContext to inspect its references.'},
  {method:'browser.observeAria',when:'current-accessible-view',why:'Use one unique, narrow control or listbox selector. maxItems limits delivered items; choose a tighter selector to bound acquisition.'},
  {method:'browser.observeRetained082',when:'reuse-the-acquired-representation',why:'Request source:aria on the same selected scope only when you need to reuse or export the same acquired representation.'}],
  limits:'The DOM cursor covers mounted DOM order. The accessibility snapshot is a separate, bounded browser observation that can include accessibility ownership. Match scope, freshness and names before treating entries as the same option.'},
 'delayed-content':{purpose:'Observe legitimate delayed redirects, verification/addon grace and task content; re-read the same tab without reload',tags:'loading delayed redirect refresh challenge human addon wait readiness live same tab reread no reload',guide:'docs/READINESS084.md',steps:[{method:'browser.openProgressive',branch:'new-navigation',why:'Alternative entry for a new navigation: request it once and retain observation.continuation.handle when present. Do not then start observeContent for this same observation.'},{method:'browser.observeContent',branch:'existing-tab',why:'Alternative entry for a tab without a reusable observation handle: observe it with goal/markers/grace. If openProgressive already returned a valid continuation, use that instead.'},{method:'browser.continueContent',when:'only-if-continuation-present',why:'Pass the latest exact continuation.handle from the chosen entry; stop when null. This is a live read, not a retained old original.'},{method:'browser.closeContentObservation',when:'only-if-observer-still-open',why:'Close only an outstanding observer handle; terminal results already end it. Leave the source page running.'}],limits:'A declared transition or helper candidate does not prove future success. Keep source/effect/coverage metadata; failed observation is not server failure.'},
 'timed-reading':{purpose:'Delay then read, or capture several ordered samples at explicit times',tags:'wait sleep delay timer schedule batch multiple samples arbitrary caller selected milliseconds',guide:'docs/TEMPORAL084.md',steps:[{method:'browser.delayedRead',why:'Explicit delayMs then one allowed read.'},{method:'browser.timedObservations',why:'Offset from start or after-previous delays, actual timestamps/lateness and source policy.'},{method:'browser.runWorkflow',why:'Existing journaled action plus waitDelay/read steps; uncertain effects are not automatically repeated.'}],limits:'Times are requested earliest sample times, not real-time scheduling guarantees. A returned wait does not establish task readiness; changed sources and partial results remain visible.'},
 'field-readiness':{purpose:'Separate source readiness, wrong frame, guest expiry and a real empty result',tags:'ready loading empty error challenge iframe guest expired navigation redirect',steps:[
  {method:'browser.navigationStatus072',why:'Keep requested/final URL, actual selected navigation status and provisional/unknown states separate. A prior response is not current content.'},
  {method:'browser.readPage',why:'Choose scope and budgets; inspect endReason, truncated, omissions and textOmitted/controlsOmitted when present. End-of-scope alone does not mean complete text. Optional owner hints do not read frames.'},
  {method:'browser.frameSummary',why:'When the main document is incomplete, discover the actual frame and select it explicitly; no automatic whole-site dump.'},
  {method:'browser.waitForState',why:'Use actual scoped ready/empty/error/loading/login/challenge markers. A Download word elsewhere or HTTP 200 is not readiness.'},
  {method:'browser.sessionAuth',why:'Compare current source-specific markers with previous observations; guest session expiry, login expiry and outage are different hypotheses.'}],limits:'Markers are caller-selected evidence, not universal classifiers. On an observed expiry use the service official entry through normal navigation if needed; do not reset cookies or repeat an unknown submission. Timed-out observations mean not settled, not empty.'},
 'focus-navigation':{purpose:'Reconcile an action whose strict focus postcheck became uncertain after navigation',tags:'focus guard navigation SPA URL redirect uncertain lease postcheck',steps:[
  {method:'browser.recoverySummary',why:'Preserve original operation ID/journal; do not repeat a command solely because its focus postcheck failed.'},
  {method:'browser.navigationStatus072',why:'Observe current document/URL and available navigation facts separately from command completion and focus continuity.'},
  {method:'browser.readPage',why:'Inspect the actual source and selected application outcome with explicit coverage.'},
  {method:'browser.releaseFocusLease',why:'Release the original invalidated lease; do not alter its document or URL.'},
  {method:'browser.acquireFocusLease',why:'Only before a further chosen action: acquire a fresh lease against the current document.'}],limits:'Strict default remains. Expected navigation is not proof of continuous focus or causality. actOn with a selected URL postcondition may serve another workflow but is not a replacement for the focus lease guarantee.'}
});
fieldRecipes069['download-file'].steps[2].why+=' After a timeout inspect the original handles and, if known, an explicit artifact.path before deciding any further action; completed command, missing event and verified bytes are independent.';
fieldRecipes069['download-file'].limits+=' A timeout does not establish failure; no automatic second click. Verify file format/hash/size where relevant; never infer a path from a suggested filename alone.';
fieldRecipes069['image-variants'].steps.unshift({method:'browser.visualSourceBundle079',why:'Optional bounded convenience bundle of existing image declarations, canvas dimensions and candidate original/download/permalink links; no automatic fetch or original-quality verdict.'});
Object.assign(fieldRecipes069,{
 'verify-result':{purpose:'Verify actual result identity, required fields and data contract after an apparently completed command',guide:'docs/FIELD080.md',tags:'stale results transient empty price stock query identity inconsistent settled verification',steps:[
  {method:'browser.navigationStatus072',why:'Keep requested/current URL, document and response observations separate; filters and URL alone do not establish matching records.'},
  {method:'browser.waitForState',why:'Choose a real result-level ready predicate and loading/blocked markers. Do not label a transient zero empty unless the source actually establishes finality. A ready result only certifies the selected predicate.'},
  {method:'browser.readPage',options:{textBlocks:true,compactWhitespace:true},why:'Read a small meaningful result/offer scope. Check expected query terms, record identity, required price/stock fields and all coverage flags against the acquired content. For raw spacing, leave these text options off.'},
  {method:'local.validateOutputContract073',why:'For structured acquired data, explicitly check required fields, equals/type, count and relationships. Validation does not acquire data or turn absent/unverified fields into facts.'}],limits:'No universal settled/empty detector, automatic action replay or cross-request atomic snapshot. Use chosen field/record contracts, not DOM stability or network-idle as a correctness guarantee. Library extract/readBatch routes remain available through their exact catalogue surfaces.'},
 'dependent-controls':{purpose:'Apply one chosen filter, inspect its effect, then explicitly bind the next dependent control',guide:'docs/FIELD080.md',tags:'select label value mismatch dependent SPA filter disabled rebind',steps:[
  {method:'browser.semanticControls',why:'Discover within the current small scope; prefer hints/none and add candidates/context only if needed. Inspect disabled/custom controls rather than assuming native select semantics.'},
  {method:'browser.fillForm',why:'For dependent SPA controls choose a single field, inspect sourceRelation and valueMatch, then bind the next action. After navigation reconcile via read-only evidence before writing again.'},
  {method:'browser.navigationStatus072',why:'Observe document/URL changes separately; original source guards are not relaxed.'},
  {method:'browser.waitForState',why:'Wait for the actually chosen next-control/result predicate, inspect it again, and deliberately start a fresh bound operation only if justified.'},
  {method:'browser.probePopupOptions',when:'when-the-dependent-result-is-an-option-popup',why:'Use the selected control and verify the associated root, returned options and coverage before acting. For a grid widget, use a targeted readPage with gridStructure to check the rendered rows and source.'}],limits:'No blind continuation after FORM_SOURCE_CHANGED, uncertain effects or a mismatched selection; no automatic Enter-to-click conversion or universal numeric filter meaning.'},
 'popup-continuation':{purpose:'Observe a possible new viewer before deciding whether the original action needs reconciliation',guide:'docs/FIELD080.md',tags:'popup opener viewer new tab borrowed ownership cleanup creation',steps:[
  {method:'browser.armPopups',why:'Open a scoped popup watch before the chosen action; retain the handle.'},
  {method:'browser.actOn',why:'Execute the one selected action with an explicit outcome condition; a popup may leave the original page unchanged. Reconcile an unmet/uncertain condition before repeating.'},
  {method:'browser.popupStatus',why:'Inspect original opener-associated observations and their coverage; timing/opener is not causality or ownership.'},
  {method:'browser.claimPopup',why:'Only for an observed selected target; the resulting claim is borrowed, not proof this task owns creation.'},
  {method:'browser.closePopupWatch',why:'Release the original watcher. Borrowed tabs are not closed by pretending they are owned.'},
  {method:'browser.verifyOwnedTabClosure070',why:'For a task-owned creation only, reconcile exact creationId before detach if close is uncertain. Unavailable original context remains unknown.'}],limits:'No forced remove outside the owned creation/connection. A scheduled Welcome close is not absent-observed; no automatic ownership transfer inferred from a link click.'},
 'offer-and-source-evidence':{purpose:'Preserve record/offer relationships, raw units and source representation without inventing a domain parser',guide:'docs/FIELD080.md',tags:'offer row unit raw evidence timestamp source signed URL image original',steps:[
  {method:'browser.readPage',why:'Select the actual offer/subrecord scope; preserve its parent association and raw price/quantity/lead-time text. Do not combine fields from different rows.'},
  {method:'local.validateOutputContract073',why:'Check the caller chosen structured record/offer identity and field relationships; retain raw values, units and coverage alongside normalization.'},
  {method:'browser.visualSourceBundle079',why:'When images matter, distinguish declarations/candidate links from rendered pixels, originals and verified local exports.'},
  {method:'local.inspectFieldArtifact069',when:'local-structured-json',why:'Select and verify the actual JSON artifact. Preserve observed time, representation/native ID and durable citation; protect temporary signed transport URLs.'},
  {method:'local.summarizeFieldImages069',when:'local-image',why:'Use the actual PNG or JPEG as a variant and retain its source identity. Request pixelSample only if visual variation would help select candidates.'},
  {method:'local.inspectBrowserArtifact',when:'local-pdf-font-html-or-script',why:'Select the bounded inspector for the observed PDF, font, HTML or script format. If the format is unknown, identify it before selecting a reader.'}],limits:'Metadata, rendered page, export offered, actual downloaded bytes and locally verified format/identity are different evidence. Shared upstream indexes are not automatically independent corroboration; no screenshot-as-original claim.'}
});
fieldRecipes069['field-readiness'].steps.find(s=>s.method==='browser.waitForState').why+=' A result-level size/name match and required fields may need further source-specific checks; a selected ready marker is not a universal finality verdict. See verify-result.';

fieldRecipes069['verify-public-document']={purpose:'Bind a publication, patent or thesis to its exact public revision and file',guide:'docs/FIELD100.md',tags:'thesis theses patent research science repository preprint arxiv dspace handle urn doi version revision exact original primary fulltext citation pdf bitstream export attachment appendix supplementary annex annexe annexes thèse mémoire dépôt recherche document příloha přílohy diplomové práce diplomová práce dizertace vědecký článek repozitář plný text presná verzia príloha doktorat praca magisterska załącznik wissenschaft dissertation schutzschrift anhang',steps:[
 {method:'browser.readPage',exampleOptions:{selector:'main',urlMode:'raw',linkContext:true,independentBudgets:true},why:'For an explicitly public record, observe its identifier, revision and exact file links. Narrow to the primary file or requested attachment if coverage.representations.links is incomplete. Use raw URL mode when public query parameters distinguish exports. Use path mode if the path alone binds the file identity or if the URL may contain private values.'},
 {method:'browser.observeContent',why:'After changing a result page, sort order, language or page size, observe the new record identifiers and required fields in the current result scope. Compare the declared result total, display cap and observed unique identifiers separately. A mounted heading or a transient zero does not establish a final result.'},
 {method:'browser.prepareDownload',why:'When an authorized download is needed, prepare a receipt before selecting the exact public file for the verified record and revision. Preserve a distinct receipt for each export or bitstream.'},
 {method:'local.inspectBrowserArtifact',why:'Use pdf for bounded PDF inspection, fingerprint for large-file byte identity, or oai-pmh for a local UTF-8 protocol response. Bind the receipt and exact public revision to the SHA-256. A viewer, transport status or matching MIME alone cannot prove file contents or API success.'}
],limits:'A citation or canonical URL can point to the newest version even when a historical record is visible. Shared title, DOI or Handle does not select a specific attached file. Do not retain private query values.'};
fieldRecipes069['verify-publication-relation']={purpose:'Verify the direction and authority of a correction, retraction, or review',guide:'docs/FIELD100.md',
 tags:'crossref doi updated-by update-to has-review retraction correction erratum oprava stazeni wycofanie artykułu Widerruf Publikation',
 steps:[
  {method:'browser.readPage',why:'Read the exact public DOI record or publisher notice. Bind the asserted direction, related DOI, relation date and source. If main is missing, verify the expected heading, preformatted record or other narrow region before reading more.'},
  {method:'local.indexResponseStructure073',when:'when-the-exact-public-DOI-response-is-JSON',why:'Inspect the retained structured response. Select the records by exact DOI and compare the update-to, updated-by or relation keys; treat has-review independently. Misses under a bounded scan carry no absence proof.'},
  {method:'browser.readPage',why:'Independently read the related DOI and the publisher notice. Compare claimed direction, both titles and identifiers, date and authority. Treat an absent relation as unverified, and distinguish review from correction or retraction.'}
 ]};
fieldRecipes069['inspect-player-transcript']={purpose:'Check native captions and page-rendered transcripts as different sources',guide:'docs/RICH040_WORKFLOWS.md',
 tags:'transcript caption youtube video prepis titulky untertitel',
 steps:[
  {method:'browser.mediaInfo',why:'Inspect the selected media element and its sampled playback and native text track state.'},
  {method:'browser.readPage',why:'If the player exposes a transcript or captions through its UI, inspect the specific visible control and associated panel. Record language, scope and partial results. A missing native track does not decide whether a page transcript exists.'}
 ]};
fieldResultHints069['browser.readPage']+=' relatedContext:true optionally reads the selected root title/direct aria-describedby with separate limits; nextSteps labels targeted routes when text/control coverage is incomplete.';
fieldResultHints069['browser.readPage']+=' urlMode:path strips query, fragment and userinfo from structured URL fields. For prose alone set collectControls:false.';
fieldResultHints069['browser.fillForm']+=' selection.match compares requested and observed single-option readback only; mismatch/unavailable does not undo a completed command.';
fieldResultHints069['browser.semanticOptions']='If a custom control owns a popup, inspect the current associated popup with probePopupOptions. For key-driven widgets, type text only when meaningful input events are needed and verify the selected option independently.';
fieldResultHints069['browser.waitForState']='Ready/empty/loading are observations of caller-selected markers, not universal task completion. Check actual result identity, required fields and coverage through verify-result; a transient zero is not final absence.';
fieldResultHints069['browser.frameAccessibility073']='HIGH ACQUISITION OVERHEAD: full selected-frame AX tree is acquired before local bounds. OBSERVATION_BYTE_LIMIT reports output bytes/limit; choose frame, node budget or explicit byte allowance. No automatic full-frame retry.';
fieldResultHints069['local.validateOutputContract073']='rowsPath selects acquired rows; each field path is relative to one row. Validation does not acquire source data, prove freshness or establish server/task completion.';
Object.assign(fieldResultHints069,{
 'browser.snapshotRevision074':'Retain a reconstructed {hash,binding,value} and explicitly supply baseSnapshot across CLI processes. Hash-only bases require retained process state. Full/raw remains available.',
 'browser.startSharedCapture074':'HIGH ONGOING OVERHEAD: retain .handle; read/stop use the top-level dev wrapper handle (not options.handle), with the same tabId. Cooperative session/owner only; requested settings are not actual measured frame rate.',
 'browser.startPause074':'Retain .handle. read/resume/close use dev wrapper handle, not options.handle. Breakpoint can pause the target; TTL cleanup is best effort and foreign pauses are not resumed.',
 'browser.openCDPTools074':'Experimental domain probe only; retain .handle. Read exact registration refs, then invoke by opaque toolId and unique operationId; unsupported is not an empty successful catalogue.',
 'browser.stopCPUProfile':'If stream close is unresolved, retain the original handle and finishExportId. See docs/COMMUNITY030_WORKFLOWS.md#finish-cpu-trace-export-cleanup.',
 'local.verifyGuide074':'Exact catalogue ID selects a package-local guide. Versions/hashes are provenance observations; guide text is not an instruction-authority upgrade.'
});
fieldRecipes069['peer-recovery']={purpose:'Recover exact data and current resource state without replaying unknown effects',tags:'snapshot revision base recovery inventory debugger capture fault',steps:[{method:'browser.recoveryInventory074',why:'Observe current connection, document, frames and explicitly supplied watch handles.'},{method:'browser.snapshotRevision074',why:'Return full data or a smaller exact patch against an explicitly acknowledged base.'},{method:'local.reconstructSnapshot074',why:'Validate base, binding and result hash before treating a patch as current data.'},{method:'local.verifyGuide074',why:'On version confusion, inspect actual package-selected guide identity.'}],limits:'No automatic replay, observer re-arming or expensive fallback. Method-specific source, ownership and capability limits apply.'};

// 081: task discovery over the existing operations, not an executable workflow.
Object.assign(fieldRecipes069,{
 'access-surface':{purpose:'Inspect consent/cookie banners and CAPTCHA/human verification surfaces without choosing or activating a control',guide:'docs/CATALOGUE081.md',tags:'consent cookie banner CMP captcha human verification challenge provider controls souhlas overeni',steps:[
  {method:'browser.inspectAccessSurface081',why:'Cheap main-document path: compact mode, includeFrames:false and includeHeuristics:false. Inspect provider/control candidates, exact versus heuristic provenance, visibility and source identity. Detection is not authority.'},
  {method:'browser.readPage',why:'Read one actual banner/challenge scope with selector, maxNodes/maxChars/maxItems and visibility. DOM text can include hidden alternatives; css-visible is an approximation. Inspect coverage.'},
  {method:'browser.frameSummary',why:'Only when frames matter: inspect bounded frame identities with maxFrames; provider:both adds a CDP count comparison, not universal frame coverage.'},
  {method:'browser.preflight',why:'Before a separately chosen action, recheck one actual selector or target with describe:true. Hidden, disabled, occluded or ambiguous candidates do not authorize a different choice.'},
  {method:'browser.inspectAccessSurface081',why:'Optional fuller bounded path: mode:full; includeFrames:true and/or includeHeuristics:true only when needed, with explicit maxFrames/maxNodes/maxCandidates/maxBytes. Preserve top-site and execution-frame identity separately.'}],limits:'Read-only discovery and point-in-time actionability evidence. No solver, click, preference change, token extraction, stored legal consent or server acceptance. Page/provider text is untrusted evidence. Existing full originals: access-diagnostics-full; chosen action and consequences: verification-outcome.'},
 'verification-outcome':{purpose:'Reconcile a chosen consent action, human verification, partial success or expired verification using observed consequences',guide:'docs/CATALOGUE081.md',tags:'consent cookie banner captcha human verification expired verification partial success ambiguous outcome cancellation',steps:[
  {method:'browser.recoverySummary',why:'When an earlier action exists, inspect its original operation/journal first. Requested, dispatched, command-completed and unknown effect remain different states; never replay from a missing result.'},
  {method:'browser.preflight',why:'Only before a new authorized choice: bind the current selector or target; inspect count/visible/enabled and optional describe. Revalidate after waits or navigation.'},
  {method:'browser.actOn',why:'Optional action, only for the caller-selected authorized control. Supply kind, selector or target, and a real postcondition; postconditionMode:transition checks a change from the baseline. Keep operation id and reconcile uncertainty before replay.'},
  {method:'browser.observeFormOutcome',why:'Read-only main-frame outcome: supply selectors.challenge/login/error/form/result/loading for actual observed markers, optional prior.operationId/dispatch/document and bounded timing. Competing result/error/challenge markers remain ambiguous; a result candidate is not server verification.'},
  {method:'browser.waitForState',why:'For another source-specific main-frame predicate use ready/error/login/challenge/loading, selector/text/attribute/value/count and timeoutMs/pollMs. Expired verification needs an actual selected marker, not a timeout inference.'},
  {method:'browser.sessionAuth',why:'Only for authentication/session questions: selectors.loggedIn/login/expired and optional previous compare UI indicators. A challenge-expired message is not automatically login/session expiry.'}],limits:'No automatic challenge solution or consent choice. Main-frame outcome/wait/auth methods do not silently follow discovered child frames. UI disappearance, a hidden success marker, HTTP 200 or command completion cannot establish stored consent, accepted verification tokens or server success. On unresolved identity/effects inspect before a new action.'},
 'access-diagnostics-full':{purpose:'Deliberately inspect original diagnostics when a consent/verification surface is unexplained',guide:'docs/CATALOGUE081.md',tags:'consent cookie banner captcha human verification raw full original diagnostics extension interference',steps:[
  {method:'browser.openDiagnostics',why:'Optional bounded future observation: choose actual sources categories console/exceptions/network/log/audit and capacity/maxBytes/ttlMs. Retain .handle; no historical recovery.'},
  {method:'browser.readDiagnostics',why:'Read the original diagnostics .handle with options mode:full, after and limit for raw forwarded records. Compact remains available; full preserves sensitive raw data within observer coverage.'},
  {method:'browser.openNetworkTrace',why:'Separate deliberate HIGH COST capture: acknowledgeCost:true and explicit capacity/maxBytes/ttlMs. includePayloads/allNetworkEvents expand collection only when selected; retain the entire direct trace handle including .watch.'},
  {method:'browser.readNetworkTrace',why:'Read the original trace handle with acknowledgeCost:true, after and limit. This is the raw trace route; it has no mode:full option. Preserve dropped/reset/continuation and acquisition limits.'},
  {method:'browser.addonInterference',why:'If extension interference is a real question, supply same-target traceHandle and acknowledgeCost:true, optionally an actual inventory. Request failures are scoped observations, not proof of extension causation.'},
  {method:'browser.closeDiagnostics',why:'Release only the original owned diagnostics observer.'},
  {method:'browser.closeNetworkTrace',why:'Release only the original owned network trace; stopping capture does not retract data or cancel unrelated jobs.'}],limits:'Optional diagnostic branches, not a required sequence or automatic expensive retry. Full means original forwarded records within selected coverage, not complete browser/server history. Raw events may contain sensitive content. No new navigation, solver, preference reset or automatic replay is implied.'},
 'cancel-owned-work':{purpose:'Separate cancellation request, actual job state, already dispatched effects and observer cleanup scopes',guide:'docs/CATALOGUE081.md',tags:'cancellation cancel stop scopes requested acknowledged stopped already dispatched effect unknown interruption cleanup',steps:[
  {method:'browser.recoverySummary',why:'Inspect retained session jobs and operation evidence with maxItems and optional checkBrowser:true; browserChecked:false is stored evidence only.'},
  {method:'browser.cancelBrowserJob',why:'For one original owned job handle, request cooperative cancellation. Use the handle wrapper shown by the catalogue; no synthetic cancel flag on unrelated operations.'},
  {method:'browser.readBrowserJob',why:'Read that same original handle to distinguish requested/acknowledged stop from observed job state and effect uncertainty. A terminal/stopped job can already have dispatched effects.'},
  {method:'browser.closeBrowserJob',why:'Release the original job resources only after considering its reported state; closing is not rollback or server transaction cancellation.'},
  {method:'browser.closeOwnBrowserJobs',why:'Optional broader cleanup only within this session owned jobs; use maxItems/cursor and follow nextCursor with coverage awareness. Preserve foreign clients, borrowed tabs and unrelated listeners.'}],limits:'Cancellation is cooperative; request acknowledgement, unavailable handle, navigation or expiry does not prove execution stopped. Job execution, response/network observers, data collection and any external transmission are separate scopes. Close observer handles via their own exact methods; reconcile already dispatched/unknown effects before more work.'}
});
Object.assign(fieldResultHints069,{
 'browser.inspectAccessSurface081':'Read-only bounded candidates and source identities; compact default is cheap main-document inspection. Full/opt-in frames/heuristics preserve stated coverage, not universal detection. No control activated or server effect checked.',
 'browser.observeFormOutcome':'Caller-selected main-frame visible markers only. Result plus blockers or competing blockers is ambiguous; prior metadata is caller-supplied. applicationVerification remains not-checked; no automatic replay.',
 'browser.sessionAuth':'selectors.loggedIn/login/expired describe main-document UI indicators. Challenge expiry and session expiry are separate hypotheses; no server session truth or expiry time inferred.',
 'browser.cancelBrowserJob':'Original owned job handle; cooperative cancellation requested is separate from stopped execution, already dispatched effects and rollback.',
 'browser.readBrowserJob':'Original handle/current source required. Read reported state and effect uncertainty separately; unavailable does not mean cancelled or failed.',
 'browser.recoverySummary':'Global session operation: options maxItems/checkBrowser. Retained job evidence and current-browser checking are explicitly separate; reconcile unknown effects before replay.'
});

Object.assign(fieldRecipes069,{
 'same-tab-recheck':{purpose:'Recheck a specific pending goal or uncertain action effect without replaying it',guide:'docs/FIELDWORK090.md',tags:'postcondition timeout same tab missing selector transition baseline refresh transport',steps:[
  {method:'browser.waitForState',why:'After reconfirming the same claim, reuse a specific original predicate with a suitable read-only budget. Map action url to expectedURL. Compare with the recorded baseline before attributing a new effect.'},
  {method:'browser.continueContent',when:'only-if-live-continuation-present',why:'Continue the existing observation within its original long-lived client and deadline. No reload or action replay.'},
  {method:'browser.navigationStatus072',when:'when-http-or-document-evidence-matters',why:'Compare retained navigation response and current document metadata by scope; unavailable headers and changed identities remain visible.'}],limits:'A state may already have held. Timeout, a later match or HTTP success alone do not establish server effect. No automatic retry.'},
 'bounded-table-reading':{purpose:'Choose a supported table size and read relevant records with bounded pagination',guide:'docs/FIELDWORK090.md',tags:'table results pagination semanticOptions select page size rows filter',steps:[
  {method:'browser.semanticOptions',why:'Inspect the actual page-size selector, available values and current selection. Keep the current size when it already suits the task.'},
  {method:'browser.readPage',why:'Narrow the legitimate source query if useful, then read a relevant table scope. Compare bounded pagination with filtering the already acquired rows.'}],limits:'Page size, server query scope and local filtering are separate. Reading a sample never establishes full result coverage.'},
 'retained-observation':{purpose:'Reuse compact/full or selected views from the same acquired original',guide:'docs/guides/observation-evidence.md#scoped-observation',tags:'original snapshot retained compact full same source immutable paging query',steps:[{method:'browser.observeRetained082',why:'Choose actual source/selector/mode; explicitly retain the full acquired representation alongside compact output. Retention costs memory and serialization; inspect its availability and expiry.'},{method:'browser.readObservation082',why:'Use action:metadata/read/query/export/full/release with the original handle in options; no new browser acquisition. Full requires cost acknowledgement. Query uses the existing retained result contract.'},{method:'browser.readPage',why:'For another task-focused acquisition choose an explicit relevant selector; do not call it the same snapshot.'}],limits:'Owning client/session and process-local expiry apply. A new page read is a new observation, not expansion of the prior one.'},
 'nonsemantic-controls':{purpose:'Find ordinary or custom controls when semantic approximation is incomplete',guide:'docs/READERS082.md',tags:'nonsemantic custom LI icon SVG canvas control candidate missing semantic CSS locator hidden visibility',steps:[{method:'browser.controlCandidates',why:'Use detail:evidence on a bounded region for icon, tooltip, nearby row and geometry clues. Inspect coverage and avoid treating a picture as a confirmed control.'},{method:'browser.semanticControls',why:'Inspect bounded controls with includeCandidates:true and context where useful; this is not a computed accessibility-tree guarantee.'},{method:'browser.readPage',why:'Inspect the actual selected UI subtree when roles/names miss ordinary markup; preserve identity and coverage.'},{method:'browser.preflight',why:'Inspect one explicitly selected candidate and its actual count/rendering/hit evidence. Do not automatically substitute a similar hidden control.'}],limits:'Candidates and heuristics are observations; user choice and real permissions remain authoritative.'}
});

fieldRecipes069['nontext-content']={purpose:'Interpret a text-poor page without assuming an empty application',guide:'docs/READERS083.md',tags:'canvas svg video embed nontext empty whitespace text graphics map 3D media',steps:[{method:'browser.readPage',why:'Optionally set visualContentHint:true to collect bounded nontext element counts in the existing selected-scope traversal. Counts are DOM presence, not rendered pixels, loaded media or model completeness.'},{method:'browser.visualSourceBundle079',why:'Inspect a selected actual visual subtree when needed; preserve its DOM/source limits and costs.'},{method:'browser.captureParityVisual',why:'Deliberately capture the intended viewport, element or expanded page when pixels matter; consult output, source and cost requirements. This is no automatic heavy fallback.'}],limits:'Scope/scan caps and hidden/unrendered DOM remain visible. No model path is guessed, no automatic screenshot taken and no page interaction implied.'};
fieldRecipes069['geospatial-fieldwork']={purpose:'Distinguish map presentation, layer metadata and actual acquired geospatial data',guide:'docs/FIELD100.md',tags:'GIS map WMS WMTS STAC OpenSearch imagery satellite tile data export',steps:[
 {method:'browser.readPage',options:{visualInventory:12,frameOwnerHint:true},why:'Inspect the claimed document for map canvases, SVG and frame owners. The CSS boxes describe layout only.'},
 {method:'browser.map053State',why:'Inspect the visible map and observed layers. Use scoped controlCandidates or captureVisual if the state is rendered without ordinary controls.'},
 {method:'browser.discoverRoutes',why:'Find documented protocol or service links in the scoped source. Confirm the provider contract for layer identifier, CRS, extent, time and image format.'},
 {method:'browser.downloadMediaAsset',why:'For an authorized known GET, acquire one bounded capabilities, metadata or image representation. Verify format, dimensions, time scope and response completeness before interpreting it.'},
 {method:'browser.navigationStatus072',why:'If the original navigation reported a native download, inspect its existing receipt and file before any further request.'}
],limits:'Keep visual export, catalogue metadata and original measured data distinct. A viewport does not establish data coverage, rights or licence.'};

const panelCapture=[
 {method:'browser.captureParityVisual',branch:'main-document-panel',when:'only-when-rendered-pixels-matter-and-the-panel-is-in-the-main-document',
  options:{mode:'element'},requiredFields:['selector'],why:'Pass a unique selector for the selected main-document panel and a fresh output path. Verify the expected state in the captured pixels.'},
 {method:'browser.captureParityVisual',branch:'embedded-panel',when:'only-when-rendered-pixels-matter-and-the-panel-is-in-a-verified-child-frame',
  options:{mode:'clip'},requiredFields:['clip'],
  binding:{option:'clip',from:'browser.readFrame050',field:'geometry.clip',select:'geometry.state observed for the same selected frame and panel',when:'embedded-panel'},
  why:'Pass the observed geometry.clip in main-viewport CSS pixels from the same frame and panel read, plus a fresh output path. Skip if geometry is unavailable or the source or layout changed. Verify the selected content in the resulting pixels.'}
];
const embeddedPanelRead={method:'browser.readFrame050',branch:'embedded-panel',when:'with-the-selected-child-read-target',
 options:{visualInventory:12,textBlocks:true,compactWhitespace:true,independentBudgets:true,viewportGeometry:true},requiredFields:['selector'],
 binding:{option:'target',from:'browser.frameSummary',field:'frames[].readTarget',select:'receipt for the selected embedded panel',when:'embedded-panel'},
 why:'Pass the selected frame receipt and a narrow CSS panel selector. The optional viewportGeometry request supplies current main-viewport coordinates for the embedded-panel capture; omit it for text-only inspection.'};
const panelRoutes={method:'browser.diagnoseRoutes',when:'when-source-or-tile-evidence-is-needed',options:{includePerformance:true},
 binding:{option:'frameTarget',from:'browser.frameSummary',field:'frames[].readTarget',select:'same receipt passed to browser.readFrame050 as target',when:'embedded-panel'},
 why:'In the embedded-panel branch, pass the same frame receipt used by readFrame050. In the main-document branch, omit frameTarget. Compare passive route evidence with current panel identity and any separate capture.'};
fieldRecipes069['geospatial-fieldwork'].steps.splice(2,0,
 {method:'browser.frameSummary',when:'when-the-map-is-embedded',options:{includeReadTargets:true,maxFrames:12},why:'Identify the child document that owns the map before inspecting its panel.'},
 embeddedPanelRead,
 ...panelCapture);
fieldRecipes069['visible-viewer-evidence']={purpose:'Identify the relevant archive or map panel and verify its current view',guide:'docs/FIELD100.md',tags:'archive viewer IIIF map rendered panel canvas visual evidence current image tiles state',steps:[
 {method:'browser.readPage',options:{visualInventory:12,frameOwnerHint:true,textBlocks:true,compactWhitespace:true,independentBudgets:true},why:'Read the smallest region with the current page or layer indicator and the visible viewer. Compare scoped candidate boxes and owner heading/label hints. Repeat the read in the current document if layout changes; keep the claimed source and scope.'},
 {method:'browser.frameSummary',when:'when-the-viewer-is-embedded',options:{includeReadTargets:true,maxFrames:12},why:'Identify the child document that owns the viewer.'},
 embeddedPanelRead,
 ...panelCapture,
 {method:'local.summarizeFieldImages069',when:'when-pixel-variation-is-useful',options:{pixelSample:true},why:'Use the actual captures as separate variants. Check dominantColourShare and optionally pixelRegions for near-uniform panels. Record the frame, panel selector, CSS box, scale and capture times. Repeat the baseline until the panel settles. Compare the same box after one action and confirm its layer, page number or row keys independently. Verify the expected document, page number or map layer separately.'},
 panelRoutes
],limits:'A selected DOM area, canvas backing dimensions, resource clues and observed pixels answer different questions. Escalate to capture only when inspection needs pixels.'};

fieldRecipes069['compare-product-offers']={purpose:'Compare the observed price and availability of the same product variant',guide:'docs/FIELD100.md',tags:'product offer comparison shop SKU EAN variant price VAT tax availability supplier switch branch stock pickup delivery cena ceny cen porovnat srovnat porównaj Preis Preise Preisvergleich prezzo prezzi prix sklad prodejna pobočka',steps:[
 {method:'browser.readProductOffer',
  why:'Choose the exact card and separate SKU/EAN, selected variant, price, tax, stock and pickup fields. Use verifyOffer for an explicit identity and currency check before comparing or admitting a batch step. Use priceLocale when known. Observe native ARIA or explicit price parts when visible text loses the separation between whole amount and fraction.'},
 {method:'browser.readPage',when:'when-the-current-card-or-access-state-is-unclear',requiredFields:['selector'],
  options:{visibility:'css-visible',textBlocks:true,compactWhitespace:true,collectControls:false,urlMode:'path',maxNodes:500,maxChars:1500},
  why:'Start with an observed narrower region or a bounded body read if the expected main area is empty. Check for the expected product, loading, login or challenge evidence in the same claimed tab. HTTP success and access markers leave the product goal separate.'},
 {method:'browser.readProductOffer',when:'when-narrowing-unresolved-claims-or-after-a-separately-chosen-variant-change',
  binding:{option:'selector',from:'browser.readProductOffer',field:'selector',select:'same current card on the same claimed tab',when:'same-card-recheck'},
  why:'Use the targeted nextStep and check the same SKU/EAN, current selection or an explicitly public variant query key. Compare the observed label, value and individual stock scopes before attributing an effect. For repeated selections supply an independent generationReference. Match stock-seller to the requested seller when a card contains several offers.'}
],limits:'Point-in-time site claims for one main-document card. Label meaning, offer identity across sites and permission decisions remain with the caller.'};

export const scopedFieldRecipes069={
 'geospatial-fieldwork':{goalCoverage:{
  state:'partial',preserves:['Inspect the map and its visible controls and pixels.','Inspect route declarations and existing Resource Timing.'],
  omits:[
   {method:'browser.downloadMediaAsset',goal:'Acquire a selected capabilities, metadata or image representation.',next:'Check the exact transfer route and its provider requirements separately for the documented resource.'},
   {method:'browser.navigationStatus072',goal:'Check a receipt for a native download from the original navigation.',next:'If the original navigation reported a download, query its saved attempt separately. Native status or file path may be unavailable on this provider.'}
  ]
 },steps:[
  {method:'browser.readPage',options:{visualInventory:12,frameOwnerHint:true},why:'Inventory visible candidates and frame owners without collecting a full screenshot or fetching resources.'},
  {method:'browser.frameSummary',when:'when-the-map-is-embedded',options:{includeReadTargets:true,maxFrames:12},why:'Identify the child document that owns the map. A frame owner in the top DOM alone does not establish that mapping.'},
  embeddedPanelRead,
  {method:'browser.controlCandidates',when:'when-the-controls-are-in-the-claimed-page',why:'Choose a bounded map or toolbar region to inspect controls. Verify any later map action with independent state or pixels.'},
  ...panelCapture,
  panelRoutes
 ]},
 'delayed-content':{steps:[
  {method:'browser.open',branch:'new-navigation',options:{waitUntil:'commit'},why:'Open once using ordinary navigation. Retain its owned tab ID, even if navigation needs reconciliation.'},
  ...fieldRecipes069['delayed-content'].steps.slice(1)
 ]},
 'popup-continuation':{steps:[
  {method:'browser.routineAction',why:'Use an explicit observePopupMs on the one intended action. Reconcile an uncertain outcome before repeating.'},
  {method:'browser.claimScopedPopup',when:'only-with-a-current-returned-reference',why:'Pass the selected popupObservation.references[].ref on the original opener claim.'},
  {method:'browser.readPage',when:'only-on-borrowed-popup',tabIdFrom:'/lease/tabId',why:'Use /lease/tabId from claimScopedPopup to read the borrowed window.'},
  {method:'browser.closeScopedPopup',when:'only-if-closure-is-intended-and-the-opener-reference-is-current',why:'Use the original opener tab and its current popup reference, with acknowledgeClose:true and closeBorrowed:true, before releasing the borrowed claim. An expired or ambiguous reference calls for independent verification, never closing a tab by URL match.'},
  {method:'browser.release',when:'when-done-and-the-borrowed-claim-is-still-active',tabIdFrom:'/lease/tabId',why:'Release that borrowed claim on the same session and leave its Page open. Other claims remain active.'}
 ]}
};
