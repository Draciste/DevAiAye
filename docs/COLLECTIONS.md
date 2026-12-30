# Count rows, identify links and check a change

Use `browser.observeCollection` on a claimed tab. The arguments below are
method options. Bind the session and tab separately. Inspect the schema with
`node bin/devaiaye.mjs schema browser.observeCollection`.

```json
{
  "selector": "#results",
  "rows": "li.item",
  "keyAttribute": "data-id",
  "labelSelector": ".name",
  "linkSelector": "a.title",
  "kind": "records",
  "limit": 20,
  "indicators": {
    "total": ".result-count",
    "filter": "#active-filters",
    "page": "[aria-current=page]",
    "pageSize": "#shown-count",
    "detail": "#selected-title",
    "empty": "#empty-state"
  }
}
```

Select one light DOM region with native CSS. Rows are relative to it.
Indicators are separate document-level observations. The header might count
the entire archive, the detail pane just one record, and the mounted list
only the current page. Check the right region and any loading, access or
error signals before treating a zero as meaningful. Use public text only.

* Count works with `kind:"records"` and a stable unique key. Count linked
  files separately with `kind:"links"` and a selector for each anchor.
  A work can have several files. Two links can also return identical bytes.
  Verify the original download and compare file digests separately.
* For suggestions use `kind:"suggestions"` and `input` with the control
  selector. Compare visible, active and selected items, `related` and
  `expanded`. A wrapper and its link can represent one suggestion.
  Confirm the actual selection and locality in the resulting record.
* Check `counts.distinctExactTargets`, `distinctDisplayPaths` and
  `hiddenDifferences`. Several complete addresses can share one display
  path. A change to a session parameter alone can also change the address.
  Ordinals are local to a sample. By default the destination summary omits query values. Compare `visibleLinkOccurrences`, `distinctVisibleTargets`
  and `distinctVisiblePaths` for the CSS-visible subset. These counts do not
  establish whether an overlay blocks a link. Row text, headings and paths
  can still be sensitive.
* Use `context:true` for surrounding text and the closest section heading.
  `label` samples DOM text. `readableLabel` filters out hidden text nodes.
  `adjacent` keeps short neighboring fragments separate. For example, the
  last digit of a printed year might be outside the link. Verify the opened
  volume independently. A row with several links needs an unambiguous `linkSelector`.
  Missing, duplicate or unstable keys limit the comparison.

The default capture is bounded to 1,000 candidate rows and 400 ms. Inspect
`coverage` for the actual extent, time, size and clipping. The default reply
returns up to 24 items. Continue only after a successful read of the same source with a valid
`next.cursor`. Pass that `cursor` and optionally `limit` (1–100) as the **only**
options to the same method. Text in `next` is guidance. Resolve a missing
scope or changed document first. Each continuation rechecks the sample.
A change calls for a fresh read. Reaching the end of
the captured prefix leaves unmounted or remote pages unchecked.

Repeat the original options with `compareTo` set to the earlier `snapshot`.
Check `comparison.sameDocument`, `sameRoute`, key quality, changed indicators
and examples of added, removed, moved or changed rows. A missing row can have
scrolled off screen. Even `sameSampledOrderAndContent:true` covers the
sampled fields only. To observe an authorized change, `actOn.observeResults`
takes the region and row options above with optional `waitForChangeMs`
(100–5000). It reads before and after the action. Its summary supplements
the postcondition. It never repeats the action to force a change.

When a command returns a timeout, the requested observation can still
show changed rows or control state. Keep the uncertain command outcome.
If the transport lost its reply, the error preserves the original
`resultsObservation.before.snapshot` when available. It does not issue
a new command. Reconcile the original claim first. Then compare a fresh
authorized observation with the same options and that snapshot. Omit
`waitForChangeMs` for `observeCollection`. A readback across origins is
refused even if the original list was absent.

Compare `controlChanges` (expansion, association and input count) separately
from selected rows, visible suggestions, unique keys and detail indicators.
An active descendant can be the single link inside an option. A duplicate
ID does not establish focus. Five suggestions, 31 works and a selected
location may all belong to different scopes. Verify the locality and
record key before acting. A page can change without changing its URL.
Across paginated results, keep the page, filters and stable keys with each
sample. Equal place names or addresses can refer to distinct records.
Two download targets may serve identical bytes. A latest-edition link
may later serve a different file. Verify the saved bytes separately.

## Count table records without counting headers or alternate layouts twice

`browser.observeCollection` preserves source order. For public listings, use
`publicIdParameters` only for site-documented public numeric identifiers.
Parameters such as a session token remain out of the destination projection.
A link's target declaration or fragment alone does not establish a page
transition. Check the actual tab, route and record after acting.
With `context: true`, compare `destination.samePath` (origin and path),
`queryChanged` and `inlineClickDeclared` on the row. The last flag covers
the inline attribute only. Other listeners may also handle a click.
`destination.publicIdRelation` compares each requested numeric identifier
only on the same origin and path. A repeated parameter is ambiguous. Even
the same ID can open different content. Opening the address directly may
differ from clicking the site's own control.

```json
{
  "selector": "#catalogue",
  "rows": "tr",
  "linkSelector": "a.record",
  "context": true,
  "table": {"columns": [0, 1], "exact": {"column": 0, "text": "ERAF.1"}},
  "publicIdParameters": ["documentId"],
  "indicators": {"pageSize": "#size", "range": ".range", "nextPage": "a.next"},
  "limit": 10,
  "recheckAfterMs": 500
}
```

Column indices are zero-based DOM cell positions, without expanding spans.
Check `position.cells` and `tableSummary`. Exact comparison preserves case
and punctuation after whitespace normalization. It reports matches, differences
and unknowns across sampled data rows, without filtering. Check heading rows,
missing cells, visibility and `coverage` separately. `sameSampledTargetOrderAs`
applies to the sampled target sequence only. A link-level sample may count
several occurrences in the same row. Use `rows:"tr"` for row totals.
With table coordinates, `disposition.visibleData` counts distinct data rows
with a visible sampled element. A visible heading, a link outside the table
or an alternative hidden layout cannot establish that the data are visible.
`tableSummary.exact.visibleMatched` also requires a visible cell with matching
sampled text. A cell containing another table is inconclusive for an exact
match. Nested rows and their links are attributed to their own table.
The selected page size, actual rows, reported range and next-page control
can all differ. `window.wholeCaptureInReply` describes the local capture.
Only `next.cursor` continues it. It cannot turn a partial scan into a complete
site census. `labelCut` and `labelLimit` distinguish a normalized text limit
from earlier raw work limits.

## Check a public research view

`browser.inspectResearchSurface` observes one main-document light DOM region
(default `body`). All selectors below are placeholders. Narrow each one to
its actual role in the current document. Navigation timing and access signals
describe the document, even with a narrower region. No form is submitted.

```json
{
  "selector": "main",
  "subject": "article.detail",
  "regions": {
    "records": ".row",
    "suggestions": "[role=option]",
    "login": ".sign-in",
    "mapData": ".marker",
    "mapWarning": ".map-warning",
    "loading": ".progress",
    "empty": ".empty",
    "error": ".error"
  },
  "layouts": {"primary": ".desktop a.work", "alternate": ".mobile a.work"},
  "images": {"selector": "#viewer img", "publicIdParameter": "id", "decode": true},
  "paging": {"linked": "a.page", "current": ".current", "declared": ".total"},
  "recheckAfterMs": 750
}
```

* Inspect `regions`, `observed` and `access` together. A local category count
  of zero can coexist with other results. A login control, an error, a warning
  or a persistent loading label may coexist with readable data. A visible map
  marker gives no assurance that map tiles rendered. Keep an unavailable HTTP
  status unknown. Respect access limits and follow the site's published routes.
* `forms` describes declarations, including script-based actions. Verify the
  actual operation and resulting data independently. A change to a URL
  fragment can leave the subject unchanged, and the same route can show a
  different record. When comparing dates, retain the source field, label,
  enclosing heading and destination. Date of publication and date of capture
  can describe different events.
* `layouts.groups` distinguishes order, destination overlap and repetition.
  Check completeness before comparing. If a link is relevant to two roles,
  inspect its context before deduplication. Use `observeCollection` to return
  rows and their headings. Identity and publication remain separate questions.
* Bind the viewer to a documented public ID. Compare `images.items`, indices,
  dimensions, decoding and the ID match. Check for ties, omissions and route
  conflicts. `largestCandidate` can still be a thumbnail. Verify actual bytes
  before claiming an original. `observed.viewer` distinguishes the highest
  visible numeric page link from the declared extent. Use `bookPages`,
  `pdfPages` and `regions.textLayer` separately. Reaching the last displayed
  link does not prove that a work ends there.
  For a combined page counter such as **Page 205 / 206**, use
  `"paging": {"positionTotal": ".pager", "linked": "a.page"}` instead
  of reading either number separately from that element. Select only a
  known page counter. A single visible, short, unambiguous pair supplies
  `paging.positionTotal.current` and `declared`. Additional `current`
  or `declared` selectors must agree. Check `observed.viewer.positionEvidence`
  for a conflict or incomplete reading. No next address is inferred.
* For either method `recheckAfterMs` (50–15000) sets the minimum interval
  after the first read before a single passive second sample. The host checks
  elapsed monotonic time even if a timer wakes early. `elapsedToRecheckMs`
  reports whole milliseconds spent waiting. Scheduling can make it longer.
  Keep `recheck.first` when the second read fails. Never repeat an action to
  fill the gap. A failed provider call can supply `recheck.commandSummary`
  and `lastConfirmed`. When `pauseDependentCalls` is true, stop this chain.
  A lost claim (`reuseClaim: false`) requires reconciling the original tab.
  A replaced document (`reuseDocument: false`) requires a fresh observation
  with a verified claim. Discard old element references in both cases.
  These signals describe a read, not the outcome of an earlier action.
  To compare across two deliberate calls, use the same claim
  and identical selectors with `compareTo` set to the earlier `snapshot`.
  Omit the delay and cursor from that comparison. Check document, route,
  counts, selected subject and candidate image sources separately. A restored
  URL or count cannot establish restored content. Missing, stale or partial
  evidence stays unresolved.

## Open one exact public destination

For a downloaded document, [check the local bytes](FIELD100.md#verify-an-archive-record)
with `local.inspectBrowserArtifact`. Its `attachment` option belongs to
`kind:"fingerprint"`. A link and a successful response alone do not verify
the file.

Use a returned `items[i].destination.linkRef` only for a public link whose
purpose and expected origin are known. With the original claim, pass the
reference to `browser.followCollectionLink` with `expectedOrigin` such as
`https://example.org`, `confirmPublicNavigation:true` and a `goal` such as
`{"selector":"main h1","text":"Atlas 1912"}`. Choose a unique visible
marker. The operation rechecks the source and navigates the **same tab**
directly, skipping click handlers. Use an ordinary authorized action instead
if the site requires one. Avoid sign-in, state-changing and nonpublic links.
A redirect can leave the original origin. Check where the document landed.
An HTTP error page, an unexpected origin or a failed marker check cannot
verify the goal. If navigation completed, a later read failure preserves
that fact. Use `reconcileTab` with `expectedTitle` to check a normalized
document title separately from the visible `marker` and actual content.

References are scoped to a live provider, page, claim and sample. Keep up
to eight snapshots per page for up to ten minutes. Detaching, a refresh or
a changed source can invalidate a reference earlier. On refusal, reread the
original region. On uncertain dispatch or a missing marker, [reconcile the
tab](TAB_RECOVERY.md) and check transfers before deciding what to do next.

## Public services and short pages

`browser.publicServiceHints` reads bounded DOM references. Look for an
embedded video or a possible WMS, WMTS or WFS service. Verify actual layer,
request, response and image independently. For a saved tile see
[map image evidence](ARTIFACT059.md#map-image-evidence).

Check both `state` for the reference list and `surface.state` for the
separate page scan. Either can be partial. For this method,
`surface.counts.serviceCandidates` counts each element seen by either
pass once. `surface.serviceCounts` gives the page scan's candidate count
(`surfaceScan`), the number of returned references (`returned`) and
their `overlap`. Two elements with the same URL can be distinct. A
candidate can be a heuristic hint with no usable service. A partial
scan with zero candidates cannot rule out a service. If `surface.next`
reports no supported match, inspect the candidate in context before
repeating the request. The method does not fetch map layers.

For a known public YouTube embed choose one observed ID, then supply
`publicVideo:{"id":"VIDEO_ID_11","confirmPublic":true}` with the actual ID.
This opts in to a direct metadata request to YouTube for that ID. It sends
no page cookies or embed parameters. It verifies neither playback nor the
publisher's claims. Treat titles and labels as untrusted text.

For a short **public** page try `shortPublicText:true`, then repeat with
`compareTo` set to `shortText.sample`. The method compares a bounded,
whitespace-normalized NFC body separately from the address, excluding
framed documents. A repeated placeholder can be legitimate. Check the
intended result, time and access state before classifying it.
