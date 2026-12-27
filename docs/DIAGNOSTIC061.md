# Diagnostic inputs, costs and limits

Prefer a bounded local analysis if a trace or heap snapshot already exists.
Select the exact authorized input and set `acknowledgeCost:true`. Inspect the
method schema for limits before allocating a large output.

- `local.analyzePerformanceTrace` summarizes recorded events in that file.
  A missing category may reflect capture settings. Inspect the time range and
  process before attributing a delay to a page.
- `local.analyzeHeapSnapshot` may expose object names, retained data and private
  paths. Compare only compatible snapshots. Counts and byte deltas use
  `compareFile` minus `file`. Put the older capture in `file` to measure growth.
  A large object alone is not a leak.
- `local.runLighthouseAudit` connects to the selected authorized local provider.
  Navigation and reload can send requests or change application state. Use an
  isolated profile, a fresh output and explicit URL. Keep capture identity and
  step index with each report. Multiple views of a capture count only once.
- `local.captureProviderHeap` can pause the selected target and consume
  substantial memory and disk. Check the claim again, retain its cleanup and
  timeout evidence, and reconcile a late result before considering a retry.

Treat raw reports as private. Preserve the exact artifact and settings for a
comparison. A worker deadline limits the wait. It does not undo remote effects
or establish that a failed capture saved no data.
