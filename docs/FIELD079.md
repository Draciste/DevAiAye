# Field diagnostic repairs and optional routes (0.4.38)

The `visualSourceBundle079` detail count `coverage.labelsClipped` counts labels shortened during discovery or output. A label shortened in both phases counts once. An examined label can contribute to the discovery count even when its link does not qualify as a candidate.

These are targeted improvements from the 0.4.37 field audit and caller
retrospective. They do not turn that audit into a full security or platform
qualification. Entry: `catalog --recipe NAME` or `catalog --method EXACT_ID`;
schemas and executable routes use the existing shared registry. No mandatory scan.

## Dependencies and form receipts

Doctor reads small manifests up to 64 KiB, and the runtime lock up to 1 MiB,
including a sentinel byte to detect excess. `evidence.lockRead` distinguishes
missing, oversized, unreadable, invalid and missing-package-or-version. A lock
pin or installed manifest match is not a binary integrity or runtime proof.

`fillForm` preserves per-field `results` and adds `status` and `counts`.
For dependent fields, [check the final form](COMMUNITY030_WORKFLOWS.md#check-the-final-form-and-file-selection)
after the last operation. Check `finalRead` and `stopCode` before using
earlier values. A later field can reset one that previously matched.
`recovery.commandsCompleted` counts returned commands. A partial batch
can have an unattempted field. A missed final read can leave **all**
commands completed and their combined result uncertain. Reconcile
the form on the original tab before submitting or writing again.

`completed` means the selected field operations completed. It does not establish
submission, validation, atomicity or server acceptance. `partial`, `not-attempted`
and `uncertain` remain explicit. Existing unresolved-form workflow guards remain.
Ambiguous or wrongly owned fields include up to ten attribute/owner/geometry
hints without field values or automatic candidate selection. These hints do not
establish actionability; owner lookup resists ordinary form named-property clobbering.

## Reading and frames

`readPage` retains its default bounded DOM policy, including hidden DOM text and
the shared text/control budget. `coverage.endReason` names the traversal stop.
Opt-in `independentBudgets:true` assigns each of text and control metadata its
own `maxChars` budget; `maxItems` still bounds controls but no longer stops later
prose. Total character output may therefore approach twice `maxChars`, plus
metadata. `maxNodes` still bounds traversal; omission flags and truncation remain.

Opt-in `visibility:"css-visible"` omits hidden/display-none/content-visibility-hidden
subtrees and checks layout boxes and visibility. It is an approximation, not
proof of viewport intersection, occlusion, opacity, accessibility or rendered
pixels. Inherited hidden ancestors outside a selected subtree and browser layout
special cases can require a different route. DOM mode remains available.

`frameOwnerHint:true` counts only visited frame owners in the selected scope.
It does not bind an owner to a frame, read frame contents, prove accessibility
or qualify cross-origin/OOPIF coverage. Follow existing `frameSummary` /
`inspectFrames` and explicitly selected frame methods when appropriate. A missing
main-document marker is not evidence that a nested frame has no data.

## Optional temporal and visual diagnostics

`observeElement079` takes `selector`, optional `durationMs` (100–5000) and
`intervalMs` (25–1000). It samples a unique element's geometry, CSS visibility,
document focus/visibility and animation callback counts without changing focus.
The timer is independent of rAF; both may be throttled. States include
`changing-geometry`, `unchanged-observed-geometry`, `inaccessible`, `ambiguous`
and `unknown`; rAF distinguishes unavailable, unknown, no callbacks and observed
callbacks. Samples cannot prove continuous stability or explain an input timeout.
The command has a transport timeout; elapsed time is not a strict sampling SLA.

`visualSourceBundle079` reuses `imageSources` and adds bounded canvas backing/CSS
dimensions and candidate original/download/permalink links. Its scope is the
selected main-document light DOM. It does not fetch, download, OCR, inspect
pixels, rank originals or prove rendered quality. Frame/shadow/unloaded data are
outside this route. Full existing source and artifact routes remain available.

## Reconcile, then choose

`catalog --recipe field-readiness` distinguishes scoped ready/empty/error/challenge,
wrong frame and possible guest/login expiry using current source observations.
Markers and HTTP status have different meanings. An HTTP 200 or an unrelated
Download word is not application readiness. Timed observations may stay unsettled.
An actual expiry may justify visiting the service's official entry normally;
there is no automatic cookie reset or repeat of an unknown submission.

`catalog --recipe focus-navigation` preserves the strict focus lease default.
After navigation, `FOCUS_POSTCHECK_UNCERTAIN` now also carries `postcheckReason`,
`commandState:"completed"` and `applicationVerification:"not-checked"` through
CLI/MCP. Document/URL changes invalidate the original lease. Current content and
expected URL do not prove uninterrupted focus, causality or successful submission.
Keep the operation ID, inspect the journal/current source, release the old lease,
and acquire a fresh one only for a further chosen action. No automatic replay.
No navigation-tolerant lease was introduced under an unchanged guarantee.

`catalog --recipe download-file` now explicitly reconciles a command timeout,
browser observer and known local file separately. A missing Page download event
does not prove no file exists. Use an explicit path and relevant format/hash/size
checks; suggested names do not prove paths or provenance. Preserve updated JSON
handles, and inspect before another click.

## Discoverability and diagnostics

Existing catalogue details expose `resultContract` with `shape`, `handlePath` and
`nextMethods` for the selected observer openers. This metadata is descriptive,
not a general return-schema validator. Open diagnostics uses categories
`console`, `exceptions`, `network`, `log`, `audit`; invalid event names now fail
before capture with allowed categories and an exact catalogue hint. Original raw
diagnostic routes remain available, subject to actual observer coverage/budgets.

The field report's native call counts and elapsed time are not AI-tool-call or
token measurements. No token savings claim follows from these repairs.

Link label scanning in both collection modes counts clipped labels in `details.coverage.labelsClipped`, including candidates filtered out on the clipped text. A positive count makes the details coverage partial.
