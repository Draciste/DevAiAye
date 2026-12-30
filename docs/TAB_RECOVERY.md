# Diagnose an uncertain tab without repeating an action

After a timeout, a partial read or an unexpected browser response, keep
the session, original tab ID and operation receipt together. Check
`commandObservation`, its provider signals and any transport timing first.
A provider failure can leave the destination working normally.

```sh
node bin/devaiaye.mjs schema browser.reconcileTab
```

On that same claim, call `browser.reconcileTab` once with options such as

```json
{"budgetMs":4500,"settleMs":120,"marker":{"selector":"main h1","text":"Atlas"}}
```

This is a read. It never navigates, retries the original action, replaces
the tab or closes anything. The transport budget includes preparation.
Process cleanup can add time. Inspect `timing` and `stage`. `history.recent`
covers up to eight earlier failures observed on this claim by this client.
A new client cannot reconstruct a full session from an empty history.

* Start with `access`. If the connection or claim changed, stop dependent
  work. Inspect the session, exact target and ownership before reconnecting.
  Never reclaim a similar-looking URL automatically.
* Distinguish provider `page` presence from `document`, `body`, `readyState`
  and `marker`. Request `expectedTitle` to compare an expected name against
  the document title after trimming and collapsing whitespace. The title
  and the visible marker have separate outcomes. An unreadable marker
  remains unverified. A loading or changing sample can justify a bounded wait.
  A browser interstitial calls for inspection. Respect the warning. A sign-in
  screen, a domain for sale, an error page or a placeholder can all return
  HTTP 200. Check both the content and the required action.
* Inspect `siteOperation` separately. A title, a matching marker, a stable
  sample or a successful transport cannot prove a particular server write.
  Check the independent record ID or receipt before any replay. A paused
  batch needs reconciliation of the affected operation too.
* Check `cleanup` against the original claim. Only close a still-owned tab
  with its original creation evidence. A PDF viewer can outlive a provider
  Page. [Tab Witness](CONNECTION077.md#optional-native-tab-observation)
  can supply independent native state when paired. Creation hints and a
  disappearing Page alone leave native closure unresolved.

Use `closureDecision.nativeClosed` for the paired tab. An unknown value
(null), a surviving tab and a removed tab require different follow-up.
No result here grants permission to close a sibling. If the read lost its
execution context after input, inspect the new document without resending
the input. If the original session claim expired, stop using that claim.
Establish a fresh authorized connection before relying on another read.
Reconcile an earlier action with a separate observation.

## Actions and transfers

Use `preflight` and inspect `targetEvidence` before choosing between
similar controls. Check the actual label, form, visibility and hit area.
A matching CSS selector can still be obstructed or point at an icon.
A document observed after a failed action can differ from the original.
Check the new origin and evidence of an access or login surface first.

`actOn.observePopups` accepts `{}` for a short observation or, for example,
`{"windowMs":800,"expectedOrigin":"https://example.org","marker":{"selector":"h1","text":"Atlas"}}`.
It observes child events from that Page. A marker requires an expected
origin. A popup needs its own claim and cleanup decision. The operation
does not silently claim or close children. A missing event in the window
leaves late popups possible. The window starts at action dispatch and ends
even if a separate parent postcondition is still pending. After an interruption,
`afterAction.surface.visibility` and `hasFocus` describe the sampled document.
`activePage` refers to an `aria-current="page"` indicator inside the page.
A background tab may be throttled. Confirm its identity and the original outcome
before any new action. Changing focus requires an explicit request.

Compare the navigation receipt, response type, disposition, redirects
and download events. An interrupted navigation can start a download.
When the browser signals a possible transfer, DevAiAye can listen for
the event on the original page for up to five seconds. It uses time
left by navigation plus up to two seconds from the receipt allowance.
The command deadline stays the same. A later event may go unobserved.
DevAiAye never repeats navigation to obtain a missing event. Some providers
can report an attachment twice for one request. Matching response notices
can count as one only for the same browser request, URL, status, redirect
count, service worker flag and complete set of observed headers within
the comparison limits. Separate requests, conflicting final responses and
multiple download events leave the association ambiguous.
An extension, suggested name, status code or event says little about
the final bytes. Verify the actual saved artifact, size, digest and reader
outcome. Keep [tab identity](EXTENSION092.md) separate from file identity.

For a missing or hidden value choose visibility by default. When an
application specifically requires checking the current DOM property,
use `valueMode:"dom-property"` with `value` and omit `text` from that
predicate. Even a match on a hidden input leaves its presentation and
server acceptance unknown. Check timing, late samples, baseline and
incomplete evidence. A late observation is useful for recovery, but cannot
retroactively satisfy a deadline.
