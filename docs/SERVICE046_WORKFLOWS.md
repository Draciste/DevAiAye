# Add-ons, authentication, focus and service routes (0.4.6)

These methods extend the existing local facade; no new extension, cloud service,
profile permissions or globally registered MCP server is needed. Diagnostics run
on demand. Start with the compact result and expand only the relevant evidence.
Use `node tools/devaiaye.mjs schema METHOD` for the current input contract, `dev`
for claimed browser targets and `parity` for offline operations. The optional
stdio MCP adapter exposes the same registry and local methods.

## Browser add-ons

- `addonInventory(tabId, {addonId?, full?, maxItems?, maxBytes?})`: profile-level
  capabilities and inventory through the existing bridge. The tab identifies the
  authorized transport; it does not limit management changes to that tab.
  `full:true` on one add-on also reports visible native debug target types.
- `inspectAddonManifest({directory})`: offline bounded manifest, declared access,
  and referenced-file checks. Does not execute code or establish installed state.
- `scanAddonDirectory({directory,maxItems?,maxBytes?})`: selected Chrome Extensions
  directory, including retained older versions; active version/enabled state remain
  unknown. Does not inspect profile Preferences, credentials or extension storage.
- `addonOperation(tabId,{addonId,operation,expectedVersion,id,acknowledgeImpact:true})`:
  conditional enable/disable/uninstall with expected-version checks and operation
  journal. Refuses the control bridge and managed non-disableable targets. Native
  permission, policy and confirmation requirements remain in force. Reconcile any
  uncertain effect before retrying; errors preserve `operationId` through MCP.
- To test unpacked installation or removal, create a separate disposable
  profile in a supported test browser. Record the original add-on ID and
  version, change only authorized settings, recheck the effect and dispose
  of that profile afterwards. The original local add-on lab is outside this
  package. A restricted profile does not authorize switching to another.

The current official bridge lacks `management`: real Chrome verification returned
`bridge-self-only`, not an empty list of installed add-ons. Other extensions can
still be examined through explicit local files or their normal settings UI. Chrome
management supplies neither general installation nor arbitrary cross-extension
configuration access. Sleeping MV3 workers are not failed extensions. Supported
declared settings APIs, selected options pages and the isolated storage route are
preferred over editing undocumented live profile files. See
[Chrome management](https://developer.chrome.com/docs/extensions/reference/api/management).

### Add-on interference with loading

Open an explicit bounded `openNetworkTrace` around the relevant authorized action,
then call `addonInterference(tabId,{traceHandle,acknowledgeCost:true})`. This reduces
the trace locally to extension-ID evidence and failure counts; it does not return
raw headers, URLs, request IDs or bodies to the AI. Existing raw-trace warnings
still apply to capture and in-process acquisition. Close the trace in `finally`.
For an existing local trace use offline `analyzeAddonInterference({trace,...})`.

Initiator-stack URLs, extension document contexts and extension resource URLs are
separate evidence categories. `ERR_BLOCKED_BY_CLIENT`, CSP, mixed-content and other
recorded block reasons remain unassigned: they do not identify a culprit.
Optional supplied inventory annotates IDs with names, versions and enabled hints,
without proving current state. Compare against a controlled profile and check actual requests before attributing a failure to an extension.

For layout-only interference, existing selected `cssCascade`/script inventory and
DOM observers can add source evidence; neither computes a universal add-on blame
map. Chrome's DNR feedback is extension-scoped and permission-limited, not a public
cross-extension rule oracle. When evidence is insufficient, compare the same
authorized fixture in controlled runs while changing exactly one known add-on,
recording versions, cache/session conditions, server responses and restoration.
Use the disposable add-on lab for this where practical. Changes to a user's
installed add-on are explicit profile-level operations, never an automatic
diagnostic fallback. An A/B difference establishes a scoped effect, not malicious
intent or a general finding for every site.

## Sign-in and expiry

`loginSurface(tabId)` passively finds bounded visible login, password, username,
SSO and passkey hints, with structural selectors and form action origin relation.
It never returns field values. Use observed selectors with
`sessionAuth(tabId,{selectors:{loggedIn,login,expired},previous?})`; omit irrelevant
selectors. A compatible previous observation can reveal a transition suggesting
expiry or sign-out. Ambiguous/conflicting observations remain ambiguous.

For a selected failed request, add a previously opened `traceHandle` and
`requestId`. HTTP401/403 are resource-level evidence, not proof of session expiry.
No login attempt, cookie read, credential submission or background polling occurs.
Frames/shadow roots and every site's vocabulary are not exhaustively covered.
See [session ownership](CONNECTION077.md) for connection limits.

## Focus continuity

Normal work remains bound to an explicitly claimed tab. When an action also needs
the user's active tab/window to remain unchanged, acquire a focus lease, call
`guardedRoutineAction(handle,{action})`, and release in `finally`. The helper never
brings a tab to the front. A focus switch, stale document or incomplete history
detected before dispatch blocks dispatch. A later observation can leave the
effect uncertain even when the input command completed. Reconcile the original
operation ID before considering another action. Release can still work after
closing the owned tab while the same browser connection remains available.

This is a conservative cooperative check, not an atomic OS focus lock. It cannot
interrupt an already dispatched slow Playwright action. Other windows' focus
events can also invalidate it. Navigation normally changes document identity and
therefore needs post-action reconciliation. See [the operation journal](BATCH047_WORKFLOWS.md).

Focus-emulation cleanup errors can retain the full recovery handle on the
trusted library error. Ordinary CLI/MCP error output includes an exact URL in
that handle only for an HTTP(S) root without query or fragment delimiters. Keep
the original private handle when the task needs later cleanup.

## Routes beyond the visible UI

`diagnoseRoutes(tabId,{openapiText?,linkHeaders?,responseHandle?,details?})` combines
existing discovery evidence, DOM declarations including hidden links/forms, supplied HTTP Link
headers and OpenAPI3 declarations. It respects operation/path/root server
precedence and bounded server-variable defaults. Default output is compact;
`details:true` expands within stated item/byte bounds. It sends no request.
`domDeclarations` and the compatibility field `uiDeclarations` count retained
evidence rows. `uniqueDomRedactedUrls` counts distinct redacted DOM URLs. The
same URL can have several projections; redaction can collapse distinct requests.

A declaration without an exact observed UI URL match is a candidate, not a UI bug,
working endpoint or permission. Dynamic UI, templates, redaction and incomplete
capture can explain differences. Verify useful candidates in a separately scoped
workflow, preserving authentication and action semantics. No endpoint guessing,
access-control bypass, external `$ref` fetching or automatic probes. See [navigation evidence](NAVIGATION072.md) for route limits.

Current evidence and platform limits: SERVICE046_VERIFICATION.json. Existing
0.4.5 and older qualification remains historical evidence, not automatic proof of
new behavior on every supported browser/OS.

## Foreground lease

Use `acquireFocusLease(tabId, {ttlMs})` on the intended foreground tab.
Keep the returned handle. Call `checkFocusLease(handle)` before a sensitive
interaction and `releaseFocusLease(handle)` during cleanup. If another tab
has focus, pause and reacquire a current observation. The lease does not
move focus or block the user from switching tabs.
