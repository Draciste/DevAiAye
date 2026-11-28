# Repository checks

DevAiAye 0.4.85 was qualified from this standalone source checkout. A managed
installation selects its own release independently.

- On Windows with Node.js 26.13.1, all 63 repository tests passed with optional
  disposable Chrome and FFmpeg/FFprobe checks enabled. The suite exercises the
  CLI and a stdio MCP client, browser document binding, native resource export,
  DNS and redirect policy, worker isolation, workflows and media fixtures.
- A separate Windows system Chrome check used the existing authorized Playwright
  Extension and a local fixture. It observed a same-document map transition,
  then verified closure of the owned tab and detachment of the test session.
- The **Portability** workflow runs the repository suite on GitHub-hosted
  Windows, Linux and macOS. Live browser and native media coverage depend on
  the available provider and optional tools on each platform.
