# DevAiAye 0.5.6

MCP now preserves the observed child frame count and the structured
`frameSummary` next step when the requested page scope is missing.
The result distinguishes a default frameset from a missing explicit selector.
Use the returned options to request a frame inventory and then pass the
selected frame reference to `readFrame050`.

This patch carries forward the workflow, text, diagnostics and installation
changes from [0.5.5](RELEASE_0.5.5.md).
