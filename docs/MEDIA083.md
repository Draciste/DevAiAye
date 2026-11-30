# Media fixes 083

Candidate 0.4.42; baseline 0.4.41 remains unchanged. DASH SegmentList `SegmentURL@index` is emitted as an `index` resource with `indexRange` and the same `segmentIndex`/representation as its media entry. An index range without an external index URI is not treated as another download. Initialization and inherited SegmentList remain supported. The collector applies its ordinary origin, file, byte, and transfer limits to the added resource.

XLink href attributes are detected using their bound XML namespace before namespace removal. The parser does not resolve them; it records `unresolved-dash-xlink` and incomplete inventory, and the collector reports a partial collection. The gap reports the element name, not the potentially sensitive href. This is detection, not full XLink expansion, XSD validation, or a claim that all other unsupported DASH features are detected.

Each representation now reports declared BaseURL alternatives by hierarchy level, resolved against the selected parent, including serviceLocation. The selected first URL remains the acquired resource; no automatic fallback, network expansion, or exponential cross-product is performed. `maxEntries` bounds the cumulative alternative metadata emitted across representations; a large manifest may be rejected at this explicit budget. Alternatives under nonselected parents are not expanded, and their availability is untested. Public collection/inspection metadata uses existing URL redaction.

For browser-decoded output with a visible non-identity encoding or CORS-hidden encoding, encoded Content-Length is not used as the output budget or output progress expectation. Streaming maxBytes remains enforced against stored bytes, and length/digest checks remain explicitly unverified when representations differ. Partial checkpoints for these responses have no resumable validator or encoded total, preventing a later unsafe append. Node content-encoded and known-identity bodies retain the length precheck.

Collection receipts include `coverage.refresh` with the number of attempted
refreshes, parsed root observations including the initial manifest, and the stop
reason. When the next refresh falls outside the time budget, `nextOpportunity`
records the delay and remaining time at that decision. A null delay with an
active origin cooldown means no finite next attempt was scheduled. These fields
help interpret `window-captured` when only the initial manifest was observed.

Evidence: `plugin-auditor/audits/devaiaye-merged-083-20261117/media/baseline.tap` and `candidate.tap`. The same six focused tests produce six failures against immutable 0.4.41, showing the relevant observed old behavior; against candidate, those tests plus six selected existing test files pass (49 tests). These are local parser, mock-transport and synthetic collector checks; no Chrome, remote media, playback, VM, full suite, or server behavior is claimed. BaseURL handling is an availability/fidelity improvement, not evidence that every mirror is required.
