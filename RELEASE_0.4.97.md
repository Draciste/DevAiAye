# DevAiAye 0.4.97

- Scoped Playwright readiness and targeted waits now use available Page
  observations and command clocks. Coverage identifies missing native sensors.
- Navigation diagnostics distinguish the original response, current document,
  bounded access signals and requested goal. Receipts record the presence or
  absence of a Cloudflare challenge header without retaining arbitrary headers.
- `frameSummary` can return bounded read targets for `readFrame050`, including
  frameset pages. A navigation or frame replacement invalidates the target.
- Preflight reports unavailable geometry explicitly and describes text input
  and toggle capabilities separately. Scroll distinguishes pre-action refusal,
  movement, and optionally sampled row-key changes.
- Structured grid reads, editable controls, Czech consent hints and CSS label
  evidence improve discovery. A single routine action can optionally observe
  scoped popup events. Local decoding failures identify the failed transform.
- Battleground is included as a maintained set of live and controlled test
  scenarios.
