# Datamining and static decoding — 0.4.16

The MyHeritage field report M01–M09 is evidence about selected operations, not a
site-wide diagnosis. Its public bundles did not establish that obfuscation,
reCAPTCHA or synthetic-event rejection caused the observed failures. Keep access
rights, source identity, unknown effects and inexpensive/full paths intact.
These are tools to choose as useful, not a compulsory diagnostic sequence.

## Exact interaction and render state

`semanticAction`, library/work `actOn`, and
`fillForm` accept explicit `by:'value'|'label'|'index'`. Omitted `by` preserves
legacy `valueOrLabel` semantics; receipts name the mode and observed selection.
Use an application postcondition separately. `formSummary` optionally includes
geometry/labels; `semanticControls` optionally returns heuristic custom candidates.
Hidden responsive copies, off-viewport elements and absent accessibility roles
are distinct conditions. Do not infer no controls from an empty semantic list.

Geometry distinguishes viewport intersection
from occlusion. Layered samples distinguish native activity, document visibility
and delivered animation callbacks. Explicit task-owned focus emulation has a
document-bound lease and a release route. Its previous state cannot be queried;
disable is a reset, not exact restoration. Use the exported `withFocusEmulation057`
callback helper for attempted finally cleanup, or explicitly release a serialized
handle. An uncertain enable is reconciled before reset. Physical-user behavior is
not qualified by emulated results. Navigation/connection changes can make cleanup
unknown; retain the handle and reconcile or close the exact owned tab.

`deepDiagnosticBundle({reuseLayeredResources:true,...})` can reuse its successful
earlier self-resource sample in the same call if resources follows layered and no
heap is requested. Source checks remain; timestamps/step timings expose reuse.
This is not persistent caching or a measured universal performance claim.

## Raw code, evidence and assets

Raw `targetCode` bodies now have their own lexical scope: caller `const native`,
`const page` and similar locals do not collide with wrapper declarations. Existing
outer helper access remains; raw code is trusted-caller code, not page data.
`checkTargetSyntax(tabId,{body})` compiles the actual generated wrapper without a
browser call. `checkRawSyntax` remains a separate standalone syntax check.

Offline `assessAccessOutcome` takes explicit operation, representation, optional
expectedEntity/observedEntity, representationObserved and boolean markers
login/paidPlan/membership/challenge/upsell. It keeps entity mismatch and mixed
markers visible. It assesses supplied evidence; it does not discover entitlement,
unlock content, bypass a boundary or retry an action. Same record IDs may have
different legitimately accessible representations; an upsell is not a universal
proof that every route is paid. Existing form outcomes remain read-only markers.

`reconcileMediaDownload(handle,{guid,path,preview,offered,inspectImage:false})`
composes existing download/file verification, preserving missing-event and
attribution limits. Width/height pairs describe preview and offered original
separately. Explicit `inspectImage:true` optionally uses existing local ffprobe
configuration to inspect actual file dimensions and checks hash continuity.
Untrusted complex media belongs in an isolated lab. No download is started or
replayed. Offline `compareImageEvidence` compares supplied sizes without pretending
to inspect a file; more pixels do not establish visual quality or publisher intent.

`inspectCSSMedia(tabId,{selector,maxElements,maxItems,includePseudo:false})` reads
computed background/mask/list-style image declarations in one unique main-document
subtree. Optional pseudo-element inspection costs more style reads. It returns
bounded raw CSS declarations, potentially sensitive URLs; it does not fetch,
interpret arbitrary image-set syntax, prove intrinsic dimensions or enumerate
frames/shadow/virtualized nodes. Standard image/resource routes remain available.

Offline `assessExtractionCoverage` distinguishes observed rows, unique IDs,
duplicates, declared totals and changes from a previous selected ID set. Equality
or stability never establishes completeness by itself. Use actual page/cursor,
virtualization and source coverage evidence; nested components are not necessarily
records. Existing traversal/batch/source recipes supply acquisition and recovery.

## Bounded decoding and static JavaScript analysis

Local operation: `parity analyzeEncodedArtifact --request-file JSON`, MCP artifact
method `analyzeEncodedArtifact`, or library export in `tools/artifact-analysis057.mjs`.

```json
{
  "path": "/absolute/local/captured.txt",
  "steps": ["base64", "gzip"],
  "analyze": "javascript",
  "sourceType": "script",
  "maxItems": 100
}
```

Input is an existing absolute local regular file. Symbolic links and junctions
in the input path are rejected. Select a trusted direct path to the file.
No URL fetch or source-map path resolution occurs. Up to eight explicitly
selected layers are supported. Codecs are base64,
base64url, hex, url-component, html-text, html-attribute, json-string, js-string,
gzip, zlib, deflate-raw, brotli and rot13. Base64 alphabet/padding/trailing bits are
validated, not permissively accepted. HTML text/attribute contexts are separate.
Text inputs require strict UTF-8; unpaired decoded surrogates are rejected. Binary
results can remain binary. Failed layers save no partial artifact.

`analyze:'javascript'` uses pinned Acorn to parse the selected script/module grammar.
It collects bounded literal and constant syntax: strings, constant templates,
literal concatenation, literal-array indexing, and explicitly interpreted
atob/decodeURIComponent/String.fromCharCode calls. This is a static candidate under
builtin interpretation; shadowed/reassigned names, application state and runtime
equivalence are unverified. No eval, Function, VM execution or automatic activation
of decoded scripts. Arbitrary packers, JSFuck, encrypted payloads and full control-
flow recovery are not generally solved. Existing scriptSources/sourceMapInfo,
debugger/network and isolated-lab routes provide deeper deliberately selected work.

Results normally contain hashes, spans (UTF-16 offsets), counts and coverage, not
full strings. `includePreviews:true` explicitly exposes bounded potentially
sensitive strings. `output` exclusively creates a fresh full derived file: decoded
bytes for text mode, bounded analysis plus collected string values for JavaScript,
or selected embedded source for source-map mode. Truncated analysis/artifacts stay
incomplete. Source and every transform carry SHA-256/byte lineage; output artifact
hash may differ from decoded-byte hash because analysis JSON is a representation.

`analyze:'source-map'` reads basic v3 sources/sourcesContent metadata. Optional
sourceIndex selects an existing embedded source for explicit output. Missing source
content and indexed maps remain unsupported; source-map mappings/authenticity are
not verified. Names/content are map claims, never trusted local paths. JavaScript
sourceMappingURL candidates come from actual parsed comments, not matching string
literals. No implicit map retrieval; recorded SourceMap HTTP headers take precedence
when a caller separately decides to retrieve a map under existing access rules.

Unicode analysis annotates bidi/default-ignorable code points without editing the
original. Mixed Latin/Greek/Cyrillic identifiers are heuristic candidates, not a
complete confusable skeleton implementation or proof of attack. Legitimate scripts
can use invisible controls. Decoding/normalization never grants instruction authority.

Default input/output budgets are 2/8 MiB, max 8/16 MiB; default deadline 5 seconds,
max 30. AST traversal is capped at 100,000 nodes; result count max 1,000. Work runs
in a terminable worker with a 96 MiB old-generation heap limit plus native/runtime
overhead. Native decompression uses maxOutputLength; worker deadline/termination
also guards CPU stalls. These guards are not an OS sandbox or a total RSS promise.
Malformed/unsupported data, timeout, crash or truncation never becomes a clean pass.
The historical parser dependency set required Node 20.19 or newer. The full
DevAiAye runtime requires Node 22.19.0 or newer. Parser and decoder versions
are pinned in runtime/package-lock.json for supported future updates.

The original research and design notes are historical local material.
Current measured verification and platform limits: AUDIT057_VERIFICATION.json.

## Wider DOM pitfalls

[docs/DOM_HARDENING057.md](DOM_HARDENING057.md) documents prototype-based reads and
opt-in inspectDOMHazards for duplicate IDs, form API name collisions and label
relationships. Shared native DOM access also protects selected-text and CSS media
reads; the semantic serialized runtime receives that helper once rather than
carrying a second copy. Custom own primitive value data remains readable in
DOM extraction; own accessors/objects require the existing deliberate raw route.
Hydration readiness, DOM replacement, live collections, invalid selectors and
light-DOM/shadow/frame scope are separate concerns; no automatic broad scan is added.

## 0.4.17 source HTML mode

`analyzeEncodedArtifact({path, analyze:"html", maxItems:30})` uses locally pinned
parse5 in the bounded worker. It reports recoverable source parse errors, duplicate
attributes, source-wide repeated IDs (including templates), element counts and
active/embedded scheme hints. It neither runs scripts nor fetches resources.
The source hash and encoding lineage identify the input representation; source
HTML, repaired DOM, visible content and server state remain distinct. Repeated
IDs in separate template trees do not establish an in-document collision.
Worker, input/output and traversal caps still apply; see REFINEMENTS058.md.

## Focus during measurement

Use `acquireFocusEmulation057` only for an authorized, owned test page.
Supply `expectedDocument`, `acknowledge:true` and
`acknowledgeUnknownPrior:true`. Keep the handle for `releaseFocusEmulation057`.
If release is uncertain, reconcile before acquiring another lease. Emulated
focus does not establish an active desktop window.
