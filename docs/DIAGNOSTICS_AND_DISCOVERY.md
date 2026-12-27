# On-demand diagnostics and route discovery

Network domain summaries, page health and fuller raw/costly paths: NETWORK_SCOPE.md.
The small entry is a default, never a replacement for useful full routes.

These tools are selected by AI or the user within the task; on-demand does not
mean user-only invocation. Optional diagnostics are not compulsory startup checks
or per-action hooks. This does not restrict ordinary automatic DevAiAye/browser
startup or feedback from selected operations. Local/passive checks do not attach,
expand permissions or switch profiles. Deliberately selected active probes and
audits can have documented effects, including navigation or capture; select their
scope and inspect their warnings. See docs/ADOPTION061.md and LIGHTHOUSE064.md.

## Environment, configuration and versions

For an already claimed tab with uncertain navigation, consider
`navigationStatus072`: current frame/document and available navigation timing,
recorded attempt, weak content hints and unchecked task postcondition are separate.
Native warning UI is not inferred from page text. Diagnostics CLI JSON export and
pending-page/cursor recovery: [docs/NAVIGATION072.md](NAVIGATION072.md).

On partial diagnostics setup, `diagnosticsCleanup.confirmedEnableCommands`
lists prior successful CDP enable commands. Its cleanup scope is the observer
watch. `domainStateAfterCleanup` describes the coverage of that cleanup.

```js
await client.doctor(undefined, {environment:true}); // optional local VM/display/translation hints
await client.doctor(); // local release, Node, pinned/locked/installed CLI/MCP
await client.doctor(undefined, {configuration:true, versions:true});
await client.doctor(undefined, {imageCodec:true}); // local tiny PNG round trip
await client.doctor(undefined, {browser:true}); // existing session only
await client.doctor(tabId, {configuration:true, versions:true}); // claimed target
```

CLI: `node tools/devaiaye.mjs doctor --request-file doctor.json [--output FRESH_JSON]` needs no session
for offline checks. Request example: `{"configuration":true,"versions":true}`.
For the existing browser use `--session OWN doctor TABID --request-file doctor.json`.
The `imageCodec` check reports whether the local Sharp codec can encode
and decode one RGBA pixel. `versions:true` reports whether it loads.
The doctor command can complete successfully while an individual
capability is unavailable.
The target must already have a matching claim. The task facade also supports
`{"kind":"doctor","options":{"configuration":true,"versions":true}}`.

The report separates local release/package presence, pin agreement, runtime,
configuration, existing connection and actual target access. Configuration uses
allowlisted fields from the fixed local bridge config, records invalid fields
and the number of unrecognized keys, and does not follow configuration paths.
Environment output includes platform/architecture, locale, state mode and token
presence only. It never dumps environment, argv, credentials, storage or profiles.
An explicitly requested browser configuration check also reads granted debugger,
tabs/storage/all-URLs booleans and extension incognito/file-URL access. Unsupported
settings are reported separately as unavailable; no setting is changed.
These checks do not modify settings or establish file integrity, current vendor
currency, full OS/driver health or remote service health.

Versions identify their evidence: Node/V8/uv from the running process;
DevAiAye/Playwright CLI/MCP/core from local manifests; extension from the existing
connection; Chrome/Chromium token from the claimed page's user agent. A UA version
can be reduced or spoofed and is not verification of the browser/engine build.
Unavailable checks remain unavailable. A listed tab is not proof of an attached
debugger; explicit Chrome detachment wording gets a safe typed error, with cause
unknown. Do not silently reattach or replay an action to fix a diagnostic failure.

## Available routes outside the visible UI

```js
await client.discoverRoutes(tabId, {
  includePerformance:true, // optional browser resource timing snapshot
  responseHandle:alreadyOpenedObserver,
  scriptText:alreadyAcquiredScript,
  openapiText:alreadyAcquiredOpenApi3Json,
  maxItems:100, maxBytes:65536, maxNodes:10000
});
```

Task facade: `{"kind":"routes","options":{"includePerformance":true}}`.
Default discovery only reads bounded current main-document declarations. Optional
Performance entries can reveal fetched data/image manifests absent from the DOM
or CDP resource tree. The browser first snapshots its resource-entry array;
returned items/bytes are capped afterward. No independent recorder is installed.
An existing same-tab response observer can supply observed request metadata.
Already acquired scripts are scanned inertly, not executed/deobfuscated by eval.
Already acquired OpenAPI 3 JSON supplies declared paths/methods; external references
are not fetched. Only the first top-level server is supported; templated or
overridden servers are explicitly skipped. This is not a complete schema resolver.

Each item identifies observed resource/response, DOM/schema declaration or static
candidate. All have `verified:false`: declaration or prior traffic does not prove
a reusable endpoint contract. No new HTTP, probing, GraphQL introspection or
mutation is performed. Hidden from the UI does not confer authorization. A later
explicit read/action uses existing rights, source policy and effect safeguards.
Main-document scope excludes child frames, workers, shadow roots and unretained
traffic. Missing candidates are not proof of absence. URL credentials/query/hash
are redacted; secrets encoded in path segments cannot be reliably detected.

## Optional network observation

`observeResponses(tabId,{urlPrefix,resourceTypes:['XHR','Fetch'],url,method,
maxRequests,ttlMs})` applies chosen literal filters before bounded capacity.
It observes future main-document events only. It does not probe or request data.
Read returns `next`, cumulative `dropped`, states and exact record versions.

After consuming a completed record, explicitly release its retained metadata and
body handle with `readResponses(handle,{ack:[{id:record.handle.id,
sequence:record.sequence}]})`. Only an unchanged terminal version is removed.
Pending/updated records are deferred; acknowledgements are validated together.
Default reads retain handles. Export a wanted retained body before acknowledging.
Drain and filters improve bounded captures without an unbounded background logger.

Readiness is point-in-time. Setup expiry/detachment is rejected before returning
a usable observer, and response fetch checks readiness before dispatch. A later
connection loss can still leave an uncertain request effect; reconcile, do not
automatically retry. HTTP/body capture success is separate from HTTP application
success, representation fidelity and actual saved-file verification.

## DevAiAye 0.2.3 additions

See [scoped DOM observation](ACCESS_WORKFLOWS.md) for change tracking.
Keep source-bound trace explanations separate from local JSON structure and
optional domain, cache or timing diagnostics. The original uBlock-inspired
workflow notes and UBO023_VERIFICATION.json are historical local material.

## 0.3.0 developer routes

On-demand action diagnosis, auth/storage reasons, observer resource usage,
CSS/source-map/logpoint/profile routes and background-work recovery are documented
in [docs/COMMUNITY030_WORKFLOWS.md](COMMUNITY030_WORKFLOWS.md). Existing doctor and passive
route discovery remain the cheap entry; no automatic capture/probing was added.
Historical scoped qualification: COMMUNITY030_VERIFICATION.json.


## 0.4.3 runtime and resource scope

`environment:true` adds local Node runtime hints: WSL kernel, bounded DMI vendor
classification, container markers, display/session configuration booleans, Windows
CIM hypervisor flag, and macOS sysctl helper translation observation when supported. This helper value
is not a direct measurement of the Node or browser process translation state.
No raw environment, machine names, model identifiers or paths are returned. Native
provider queries have a three-second deadline and are optional; failure is unknown.
A configured display is not a connected display; HypervisorPresent can describe
the Windows host itself. These are not observations of a remote browser.

`host` / `sampleHostDiagnostics` also reports feature-detected Node available
memory, constrained memory and available parallelism, separately from an optional
requested PID. Linux cgroup v2 resolves its actual mount and visible ancestor
limits/headroom. Hidden parents, inaccessible counters and snapshots remain
explicit limits. Do not infer available VM capacity from OS free RAM alone, or
CPU quota from availableParallelism. Nothing automatically starts a VM, changes
resource limits, installs drivers or weakens browser sandbox settings.

## Reading a bounded diagnostic sample

Use `pageHealth` for the current page and `performanceSnapshot` for the
selected performance domain. Keep the diagnostics handle returned by
`openDiagnostics` for `readDiagnostics(handle, {after,limit})`. Advance the
cursor only through returned events and record any loss. For a CPU profile
use `summarizeCPUProfile` on the selected capture. Check `closeOwnTestMocks`
before attributing a diagnostic result to the original page.
