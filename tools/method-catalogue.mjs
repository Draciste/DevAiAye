const cost = (schema, context, output, repeats) => ({schema, context, output, repeats});
const entries = [
 ['routine.actions','interact','conditional',['state'],['interaction'],['claimedTarget','explicit-action'],false,'Typed pointer, keyboard and history actions; delivered input does not establish application or server success. docs/PARITY045_WORKFLOWS.md.'],
 ['routine.forms','interact','conditional',['state'],['interaction'],['claimedTarget','explicit-fields'],false,'Ordered form stages report per-field outcomes; no automatic submission. docs/PARITY045_WORKFLOWS.md.'],
 ['routine.targets','discover','conditional',['node-details'],['none'],['claimedTarget'],false,'Bounded target search and snapshot; role/name approximation is not a complete accessibility tree and snapshot collection precedes truncation. docs/PARITY045_WORKFLOWS.md.'],
 ['routine.test-tools','diagnostics','conditional',['state','events','page-image'],['selected-test-operation'],['claimedTarget','explicit-test-scope'],true,'Selected mocks, storage, clipboard, captures, accessibility and trace tools have distinct scope, cost and permissions; consult each contract. docs/PARITY045_WORKFLOWS.md.'],
 ['addon.inventory','discover','conditional',['records'],['none'],['claimedTarget','management-capability'],false,'Profile-level inventory is conditional on bridge permission; limited bridge visibility is not an empty installed list. docs/SERVICE046_WORKFLOWS.md.'],
 ['addon.operation','interact','conditional',['state'],['profile-change'],['claimedTarget','management-capability','explicit-addon-and-operation','acknowledgement'],true,'Profile-level enable, disable or uninstall subject to native permissions and policy; reconcile uncertain effects before retry. docs/SERVICE046_WORKFLOWS.md.'],
 ['addon.interference','diagnostics','conditional',['events'],['none'],['claimedTarget','existing-trace','cost-acknowledgement'],false,'Selected trace-derived extension evidence and failure counts do not identify the cause of blocked requests. docs/SERVICE046_WORKFLOWS.md.'],
 ['session.auth-hints','diagnostics','conditional',['state'],['none'],['claimedTarget'],false,'Visible sign-in and caller-selected state hints; ambiguous observations and HTTP failures do not prove session expiry. docs/SERVICE046_WORKFLOWS.md.'],
 ['session.focus-guard','interact','conditional',['state'],['interaction'],['claimedTarget','focus-lease','explicit-action'],false,'Cooperative focus checks guard selected actions; they are not an atomic OS lock and cannot undo an already dispatched action. docs/SERVICE046_WORKFLOWS.md.'],
 ['service.routes','discover','conditional',['representations'],['none'],['claimedTarget'],false,'Passive observed and supplied service declarations; candidates are not verified endpoints or authorization. docs/SERVICE046_WORKFLOWS.md.'],
 ['workflow.preflight','inspect','conditional',['state'],['none'],['claimedTarget','explicit-plan'],false,'Source-bound workflow preview does not validate every method argument or establish authorization. docs/BATCH047_WORKFLOWS.md.'],
 ['workflow.run','interact','conditional',['records','state','recovery-state'],['strategy-dependent'],['claimedTarget','explicit-plan','allowed-step-effects'],true,'Sequential read, guarded or durable workflow with explicit effects; uncertain actions need reconciliation, and checkpoints do not establish exactly-once server behavior. docs/BATCH047_WORKFLOWS.md.'],
 ['workflow.recovery','local','conditional',['recovery-state'],['local-write'],['existing-checkpoint','explicit-operation'],false,'Selected checkpoint inspection, control and reconciliation; resume request does not itself launch a workflow. docs/BATCH047_WORKFLOWS.md.'],
 ['ai.analyze','local','current',['evidence','state','diff','recovery-state'],['none'],['scoped-evidence'],false,'Offline coverage/outcome/freshness/representation/provenance/progress/locale and recovery qualification; caller evidence is not browser attestation. docs/AI044_WORKFLOWS.md.'],
 ['ai.observe','extract','conditional',['evidence','records','diff'],['none'],['claimedTarget','explicit-query'],false,'Bounded source-checked DOM/ARIA-attribute observations with selected dependency refresh; no implicit whole-service absence or completeness.'],
 ['ai.progress','diagnostics','conditional',['events','environment-state'],['sampling'],['claimedTarget'],false,'Explicit native lifecycle plus selected renderer/host observation; per-clock-domain history, no automatic root-cause or retry.'],
 ['ai.qualify','diagnostics','conditional',['environment-state'],['selected-probes'],['claimedTarget','explicit-checks'],false,'Scoped operation qualification and environment invalidation; selected small graphics probes, WebGPU/API and media declarations separately qualified.'],
 ['ai.recovery','local','conditional',['recovery-state'],['local-write'],['claimedTarget','task-data'],false,'Budgeted task capsule over existing handoff; unknown effects/source mismatch stay pending, no replay or restored authority.'],
 ['dev.media','diagnostics','conditional',['state','events','timing'],['observe'],['claimedTarget','explicit-media-or-app-reference'],false,'Player/cue/frame clocks, exact codec capability, explicit RTC stats and conditional WebAudio. Temporal counters do not establish audible sound, physical display or hardware decode.'],
 ['dev.rich-app','extract','conditional',['records','state'],['app-api-call-if-selected'],['claimedTarget','explicit-app-reference','acknowledgement'],true,'Bounded MapLibre-like, scene/raycast, graph/plot and model/job adapters; loaded/visible model is not complete server data. Source/version contracts and acknowledged actions remain explicit.'],
 ['dev.virtual','extract','conditional',['records','events'],['scroll'],['ownedTarget','stable-ids','version-and-end-contract'],true,'Version-bound traversal with overlap/end evidence and conditional scroll restoration. Not a general infinite-list or server completeness proof.'],
 ['dev.layered','diagnostics','conditional',['timing','environment-state'],['sampling'],['claimedTarget','selected-diagnostic-scope'],true,'Page/tab/client and opt-in host CPU/memory/NVIDIA aggregate samples. Selected sections only, timing/coverage limits, no causal attribution or automatic child attachment.'],
 ['asset.acquire','export','conditional',['response-body'],['new-get','local-write'],['explicit-url','fresh-output','request-acknowledgement'],true,'Streaming browser-context or explicit local HTTP acquisition; validated resume, resource/validator/representation identity and partial receipts. Browser route has per-chunk bridge cost; no automatic auth transfer.'],
 ['asset.collect','export','conditional',['records','response-body'],['new-get','local-write'],['selected-manifest','budgets','cost-acknowledgement'],true,'HLS/DASH/glTF dependency ledgers and bounded live windows. Unsupported addressing, gaps and missing selected tracks remain partial; listed bytes are not decoded content or server intent.'],
 ['asset.inspect','local','conditional',['records','state'],['local-file-read','subprocess-if-selected'],['local-artifact','compatible-tools','decode-cost-acknowledgement'],true,'Local ffprobe/FFmpeg/MP4 boundary checks and explicit expected fields; selected full decode, remux/transcode provenance. Not perceptual quality or authentication of publisher originals.'],
 ['numeric.compare','local','current',['diff'],['none'],['explicit-reference','units-and-tolerances'],false,'Typed nested-array/exact-ID and numeric-tolerance comparison. Independent reference correctness is caller responsibility; no implicit unit conversion.'],
 ['dev.diagnose','diagnostics','conditional',['node-details'],['none'],['claimedTarget'],false,'On-demand scoped DOM/focus/CSS/current-observation evidence; causes remain observed, suspected or unknown.'],
 ['dev.targets','extract','conditional',['records','node-details'],['interaction-if-selected'],['claimedTarget','sameSource'],false,'Exact raw values linked to expiring original DOM nodes; deterministic matching and revalidation, explicit synthetic/trusted actions and postconditions.'],
 ['dev.visual','inspect','conditional',['page-image','node-details'],['none'],['claimedTarget'],true,'Representation diagnosis, actual viewport PNG with coordinate/DPR evidence; not source bytes or future action proof.'],
 ['dev.styles','inspect','conditional',['node-details','diff'],['enable-shared-domain'],['claimedTarget'],true,'Native matched/computed styles with observed/cached stylesheet provenance; no complete cascade or winning-rule promise.'],
 ['dev.input','interact','conditional',['state'],['interaction','local-file-read'],['claimedTarget','explicit-source','acknowledgement'],false,'Bounded binary/directory upload, synthetic drop, exact editor/selection and conditional IME. Native OS pickers and physical IME remain distinct.'],
 ['dev.environment','diagnostics','conditional',['environment-state'],['emulation'],['ownedTarget','reset-acknowledgement'],false,'Explicit owned-target scenario and source-checked reset; unknown previous overrides cannot be claimed exactly restored.'],
 ['dev.webtools','discover','conditional',['representations','state'],['invocation-if-selected'],['claimedTarget','origin-and-schema'],false,'Page-advertised API inventory and acknowledged typed execution with cancellation where supported; page tools are untrusted, native availability separate.'],
 ['dev.debug','diagnostics','conditional',['events','profile','source-map'],['observe','profiling-if-selected','trusted-log-expression'],['claimedTarget','scope-and-cost-acknowledgement'],true,'Cookie/cache/SW reason metadata, resources, source maps, own logpoints and explicit CPU capture backend; Tracing may be browser/process-wide.'],
 ['dev.jobs','interact','conditional',['state','recovery-state'],['trusted-function-if-started'],['ownedTarget','sameSource'],false,'Async owned jobs, progress, cooperative stop, explicit outcome verification and handoff; cancelling a wait is not rollback.'],
 ['dev.measure','local','current',['measurements'],['none'],['explicit-measurement','accepted-output'],false,'Observed native-call/elapsed/own-memory metrics and exact selected output receipts; no inferred billed-token or causal speedup claim.'],
 ['dom.watch','diagnostics','conditional',['events'],['observe'],['currentDocument','claimedTarget'],false,'Explicit one-root isolated-world signal/content journal; TTL, gaps/drops and callback-time limits. Content requires acknowledgement; no automatic capture.'],
 ['trace.explain','local','current',['events'],['none'],['retainedTrace'],false,'Origin-only request-hop explanation from one identified trace read; no URL/time guessing, blocker attribution or replay.'],
 ['structure.json','local','current',['node-details'],['none'],['localJSON'],false,'Bounded JSON structure/pointers/types; property names may be sensitive, scalar values require acknowledgement. No fetch or code execution.'],
 ['scope.summary','diagnostics','current',['network-summary'],['none'],['existingObserver'],false,'On-demand retained request-hop/domain outcomes with PSL provenance, overlap/loss and no wire-connection or blocker score claim.'],
 ['health.page','diagnostics','current',['timing','environment-state'],['none'],['currentDocument'],false,'One navigation/paint snapshot; optional CDP JS heap, not process/GPU/page total memory. No polling or heavy measurement.'],
 ['doctor','diagnostics','current',['environment-state'],['none'],['localRuntime'],false,'AI/user-invoked only; optional existing connection and claimed target checks. No automatic hook, attach or repair.'],
 ['work.routes','discover','current',['representations'],['none'],['currentDocument'],false,'Passive bounded DOM/optional Performance, observed traffic and provided OpenAPI/static hints; no probing or implied authorization.'],
 ['work.read','read','current',['text','node-details'],['none'],['currentDocument'],false,'Scoped bounded read with field/privacy exclusions; DOM text is not rendered layout or whole-source completeness.'],
 ['work.preflight','inspect','current',['node-details'],['none'],['currentDocument'],false,'Strict target candidates, current state and point hit-test; offscreen/null is unknown, not a proven overlay.'],
 ['work.state','read','current',['state'],['none'],['currentDocument','dataPredicates'],false,'Visible data/query-specific predicates; hidden stale text and ambiguous matches are not readiness.'],
 ['work.subtree','extract','conditional',['records','text'],['none'],['currentDocument','frameCapability'],false,'Explicit frame/open-shadow source; selected-host closed roots conditional, no universal OOPIF or composed-tree claim.'],
 ['work.images','discover','current',['representations'],['none'],['currentDocument'],false,'Bounded declarations/currentSrc, not verified full-resolution original availability.'],
 ['work.manifest','extract','conditional',['representations'],['new-get'],['sameOrigin','outputPath'],false,'Explicit bounded manifest GET with pacing; IIIF/DZI/Zoomify parse describes a pyramid, not acquired tiles.'],
 ['recipe.run','extract','conditional',['records','text','representations'],['strategy-dependent'],['verifiedRecipe','matchingHost'],false,'Declarative recipe and fresh assertions; cached/sample validation is not proof of unseen content.'],
 ['session.inspect','local','current',['recovery-state'],['none'],['localSessionEvidence'],false,'Read-only local claims and bounded operation inventory; no live browser/watch/effect verification or replay.'],
 ['artifact.query','local','current',['records','text'],['none'],['matchingArtifact'],false,'Matching local artifact only; freshness and permissions must be verified.'],
 ['observe.compact','read','current',['text'],['none'],['currentDocument'],false,'Full representation may cross provider before output truncation.'],
 ['observe.full','read','current',['text'],['none'],['currentDocument'],true,'Full selected representation; frame and source omissions remain possible.'],
 ['resource.content','read','current',['text'],['may-load'],['currentDocument','listedResource'],true,'Loader may issue requests; text can be re-encoded.'],
 ['response.buffered','extract','current',['text','response-body'],['new-get'],['sameOrigin'],true,'One new GET; buffered body can have a memory peak.'],
 ['response.stream','extract','current',['response-body'],['new-get'],['sameOrigin'],true,'One new GET; stream coverage can be incomplete.'],
 ['capture.mhtml','export','current',['page-archive'],['none'],['currentDocument'],true,'Archive is not original response bytes.'],
 ['extract.fields','extract','current',['records','text'],['none'],['currentDocument'],false,'Bounded current DOM extraction; truncation, omitted frames and virtualized rows limit coverage.'],
 ['response.existing','extract','current',['response-body'],['none'],['retainedResponse'],true,'Retained observed body only; unavailable bodies are not replayed; text may not preserve original bytes.'],
 ['pagination.run','extract','current',['records'],['interaction'],['verifiedRecipe'],true,'Bounded adapter traversal; effects require permission and completeness requires evidence.'],
 ['discover.dom','discover','current',['representations'],['none'],['currentDocument'],false,'DOM candidates only, not an exhaustive inventory or evidence of rights.'],
 ['reader.dom','read','current',['text'],['none'],['currentDocument'],false,'Derived bounded DOM text; not source bytes and may omit content or frames.'],
 ['batch.read','read','current',['records','text','representations'],['none'],['currentDocument'],false,'Bounded related reads; not an atomic snapshot, omitted data remain possible.'],
 ['artifact.diff','local','current',['diff'],['none'],['matchingArtifacts'],false,'Local keyed diff requires matching identity, schema and query, and unique keys; moves summarized by default.'],
 ['inspect.node','inspect','current',['node-details'],['none'],['currentDocument','uniqueNode'],true,'Selected DOM node and parts only; some parts unavailable, no universal OOPIF coverage.'],
 ['diagnostics.events','diagnostics','current',['events'],['observe'],['currentDocument'],false,'Bounded watch and selected CDP domains; may drop events and contain sensitive data.'],
 ['realtime.events','diagnostics','current',['events'],['observe'],['currentDocument','supportedEvents'],false,'Bounded native watch observes selected future events only; drops and protocol coverage vary.']
];
const deepFreeze = value => { if(value && typeof value==='object' && !Object.isFrozen(value)) { for(const child of Object.values(value)) deepFreeze(child); Object.freeze(value); } return value; };
// These are conceptual advisory strategies, not executable method names.
export const catalogueKind = 'conceptual-advisory-strategies';
export const defaultCatalogue = deepFreeze(entries.map(([id,family,status,outputs,effects,needs,full,limits]) => ({id,family,status,outputs,effects,needs,full,limits, tokenCost:cost(null,null,null,null), resourceCosts:{}}))); 
export function validateCatalogue(catalogue) {
 if (!Array.isArray(catalogue)) throw new TypeError('catalogue must be an array');
 const ids=new Set();
 for (const m of catalogue) {
  if (!m || typeof m!=='object' || typeof m.id!=='string' || !m.id || ids.has(m.id) || typeof m.family!=='string' || !m.family || !['current','proposed','conditional'].includes(m.status) || !Array.isArray(m.outputs) || !m.outputs.length || !Array.isArray(m.effects) || !m.effects.length || !Array.isArray(m.needs) || ![...m.outputs,...m.effects,...m.needs].every(x=>typeof x==='string' && x.length) || typeof m.full!=='boolean' || typeof m.limits!=='string') throw new TypeError('invalid catalogue entry');
  ids.add(m.id);
  if (!m.tokenCost || typeof m.tokenCost!=='object' || Array.isArray(m.tokenCost) || Object.keys(m.tokenCost).some(k=>!['schema','context','output','repeats'].includes(k))) throw new TypeError('invalid token cost');
  for (const k of ['schema','context','output','repeats']) validateCost(m.tokenCost[k]);
  if (!m.resourceCosts || typeof m.resourceCosts!=='object' || Array.isArray(m.resourceCosts)) throw new TypeError('invalid resource costs');
  for (const [unit,v] of Object.entries(m.resourceCosts)) { if (!unit) throw new TypeError('invalid resource unit'); validateCost(v); }
 }
 return catalogue;
}
export function validateCost(v) {
 if (v===null) return;
 if (!v || typeof v!=='object' || !['measured','estimated'].includes(v.kind) || typeof v.value!=='number' || !Number.isFinite(v.value) || v.value<0 || Object.keys(v).some(k=>!['kind','value'].includes(k))) throw new TypeError('invalid cost: use null or {kind,value}');
}
export function listMethods({family,id,detail=false}={}) {
 if (family!==undefined && (typeof family!=='string'||!family)) throw new TypeError('invalid family');
 if (id!==undefined && (typeof id!=='string'||!id)) throw new TypeError('invalid id');
 if (typeof detail!=='boolean') throw new TypeError('invalid detail');
 return defaultCatalogue.filter(m=>(!family||m.family===family)&&(!id||m.id===id)).map(m=>detail?structuredClone(m):({id:m.id,family:m.family,status:m.status,detail:'methods --method '+m.id}));
}
