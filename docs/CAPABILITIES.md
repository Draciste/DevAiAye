# Existing Chrome: current capabilities and historical qualification

Current release and scoped qualification: RELEASE.json. Actual operation discovery:
CATALOG.md. See [connection setup](CONNECTION077.md) for admission,
[navigation receipts](NAVIGATION072.md) for dispatch and recovery feedback,
and [access workflows](ACCESS_WORKFLOWS.md) for available routes. The receipts
below record particular earlier runs, not the current complete feature inventory
or universal Chrome/CDP certification.

Use the [README capability overview](../README.md#devaiaye-capabilities)
to choose a workflow. For an exact operation, query the
[catalogue](../CATALOG.md) with the active provider. Use the
[scoped connection guide](EXTENSION092.md#available-methods) to decide whether
the current Page relay or a separately authorized native connection is needed.

## Earlier CLI/MCP qualification (2026-11-07)

The local archive retains UNIFIED_VERIFICATION.json and
DOCUMENTED_API_VERIFICATION.json as historical inspection evidence.

Results/regressions: EXTENDED_REPORT.md (local project material).
Commands/boundaries: ADVANCED_WORKFLOWS.md (local project material).
Dependency findings: COMPONENT_CURRENCY.md (local project material); functional
qualification is separate from dependency scanning. The original acceptance set
was derived from specific evidence in the local archive.

Live CLI passed targeted snapshots/find/locators, batching, console/network,
exact route mock/restore, highlights, coordinates, PDF, action recording/replay,
explicit trace ZIP and video after matched FFmpeg installation. Use selectively;
capture/intervention are opt-in, not permanent defaults.

Separate native MCP passed navigation/evaluation, coordinate click, PDF and cleanup.
`--caps=devtools,pdf,vision` exposes45 vs25 baseline tools; catalogue presence does
not certify all45. Keep disabled global template off unless its interface is useful.

Native trace convenience links are unreliable; explicit ZIP export was qualified.
Presentation overlays delay actions; captures can cover all session tabs, including
Welcome. Partial output/batching must retain necessary context and decisions.

At that qualification, background attach was absent from the tested client;
upstream initial background connection required Chrome158.0.8127.2+, while the
tested157.0.8103.39 was not upgraded. This snapshot does not establish current
background-connection support. Background/silent connection is distinct from
AI-triggered on-demand launch or reuse of a running browser. Restricted
browser/foreign-extension pages and missing full-CDP domains
remain; retain existing direct DevTools when its supported capabilities fit.
