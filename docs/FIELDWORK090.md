# Source fieldwork

Use `catalog --recipe understand-control` when text or accessibility names alone leave controls ambiguous. `controlCandidates` with `detail: "evidence"` surveys a bounded region. Results include label provenance, nearby row or panel context, visual traces and observed geometry. Use the reported frame and `selectorPath` to read a candidate again. Treat an icon without a matching label, context or observed effect as a candidate. See control evidence (local project material) for coverage and limits.

Check `ambiguity` before choosing a control. `duplicate-label-reference`
indicates a non-unique target for a label. `different-name-hints` flags
competing clues, and `label-incomplete` flags limited evidence. Compare
`alternateText` and `visualEvidence.hints` with the enclosing row, its
heading and the intended effect. An image description, SVG title or icon
class alone cannot establish the action. For fields, inspect `state.readOnly`
and `state.ariaReadOnly` separately. Confirm the application accepted the
change. A watch on a form can report `root_detached` even if another form
now has the same ID. Reacquire the new root and preserve the gap.

`actOn` checks effective visibility and enabled state and binds a single
node inside the action, including across its baseline read. It refuses a
detected replacement or a newly hidden target before dispatch. Refresh
the target after a rerender. Checks cannot freeze a live application.
Inspect `dispatch` and the resulting state before deciding what remains.
Use `check` to set a checkbox. To clear it, use `uncheck` in `fillForm`
or `routineAction` and verify the resulting application state separately.

When an action should open a specific record, give `actOn` a specific postcondition and choose `transition` to require a change. For example, a selected result might expose the text `Record 2071` in `#record-detail`. A short deadline can expire before the detail appears. Use `catalog --recipe same-tab-recheck`, keep the original tab claim and check that exact condition with `waitForState`. Use `expectedURL` when translating a URL postcondition. If the condition already held at baseline, observing it again establishes only its current state. The result reports dispatch, baseline and observation separately. Choose the navigation approach by provider, as described below.

Set `postconditionTimeoutMs` when you want a separate polling budget after the action. For example, `timeoutMs: 8000, postconditionTimeoutMs: 500` preserves time for Playwright to dispatch, followed by a short application check. If omitted, the existing timing is used. An in-flight check is subject to the transport deadline.

For failed reads, compact diagnostics identify the known failure stage and layer, uncertainty about the current document, and the next useful read. A screenshot can lose its source during capture. Its failure reports observed URL, document or viewport changes where distinguishable. Recheck current coordinates before reusing a clip. Transport loss can leave the underlying cause unknown.

Inspect the exact method in the catalogue when choosing selectors. Playwright locator methods and bounded DOM readers have separate contracts. The latter retain a short explanation for an unsupported `:has()` selector. A practical alternative is to identify a stable root with a supported locator, then use a bounded CSS read of a supported subtree. The `bounded-table-reading` recipe combines source filtering, `semanticOptions`, paging and local filtering as needed. A selected maximum or a partial page does not establish completeness.

For file exports, `assetEvidence` separates complete transfer, content checks, a stored prefix and resume eligibility. Use asset export and verification (local project material) for MIME validation, compact output, receipts and chunk observations.
On a scoped Page relay, select an ordinary `open` milestone and use
`pageReadiness` on the resulting claim. Legacy `openProgressive` uses native
`tabs.update` and can arm observation before navigation. A `commit`
milestone alone cannot recover pre-navigation observations.

Use `navigationStatus072` with a `goalSelector` to independently sample the
requested control or document, even when the navigation reports HTTP 200.
For a frameset, inventory read targets with `frameSummary` and read the
selected frame with `readFrame050`. For virtual lists, use
`findScrollContainers078`, select the intended container, then pass a trusted
row selector and key attribute as `rowWitness` to `scrollPage`. Keep offset
changes, observed keys and complete dataset export as distinct evidence.

For a structured grid read via `readPage` with `gridStructure:true`, check
`coverage.representations.grid` separately from DOM coverage. The grid's
`activeItems` identify the observed owner or declared relationship. Use
`visitedRows` for rows inspected and `observedRows` for visited rows retained.
Selecting a cell or its descendant can add a row marked `contextOnly` to
identify the returned cell. Its text comes from the selection. A sub-scope
inside the cell is marked `textScope:"selected-subtree"`. When using
independent budgets a limit on control attributes can leave the grid complete.
The grid reports its own cell-text and item limits separately.

