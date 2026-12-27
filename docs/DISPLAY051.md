# Display profiles and recovery

`displayProfiles()` lists the supported presets and resource limits.
Use `setDisplayProfile` on a task-owned tab with its current `expectedDocument`,
`acknowledge:true` and `acknowledgeReset:true`. Select a preset or explicit
width and height. Choose touch, DPR and mobile layout separately. Device metrics
do not establish the OS, client hints or a server-side region.

Keep the returned `handle`. For a replacement pass it as `replaceHandle`.
At the end call `restoreEnvironment(handle)` in the original session and
verify the observed viewport and media settings. A reset clears managed
overrides to supported defaults and cannot recover earlier external settings.

On partial dispatch keep the operation ID and `environmentHandle` if present.
Reconcile the current document, connection, outstanding operation and retained
generation before acting. With the original durable record the reference
`{tabId,generation}` can locate that generation. Never guess a generation.
If an unknown reset must be accepted, explicitly review its scope first.
`acknowledgeUnknownReset:true` and, for a changed target, `reconcileTo` with
the freshly verified `document` and `connectionDocument` are separate inputs
to recovery. Do not treat an interrupted reset as success or blindly repeat it.
