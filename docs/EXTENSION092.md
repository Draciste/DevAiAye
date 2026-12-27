# Playwright Extension without a persistent connection page

Playwright Extension 0.6.0 closes its connection page or turns it into an
ordinary blank tab after accepting a connection. DevAiAye keeps the ordinary
Playwright connection and uses the pages it already exposes. A legacy provider
with its connection page still uses the legacy adapter.

## Working with tabs

- Automatic token attachment creates or connects the initial page according to
  the extension's own rules. For a tab the user already has open, use
  `attach --interactive-consent` (MCP `interactiveConsent: true`) and select
  the tab or group in the official picker. You can also move a tab into the
  existing extension group in Chrome, subject to its ownership rules.
- Run `tabs` in that connection and use the returned handle with the same
  session. Handles with `idScope: "playwright-session"` are local numeric
  identifiers for exact Page objects, and differ from Chrome native tab IDs.
  Equal titles and URLs do not make two tabs interchangeable.
- Ordinary open, claim, read, observe, and Playwright page actions use the
  assigned pages. A released page stays open. Release prevents reuse within
  DevAiAye. Disconnect the session or change the extension assignment to revoke
  its underlying browser access. Closing with `closeOwned` requires a recorded
  creation in this session. A Playwright Page close receipt describes the
  Playwright object. It does not verify native Chrome tab absence.
- Some clicks in background tabs need `focusTarget: true` and
  `acknowledgeFocusChange: true` on the chosen action. Reconcile an uncertain
  earlier action before repeating it.

## Available methods

Ask `capabilities` or `doctor` to determine the current route. The official
0.6.0 relay no longer supplies the old extension-page authority for generic
`chrome.*`, raw independent CDP attachment, native watches, or legacy helpers
built on those routes. These methods report that the provider does not offer
the requested capability. Chrome and the extension still enforce permission
and tab assignment.

With `playwright-extension-pages`, resource inventory, resource body search/export
and native DOM, MHTML and PDF capture require a separate CDP-capable connection.
The `response` command requires the legacy connection-page CDP observer.
For page text and controls use `browser.readPage`. For main-document declarations
and buffered Resource Timing use `browser.diagnoseRoutes` with
`includePerformance: true`. These reads have their own coverage and return no
native snapshot, CDP frame/resource IDs or resource bodies. Review the exact
[catalogue entry](../CATALOG.md) using the provider qualifier.

For ordinary navigation that needs an early observation, use `open` with
`waitUntil: "commit"`, then read or wait in the same page. `pageReadiness` and
`observeContent` can inspect it via the scoped Page. Use `navigationStatus072`
with `includePage` or `goalSelector` for an access and document sample. The legacy
progressive navigation event route and exact background creation are separate
capabilities.

For frame content, use `frameSummary` with `includeReadTargets: true`, then
pass one returned target to `readFrame050` on the same claimed tab. Natively
armed dialog and popup watches are separate capabilities. Use an explicit
`routineAction` dialog disposition or `observePopupMs` for a single scoped action.
When the popup is available to the same Playwright connection, the action can
return a short-lived reference (two minutes) in `popupObservation.references`.
Pass its `ref` to `browser.claimScopedPopup` using the original opener handle.
Use `/lease/tabId` in the result to read the borrowed Page and release that
same claim when done. With MCP, call `devaiaye_browser` with the same session,
`action:"release"`, and that tab ID. It accepts borrowed claims by default and
leaves the Page open. Pass `preserveOwned:true` to release a task-owned Page
with work that should remain open. The receipt separates claim release from
permission removal. Detach when the session is finished.
Other claims stay available. The reference
identifies an observed Page, including when multiple popups share a URL. A
partial or unavailable reference set leaves the remaining popups unclaimed.

For an unwanted, still-unclaimed task popup, use closeScopedPopup on the
original opener with its exact popup ref and acknowledgeClose: true.
The reference expires and must still match the original connection and opener
claim. Check provider Page closure separately from native tab and saved-group
state. The operation has no URL-based fallback.

`routineAction` accepts `diagnoseInput:true` for a selected target. It records
document visibility, focus and available center-hit evidence before the action.
The sample may be unavailable and does not determine stability or the cause of
an uncertain command. Inspect the original tab and any popup before replay.
Use explicit focus options on an appropriate action if a focus change is wanted.

Automatic attachment can enroll its initial blank Page for cleanup before
detaching. The detach receipt's `bootstrap` field reports what happened,
including a preserved page or uncertain cleanup. Enrollment uses the exact
initial Page of a fresh token-backed connection. The manual picker and an
initial Page that navigates stay outside automatic closing. The receipt checks
Playwright Page closure. Other Playwright clients manage their own tabs.

Playwright CLI may create a blank tab when a command needs a current Page and
none remains. Use the detach receipt for the automatic connection tab and avoid
issuing a page command solely to verify an already empty connection.

Sources: [Extension connection and tab assignment](https://github.com/microsoft/playwright/blob/51d5cd20bb1654713353bf40c674533227d7e22b/packages/extension/README.md)
· [Extension CDP policy](https://github.com/microsoft/playwright/blob/51d5cd20bb1654713353bf40c674533227d7e22b/packages/extension/src/cdpPolicy.ts).

## Scoped popup and native closure evidence

An unclaimed popup can be closed explicitly from its original opener using its
current reference and `acknowledgeClose:true`. After reading a popup through
`claimScopedPopup`, add `closeBorrowed:true` to close the exact active
handoff before releasing it. Save any intended work first. A released,
stale or independently claimed popup does not qualify as that handoff.

`closeOwned` distinguishes Page closure from native tab absence.
`detach.nativeCleanup` includes bounded creation references where only Page
closure was seen. Its creation IDs identify DevAiAye receipts and the tab IDs
can be provider-local. Use a native observation with its own identity when
possible. A successful transport detach does not verify native tab or group
cleanup.

Use the library's `discover` entry to list connected tabs in the
selected provider. A missing entry need not mean a native tab was closed. Confirm the selected provider and permissions
before use. Discovery alone does not connect to a profile.
