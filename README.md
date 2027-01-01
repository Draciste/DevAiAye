# DevAiAye

*“He who treads the web and brings its hidden workings to light for AI.”*

**Primary** — Your AI agent can start Google Chrome when needed and use
DevAiAye to attach to the profile you choose, signed in or signed out.
Once the Playwright Extension token is authorized, routine sessions can run
without the hassle of manually approving each connection. For example,
Chrome DevTools MCP shows an approval prompt for each new `--autoConnect`
connection. The agent can close its own pages and end the session.
If Chrome hands a document to a built-in viewer, the physical tab may remain
open. Check `nativeReconciliationRequired` and `nativeCleanup` before reporting
that every tab closed. To share a tab you already opened, select it in the official Playwright picker or assign it
to the existing connection. [Browser connection](docs/CONNECTION077.md)

**Secondary** — Use DevAiAye as an AI helper for daily browsing, web research,
data extraction and mining, testing, browser diagnostics, and development tasks.

**Unexpected bonus** — When a website says “Done,” your AI can check whether
that message agrees with what changed in the browser. Where response evidence
is available, it can compare that with what the server returned. It can also
trace what’s on screen to the resources behind it,
such as an archive viewer’s image manifest, a map’s layers, or the video
segments the browser loaded. With saved page snapshots, network traces, and
extracted records, it can continue investigating offline without loading the
site again.

**Current release** — See the [version in this checkout](RELEASE.json), the
[latest public release](https://github.com/Draciste/DevAiAye/releases/latest) and
[how to verify an installation or update](docs/RELEASES.md). The
[full version history and changelog](CHANGELOG.md) includes intermediate
local versions and the original source import. DevAiAye
supports desktop Chrome on Windows, Linux, and macOS, including standard
Chrome and compatible Chrome for Testing builds. The documentation is
still in progress. The CLI and MCP report the project version from
`RELEASE.json`. The package and runtime bundle use the same version,
and the GitHub tag adds a `v` prefix. Dependencies retain their upstream versions.

More than just another browser Dev Tool. Built for AI agents to browse websites, use online services, and conduct research, OSINT, and data mining across sources such as archives, map services, GIS portals, and satellite imagery platforms.

**Verifying a download** — Extract the named release ZIP into a fresh directory.
Run `node tools/release-status.mjs --verify-files` there to check the distributed
files. See [component inventories and provenance](docs/RELEASES.md#component-inventories) for the SBOM. For a source checkout, see [line endings and release checks](docs/RELEASES.md#source-bytes-and-line-endings).

## DevAiAye capabilities

The CLI and MCP can retrieve the instructions for a single operation, an
entire guide or a particular release. Guides also work offline from the
matching release archive. [Reading guides](CATALOG.md#reading-guides)

- **Open source.** Released under the [MIT License](LICENSE). The unobfuscated source is available for audit at any time and easy to customize. DevAiAye runs locally with your browser, with no project fees, required hosted intermediary, or vendor lock-in imposed by DevAiAye.
- **Autoupdate.** Notifications are the default. Skip one version or request a reminder without losing notices for future releases. A short MCP discovery session can read a cached notice without starting a refresh. The CLI and MCP share these choices separately for each product and dependency. DevAiAye can check for new stable releases and newer versions of installed dependencies in the background. Managed installations can opt into verified compatible patch updates and roll back. Dependencies follow their own installation channels. Compatible earlier and later Playwright builds can attach when their session registry uses the supported protocol. If checks go quiet, inspect `update status` for a blocked refresh. [Update guide and interrupted checks](docs/updates.md)
- **Current domain boundaries.** Network summaries use a verified [Public Suffix List](docs/NETWORK_SCOPE.md#public-suffix-list-maintenance). DevAiAye checks the official source at most once per 24 hours per user cache on eligible use and keeps working from validated local data offline. You can inspect freshness or switch to bundled data without reinstalling.
- **Lists, links and suggestions.** [Observe a collection](docs/COLLECTIONS.md), distinguish works from attachments and follow a selected public link even when many results share one displayed path. Compare mounted rows, selection and independent page indicators after a change. Check repeated table layouts and [inspect a research view](docs/COLLECTIONS.md#check-a-public-research-view) to distinguish suggestions, actual results, a map warning and the loaded image.
- **Scoped reading.** Compare a [structured Playwright AI snapshot or optional article extraction](docs/SCOPED_READERS.md) with the original. Check permission for embedded frames, compare content separately from transient references and inspect public map and video metadata.
- **Scans and maps.** Render an authorized PDF page, inspect a selected crop and optionally run [local Czech or English OCR](docs/ARTIFACT059.md#local-rendering-and-ocr). Keep printed labels separate from page numbers. Check a saved tile's actual pixels and format against the request.
- **Recovery.** [Diagnose a tab](docs/TAB_RECOVERY.md) after an uncertain action without repeating the action. Inspect the provider, claim, document, popup and transfer evidence separately before cleanup.
- **Browser control and navigation.** Find navigation elements, icon-only buttons, forms, and other hard-to-identify controls using labels, layout, nearby context, and visual evidence. Work with tabs, frames, dialogs, and popups. [Control discovery](docs/FIELDWORK090.md)
- **Session, tab, and sign-in state.** Keep work bound to the selected profile and tab, detect focus changes when an action depends on it, and clean up task-owned tabs. If a browser connection disappears first, check whether a close was actually sent. For proof of native tab removal, pair the optional Tab Witness before navigation. Inspect signs that a page requires sign-in, that a session may have expired, or that a verification screen is still present. [Browser connection](docs/CONNECTION077.md) · [Sign-in and focus](docs/SERVICE046_WORKFLOWS.md#sign-in-and-expiry) · [Access screens](docs/SURFACES081.md)
- **Web research and data extraction.** Read and compare pages, tables, and documents. Traverse paginated or virtualized results within the chosen scope, retain source references, and compare records across runs. [Extraction](docs/MINING_WORKFLOWS.md)
- **Offers and availability.** Compare an exact variant, seller and pickup location. On sites that publish a selection ID, detect a late quote even when the displayed price stays the same. [Checking a selection](docs/FIELD100.md#repeated-selections-and-stock-ownership)
- **Branch availability.** Compare store pickup method, seller and available count in the same stock record. Conflicting quantities, delayed pickup and unavailable stock can block dependent steps. Check membership conditions and distinguish the order total from the selected item price. Check the original [offer evidence](docs/FIELD100.md) when a result is uncertain.
- **Schedules and recent activity.** From timestamped events, separate what started in the last hour from what was already playing. Preserve repeats and flag uncertain intervals across clock changes. [Event windows](docs/WORKFLOWS056.md#elapsed-event-windows)
- **Routes beyond the visible interface.** Look for advertised APIs and page tools, structured data, export hints, and resources the browser actually loaded. An agent can use these observations to choose a more direct route and check what access it requires. [Route discovery](docs/DIAGNOSTICS_AND_DISCOVERY.md#available-routes-outside-the-visible-ui)
- **Local media inspection.** Choose native FFmpeg and ffprobe, [ffmpeg.wasm](https://ffmpegwasm.netlify.app/) or [Mediabunny](https://mediabunny.dev/) to check a local recording. Ask a second reader to compare tracks and timing. For a clip that needs remuxing or transcoding, choose a native or WebAssembly FFmpeg build. [Provider selection and limits](docs/guides/media-diagnostics.md#media-diagnostics)
- **Archives, maps, and rich web applications.** Look for archive viewer manifests such as IIIF, inspect map layers and imagery dates, and collect evidence from selected canvas, 3D, and media views. Reports describe which view or resources were actually observed. [Archives and viewers](docs/MINING_WORKFLOWS.md#discovery-and-optional-expensive-paths) · [Maps and GIS](docs/MAP053.md) · [Rich applications](docs/RICH040_WORKFLOWS.md)
- **Lower overhead and token use.** Where the task allows, DevAiAye can read just the relevant sections or fields, return compact structured results, and reuse saved evidence across steps. Targeted reads can reduce work in the browser, while compact results give the agent less to process even when the underlying capture is larger. If a result is incomplete or unexpected, or the task calls for deeper investigation, the agent can request full diagnostics, raw observations, and original artifacts where available. Coverage and omissions help the agent judge whether the result is sufficient before relying on it. [Token-aware browser workflows](docs/MINING_WORKFLOWS.md) · [Diagnostics](docs/DIAGNOSTICS_AND_DISCOVERY.md)
- **Unusual site behavior and action outcomes.** Distinguish loading, redirects, and verification signals from the requested result. Recheck the same tab after a selected delay and verify an action against an observable change. Diagnose overlays and ambiguous controls, including duplicate IDs, broken label or ARIA references, and Unicode naming cues. [Readiness and verification](docs/READINESS084.md) · [Timed observations](docs/TEMPORAL084.md) · [Action outcomes](docs/FIELDWORK090.md) · [Ambiguous targets](docs/DOM_HARDENING057.md)
- **Passive waiting for human-verification screens.** When a readiness check allows waiting, DevAiAye can give the same tab a configurable grace period (six seconds by default) and report whether the requested content appeared or verification still needs attention. It recognizes cues from visible prompts and labeled controls in 17 languages, corroborated “checking your browser” screens, known Cloudflare Turnstile, Google reCAPTCHA, hCaptcha, and DataDome frames, and site-specific markers supplied by the agent. Where navigation response evidence is available, it can also report Cloudflare challenge and AWS WAF challenge or CAPTCHA responses. Hidden widgets are reported as integration hints. [Verification detection and passive waiting](docs/VERIFICATION107.md)
- **Screenshots and responsive testing.** Capture a viewport, full page, element, or region. Compare layouts across mobile and desktop profiles and inspect what changed. A separate window capture can include browser chrome when supported and selected through the share picker. [Visual testing](docs/VISUAL051.md)
- **Downloads and media verification.** Distinguish repeated notifications from separate browser transfers, flag conflicting outcomes and verify the saved file separately. For supported HLS and DASH streams, inventory declared tracks and segments, collect selected assets, and report gaps in the capture. Inspect saved media for format, tracks, and duration with local tools where available. [Downloads and resources](docs/ACCESS_WORKFLOWS.md#downloads-observation-action-actual-effect) · [Media workflows](docs/RICH040_WORKFLOWS.md#full-selected-media-and-dependency-acquisition)
- **Debugging, performance, and accessibility.** On supported connections, inspect console and network activity, record action traces, and use source maps and logpoints to investigate scripts. Check accessibility with Deque's axe-core, run Google Lighthouse audits, investigate slow loading and layout shifts, or reproduce test conditions with scoped request mocks and HAR replay in a disposable browser. [Developer workflows](docs/COMMUNITY030_WORKFLOWS.md#debugging-and-observer-cost-c10-c13c15) · [Action traces and test controls](docs/PARITY045_WORKFLOWS.md#implemented-scope) · [Performance diagnostics](docs/GOOGLECHROME071.md#attributed-performance-observations)
- **Environment diagnostics and threat indicators.** Inspect browser, runtime, and connection capabilities, including graphics support where observable. Diagnose extension interference, capture and print restrictions, and potentially unsafe page declarations. Supported observers report browser policy events separately from markup and heuristic cues in content read by the AI. Reports include the scope and uncertainty of observations. [Environment diagnostics](docs/DIAGNOSTICS_AND_DISCOVERY.md#environment-configuration-and-versions) · [Extension interference](docs/SERVICE046_WORKFLOWS.md#add-on-interference-with-loading) · [Page safety](docs/SAFETY108.md)
- **Offline evidence and deobfuscation.** Reopen saved captures and extracted records to compare evidence without revisiting the site. Inspect local HTML, JavaScript, PDFs, and fonts. Decode supported encoding and compression layers and analyze JavaScript strings and simple expressions without executing the decoded script. [Saved evidence](docs/MINING_WORKFLOWS.md#local-artefacts-queries-and-keyed-differences) · [Offline inspection](docs/ARTIFACT059.md) · [Static analysis](docs/DATAMINING057.md#bounded-decoding-and-static-javascript-analysis)
- **Reading PDFs.** Inspect the download and select a page for [local text extraction](docs/ARTIFACT059.md) using Mozilla PDF.js. Check the document digest and the text returned. A page that needs OCR can remain unread.
- **Read and action diagnostics.** A scoped read can point to omitted open shadow roots. DevAiAye rejects unknown frame and control limits before reading. A click can be refused if a control changes before dispatch. For [dependent form fields](docs/COMMUNITY030_WORKFLOWS.md#check-the-final-form-and-file-selection), check the final values together. Inspect the original document and outcome before repeating input. [Recovery examples](docs/CONNECTION077.md#reading-and-recovery)
- **Batch workflows and recovery.** Combine reads, waits, and actions in repeatable workflows. Check progress, pause or cancel owned runs, and resume from saved checkpoints. Check stored results against the original attempts before continuing. Record the account and object on the first run for [validated reuse](docs/WORKFLOW061.md). A replay can compare selected values from two completed runs. Inspect uncertain effects before retrying an action. [Batch workflows](docs/BATCH047_WORKFLOWS.md) · [Function catalogue](CATALOG.md)

## Project purpose

DevAiAye gives AI agents an on-demand workspace for navigating, testing, and investigating web content in an authorized browser. It offers targeted reads for routine work and detailed inspection, including original artifacts, when greater fidelity is needed. It reports coverage, uncertainty, and observed effects so the agent can decide what to do next.

## Interfaces

- **CLI** for working from a terminal, including catalogue queries, browser sessions, and local artifact analysis.
- **MCP** for browsing the catalogue and calling supported browser and local tools from an MCP-capable AI host. SDK 1 remains the default. Try the isolated [SDK 2 adapter](docs/RUNTIME_CHOICES.md#select-the-devaiaye-mcp-implementation) with either a legacy or a modern client.
- **Node.js** for programmatic integration through the [BrowserAccess module](tools/browser-access.mjs).
- **AI skill** for capability discovery, session management, and interpreting results. See [SKILL.md](SKILL.md).

Await each ordinary browser MCP call before issuing another on the same
session. Independent sessions can overlap and may share Chrome profile state.
See [concurrency and recovery](docs/CONNECTION077.md#concurrency).

**Prices and offers** — [Read a specific offer](docs/FIELD100.md) and check
the selected product, variant and currency separately from the price. A fee,
an installment or a crossed-out price can refer to the correct product. Treat
unresolved amounts as a reason to check the original offer. A quantity on
a branch row may include reserved units. Check availability separately.
Use `verifyOffer.expectedOrigin` when the destination matters. After a
redirect, even a correctly parsed price may belong to a consent service.
For same-site redirects, pin the approved product paths with
`verifyOffer.expectedProductUrls`. Where available, bind the amount to a
public quote ID and [recheck it before dependent work](docs/FIELD100.md).
Check the quantity per pack separately from the order minimum and available
stock. Keep named fractional units with the amount. Plain text can join
superscript digits and make a price look a hundred times larger.

After a variant change, check the quote ID on the price itself. A stock
count next to an unavailable label cannot authorize a follow-up. For a
daily offer, check the date in its market time zone. See [market dates and
price roles](docs/FIELD100.md#market-dates-and-price-roles) for local time
zone data, conditional amounts and uncertain previews.

**Export and image checks** — [Compare virtual rows](docs/RICH040_WORKFLOWS.md)
by ID and content against an independent export. For animated maps and
charts, [compare repeated captures](docs/PARITY045_WORKFLOWS.md) to separate
stable pixel changes from movement.

**Reliable form feedback** — [Guarded input](docs/READINESS084.md) checks
focus and the typed prefix. A filled field can still lack a selected
suggestion. Check the selected record before repeating an action. The
[diagnostic guide](docs/READINESS084.md#choosing-evidence) explains missing
key events and how to check what the application accepted.

**Verifying results** — For a short status such as “Saved”, use
`textMode: "equals"` on the specific status element. This is also the default
for `actOn` text checks. Choose `rendered-equals` for CSS whitespace and case
transformations. Neither mode certifies pixels or a saved record.
Lighthouse actions, file drops and page tools use rendered text equality
by default. Other operations may match substrings such as “Saved” inside
“Not Saved”. For a transient UI, choose `actOn.stabilityMs` to
sample the result again without repeating the action. Check the affected
record and any server confirmation
separately. See [content and action checks](docs/READINESS084.md).

After a drag, a single matching destination can hide a lost item. Use
[`orderCheck`](docs/CUA_INSPIRED084.md#verify-a-drag-without-losing-an-item)
to check every label and the item count for a list with distinct labels.

For multi-field forms, check the [final values and file contents](docs/COMMUNITY030_WORKFLOWS.md#check-the-final-form-and-file-selection)
before relying on the selection. To withhold a screenshot when a mask cannot
be verified, request [strict rectangle checks](docs/PARITY045_WORKFLOWS.md#check-a-screenshot-before-sharing-it).
Review the entire image before sharing.

**Native tab diagnostics** — A PDF viewer can outlive the Playwright Page.
The close receipt distinguishes a dispatched command, loss of a Page and a
confirmed native tab removal. Start with `closureDecision`. If `nativeClosed`
is null, the native tab is unverified. Check `cleanupSummary` for the page, native
tab and group separately. [Optional Chrome observation](docs/CONNECTION077.md#optional-native-tab-observation)
can check a previously paired tab. It never closes another tab by matching a URL.

On the scoped Playwright provider, check `creationCapacity` before a long
run. The connection tracks at most 128 creation IDs, including closed tabs.
A discarded tab may be absent from the provider's page list.

**Dynamic forms** — DevAiAye checks whether a browser can represent a value
before filling it. For an empty autocomplete field, `actOn.keyDelayMs` can
pace the input and stop if focus, the document or the expected text changes.
Some characters reach the field without a matching key event. Check the
suggestions and selected value separately. Duplicate option names require a
unique alternative, such as a distinct value.

**Scoped reads** — `controlCandidates` checks for a unique explicit scope.
Use `scopeMode:"all"` to inspect matching sections together. A partial result
with zero rows leaves the question open. A warning, a maintenance screen or
a verification page can also return HTTP 200. Check the requested content
before treating a page as usable.

Product and dependency updates default to notifications. Run `node bin/devaiaye.mjs update check` for current versions. After a managed update, `node launch.mjs update verify --expect X.Y.Z` checks the CLI and MCP through the installed launcher. The [update guide](docs/updates.md) covers update policies, rollback and checking which version your AI host loaded.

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

In a checkout, `npm test` runs the regression suite with the available
fixtures. Use `npm test -- --no-browser` to omit browser suites. Only the full
run enforces the reviewed case inventory. A packed npm installation runs package smoke tests. For the same
Chrome, media and archive checks as CI, use the [full qualification command](docs/REPOSITORY_CHECKS.md#running-the-tests).

Keep npm optional dependencies enabled for the standard setup. Lovell Fuller's
[Sharp](https://github.com/lovell/sharp) uses platform-specific optional
packages for image annotations, tile assembly and
some image metadata. A setup with `--omit=optional` can disable these image
features. See [native image dependencies](docs/LIGHTHOUSE064.md#official-lighthouse-provider).

`npm run setup` installs **Google Lighthouse** and the FFmpeg project's
**FFmpeg** and **ffprobe** as standard dependencies. Lighthouse is installed
from the npm lockfile. The two media executables are downloaded for the
current platform, checked against pinned
SHA-256 hashes, and installed under `runtime/toolchains/`. Setup uses the system
`tar` and requires no administrator access or global `PATH` changes. Rerun setup
after updating DevAiAye to pick up changed pins. An unchanged media build is
reused. [Installation and updates](docs/PORTABILITY.md#standard-diagnostic-dependencies)

Setup also installs **ffmpeg.wasm and Mediabunny** as required dependencies
in a [shared per-user directory](docs/PORTABILITY.md#required-portable-media-readers)
that Legatus can reuse. Run `node tools/setup-portable-media.mjs check` to
verify both with a local sample. The product updater monitors both packages.

**Required for Chrome use.** Keep Google Chrome's built-in DevTools and
Google's separate `chrome-devtools-mcp` package available as a diagnostic
fallback when Playwright loses a tab or lacks a native observation. DevTools
updates with the selected Chrome build. The package supplies both the
`chrome-devtools` CLI and MCP server and has its own release cycle. Check
both during Chrome setup and maintenance. Reuse an existing installation.
[Chrome setup and version checks](docs/PORTABILITY.md#required-chrome-diagnostics)

For an existing Chrome profile, install the official [Microsoft Playwright Extension](https://chromewebstore.google.com/detail/playwright-extension/mmlmfjhmonkocbjadbfplnigmagldckm) and follow the [connection and first-read example](docs/CONNECTION077.md#first-read-in-a-task-owned-tab). For OpenAI Codex, use the [example MCP configuration](mcp.config.example.toml). Other stdio MCP clients can use the same Node command, script path, and environment in their own configuration format.

## Where to start

- [Function catalogue](CATALOG.md) for tasks, exact argument schemas, and availability.
- [Documentation index](docs/README.md) for guides and release history.
- [Archives and data extraction](docs/MINING_WORKFLOWS.md), [maps and GIS](docs/MAP053.md), [media and rich applications](docs/RICH040_WORKFLOWS.md), and [downloads and resources](docs/ACCESS_WORKFLOWS.md).
- [Diagnostics](docs/DIAGNOSTICS_AND_DISCOVERY.md), [batch workflows](docs/BATCH047_WORKFLOWS.md), and [portability](docs/PORTABILITY.md).
- [DevAiAye Battleground](DEVAIAYE_BATTLEGROUND.md) for challenging live sites and regression scenarios. [Compare paired trials](docs/REPOSITORY_CHECKS.md#paired-evidence-and-selection-bias) to see how omissions, follow-up reads and retries affect results.
- [Release metadata](RELEASE.json) and [repository checks](docs/REPOSITORY_CHECKS.md).

Browser capabilities vary with the Chrome build, connection, granted permissions,
OS, and installed dependencies. The scoped Playwright Extension connection handles
assigned Pages. Independent native CDP watches, raw resource bodies, and native
DOM, MHTML, or PDF captures require a provider with those capabilities. The
separate disposable test route uses installed Microsoft Playwright builds of
Chromium, Firefox, or WebKit. Use the [connection comparison](docs/EXTENSION092.md#available-methods)
and generated catalogue to check the route you need.

## Optional tools

**Local readers.** Install Mozilla Readability and Tesseract.js with
`npm run setup:readers`. For OCR, also [install the language data](docs/ARTIFACT059.md#local-rendering-and-ocr).
The primary runtime stays independent. [Compare components and fallback routes](docs/RUNTIME_CHOICES.md),
including the Microsoft Playwright MCP backup and an explicitly qualified
alternative to the standard FFmpeg and ffprobe pair.

**Ad and tracker blocking.** We recommend basic ad and tracker blocking in the
browser DevAiAye uses. Ads, trackers, and unrelated widgets add work for the
browser, and irrelevant content that reaches the AI can increase token use and
cost. Raymond Hill's [uBlock Origin](https://github.com/gorhill/uBlock) is an
effective option on browsers that support it. On current Chrome, his
[uBlock Origin Lite](https://github.com/uBlockOrigin/uBOL-home) is the compatible option.

## Upstream credits

DevAiAye uses [Microsoft Playwright CLI](https://github.com/microsoft/playwright-cli),
[Microsoft Playwright MCP and Extension](https://github.com/microsoft/playwright-mcp),
[Google Lighthouse](https://github.com/GoogleChrome/lighthouse), and
[Deque axe-core](https://github.com/dequelabs/axe-core). The bundled
[Public Suffix List](https://publicsuffix.org/list/), a Mozilla initiative
maintained by the community, retains its MPL 2.0 notice. Installed dependencies
carry their respective licenses.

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
