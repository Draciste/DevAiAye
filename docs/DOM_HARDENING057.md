# DOM naming, references and target diagnostics

Use the **ambiguous-elements** catalogue recipe to compare three kinds of evidence.

- **Current locator.** Use preflight to get the match count and bounded
  candidate descriptions. Repeated labels such as Save can be valid.
  The candidate's `domTree` distinguishes the document from a shadow root.
  Independently confirm the parent, row, dialog or other stable context
  before selecting a candidate. Counts apply to the current snapshot.
  A provider check that fails leaves enabled state unknown and the action
  gate cannot use it to authorize an action.
- **DOM declarations.** Call inspectDOMHazards for the main light DOM, or
  pass shadowHost with CSS identifying one main-document host to inspect
  its open shadow tree separately. Use `shadowPath` with one to four CSS
  selectors to select nested open roots. Each step must identify one host
  in the preceding tree. Choose either `shadowHost` or `shadowPath`.
  Each selector supports 512 Unicode code points. Each tree indexes exact ID strings.
  Findings cover duplicate IDs, HTML IDs with empty values or ASCII
  whitespace, native label.control status, named form-prototype collisions,
  and sampled declarations for labels, form owners, datalists, table headers,
  popup controls and ARIA references. Reused native form names can be
  legitimate, including radio groups. Missing, duplicate and wrong-type
  targets are separate findings. Table headers are checked against the
  owner table, popover targets against their declaration, and labels against
  native `label.control`. Form collisions use current form ownership and
  listed members. Legacy images use ancestor evidence. The scan leaves
  the form's historical named-property map untouched. It reports the basis
  and does not infer a past association. Reflected ARIA, popover and command
  targets are counted separately from empty attribute declarations.
  ARIA ownership checks include self-ownership
  and multiple observed owners.
- **Accessible representation.** Use the typed `observeAria` call with a unique
  selector for a compact snapshot. Use `observeRetained082` with `source: "aria"`
  when the acquired original is needed and release its handle when done. DOM
  hints can contain hidden labels or omit labels assembled through
  descendants, CSS, reflected element properties or ElementInternals.
  Semantic lookup carries `nameEvidence` with the source, relationship state
  and whether it used referenced text or a local fallback. A broken reference
  can coexist with a usable local name or the usable portion of a reference.
  Ambiguous or unobservable relationships can still leave the name unassigned.
  Exact-name routine lookup counts uncertainty among eligible candidates and
  labels approximate matches and misses. Use the suggested native observation
  when the browser-derived name matters.
  Use the accessibility snapshot and a current locator before acting on a name.

The census is read-only and excludes field values. Default limits are 5,000
elements, 50 sample rows per finding family, 128 UTF-16 units for legacy
identifier excerpts and a 250 ms cooperative renderer budget. It also caps
reference tokens, retained string units and short label samples. Check
coverage for time, node, source and output limits. Evidence of duplicates
among visited nodes remains valid when later nodes were omitted. Negative
evidence or a unique target needs a complete index for that length in the relevant
tree. An over-limit identifier cannot match a reference within the limit.
Child frames and other trees remain separate. Only explicitly selected open
shadow trees are available here. The census does not assert runtime impact,
intent, script execution or general accessibility conformance.

Unicode cues include selected bidirectional or invisible formatting
characters and compatibility equivalence under NFKC. They are hints for
review and can occur in legitimate scripts and translations. Exact matching
uses the original identifiers. The implementation uses no confusable
skeleton, font-dependent equivalence or automatic normalized substitution.
Label groups compare sampled aria-label or shallow DOM text, not the
computed accessible name. Escape-style previews are for diagnosis only.

These are supported by the [HTML ID contract](https://html.spec.whatwg.org/multipage/dom.html#the-id-attribute),
[native label algorithm](https://html.spec.whatwg.org/multipage/forms.html#the-label-element),
[form association](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#association-of-controls-and-forms),
[WAI-ARIA 1.2, section 8.6.1 on ID reference errors](https://www.w3.org/TR/wai-aria-1.2/#mapping_additional_relations_error_processing),
[accessible name computation](https://www.w3.org/TR/accname-1.2/),
[Unicode normalization](https://www.unicode.org/reports/tr15/) and
[Unicode security mechanisms](https://www.unicode.org/reports/tr39/).
For real locator failure reports, see the [Playwright locator discussion](https://github.com/microsoft/playwright/issues/42790)
and [axe-core duplicate ID discussion](https://github.com/dequelabs/axe-core/issues/2291).
The [Playwright locator contract](https://playwright.dev/docs/locators#strictness)
explains why uniqueness checks precede selection.

A form's associated controls can live outside its subtree, and historical
named associations can persist. The shared DOM helpers use standard
prototype access for the relationships and descriptions above. That preserves
access when HTML named properties shadow methods. Page scripts can modify
main-world prototypes and browser operations can hit their transport deadline.
Named-property collisions alone do not establish an application security issue.
[HTML named form access](https://html.spec.whatwg.org/multipage/forms.html#dom-form-nameditem)
· [OWASP DOM clobbering prevention](https://cheatsheetseries.owasp.org/cheatsheets/DOM_Clobbering_Prevention_Cheat_Sheet.html)
