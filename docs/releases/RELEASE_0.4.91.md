# DevAiAye 0.4.91

- Scoped tab inventory, form audit metadata, access labels, readiness refresh
  hints and HTML source previews preserve whole Unicode code points within their
  UTF-16 limits. The result exposes incomplete fields and distinguishes an exact
  label boundary from an observed truncation or an unverified end.
- Private Playwright script transport distinguishes temporary-file preparation
  and failure to start Node from missing confirmation after start. A navigation
  rejected before dispatch keeps its owned tab and reports its actual phase.
- Live media collection exposes root manifest observations, refresh attempts,
  and stop reasons. Scoped provider fallbacks list the evidence they preserve
  and omit. The artifact guide shows the CLI and MCP entry points.
- Portability CI includes the minimum supported Node.js version on Linux and
  verifies the packaged CLI there.

See [repository checks](../REPOSITORY_CHECKS.md) for test scope.
