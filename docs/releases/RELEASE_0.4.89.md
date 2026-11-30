# DevAiAye 0.4.89

- Direct, developer and timed reads share the same input contract. Use
  `selector` to scope `readPage`. An unrelated field is rejected before
  acquisition can fall back to the whole document.
- Trace start checks provider support before reserving a recording. A confirmed
  refusal removes only its own reservation. An uncertain dispatch retains the
  recovery record. The catalogue identifies scoped providers that lack the
  legacy connection page used by action tracing.
- Evidence writes and trace exports return physical paths when the selected
  output directory is an alias. Their readers can use those returned paths
  directly, and existing files stay protected by exclusive creation.
- The local trace viewer validates ZIP structure and measures decoded bytes
  before it opens the listener. Trace export copies the completed ZIP in chunks
  and reports whether temporary files were retained or removed.
- Capture receipts identify when the output budget takes effect. Full MHTML and
  DOM acquisition can consume browser resources before the limit is checked.
- MCP setup and diagnostics describe the trust boundary of the local stdio
  process and its session names.

See [repository checks](../REPOSITORY_CHECKS.md) for Windows verification and
[trace workflows](../PARITY045_WORKFLOWS.md#implemented-scope) for archive budgets
and recovery.
