# Media diagnostics and evidence

<a name="media-evidence"></a>
<!-- guide: MEDIA040_NOTES -->

# Media diagnostics v0.4.0 implementation notes

Use `browser.downloadMediaAsset` for authorized media acquisition. Verify
the resource type and transfer outcome separately. For URL acquisition,
interrupted prefixes and transfer metrics see [access workflows](../ACCESS_WORKFLOWS.md).

For a transfer that needs independent destination enforcement, select
`transport: "node"`. It connects using validated direct addresses and does not
reuse Chrome credentials. Browser transport outside explicit loopback fixtures
requires `acknowledgeBrowserTrust: true`, in addition to the request or
collection acknowledgement. The browser applies its own network and page context.
The receipt labels its destination as unverified and the bytes as page-reported.
An independently known `expected.sha256` can verify the stored representation.
For a claimed same-origin resource supported by the legacy provider, the separate
`retrieveResource` route uses an isolated Chrome context and refuses redirects.
Isolation there describes the execution context. The browser still chooses the
network destination and may apply service-worker behavior.

`mediaMethods` is a mixin for BrowserAccess; it requires an already claimed target and the existing targetCode/run/CDP/watch APIs. All selectors refer to exactly one light-DOM media element in the selected main document; no fallback to a different match or frame. No play, seek, permission request, microphone capture, context creation or browser flag changes are performed. URLs are not returned in media metadata. Path-based access is only to an explicitly named, trusted page object; do not use page-provided paths/actions. Main-world observers are discoverable and modifiable by the page and are not independent witnesses.

- `mediaInfo(tabId,{selector,includeCues=false,acknowledgeContent=false,maxTracks=20,maxCues=30})`: finite snapshots, text track metadata, bounded cue text only after acknowledgement, overlap among returned cues. DOM controls/accessibility hints are incomplete; disabled tracks may hide cues; no inspection of burned-in captions or speech correctness. Current time and counters do not prove visible video or audible sound. Source generation is tracked internally for the observer and represented by type/presence only.
  Select one audio or video element with native CSS. The diagnostic distinguishes
  invalid syntax, no match, multiple matches and a non-media element from
  transport failures. Playwright locator extensions such as `>> nth=0` are not
  native CSS. The same selection rule applies to media observers and frame capture.

`mediaInfo` can report `assessment.source` as `source-not-supported` even
when a browser advertises the format as `probably` in `assessment.support`.
Verify the selected source and its response. Compare actual decoded frames
with a known-good local sample in the same engine before claiming playback.

HLS inspection reports `programTimeline` separately from resource inventory.
It preserves declared time anchors and UTC when the offset is known, flags
contradictory or invalid declarations, including explicit intervals that
overlap across discontinuities, and retains discontinuity numbers. The
diagnostic does not infer wall-clock time for unanchored segments.
- `startMediaObserver(tabId,{selector,ttlMs=10000,intervalMs=250,capacity=200})` returns serializable handle; `readMediaObserver(handle,{cursor=0,limit=100})` returns monotonically sequenced records, gaps and overflow; `closeMediaObserver(handle)` stops timers/listeners. Handle requires same connection/session/document. Sampling is time-limited, capped, and ends on source change or element detach. Callback records carry mediaTime and presentation timestamps, with frame counts where offered. Record absence is not proof of no frames. Observer TTL cleanup can be delayed by browser suspension. `sampleMedia(tabId,{selector,durationMs=2000,intervalMs,capacity})` samples up to 10 seconds requested in a single page evaluation, reports elapsed time and the close result; its observation state is the state at read, before close. Throttling can extend the window or cause expiry; cleanup is not guaranteed in a crashed or navigated target.
- `mediaCapabilities(tabId,{direction:'decoding'|'encoding',config})`: exact `MediaCapabilities` config; reports supported/unsupported and smooth/powerEfficient estimates or invalid/unavailable. No decode, encode, physical output, HDR fidelity or hardware proof. Bitdepth/colorspace/channels should be provided explicitly in the supported config where available.
- `rtcStats(tabId,{path:['explicit','peer'],limit=100})` only calls the selected existing object's getStats and returns a bounded allowlist of aggregate fields; excludes device addresses, candidate identifiers and raw stats. `totalRecords` counts all stats entries and `matchingRecords` counts supported types. `truncated` indicates that the limit omitted matching entries. It neither obtains a microphone nor proves audio.
- `timelineState(tabId,{path})`; `timelineChange(tabId,{path,action,expectedVersion,expectedAfter,summary})` uses explicitly supplied adapter with `getState()` and `apply(action)`. Version mismatch prevents dispatch. Changes use existing `effect` operation reconciliation semantics; unmatched postcondition/transport failure is unknown and must not be automatically replayed. Caller-defined state can contain sensitive content; only use a trusted fixture/adapter. Exact deep JSON state equality is a caller-provided postcondition, not independent export verification.
- `openWebAudioGraph(tabId,{capacity=256,maxBytes=1048576,ttlMs=30000})` subscribes before `WebAudio.enable` on a task-owned tab. `readWebAudioGraph(handle,{after=0,limit=100})` provides bounded raw CDP graph events, possibly sensitive; `closeWebAudioGraph(handle)` closes the watch but deliberately does not disable the potentially shared CDP domain. Missing, truncated or dropped events mean incomplete graph. `webAudioRealtime(tabId,{contextId})` requests metrics for a known context; reports unavailable when denied/unsupported. Realtime metrics do not establish audible output.

`captureMediaFrames(tabId,{selector,directory,durationMs=2000,intervalMs=500,maxFrames=30,maxBytes=33554432,acknowledgeCapture:true})` sequentially screenshots the selected element and spools PNGs to a new directory with `manifest.json`. The directory must not exist. Each result records timing brackets, media-time snapshots, dimensions, hash and scheduled offset. The receipt reports missed schedule slots, limits, partial failure and manifest-write status. The screenshot is of the rendered element and may scroll it into view; it is not a decoded frame capture or proof of physical display. It captures no audio. Only one screenshot/write is in flight; limits apply to stored PNG bytes after browser allocation and transport, not peak memory, and an in-flight capture can exceed the requested deadline. A navigation, selected-element replacement, source change or observed media `emptied` event stops further capture; transitions between checks can still be missed. On a write error already completed PNGs are retained; if even the manifest fails, the returned receipt is the only manifest. Existing manual recording/export facilities or a separate specialist workflow are needed for full media acquisition. No source-frame completeness, durable recording, encoder throughput or disk-backpressure claim is made.

This package does not implement an encoder pipeline, durable media spool, per-channel acoustic verification, decryption, hardware decode verification, arbitrary framework discovery, or automatic graph reconstruction.

Initial verification used Node synthetic tests. Use `npm test` from this checkout for the maintained media tests and see [repository checks](../REPOSITORY_CHECKS.md) for their coverage. A live owned fixture should exercise playback, pauses, source replacement, loops/seek/rate, variable/dropped frames, overlapping captions, unsupported exact codec, delayed callbacks and observer cleanup; a created AudioContext with tone/silence/disconnected nodes and realtime measurements; explicit fake-source RTCPeerConnection; timeline version/trim/undo and postcondition; suspension and navigation. Verify real domain/event availability, graph event loss and cross-process handle continuity on each supported desktop platform. Physical audio/display, protected media and server state remain unverified.

<a name="media-diagnostics"></a>
<!-- guide: MEDIA083 -->

# Media fixes 083

## Inspect a local recording

Use `local.inspectPortableMedia` from the catalogue. In MCP call
`devaiaye_artifact` with method `inspectPortableMedia`. For the CLI run
`devaiaye parity inspectPortableMedia --request-file ABS_JSON` with a
request like this, substituting the absolute path of a local regular file.

```json
{"file":"/data/recording.mp4","provider":"ffmpeg.wasm","crossCheck":true,"decode":true,"acknowledgeCost":true}
```

On Windows a path such as `C:/work/recording.mp4` works in JSON.
Omit `decode` for structure only. Select the reader explicitly.

- `ffmpeg.wasm` runs ffprobe on the bytes, then optionally decodes the
  selected audio and video streams. Inspect `decode.state` separately.
  Set `streamIndices` only from this reader's inventory. Codec support
  varies by build. For example, JPEG XL can be identified without decoding.
- `mediabunny` reads supported container metadata, even without browser
  WebCodecs. This integration decodes only mono 24 kHz signed 16-bit PCM
  WAV. Track ordinals belong to this reader. Omitted tracks, missing
  metadata and chapters need other evidence.
- `crossCheck: true` compares the other parser on the same bytes. With
  native or WebAssembly FFmpeg the second reader is Mediabunny. Check
  `crossCheck.state`, `differences` and `unknown`. Matching comparable
  fields within 100 ms for duration cannot prove correct playback or a
  complete timeline. A damaged stream can have two matching headers.

For `devaiaye asset inspect --request-file ABS_JSON` the same choices work,
plus `provider: "native"` (default), `"auto"` and optional `expected` fields.
`auto` prefers native and can use ffmpeg.wasm if a required managed
executable is absent. An explicit override, failed integrity check, denial,
timeout or decode error does not trigger a retry with a different provider.
Native execution and file publication are outside the portable MCP method.

For a new local file use `devaiaye asset derive --request-file ABS_JSON`.
Choose `native`, `auto` or `ffmpeg.wasm`. Supply a fresh path, select only
the intended streams, and verify the resulting file and its timeline.
A remux can preserve every selected packet's payload while rounding its
time stamps to the new time base. Check chapter boundaries and subtitles
separately. If a data track cannot be mapped, review the inventory before
explicitly selecting a smaller set.

```json
{"file":"/data/recording.mp4","output":"/data/copy.mkv","provider":"ffmpeg.wasm","mode":"remux","streamIndices":[0,1],"acknowledgeTransform":true}
```

For `mode: "transcode"` name both encoders via `videoCodec` and `audioCodec`.
Unsupported stream mappings and encoders can fail. The derivative receipt
reports original and derived SHA-256. Test required chapter and subtitle
content explicitly. Conversion can shift timestamps and change tags.

Each portable job works in memory. Input is at most 64 MiB. Keep a
derivative below 64 MiB. Diagnostic output is limited to 4 MiB. The default
deadline is 30 seconds, with a portable limit of 120 seconds. Set smaller
budgets where appropriate. Prefer native tools for large files. See
[installation, permissions and offline use](../PORTABILITY.md#required-portable-media-readers).

## Earlier media fixes

For `local.writeArtifact` choose a new destination, specify the format and
byte limit, and verify the resulting file. See [mining workflows](../MINING_WORKFLOWS.md)
for the record and metadata contract.

Candidate 0.4.42; baseline 0.4.41 remains unchanged. DASH SegmentList `SegmentURL@index` is emitted as an `index` resource with `indexRange` and the same `segmentIndex`/representation as its media entry. An index range without an external index URI is not treated as another download. Initialization and inherited SegmentList remain supported. The collector applies its ordinary origin, file, byte, and transfer limits to the added resource.

XLink href attributes are detected using their bound XML namespace before namespace removal. The parser does not resolve them; it records `unresolved-dash-xlink` and incomplete inventory, and the collector reports a partial collection. The gap reports the element name, not the potentially sensitive href. This is detection, not full XLink expansion, XSD validation, or a claim that all other unsupported DASH features are detected.

Each representation now reports declared BaseURL alternatives by hierarchy level, resolved against the selected parent, including serviceLocation. The selected first URL remains the acquired resource; no automatic fallback, network expansion, or exponential cross-product is performed. `maxEntries` bounds the cumulative alternative metadata emitted across representations; a large manifest may be rejected at this explicit budget. Alternatives under nonselected parents are not expanded, and their availability is untested. Public collection/inspection metadata uses existing URL redaction.

For browser-decoded output with a visible non-identity encoding or CORS-hidden encoding, encoded Content-Length is not used as the output budget or output progress expectation. Streaming maxBytes remains enforced against stored bytes, and length/digest checks remain explicitly unverified when representations differ. Partial checkpoints for these responses have no resumable validator or encoded total, preventing a later unsafe append. Node content-encoded and known-identity bodies retain the length precheck.

Collection receipts include `coverage.refresh` with the number of attempted
refreshes, parsed root observations including the initial manifest, and the stop
reason. When the next refresh falls outside the time budget, `nextOpportunity`
records the delay and remaining time at that decision. A null delay with an
active origin cooldown means no finite next attempt was scheduled. These fields
help interpret `window-captured` when only the initial manifest was observed.

Evidence: `plugin-auditor/audits/devaiaye-merged-083-20261117/media/baseline.tap` and `candidate.tap`. The same six focused tests produce six failures against immutable 0.4.41, showing the relevant observed old behavior; against candidate, those tests plus six selected existing test files pass (49 tests). These are local parser, mock-transport and synthetic collector checks; no Chrome, remote media, playback, VM, full suite, or server behavior is claimed. BaseURL handling is an availability/fidelity improvement, not evidence that every mirror is required.
