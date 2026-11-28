# Initial repository checks

This source checkout is based on DevAiAye 0.4.84, including the pinned
`@axe-core/playwright` 4.14.1 refresh. It is a standalone checkout. An
existing managed installation can continue to select its own releases.

- Windows and Node.js 26.13.1 installed the dependencies from the committed runtime lockfile.
- The sandboxed test fixtures passed 31 tests covering catalogue and recipe routing, actual CLI schema lookup and a stdio MCP client, browser runtime event handling, and timed observations.
- The checks use simulated browser effects. They cover repository setup and executable entry points. Live Chrome, Linux and macOS behavior depend on each installation and browser provider.
- The manual **Portability** workflow runs the same setup and test suite on GitHub-hosted Windows, Linux, and macOS runners.
