# DevAiAye

*“He who treads the web and brings its hidden workings to light for AI.”*

**Primary** — After the initial setup and authorization, your AI agent can
launch Chrome or connect to an already running instance through DevAiAye.
It can use the profile you choose, signed in or signed out, do the work, and
clean up its own tabs and session. Routine sessions can run automatically
without asking you to approve the connection each time.

**Secondary** — Use DevAiAye as an AI helper for web research, data extraction,
testing, and browser diagnostics.

**Unexpected bonus** — When a website says “Done,” your AI can check whether
that message agrees with what changed in the browser and what the server
returned. It can also trace what’s on screen to the resources behind it,
such as an archive viewer’s image manifest, a map’s layers, or the video
segments the browser loaded. With saved page snapshots, network traces, and
extracted records, it can continue investigating offline without loading the
site again.

**Current release** — See the [release metadata](RELEASE.json) and
[GitHub Releases](https://github.com/Draciste/DevAiAye/releases). The
[full version history and changelog](CHANGELOG.md) includes intermediate
local versions and the original source import. DevAiAye
supports desktop Chrome on Windows, Linux, and macOS, including standard
Chrome and compatible Chrome for Testing builds. The documentation is
still in progress. The CLI and MCP report the project version from
`RELEASE.json`. The package and runtime bundle use the same version,
and the GitHub tag adds a `v` prefix. Dependencies retain their upstream versions.

More than just another browser Dev Tool. Built for AI agents to browse websites, use online services, and conduct research, OSINT, and data mining across sources such as archives, map services, GIS portals, and satellite imagery platforms.

## DevAiAye capabilities

- **Browser control and navigation.** Find navigation elements, icon-only buttons, forms, and other hard-to-identify controls using labels, layout, nearby context, and visual evidence. Work with tabs, frames, dialogs, and popups. [Control discovery](FIELDWORK090.md)
- **Web research and data extraction.** Read and compare pages, tables, and documents. Inspect archives, map and GIS portals, satellite imagery viewers, and media-rich applications. Track downloads and capture screenshots or source artifacts for later analysis. [Extraction](MINING_WORKFLOWS.md) · [Maps and GIS](MAP053.md) · [Downloads and resources](ACCESS_WORKFLOWS.md)
- **Lower overhead and token use.** Where the task allows, DevAiAye can read just the relevant sections or fields, return compact structured results, and reuse saved evidence across steps. Targeted reads can reduce work in the browser, while compact results give the agent less to process even when the underlying capture is larger. If a result is incomplete or unexpected, or the task calls for deeper investigation, the agent can request full diagnostics, raw observations, and original artifacts where available. Coverage and omissions help the agent judge whether the result is sufficient before relying on it. [Token-aware browser workflows](MINING_WORKFLOWS.md) · [Diagnostics](DIAGNOSTICS_AND_DISCOVERY.md)
- **Unusual site behavior.** Investigate redirects, delayed content, expired sessions, overlays, hidden or duplicate elements, and differences between screen and print rendering. Recheck the same tab on a schedule when its content is still changing. [Page behavior](MECHANICS058.md) · [Timed observations](TEMPORAL084.md) · [Print comparison](PRINT059.md)
- **Threat indicators and diagnostics.** Surface signs of suspicious or disruptive behavior for review. Inspect console errors, network traces, extension interference, and browser or runtime configuration. Reports show the evidence, uncertainty, and scope of each observation. [Diagnostics](DIAGNOSTICS_AND_DISCOVERY.md) · [Disruption signals](ATTACK067.md)
- **Deobfuscation assistance.** Decode common encoding and compression layers, inspect source maps, and analyze JavaScript strings and simple expressions without executing the decoded script. [Static analysis](DATAMINING057.md#bounded-decoding-and-static-javascript-analysis)
- **Batch workflows and recovery.** Run repeatable tasks, save checkpoints, and reconcile uncertain outcomes before retrying. Choose targeted reads for routine work or fuller diagnostics and original artifacts when the evidence calls for them. [Batch workflows](BATCH047_WORKFLOWS.md) · [Function catalogue](CATALOG.md)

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

Keep npm optional dependencies enabled for the standard setup. Lighthouse is
an optional provider. Sharp uses platform-specific optional packages for
image annotations, tile assembly and some image metadata. A setup with
`--omit=optional` can disable these image features too. See
[Lighthouse and native dependencies](LIGHTHOUSE064.md#optional-official-provider).

For an existing Chrome profile, install the official [Playwright Extension](https://chromewebstore.google.com/detail/playwright-extension/mmlmfjhmonkocbjadbfplnigmagldckm) and follow the [browser connection guide](CONNECTION077.md). For Codex or another MCP client, use the [example MCP configuration](mcp.config.example.toml). It starts the same checkout as the CLI.

## Where to start

- [Function catalogue](CATALOG.md) for tasks, exact argument schemas, and availability.
- [Archives and data extraction](MINING_WORKFLOWS.md), [maps and GIS](MAP053.md), [media and rich applications](RICH040_WORKFLOWS.md), and [downloads and resources](ACCESS_WORKFLOWS.md).
- [Diagnostics](DIAGNOSTICS_AND_DISCOVERY.md), [batch workflows](BATCH047_WORKFLOWS.md), and [portability](PORTABILITY.md).
- [Release metadata](RELEASE.json) and [initial repository validation](REPOSITORY_CHECKS.md).

Browser capabilities vary with the Chrome build, connection, granted permissions,
OS, and installed dependencies. Connecting to an existing Chrome session requires
the Playwright Extension in the selected profile. A separate disposable test mode
uses installed Playwright builds of Chromium, Firefox, or WebKit. Use the generated
catalogue and scoped diagnostics to check what is available in your environment.

## Optional tools

**Ad and tracker blocking.** We recommend basic ad and tracker blocking in the
browser DevAiAye uses. Ads, trackers, and unrelated widgets add work for the
browser, and irrelevant content that reaches the AI can increase token use and
cost. uBlock Origin is an effective option on browsers that support it. On
current Chrome, uBlock Origin Lite is the compatible option.
[uBlock Origin overview (unofficial)](https://ublockorigin.com/) ·
[uBlock Origin Lite](https://github.com/uBlockOrigin/uBOL-home)

## Upstream credits

DevAiAye uses [Microsoft Playwright CLI](https://github.com/microsoft/playwright-cli) and [Playwright MCP and Extension](https://github.com/microsoft/playwright-mcp). The bundled [Public Suffix List](assets/public-suffix-list.dat) retains its MPL 2.0 notice. Installed dependencies carry their respective licenses.

## License and contributions

DevAiAye's original code and documentation are released under the [MIT License](LICENSE). Third-party components retain their respective licenses, as described above.

Even a small voluntary contribution is appreciated. AI tokens aren't cheap. 🤷🏻
[Buy me a coffee](https://buymeacoffee.com/draciste)

## Disclaimer

DevAiAye is offered on an **“as is”** basis under the [MIT License](LICENSE). Anyone using it assumes the risks of their deployment. MIT permits commercial use, forking, and redistribution. Support is voluntary.

- **Liability.** The MIT License's warranty and liability provisions apply to DevAiAye, including its use to control browser sessions, interact with websites and online services, and collect or process data.
- **Support and maintenance.** Responses to questions, bug and security fixes, maintenance, and future releases are at the maintainer's discretion. Users should plan for those services to be unavailable.
- **Production use.** Evaluate DevAiAye in your own environment before relying on it. Verify the selected browser profile, session, and permissions. Protect credentials and collected data, keep needed backups, test automation before using it on live services, and observe site terms, organizational rules, and applicable law.
- **Independent project.** DevAiAye is developed independently of Microsoft, Google, and other vendors whose browsers, services, or tools it works with. Product and company names identify compatibility and remain the property of their respective owners. Contact the DevAiAye maintainer for project-specific issues.
- **Published test results.** Tests and compatibility notes apply to the versions, platforms, and browser configurations they document. Evaluate suitability for your own environment before relying on those results.
- **Forks and redistribution.** You may redistribute or fork DevAiAye, including commercially, under the MIT terms. Preserve the applicable third-party notices and license terms. The people distributing modified versions are responsible for their changes and any support they choose to offer.
