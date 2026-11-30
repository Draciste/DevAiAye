# Selected application state and evidence continuity

For standard ARIA indexes, `window.observedGridCount` and row-local `gridOrdinal` distinguish the logical grid owners present among the observed rows. With several owners the aggregate range, gap and duplicate statistics are null. Select one grid to query those statistics. Ordinals are local to this read.

These optional routes extend existing diagnostics. Use one selected frame/model or
small DOM window first; broader discovery and raw evidence remain available on
request. No full-site bootstrap, automatic downloads or new provider is required.
Discover exact schemas with `catalog --method browser.waitApplicationState` or
`schema waitApplicationState`; CLI/MCP use the existing developer/artifact facades.

## Readiness is a selected assertion

`applicationState(tabId, options)` observes an existing application instance.
`waitApplicationState(tabId, options)` waits for one named phase: `appReady`
(default), `rendered`, `persisted` or `change`. It never dispatches a map action.
An observed result is **not** a completion verdict: inspect `wait.matched`,
`wait.outcome`, the selected phase and continuity. Timeout/sample limit remain
unmatched. Persistence requires an explicit predicate and is still only a page
assertion, not independently verified server storage.

Example options for an existing child-frame model:

```json
{
  "adapter": "model",
  "path": "auditModel",
  "frameIndex": 1,
  "versionPath": "auditModel.version",
  "expectedVersion": 7,
  "fields": ["auditModel.pendingTiles"],
  "phase": "rendered",
  "predicates": {
    "rendered": [
      {"path": "auditModel.rendered", "equals": true},
      {"path": "auditModel.pendingTiles", "equals": 0}
    ]
  },
  "timeoutMs": 10000,
  "pollMs": 200,
  "maxSamples": 100
}
```

Paths are dot paths from the selected frame's `globalThis`, **without** a literal
`globalThis.` prefix. Fields/predicates are absolute within that frame, not relative
to `path`. Private ESM/closure state is not thereby exposed. Unknown scope/options
fail before reading. `expectedFrameDocument` optionally pins String(timeOrigin).
The selected Frame object, frame URL/document, main claim and main URL/document are
checked. Missing/replaced instance, version drift/mismatch and uncertain listener
cleanup cannot complete a wait. Multiple reads are not an atomic transaction.

Adapters:

- `maplibre`, explicit `path`: combines loaded, style/viewport tile readiness and
  movement signals; an idle event only wakes a fresh check. No new map is created.
- `openseadragon`: explicit `path` or `selector` resolved through existing
  `OpenSeadragon.getViewer(element)`; uses the viewer's current fully-loaded signal.
  This does not verify the entire original image or inspect its pixels.
- `openlayers`, explicit `path`: movement signals alone do not establish readiness.
  `rendercomplete` can establish `rendered` only with known unchanged view/version
  and all relevant listeners registered. New movement/load/view invalidates it.
  Supply `versionPath` for this event-backed route; otherwise completion stays
  unknown unless an explicit predicate establishes it.
- `model`: only caller-selected fields and predicates; no inferred ready formula.

Explicit predicates take precedence even when unknown; no fallback from a failing
getter to a positive adapter signal. Fields distinguish observed/absent/error/
unavailable. Events, getters and page claims are untrusted; polling, event cleanup
and time bounds are cooperative and cannot preempt a blocking page getter.
Neither returned command nor `document.readyState=complete` establishes rendering.
For pixel-critical work, verify the relevant final view independently.

Existing `richAppSnapshot`/`waitRichAppState` now also accept selected `frameIndex`
and optional document pin and report model paths precisely. Their array paths keep
the existing contract. `richAppAction` still supports only the main frame; a child
frame action is rejected explicitly rather than silently routed to main.

## Virtual tables and better source choices

`virtualViewSummary` scans one selected light-DOM root (default `[role="grid"]`),
bounded to 5,000 nodes and 100 returned rows by default. It separates ARIA declared
totals from observed/returned rows, header hints, logical index range/gaps and
repeated indices or caller-selected keys. Select `rowSelector`, `indexAttribute`,
`keyAttribute`, `frameIndex` and up to ten `viewAttributes` when useful. Both
selectors allow up to 2,000 Unicode code points. No shadow
trees, automatic scrolling, stable global identity or complete server dataset are
implied. Full traversal/model extraction remains a separate explicit operation.

Offline `assessRepresentations065` accepts a `current` representation and up to 100
explicit `candidates`; it compares supplied dimensions, roles, region, metadata and
provenance. It never probes, fetches or decodes them. A larger declared original or
IIIF/DZI manifest is only a candidate for checking; content, ROI, actual pixels,
version, encoding, access and quality still matter. URL labels omit credentials,
query and fragment; exact-input hashes are not anonymization, and supplied metadata
may itself be sensitive. Output/metadata limits preserve truncation markers.

## Repaired existing boundaries

Page-tool catalogues retain unvisited frames and absent/error/unknown distinctions
in coverage and fingerprints. A stable empty catalogue is not proof of API absence
when discovery failed. `diagnoseAction` handles SVG/MathML without applying HTML
getters to incompatible receivers and retains form-clobber protection.

HTTP Link relations belong to each evidence edge, even for a shared target URL.
Candidate deduplication preserves bounded competing origins/MIME/version/locators,
deterministic maximum-evidence ranking and truncation; repeated evidence is not
independent corroboration. `sourceRecon` retains observer cursor, next page, dropped
records and window state without automatically draining the observer.

Uncertain CPU-profile/logpoint starts retain the validated exact recovery `handle`
in MCP errors. Reconcile that handle with `reconcileDebugStart` before replay.
Bundle verification stops file reads at its cumulative 128 MiB budget; remaining
files are `not-verified`, not inaccessible or verified. Search reuses verified
bytes instead of re-reading/re-hashing every file. I/O, integrity, invalid UTF-8 and
budget outcomes stay distinct. Unknown semantic scope keys are rejected rather
than broadening an intended narrow read.

## Provenance and qualification

This integration independently adapts the Draciste WOT mod 0.4.22 audit's eight
findings and associated workflow recommendations to current source. Original peer
files stay read-only. Release evidence: AUDIT065_VERIFICATION.json (local project material).
Windows Chrome fixtures/public viewer qualify the listed paths, not every browser,
OS, third-party API or installed-extension transport. Earlier positive peer live
observations retain their own source/scope and are not relabelled as fresh tests.

Primary adapter contracts: [MapLibre Map](https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/),
[OpenSeadragon Viewer](https://openseadragon.github.io/docs/OpenSeadragon.Viewer.html),
[OpenSeadragon namespace](https://openseadragon.github.io/docs/OpenSeadragon.html),
[OpenLayers Map](https://openlayers.org/en/latest/apidoc/module-ol_Map-Map.html),
[OpenLayers View](https://openlayers.org/en/latest/apidoc/module-ol_View-View.html).
