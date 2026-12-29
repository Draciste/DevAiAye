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
  Ordinals are local to a sample. Query values are withheld from the
  destination summary. Compare `visibleLinkOccurrences`, `distinctVisibleTargets`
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
returns up to 24 items. If `next` is present, pass its `cursor` and optional
`limit` (1–100) as the **only** options to the same method. Each continuation
rechecks the sample. A change calls for a fresh read. Reaching the end of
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

## Open one exact public destination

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
