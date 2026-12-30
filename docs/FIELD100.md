# Fieldwork with browser controls and data transfers

AnArcheolog reported these cases while using DevAiAye 0.4.58 on Copernicus,
EUMETSAT and ČHMÚ. The changes below apply to the scoped Playwright provider
and reuse the existing browser permissions and ownership records.

## Choosing the next observation

- Read a primary publication or correction by its exact identifier and revision,
  then verify the link's role and the bytes separately. A PDF navigation
  receipt can return `documentHandoff` even if the viewer Page disappeared.
  The handoff identifies the recorded response through URL hashes and its
  declared type. It requires an authorized local copy for
  `local.inspectBrowserArtifact`. If a download observer is unavailable,
  inspect a direct public link in a verified record scope. This does not cover
  browser-created Blobs, private requests or native Save As.
- For OAI-PMH, distinguish record header status, token declarations, observed
  items and server acceptance. An empty token can end a sequence. Multiple
  token declarations do not select a continuation. For Crossref and publisher
  notices, cross-check the exact DOI on both sides, the direction of
  `updated-by` or `update-to`, the authority and the date. A review is a
  different relation.
- When a specific iframe owner is visible but a full frame summary fails,
  use `frameSummary` with `ownerSelector` and `includeReadTargets:true`.
  For repeated frame owners a selector can include Playwright's `:visible`.
  Read only its returned frame target and reacquire it after frame navigation
  or replacement. For a canvas or media element, sample the relevant visual
  region or playback state. Native caption tracks and a page transcript
  exposed by player controls are separate representations.
- Use `verification.candidateEvidence` for a visible denial and
  `goalEvidence` for a concrete target match even when further scanning was
  bounded. A first match need not be unique. For a late result, use the
  original owned tab and observe the expected marker without loading a second
  copy. `navigationTiming` separates tab setup and time through the local
  navigation receipt from the Playwright `goto` timeout.
- Read-only or disabled native controls can stop a Playwright form fill before
  dispatch. If the operation changed the route or remains uncertain, inspect
  the last attempted field and the intended result on the original tab. Resume
  only the fields never attempted, with a new explicit request. A workflow
  checkpoint can preserve partial evidence and skip its dependants. Resume
  alone does not refresh that evidence.
- For public research in a signed-in tab, verify one content region, such as
  `main`, `[role=main]`, `article` or a site-specific record. Check its
  descendants for personal context. If there is no suitable public region,
  use a separate signed-out profile where available.

## Actions and controls

For a click on a recycled row, `browser.semanticAction` accepts an optional
`recordBinding` with `ancestor`, `attribute` and `value`, such as
`{"ancestor":"[data-sku]","attribute":"data-sku","value":"SKU-A"}`.
The trial click can scroll. The retained target and closest row are checked
before and after the trial and after the command. During this interval the
page observer remembers key transitions, including A → B → A, and removals
of the target or its ancestors. A detected change blocks further dispatch or
leaves an attempted command unconfirmed. These DOM checks cannot attribute a
business write to a record. Verify important changes against a record-specific
receipt before considering a retry.
Controls with an observed explicit `inert` ancestor are identified separately
from their native disabled state.

- `actOn` supports the provider's execution realm without a global
  `performance` or timer. The fallback uses the realm clock and the
  Playwright wait method. If the locator no longer resolves to exactly one
  element after preflight, `ACTION_TARGET_CHANGED` identifies the count and
  reports that no action or focus change was dispatched.
- `semanticAction` reports a stale reference observed before dispatch.
  After a locator-action error it can sample the original element's
  visibility, box, enabled state, viewport and center hit. This is a
  later observation. Inspect the effect and use `semanticResolve` and
  `targetDiagnostics073` when a fresh target is needed. Nothing is replayed.
  Playwright's own actionability rules still apply.
- For custom icons use the `nonsemantic-controls` or `understand-control`
  recipe. `controlCandidates` with `detail: "evidence"` and a narrow
  selector adds label, icon and nearby-row clues. A candidate and its
  sampled geometry may be insufficient to identify a safe action.
- `readPage` with `urlMode: "path"` returns HTTP(S) origin and path for
  structured URLs and strips query, fragment and userinfo. Other schemes
  retain the scheme only. Page text, titles and labels keep their original
  content. The existing `raw` mode remains the default. For text only,
  use `collectControls: false`. Use a narrower selector and
  `independentBudgets: true` when prose and controls need separate bounds.

## Transfers and navigation

- Browser fetch reads coalesce bounded short source chunks across the bridge.
  The transfer receipt separates browser source reads and bridge read calls.
  A short coalescing wait preserves the pending read for the next call.
  Identified deadline, missing reader and stream errors are separate from EOF.
  `.part` evidence and existing content, range and integrity checks apply.
- A provider-reported native download start has a `download` handoff on
  open errors and on `navigationStatus072`. It carries the original attempt
  timing and URL hash. Use the original entry in Chrome Downloads or an
  armed download observer and verify the selected local file. The scoped
  Playwright route can inspect its saved attempt without native Chrome/CDP
  navigation access. Full native status and native file path can remain
  unavailable. Playwright documents file events and their timing separately.
- Closing an owned tab can recognize that the original Playwright Page was
  already closed. A Chrome error document is closable only when the same
  recorded Page still belongs to the connection and has never been released.
  A Playwright Page close is scoped evidence.

## MCP and geospatial fieldwork

Use the optional `tiles` observation on `browser.map053State` when a
viewer exposes image tiles. Supply one `viewport` CSS selector and a
descendant tile `selector`. `maxTiles` bounds inspection. The result
reports loaded, pending, failed and other resource states in the sampled
viewport. Use a scoped visual capture when a decision depends on painted
pixels, and check camera and imagery dates as separate fields.

- In `devaiaye_catalog`, use `surface:"mcp", family:"gateway"` for
  lifecycle entry points. Ask `devaiaye_schema` for `mcp.browser.attach`,
  `browser.open`, `browser.tabs`, `browser.dev` or `browser.closeOwned`
  for the action-specific MCP arguments. The attach example
  `{"session":"fieldwork","action":"attach","timeoutMs":45000}` uses
  `mcp.browser.attach`. The library `browser.attach` schema describes
  `BrowserAccess.attach` options. Use `navigationTimeoutMs` on ordinary
  MCP open.
- `SESSION_BUSY` identifies the blocking action and may include its method
  and tab. Calls on the same MCP session remain serialized. Use the
  same-tab `readBatch` for grouped observations. Truly independent tab
  tasks can use separately authorized sessions if their scope and resource
  budget permit that.
- For a short read of a long document, give `readPage` an explicit content
  selector and use `collectControls:false`. Set `compactWhitespace:true`
  when the task can tolerate normalized spacing. Read the original formatting
  separately if needed. `end-of-scope` applies to the selected light DOM at the
  observed moment. Validate virtual row coverage, frames and shadow content
  separately when they can change the result.
- `formSummary` can read external associated controls using
  `scopeMode:"form-associated"` for a unique form. `validateExtracted`
  reports the number of records and accepts a task-specific `minRecords`
  when a valid empty input would be insufficient.
- The `geospatial-fieldwork` recipe combines existing map, discovery,
  observation and asset transfer functions. Record the service protocol,
  layer, time dimension, CRS, extent, dimensions and expected media type
  for the selected task. Keep catalogue metadata, a rendered map and the
  original measured product distinct. Use only the documented query scope
  supported by the service.
- The `visible-viewer-evidence` recipe starts with a bounded panel read for
  maps and document viewers. It offers selected-frame discovery, a deliberately
  requested element capture or scoped clip when pixels matter, and separate
  source diagnostics. Confirm the expected page, layer or viewer state from
  the returned evidence. Use `textBlocks:true, compactWhitespace:true` for
  block-separated text. The ordinary read separates adjacent blocks and
  cells with whitespace. Use text segments to inspect contiguous inline text.
  `scopeEnded` and `textComplete` differ when an independent budget runs out.
  In a component, compare the light DOM with `composed:true` when supported.
  A PDF viewer or an XML tree is a separate representation from the file.
- Select the scoped route with `provider:"playwright-extension-pages"` and
  `recipeSurface:"mcp"` if using that MCP connection. Use a small
  `visualInventory` count to list scoped visual-element and frame-owner boxes.
  Add `visualTypes:["canvas","iframe"]` to spend that budget on relevant
  types. Filtering occurs before the item limit. For canvas, the inventory
  reports backing dimensions and CSS geometry separately. Use
  `captureVisual` for current pixels and `diagnoseRoutes` for declarations
  and existing Resource Timing. Each observation has its own scope.
- For the scoped map recipe, `goalCoverage` identifies the omitted transfer
  and navigation receipt steps. Review the exact transfer route and its
  prerequisites separately for a documented resource. If the original
  navigation reported a download, inspect its saved receipt separately.
- Use the recipe's `binding` fields to follow `frameSummary` and the selected
  `readTarget` into embedded documents. Pass the same receipt as
  `diagnoseRoutes.frameTarget` for passive child
  document discovery. A stale target returns `source-changed`; obtain a new
  inventory. The selected-frame path does not use a tab-wide response handle.
  For an embedded-panel capture, request `viewportGeometry:true` with that
  frame receipt and the panel selector. Pass an observed `geometry.clip`
  directly to the capture. If the source or layout changed or geometry is
  unavailable, check the selected panel again. Verify the resulting pixels.
- Visual inventory items can include a bounded `ownerHint` from a nearby
  region, tab panel, dialog, figure, section or article inside the selection.
  Use the hint and the current page or layer indicator to narrow candidates.
  If several captures are still relevant, opt into `pixelSample:true` in
  `summarizeFieldImages069` for a reduced pixel-variation cue. Inspect the
  actual content before reporting what rendered.

## Selected product offers

The token `ISK` can denote Icelandic currency or EVE Interstellar Kredits.
Inspect `amountUnit` alongside verification. Explicit game labels and
recognized EVE data sources keep the value out of fiat comparison. The
reported coefficient and scale retain abbreviated display precision. An
explicit Icelandic currency label or a caller-supplied Icelandic numeric
locale can support a fiat reading, with the basis and uncertainty reported.
Keep a separately selected real-money bundle charge distinct from its
in-game contents.

The `compare-product-offers` recipe starts with `browser.readProductOffer`
on the specific card or product panel in a claimed tab. Use one unique CSS
selector in the main document and a CSS selector for each claim inside it.
Use DOM CSS only. A Playwright expression such as `>> nth=0` is invalid here.
Inspect the returned state before looking for fields. Do not select the
first of multiple matching cards to resolve ambiguity.

Keep currency and scale visible. `32<sup class="fraction">90</sup> Kč`
can denote 32.90 CZK even inside a product link. Superscript footnotes and
unmarked digits need separate evidence. `Rs.` alone identifies no country.
Word ranges, scale suffixes and orphan lines cannot establish a single total.
Check labels before and after the amount. Use a scoped `priceContextSelector`
for remote conditions. An adjacent label is a clue with bounded coverage.
A new authorization after a pause needs fresh matching terms and stock
evidence. The context digest supports change detection only. Neither its
presence nor a matching amount proves the seller still offers the item.

A selected disabled option can still identify a product. For minimum branch
stock, verify an enabled selection and the same branch, variant and source.
Supplier, reserved or ambiguous units cannot prove availability for pickup.
Use narrow fields that include the contextual label where it matters.

```json
{
  "selector": "#offer",
  "publicVariantQueryKey": "variant",
  "priceLocale": "de-DE",
  "verifyOffer": {"expected": {"sku": "SKU-123"}, "currencyCode": "EUR"},
  "fields": [
    {"kind": "sku", "selector": ".sku"},
    {"kind": "variant", "selector": "select.size", "source": "selected-option"},
    {"kind": "current-price", "selector": ".current"},
    {"kind": "current-price", "selector": ".current", "source": "native-aria"},
    {
      "kind": "current-price", "selector": ".current", "source": "price-parts",
      "parts": {"major": ".whole", "minor": ".cents", "currency": ".currency"}
    },
    {"kind": "former-price", "selector": ".former"},
    {"kind": "tax", "selector": ".tax"},
    {"kind": "seller-stock", "selector": ".web-stock"},
    {"kind": "branch-stock", "selector": ".branch-stock"},
    {"kind": "pickup", "selector": ".pickup"}
  ]
}
```

Each claim retains its selector and representation with the selected card,
tab, document and observation time. For a standard select, `selected-option`
reads the active label and value. For a custom control, select the visibly
active row or a narrowly scoped public label. Match SKU/EAN and active
options before comparing sellers. Use `publicVariantQueryKey` only for a
known public variant identifier. It emits the value of the one named key
when it is unique. The source URL uses origin and path. Compare the selected
label and value again after a separately chosen action.

Price rows preserve raw evidence and bounded numerical candidates. A recognized
coupon, eligibility rule or quantity condition used to verify an offer must be
tied to that amount. A separately observed tax label cannot override the opposite
basis on the amount. An alternative price range can conflict with an exact amount.
A plain
`$9649` yields 9649. The displayed major and minor parts 96 and 49 yield
96.49 when explicitly selected with a currency. Signed and parenthesized
amounts keep their sign evidence. Parentheses are a qualifier. Set
`accountingNegative: true` only for an established accounting convention.
Recognized ranges are returned separately from single amounts. A visible
fraction may be bound to the whole amount by an exact same-node structural
witness. A visually separated but unlabelled superscript is a heuristic
candidate and cannot qualify an offer by itself. With `price-parts`, omit the minor selector for a currency whose
standard scale is zero. Its numeric fragments are separate from `roleEvidence`,
which holds bounded rendered text and a declared ARIA label for the selected
price field. A role such as delivery or a conditional price can block comparison
even when the numeric fragments are complete. Unavailable role evidence can
leave the number visible with verification marked partial. Check what the selected field
represents before treating a credit or discount as a price. The rendered
text path checks contributing descendants, including those under
`display:contents`. A `css-filtered-dom-text` source may differ in spacing
or CSS text transformations from `innerText`. A source limit is reported
instead of producing a candidate from an incomplete field.
A native ARIA snapshot
keeps its text and projects candidates from top-level entries, with nested
details available in the snapshot. `native-aria-nested-scope` asks for the
intended price node to be read directly under the same card. An exact repeated amount contributes
one distinct candidate. Competing amounts stay visible with their source.
For native ARIA, a changed DOM witness invalidates the combined observation.
Scope current and former price fields separately, and check discount
language, tax basis and currency. A currency symbol and the site's URL
leave the underlying market currency unverified. For an explicit comparison,
use `verifyOffer` with expected SKU or EAN and the expected variant or terms
when material. Select a `currency-code` field if the currency symbol is
shared by several markets. A persisted `readProductOffer` batch step only
admits dependent work when the requested evidence matches. Missing or
competing evidence remains visible in the step diagnostic.

Verification checks that the current amount and the required evidence
belong to the same selected offer region. The default uses nearby semantic
card boundaries such as sections and list items and direct siblings in a
generic container. Use `offerOwnerSelector` when the site's actual offer
boundary differs or the selected fields are separated by generic wrappers.
Distinct amount representations, numeric decorations and unmatched qualifiers
remain diagnostic evidence and can prevent comparison. An explicitly accepted
unit rate must match the denominator attached to the observed price. For a changing variant or
quantity, select an explicit condition in the price panel. The amount
itself can legitimately stay the same between variants. To validate a
known public variant query parameter as well, use `publicVariantQueryKey`
and `verifyOffer.expectedPublicVariant`. Its identifier can differ from
the selected option. A price with
separately charged shipping can yield a product price with `shipping:
"additional"`. The delivery-inclusive total still needs its own evidence.

For a pending workflow step that needs a fresh price after resuming, set
`verifyOffer.resumePolicy` to `"revalidate"`. Resume checks the saved
qualified price against a fresh observation. With that policy the workflow
also reads the offer again before each dependent read or action in fresh and
resumed runs, including indirect dependencies after waits. Budget time for
these extra reads. A changed or unresolved offer stops the dependent step
with `BATCH_OFFER_INVALIDATION_REQUIRED`, either at resume or in the step
error code. A check samples the offer at one moment. Reconcile any prior
action separately before proceeding.

Read the reason in `stepDiagnostic` or the resume error's `offerRecheck`.
For `current-unverified`, check the blockers and restore a readable source.
In a workflow, `sourceLimits` lists observed limit categories such as `time`,
`nodes` or `text` without retaining the field text. Check the affected
step. A limit on the first read prevents qualification. A limit during
revalidation blocks the dependent call even if an earlier read succeeded.
Use `nextStep.limitedFields` on a direct read for field-specific detail.
For example, `stock-context` identifies an incomplete scan of the stock
row or its labels. `stock-markup` identifies a limit while checking the
quantity itself for struck-out values. In either case the number alone
cannot establish availability. A busy sibling that supplies no evidence
does not invalidate a complete reading.
A new check can confirm the original offer. For `offer-changed`, review the
difference and explicitly invalidate the original offer step. For
`stored-unverified`, restore the exact evidence or invalidate that read.
The default `"historical"`
retains the original snapshot for workflows that need it.
For a selected amount without a printed currency, such as `99,-`, a field
can take an explicit ISO `currencyHint`. The output labels this as
caller-supplied, and offer verification still requires a matching observed
`currency-code` field.

For stock and pickup, keep seller, supplier, branch and collection
labels in their own fields. If the selected card is absent, the returned
`nextStep` offers a small same-tab read of the current content. Check whether
the current document shows the product goal, a loading state or a visible
access marker. An HTTP response and a product match are separate
observations. If a selected field is unresolved, use the same-card
`nextStep` to recheck the original claims and their identity anchors.

For grouped and decimal amounts, the reader uses the currency's minor-unit precision and retains the original field text. If both separators are plausible, supply a known BCP 47 tag in `priceLocale` or inspect the field's declared language. An unsupported or ambiguous format stays unresolved. A separated minor unit can be verified against a visible fraction element or a matching label on the very same node. The candidate records this evidence. When a selected container mixes a visible struck amount with other price text, narrow the current and former price fields to separate nodes.

Keep seller, branch, delivery charge, order limit and loyalty points as distinct fields. A verified `branch-stock` requires a matched `branch` in the same stock record. Use `stockRecordSelector` when stock and branch labels are nested in distinct wrappers of the same record. Explicit supplier or central-stock evidence blocks branch-stock verification. Supply market, delivery-area, fulfilment, billing-currency, account-status, membership, stock-source and validity fields only when the page presents the corresponding evidence. The `purchaseContext` projection reports the actually selected fields. Treat document language and price format independently from those values.

For `resumePolicy:"revalidate"`, verify the current amount and the saved evidence for delivery, conditions, units, tax and selected fulfilment fields. A meaningful change in observed evidence requires explicit invalidation before pending dependents run. Qualify label changes against their meaning when supported, for example equivalent shipping labels and numerically equal delivery charges.

## Widget state and tables

With `gridStructure:true`, native cells expose declared IDs, scope and spans. Each explicit `headers` ID reports whether it resolves uniquely to a header in the same table. Unresolved or over-budget relationships mark the grid incomplete. Implicit header associations and the screen reader's interpretation require separate evidence.

For a map, viewer or virtual grid, record the frame, panel, selected layer or row keys and viewport before one input. Read the same scope again. A condition such as `{"selector":"#map .tile.loaded","atLeast":1}` accepts several matches. To establish a transition, record the baseline or use the action's transition mode. An already-loaded tile proves presence only. For pixel comparisons, take a second stable baseline at the same bounds and scale to identify changing overlays.

Use `readPage` with `widgetState:true` on a selected control to read its
declared or same-tree reflected `aria-controls` targets, layout visibility, bounded grid text and
mounted listbox options. The option fields report local ARIA declarations
and bounded DOM labels. `listboxActiveReference` reports the resolution
state, source and observed match count. `idResolution` describes lookup
in the active node's own DOM tree. `idLocator` describes a bare Playwright
CSS lookup in the current document and its open shadow roots, with no child
frames. A complete unique match includes the selector observed at read time.
A scan that reaches
its 10,000-element limit may establish ambiguity but cannot attest
uniqueness. A long ID may be omitted from display even when the active
relationship was resolved. Ambiguous local attribute references have
`active:null`. With `relatedContext:true`, inspect `descriptions` and
`nameSources` for declared labels and resolved same-tree reference text.
Use `observe` or the typed `observeRetained082` with `source:"aria"` and the selected control for the
browser-derived accessible name. The `accessible-listbox` recipe combines
that separate observation with mounted DOM options and declared reference
provenance. Accessibility ownership such as `aria-owns` can affect the
snapshot outside ordinary DOM ancestry. Compare the two views and their
coverage before matching labels to DOM targets.
Use `includeFormValues:true` only when the selected value is needed. Compare
the local state before and after the action when establishing a change.

Set `requireResolved:["description","widget","active-option"]` with only the
entries a subsequent step consumes. The read enables the relevant context
and reports `coverage.required` per entry. A uniquely resolved description,
a fully observed referenced widget, and a resolved local active option are
separate assertions. A fully observed empty widget can satisfy `widget`.
Unresolved entries make timed and persisted workflow reads incomplete. A single
local listbox also supports a bounded unpaged active-option read. The result
reports the number of eligible owners and which fields are available on the
required row. `fields.id` requires a unique match in the `idLocator` scope.
`fields.label` requires a complete nonempty label. Check `labelEvidence`.
`dom-derived` is a bounded approximation. A required main-document active
option with a usable ID and label also checks that the exact Playwright role
locator resolves to that element. An ambiguous or unconfirmed locator clears
`fields.label`. A separately usable ID can still resolve the read. Several competing owners,
an omitted row or loss of both fields leaves the requirement unresolved. An ID
with local uniqueness can still support a separately verified scoped lookup.
If the row is outside the last page, follow the suggested restart or select the listbox
for an unpaged read. To test a keyboard-driven combobox, observe the input value,
popup state and active option separately. If filling the input alone leaves
the popup closed, use the site's ordinary keyboard interaction when applicable.

To read a large mounted table, select a table, grid, row group or row and pass
`gridPage:{rows:20}`. Use its returned `nextOffset` as `gridPage.offset` and
`gridPage.document` as `gridPage.expectedDocument` with the same selection and
visibility options. Check `completeWithinPage` and `hasMore`. If the page could
not be completed, inspect `gridPage.reasons` and `coverage.nextSteps`.
`visitedCells` counts eligible cells encountered in the requested table page.
`returnedCells` counts retained cells. A stopped traversal limits the
observed count. The retry recommendation uses this count for the cell budget.
`hasMore:true` can mean eligible rows were omitted from the requested page.
With `continuationUnavailable:"incomplete-page"`, retry the same page
reference and selection before advancing. Apply a suggested `optionsPatch`
to the original read, or narrow the scope and start a fresh read.
General DOM prose is omitted from this mode. This is pagination of mounted
DOM rows, which can change without navigation. It does not enumerate
unmounted virtual rows or server-side pages.

For drift detection, opt in with `gridPage:{rows:20,guardContinuation:true}`,
then pass `gridPage:{rows:20,cursor:previous.gridPage.nextCursor}` and keep
the selection, visibility and exclusions. The cursor compares document,
structural address, options and a bounded fingerprint of the preceding DOM.
`cursorCoverage` identifies the observed attributes. For a listbox it also
identifies the active relationship, its reference state and the observed
target node, for both attribute and native object references. Replacing
that node invalidates the cursor even if its ID and content match. The
selected root and other nodes still use structural comparison. Changes
outside the observed prefix and active relationship remain unverified.
The cursor may reject a changed or unverified prefix, and can be unavailable when the
witness budget runs out. Restart from the current root if the prefix
changed or the listbox cursor predates the active-target identity check.
This is a local drift check, not a transactional dataset snapshot.
Stored source recipes can request the first page. Continue with the live
receipt from that document.

An ARIA listbox root uses the same bounds and continuation fields.
`gridPage.representation:"options"` identifies its `listboxOptions`
instead of table rows. A cell or cell descendant uses
`gridStructure:true` to read its row context. `readFrame050` accepts
`gridPage`, `widgetState` and `visualTypes` for the selected child document.
An explicit frame CSS selector must match exactly one element.
When the default document has a frameset, follow the structured
`frameSummary` next step. A workflow can use `readFrame050` with a
`readTarget` from the same claimed tab. The selected frame document and
the top-level source are independently checked.

Use `readinessHint:true` for a one-shot readiness sample on the same document, or
`tableInventory:true` for bounded table owners and header samples. A unique
light-DOM ID can provide a selector hint. Verify that selector before use.
Readiness reports HTTP timing, the sampled document and the task status
separately. For an unnamed offer link, `linkContext:true` with control
collection can supply a bounded image-alt or enclosing-heading hint.
Confirm the actual link, its owner and the resulting item ID before treating it
as an offer. For a known item detail you can use
`postcondition:{url:"https://example.test/offer/42",urlMatch:"origin-path"}`
when a query or fragment carries no relevant state. Use the exact URL mode
when query values identify a variant or other required state.
For public product research in a signed-in profile, select the product area
and optionally use `publicResearch:true`. It excludes ordinary header and
navigation markup and omits form values. Personalized content can still appear
inside the selected area. `maxChars` in this reader counts Unicode code points.

Use `textBlocks:true` for an opt-in bounded DOM view with line breaks
between blocks and controls, including explicit HTML breaks. Use
`compactWhitespace:true` to collapse repeated HTML whitespace outside
preformatted content. Nonbreaking spaces and explicit breaks keep their
meaning. The default retains the original concatenated DOM text.
Structured control URLs and IDs that exceed the output budget
appear in that item's `omittedFields`. Prose previews may still be shortened.

For `timedObservations`, `delayedRead` and `runTimedCommands`, a
`readPage` with `urlMode:"path"` projects the corresponding receipt URL
as well as the read. The run source is projected if any scheduled read
requests it. Source continuity still checks the exact acquired URL and
document internally. A clipped requested visual inventory or widget
returns a partial status. If the selected scope is excluded, the requested
representations are marked `excluded`. Workflow skips steps that depend
on the incomplete result by default. A caller can explicitly accept a partial read with
`acceptPartialSteps`. An acquired empty representation is a valid result.
A complete grid page may have additional rows without making that page partial.

[Playwright actionability](https://playwright.dev/docs/actionability)
· [Playwright downloads](https://playwright.dev/docs/downloads)
## Reading the selected panel and active item

The viewer recipe uses separate text and control budgets. Visual items include
CSS geometry and may carry a bounded parent heading, label and box. Compare
panels in their claimed document or selected frame. If layout changes, repeat
the scoped read in the current document before selecting a capture region.

`widgetState` includes the active row or cell of a controlled grid when its
source and target are observed. `targetIdLocator` gives the same document
lookup evidence for the grid's observed target ID. A native object reference
can identify the active node even when its ID is duplicated. Inspect the
locator evidence and recovery advice before using the ID downstream.
`relatedContext` can include same-tree
object references set through `ariaDescribedByElements`, with explicit provenance.
## Checking offer and document identity

Treat the current offer, former price, delivery cost and buying conditions as separate fields. A unit, currency, tax label or stock quote can describe a neighboring amount or another variant. If the displayed price loses a fractional boundary, `readPage` can deliver `textSegments` (up to 128) as UTF-16 offsets into the returned text. Use those spans to identify the relevant nodes and verify the amount with `readProductOffer` using `price-parts` or `native-aria`. Spans preserve node boundaries and leave the returned text untouched. They do not reconstruct an amount.

A former amount selected as `current-price` returns `role-mismatch` when the selected node, its price label or its formatting identifies its role. The amount is still visible under `fields[].candidates`. Use `former-price` to request it as a separate observation.

For `readProductOffer`, `verifyOffer.minimumStock` accepts `kind` (`branch-stock`, `seller-stock` or `supplier-stock`) and `units`. Point `stockRecordSelector` at the record that owns the count and the observed `stock-source`. Supply the expected variant and source and, for branch stock, the expected `branch` in the same record. A matching displayed count qualifies only that record at the observation time.

For example, `4 ks` and `Zbývá jen 1 kus` disagree even if the requested
minimum is one. Resolve the discrepancy with the same branch and variant.
`Reserved: 0` alone gives no availability count. `Promo code required`,
`Nejlevněji za 30 dní` and `Kč·kg⁻¹` qualify a condition, a historic amount
and a unit rate respectively. Keep these out of unconditional item prices.
The checks recognize selected wordings. Verify unfamiliar labels and
unreadable digits independently before acting. Revalidate after resuming
even when the product identifier and amount stayed the same.

Use a short, unique field selector within the original offer. If a
generated path exceeds the 512 character limit, test a shorter selector
against the original node in the same scope before using it. Never cut the
path at the limit. Control context paths may include a shorter suffix
checked for uniqueness in its own tree. A structural `selectorPath` remains
a separate, rooted form of evidence.

For a native input radio, `source: "checked-radio"` reads one explicitly selected input's checked value and reports whether it is disabled. Read quantity, branch, checkout total, and availability as separate evidence.

Use a `stock-variant` field within the count's stock record when the selected variant control lives elsewhere. Compare `variantBinding` and `quantityBasis` in the minimum-stock check. A scoped `4+ ks` can satisfy a threshold of four. A higher threshold remains unverified. A radio without an explicit value can still report its observed checked state and label. Use separate product evidence for its identity.

If a price selector picks the number alone, set its optional `priceContextSelector` to the closest containing price block with the relevant rendered label or terms. The sample must bind the same single amount. An ambiguous context leaves the price role unverified. Keep credit, coupons, former prices and rates out of a verified ordinary price. Quantity terms can differ in meaning even when they name the same number of pieces.

Check the full price expression before authorizing a dependent read. For example,
`1/2 Kč` and `5 × 100 Kč` supply no standalone total. A split number with
a combining mark or a line separator can also leave the amount unresolved.
Use the source locale for currency grouping. Rates such as `500 Kč měsíčně`
or `EUR 20 monatlich` need a distinct basis even if the numeric part matches.
Label coverage is language-dependent. Preserve the raw evidence and inspect
unfamiliar terms before treating the amount as a one-time price.

Use the `verify-public-document` recipe to compare requested research records and attached files. Bind the identifier and revision to the actual selected link. Use `urlMode: "raw"` only for known public URLs when their query distinguishes exports. Check the retrieval receipt, byte budget, and format before using the local artifact. A matching name or common Handle can refer to several files.

With `linkContext:true`, inspect `coverage.representations.links` independently of the general DOM observation. The anchor counts cover the requested light-DOM scope. URL projection can discard distinguishing parameters even when all visited anchors were returned. For pagination and hydration, compare the declared total and display cap with observed unique records and the intended result condition. Limit profile scope before sharing a public research output because retained page text can include account-specific data.

## Verify an archive record

For a locally retrieved document larger than the parser's 8 MiB limit, use
`local.inspectBrowserArtifact` with `kind:"fingerprint"` and an explicit
`maxInputBytes` up to 128 MiB. This streams SHA-256 and checks a signature.
For a temporary download, supply an `attachment` alongside the file path.
For example, use `{"parent":"https://archive.example","record":"box-5","document":"sheet-2","expected":"pdf","status":200}`.
Keep the stable record and public document reference. Omit temporary URLs,
keys and cookies. HTML in place of a PDF calls for a return to the parent
record. A signature and a 200 response cannot establish which work was retrieved.

For `kind:"oai-pmh"` check protocol errors even on HTTP 200. Distinguish an
operation envelope from malformed or rejected XML. The parser accepts
bounded UTF-8 XML 1.0 and rejects DTDs.

1. Check the requested verb, source and `requestEvidence`. An initial list
   needs a metadata prefix. A continuation uses the token alone. `GetRecord`
   needs the observed identifier and a prefix. A size warning concerns a
   repository estimate. It does not settle the actual number available.
2. Compare `recordStatus.active` (observed headers) with
   `selection.envelopeCandidates` (distinct candidates before the last format
   and date checks) and `recordEvidence.usableActive`. A future datestamp
   relative to the response, contradictory revisions or an unknown format
   can disqualify an apparently active record. `ListIdentifiers` reports
   header evidence only. A token alone cannot establish the original scope.
3. For `oai_dc` check for a `dc` root in the OAI Dublin Core namespace.
   For another prefix supply a saved `ListMetadataFormats` response as
   `formatList: {path, sha256}` with its full digest. A supplied list must
   agree with the endpoint, any item scope, prefix and payload namespace.
   Inspect `selection.format` and any format mismatches. Verify the source
   and response dates independently. A matching namespace does not validate
   a schema or prove the whole repository was harvested.

See the [OAI-PMH specification](https://www.openarchives.org/OAI/openarchivesprotocol.html#FlowControl).

## Market dates and price roles

`readProductOffer` can return an explicitly unverified `pricePreview`
when adjacent evidence exceeds its budget. Narrow the selector. After a
rerender, a positional selector may miss the offer or read a neighboring
one. Check `nextStep.selectorReview` for a missing or ambiguous card or
field. Prefer a unique stable public attribute and confirm the same product,
variant, seller and currency. A successful selector match alone cannot
establish identity.

A refund, a member benefit, a starting price and the cost of one item can all show
the same number. Verify the role, currency, quantity and ownership of the
price and stock. Treat conflicting labels within one stock record as
unresolved. Check any other seller, product or branch in its own scope.
Revalidate the selected offer before the next dependent step.

For `verifyOffer.minimumStock`, `2 ks` gives an exact count. `2+ ks`,
`≥ 2 ks` and `přes 1 ks` give a lower bound of two whole units.
`observedUnits` is the guaranteed minimum in the last three examples.
A smaller lower bound cannot establish a shortage. Examine `quantityBasis`.
Another exact count must agree with the first and meet every lower bound
in that stock record. `2 000 ks` and `2 ks` disagree. A badge can veto
the observation even when a separate label sits between it and the count.
A zero reservation count on its own makes no claim about availability.

Keep one decimal digit set per number. A superscript digit, a circled
number or a mixture such as `٢3` can be a note or an ambiguous value.
When that happens, inspect the original field and its units. An actual
HTML element for a decimal fraction needs an unambiguous price role.

For `verifyOffer.validTodayIn` give the merchant's named zone and select
the validity date in YYYY-MM-DD form. The `market-day` check records
`atUtc`, `timeZone`, `localDateTime`, `offsetSeconds`, the selected source
and the host and reference rule versions. Keep the UTC instant and offset
when the same local time occurs twice. `comparison` compares dates and
`timeComparison` compares wall clocks. Different times can still fall on the
same business day. This check compares a date, without inferring an expiry
time from it. `minimumTzdb` (for example `"2026f"`) is optional and requires
`validTodayIn`. If the selected rules are too old or the evidence conflicts
without a reliable preference, the check withholds confirmation.

`doctor` reports `checks.node.marketClock`. A bundled, digest-checked
[IANA](https://www.iana.org/time-zones) offset table covers named zones
from 2025-01-01 UTC up to 2033-01-01 UTC, exclusive. It supplies the date
when newer than a known host release. A host-only comparison is possible
outside the interval or for a zone without a reference. Keep Node and ICU
current. Neither local version proves the latest legal rule.

For maintainers, obtain the pinned [tzdata wheel](https://pypi.org/project/tzdata/2026.6/)
and run `python tools/build-market-days.py <wheel> --check`. For a new
release of the data, verify and update the wheel digest in the generator,
rebuild without `--check` and review the new offsets and date boundaries.
Update the table digest in `tools/market-clock.mjs` and rerun the comparison
and offer tests. The table ships with the release. No Python installation or
online lookup is needed to read the date.

## Decide what the page actually supports

Supply `priceLocale` for the offer, independently of the browser UI language.
A money formatter may use another decimal separator than a plain number.
An invisible break inside a digit sequence, evidence of a crossed-out parent,
nearby fee or installment wording or accounting parentheses can prevent a
comparison. Inspect `verification.comparable` and its blockers before using
the value. Matching a SKU alone does not establish a current price.

`browser.readPage` normally reads light DOM. Use `composed:true` on an
unpaged scope to follow open shadow roots and distributed slots in order.
Closed roots remain unverified. Keep grids, related context, text segments
and widget state in separate reads. Check `coverage.tree`, `textComplete`,
`textOmitted` and `truncated`. End of traversal can coincide with omitted
text. Narrow the selector or increase a justified budget and re-read on the
same document. For XML distinguish the viewer (`html > body`) from an
explicit data selector with `visibility:"dom"`. On framesets inspect
`frameSummary` with `includeReadTargets:true` and select a child document.

Guarded grid cursors also witness `data-id`, `data-key`, `data-row-id` and
`data-row-key`. Keep `includeFormValues` fixed between pages. Opt in only
when appropriate to witness ordinary control values. Passwords and file
input values are excluded. Rows are in DOM order, including early footers.
The witness covers the visited prefix, not every application property.

### Check the meaning and immediate effect of a click

The semantic inventory approximates role and name. Confirm the selected
record and the exact Playwright role and name. This example assumes the
connected client has a fresh reference, a unique Save button and one
plain text status element. Substitute the current record and status.

```js
async function saveDraft(client, tabId, reference) {
  const receipt = await client.semanticAction(tabId, {
    reference, kind: 'click',
    recordBinding: {ancestor: 'article', attribute: 'data-id', value: 'A'},
    expectedControl: {role: 'button', name: 'Save'},
    expectedChange: {selector: '#status', before: 'Draft', after: 'Saved'}
  })
  return receipt.result.applicationPostcondition
}
```

These click checks are optional and non-atomic. Both status strings must be
distinct and nonempty. Use one CSS match with one exact text child in the main
document. A failed precondition prevents dispatch. A completed dispatch does
not prove a change. `text-transition-observed` describes the immediate DOM
sample only. On `text-transition-not-observed` or `unverified`, inspect the
same operation for a delayed or different result before any retry. Verify
important outcomes against an independent receipt.

## Evidence through the next decision

When using `readProductOffer`, include `verifyOffer.expectedOrigin` if a
redirect could change the subject. Supply the normalized HTTP(S) origin
without a path or trailing slash, such as `https://shop.example`. Check the
final document, SKU, owner and variant independently. A consent page can
have an offer of its own. A wrong origin blocks comparison. A legitimate
redirect requires a new check of the destination. Never fill in missing
price evidence from another card.

For a detail page on a site that can redirect to a category, set
`verifyOffer.expectedProductUrls` to an array of one to eight approved
normalized HTTP(S) URLs with exact origin and path. Include a verified alias
only when it identifies the same product. All entries must agree with
`expectedOrigin` if supplied. Omit credentials, query and fragment. If a
public query value selects the variant, pin it separately with
`publicVariantQueryKey` and `verifyOffer.expectedPublicVariant`. Path matching
alone cannot verify query or fragment navigation.

When the public price node carries a documented quote ID, add a reference.
For example, the following is a `verifyOffer` value for a selected offer.

```json
{"expected":{"sku":"A42"},"currencyCode":"EUR",
 "expectedProductUrls":["https://shop.example/item/A42"],
 "priceReference":{"attribute":"data-quote","expected":"Q42"},
 "resumePolicy":"revalidate"}
```

All selected current-price nodes must have this exact public attribute
value. A nearby label or an equal price is insufficient. Supply the reference
from an independent record. Never supply secrets. A missing or conflicting
marker blocks comparison. The field only records the match state. A selected
price, required term or its enclosing element marked `aria-busy="true"`
blocks verification during an update. Absence of the marker cannot prove
freshness. Check stock, seller, variant and quote validity separately.

A title, ARIA label or nearby condition can contradict the selected price.
Read `verification.blockers` and the price roles before relying on a number.
Explicitly marked fractions can differ from adjacent digit runs. A range,
fee, time rate, conditional discount or credit is not an ordinary purchase
price. Check original terms even when no known language pattern matched.
Use `stockRecordSelector` to keep branch, source, quantity and availability
together. Ten reserved units do not mean zero reserved units.

For `actOn`, select one status for the affected record. For example, with
`postcondition: {selector: "#save-state", text: "Saved", textMode: "equals"}`,
choose `postconditionMode: "transition"`, `requireUnsatisfiedBaseline: true`,
`postconditionTimeoutMs: 3000` and `stabilityMs: 600` when a success message
might disappear. The wait samples again after dispatch. A mismatch restarts
the window within the same deadline. A sample cannot rule out changes between
observations or establish persistence. Inspect the record after uncertainty.
See [readiness](READINESS084.md).

For `collectRecords062` use a fresh collection when changing the mapping.
Snapshot v3 binds the extraction definition and the ordered observations.
Earlier snapshots lack that evidence and remain suitable for historical
inspection only. The chain detects inconsistent records. It cannot authenticate
an untrusted author. User gaps persist, even if a gap has the same kind as a
computed count warning. Count warnings are recomputed from the last supplied
total. Blank and invisible-only keys stay provisional.

Use `readPage` with `gridPage: {rows: 20, guardContinuation: true,
keyAttribute: "data-customer-key"}` to include an extra stable data attribute
in a bounded cursor. Keep it with `nextCursor` on continuation. The default
list includes `data-record-id`. An old cursor can require a fresh first page.
For `analyzeVirtualWindows`, pass contiguous inclusive bounds and a stable
revision. Inspect gaps within each revision. Sparse windows cannot establish
a contiguous range. A position change within a revision deserves review.

## Prices that need extra evidence

Inspect the complete phrase, its owner, and its role. `0 Kč 99 hal` means
0.99 CZK. A contradictory unit, clipped digit, conflicting label or crossed
out stock count can block comparison. A visible count of four conflicts
with a label of one on that count. When a generation is requested, the
stock row needs its own matching marker and the count must not contradict it.
For superscript digits inspect
`price-parts` and the visible currency on the same offer. Decimal padding may
differ between equivalent labels. A basket, voucher, historic low or price
per 100 g needs its own context. Recognized labels are examples, not an
exhaustive multilingual classifier.

`packageSizes` reports observed items per pack. Four pieces in one pack do
not imply four packs available or a minimum order of four. Keep order
requirements, currency, selected branch, variant and pickup timing separate.
When resuming a workflow, revalidate the offer before a dependent action.

If a field exceeds the scan budget, inspect `nextStep.limitedFields`.
For prices, `limitStage` can identify a label, context, whole amount,
fraction, crossed-out price, adjacent label or explicitly selected part
that could not be read. If an adjacent label exceeds 160 UTF-16 code units
or the scan runs out of time, the comparison stays open. A single emoji
can occupy two units. Use `pricePreview.text` to locate the amount when
available. A preview marked `comparison:"unverified"` cannot authorize
a comparison. A timeout while inspecting the fraction must not turn `120` plus superscript `00`
into 12000. Repeat the bounded read of the settled offer before comparing.
For a native ARIA price, DevAiAye takes a DOM reading on each side of the
accessibility snapshot. If the readings differ, inspect `nativeComparison`
for the two scope states, an indication of a location change and changed
field indices. A limit on either reading yields `source-unverified` with
the affected phase in `nextStep.limitedFields`. A difference between complete
observations yields `source-changed`. Neither result supplies reusable prices.
A repeated omission on both readings also blocks a comparison that needs the
missing price label. Recheck the intended card before another read.

A bounded read cannot establish that the product ID or stock is absent.
A required field remains unverified. For a time limit, wait for the relevant
update to settle and read the same field again. For a size limit, narrow
the selected source without dropping any applicable terms. Check the
new evidence before proceeding.

## Evidence after changing an offer

A count is useful only for the selected stock source, variant and, for
branch stock, location. Treat conflicting or deferred availability as
unverified. Check the original labels for unfamiliar languages. Separate
member-only prices from public prices, and a free delivery label from a
complete quote including fees, taxes and pickup conditions.

When switching variants use a public ID from an independent selection
record. Request both controls inside `verifyOffer` where applicable.

```json
{
  "requirePriceReference": true,
  "priceReference": {"attribute": "data-quote", "expected": "Q42"},
  "validTodayIn": "Europe/Prague"
}
```

The reference must match on every current price node. A missing reference
cannot pass the required check. Identical amounts can be legitimate.
For a daily label, select a `validity` field in the same offer. Its value
must match today's date in the merchant's named zone in `YYYY-MM-DD`
form. Check the selected `source` in the [market date evidence](#market-dates-and-price-roles).
Newer bundled zone rules can change the date near midnight. A matching
date alone cannot establish that a quote is still valid. Omit the day check
for other formats or intervals. Both strict options request fresh
verification before dependent workflow steps.

The native accessibility read shares a 1.5 second observation budget across
price fields, including the locator scope check. A late snapshot is unavailable
for comparison. Inspect field and blocker states before repeating a read.

## Repeated selections and stock ownership

A price can have the correct amount and quote ID yet belong to the first
visit to A in a sequence A, B, A. If the site publishes an identifier for
each selection, pin the intended one independently. Here is a complete
`browser.readProductOffer` request for a public sample card.

```json
{
  "selector":"article", "offerOwnerSelector":"article", "stockRecordSelector":".stock",
  "priceLocale":"cs-CZ",
  "fields":[
    {"kind":"sku","selector":".sku"},
    {"kind":"seller","selector":".seller"},
    {"kind":"variant","selector":".variant","source":"checked-radio"},
    {"kind":"current-price","selector":".price"},
    {"kind":"branch","selector":".stock .branch"},
    {"kind":"stock-source","selector":".stock .source"},
    {"kind":"stock-variant","selector":".stock .size"},
    {"kind":"stock-seller","selector":".stock .merchant"},
    {"kind":"branch-stock","selector":".stock .count"}
  ],
  "verifyOffer":{
    "expected":{"sku":"A42","variant":"L","seller":"Shop A","branch":"Praha","stock-source":"Prodejna"},
    "currencyCode":"CZK","minimumStock":{"kind":"branch-stock","units":3},
    "priceReference":{"attribute":"data-quote","expected":"p1"},
    "generationReference":{"attribute":"data-turn","expected":"A2"},
    "resumePolicy":"revalidate"
  }
}
```

Every selected current price and, with `minimumStock`, the enclosing
stock record must carry `data-turn="A2"`. A missing marker or a late A1
blocks comparison and dependent work. Check `decisionScope.generationBinding`.
Without this option the result is `not-checked`. A constant SKU, an amount or
a marker copied from the answer cannot establish freshness. If a site
exposes no such ID, verify the state independently before relying on it.

Use `stock-seller` with `minimumStock` and `expected.seller`. Select the offer
seller and its label in the stock row separately. A seller label inside a
different stock record cannot support the count. Inspect `sellerBinding`
in the minimum-stock check. A card-level label alone leaves that binding
unchecked. Compare offers only after checking pickup, delivery, transfer
permission, quantity, eligibility and all mandatory fees. Do not add two
branches together for a single-store request.

## Verify the selected row on every read

For minimum pickup quantity, require `fulfilment` in the branch record
with the stock source, count and any required seller and variant. A second
row with the same count cannot supply the missing pickup method. Check the
same evidence again on resume, including when a stale quote has the same
amount as a fresh one. SKU and EAN use exact identity. Human labels can use
canonical Unicode equivalents, without folding superscripts into digits.

A visible icon with an accessible name, a contradictory quantity, an order
total or a unit price can invalidate a comparison. These checks cover known
patterns in the selected scope. They cannot establish real-time inventory
or detect every language, layout, occlusion or clipping path. When evidence
is uncertain, inspect the actual offer before proceeding.
