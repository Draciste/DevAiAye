# Directory upload staging lifetime

`uploadFiles(tab, {directory, selector, expectedDocument, acknowledge:true})` uses
bounded local copies and now requires a task-owned tab. A successful result includes
`uploadHandle`. Keep it until the page and any application upload have finished
reading every selected file. Check `bytesMatched` for the default byte
verification. `verification:"metadata"` reduces the check to names, paths and
sizes. Metadata matching does not prove file reads, event
delivery, upload, or server receipt. A failed or timed-out effect can still have
selected the files: its `uploadHandle` retains the copies, and its operation ID
must be reconciled without automatic replay. A source traversal failure is before
dispatch; if cleanup fails, that error also carries a handle when available.

The scoped provider selects the staged folder with Playwright
`setInputFiles`. The extension bridge can use CDP `DOM.setFileInputFiles`.
Check `result.method`. DevAiAye chooses one route before dispatch and
does not repeat a selection on the other route after an uncertain result.
Use a single enabled `input[type=file][webkitdirectory]`. Selection and
readback must refer to the same element on the original document. A
replacement with identical files can have `bytesMatched:true` and
`selectionIntact:false`. Inspect the retained handle before deciding
what the application did. The page needs a secure digest for byte checks.
Paths are relative to the selected root, including the folder name.
Empty subdirectories cannot be verified from a list of files.

`directoryUploadStatus()` or `listDirectoryUploads()` finds retained handles after
process restart in the same session state; default records omit file names and
selector text. `releaseDirectoryUpload(handle, {acknowledge:true})` removes the
copy only after the caller determines it is no longer needed. This may invalidate
File objects and in-flight reads. Replacement, navigation or detach alone does
not establish that every reader has finished. Session state retains copies until
explicit release; do not delete state directories prematurely. Tab closure does
not cancel every asynchronous operation or establish server receipt.

A session has eight slots, with existing per-upload entry and byte limits. Each
slot has a private-by-default manifest and staging directory; POSIX permissions
are requested, while actual Windows ACLs and filesystem behavior are controlled
by the environment. Handles and session state are sensitive capabilities. A crash
can leave a partially staged copy or a release lock: inspect the reported
`unreadableSlots` and state directory and reconcile before deliberate manual
cleanup. An unreadable record is not evidence that the slot is empty. No expiry or
background cleanup is assumed. Cross-platform behavior is designed using Node APIs;
only locally executed tests are claimed for the tested platform.
