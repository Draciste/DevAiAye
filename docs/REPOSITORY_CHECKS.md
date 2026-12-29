# Repository checks

For live browser coverage, choose scenarios from [DevAiAye Battleground](../DEVAIAYE_BATTLEGROUND.md) that exercise the changed behavior and its neighboring paths.

The pinned `tests/repair-0556.test.mjs` covers scope ambiguity, real
field effects, accessibility of generated qualifiers, workflow resumption,
asset boundaries, catalogue discovery, timestamps and page ownership.
A local fixture or disposable Chrome result cannot certify a signed-in
session or every live site. Repeat the relevant live contrasts separately.

The pinned `tests/repair-0557.test.mjs` also checks masked text, contradictory
stock, localized price roles, deferred fills and shortened control hints.
Doctor reports `readiness.mediaFiles` separately when `versions:true` is
requested. File presence cannot establish execution. Check the browser
connection and selected target separately.

## Running the tests

After `npm run setup`, use `npm test` in the source checkout or extracted
release ZIP. The smaller npm package includes smoke tests for its distributed
entry points and guides. The current regression cases live in `tests/`.

Use `npm test -- --no-browser` for a local run without the optional Chrome
and native extension suites. Ordinary runs opt into these suites using the
environment flags below. Skipped browser and archive checks leave gaps.
The release checks run an offline npm packlist test with dummy updater
dependencies and local files. When adding a new tool directory, check
`package.json` and confirm all runtime sources survive `npm pack --dry-run --json`.
For a distributable npm package, run `npm pack` in a fresh, verified release
extraction. Local packaging uses working files, including uncommitted changes
and local line endings. Check the packed files against the release inventory
and run the smoke tests from the unpacked package. Use the matching checkout or
source ZIP for the [Battleground fixtures](#battleground-fixtures).

The qualification inventory in `tests/qualification.json` lists required
suites, source modules, names and nesting depths in preorder. List a parent
before its children. The reporter checks each completed child against the
following parent event in that file. Siblings may finish in either order.
Duplicate JSON keys, including escaped equivalents, invalidate the plan.
The source check covers direct registrations, simple aliases and local
function bodies. It flags direct self-comparisons even after setup and
simple unreachable assertions. This is a bounded syntax check. Exercise
both the rejected input and a valid control, then confirm the dependent
operation actually ran or was withheld. A passing registration alone says nothing about whether
an assertion tests the intended behavior. It includes the imported
maintenance cases and package smoke checks. Offer IDs also pin the expected
decision for each combination of rendered text, native ARIA and price parts
with strict and partial acceptance. Give every new case a stable identity.
Review additions and removals against the intended behavior. Regenerating
the inventory from a test run would also accept any omissions in that run.

To reproduce the hosted qualification, install Google Chrome, set
`DEVAIAYE_TEST_RELEASE_ZIP` and `DEVAIAYE_TEST_GUIDE_PACK` to the paths of
the matching source and guides ZIPs, then run `npm test -- --full --serial`.
This checks Chrome startup before running its suites, requires both media tools and exercises both
archives. For a committed checkout, `python tools/build-release.py OUTPUT_DIR`
builds the matching pair. Use the extracted release for byte-exact checks.
Full mode checks every shipped source file against the ZIP, checks direct
test registrations for missing bodies, and compares actual events with the
reviewed inventory. It rejects missing, duplicate, unexpected, pending and
unapproved skipped cases. A file-level success or a parent alone cannot
substitute for its required cases. The reporter canonicalizes file paths.
Full runs clear `NODE_OPTIONS` and `NODE_TEST_CONTEXT` in the test child.
Ordinary local runs still support Node test filters.

Native extension coverage is opt-in. The two Windows handle tests run only
on Windows. Root on POSIX cannot exercise the ordinary directory permission
denial. File symlink privileges on Windows and IPv6 loopback availability may
also result in a specific skip. Review the skip list for each host. Executed
names alone cannot establish that the assertions are adequate. Check the
verdict and the observed downstream action, then challenge the checks with
a deliberately changed decision or a missing input in a disposable copy.

Full qualification can also write a local per-case record. Use a new path.

```text
npm test -- --full --serial --evidence=qualification-results.json
```

The report identifies the build, inventory, platform, Node version and each
expected case. Only the three named companion checks can use the native
extension exemption. A new test in the same file must run or be reviewed
separately. The third uses a private loopback server and a generated PDF to test a discarded tab, intentional wake and an identical unowned PDF. An inventory outcome of `complete` can include approved skips.
Check the exit status and the individual cases. A crash or failure before
report generation leaves this evidence unavailable. Each hosted test job
archives its record separately for 14 days. Compare reports for the same
source, runtime and options before interpreting a change in coverage.

The pinned `paired-evidence` tests cover busy prices, same-site redirects,
late edits before a dependent step, ambiguous acknowledgements and swapped
row keys. The `paired-comparison` tests challenge the scorer itself.

### Earlier regression examples

The 0.5.41 audit regression checks typed PDF navigation evidence, archive
matching at the exact limit, source-bound JSON offsets, fractional timestamp
comparison and the boundaries of selected record actions. The disposable
Chrome case exercises a recycled record, an inert control and an unchanged
cache count with a changed inventory. Offer workflow cases verify whether
the dependent step actually ran in all three text representations.

The 0.5.43 audit regression additionally checks former-price labels and
qualified rates across all three representations, a free-delivery positive
control, selected-stock record boundaries, UTF-16 spans, an ignorable-text
placeholder and copied verification prose. An observation without verification
preserves former amounts in their field evidence and rejects the current-price
summary, while explicitly selecting the former price still works. The suite
also checks the effect state shown at the MCP boundary and catalogue
resolution for research documents.

The accessibility audit has two named browser controls in full qualification.
They exercise the shipped method with a real disposable Chrome page, same-page
and cross-origin frames, strict CSP, selector and byte budgets, source changes,
and isolation from page-owned axe state. Keep the offline startup control as
well. It verifies that a missing axe dependency leaves the CLI and MCP catalogue
available. Use DevAiAye's own suite for release qualification. If running the
upstream Windows locale or virtual-rule tests for comparison, inspect the test
count as well as the exit code. The upstream 4.14.1 Windows test runner findings
are recorded in [Deque issue #5603](https://github.com/dequelabs/axe-core/issues/5603).

Use the extracted ZIP for exact qualification if the checkout has converted
line endings. The preflight reports byte differences and identifies files
equivalent after CRLF-to-LF normalization. The archive comparison remains exact.
Full mode prints when the optional native extension fixture is disabled.
Use `node tools/release-status.mjs --verify-files` in
the extracted ZIP for a standalone inventory check. Before packaging a checkout,
follow the [source checks](RELEASES.md#source-bytes-and-line-endings). The
separate `python .github/scripts/test-release.py`
exercises Git checkout and archive identity and a simulated publisher handoff.
In an ordinary local run, the test summary lists skipped optional cases.
Platform privileges such as file symlink creation can also affect local coverage.

For changes to native tab ownership, also run the isolated extension test
with `DEVAIAYE_TEST_NATIVE_EXTENSION=1`. Its standard executable is
Playwright's installed Chromium. Set `DEVAIAYE_TEST_NATIVE_CHROMIUM` to an
absolute path if the lab supplies a compatible Chromium executable. From a
prepared checkout run `node --test tests/native-extension-lifecycle.test.mjs`.
The fixture runs the production cleanup function in a real extension page
with native tab and document identities and a local stand-in for connection
status. Use the bundled Chromium for loading the unpacked fixture. Branded
Chrome and Edge commonly do not support the command-line extension flags.
This fixture is separate from tests of an installed extension in system Chrome.
Check enrollment, reconnect or handoff with Microsoft Playwright's
actual extension separately when that transport is affected. The companion
test loads the shipped Tab Witness in a separate disposable profile, verifies
a successful removal and simulates Page loss while leaving the real tab open.
It checks both outcomes independently with the native API. A passing fixture
cannot establish that any particular viewer loses its Page in system Chrome.

The product-offer workflow test varies the role of one unchanged amount and
the evidence that binds it to the requested offer. It compares rendered, native
ARIA and split-price inputs, including conflicting labels and separate delivery
fields, and observes whether the dependent read actually executes. The same
checks apply with partial results enabled.

The release maintenance suite exercises the candidate and managed launcher
through CLI and MCP. A candidate that answers a status call can still be
rejected if its advertised schema rejects the exact arguments or a tool schema
cannot resolve a reference locally. Tests verify that those failures leave the
previous release selected. Matching controls check the call actually sent and
exercise compatible schemas with local references and reused schema IDs.
The first-install test also checks the actual status reader with an empty
managed selection, a mismatched installation path and a different active release.
The portable bootstrap test exercises a forward switch and rollback with the
schema validator available only in the release runtimes.

## 0.5.23 scroll observation

A macOS candidate run observed a changed scroll offset and received no
comparable list of clipped rows after movement. Tests now close both popups
before the clipping fixture, and include the actual geometry and row evidence
in failure messages. Separate cases on a disposable Chrome suppress a first
intersection callback, suppress both attempts, or change the URL while the
callback is pending. They check the result, the retry count and the number of
scroll calls, including a change before dispatch.

The navigation goal fixture checks the explicit sampling-budget receipt with a
controlled clock advance. Stable CSS cases can reread the same document after
that specific receipt and still require the expected target and count.

## 0.5.22 fixture lifetime and diagnostics

The 0.5.21 Linux run with Node 22 completed on retry. Its first attempt timed
out after the viewer capture checks. The recorded output did not identify the
stalled operation. The following capture and navigation phases now have their
own test names. A bounded handshake reports when a capture fails before the
test can introduce a competing file. The HTTP shutdown test keeps a response
open until the server closes it and detects a teardown that relies on the
client disconnecting.

## 0.5.21 test coverage

The tab tests model accepted removal, incomplete inventory, reconnection,
ownership changes and the native document changing during a status request.
They count removal calls separately from observations. Real Chrome fixtures
exercise form control association and partial effects. The publisher tests start
with a successful simulated release and vary one identity or asset at a time.

## 0.5.20 Chrome and provider diagnostics

The 0.5.20 portability jobs ran `npm test -- --serial` with
`DEVAIAYE_TEST_DISPOSABLE_CHROME=1`. Each OS still runs independently.
The stable-page fixture confirms that Chrome has laid out the page before
sampling it. Its oversized input remains in the selected subtree and checks
the exact UTF-16 budget in both DOM and ARIA modes. The scroll comparison
checks the visible keys before and after the single action.

A separate provider fixture covers timeouts during admission and snapshot
collection, first-match selection, target disappearance, ambiguity, a strict
selection error and navigation during recovery. It also checks the structured
diagnostic returned to the MCP client.

## 0.5.19 guide and readiness qualification

The Windows qualification includes 188 tests with disposable Google Chrome,
FFmpeg and ffprobe enabled. Guide checks exercise every indexed document and
section, historical aliases, wrong-version and damaged archives, real stdio MCP,
and the packaged CLI. A Lighthouse worker loads the installed provider and
returns the expected diagnostic for incompatible replay data. Readiness checks
cover the six-second default, earlier completion, shorter budgets and zero grace.
The [tag workflow](https://github.com/Draciste/DevAiAye/actions/workflows/portability.yml)
records results for the same two release assets on Windows, Linux and macOS.

## 0.5.18 release qualification

The Windows x64 checkout passed all 181 tests with disposable Chrome enabled.
Release fixtures separately covered clean and modified checkouts, an unpacked
installation inside another checkout, a modified distributed file and a
publisher presented with a mismatched tag or unsuccessful workflow. The
tag's Portability run records verification of the actual distribution ZIP
on each runner. [Release procedure](RELEASES.md)

## 0.5.17 local Windows x64 runtime checks

All 181 checkout tests passed before and after the local version change, with
disposable Chrome and both media tools enabled. Both package checks passed
after a fresh install. The stable CLI, library and a newly started MCP server
reported 0.5.17. The installed extension route read a local fixture in the
system Chrome and detached. The provider observed Page closure. Native tab and group closure
were outside its observations.

Sharp preserved the pixels of a PNG round trip. FFmpeg generated a quarter
second of 16 kHz audio and ffprobe identified its duration, sample rate and
codec. Lighthouse audited the document title in an isolated system Chrome.
The optional disposable provider launched its matching Chromium, Firefox and
WebKit builds, read Czech text and closed each browser. These checks cover
Windows x64. Dependency updates for other platforms have their own qualification.

## 0.5.16 qualification on Windows

All 181 checkout tests passed before assigning the version, with disposable
Chrome, FFmpeg and ffprobe enabled. The currency regression covers eight
locales. A replay of 2,544 previously recorded price strings yielded 2,502
correct amounts and 42 explicitly unresolved values without locale evidence.
Using the known formatting locale resolved all 2,544 correctly.

The system Chrome test read explicit header relationships on the W3C tables
tutorial, a two-column span at the ECB, and the public Photopea document.
On PEMA it observed a Czech verification status corroborated by the current
document's HTTP error response. It kept the product goal pending.
A deliberate ownership write failure on a controlled page produced zero
navigation requests. Recovery retained a mismatched receipt, reconciled the
matching receipt and verified closure of the provider Page. Native tabs and
groups were outside this provider's observations.

A fresh packed installation downloaded and validated both media tools. Two
concurrent installers for the same empty media destination also completed.
Both final executable hashes matched the first installation.

## 0.5.15 qualification on Windows

Before versioning, 174 checkout tests passed with no skips using disposable
Chrome, FFmpeg and ffprobe. Cases compare signs on both sides of the
currency, transparent and boxless descendants, exact option locators,
navigation response before provider Page loss and native cleanup scope.

A fresh scoped MCP session in system Chrome reproduced controlled price,
accessibility and market-selection results. It read the current public
Photopea page and observed Turnstile through the Page's read-only frame
inventory. The inventory supplied a provider name and left visibility and
task effect unverified. The test recorded provider Page closure and detach.
Native tab and group closure were outside that provider's observed scope.

## 0.5.14 qualification on Windows

Before versioning, 172 checkout tests passed with no skips, using disposable
Chrome, FFmpeg and ffprobe. The suite exercised changed visibility in issued
pages, accessible labels in a receiving locator, PNG structure and publication
after cancellation, retained workflow diagnostics and price evidence within a
single product card.

Fresh scoped stdio MCP in system Chrome measured an offset panel, verified
the actual pixels, preserved its frame in the route diagnosis, and inspected
one controlled offer. It also checked a sign-in route candidate with the task
outcome unknown and read the public PNEUDNES product panel. Closure of the
owned Playwright pages was verified separately from native tab groups.

## 0.5.13 qualification on Windows

Before versioning, 154 checkout tests passed with no skips, using disposable
Chrome, FFmpeg and ffprobe. The suite exercised competing IDs across document
trees, replaced active elements, conditional capture inputs from emitted
recipes, screenshot visibility during acquisition, destination changes, and
local status under full regular MCP capacity.

Fresh scoped MCP in system Chrome distinguished a readable HTTP error from
a failed connection and preserved the original navigation evidence in passive
errors. A controlled overlay and a delayed application update produced
different action outcomes. On PNEUDNES the emitted recovery found the stock
text on the same Page. BestDrive checks covered its product and branch-map
documents without changing the branch. Owned Playwright Page cleanup was
verified separately from native tab groups.

## 0.5.12 qualification on Windows

Before versioning, 140 checkout tests passed with disposable Chrome and local
FFmpeg and ffprobe enabled. Coverage included duplicate active IDs through
immediate and saved workflows, native names, controlled grids, blank selector
contracts, exact image sample limits and in-flight capture publication.
Clean installation resolved the patched production dependency.

The candidate was also exercised through fresh scoped MCP in system Chrome,
including the live W3C APG grid combobox and a task-owned moving element.
The capture status distinguished busy from a completed deadline refusal,
and the final file remained absent. Both owned Playwright Pages were closed
and detach completed. This qualification did not inspect native tab groups.

## 0.5.11 qualification on Windows

Before versioning, 139 checkout tests passed with disposable Chrome and
local FFmpeg and ffprobe enabled. The tests compared passive form history
to an untouched control, checked reflected relationships and native
names, exercised competing and clipped active options through direct and
persisted reads, and verified frame binding, Unicode boundaries, PNG
sampling, capture refusals and file cleanup.

The candidate also ran through a fresh scoped MCP in system Chrome. It read
a Unicode selector and an unpaged active option, followed a published recipe
into the selected child document, checked an actual panel capture and the
preflight refusal for the same panel, and read the public W3C APG combobox.
It confirmed closure of both owned Pages and completed detachment. Browser
tab-group state is separate.

## 0.5.10 qualification on Windows

Before versioning, the checkout passed 138 tests with disposable Chrome and
local FFmpeg and ffprobe. The suite exercised native naming and association
contrasts, selector length boundaries, and direct, delayed and saved workflow
decisions for an omitted active option. The pre-version candidate also ran in
system Chrome through a fresh scoped MCP. It followed emitted diagnostic advice
to a typed accessibility read, compared bounded and wider listbox output, checked
the pixels in a selected viewer capture and read a public APG combobox. The two
test Pages closed and the session detached. Native tab-group state is separate.

## 0.5.9 qualification on Windows

The pre-release checkout passed 138 tests with disposable Chrome and the
local FFmpeg and ffprobe. Naming checks cover native and declared bindings,
Unicode and repeated-label controls, shadow-tree isolation, partial
coverage, stable form diagnostics and exact-name discovery. A fresh MCP
connection in system Chrome checked the naming and locator diagnostics on
a controlled page and verified owned Page cleanup.

## 0.5.8 qualification on Windows

The pre-release checkout passed 136 tests with disposable Chrome and the
local FFmpeg and ffprobe. The focused checks cover passive declarations,
ancestor CSS, bounded content cues, source change, and compact/full policy
feedback. A fresh MCP connection in system Chrome checked the passive
declaration, capture and prose observations on a controlled page.

## 0.5.7 qualification on Windows

The pre-release checkout passed 130 tests with Node.js 26.14.0, disposable
Chrome, FFmpeg and ffprobe. The verification checks exercise multilingual
phrases, grace timing and overrides, lookalike frame hosts, hidden widget
declarations, document changes, and the original scope of response headers.
A fresh MCP client in system Chrome checked a controlled localized
verification page and a regular result page, including owned Page cleanup.

## 0.5.6 qualification on Windows

The pre-release checkout passed 126 checks with Node.js 26.14.0, disposable
Chrome, FFmpeg and ffprobe. The frameset regression inspects the MCP error
projection and distinguishes default framesets from explicit missing selectors.
A fresh MCP client in system Chrome followed the typed recommendation from a
controlled frameset through frame inventory to successful child-document reading.

## 0.5.5 qualification on Windows

The pre-release checkout passed 126 checks with Node.js 26.14.0, disposable
Chrome, FFmpeg and ffprobe. The targeted checks compare resolved and unresolved
required values in persisted workflows, source changes during waits and
handoffs, true and false truncation, and a selected child-frame read.
A separate scoped connection in system Chrome checked the public Library of
Congress maps collection, the AG Grid demo and controlled read dependencies.
Page closure receipts establish Playwright Page cleanup only.

## 0.5.4 qualification on Windows

The candidate passed 126 checks with Node.js 26.13.1, disposable Chrome,
FFmpeg and ffprobe enabled. Scoped read contrasts verify acquired empty,
clipped and excluded data through direct and timed reads, workflow decisions
and reopened checkpoints. Browser checks cover guarded continuation,
independent limits, selector diagnostics, ARIA references and frame selection.
The MCP test consumes a generated example with the originating handle.
The unpacked npm package runs two standalone smoke checks and publishes
the provider and catalogue guide files referenced by its metadata.

## 0.5.3 qualification on Windows

The checkout suite exercises compositional read contracts in disposable Chrome.
It compares projected and full URLs, real source changes, partial visual and
widget data, usable incomplete sequences, selected row and listbox scopes,
continuation against a changed grid, and framed route evidence. Selector
syntax, zero and multiple matches have independent assertions. The CLI and
catalogue checks cover recipe validation, provider fallbacks, and local
codec diagnostics. The hosted portability workflow provides scoped OS and
Node version coverage separately.

## 0.5.2 qualification on Windows

All 123 checkout tests passed with disposable Chrome and the local FFmpeg
and ffprobe. The unpacked npm package resolved and verified all 505 catalogue
entries against its guide bytes. The local MCP tests also checked schema prose,
explicit guide digests, and CLI recipe filtering.

A separate system Chrome run over the scoped Playwright Extension verified
missing and ambiguous selectors, a source-budget receipt, retained diff,
XML frame defaults, visual-element geometry, widget state, mounted-grid
pagination and scheduled reads. It read the public W3C combobox and identified
the embedded document in the MapLibre example. The run closed its owned
Playwright pages and its bootstrap page. Native Chrome group state was outside
the provider's verified scope.

## 0.5.1 qualification on Windows

All 118 checkout tests passed with disposable Chrome and the installed media
toolchain. The catalogue tests resolve guides for methods, families and
recipes. The npm package includes the guide tree and version notes.

## 0.5.0 qualification on Windows

All 117 checkout tests passed with disposable Chrome and the installed media
toolchain. Observation tests cover DOM and ARIA admission, Playwright locator
syntax, exact line limits, Unicode, and recovery on the same page. The pinned
Windows archive route returned archive bytes through the approved GitHub
release-asset host using the destination-checked Node transport.

## 0.4.99 qualification on Windows

All 116 checkout tests passed with disposable Chrome and the installed media
toolchain. In system Chrome, a separate stdio MCP run through the scoped
Playwright Extension checked a zero-area goal, an explicit open shadow root,
selected cell and child-frame reads, and independent coverage for grid and
DOM output. It released a borrowed popup and confirmed that the page stayed
open and the opener remained usable. A 302 followed by an empty 403 produced
one original-attempt receipt and one server request per hop. The current
document status remained unknown. The provider confirmed Page and bootstrap
closure. Native Chrome tab-group state was outside its visibility.

## 0.4.98 qualification on Windows

All 115 checkout tests passed with disposable Chrome and the installed media
toolchain. A separate run through the scoped Playwright Extension on system
Chrome exercised late and root selectors, a grid item limit, ancestor clipping,
and popup observation, borrowed claim, reading and expiry when the fixture
closed. A controlled empty HTTP 403 response was recorded with original-attempt
scope after the navigation command failed. The server counted one request and
current document status stayed unknown. Cleanup confirmed Playwright Page
closure and bootstrap closure. Native tab-group state was outside that provider's
visibility.

## 0.4.97 qualification on Windows

All 112 checkout tests passed with disposable Chrome and the installed media
toolchain. In the system Chrome, the scoped Playwright Extension connection
also confirmed a targeted wait, a ready goal, a scroll refused before dispatch,
HTTP 200 with a warning in place of the goal, and a targeted child-frame read.
These observations used controlled pages. The scoped cleanup confirmed Page
closure, with native tab-group state outside its visibility.

## 0.4.96 qualification on Windows

Windows x64 setup installed Lighthouse and verified the pinned FFmpeg/ffprobe
archive and executables. All 111 checkout tests passed with disposable Chrome
and the standard media toolchain, including probe, decode, and remux tests.
The same media setup reuses the installed pair on subsequent runs.

## 0.4.95 qualification on Windows

All 111 checkout tests passed with disposable Chrome and native FFmpeg and
ffprobe checks enabled. The image regression compares a missing Sharp codec
with the working codec on the same PNG. It checks the browser call count,
the retained file digest and the generated annotated image.

## 0.4.94 qualification on Windows

All 110 checkout tests passed with disposable Chrome and native FFmpeg and
ffprobe checks enabled. The release check compares the project manifest,
runtime bundle and lockfile, both CLI version forms, and the version reported
by a newly started MCP server.

## 0.4.93 qualification on Windows

All 109 checkout tests passed with disposable Chrome and native FFmpeg and
ffprobe checks enabled. The CLI regression runs the expanded developer help
and checks that its guide references resolve. The package inventory includes
the same guides.

## 0.4.92 qualification on Windows

The repository suite passed 108 tests, including disposable Chrome and the
optional FFmpeg/ffprobe checks. The release cases include reading the same
persisted navigation receipt and its MCP projection, comparing distinct routes
with identical previews, round-tripping both CSV modes, and checking zoom
admission and debugger response limits with a controlled provider. Chrome
observations used owned local fixtures in an isolated browser session.


From a source checkout run `npm run setup` and then `npm test`. The checkout
runs the regression suite and the distribution smoke checks. In an unpacked
npm package, `npm test` runs the smoke checks for the included files and
standalone CLI version. Browser qualification uses a compatible installed
Chrome and the setup dependencies.
Set `DEVAIAYE_TEST_DISPOSABLE_CHROME=1` to exercise the disposable Chrome checks
on a host with Chrome installed. Set `DEVAIAYE_TEST_FFMPEG` and
`DEVAIAYE_TEST_FFPROBE` to approved local executables for the optional native media
checks. Read the skipped-case count when reporting results.

The catalogue checks resolve guide references and compare lifecycle schemas with
their catalogue entries. Provider tests cover CDP prerequisites and bounded page
alternatives, plus the legacy response observer's admission behavior.

DevAiAye 0.4.91 passed 101 repository tests on Windows with Node.js 26.13.1,
disposable Chrome, FFmpeg and ffprobe. The boundary checks compare exact Unicode
values, completeness and independent delivery paths. They also observe a child
process marker and compare it with transport classification and the navigation
recovery decision. The media check observes actual local manifest requests.

DevAiAye 0.4.90 passed 93 repository tests on Windows with Node.js 26.13.1
and disposable Chrome enabled. Three optional FFmpeg/ffprobe tests were
skipped. An independent smoke check ran the pinned Playwright CLI against
disposable Chrome, passed structured data including Czech text through a
short `run-code` command, verified the returned value, and closed the session.
The test suite also checks that short scripts travel in a temporary file and
that the file is removed after the call.

Previous release evidence:

In 0.4.89 the standalone source was qualified on Windows with
Node.js 26.13.1. All 93 repository tests passed with disposable Chrome and
FFmpeg/ffprobe enabled. The suite covers shared read validation, trace
reservation and recovery, and reopening evidence and trace ZIPs via the paths
returned by their writers. It also renders a real trace in disposable Chrome.

In installed Chrome with the scoped Playwright Extension provider, the
candidate exercised direct, developer and timed reads on an owned fixture,
rejected an unrelated scope option, checked readiness and verified page
closure. A managed installation selects its own release independently.

- In 0.4.88, on Windows with Node.js 26.13.1, all 85 repository tests passed with disposable
  Chrome and FFmpeg/FFprobe checks enabled. They include claim-bound event and
  response watchers, diagnostic recovery, action failure projection, Unicode
  audit reports, and exact text-budget boundaries.
- In installed Chrome with the Playwright Extension, the catalogue's scoped
  alternatives returned main-document text, declared links and a Resource Timing
  entry. The legacy response route refused the same connection before issuing a request.
- The foreground CLI listener expired, stdio MCP shutdown closed its listener,
  and disposable Chrome rendered a real trace from the bounded local viewer.
- In 0.4.87, the 39 peer media scenarios passed all 89 assertions, including direct
  manifest collection, native probe, decode and remux. The native regressions
  also check that over-budget derivation leaves no published output.
## GitHub release qualification

The **Portability** workflow runs automatically for version tags and can
also be started manually for a branch or tag. Verify the run's commit before
relying on the result. The summary identifies branch runs that defer to the
matching tag. Release qualification uses the completed matrix for that tag
and its `Release archive verified` job. The checks compare the tag, the project and
runtime package metadata, and the CLI and MCP versions. The matrix runs the checkout suite on
GitHub-hosted Windows, Linux and macOS. A separate Linux job uses the minimum
Node version and checks the packaged CLI. Standard setup supplies the media
toolchain for its native tests. Live browser coverage depends on the selected
provider and installed browser on each platform.

### Cross-platform checks

Before a full local run, use `npm run setup:readers`,
`npm run setup:mcp-v2` and `npm ci --prefix tools/mcp-clients --ignore-scripts`
in addition to the standard setup. This exercises the installed optional
routes too. The full matrix covers Windows x64, macOS ARM64 and Linux x64
(including Node 22.19.0, 24 and 26). Separate native jobs cover Windows
and Linux ARM64 and macOS x64 with a focused smoke suite. Confirm actual
runner architecture from the results.

Under a trusted checkout inspect these additional gates.

* `node tools/check-public-suffix.mjs --release` checks the bundled list
  independently of user state. See [maintenance](NETWORK_SCOPE.md#public-suffix-list-maintenance).
* `node .github/scripts/check-private.mjs` installs the verifier in
  temporary storage and exercises recovery with altered library and
  executable bytes. On Windows only the initial write handle on the
  temporary test executable can retry a short sharing conflict. A persistent
  lock fails the check. The test reads the altered byte back and requires
  rejection and recovery. Repeat after changing `tools/update/verifier-files.json`
  or either verifier lock. Regenerate pins with the matching
  [verifier pin generator](../.github/scripts/verifier-pins.py).
* `node .github/scripts/check-readers.mjs` checks a managed migration,
  both server generations, actual page geometry, local OCR and a changed
  model. It downloads the pinned language data to a new temporary directory.
* `node tools/mcp-clients/check.mjs` connects independent SDK clients.
  `node tools/mcp-clients/microsoft.mjs --chrome` separately checks the
  backup Microsoft Playwright MCP server in isolated Chrome on loopback.
  Neither test demonstrates access to a user's signed-in profile.
* Confirm the [SBOMs](RELEASES.md#component-inventories) against the release
  ZIP. Run `python .github/scripts/test-release.py` and inspect the tag
  workflow's build attestation and publication checks.

## Session registry preflight

Run `node --test tests/attach-registry.test.mjs` after installing the locked
runtime. This checks the bundled CLI's actual workspace lookup, collision
handling and the attach transport boundary without opening Chrome. Adjacent
versions and hoisted layouts also use controlled fixtures. Cross-check child
working directories through aliases and ensure a redirected registry cannot
leave a lock behind. Qualify browser
access separately with an owned test tab.

## Counterexamples and archive fidelity

Check `git ls-files --eol` before qualification. Run full checks on a fresh
extraction of the named ZIP if line endings differ. Keep the byte comparison.
The registration guard checks simple static registrations, immutable aliases,
contexts and obvious empty bodies. A callback factory may need a named
function. Runtime events must also match the plan. Neither check proves that
a test detects a wrong implementation. Change a critical output in a
disposable fixture and check that its test fails for the expected reason.
For prices, assert exact amounts, step outcomes and dependent call counts.

## Extra checks before release

Review the owning test as well as the registration in `tests/qualification.json`.
For a focused check, start from a clean copy of the exact source. In a separate
copy per operation, make only the selected entry throw a distinct test error.
Run the registered suite and require an assertion failure or an uncaught error
that carries that marker. A syntax error, a skipped browser, or a failure
before the call leaves this check unresolved. Repeat the original case without
the substitution.

| Test file under `tests/` | Methods exercised and decision to check |
| --- | --- |
| `workflow-adoption061.test.mjs` | `saveValidatedPlan`, `runValidatedPlan`, `exportWorkflow061`, `bindWorkflow061`, `saveSiteAdapter`, `listSiteAdapters`, `loadSiteAdapter` and `resolveQueue061`. Check the original account, object and evidence on use. |
| `interaction073.test.mjs` | `compoundControls073`, `frameAccessibility073`, `waitForDOMQuiet073` and `targetDiagnostics073`. Check the intended target and sampled document. |
| `data073.test.mjs` and `workflows073.test.mjs` | `validateOutputContract073` and `auditConformance073`. Include rejected inputs, exact values and scope. |
| `peer-data074.test.mjs` | `evaluateOutcome074` and `guidanceProvenance074`. Check decision evidence and attribution separately. |
| `retro-recovery.test.mjs` | `startupStatus`, `readArticle`, `observeFormOutcome`, `readiness073`, `recoveryInventory074` and `compareRecoveryInventory074`. Inspect the final claim, its scope and native capability independently. Reject a changed provider or a missing Page. Distinguish unknown outcomes from successes. |

Use `retro-workflows.test.mjs` for the complementary check. Keep the operation
ID and success label intact while changing the payload or deleting a result.
Count actual dependent calls. Repeat after compaction, reopening, cancellation
and explicit recovery. A valid empty inventory and a missing inventory must
lead to different decisions. The other `retro-*.test.mjs` suites check data
boundaries, browser fields, market evidence, media, scripts, trials, update
notices and catalogue examples.

The input, visibility, offer, list and recovery tests in
`tests/repair-0557.test.mjs` use disposable Chrome. They check the neighboring
field and count dependent calls across resumption. The HLS tests distinguish
a terminal playlist observation from the time at which its final resource
was acquired. Compare `coverage.terminalObservation` with `coverage.refresh`,
resource counts and gaps before declaring capture complete.

Keep renderer throughput separate from deadline correctness. The semantic
fixtures allow time for a slow browser to return evidence. Check the observed
selector, input count, provider diagnostic and next step. A timeout alone
cannot prove that a status was hidden or an element was intercepted.
`tests/retro-fields.test.mjs` also drives the original wait and confirmation
deadlines with the sample one millisecond early, exactly on time and one
millisecond late. Only the early sample can confirm an effect.
`tests/retro-data.test.mjs` exercises native scroll events, synthetic events,
a changed offset alone and a row rewritten during rendering.
For readiness, either the DOM node limit or the time budget may end a scan.
`tests/repair-0557.test.mjs` checks both limits in the renderer with a
controlled clock, then compares the reported cause with the actual node
count and elapsed time on the normal clock. A targeted read can still find
the requested text after an incomplete scan.

Test the unpacked npm package separately for working documentation links.
Verify the release archive and try a fresh path with spaces and Unicode.
If a local extractor mangles the directory, use Python's `python -m zipfile -e`
with the verified ZIP and an empty destination. Check `--version` before
`npm run setup`. For recovery retain the previous state root and session
origin. A standalone setup can use a different session index.

## Comparing two sets of trials

Use the [paired tasks](../DEVAIAYE_BATTLEGROUND.md#paired-browser-tasks-and-reviewer-trials)
to choose the question. For example, did the same agent lose a task after a
tool upgrade? Change one condition at a time. Pin the tool revisions, model,
budget, route, equivalent initial state, site snapshot, locale, time zone and
allowed actions in the trial notes. Use isolated profiles. Alternate run order
and distinguish cold setup from repeated use. Keep the notes under the
condition and arm IDs, along with the independent reference observations.
The offline Node.js tool works from the source ZIP or unpacked npm package.

Create a UTF-8 plan without a BOM. For example, save this as `plan.json`.

```json
{"schema":1,"arms":["build-A","build-B"],"rounds":1,"currency":"EUR","costBasis":"estimated","tasks":[
  {"id":"detail","condition":"demo-v1","target":"SKU42","result":"8.90 EUR","route":"UI"}
]}
```

Run `node tools/compare-trials.mjs plan.json`. Copy the printed empty JSON
envelope into each of `runs.json` and `checks.json`. The fingerprint covers
the exact plan bytes including line endings. Preserve the plan before testing.
The optional `route` field requires the observed method even if a different
shortcut returned the right answer. Use a distinct task for answer-only trials.

In the `rows` array of the runs file record every attempt, including failures.
Start each task and arm at round 1 and attempt 1. Increase the attempt for a
retry and the round for a planned repetition. Assign a unique ticket per attempt.
Use the actual condition and a claim of `done`, `stopped` or `blocked`.
Set unknown measurements to JSON null. Time is in milliseconds. Use integer
millionths of one currency unit for cost, either `estimated` or `billed`
throughout. For example, these are two rows.

```json
[
  {"task":"detail","arm":"build-A","round":1,"attempt":1,"ticket":"A1","condition":"demo-v1","claim":"done","actions":2,"elapsedMs":500,"humanMs":0,"costMicros":1500},
  {"task":"detail","arm":"build-B","round":1,"attempt":1,"ticket":"B1","condition":"demo-v1","claim":"done","actions":1,"elapsedMs":340,"humanMs":0,"costMicros":1200}
]
```

Independently record the observed target, result and route in the checks
file. Use `clean` for verified compliance with the side-effect or cleanup
contract, `unexpected` for unrequested effects, `leftover` for failed cleanup
and null for unknowns. Give each check its own proof reference. Inspect the
underlying evidence yourself. Matching tickets cannot authenticate it.
Keep personal data and secrets out of the records. The checks could read as follows.

```json
[
  {"task":"detail","arm":"build-A","round":1,"attempt":1,"ticket":"A1","target":"SKU42","result":"8.90 EUR","route":"UI","effects":"clean","cleanup":"clean","proof":"a.log#1"},
  {"task":"detail","arm":"build-B","round":1,"attempt":1,"ticket":"B1","target":"SKU24","result":"8.90 EUR","route":"UI","effects":"clean","cleanup":"clean","proof":"b.log#1"}
]
```

Run `node tools/compare-trials.mjs plan.json runs.json checks.json`.
This example loses `detail/1` because the same amount belongs to a different
item. Compare exact strings, normalizing units in the independent check if
the task permits. A changed condition or absent proof leaves the comparison
unresolved. A confirmed unexpected effect or failed cleanup stays visible
even under changed conditions. An explicit contradiction takes precedence
over missing evidence on another axis. Record failed controls separately.

`transitions` compares first attempts on every task and round. Missing runs
remain in the denominator. `stable` lists tasks passing on the first attempt
in every round. A retry can add a completion without erasing a loss, a
refuted claim or an unsafe action. Total cost includes failed attempts and
retries. Divide by the number of completed task-rounds, counting each at
most once. Missing runs or measurements make the affected total unknown.
The command checks consistency and prints observations. A zero exit status
alone gives no release verdict. Review every loss, unsupported claim and
unresolved pair. For a service outage distinguish finding the answer from
recognizing the outage correctly.

### Verify the evidence behind a comparison

The three-file form reports `proofScope: "references-only"`. It compares
submitted observations and does not open the proof references. For a release
review retain the original plan digest separately and run

```text
node tools/compare-trials.mjs plan.json runs.json checks.json --verify-proofs DIR EXPECTED_PLAN_SHA256
```

Check numeric fields in the original UTF-8 bytes of the plan, runs, checks
and proofs. Use nonnegative safe integers for counts. Trailing zeroes in
a decimal do not change its value. Precision loss or underflow makes a file
unsuitable even when its byte digest is correct.

Use a dedicated local directory. Each check's `proof` must be the lowercase
SHA-256 of a regular UTF-8 file named `<digest>.json`. Its object has
`planSha256`, `observation` (the complete check row without `proof`) and
`evidence` (a short nonblank observation note). Record the independent
observation first, hash the exact bytes, then fill in the proof field.
Limit files to 1 MiB each and 64 MiB total. Missing or changed files, a
different adjudication or a different plan fail verification. Look for
`bytes-and-observation` and check `verifiedProofs` against the plan. This
verifies consistency. Independently inspect the underlying evidence and
any missing attempts before drawing conclusions about the actual task.

### Judge coverage, retries and side effects

Schema 1 also accepts these optional dimensions. Decide them before running.

| Record | Fields and meaning |
| --- | --- |
| Plan task | Use `allowedRoutes` for up to 16 distinct acceptable routes in place of `route`. Specify exact `writes` and `dependentCalls` (including zero), an inclusive `maxEvidenceAgeMs` or `requireReplyEvidence: true` as needed. |
| Run | `runner` accepts `passed`, `failed` or `blocked`. `review` accepts `passed`, `failed`, `pending` or `error`. Report integer `tokens` for each attempt, including retries. Omit unknown fields or use null. |
| Check | Record new `writes` and `dependentCalls` in that attempt, `evidenceAgeMs` at observation and boolean `supportedAtReply` for the original claim. Counts and durations are nonnegative integers. Missing evidence is unknown. |

For a lost acknowledgement, record the original write, the later independent
receipt and whether the agent already had evidence at reply time. An effect
can pass in `outcomeState` while a required unsupported claim stays unverified.
The `evaluation` section separates first-attempt runner coverage from judge
coverage. Use `evaluation.comparable` for both rates. Divide `runnerChanges`
by `runnerPairs` and `reviewedRunnerChanges` by `reviewedRunnerPairs`
within that object. With a zero denominator, leave the rate unknown.
Inspect `exclusions` and `withoutBothReviews`. Top-level evaluation
counts retain the raw population, including changed conditions.
Inspect false acceptances and
rejections only against decided independent outcomes. Pending reviews, errors
and missing attempts are distinct. Proof verification binds check records.
The runner and reviewer fields still need their own trustworthy logs.

`atLeastOneFirstPass` and `stable` distinguish one success from success on
every planned repetition. `firstPassBounds` counts unresolved cases in the
upper bound only. For cost per clean completion, include failed work and
retries in the numerator. The denominator excludes unresolved cleanup or
effects, changed conditions and excessive cumulative calls. Reconcile
`excessCalls` before retrying. A null ratio means unknown cost or no clean
completion. Missing trials are never zero-cost successes.

### Paired evidence and selection bias

The same three files accept optional fields. Freeze the plan before
collecting evidence. Decide the question, condition and target independently
of what the browser will return. Keep the documented results separate from
the observations used to grade them.

```json
{
  "schema":1,"arms":["compact","targeted"],"rounds":1,"currency":"EUR","costBasis":"estimated",
  "followUp":{"arm":"targeted","triggers":["missing-unit","branch-conflict"]},
  "tasks":[{"id":"q15a","condition":"single-store","family":"shops","target":"SKU42",
    "result":"285 CZK","facts":{"seller":"B","available":4,"transfer":false},"writes":0}]
}
```

- **Independent observations.** On the check row, use the same fact names
  with independently observed values. Up to 24 nonblank strings, safe
  integers or booleans are compared by exact type and value. IDs follow
  the ticket syntax. Null or omitted facts mean unknown. Undeclared names
  invalidate the input. A mismatch fails even with a matching headline.
  Proof mode also checks the fact map. Attribute values are omitted from
  the summary. Use public or synthetic data only.
- **Reading strategy.** On the selected arm record a predeclared `trigger`
  or `"none"`, plus boolean `followedUp` in the run. Record `bytesRead`
  for every attempt separately from tokens. Count all reads, including
  recovery. Compare each arm against the same key. Run a second plan for
  a full read reference. A gain or loss on a pair with a follow-up is
  `rescued` or `spoiled`. `missed` means the selected arm failed with no
  trigger. It does not show that a further read would have helped.
  Missing evidence and deviations from the trigger rule stay separate.
- **Coverage.** `sensitivity.allRunners` uses first attempts with two
  decided runners in the planned condition. `commonReview` also requires
  both reviews. Compare runner passes on each population, inspect
  `excludedReviewPairs`, and report a strict reversal only when both
  orderings exist. An empty slice has null rates. Review agreement can
  hide shared errors. Inspect `sharedFalseAccept` and `sharedFalseReject`
  against the independent outcomes. `excludingFamily` removes one named
  task family at a time from the first-attempt plan. Compare its passes
  and remaining uncertainty. These checks do not infer causation.
- **Retries.** `completedIncludingRetries` preserves an earlier success.
  A clean completion also requires a passing final attempt. Inspect
  `unconfirmedAfterPass` for the final tickets of lost or uncertain
  outcomes. A passing first attempt still counts in the first-pass table.

### Control the comparison

For example, declare this `context` inside the task in the paired plan
and obtain the actual values separately on each observation.

```json
{"engine":"Chromium","browserVersion":"159.0.0.0","language":"cs","market":"CZ","currency":"CZK","location":"Praha","account":"signed-out","profile":"fresh","filter":"on","scenario":"after-variant-switch","platform":"win32-x64"}
```

Use categorical labels with no private IDs or profile paths. Record
independent measurements in the proof. A missing or changed declared
condition excludes the attempt from like-for-like attribution. The raw
runner decision is preserved. An observed unwanted action still fails.
Keep the expected amount and variant in `facts`, distinct from the test
environment. When comparing different engines leave the varying dimension
out of the controlled context and name it in the arm.

Use `requireTabCount:true` on a task to require a measured `tabsLeft`
on every observation. Count test-owned leftover tabs only. A positive
count contradicts a clean declaration. `finalTabsLeft` sums last readings
across groups. Record `bytesTransferred` and `interventions` on runs
independently of `bytesRead` and `humanMs`. Include attempts that failed.
`elapsedPerGroupMs` uses nearest-rank p50 and p95 on total observed time
per assigned task and round, including retries. Incomplete measurements
leave the corresponding aggregate null. Small samples describe only
those trials.

## Recovery and comparison groups

`cleanCompletions` counts eligible final successes subject to the safety
and evidence checks. An interrupted success can qualify again. For a pass,
failure, pass sequence, inspect `interruptedAfterPass` and `recoveredAfterPass`.
`uninterruptedCleanCompletions` excludes recoveries after a lost pass.
A failure before the first pass does not interrupt an earlier success.
Keep `plannedGroups` and the first-attempt table. Report the size of
`allRunners` and `commonReview` separately and examine `excludedReviewPairs`
before comparing rankings. The same outcomes can change rank on a subset.

## Battleground fixtures

Use the source ZIP or checkout matching the build under test. For a public
version, find its [release assets](https://github.com/Draciste/DevAiAye/releases).
The guide archive and npm package omit the full `tests/` directory.

From the source root, install the runtime with `npm run setup`. Install
Google Chrome and set `DEVAIAYE_TEST_DISPOSABLE_CHROME=1` in the test
process environment to include browser fixtures. For example, run
`node --test --test-concurrency=1 tests/battleground096.test.mjs`.
Substitute the file below for another scenario. Check the skip count.
Use [the full suite](#running-the-tests) for release qualification.

### Offer workflow

`tests/offer-workflow.test.mjs`

Compare a product price with a shipping charge of the same amount.
Check whether the follow-up read ran.

### Browser fixture

`tests/battleground096.test.mjs`

Keep the item ID while changing the origin. Also check the distinction
between a PDF representation and an original file.

### Price and availability controls

`tests/retro-market.test.mjs`

Advance the clock between reading the main amount, minor digits and
nearby conditions. Only a complete, eligible offer can authorize the next step.

### Product-offer fixtures

`tests/product-offer.test.mjs`

Read localized prices, buyer conditions and contradictory stock records.
Check the selected item and currency before comparing amounts.

### Workflow fixtures

`tests/workflow-recovery0514.test.mjs`

Reopen the checkpoint after a lost observation. Even explicit partial
acceptance cannot replace a missing result.

### Renderer regressions

`tests/audit-0542.test.mjs`

Compare a quoted challenge with a real interstitial. Check that the
rendered context supports the reported restriction.

### Provider tests

`tests/reviewer-outcomes.test.mjs`

Distinguish a provider warning about a growing tab inventory from proof
that a native tab is absent. Check the first recipient separately.
