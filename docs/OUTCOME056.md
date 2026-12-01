# Observe a form outcome

`observeFormOutcome(tabId, {selectors, prior, timeoutMs, pollMs})` is a read-only wrapper around `waitForState`. Supply CSS selectors that mean the current application's visible challenge, login, error, form, result candidate and/or loading marker. A selector expresses a caller hypothesis; a generic form or page title is not independent proof of the outcome. The existing Playwright selector coverage and observation are returned. Missing or incomplete observations, conflicting markers including form plus result, and read failures return `unknown`. A single blocker such as validation may coexist with a form. Loading may end in a timeout; subsequent observation is a separate caller decision.

If final source verification arrives at or after the observation deadline,
the outcome remains `unknown` with reason `observation-after-deadline`. The
wait receipt carries the late observation separately.
An attempted read counts even if it fails. If a prior sample established
a different source, the recovery error still retains that observation.

```js
const result = await browser.observeFormOutcome(tabId, {
  selectors: {challenge: '#challenge', form: '#editor', result: '#receipt', error: '#validation', loading: '#busy'},
  prior: {operationId: 'submit-1', dispatch: 'completed', document: oldDocument},
  timeoutMs: 10000
});
// result.state may be challenge, form-returned, validation-or-error,
// result-candidate, loading, or unknown; prior is caller-supplied metadata.
```

`result-candidate` is not `application verified`: independently inspect the intended result and, where applicable, use the existing `verifyText` on the appropriate representation. Its text match is evidence about that representation, not server persistence. `form-returned` does not prove a previous submission failed. No selection triggers another submission, CAPTCHA action, or reconciliation. The journal remains unchanged.

If the first `waitForState` detects a source change, this wrapper makes at most one fresh read of the same still-claimed tab and returns the original drift observation separately. It does not reconcile an old document's operation against the new one. A further change or failed read is unknown. Existing `createHandoff`/`resumeHandoff` and task capsules can carry the user's explicit non-sensitive context; resume by observing the actual page again. For a popup, use the existing `armPopups`, `popupStatus` and `claimPopup` flow, then observe the claimed popup separately. No popup is inferred or claimed by this method.

These selectors do not establish exhaustive coverage, hidden frames, causation, delivery, durability or server truth. Caller metadata is not revalidated. Synthetic tests and Windows existing Chrome fixtures passed; the Chrome fixture exercised challenge, form return, validation, conflicting markers, one explicit submit and fresh observation after navigation. These do not qualify live website submission or other platforms. See AUDIT056_VERIFICATION.json (local project material).
