# Rich applications, media and layered diagnostics

DevAiAye 0.4.0 adds opt-in adapters to the existing engine, not another browser,
profile or companion extension. Browser work requires the ordinary authorized
connection and claimed tab. `node tools/devaiaye.mjs dev TAB --session OWN
--request-file ABS_JSON [--output FRESH_JSON]` dispatches
`{"method":"METHOD","options":{...}}`; handle operations use an additional
`"handle":{...}` saved from the original operation, in the same session and tab.
Use `dev --help` and `methods --detail --method ID` for the small catalogue.
Load the detailed notes only for the selected task:
[media](guides/media-diagnostics.md#media-evidence), application models (local project material),
[diagnostics](DIAGNOSTICS040_NOTES.md).

## Playback, audio, motion and editor models

Start with `mediaInfo` and an explicit unique media selector. Cue text requires
`includeCues:true, acknowledgeContent:true`. `sampleMedia` supplies a short bounded
time series with frame callbacks, playback clock, buffer and error evidence.
Longer chosen observation uses `startMediaObserver`, `readMediaObserver` and
`closeMediaObserver`: save the serial handle, advance its cursor, and check drops,
expiry and source-generation changes. Read/close can use a later CLI process.

`mediaCapabilities` checks an exact decoding/encoding configuration. Advertised
support, actual decode, hardware use and audible/visible output are different
claims. `rtcStats` reads an explicitly exposed existing peer, omits candidate/IP
details and never starts a microphone or camera. On an owned tab,
`openWebAudioGraph` subscribes before enabling the permitted WebAudio domain;
read/close the watch and use `webAudioRealtime` for an observed context ID.
If enable or source verification fails, inspect `diagnosticsCleanup` on the
primary error. It records the original watch's close outcome. For an uncertain
outcome, an available `recoveryHandle` can be used with `closeWatch`.
Do not disable a potentially shared domain during cleanup.

`timelineState`/`timelineChange` use an explicitly exposed `getState()/apply()`
adapter, a version, a summary and a full expected post-state. Other editor/CAD
operations use `richAppAction` with document/version/before/after contracts.
Unknown effects require reconciliation, not repeating the edit. An editor state
change does not prove that the exported file has that content.

`captureMediaFrames` sequentially spools rendered element PNGs to a fresh directory
and records timestamps, hashes and missed slots. Only one screenshot/write is in
flight. Limits bound stored output after browser allocation; this is not an
all-source-frame audio/video recorder or an encoder throughput benchmark. Preserve
existing deliberate Playwright recording/full artifact routes where appropriate;
use source acquisition below when fidelity to the offered media matters.

## Maps, 3D, graphs, large results and computation

`richAppSnapshot` takes `acknowledgeData:true`, an explicit identifier-array
`path`, optional version/camera/selection paths, and `kind`:
`map`, `scene`, `plotly`, `cytoscape`, `model`, `job`, `virtual`.
It does not discover private objects or inject a framework. Map queries retain
camera, coordinate/projection and caller-declared CRS; rendered/source feature
coverage is viewport/loaded tiles, not the entire geographical dataset. Scene
picking calls an explicitly named exposed raycast/pick API and projects hit
identity/distance/point without walking whole meshes. No universal occlusion,
CAD topology or scientific-validity claim follows.

For event-driven maps/charts, `openRichAppObserver` subscribes to explicitly chosen
`on/off` events before the trigger. Read the bounded sequence, drops and data
revision; close only its own listeners. `waitRichAppState` polls selected job/data
fields and an explicit terminal condition. Submitted, completed, rendered and
persisted are separate states; missing application job/export receipts stay
unknown. Existing `targetGraph`, explicit child-session CDP and browser-job
primitives remain available for actually exposed workers, not automatic attachment.

A virtual row key must carry meaningful text. Whitespace, formatting marks
and invisible joiners on their own do not identify a row. This applies to
keys read on the page and supplied references, including count-only checks.
Keep real keys unchanged. For example, a joiner inside a word can matter.

Prefer supported complete export/paging APIs. `traverseVirtualList` is the bounded
fallback for a specified scroll container, stable row IDs, document/version and
expected count or end marker. At scroll end, endSelector requires one CSS-visible
matching marker by default. Use endMarkerMode:"dom" when the application inserts
one deliberate technical marker whose DOM presence is the intended end signal.
The result records the marker mode, matches and active count.

`rowMode: "visible"` excludes CSS-hidden template rows from the observed
ID count. The default `dom` includes matching DOM rows. Compact export
returns `rowMode` and `textFidelity` separately from traversal completion.
An artifact publication error can follow a recorded traversal. Check its
operation receipt before starting another traversal.

A changed offset alone does not establish that the application updated its
rows. After each forward move, `scrollEvidence` counts the requested move,
the browser's matching scroll event and two animation frames (`rendered`).
These frames give the application time to update, without proving that it
finished an asynchronous fetch. The configured settle time follows the frames.
The event and frame wait uses up to 2.5 seconds or the longer configured
settle time, always within the original time limit. A missing signal returns
incomplete coverage with `scroll-update-unverified` or the limiting reason.
For throttled background tabs, check visibility and the receipt before retrying.

Each window reports DOM matches, scanned rows, CSS-visible rows, intersection
with the scroll container, and observed stable IDs. The traversal collects DOM
rows, including hidden and offscreen rows. A newly empty window gets one settle
retry at the same scroll position. A persistent empty window after rows or
before the scroll end stops with unverified coverage. When comparable overlap
content changes, the latest observed value and change counts are returned.
Text comparison uses its bounded returned prefix and original length.
The traversal conditionally restores the original scroll position. Completeness
describes the observed DOM IDs and selected end signal. Large model output
requires a fresh artifact and acknowledged increased limits.

Offline `numeric compare --request-file ABS_JSON` accepts
`{"expected":[...],"actual":[...],"options":{"absolute":0,"relative":0,
"expectedUnits":"m","actualUnits":"m"}}`. Exact IDs should be strings or
BigInt in library use, not unsafe integer Numbers. Arrays retain dimensions and
types, nonfinite values are distinguished, and no units are silently converted.
The caller must supply an independent valid reference; WebGPU/Wasm availability
and a returned answer do not establish numerical correctness or GPU attribution.

## On-demand environment diagnostics

`layeredDiagnostics` combines main-document temporal Performance/rAF/LoAF samples,
native tab active/frozen/discarded metadata, client resource evidence, optional
storage estimate, and optionally host CPU/memory/commit/cgroup/process and NVIDIA
aggregate metrics. `gpuRef` is a simple string path to an **existing** WebGL
context, e.g. `fixtureGL`; it creates no device or canvas context. `host:true` and
`hostGPU:true` are deliberate local sampling, not browser permissions or automatic
monitoring. Windows provider timeouts and unsupported values remain unavailable.

`deepDiagnosticBundle` selects `layered`, `health`, `resources`, `targets` with
`acknowledgeCost:true`; it does not implicitly capture every process or frame.
Existing `doctor`, configuration/version checks, network scope, source maps,
trace/raw export and explicit child-target routes remain complementary.
**HIGH OVERHEAD / SENSITIVE:** full traces, large model/cue/graph output, heap,
frame captures and complete media collections may consume substantial CPU, RAM,
disk and AI tokens. Keep them deliberate, bounded and local when useful. Chrome
debugger domain restrictions remain real; unavailable Profiler/SystemInfo does not
authorize a broader-scope fallback. Correlate timestamped evidence without
inventing AV/firewall/driver or server causation. Host GPU is a whole-device
sample, not this tab's GPU memory or hardware decoder proof.

## Full selected media and dependency acquisition

These CLI routes do not attach a browser. `asset acquire` and
`asset collect` can send explicit network requests and write artifacts.
The Node transport checks addresses independently of the origin allowlist.
It connects each hop through a fresh socket pinned to validated public DNS
answers or a public literal. A directly selected loopback literal is usable
with a loopback-only origin scope for local fixtures.
Local analysis commands work on the supplied inputs:

```
node tools/devaiaye.mjs asset acquire --request-file ABS_JSON
node tools/devaiaye.mjs asset collect --request-file ABS_JSON
node tools/devaiaye.mjs asset manifest --request-file ABS_JSON
node tools/devaiaye.mjs asset inspect --request-file ABS_JSON
node tools/devaiaye.mjs asset mp4 --request-file ABS_JSON
node tools/devaiaye.mjs asset derive --request-file ABS_JSON
node tools/devaiaye.mjs asset evidence --request-file ABS_JSON
```

`acquire`: explicit HTTP(S) URL, absolute fresh `output`, `acknowledgeRequest:true`,
byte/time budgets, optional trusted expected bytes/SHA-256/MIME. The Node transport
does not import browser cookies. Browser `downloadMediaAsset` retains authentication
in the browser, uses a bounded chunk reader and CORS/normal rights; its many bridge
round trips can be much slower and costlier for large files. No silent transport
switch. Native download/observed-body routes remain choices for different needs.

Acquisition records representation, source identity, hash and expected-field checks.
Node wire-content-encoded bodies and browser-decoded bytes are distinguished.
Interrupted output remains `.part` plus metadata. `resume:true` first verifies the
recorded length and digest of the local prefix. Preserve both files for
reconciliation if the checkpoint lacks evidence or contains an unrecorded tail.
Resume also requires matching request/resource identity, a safe validator,
consistent total and correct 206 range.
The writer appends only after validating the response.
One output lock prevents concurrent writers. Reconcile partial/final/receipt state
before another action; a receipt-write failure can leave the actual final file.
A server-provided ETag/digest alone is not independent content authenticity.

`collect`: fresh absolute `directory`, `acknowledgeCost:true`, HLS/DASH/glTF root,
chosen all/selected variants and languages, max files/bytes/depth/time. CLI,
library and MCP use the collection request schema before creating the directory
or sending a request. Standalone CLI and library collection default to Node
transport. Browser collection defaults to browser transport. Language
filters compare complete tags case-insensitively and preserve declared spelling
in the receipt. For a direct HLS media playlist with no language metadata,
`selectionReceipt.languageSelection` reports `language-unverified`. Its listed
bytes can still be fully acquired and are accounted for under `checks.transfer`
and `coverage.media`. A mixed HLS master/media playlist is retained with a
`mixed-hls-playlist` diagnostic. Collection stops at that playlist without
requesting its dependencies. Unfinished HLS declarations report their source
lines. Conflicting byte ranges and dependent implicit offsets produce gaps
without requesting the affected segments. For selected HLS capture, each
requested variant ID addresses the first observed master. Later snapshots
require a unique matching declaration and resolved URL, including the query.
The receipt keeps the original `id` and shows the snapshot's `observedId`.
Missing or ambiguous identities produce gaps. The same declaration can rejoin
the selection if it reappears within the live window. An ID missing from the
first snapshot stays unbound for the capture. Child playlists must match the
declared media or I-frame role. Duplicate rendition names block selection of
those entries. Quoted `CLOSED-CAPTIONS="NONE"` refers to a group named NONE.

An HLS media playlist requires one decimal-integer `EXT-X-TARGETDURATION`.
Each complete segment's declared duration, rounded to the nearest second, must
fit that target. Target duration gaps leave inventory coverage incomplete and
collection partial. `checks.transfer` and `coverage.media` still account for
any successfully acquired listed segments.
The parser uses compatibility version 1 when `EXT-X-VERSION` is absent.
Version-dependent declarations such as decimal `EXTINF`, byte ranges,
initialization maps, I-frame-only playlists and `SERVICE` captions report an
`insufficient-hls-version` gap below their required version. The gap makes the
collection partial and keeps successfully acquired segments in the transfer
receipt. Repeated singleton declarations such as `EXT-X-I-FRAMES-ONLY` produce
a duplicate-tag gap.

For DASH, `selection: {mode: 'selected', variantIds: [...]}` resolves IDs in
each period independently. If multiple occurrences in one period share an ID,
the inventory reports their `representationKey` values and the ID selection
skips those occurrences. For a static DASH manifest, inspect its inventory
with `asset manifest` and pass
`selection: {mode: 'selected', representationKeys: [...], manifestSha256: "..."}`
to pick the exact observed positions. Copy the digest from the inspection
result. A revision mismatch stops acquisition before fetching the selected
representation. Stable declared IDs are available through `variantIds`.

HLS and DASH transfers check the declared role, size, HTTP media type,
bounded body signatures, and previously observed manifest or range digests.
Manifest files, recognizable documents and images incompatible with the
declared streaming role produce rejected ledger entries. Received bytes remain
under `retainedFile` and count toward the byte budget. `roleEvidence` records
recognized signatures, conflicts and unverified fragments. For subtitles, a
transfer alone cannot establish completeness. Standalone WebVTT and TTML must
match their declared format. Acquired WebVTT initialization can identify
headerless segments containing cue, NOTE, STYLE or REGION blocks, including
segments with no cues. For ISO BMFF, a bounded inspection checks `wvtt` or
`stpp` text-track descriptors and links fragments to the initialization track
ID. When the available prefix or range cannot establish a subtitle role, the
collector retains the bytes and reports `subtitle-role-unverified`. These
checks do not decode the track or verify playback. Use `asset inspect` with
decoding enabled to check selected audio or video.

Live capture checks declaration continuity across the observed snapshots.
The receipt keeps the requested and final manifest source, capture epoch,
resolved transient gaps and open gaps. When a later snapshot repeats a
compatible segment or initialization declaration, the collector can reuse
its local bytes with source freshness marked unverified. A changed source
or conflicting overlap can start a new epoch or stop the affected selection.
DASH matches explicit Period, AdaptationSet and Representation IDs separately
from its timing, codec and initialization declarations. Conflicting declarations
for the same track start a new capture epoch. A new Period ID can enter the same
epoch. `continuity` marks missing or duplicate IDs as unverified. With missing
IDs, legacy position and matching declarations may support byte reuse within
one epoch. Duplicate IDs prevent cross-snapshot reuse for the affected tracks.
A validated origin cooldown defers further requests there through the
observed `Retry-After` deadline. Other explicitly allowed origins remain
eligible within the collection limits.

Unresolved DASH XLinks beneath a representation affect only selections that
include that occurrence. A `SegmentList` within a known adaptation set affects
selections that include a representation from that set. XLinks for an entire
adaptation set or period can hide undeclared representations and remain shared
uncertainty. The full manifest inventory preserves these gaps with the available
position indices. DASH uses the MPD XML namespace or the explicit legacy
unqualified form. Local `resolve-to-zero` links remove the referenced
declaration. Other XLink targets remain unfetched. Declared outside-period
addresses remain visible in the inventory with `periodIntersection: null`.
The default collection skips them. For archival collection, set
`includeOutsidePeriod: true` to acquire those declared byte resources and
retain their timing gaps.

DASH refresh honors a supported `minimumUpdatePeriod` and can follow an
`MPD.Location` on an already allowed origin. DASH availability estimates use
the collector's unsynchronized clock and appear separately from the actual
transfer. The collector does not synchronize through UTCTiming, apply MPD
patches, open unbounded dynamic timelines, or resolve external links or
representation dependency trees. LL-HLS parts are recorded individually.
Delta playlist history and server blocking/preload behavior remain outside
the collector's implemented capture model.
`maxFiles` caps file attempts across all manifest and asset transfers.
`maxManifestEntries` caps parser inventory categories per manifest (default 10,000,
range 1–100,000). The receipt reports which budget stopped collection. Retains raw
manifest snapshots and each init/segment/byte-range/buffer/texture with a ledger.
Unknown extensions/addressing, HLS GAP/delta/live history, missing selected tracks,
HTTP failures or budgets remain partial. Live capture is a chosen time window,
not an archive of unseen history. Encryption is reported; keys/protected-content
decryption are not implemented. Raw local manifests can contain signed URLs and
must not be shared casually; summary URLs omit query secrets. GLB/embedded data
and external glTF resources are inventoried, not arbitrary scene dependency closure.

`inspect`: absolute local file, optional trusted expected duration/format/track
counts/languages/dimensions/codec/colors/channel layout; ffprobe structure plus
`decode:true, acknowledgeCost:true` for full selected audio/video decoding.
`streamIndices` explicitly narrows coverage and omitted streams stay listed.
`mp4` inventories container box boundaries and basic header framing, including
the 16-byte user type in `uuid` headers. An empty file reports
`empty-box-inventory`. Codec semantics and decoded content require separate
inspection. Native FFmpeg tools receive a seekable descriptor for the selected regular
file using the `fd:` protocol and accept only the configured single-file media
formats. Playlist and project formats require a separate workflow. The selected
executables must support `fd:` and `format_whitelist`. Timeout/unsupported decoder is unverified,
not automatically corrupt. A valid complete wrong asset still fails independent
expectations; editorial intent and perceptual quality require external evidence.

`inspect` and `derive` use `timeoutMs` as one deadline for hashing and native
tool work. `maxInputBytes` defaults to 4 GiB. For inspection, `maxOutputBytes`
bounds combined native stdout and stderr. If the probe or decoder crosses it,
that phase reports `unverified-output-budget` with the observed byte count
and the configured limit.
`derive` selects explicit streams for remux or transcode to a fresh single-file
output. `maxDerivativeBytes` defaults to 1 GiB. A derivative at or beyond
the limit stays unpublished. FFmpeg may briefly exceed the threshold while
writing a packet or trailer in staging. The destination filesystem needs
hard-link support for exclusive publication. A remux can change metadata.
`evidence` composes supplied
task/source/application/render/acquisition/inspection/diagnostic receipts and checks
artifact hashes; missing layers stay missing and it does not infer causation.

## Installation, maintenance and actual qualification

The runtime lockfile pins `fast-xml-parser` for bounded DASH XML processing.
`npm run setup` installs a compatible local FFmpeg/ffprobe pair. Setup also installs
[ffmpeg.wasm and Mediabunny](PORTABILITY.md#required-portable-media-readers).
For `asset inspect` or `asset derive`, [choose a provider](guides/media-diagnostics.md#media-diagnostics)
in the JSON request. The native route can use those executables directly. Explicit absolute paths and existing compatible
`runtime/media-tools.local.json` overrides are also supported. Playwright's own
version-matched media helper is separate. See [installation and updates](PORTABILITY.md#standard-diagnostic-dependencies).
Historical qualification used separately pinned Three, MapLibre, Plotly and Cytoscape fixtures. In a source checkout, run the current media regressions with node --test tests/release085-media.test.mjs.

New live qualification is Windows existing Chrome only. Portable Node design and
synthetic Linux provider tests do not newly qualify Linux/macOS browser behavior.
See RICH040_VERIFICATION.json (local archive material) and research/2026-11-12-media-spatial-diagnostics/
IMPLEMENTED040.json for per-proposal implementation, evidence and remaining limits.
Older receipts retain their original version/platform scope.

### Bounded subscriptions in the library

Use the original session and claimed document. For a known application
object exposing supported on/off events, `browser.readRichAppObserver` and
`browser.closeRichAppObserver` take the handle returned by `openRichAppObserver`.
For a task-owned tab with native CDP watch support, `browser.readWebAudioGraph`
and `browser.closeWebAudioGraph` use the WebAudio handle.

```js
async function sample(client, tabId, trigger, audio = false) {
  const sub = audio ? await client.openWebAudioGraph(tabId, {ttlMs: 15000})
    : await client.openRichAppObserver(tabId, {
        path: ['map'], events: ['idle'], ttlMs: 15000, acknowledgeObserver: true
      })
  let events, cleanup
  try {
    await trigger()
    events = audio ? await client.readWebAudioGraph(sub.handle, {limit: 10})
      : await client.readRichAppObserver(sub.handle, {limit: 10})
  } finally {
    cleanup = audio ? await client.closeWebAudioGraph(sub.handle)
      : await client.closeRichAppObserver(sub.handle)
  }
  return {events, cleanup}
}
```

Replace the example map path and event with verified application values.
Inspect partial cleanup and dropped events. After expiry or repeated close
the observer may be missing. A shared WebAudio domain remains enabled.
A setup error can carry `observerHandle` for reconciliation. Never repeat
the trigger solely because cleanup failed.

### Numeric and virtual results

`numeric compare --request-file INPUT.json` requires `expected` and `actual`.
Use `options.expectedUnits` and `options.actualUnits` for unit checks.
The CLI rejects JSON numbers whose decimal values would silently change
during parsing. Nonempty string identifiers are compared literally.
Check `equal` in the result. The exit code reports execution.
For `numeric virtual-windows`, send `windows` containing `rows` with stable IDs
and a consistent revision. Use nonnegative integer bounds. By default, `start` and `end`
are inclusive indices of a contiguous result. A mismatch between their span
and the returned row count is reported. Set `options.boundsMode` to `sparse`
for filtered windows where missing indices are intentional. Revisited windows
can indicate cycling or an intentional return. No window summary proves a
complete server list.

## Bounding a virtual list

Use `expectedCount` and a stable version when available. If you also have
an independent export, supply `expectedIds` with up to 2,000 distinct
nonblank row IDs of at most 256 characters each and 64 KiB in total.
Use an empty array for an independently known empty set. These exact strings
stay on the host. Their count must agree with any explicit `expectedCount`
and fit `maxRows`. This mode checks through the scroll end even if the
count has already been reached. Inspect `keyCheck` for matched, missing and
unexpected counts. A partial traversal cannot establish that unseen rows
are absent. A matching set establishes neither order nor the values bound
to each key. Check these separately against the export.

Position can
advance through repeated IDs. The reader can sample a short tail again once
if the known count is missing. Both the time and window limits still apply.
Check `complete`, the ID list, `windowLog`, `stop` and `restoration`. A marker
alone cannot overrule a count mismatch. In visible mode many fully clipped
or transparent rows and markers are excluded. Explicit DOM mode can include
invisible templates.

## Content checks for virtual lists

`traverseVirtualList` can accept `requireStableContent: true`. Keep text enabled.
It requires scroll end and rejects truncated text or changes observed for
the same ID across windows. Unseen changes can still escape sampling.

For an independent check pass `expectedRows` instead of `expectedIds`.
For example, use `[{"id":"A","text":"Brno 120 Kč","value":"120"}]` with a
`valueAttribute`. Omit `value` when there is no value attribute. Exact text
and value must match per ID in any order. Keep the public reference on
the host. Limits are 2,000 rows, 64 KiB of IDs and 1 MiB of UTF-8 field data
combined, subject to transport limits. A reference implies strict checks.
Inspect `complete`, `keyCheck` and `contentCheck`. Only `matched` for content
compares against the supplied rows. `stable-observations` covers samples only.

### Ranked exports

For leaderboards or another sequence-sensitive export, supply
`requireOrder: true` with `expectedRows` or `expectedIds` in reference order.
Inspect `orderCheck.state` alongside completeness, keys and content.
`matched` covers the sampled DOM sequence. A different sequence or reversal
within a sampled window yields `mismatch`. Partial agreement is
`incomplete`. A null first mismatch index can mean the first-seen IDs
matched but a later window disagreed. The default remains order-insensitive.
Use an independent reference from the same revision. CSS layout, unseen
rows and the server's sort criteria need separate evidence.

## Checking a particular media stream

`asset inspect` accepts `expected.duration` and `durationTolerance` in
seconds. Both ends are inclusive. The default tolerance is 0.1 seconds.
A container duration is only as precise as the probe data.

`expected.audio` and `expected.video` describe the first track of each type.
`expected.languages` searches all tracks, including subtitles. Those checks
are independent. To require a Czech stereo audio track, use a single rule.

```json
{"expected":{"streams":[{"type":"audio","language":"ces","channels":2}]}}
```

An optional `index` is the absolute stream index returned by ffprobe.
Use `requireDecoded:true` on the rule for evidence of a selected decode and
configure decoding for that stream. Inspect `witnesses` and their `indices`.
A matching subtitle or a different audio track cannot complete that rule.
An unverified decode does not establish playback quality.

Use `inspectAssetManifestFile` with `file` and the intended base `url` to
interpret a stored manifest. `collectMediaAssets` takes an authorized URL,
a fresh destination directory and `acknowledgeCost:true`. Check each local
file. `compareNumericValues` compares supplied numeric evidence under the
selected rules. A matching number cannot identify a stream.

## Revisit a virtual list

For `traverseVirtualList` choose `recheckWindows:1` to revisit the first
window or up to 8 to sample additional positions. The default is 0.
Reserve enough time and `maxWindows` for both passes. After reaching the
expected count or end marker, the reader returns through selected positions
in reverse order. Check `recheck.state`, `stop`, `totalWindows`, the fields
compared and restoration. A change at the same revision invalidates
completion. Missing observations or a full budget leave the recheck
incomplete. Even a match covers only the sampled rows and fields. Compare
an independent export if the task requires a coherent point-in-time list.

`SCROLL_PRECONDITION_FAILED` with `dispatch:"not-attempted"` means the
reader did not start scrolling. Inspect `targetDiagnostic.reason` and
read the current list, revision and document again. If a revision changes
during the traversal, keep the partial results separate and inspect where
the reader stopped and whether it restored the viewport.
