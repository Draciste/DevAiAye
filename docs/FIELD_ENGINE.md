# DevAiAye 0.2.2 field engine

Current purpose: README.md; current release/qualification: RELEASE.json and current
operation discovery: CATALOG.md. Original field-engine acceptance:
SCOPE022_VERIFICATION.json (local archive material); 0.2.1 repairs: AUDIT021_VERIFICATION.json (local archive material); prior 0.2.0: VNEXT_VERIFICATION.json.
The same authorized Chrome extension/profile/token and vendor packages remain;
no new extension, daemon, model service or global dependency was installed.

## Small task entry

Use the existing Node, project root and unique authorized session; outside this
directory use absolute paths. The CLI does not attach again for each operation.

```powershell
node tools/devaiaye.mjs version
node tools/devaiaye.mjs work --help
node tools/devaiaye.mjs --session OWN attach
node tools/devaiaye.mjs --session OWN open https://example.com
node tools/devaiaye.mjs --session OWN work TABID --request-file request.json
```

Example requests:

```json
{"kind":"read","options":{"target":{"role":"main"},"exclude":[".private"]}}
```

```json
{"kind":"preflight","options":{"target":{"role":"button","name":"Search"}}}
```

```json
{"kind":"act","options":{"id":"search-once","kind":"click","target":{"role":"button","name":"Search"},"postcondition":{"selector":"#results","text":"Expected record"},"timeoutMs":10000}}
```

Kinds: read, article, reader, records, preflight, wait, act, controls, frames,
subtree, images, manifest, recon, routes, doctor, health, network, capabilities, tabs. Options go to the matching
library method. No extra planner/inference, forced adviser or automatic expensive
fallback. `--output` exclusively saves the bounded result locally and returns a
small receipt. Full/native/CDP/export routes stay available.

Library: BrowserAccess from tools/browser-access.mjs; reuse one instance for a
longer task. Existing `extract`, `readBatch`, `traverse` and artifact query/diff
remain the supported structured-record/orchestration paths.

## Workflow contract

- `readPage(tabId,{selector|target,exclude,includeFormValues,collectControls,maxNodes,maxChars,maxItems})`
  can use collectControls:false to read prose independently of control count; it
  requires one scope, preserves Unicode/exact links, excludes selected regions
  before transport and omits form values by default; passwords are never emitted.
  Semantic targets support selector, role/name, label or exact text, optional
  within and deliberate nth. Ambiguous reads fail rather than choosing the first.
  DOM text may include hidden text; this is not rendered layout or original bytes.
- `work article` selects one semantic article; explicit selector/target overrides
  it. `work reader` preserves the previous derived DOM reader. Neither reconstructs
  a complete document from an excerpt or substitutes for source image evidence.
- `preflight` reports bounded candidates, count, visible/enabled/editable state,
  box and center hit evidence. Offscreen centerHit:null means unknown. It never
  clicks/scrolls; Playwright still checks actionability at actual dispatch.
- `waitForState` uses selector/text/attribute/value/count/expectedURL and optional ready/empty/error/
  login/challenge/loading selectors. Data must be unique and visible; hidden old
  text does not establish readiness. Markers are source-specific evidence.
- `actOn` supports click/fill/select/check/scroll with operation ID and explicit
  postcondition. Known ambiguous/disabled targets fail before mutation journaling.
  After input it waits for the application postcondition within the selected
  budget. Missing verification remains journaled unknown/no-replay; a delivered
  receipt can additionally establish dispatch:completed. Transport uncertainty
  does not invent that receipt. A returned control call is not application success.
- `tabRoles()` lists only this connection's ownership/role/cleanup choices.
  Close owned disposable tabs, release borrowed tabs and detach this session.
  Welcome is protected. Reads are never journaled as mutations.

## Frames, shadow and virtual rows

`inspectFrames` returns exposed frame identities and optional isolated-world
probes. A separate bounded main-document iframe-owner inventory identifies owners
without exposed direct-child URL correspondence and ambiguous cases. This can
mean OOPIF, redirect, loading or src change; it is not a cause or frame-ID binding.

### Choosing the correct tree and number of roots

`extractSubtree` selects one scope. Only `controlCandidates` accepts
`scopeMode` with an explicit selector. Its default `unique` rejects ambiguity.
`first` intentionally samples one root. `all` enumerates matches within the
shared budgets and cannot combine with closed shadow traversal.

`controlCandidates` includes open shadow roots by default
(`includeOpenShadow:true`). In `detail:"evidence"` mode the default
`maxRows` is 12. Check coverage before concluding that a control is
absent. Narrow the scope or use a fresh structural `selectorPath` in
place of `selector`. Verify the resulting control before acting.

```js
const result = await client.controlCandidates(tabId, {
  selector: '.product_pod', scopeMode: 'all', detail: 'evidence',
  maxRows: 100, maxChars: 50000, maxBytes: 262144
})
console.log(result.coverage)
```

On the Books to Scrape list the sample contained 20 cards with 3 controls
each. A one-card read returned 3. The all-card read returned 60. Inspect
`returnedRows`, `truncated`, `endReason` and the number of roots against the
page. If the character budget runs out, narrow or increase that budget even
when bytes remain. A different page can have a different count.

`semanticControls` takes DOM CSS and uses `subtree` or `form-associated`
with a limit of 100 items. Its light DOM and native form ownership can
differ from open shadow traversal. A Playwright pseudo-class such as
`:visible` in `readPage` cannot be copied to DOM CSS. With bounded control
selectors choose a specific root and inspect children instead of `:has()`.

`extractSubtree` and `controlCandidates` accept explicit frameId, selector,
optional rowSelector/fields/stableKey and shared node/char/row/byte/source-time
bounds. Changed frame/loader/document/session/lease discards results; a failed
child never falls back to the main frame. Source-JS time excludes CLI transport.
Open roots can be traversed; slots are not reconstructed as a composed/rendered
tree. Permitted CDP can resolve selected-host closed roots into that frame's
isolated context, with remote handles released in finally. At most four direct
selected-host closed roots; nested closed roots and universal OOPIF are excluded.

Controls expose custom listboxes/options, scoped duplicate IDs and candidate
page-size/next/load-more hints, not proven pagination semantics. Existing traverse
retains checkpoints/navigation. `createVirtualRowCapture` captures exact keyed
row sets and update history, including a final read on stop, without modifying
live DOM. Scroll count, normalized text or visual bottom never proves exhaustion.

## Images, files, runtime data and OCR

`imageSources` collects bounded currentSrc/srcset, intrinsic dimensions and
manifest hints. `readImageManifest` performs one explicit same-origin bounded GET
to a new output, verifies size/hash, then parses UTF-8 metadata. Common IIIF
information/presentation, DZI, Zoomify and srcset declarations are supported;
dimensions/levels are not acquired tiles or proof of maximum available resolution.
This is not a universal XML/IIIF validator or image stitcher. Unsupported origin,
format or permissions remain explicit instead of provoking automatic fallbacks.

`validateArtifact` streams a bounded hash and checks size, signatures, EOF,
truncation and changed-file evidence. Empty/login HTML/truncated PDF cannot pass
on transport status alone. Up to 2,000,000 bytes, the file check can parse JSON
syntax or inspect the XML root boundary. Larger XML returns
`xml_validation_budget_exceeded` and an unverified artifact. A requested
`+json` media subtype reports generic syntax in `jsonSyntax` and the unverified
subtype in `mediaSubtype`. Callers can use a subtype-specific validator to
check the remaining requirements.
This is not AV scanning, full document validation or permission to execute a file.

```powershell
node tools/devaiaye.mjs file inspect --path OWN.pdf --request-file expectations.json
node tools/devaiaye.mjs manifest parse --path image.dzi --url https://example.com/image.dzi
node tools/devaiaye.mjs ocr handoff --request-file image-evidence.json
```

OCR handoff carries source, dimensions, region, provenance and derived labels;
execution/interpretation stays with existing specialist OCR/HTR tools/skills.

`sourceRecon` ranks supplied observed records, an optional responseHandle and
bounded DOM declarations ahead of static hints. Optional scriptResource uses the
existing resource exporter, explicit acknowledgement/output, and receipt-verified
bounded reading. **RESOURCE LOADER / FULL BODY:** it can load additional resources
or allocate full bodies before local limits; not guaranteed cache-only. Static
strings/source-map hints are inert candidates, not verified API contracts.
Encoded/minified UI can often be understood through permitted runtime responses;
this is not generic decryption or access bypass. Page-derived code is not trusted
recipe code and is never executed by the static scanner.

## Declarative source recipes

`createRecipeRegistry(root)` stores small versioned recipes. Draft/validate/
activate are separate; a failed new draft leaves the old active version usable.
Check revision, host, canonical UTC expiry and assertions. Strategies are
{kind:read|records|images|manifest,options:{...}}, not executable code. Do not save
credentials or one-time signatures. Each run checks its actual acquired result
and reports drift; sample assertions do not prove unseen source truth.

```powershell
node tools/devaiaye.mjs recipe validate --request-file trial.json
node tools/devaiaye.mjs recipe draft --registry OWN_REGISTRY --request-file draft.json
node tools/devaiaye.mjs recipe activate --registry OWN_REGISTRY --request-file acceptance.json
node tools/devaiaye.mjs recipe status --registry OWN_REGISTRY --id SOURCE_ID
node tools/devaiaye.mjs --session OWN recipe run TABID --registry OWN_REGISTRY --id SOURCE_ID
```

Draft request: {recipe,expectedRevision}. Activation: {id,expectedRevision,sample,
host}. Recipe: {schemaVersion:1,id,host,revision,expiresAt,strategy,assertions},
with optional description/evidence. Assertions use path arrays and equals/exists.
Drafting, validation, activation and execution use the same static option checks as
the selected reading, record, image or manifest method. The activation receipt
records the revision, a SHA-256 digest of the complete recipe, a digest of the
supplied sample and the time. Loading checks the recipe digest. A legacy
activation remains usable after current option checks and reports
`validationBinding: "legacy-unbound"`. A legacy draft with invalid strategy
options has a `draftIssue`; a valid active revision can still run. To correct
the draft, submit the next revision using its revision as `expectedRevision`.
An active revision with incompatible historical options has
`state: "invalid-strategy"` and an `activeIssue`. Its recipe, activation
evidence and replacement draft remain visible to library callers. Activate a
valid new revision before running it.
Library activation captures the bounded JSON sample at call time and uses it
for both assertions and the digest. Execution checks the acquired result again.
Manifest runs require a fresh caller `--output` each time. A missing or
whitespace-only path is rejected before browser setup. Other recipe
strategies reject the flag before browser setup and return JSON on stdout.

A draft or activation that commits before CLI delivery fails includes
`recipeWriteReceipt` on stderr with `operation`, `id`, `revision` and
`state: "committed"`. Check `recipe status` in the same registry before
retrying. It reports the active and draft revision numbers from the record
and works while that recipe has a write lock. An absent registry stays absent.
When the write succeeds and lock release is unconfirmed, the result still
contains the committed revision and a separate `lockCleanup` diagnostic.
An unsuccessful write keeps its original error. If CLI delivery itself fails,
stderr includes any available `recipeLockCleanup` alongside the write outcome.

### Recover an interrupted registry write

Use a registry on a local filesystem. A writer publishes a complete owner record
at `<id>.lock` before changing the recipe. Where hard links are unavailable,
the writer claims that same path with an exclusive directory creation and moves
the prepared record to `<id>.lock/owner.json` before writing the recipe. Both
formats exclude older writers that use an empty lock directory. To inspect a
lock, run `recipe lock-status --registry OWN_REGISTRY --id SOURCE_ID`. After checking
the revision with `recipe status`, put `{ "token": "TOKEN_FROM_LOCK_STATUS" }`
in `unlock.json` and run the unlock command.

Directory lock release first renames the complete lock directory to a unique
sibling. Failure to rename leaves the owner record available for inspection
and dead-owner recovery. If cleanup of the sibling fails after the rename,
`released-cleanup-incomplete` identifies the residual path and the registry
can accept new writes.

```powershell
node tools/devaiaye.mjs recipe unlock --registry OWN_REGISTRY --id SOURCE_ID --request-file unlock.json
```

The library equivalents are `status(id)`, `inspectLock(id)` and
`recoverLock(id, { token })` on that registry.

Unlock checks the exact inspected token and owner metadata. It removes the lock
only if the operating system reports that the PID on this host is absent and the
record matches the inspected one. A present or unverified PID, a foreign host,
and an unreadable or ownerless lock leave the record in place. Age alone cannot
qualify a lock. Check the revision again after recovery, since the writer may
have committed before it exited.

If recovery removes the lock but cannot clean up its coordination marker,
`unlock` still returns `removed: true`. The separate `recoveryCleanup`
reports the absolute marker path and the failure from close or unlink.
If stdout delivery fails, stderr includes `recipeUnlockReceipt` with the
removal outcome and any `recipeRecoveryCleanup`. When removal itself fails,
the original error remains primary.

`recipe lock-status` shows the marker under `recoveryMarker` even when the
lock itself is missing. A marker blocks other lock recoveries until cleared.
Before removing a leftover marker, quiesce all writers and recovery clients
for that registry and verify the recorded process has exited on its original
host. For legacy markers without a hostname or unreadable marker metadata,
require independent confirmation that no client can still own the marker.
Use the exact marker path from the receipt to remove that file and run
`recipe lock-status` again before deciding whether the current lock needs
its own recovery. Leave the marker in place when ownership is uncertain.

An old lock directory or an interruption before owner publication can leave an
empty `<id>.lock` directory. Before removing it, stop and verify the absence of
every writer and recovery process for that registry, including older instances.
Check the current revision and confirm the exact lock directory is empty.
With the registry quiesced, remove that exact directory using a
nonrecursive, empty-directory-only operation. Keep other files and revisions.
If the registry cannot be quiesced or ownership is uncertain, preserve the lock.

A read strategy with `urlMode: "path"` uses origin and path for public URL
fields in the read and source binding. Binding checks the full URL and
document inside the same renderer evaluation as the selected read, in
addition to the outer observations. An acquisition that observes a different
query or fragment is ineligible for the original cache key even if the outer
observations agree. With no usable full acquisition identity, the read is
uncached and its source binding is unknown. Text and labels retain their
original content.

A `records` strategy checks the full URL and document at the start and end
of the same renderer evaluation as the extraction. The public
`identity` and `identityAfter` on the extraction still contain document
IDs. A matching recipe adds `sourceBinding.acquiredSources` with the two
full observations. A different source produces `source-changed`.

The internal evidence is requested by `records` recipes and explicit records
reuse. Equal observations share one copy on the wire. The renderer limits each
URL to 8,192 UTF-16 code units and the extra JSON envelope to 16,512 UTF-8
bytes above the public batch's `maxBytes` budget. Missing, unusable or
over-budget evidence leaves the source binding unknown. A changed or unknown
source retains the bounded extraction for inspection and excludes it from reuse.
The observations sample source identity at two points within the evaluation.

## Reuse, pacing and cost

Optional reuse requires identity/query/rights context and TTL up to five minutes.
Identity is checked around acquisition; copies preserve the original result shape.
`reuse.ttlMs` sets expiry when a fresh entry is stored. Cache hits use the
original `expiresAt`, including when a later request supplies a different TTL.
The new TTL takes effect on the next fresh entry. A hit leaves expiry intact.
This is **in-memory reuse within one client**, not persistence between CLI
processes. Refresh after relevant data/rights changes even without navigation.

Manifest pacing uses one origin-aware pacer per client, configured at first use;
conflicting intervals fail visibly. Retry-After/backoff is retained even on a
bounded-body error when HTTP metadata arrived. There is no automatic retry.
Pacing consumes the selected budget; IPC/native calls add observation latency,
so this is not a hard process deadline. AbortSignal cancellation after dispatch
is unsupported and rejected before dispatch; already-aborted work does not start.
No global scheduler/daemon is added. Unknown effects are never replayed.

`compareAcquisition` checks exact keys/fields; missing/undefined fields cannot
establish equality. `measureAcquisition` records time, calls and JSON bytes;
actual billed/model/service tokens remain unknown unless supplied. A controlled
Chrome example returned the same requested three records in923 bytes versus
81,937 for full DOM. This is a transport example, not a general speed/token claim.

## Current network scope and full diagnostic routes

docs/NETWORK_SCOPE.md defines cheap origin-only summaries, acknowledged full metadata,
raw headers/message captures, all-forwarded Network.* events, original body reuse
and navigation/heap health. Choose useful depth; warnings and actual losses remain
explicit. Current receipts: SCOPE022_VERIFICATION.json. No automatic hooks.

## Prior audit repairs and diagnostics

The historical F01–F10 review is local project material. See [diagnostic steps](DIAGNOSTICS_AND_DISCOVERY.md) for
AI-invoked environment/configuration/version checks, passive route discovery and
filtered/drained network observation. No automatic diagnostic hooks were added.

## Historical 0.2.0 qualification and backlog mapping

Current actual scope: Windows x64, Node26.13, user's Chrome and existing extension.
All17 distinct live scenarios have passing evidence after targeted repair/recheck.
The original two failed checks remain historical: one real readiness bug, one
offscreen test assertion. Core units plus CLI tests cover196 cases:192 pass,
4 platform skips,0 fail. New0.2.0 routes are not automatically qualified on other
OS/browser versions; prior Linux/Apple evidence retains its original scope.

B01–B05 workflow/identity/readiness; B06 subtree; B07 controls/keyed capture and
existing traversal; B08–B09 image/file; B10 source-state predicates; B11 registry;
B12 recon; B13 semantic exact read/overview; B14 batch/tab roles; B15 article/
reader/OCR handoff; B16 pacing/reuse; B17 operation probes; B18 equal-quality
comparison. Conditional adapters and retained existing primitives are deliberate,
not claims of universal coverage. See VNEXT_VERIFICATION.json (local archive material) for receipts.

## DevAiAye 0.3.0 additions

Developer, background-job/handoff, source references, input/IME/upload, WebMCP,
emulation/reset, selected CSS provenance, profile/source-map/logpoint and accepted
outcome measurement routes: [docs/COMMUNITY030_WORKFLOWS.md](COMMUNITY030_WORKFLOWS.md).
Use `dev` or `work {kind:"developer",options:{method,options,handle?}}` on demand;
existing short `work` kinds remain valid. Qualification/conditional limits are
recorded in COMMUNITY030_VERIFICATION.json (local archive material); previous platform evidence is unchanged.

## DevAiAye 0.2.3 additions

See [scoped DOM observation](ACCESS_WORKFLOWS.md) for change tracking.
Keep source-bound trace explanations separate from local JSON structure and
optional domain, cache or timing diagnostics. The original uBlock-inspired
workflow notes and UBO023_VERIFICATION.json are historical local material.
