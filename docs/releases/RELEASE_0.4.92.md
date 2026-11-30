# DevAiAye 0.4.92

- Navigation receipts retain a confirmed refusal to dispatch. Existing receipts
  with unknown outcomes remain readable and preserve their original meaning.
- Frame and route results mark limited URL and name projections. The comparison
  key for a long redacted URL covers its complete redacted form. Query and
  fragment values are excluded from this comparison. Partial control labels carry no
  suggested action. Link audits distinguish absent, empty, invalid and shortened
  destinations. Offline cache and worker previews keep Unicode boundaries intact.
- Source recon compares original metadata before projection and keeps only
  complete source-map directives. Both map lookup paths scan segments without
  expanding the encoded input into arrays of lines and segments.
- Legacy native diagnostics enforce tab scope, including explicit per-tab zoom.
  Broader tracing remains available through its owned, acknowledged workflow.
- Compact DOM capture limits transfer to the summary. Full captures and debugger
  reads limit local work and disclose the Chrome-side acquisition boundary.
- Derived CSV defaults to spreadsheet-oriented output. Original data can still
  be exported exactly with `spreadsheetSafe:false` when untrusted fields may
  have formula meaning in a spreadsheet. The manifest identifies the mode.
- Browser media transfer discloses browser-managed destination and page-reported
  bytes. The caller can select verified direct Node transport or explicitly opt
  into browser trust. See [media transport](../MEDIA040_NOTES.md).
