# DevAiAye 0.5.8

- Inspect bounded, potentially relevant page declarations with
  `inspectPageSafety`. Use the `page-safety` recipe to choose related
  diagnostics for the current goal.
- Expose ancestor print rules, inline capture-related event declarations,
  selection styles and coverage in `inspectCaptureConstraints`.
- Report CSP disposition, mixed-content decisions and other recognized
  policy signals in compact and full diagnostics.
- Label acquired prose as untrusted page content and preserve bounded
  instruction-like and Unicode formatting cues in the read result.
- Verify the claimed document around passive observations and withhold
  results when the active source changes.

See the [page safety guide](../SAFETY108.md) for evidence, limits and examples.
