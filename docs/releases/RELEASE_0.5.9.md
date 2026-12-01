# DevAiAye 0.5.9

- Inspect malformed and duplicate IDs, native label bindings, form ownership,
  ARIA references and Unicode naming cues with `inspectDOMHazards`.
- Use the `ambiguous-elements` catalogue recipe to compare naming declarations,
  a live locator and the accessible representation. Inspect an explicitly
  selected open shadow tree separately from its document.
- Preserve uncertainty in exact-name discovery and preflight instead of
  assigning the first element found behind an ambiguous declared reference.
- Preserve passive candidate details when the provider cannot check enabled
  state. Action admission still requires a positively confirmed state.

See the [DOM naming guide](../DOM_HARDENING057.md) for scope and examples.
