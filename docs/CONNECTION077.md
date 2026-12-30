# Connect an authorized browser

For `ATTACH_REGISTRY_UNSUPPORTED`, inspect `doctor` under `checks.attachRegistry` before retrying. It resolves the CLI's actual Playwright core, including a nested copy, and checks the session registry implementation offline. A different 1.x build with the same registry code works automatically. Comments and formatting can change. A different algorithm, conflicting dependency or unsupported layout stops attachment before dispatch. Restore a compatible CLI/core pair through the installation owner. Do not clear the token, remove another session or approve a new browser connection to fix this local error. A passing registry check does not establish Chrome access.

Workspace checks follow the CLI child process's view of the working directory.
If the registry path itself is redirected, choose a direct local registry path
before starting a new session. Keep existing session evidence in its original
location until reconciled.

When setting up or maintaining the Chrome host, complete the
[required DevTools and agent-package checks](PORTABILITY.md#required-chrome-diagnostics).

1. Start Chrome with the intended profile, and install the official [Playwright Extension](https://chromewebstore.google.com/detail/playwright-extension/mmlmfjhmonkocbjadbfplnigmagldckm) in that profile.
2. On first setup, copy the checked-in example to a local `bridge.config.json`. Keep settings and credentials specific to your machine.

   ```sh
   node -e "const fs = require('node:fs'); fs.copyFileSync('bridge.example.json', 'bridge.config.json', fs.constants.COPYFILE_EXCL)"
   ```

3. Use a unique session ID. Select the intended scope in the extension picker when Chrome asks for consent.

   ```sh
   node bin/devaiaye.mjs --session research01 attach --interactive-consent
   node bin/devaiaye.mjs --session research01 tabs
   node bin/devaiaye.mjs --session research01 detach
   ```

For a connection you have already authorized, the official extension can provide a token for reuse. Supply it as `PLAYWRIGHT_MCP_EXTENSION_TOKEN` only to the process that needs it. Keep the value out of command arguments, repository files, logs, and generated artifacts. Follow the [upstream extension setup](https://github.com/microsoft/playwright/tree/main/packages/extension#readme) for enrollment and token management.

The pinned Playwright CLI can pass the token to Chrome in local startup arguments
when connecting automatically. Local process diagnostics can therefore include
sensitive connection metadata. Keep that metadata out of logs and reports.
Use `--interactive-consent` when you want the ordinary extension picker for
this connection. DevAiAye omits the automatic token on that path.

Use the same session ID and state root throughout an operation. Before replaying an interrupted operation, check its actual effect on the original tab and connection. Close only tabs owned by your task. Detach and Chrome's visible tab group state are separate observations.

If Playwright loses a Page while Chrome still displays it, an independently
authorized DevTools connection can check the original native tab. An HTTP
success or a matching URL alone cannot establish tab identity. If Chrome
reports an extension origin for an ordinary web page, its
`chrome://process-internals/#web-contents` view can expose the effective
site. Compare its ID with the installed manifest and `chrome://apps` for
legacy hosted apps. Internal diagnostics vary by Chrome build.

## First read in a task-owned tab

After setup and authorization above, attach using a fresh session name. Use the
picker with `--interactive-consent`, or omit that flag if the authorized token
is already in the process environment.

```sh
node bin/devaiaye.mjs --session first-read01 attach --interactive-consent
node bin/devaiaye.mjs --session first-read01 open https://example.com/ --wait-until domcontentloaded
```

Replace `TAB_ID` in the next commands with the `tabId` reported by `open`.
The ID belongs to this connection. The compact snapshot shows the current
accessible representation. Check the original tab and the command receipt
before retrying a navigation that timed out.

```sh
node bin/devaiaye.mjs --session first-read01 observe TAB_ID --source aria --mode compact --max-items 8
node bin/devaiaye.mjs --session first-read01 close TAB_ID --verify-absent
node bin/devaiaye.mjs --session first-read01 detach
```

For MCP, use the same session name with `devaiaye_browser`. For a selected
ARIA or DOM snapshot, look up the typed developer route
`browser.observeRetained082` in `devaiaye_catalog`. This route requests a
bounded retained original in addition to the snapshot. Its handle belongs to
that MCP session. See [snapshot options](guides/observation-evidence.md#scoped-observation).

## Concurrency

Browser MCP admits one ordinary operation at a time per named session in
the current server process, even across different tabs. An overlapping call
returns `SESSION_BUSY` without dispatch. There is no implicit queue. Use
an ordered workflow or wait for the active call. `sessionStatus` reads
in-flight state outside that operation gate. After a timeout, check the
original session and effect before retrying or detaching. A different process
cannot observe the old in-memory operation through `sessionStatus`.
When the server receives MCP cancellation, the operation records
`clientCancellationObserved`. The gate stays held until the provider call
settles. Cancellation or an expired client timeout alone cannot establish
whether Chrome acted. Use the original release and persisted owned-target
receipts for recovery after a process exit. Report unresolved ownership when
these receipts cannot establish the target.

Independent sessions can overlap within the server limit of four ordinary tool
calls. Assign disjoint targets and keep one owner
per action sequence. In a shared browser, focus, extensions, connection
resources, profile settings and application state can interact. A session
name is a coordination label. Separate profiles or browser processes can
provide additional isolation when needed. The MCP operation gate does not
serialize direct CLI, library, DevTools or manual browser activity.

An ordinary MCP `open` accepts `background:true` where the provider supports
it. Treat this as a request, and observe actual focus separately when it
matters. Progressive `open` has its own navigation and readiness contract.

### Distinguish page closure from native cleanup

A successful `closeOwned` on a scoped provider can mean only that Playwright lost
the original Page. Check `closureEvidence` and `nativeCleanupState`. The provider
may already have lost the Page during a PDF viewer handoff. In that case no new
close was sent. Reconcile the original creation before any further action.
On detach, `complete` describes the connection and provider. If
`nativeReconciliationRequired` is true, use `nativeCleanup.creations` and the
original creation receipts to check the exact native tabs independently.
A truncated sample may omit IDs. A matching title or URL alone never justifies
closing a tab. Check saved groups separately.

Read `resolution`, `closeDispatch`, `providerPageClosed`, `nativeTabState` and
`groupState` separately. `skipped` means the original Page was already gone.
`reportedAtUTC` dates the receipt, not the browser event. `verifyOwnedTabClosure070`
can reconcile the original creation without sending another close. It cannot
establish native absence through a Page-only connection. For a public PDF whose
bytes you need, consider a bounded authorized transfer instead of opening a
viewer. Validate the response type, size and continuity before using it.

### Optional native tab observation

For an authorized Chrome profile, load the release directory
`tools/tab-witness` as an unpacked extension in `chrome://extensions` and set
`DEVAIAYE_TAB_WITNESS_ID` to **that extension's** 32-letter ID in the process
launching DevAiAye. Restart the CLI or MCP client and use a new connection.
Unset it to disable observation. The extension is optional and never installed
or granted permissions by setup. It requires a browser that permits unpacked
extensions. Keep its directory available while loaded and select the new
directory and ID after changing installations.

This is an experimental, read-only adjunct for new owned tabs on the scoped
Playwright provider. It does not list tabs or read their content. Before
navigation the provider intercepts a single-use loopback document to pair the
new blank Page with its Chrome tab. After a close it can briefly open a
control Page to query that pairing. This can change focus. Check
`tabWitness.helper` separately. A missing reply, browser policy, an interrupted
pairing, worker restart or expiration (15 minutes at most, 128 active pairs)
can leave native cleanup unverified. It does not run in private windows.

The native ID is distinct from the provider's tab ID. A `paired-tab-witness`
receipt combines a removal event with a matching readback. A surviving tab
is `present-observed`. A replacement, conflicting signals or a missing pairing
cannot authorize a close. Group removal is never inferred. The observer has
no close command. It does not follow a replacement or prove that a page saved
its work. Always reconcile unresolved tabs in the original browser.

## Reading and recovery

1. **Identify the process and target.** Compare `catalog --runtime` or the
   MCP catalogue with `runtime:true` to the selected installation. The
   build record gives the archive revision when present and separate
   fingerprints for runtime lock bytes and installed direct versions.
   A null field means unavailable. Use `node tools/release-status.mjs --verify-files`
   to check the installation. `sessionStatus` reports the provider recorded
   on attachment. A scoped Playwright Page supports frame summaries and still
   images. It cannot provide generic CDP watches or native window focus.
   If a command reports a missing connection, inspect the original session
   and attach explicitly. With `SESSION_BUSY`, wait for the pending operation
   or read its status. Use `closeOwned` for an owned tab and `release` for a
   borrowed claim. Check an unresolved close against the original tab.
2. **Preserve scope.** Request `mcp.browser.attach` for the MCP attachment
   contract. Use `browser.open`, `browser.dev` or the actual method ID for
   other schemas. A catalogue entry can be library-only or lack a schema.
   Review suggestions before use. Correct an invalid batch template once
   and verify one case. Pass method options inside `request.options`.

   | Method | Example options | What to check |
   | --- | --- | --- |
   | `frameSummary` | `{"ownerSelector":"iframe#report","maxFrames":1,"includeReadTargets":true}` | Owner binding and an issued target. The total includes unselected frames. |
   | `controlCandidates` | `{"selector":"main","detail":"evidence","maxRows":1}` | Returned rows, truncation and the selected subtree. |
   | `readPage` | `{"selector":"main","visibility":"css-visible","composed":true,"collectControls":false}` | Use the original scope. Open shadow roots and slots can contain text absent from light DOM. |

   A clipped ancestor may have visible positioned children. Visibility,
   pointer hit testing and accessibility are separate observations. Compare
   `coverage.openShadowHosts`, `coverage.nextSteps`, frame ownership and CSS
   results before inferring absence. DOM mode includes hidden text. A list
   of visible controls cannot establish a full dataset.
3. **Check the response that belongs to the task.** After a timeout, lost
   context or failed read, consult `navigationStatus072` for the original
   attempt. A redirect, 403 page, PDF viewer, XML download and usable HTML
   have different evidence. Verify current document identity and the desired
   content independently. A download start requires a separate file check.
   For a browser asset, budget for response headers, body reads, bridge
   calls, EOF, validation and publication. A larger `maxChunkBytes` with
   `adaptiveChunks:true` can help when calls dominate. Check bytes returned,
   EOF, the local receipt, checks and reader cleanup before resuming.
   A small same-origin identity response of known length can cross the
   bridge together up to 64 KiB within `maxChunkBytes`. Consumers still
   receive bounded pieces. Set both sizes equal for a tight bridge limit.
   The final chunk can carry a reader-confirmed EOF. The advertised size
   alone never proves completion. Compare `openElapsedMs`, `lastDataElapsedMs`,
   `eofElapsedMs` (relative to open) and `cleanupElapsedMs` (close duration).
   A deadline may expire before all data arrives.
4. **Separate dispatch from outcome.** On an unobserved postcondition,
   `effectUnknown:false` can describe a completed command. Read the original
   object, operation ID and baseline before considering more input. Use
   `equals` or `rendered-equals` for the full state. `actOn` uses full equality by default and for
   `exact`. In `waitForState`, `exact` is a substring search that can also
   find “approved” in “not approved”. Use `stabilityMs`
   for transient confirmation and `atLeast` for legitimately multiple
   results. Verify a server-side commitment separately.
   A read-only field can have a valid reference. Inspect its actual state.
   Filling a value does not guarantee per-key events or a committed choice.
   Check the value and popup before typing. Distinguish a hidden dialog
   from an open one and check movement on the intended scroll container.
   On a stale options cursor use the current continuation for the same
   source or restart. Never combine unrelated option lists.
5. **Validate the decision.** A price comparison needs the same product,
   variant, currency, terms and validity period. Check branch identity and
   stock for the intended location. Identical amounts, a mixed city label or
   a store link alone cannot prove availability. A partial response may
   omit decisive evidence. Check nested coverage and missing frames too.
6. **Preserve evidence.** For capture deadlines compare initial visibility,
   focus request, sampled focus, phase and publication. A focus request
   can complete while the document remains unfocused. Recheck the target
   and request foreground focus only when authorized. Never dismiss a
   possible unsaved-work prompt based on a screenshot timeout.
   For retained results, follow `nextOffset` on the same handle. Verify the
   joined UTF-8 bytes and SHA-256 against the receipt before release. A
   host can shorten a historical record even when JSON still parses.
   Keep the call state, record readability and evidence completeness
   separate. A missing handle cannot reconstruct the original observation.

## Checking the original scope and effect

`readPage` uses a Playwright locator. HTML controls and subtree selectors
use bounded DOM CSS without `:has()` and `:has-text()`. An explicit scope
in `controlCandidates` defaults to `unique`. Select `first` only when
order is intended, or `all` for a bounded union without duplicate nodes.
The latter excludes closed shadow roots. Omit the selector for the main
body. Use `detail:"evidence"` for `visibleOnly`. Check `scopeSelection`,
`returnedRows`, `endReason` and truncation in `coverage`. A budget can
end a read before the first row. The count can be a lower bound.

After a mixed light/shadow sample, inspect `coverage.nextSteps` and repeat
the same scope with `composed:true` where appropriate. A second body inside
a component can make both `body` and `html > body` ambiguous. Check
`:root > body` in that document. For XML or a frameset, inspect the actual
document element or the intended child frame.

An intercepted pointer and a slow navigation can both leave a semantic
action unconfirmed. Compare `targetDiagnostic.providerStage` with the later
geometry sample. Inspect the original record before considering a retry.
After `provider-page-lost`, HTTP status cannot prove document readability.
Even for HTML, `closedScope` can refer only to a provider Page.
`closeDispatch:"skipped"` means no close was sent. Check
`nativeClosureVerified` and `groupState` separately. Preserve the receipt
through detach and reconcile by paired identity before any further cleanup.

For freshness inputs use UTC timestamps including milliseconds, such as
`2026-03-28T23:59:50.000Z`. A glTF inventory describes declared resource
URIs. Check warnings for missing or zero buffer lengths before using the
inventory to verify individual files.

## Separate receipts for navigation and cleanup

HTTP 200 and `navigation: "succeeded"` refer to transport and command
completion. If `targetAccess` is `provider-page-lost`, inspect
`navigationStatus072` with `includePage:false` and recheck identity, lease
and profile. Never redispatch or close a matching URL on that basis.

`closeDispatch: "skipped"` can accompany a provider Page already gone.
Check the original paired native ID before and after the operation using
the same browser session when available. Even successful tab removal
leaves group cleanup unverified until separately observed. Inspect the
original profile if the provider has no native inventory.

## Long sessions and missing pages

On the scoped Playwright provider, inspect `creationCapacity` in the connection
or tab inventory. The last eight of 128 historical creation IDs trigger a low
capacity warning. Closing a tab preserves its creation history. Reconcile
pending operations and owned tabs before starting a new connection and
obtain new identifiers. Do not retry a write to recover a missing result.

`tabCoverage` describes the inventory boundary. A discarded tab may still
exist outside the visible Page set. Check the paired witness or browser UI.
For a provider network error, `commandObservation.networkDiagnostic` can
suggest a check. Compare DNS and policy for the browser binary actually
running. A timeout does not identify a firewall rule.

## When a page disappears before cleanup

A provider may report a closed Page while Chrome still displays the tab.
Read `closureDecision` first. `nativeClosed` can be true, false or null
(unverified). `requiresReview` can remain true even when the original tab is
gone, for example when a helper or a child needs independent confirmation.
An older `closed` value concerns the provider. Check `cleanupSummary.closeDispatch`,
`nativeTabState` and `groupState` separately.
A skipped close issued no browser command. At disconnect, `complete`
describes the provider session. `skippedProviderCloses` counts skipped
requests, including those for pages that might already have gone away.
It cannot tell you how many native tabs remain open.

For independent evidence, use the authorized Tab Witness on creation,
before navigation. Inspect the paired tab in the same profile. A replacement
or an unknown tab requires fresh evidence of ownership and any unsaved
changes. A URL, title or position is insufficient. Leave unrelated tabs alone.

If an interactive connection loses its reply, review the original Connect
page, extension permission and registration before starting a new connection.
Pending consent, a lost reply and refusal have different recovery paths.
A missing registration does not establish which one occurred.
