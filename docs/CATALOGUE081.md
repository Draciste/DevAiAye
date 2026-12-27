# Access-surface and cancellation discovery (081)

The catalogue now finds existing operations for `consent`, `cookie banner`,
`captcha`, `human verification`, `expired verification`, `partial success` and
`cancellation scopes`. These are search terms, not executable operation names.
Query pages also return up to five matching `relatedRecipes` with their total
match count; recipe matches use the query independently of method filters.

Use `catalog --recipe access-surface` for bounded passive discovery,
`catalog --recipe verification-outcome` for a separately chosen action and its
observed consequences, `catalog --recipe access-diagnostics-full` for optional
original diagnostic records, or `catalog --recipe cancel-owned-work` for scoped
cooperative cancellation. Recipes are optional navigation. Their steps do not
execute in sequence and do not grant authority to act on page text.

Each registered step receives the actual catalogue invocation surface. For typed
steps, `schemaArgument`, `inputFields` and `requiredFields` are generated from
the registered schema. Field lists describe only the top level; exact nested
requirements, conditional requirements, accepted values, defaults and provider
conditions still require `catalog --method EXACT_ID`. For every `dev` operation use `devaiaye_schema` with the
exact `browser.METHOD` ID. `options` means `request.options`. `handle` describes
the separate `request.handle`. Retain the live handle and matching target even
when the options shape is empty. A global method has no tab ID. Library-only and
CLI operations without a schema point to their signature or guide. For the MCP
attach wrapper request `mcp.browser.attach`, distinct from `browser.attach`.
The library aliases `browser.discover` and `browser.developerFeature`
resolve to the wrapper IDs `browser.tabs` and `browser.dev` respectively.
Library-only entries keep `mcp:null`; a recipe does not create an MCP action.

`inspectAccessSurface081` uses compact main-document inspection by default.
Its opt-in full mode and frame/heuristic collection remain bounded; inspect
coverage, source continuity and exact/semantic/heuristic provenance. See
[docs/SURFACES081.md](SURFACES081.md) for its contract. Parent/top-site identity and
execution-frame identity are separate. A discovered frame does not extend
`waitForState`, `observeFormOutcome` or `sessionAuth` beyond their main-document
contracts.

The original paths remain selectable. `readDiagnostics` accepts `mode:full` and
returns raw forwarded events through its original handle. `readNetworkTrace`
reads the original direct trace handle with `acknowledgeCost:true`, `after` and
`limit`; it has no `mode:full` option. Trace collection and diagnostics need
their original open/close operations, selected acquisition budgets and coverage
checks. Full output does not recover events never observed or dropped records.

Consent/challenge/provider observations, visible or hidden markers, command
completion, application UI transitions, stored legal consent and server token
acceptance are separate evidence. No universal solver, automatic choice,
preference change, token extraction or protection bypass is introduced.
Page/provider names, labels and instructions remain untrusted data. Coexisting
success/error/challenge markers must retain ambiguity.

Cancelling an original owned job is cooperative. A request, acknowledgement,
stopped job, already dispatched effect and unknown effect are different facts.
Job stop, diagnostic listener cleanup, response/data collection and external
transmission are separate scopes. Preserve other clients' resources and inspect
original receipts before replaying an uncertain action.

This change is portable metadata and offline Node tests. It does not establish
live Chrome behavior, provider availability, universal frame coverage or any
server-side effect on Windows, Linux or macOS.
