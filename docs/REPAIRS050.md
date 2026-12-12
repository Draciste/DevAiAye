# DevAiAye 0.4.10 — audit repairs and selective results

Integration of AnArcheolog's 2026-11-13 audit of 0.4.9. The independent report and
its evidence remain unchanged. Historical verification: `AUDIT050_VERIFICATION.json`.

## Correctness and recovery

- **N01:** compact checkpoints have a total 7 MiB UTF-8 write budget beneath the
  8 MiB read limit. Large inline results spill to bounded, hashed local artifacts;
  unavailable delivery is explicit and blocks dependent work. Oversized metadata
  cannot replace the previous checkpoint. Confirmed effects remain distinct from
  successful result delivery. Keep the original checkpoint until its replacement validates.
- **N02:** semantic visibility accepts a child overriding inherited
  `visibility:hidden`; actual ancestor suppression is still respected. This is
  CSS visibility, not a guarantee of viewport presence or freedom from overlays.
- **N03:** `semanticOptions` continues a bounded source scan using `nextCursor`.
  Pass it as `cursor`, keeping the same selector/query; omit offset on subsequent
  calls. Empty filtered pages can still have valid forward progress. Five-minute
  document-bound cursors expire or are evicted; source mutations invalidate them.
  Silent `selected` changes within a multiple select may escape detection when
  `selectedIndex` is unchanged; the output states that limitation.
- **N04:** `waitForState` uses the same Playwright locator family as `actOn`.
  Open CSS shadow roots are covered; closed roots and child frames are not.
  Absence is only scoped absence. Identity checks before/after and between samples
  produce `source-changed`, rather than mixing documents into a ready result.
  Marker/time limits produce `incomplete`. Inspect the same document again before replaying an action.
- Controlled timing also reproduced the suspected stop-reason overwrite.
  Cancellation now retains priority over budget and pause. This test did not
  establish an action executing after cancellation.

## Small discovery, optional detail

`semanticControls` now defaults to `mode:"interactive"` and omits long CSS paths.
Values, ranges, selected/disabled states and short element references remain.
Use `mode:"all"` for structural roles and `includeSelector:true` for paths.
`semanticResolve({reference})` obtains the current path of that same live element;
it rejects expired/disconnected references. This is new DOM inspection, not a
retained snapshot, and remains limited to the main-document subtree.

`reader({scope,...})` uses native first-match CSS scope lookup before spending the
content traversal budget. `scopeMode:"bounded-scan"` retains the previous bounded
search. Native selector computation cannot be interrupted mid-call; duplicate
matches are not certified unique, and shadow/frame coverage is not implied.

`frameSummary({maxFrames:200})` collects bounded Playwright frame metadata in one
target run, with source identity checks and parent indices. `provider:"both"`
additionally compares the CDP count, not identities or equivalent coverage. URL
paths can still be sensitive. Owner binding, sandbox and permission analysis are
separate deeper routes; a short inventory does not replace them.

For bounded frame content, call `frameSummary({includeReadTargets:true})` and
pass a returned child `readTarget` as `readFrame050({target: readTarget})` on the
same tab and connection. This can read a child of a frameset even when the
main document has no body. Refresh the inventory after a document replacement
or frame-tree change. Results cover the selected light DOM within the read bounds.
Set `gridStructure:true` to read a structured grid in that selected frame.
`visibility`, `collectControls`, and `independentBudgets` have the same
purpose as in `readPage`. An explicit CSS selector must resolve to one element
in the identified document. Without a selector it uses the document body
or the document element, including XML documents with no body. Check
`scopeChoice` for the selection and content type. Use `visualInventory` for a
small list of visual elements and frame owners in that specific document.

For a selected frame panel, request `viewportGeometry:true` with one explicit
CSS `selector`. Use `geometry.clip` only when `geometry.state` is `observed`.
It is a main-viewport CSS rectangle measured through Playwright and bounded by
the current viewport and frame-owner boxes. `visualInventory.items[].box` is
frame-local. Re-measure after movement or resize and check the captured content.
An active light-DOM option can supply `idLocator.nativeSelector` for another
`readFrame050` on the same target. The separate `idLocator.selector` is the
Playwright selector. [Playwright bounding box coordinate space](https://playwright.dev/docs/api/class-elementhandle#element-handle-bounding-box)

`scrollPage({selector,deltaX,deltaY,postcondition,rowWitness,timeoutMs})` scrolls a unique
container, or the viewport when selector is omitted. It uses DOM `scrollBy`, not
a native wheel event. Returned geometry measures immediate position. A
row witness (`{selector,keyAttribute}`) samples CSS-visible keys with positive
viewport intersection after ancestor clipping. Check `rowProgress.coverage`
when interpreting the sample. No sampled rows leaves row progress unverified,
even if the offset changed. An explicit postcondition can verify a specific
application goal.
`rowProgress.movement` records offset change separately from row keys.
When the scroll moved and key changes are unverified, use the same-container
read suggested in `nextStep` before deciding whether to scroll again.
A later timed-out probe can leave an earlier coherent result in `after`.
`coverage.afterStopReason` identifies that boundary.
A missing first intersection callback can trigger one more observation within
the original deadline. Before movement, a retry reserves time for the action.
`coverage.beforeIntersectionRetries` or `coverage.afterIntersectionRetries`
records it. The scroll is issued once. An observed empty list is `[]`.
An unavailable observation without row evidence is `null`.
Preconditions such as a missing or ambiguous container are reported before scroll.
Unknown effects
are journaled and must be reconciled before replay. No implicit force input.

These methods are available through the library and the common CLI/MCP developer
route; query the catalogue for the exact schema. Existing readiness, drag,
hit-test, canvas inspection and interference routes are mapped with their limits
by the [public catalogue](../CATALOG.md).

## Query a retained result without another browser read

`devaiaye_result` retains its original default chunk-reading contract and adds:

```jsonl
{"handle":"HANDLE","mode":"inspect"}
{"handle":"HANDLE","mode":"select","query":{"path":["results"],"fields":["index","valid"],"offset":0,"limit":20}}
{"handle":"HANDLE","mode":"select","query":{"path":["rows"],"where":{"path":["status"],"equals":"failed"},"limit":20,"scanLimit":1000}}
{"handle":"HANDLE","mode":"export","output":"/explicit/new/local/result.json"}
{"handle":"HANDLE","mode":"release"}
```

Use an actual local absolute path appropriate to the host for export. Export
creates a new file exclusively; it does not overwrite. It preserves the complete
original JSON bytes/hash, while selection explicitly reports its partial scope.
`nextOffset` is a **source-array position**, not the number of matching rows.
Read offsets, selection offsets, and numeric path segments must be integers
from zero through `Number.MAX_SAFE_INTEGER` (9,007,199,254,740,991).
Read offsets count UTF-16 code units in retained JSON text. Selection offsets
must also fit the selected array.
An oversized selected item requires narrower fields/path or full export; retrying
the same selection cannot help. Filters use inert own JSON properties and literal
equality, with no expressions or arbitrary code.

Handles retain the existing 10-minute process-local TTL, 16 MiB per result and
32 MiB total budget. Restart loses them. Each query parses the retained bounded
JSON again; reduced transfer is not free CPU or a measured billing-token saving.
Metadata includes original size/hash and expiry. For detail already present in a
retained observation, select its path/fields rather than reacquiring the page.
Fields never acquired originally cannot be recovered by such a query.

## Qualification and operation

Tests distinguish synthetic timing/runner fixtures, actual stdio MCP transport,
disposable real Chrome rendering and the installed extension bridge. No automatic
upgrade of prior Linux/macOS qualification is implied. Known-scope direct access
is allowed; do not impose a compulsory sequence of increasingly expensive reads.
Metrics should compare completed goals, calls, bytes and time; claim billed tokens
only when measured. Application markers are site-specific, and always-pass CAPTCHA
fixtures are not evidence of bypassing production protection.

References used for the repairs: [Playwright shadow locators](https://playwright.dev/docs/locators#locate-in-shadow-dom),
[CSS visibility](https://developer.mozilla.org/en-US/docs/Web/CSS/visibility),
[MutationObserver.takeRecords](https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver/takeRecords).
