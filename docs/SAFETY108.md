# Passive page safety and capture diagnostics

## What to inspect

- **Static declarations.** `inspectPageSafety` observes a selected main
  document scope. It reports executable URL schemes, inline frame documents
  and active media declarations, insecure targets, cross-origin form targets
  and bases, frame sandbox attributes, declared downloads, automatic refresh
  and cross-origin script metadata. It returns counts, bounded traversal
  positions and distinguishes HTTP destinations on forms and on submitting
  controls with `formaction`, including image submitters.
  It reports a stop reason and separate scope limits. Common site integrations
  can have these markers. Execution, exploitation and intent remain unverified.
- **Policy evidence.** With a supported provider and an explicitly armed
  diagnostic observer, `readDiagnostics` returns policy feedback for the
  returned event slice. It separates enforced CSP reporting from report-only
  CSP, mixed-content upgrades from blocking, and browser-reported network
  block reasons from general failures. Raw diagnostic detail remains
  available on the existing full path.
- **Copied, printed and captured representations.** `inspectCaptureConstraints`
  separates target and ancestor selectors, inline event declarations,
  user-select styles, media metadata and display-sharing policy. A rule
  mentioning print requires evaluation of conditions, cascade and rendering
  before inferring an effect. `display-capture` describes page access to
  `getDisplayMedia`. Browser or operating system capture restrictions and
  protected media need their own evidence. A simulated clipboard event
  does not establish the behavior of an actual system clipboard action.
- **AI-facing content.** `readPage`, `readFrame050` and acquired ARIA/DOM
  snapshots mark their text as page-derived data with no authority. The first 8192 UTF-16 units are
  checked for selected instruction-like phrases and Unicode bidirectional
  formatting. A compact snapshot reports the sample from the acquired source
  before item projection. The original text stays available on the full path.
  A cue can occur in
  legitimate material, and absence of a cue says nothing about arbitrary
  instructions, images, encoded content or unscanned text.

## Interpreting access friction

A rendered page can be incomplete because of ordinary hydration, hidden
dialog layers, virtualized data, explicit verification, rate limiting, locale,
network policy or environment conditions. Start with `observeContent` when
readiness is uncertain. Use `inspectPageMechanics` for visibility and hit
testing, [DOM naming diagnostics](DOM_HARDENING057.md) for ambiguous
labels, target associations and name collisions,
and `inspectEventInterference` for supported listener registration evidence.
These observations preserve the original authorization and page state.

Browser observations use a current claim and URL/document checks. If the
source changes, the affected result is withheld and the error carries a
recovery cue. Renderer budgets are cooperative. They bound the loops and
reported output, while a browser-internal style operation or a stalled
renderer can still need the existing outer transport deadline. A limit,
opaque frame, inaccessible CSSOM or unavailable event provider can leave
the evidence incomplete.

## Research sources

- [CSS user selection](https://www.w3.org/TR/css-ui-4/#content-selection)
  · [Clipboard events](https://www.w3.org/TR/clipboard-apis/)
  · [Printing media](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Printing)
- [HTML navigation declarations](https://html.spec.whatwg.org/dev/browsing-the-web.html)
  · [HTML embeds and sandbox](https://html.spec.whatwg.org/dev/iframe-embed-object.html)
- [Chrome audit events](https://chromedevtools.github.io/devtools-protocol/tot/Audits/)
  · [Screen Capture](https://www.w3.org/TR/screen-capture/)
- [OWASP prompt injection prevention](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)
  · [Playwright hydration and navigation](https://playwright.dev/docs/navigations#hydration)
  · [W3C clipboard implementation discussion](https://github.com/w3c/clipboard-apis/blob/main/explainer.adoc)
