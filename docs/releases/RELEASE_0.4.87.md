# DevAiAye 0.4.87

- Tab-scoped event and response watchers now belong to the claim that opened
  them. Re-arm after a claim change or when resuming a pre-upgrade handle.
  Recovery receipts retain the exact claim-bound observer identity.
- Media inspection and derivation share one elapsed-time budget across
  hashing and native tool phases. Derivation stages a single file and
  publishes it exclusively after its size and source checks pass.
- The Playwright Trace Viewer serves one selected local ZIP on a loopback URL
  owned by the invoking process. Open the returned URL in your browser.
  Close its MCP or library viewer explicitly, or let its lifetime expire.
- Automatic action-failure diagnostics show an HTTP(S) origin and a bounded
  preflight summary. Explicit preflight still returns its richer evidence.
- Site audit text and title prefixes and source-map previews preserve whole
  Unicode code points. Compact reads distinguish omitted text and scan
  exhaustion from an exact fit followed by excluded or empty nodes.

See the [repository checks](../REPOSITORY_CHECKS.md) and the relevant
[operations](../../CATALOG.md) for supported settings and qualification.
