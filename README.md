# DevAiAye

More than just another browser Dev Tool. Built for AI agents to browse websites, use online services, and conduct research, OSINT, and data mining across sources such as archives, map services, GIS portals, and satellite imagery platforms.

**DevAiAye capabilities** — Browser control, scoped content extraction, archive and document workflows, map and GIS inspection, media and downloads, screenshots, batch operations, and browser and runtime diagnostics.

## Project purpose

DevAiAye gives AI agents an on-demand workspace for navigating, testing, and investigating web content in an authorized browser. It offers targeted reads for routine work and detailed inspection, including original artifacts, when greater fidelity is needed. It reports coverage, uncertainty, and observed effects so the agent can decide what to do next.

## Interfaces

- **CLI** for working from a terminal, including catalogue queries, browser sessions, and local artifact analysis.
- **MCP** for browsing the catalogue and calling supported browser and local tools from an MCP-capable AI host.
- **Node.js** for programmatic integration through the [BrowserAccess module](tools/browser-access.mjs).
- **AI skill** for capability discovery, session management, and interpreting results. See [SKILL.md](SKILL.md).

## Quick start

Use Node.js **22.19.0 or later** and npm. Browser-independent catalogue, schema, and local diagnostic commands work without Chrome.

```sh
git clone https://github.com/Draciste/DevAiAye.git
cd DevAiAye
npm run setup
node bin/devaiaye.mjs version
node bin/devaiaye.mjs catalog --query "map"
node bin/devaiaye.mjs schema browser.readPage
npm test
```

For an existing Chrome profile, install the official [Playwright Extension](https://chromewebstore.google.com/detail/playwright-extension/mmlmfjhmonkocbjadbfplnigmagldckm) and follow the [browser connection guide](CONNECTION077.md). For Codex or another MCP client, use the [example MCP configuration](mcp.config.example.toml). It starts the same checkout as the CLI.

## Where to start

- [Function catalogue](CATALOG.md) for tasks, exact argument schemas, and availability.
- [Archives and data extraction](MINING_WORKFLOWS.md), [maps and GIS](MAP053.md), [media and rich applications](RICH040_WORKFLOWS.md), and [downloads and resources](ACCESS_WORKFLOWS.md).
- [Diagnostics](DIAGNOSTICS_AND_DISCOVERY.md), [batch workflows](BATCH047_WORKFLOWS.md), and [portability](PORTABILITY.md).
- [Release metadata](RELEASE.json) and [initial repository validation](REPOSITORY_CHECKS.md).

DevAiAye targets desktop Chrome on Windows, Linux, and macOS. Availability varies with the browser connection, granted permissions, OS, and installed dependencies. Some operations require a distinct portable Playwright provider or additional tools. Use the generated catalogue and scoped diagnostics to check what is available in the current environment.

## Upstream credits

DevAiAye uses [Microsoft Playwright CLI](https://github.com/microsoft/playwright-cli) and [Playwright MCP and Extension](https://github.com/microsoft/playwright-mcp). The bundled [Public Suffix List](assets/public-suffix-list.dat) retains its MPL 2.0 notice. Installed dependencies carry their respective licenses.
