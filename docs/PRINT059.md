# Print-media comparison and recovery

`comparePrintMedia(tabId,{scope:'body',acknowledgeReset:true})` is a state-changing,
explicit diagnosis on a task-owned tab. It reads one unique main-document target,
sets Chromium emulated media to print, reads computed styles/geometry again, then
resets media overrides to browser defaults in finally. It does not open a printer,
generate a PDF or run beforeprint/afterprint explicitly. Media-query callbacks and
arbitrary application effects can still occur; they cannot generally be undone.

`acknowledgeReset:true` acknowledges that exact previous media type/features are
not readable through this path. Existing overrides can be replaced; a confirmed
reset means the CDP reset command was acknowledged on a stable identity, not
independently verified rendering or exact prior state. An active recorded environment
scenario or unresolved print generation blocks a new comparison until reconciled.
No extra user approval is implied by this technical acknowledgment when the
working AI already has authority for the selected operation.

Each snapshot includes only limited computed styles, geometry and font status,
not text/field values or raw CSS. The selector is reacquired per snapshot, so this
is not atomic identity of an element across changes or proof of full print content.
A hidden target or changed box describes observed print-media rendering. It does
not prove that all print paths, PDF outputs or physical printers omit the content.
Page prototypes/APIs and emitted styles remain untrusted; rendering may force layout.

The method pins lease object/session/connection/document/URL around each operation
and uses the existing per-session environment single-flight. It writes a durable
private `print-media059-TAB.json` generation before applying media emulation, then
records reset-confirmed or reset-unconfirmed. Results return its recovery handle.
Unexpected errors after record creation carry `printMediaHandle`; source/transport
loss may leave effects unknown. The cooperative state directory is not a hostile
user security boundary. A stale session-flight after a process crash is reconciled
through the existing session-flight recovery, not blindly deleted or bypassed.

`releasePrintMedia(handle,{acknowledgeReset:true})` retries only the owned media
reset. It rejects replaced generation, session, ownership and stale connection.
If the document/connection legitimately changed, supply an exact current
`reconcileTo:{document,connectionDocument}` under the same owning session. The reset
then concerns that current source, while previous effects remain unknown.
An active environment generation also prevents reset; environmentScenario rejects
an unresolved print generation, so sequential operations cannot silently replace
each other. Ownership is rechecked around every operation. Releasing an already
confirmed record performs no browser command. A failed reset
keeps the record unresolved and prevents an unexamined new comparison.

The operation is Chromium/CDP-provider-dependent. Unsupported or denied protocol
operations return incomplete/error evidence and uncertain reset as appropriate;
no sandbox, site control, enterprise policy or print permission is disabled.
The style comparison is distinct from existing passive docs/CAPTURE058.md diagnostics
and explicit capturePDF artifact generation/verification. Use the smallest route
that resolves the question; larger raw representations remain available.

Synthetic checks cover unknown-prior acknowledgment, computed-style comparison,
reset failures/recovery, generation identity, changed-source reconciliation, lost
apply responses and conflicts with an active environment scenario. Actual Chrome
qualification and remaining platform limits are recorded in AUDIT059_VERIFICATION.json.
