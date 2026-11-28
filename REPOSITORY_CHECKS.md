# Repository checks

DevAiAye 0.4.86 was qualified from this standalone source checkout. A managed
installation selects its own release independently.

- On Windows with Node.js 26.13.1, all 71 repository tests passed with disposable
  Chrome and FFmpeg/FFprobe checks enabled. The suite includes CLI and stdio MCP
  calls, same-origin `GET` and `HEAD`, refusal after a document change, regular
  and linked artifact paths, PNG comparison and text-budget boundaries.
- Additional Windows tests covered 39 original media audit scenarios and 55
  selected media and native regressions, including decoding and remuxing. The
  browser tests use controlled pages and the selected browser provider.
- The **Portability** workflow runs the repository suite on GitHub-hosted
  Windows, Linux and macOS. Live browser and native media coverage depend on
  the available provider and optional tools on each platform.
