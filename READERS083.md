# Selected assertions and honest DOM summaries

`waitForState`, `actOn`, `scrollPage` and pointer postconditions collect a selected
element's visible text, attribute and value in one synchronous callback. A strict
Playwright locator resolves the unique current element for that callback. Each
poll resolves again, allowing ordinary framework replacements without keeping an
old element handle. A preliminary count preserves global count assertions,
including hidden matches; it does not substitute for strict selected resolution.

The callback checks connection, owner document, URL and document identity around
the sample. Source changes and failed or bounded observations remain unknown,
including transition baselines. Text keeps the bounded open-shadow/slot policy
and CSS/layout checks from the existing visible-text reader. This is selected DOM
evidence; it does not prove server state, causality, actual paint, occlusion,
accessibility completeness or an atomic snapshot across multiple selectors.

`actOn` and `scrollPage` check the provider callback's monotonic deadline before
each postcondition read and when it returns. A sample returned at or after the
deadline reports `observation-after-deadline`. A deadline that expires before any
sample reports `observation-deadline`.

A returned command receipt without verified application state reports
`ACTION_POSTCONDITION_NOT_OBSERVED` at `stage: "application-verification"`.
An observed final condition with an unknown transition baseline reports
`ACTION_TRANSITION_BASELINE_UNKNOWN`. Both retain `dispatch: "completed"` and
`effectUnknown: false` for the command. The journal stores `command-completed`
with `applicationVerification` and `postconditionCheck`. The same operation ID
still prevents replay. Revalidate the original claim and use a read-only check
for current application state. A transport failure before receiving a usable
completion receipt leaves the dispatch outcome uncertain.

`virtualViewSummary` defaults to `visibility: "dom"`. Its rows describe DOM
presence, including hidden rows, and carry `visibility: "not-evaluated"`. This
mode performs no CSS/layout visibility probes. Optional `visibility: "css-visible"`
applies a CSS/layout approximation, counts `domMatchedRows`, `excludedRows` and
`unknownVisibilityRows`, and keeps unknown rows with an explicit label. For
example, a `display:contents` row has no own box and stays unknown. Ancestor
`display:none`, hidden content and closed details are considered. The filter does
not establish viewport intersection, opacity, occlusion, accessibility or actual
paint. `visibilityCountsComplete` describes the bounded traversal, never the
whole dataset. ARIA row/column declarations remain declarations.

`readPage({visualContentHint:true})` optionally counts canvas, SVG, video, embed
and object elements encountered by its existing bounded selected traversal.
The hint is returned under `coverage.visualContentHint`.
Excluded subtrees stay excluded, no additional traversal or heavy diagnostic is
performed, and coverage marks an interrupted traversal incomplete. Counts concern
element presence under the requested visibility policy. They do not establish
loaded media, visible pixels, text poverty or the right application adapter.
The result points to `captureVisual`, `visualSourceBundle079` and an explicitly
selected `applicationState` adapter when useful. There is no mandatory planner,
automatic screenshot or automatic model probe.

The candidate's portable Node regression file is
`tests/merged083-readers.test.mjs`; it requires only this release. Historical
baseline comparisons live separately under the owning audit's `readers` evidence
directory. Offline tests use controlled DOM/transport substitutes, not Chrome.
Windows execution is recorded there; Linux/macOS and live-browser verification
are not established by those tests.
