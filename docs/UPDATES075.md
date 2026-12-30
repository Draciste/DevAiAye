# DevAiAye 0.4.34 — merged audit repairs

Historical qualification: `AUDIT075_VERIFICATION.json`. Merge provenance and decisions: `audits/2026-11-15-v0434-repairs/MERGE.md`. Historical 0.4.33 findings and receipts remain unchanged.

## Correctness and recovery

- Transition verification preserves unknown/incomplete baselines rather than turning them into false conditions. A completed action with an unknown baseline is not a confirmed transition. State-mode observation remains available.
- CLI/MCP retain bounded validated recovery handles, creation and partial-transfer receipts. Known tab identity survives post-create local persistence errors; uncertain WebMCP observer setup remains unknown. Newly created/replaced claims have persisted generations for storage ownership; old pre-update in-page records are invalidated.
- Valid zero-byte partial downloads can resume. Data URI decoding separates arbitrary octets from UTF-8 text and requires canonical padded standard Base64. Imported artifact/map JSON is strict; ambiguous or non-representable data is rejected with original files retained.
- Source attributes distinguish absent null from present empty strings. **Compatibility change:** consumers requiring display strings can explicitly normalize null; do not use normalization when presence is evidence.
- HLS memoization includes manifest/sequence context and labels unverified network freshness. Same-identity mutable/broken sources are not certified immutable.
- Revision exchange/reconstruction use compatible value/envelope/composition budgets, including an unused-base full fallback. Scoped local/CLI/MCP depth allowances preserve other methods' defaults. Unicode-safe debugger clipping retains strict output guards.
- Frame recovery comparisons distinguish newly observed frames from additions supported by a complete earlier inventory. Debug close/expiry share cleanup, and compact debug/capture output distinguishes active TTL and result retention deadlines.
- Source-map lookup preserves raw/root/base/resolved identity; no automatic source fetch. Visual results disclose threshold/AA filtering, support `includeAA` and optional literal RGBA counts. CPU unknown references and final-page traversal completeness are explicit. Field types use JSON object/array/null semantics.

## Small optional capabilities

`pointerGesture` supplies explicit move/click/drag paths for canvas and similar surfaces. Discover with `catalog --query coordinate` or `schema pointerGesture`; invoke through the developer surface. Coordinates are main-frame CSS viewport pixels, or explicitly document coordinates translated using the observed scroll. Paths are bounded and do not scroll automatically. Optional `hitSelector` checks the initial point; optional postcondition checks application state after input. Button release is attempted in finally; document/URL/geometry changes between points stop continuation. Delivered input alone does not prove application or server success.

For a sortable list, use `orderCheck` with the complete `before` and `after`
orders. A drag can put B first while losing A. Inspect `pointerProgress` and
read the list again before any further input. Do not retry automatically.
See [how to verify a drag](CUA_INSPIRED084.md#verify-a-drag-without-losing-an-item).

For PNG pixel coordinates with a captured geometry receipt, see
[screenshot-bound pointer input](CUA_INSPIRED084.md#screenshot-bound-pointer-input).

`readPage` already supports an exact `target` locator (`role/name`, `label`, `text`, selector, within/nth). Prefer the appropriate existing route over rewriting accessible names as `aria-label` CSS attributes: names can originate in `aria-labelledby` and other mechanisms. Catalog aliases now expose this existing option.

Pointer/animation qualification: an apparently focused normal Windows Chrome window can still expose a hidden page with stalled `requestAnimationFrame`. In the retained own-tab test, ordinary activation did not fix that state; explicit `acquireFocusEmulation057` changed observed visibility/RAF and produced the expected down/move/up events. Use existing on-demand page/environment diagnostics when input stalls. On an authorized task-owned target, the existing focus-emulation lease is an optional remedy with its documented unknown prior override and explicit cleanup; no automatic focus-emulation fallback is added. Command acknowledgment alone is not evidence that a canvas drew or a button action completed; use an application postcondition. `pointerGesture` includes observed page visibility in its receipt.

`streamResponse` supports `diagnosticDetail:true, acknowledgeDiagnosticDetails:true`; CLI equivalents are `--diagnostic-detail --ack-diagnostic-details`. A bounded native failure cause, stage and observed load-completion state become available on failure. A tiny fast response may finish before stream activation; buffered mode remains an explicit high-memory choice. No automatic re-fetch/fallback is added. Returned bytes are a stated CDP representation, not certified wire bytes.

Direct `readWatch` rejects a tab ID or malformed handle rather than disguising argument misuse as an empty/reset observer. Legitimate well-shaped stale handles retain their existing reset behavior.

OpenLayers waits include layer-group invalidation and explicitly describe selected map/view event coverage. A caller version used for render readiness must cover relevant layer/source/style mutations; it does not establish physical pixels or backend persistence. Overlay/scene/year/heading/render/persisted observations remain separate.

## Runtime, packaging and measurement

The complete integration minimum is Node >=22.19.0 in package, README and doctor. Packaged runtime data includes the suffix list and metadata; named historical release receipts are available. Machine-local `bridge.config.json` is not shipped: create it from `bridge.example.json` and configure the authorized local connection; credentials remain outside distributed source.

Source identity resolution operates on one sanitized selected source rather than every entry or library-private metadata. If its bounded diagnostic resolution cannot establish the identity, the result says unavailable and identifies truncated context; inspect the retained full map/original source as needed. No silently repaired identity or guessed path is returned.

Reuse existing optional execution metrics and accepted-run comparison. Native elapsed time, logical result bytes, acquisition work, full/base transfer and billed model usage are different quantities; missing measurements remain unknown. Full/raw routes and source/app-phase evidence remain available. No mandatory per-action deep scan, guessed token saving or new global restriction is introduced.

## Qualification limits

Consult the verification file for actual results. Component mocks, source review, registry presence, Windows Chrome behavior and server-side observations remain distinct. No new Linux/macOS/ARM or every-feature qualification is inferred. The hypothetical pause-before-breakpoint-response ordering remains unconfirmed on Chrome and never authorizes resuming an unowned pause.
