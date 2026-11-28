# Repository checks

DevAiAye 0.4.87 was qualified from this standalone source checkout. A managed
installation selects its own release independently.

- On Windows with Node.js 26.13.1, all 82 repository tests passed with disposable
  Chrome and FFmpeg/FFprobe checks enabled. They include claim-bound event and
  response watchers, diagnostic recovery, action failure projection, Unicode
  audit reports, and exact text-budget boundaries.
- The foreground CLI listener expired, stdio MCP shutdown closed its listener,
  and disposable Chrome rendered a real trace from the bounded local viewer.
- The 39 peer media scenarios passed all 89 assertions, including direct
  manifest collection, native probe, decode and remux. The native regressions
  also check that over-budget derivation leaves no published output.
- The **Portability** workflow runs the repository suite on GitHub-hosted
  Windows, Linux and macOS. Live browser and native media coverage depend on
  the available provider and optional tools on each platform.
