# Merged reader and interaction corrections (082)

This release incorporates the reader/interaction portions of the
three independent 0.4.40 reviews. Source reports remain the historical evidence:
`plugin-auditor/audits/devaiaye-0.4.40-independent-20261117/REPORT.md` (A03, A05,
A09), `audits/devaiaye-0440-20261117/REPORT.md` (An F2 and pointer proposal), and
the WoT project's `analysis/devaiaye-audit-20261117-v0440-full/REPORT.md` (F3/F4).
The checks recorded below are local Node contracts and synthetic DOM/application
fixtures. They do not establish Chrome rendering or a real site's success.

## DOM and section reading

- Semantic strings, selected option values/labels, form summary fields and section
  discovery strings keep valid supplementary Unicode together when applying the
  existing UTF-16 limit. A 31-character ASCII prefix plus emoji under a 32-unit cap
  now returns the 31-character prefix. A 33-unit cap includes the emoji. Bounded
  content names follow the same rule without reading an entire large text node.
- Visual reads use computed rendering, visibility and the existing bounded layout
  checks. The `hidden` attribute is not an unconditional veto when CSS overrides
  its rendering. `aria-hidden` and `inert` do not themselves establish visual hiding.
  Approximate accessible content names continue to exclude `aria-hidden` content.
  Ancestor `display:none`, content visibility, closed details, `display:contents`,
  open shadow ancestry, and visible-text slots retain their respective handling.
  `readPage` inspects selected-root ancestors and uses text range rectangles where
  available; it still traverses only the selected light DOM, as its coverage states.
- Preflight descends open shadow roots during center hit testing. A shadow host
  with unavailable nested hit testing gives `centerHit:null`, an explicit
  `unknown-retargeted` diagnostic, and no asserted overlay. Closed roots remain
  outside coverage. The optional initial pointer hit uses this same helper with a
  Playwright locator, so open-shadow CSS selection is supported.
- `readSections.maxRows` is a **per-section ceiling**. Each recipe receives
  `min(recipe.maxRows ?? 50, topLevel.maxRows ?? 500)`. Character, byte, visit and
  time budgets remain shared through `readBatch`. Every section exposes its
  effective `maxRows`, and coverage explains the distinction. Thus top-level
  `maxRows:1` applies even when an individual recipe requests seven rows.
- Missing/ambiguous semantic scopes use an exact serialized error sentinel and
  return `SEMANTIC_SCOPE`, the match count, a bounded scope diagnostic, and known
  `dispatch:'not-attempted'` / `effectUnknown:false`. This handles the known
  read rejection without reclassifying true transport failures.
- `map053` preserves its existing nonzero-box / own-display / own-visibility
  selection behavior, including opacity-zero elements. Per-field source and
  state coverage now state that exact criterion, that opacity is not a filter,
  and that occlusion and rendered/readable pixels are not established.

## Rich application projection

Every snapshot adapter now supports the same explicit absolute `fields` projection,
including map, scene, Cytoscape and Plotly. Fields are serialized first under the
same global node/string budget; selected fields can therefore remain useful when
the larger adapter projection exhausts its budget. A truncated sample remains
`partial` to `waitRichAppState`; field truth cannot turn incomplete serialization
into readiness. A missing field projection returns `field-projection-unavailable`
instead of an accidental property-access TypeError.

Scene children and Cytoscape elements expose source counts, projected counts and
prefix truncation consistently. An adapter's source cardinality is app-reported,
not server completeness. Prefix omissions also set global serialization truncation.
Cytoscape rows pass through the serializer once, including metadata and data;
previously serializing data and then serializing the enclosing rows could spend the
budget twice and obscure the original projection. Existing frame/version continuity
checks remain in force. Artifact confirmations use these same serialization and
source metadata through the existing export path.

## Action diagnostics and bounded pointer execution

A rejected `actOn` preflight attaches `dispatch:'not-attempted'`,
`effectUnknown:false`, and the original preflight diagnosis. It does not create an
effect/journal entry. This differs from a command attempted with an unknown result.

`pointerGesture` accepts these additional options:

| Option | Contract |
| --- | --- |
| `planOnly:true` | Returns arithmetic dispatch counts without page evaluation, pointer dispatch or an effect entry. |
| `executionTimeoutMs` | Integer 1..120000, default 10000; deadline from entry into the generated host callback. |

The plan estimates `move = 1 + (points.length - 1) * steps`, with one down/up pair
for click or drag. It exposes no invented dispatch latency estimate. Each actual
interpolated move is now a separate native `mouse.move(...,{steps:1})`, with
deadline and document/viewport checks between commands. Requested duration is
distributed over these interpolated intervals. Paths remain finite under the existing 128-point and 1000-step-per-segment bounds.
The inherited fixed 1000-interpolation rejection was removed: plans above 1000
native moves carry a `HIGH_OVERHEAD` warning and emit it to the Node warning
channel before dispatch; they require no additional approval. The explicit deadline
still stops further commands between native moves. The effect transport receives
`timeoutMs:executionTimeoutMs+5000` to leave a release/receipt margin.

The deadline prevents further scheduled input after the current command returns;
it cannot cancel an in-flight Playwright call. A held button receives a best-effort
release in `finally`, even after the deadline. Release itself may finish later or
remain unknown. Successful receipts and recognized callback errors include
`pointerProgress` with attempted/completed move/down/up counts, stop reason,
elapsed milliseconds, execution timeout and release status. Errors carry a bounded
encoded progress marker across the existing effect transport, which the method
removes and projects as structured metadata. Transport failure before that receipt
remains unknown and must not trigger automatic replay. This is host-side bounded
execution; it does not claim a page job can invoke Playwright mouse input.

## Verification

On 2026-11-17, Windows local Node 26.13.1 ran 117/117 passing tests:

```text
node --test tests/merged082-readers.test.mjs tests/semantics052.test.mjs tests/dom-hardening057.test.mjs tests/forms058.test.mjs tests/reading056.test.mjs tests/browser-workflow.test.mjs tests/audit021-workflow.test.mjs tests/workflow0437.test.mjs tests/repairs075-workflow.test.mjs tests/rich-apps.test.mjs tests/peer065-rich-model.test.mjs tests/text056.test.mjs tests/audit063-interaction.test.mjs tests/selection057.test.mjs tests/identity061.test.mjs
```

The new suite contains 16 focused synthetic contracts, including independently
serialized functions in isolated VM contexts, all rich adapter field projections,
bounded source prefix coverage, no-dispatch preflight diagnostics, a deterministic
clock deadline between actual interpolation steps, and unknown release handling.
The existing pointer fixture was updated to expect the native intermediate move
at `[2,3]` for an endpoint path `[1,2]` to `[3,4]` with two steps, and to
expect an overhead warning in a large-path plan instead of a fixed cap rejection.
The text suite also explicitly selects host hash authority while page crypto is
available and verifies that it is never called, transferred normalized text is
hashed on the host, and the result preserves the page-acquisition trust limit.

An adapted run against the separate 0.4.40 sources reproduced the lone high
surrogate, CSS hidden-override false negative, selected-root ancestor omission,
display-contents false negative, ignored section row ceiling, missing common rich
fields, missing cap metadata and missing nondispatch/release metadata. Plan/deadline
options are absent in 0.4.40. The new shadow helper is also absent there; that
absence alone is not a live reproduction of A09. The independent report's live
evidence remains the old-version evidence for A09. No browser, VM, global config,
publication or deployment was used by this implementation task. Cross-platform
behavior is designed around portable Node/DOM/Playwright APIs; this run tested
Windows only.

Overall merged release qualification is recorded separately in AUDIT082_VERIFICATION.json; the component checks above retain their own stated scope.
