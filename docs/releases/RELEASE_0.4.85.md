# DevAiAye 0.4.85

This release combines security hardening, more accurate browser and media
observations, and checkpoint and result-delivery repairs.

## Browser and local processing

- Effect dispatch and journal reconciliation use provider-owned document
  evidence. When that evidence is unavailable, DevAiAye reports that it
  cannot authorize the operation on the intended document.
- Resource acquisition applies destination policy before connecting or
  following a redirect. Browser acquisition keeps caller-supplied
  credentials out of page code, and same-origin resource export stops at
  redirects. Use the [acquisition guide](../ACCESS_WORKFLOWS.md) to select a route.
- Optional native media processing accepts directly opened files through a
  restricted input path. Use FFmpeg and FFprobe builds with the required
  descriptor and format controls. Schema validation with a caller-provided
  schema runs in a bounded worker. Direct JS callers of
  `validateExtracted` should await its result.

## Evidence, workflows, and media

- Browser pagination checks the rendered cursor before accepting a changed
  page. Map values are bound to the route sampled with the observation.
  Download observers only record confirmed closure after the provider replies.
- Workflow inspection accepts the same step IDs as execution. It can wait
  through resumable states, and evidence export can require a selected
  checkpoint revision. Retained MCP reads adapt to the inline byte budget
  without creating another retained handle.
- HLS and DASH collection check request options before transfer and track
  media role separately from transfer success. DASH preserves discontinuities.
  HLS enforces playlist version and declaration rules, and subtitle handling
  covers additional valid WebVTT and TTML inputs.
- Catalogue results isolate fixture options and point screenshot discovery
  and its exact schema to the same guide.

See [repository validation](../REPOSITORY_CHECKS.md) for the tested scope.
