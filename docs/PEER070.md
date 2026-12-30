# Fieldwork refinement and evidence-based reuse — 0.4.29

The 2026-11-15 AnArcheolog MH28 report distinguishes genuine lifecycle/representation
gaps from untested proposals, source semantics and duplicated helper work. Its
retrospective is not a controlled benchmark or proof of internal model motives.
Original reports and private source evidence remain read-only. Full/raw diagnostic
originals are preserved; no mandatory sanitizer, global comment filter, new profile,
permission or background framework is introduced.

## Focus emulation after a same-document route change (MH28-01)

`releaseFocusEmulation057(handle)` keeps the original URL-strict default.
`reconcileFocusEmulation057(originalHandle,{disable:false})` inspects the original
bound marker and current owned session/connection/document/generation without
changing focus. To choose disable after a URL change use
`{disable:true,acknowledgeURLChange:true}`. This is a deliberate AI invocation option,
not a new human approval gate. It does not rewrite the handle or erase global URL
checks. The same-document route can change hash, query or history pathname; the
current observed URL is pinned around the command. New documents, other connections,
changed ownership, superseded handles and rewritten original handles do not qualify.

New markers bind the original handle and lease. For legacy markers without a recorded handle and lease binding, release and reconciliation return the original handle and an unknown cleanup state. Inspect that state before deciding on manual cleanup. Marker hashes are local
integrity checks, not authentication against an actor controlling the workspace.
Acquiring/releasing/cleanup-unknown states are not automatically reset. Unknown
acquire preserves a recovery handle. `withFocusEmulation057` still attempts the
strict release in finally; the caller can then explicitly reconcile a URL-only
failure. A successful disable resets emulation; prior override state is unreadable,
so exact restoration and physical-user behavior are not claimed. Checks are sampled,
not an atomic lock against page/browser changes.

## Observed text forms (MH28-02)

The existing freezeObservedRead069/executeObservedRead069 now support complete
observed text-only multipart/form-data and application/x-www-form-urlencoded POSTs
alongside JSON-object POST/GET/HEAD. Order, duplicate names, raw field bytes/text,
original Content-Type and multipart boundary are kept. The saved complete supplied
event/request/template stays unchanged. Browser-forbidden manual replay headers
are omitted only from the new fetch, with names reported; originals remain.

Existing `allowedVariablePaths` and `patch.path` accept:
- `form:N`: replace exactly one existing text field (string only).
- `form-json:N:/variables/id`: replace an existing scalar inside the JSON string
  held by that field. N is the absolute zero-based occurrence in observed order,
  including duplicate names. It is not a map keyed by field name.

Only explicitly allowlisted existing locations can change. Unpatched fields keep
their original representation. Patching a JSON string reserializes that selected
field; urlencoded replacement is encoded, multipart replacement cannot collide
with the original boundary. Binary/file parts, incomplete or ambiguous bodies,
unsupported headers/charsets and inconsistent captured body entries are rejected
before the chosen request. No token/signature creation, guessed IDs/queries or
automatic POST replay is added. A complete captured browser text body is not proof
of original wire bytes or server read semantics. Existing same-origin/main-frame,
context/age/hash/journal and selected response-budget limits still apply. Raw/full
routes remain for unsupported forms. See research/peer070-20261115/FORMS.md.

## Closure and response-observer recovery (MH28-03/04)

`closeOwned(tabId,{verifyAbsent:true})`, CLI `close TAB_ID --verify-absent`, or MCP
`closeOwned` with `verifyAbsent:true` checks the original creation before forgetting
its lease. Close request accepted and verification are separate; `closed:true`
retains its historical accepted-command meaning. Verification is `absent-observed`,
`present` or `unknown`, not a guarantee beyond the provider-visible browser inventory.
The comparison is for the recorded exact ID, internally; other tab metadata is not
returned. It cannot independently verify other profiles, inaccessible tabs, OS
processes or physical windows. No second remove is issued for a duplicate accepted
close or pending/unknown attempt.

`verifyOwnedTabClosure070({creationId})` is an explicitly attached-session global
read of the same connection's recorded accepted/uncertain removal; it needs no
closed-target lease and accepts no arbitrary tab ID. It is not available after the
connection/creation record is lost. A post-close lease-persistence error retains a
small close receipt and original creation ID; inspect before another action.
Traditional claimed-owned tabs without a creation record retain their old close
route; verified closure requires an original creation record and rejects before
removing otherwise. Welcome closure remains scheduled on detach; no infinite
verification-session chain is introduced.

Use `closureDecision.nativeClosed` (true, false or null for unknown).
A closed provider Page alone cannot prove native closure. `requiresReview`
can remain true for a helper even if the original tab is gone.
[Review the original identities](CONNECTION077.md#when-a-page-disappears-before-cleanup)
without replaying the close.

`readResponses` preserves actual unavailable reason and adds small non-executing
recovery hints. Conditional resume-work recipe steps inspect an existing file or
live response handle, and open a fresh current-document observer only when chosen.
They never re-click, repeat the old request or claim recovery of missing history.

## Response meaning, sparse shape and compact reuse (MH28-05–09)

Existing `executeObservedRead069` assessments accept up to 20 uniquely labelled
`checks:[{label:'source',path:'/source/id',equals:'expected'}]`. Results distinguish
match/mismatch/missing/unavailable independently of HTTP, JSON/GraphQL, identity,
section, continuity and serverEffect. Use source/echo/known-item checks appropriate
to the actual response contract; matching echo or empty HTTP200 does not prove
correct source or absence. Positive controls are separately chosen requests,
never hidden retries. Complete acquired bytes remain in the original artifact.

Existing richAppSnapshot model serialization adds array indexCoverage for its
bounded inspected prefix: sampled slots, own indices, holes, and exact total own
indices only when the complete reported length was sampled. Sparse length is not
entity count. No full sparse-array serialization or unbounded key scan is added.
Values, existing items/length fields, source scope and truncation remain available.
A prior JSON cannot recover holes already serialized as null; getters/proxies and
mutable app models are not an atomic snapshot of server truth. Placeholder meaning
and entity/section/attachment relationships remain source-adapter work, not a
universal numeric-ID filter or genealogy correction.

Three existing field tools were actually tried on tiny saved samples: local JSON
inspection, native-ID coverage and one image's streamed hash/metadata. They met
those narrow needs. The route sample lacked per-object observations, so only an
empty-input contract call was made; no real route conclusion was fabricated.
See research/peer070-20261115/ADOPTION.md and ADOPTION.json (local only). This does
not prove replacement of entire custom builders or measured token/runtime savings.

On a material work-phase change or repeated helper need, consider the closest
existing contract and a small comparison when uncertain. Custom scripts remain
legitimate; their use alone does not demonstrate a missing feature. No full
catalogue scan per action, compulsory log or blanket ban is intended. Compact
operation-specific receipts link existing artifact/query/detail paths; repeated
long generic guidance and a second universal envelope/storage system are avoided.
Literal fields, original values, source context, citations and interpretations
remain distinct. Decoded notes remain untrusted data, not agent instructions.

## Verification

AUDIT070_VERIFICATION.json (local archive material) records actual synthetic/SDK/extension scope, failed
attempts and remaining limits. A declaration or report pin is not live qualification.
Existing MCP processes keep loaded modules; new processes load the new version.
