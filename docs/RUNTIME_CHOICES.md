# Runtime choices and fallbacks

Use `npm run setup` in the selected release directory. Keep optional npm
platform packages enabled. Leave the existing browser profile under its
owner's control. The default setup includes both Microsoft Playwright
tools, the full Playwright library, the project's default MCP server
dependencies, Google Lighthouse and the private media pair.

## Which component am I using?

| Component | Purpose | Useful check |
| --- | --- | --- |
| DevAiAye CLI and MCP | Catalogue, evidence, scoped actions, local tools | `node bin/devaiaye.mjs version` and `devaiaye_update_status` through the connected host |
| Microsoft Playwright CLI | Provider transport and its registry | Check `attachRegistry` and the provider's actual core, then perform a read |
| Microsoft Playwright Extension | Access to a chosen existing browser profile | Confirm the selected profile, admission and a read on an assigned page |
| Microsoft Playwright MCP | Separate backup server | Check the package version, then negotiate its tools and verify a read independently |
| Full Microsoft Playwright | Disposable browsers and local qualification | Check the exact direct package and its own core. Use the matching browser revision |
| Google Chrome DevTools | Native browser diagnostics | Check the running Chrome build and access on a disposable tab |
| Google Chrome DevTools MCP | Separate required host fallback for Chrome | Inspect the chosen entry, its CLI, consent and one actual diagnostic |
| Tab Witness | Optional native creation and removal evidence | Pair by the supported observation and verify the exact native ID |
| Content filter | Optional reduction of unwanted material | Observe it in the chosen profile. Compare with a clean disposable profile if it might mask the goal |

Use `node bin/devaiaye.mjs doctor --request-file FILE` with
`{"browser":false,"versions":true,"configuration":true,"assets":true}`.
`mcp` concerns Microsoft's package. `devaiayeMcp` describes the default SDK
and requested selection. `mcpPreview` describes optional manifest presence.
A configured path does not prove a running connection. The Microsoft
server can identify its underlying Playwright build on the wire. Retain
that value separately from its package version. Do not send DevAiAye
session or ownership identifiers to a different server to resume a write.

For a direct Google server entry in Codex, `chromeDevtoolsMcp.privacyFlags`
reports the two explicit opt-outs in the [Chrome setup](PORTABILITY.md#required-chrome-diagnostics).
Other launchers and ambiguous choices need a separate check. An absent
flag leaves the running policy unknown.

In `update status`, `dependencies[].purpose` separates the component's
role, installation scope and maintenance owner. Required backups stay
installed, even when idle. Check `clientObservation` on the connection
that did the work. Compare `version` (loaded), `disk` (that copy) and
`selected` (next launch for a known selector). A host can switch its
selector without changing either of the first two. A missing or unreadable
host selector leaves the choice unverified. Preserve results and reconcile
owned tabs before reconnecting. Verify the fresh process independently.

## Select the DevAiAye MCP implementation

The default is SDK 1. To try the separately locked SDK 2 adapter, use
`npm run setup:mcp-v2` and set `DEVAIAYE_MCP_SDK=2` in the environment
of the process launching `bin/devaiaye-mcp.mjs`. The Node command, server
name, six tools and local session boundaries stay the same. This opt-in
changes DevAiAye's own server. It leaves the other MCP servers untouched.

Start a fresh client connection. Inspect `serverRuntime.sdkGeneration`,
`packages`, `version`, `node` and `protocolFamily` in `devaiaye_update_status`.
Test the intended operation as well as discovery. SDK 2 supports the
modern 2026-07-28 family and legacy negotiation. With modern clients the
server writes update notices to stderr. Legacy clients can use protocol
logging. The cached status tool works independently of log display.
Check `serverRuntime.protocolFamily` on the same connection. It reports
`legacy` or `modern`. The client can report the exact negotiated date.
With SDK 1, use automatic negotiation or a compatible legacy protocol.
Forcing 2026-07-28 against SDK 1 can fail as early as tool discovery.
With SDK 2, test both the legacy path and the modern operation you intend
to use before changing a host's default.
[Protocol versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
· [TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)

A missing, displaced or incompatible selected SDK stops startup. To switch
back, unset the variable or set it to `1` and reconnect. An existing MCP
process holds its own runtime until restarted. Finish or reconcile open
work first. For [managed updates](updates.md), keep the selector in the
launcher environment. When updating a release with the new installer, it
installs the selected optional groups from the **new** locks and verifies
their imports. If the second generation is installed, both servers must
pass a real handshake and status call before switching. Recheck a retained
installation before rollback. Older releases can require SDK 1.

## Choose a media pair

Setup includes [two required portable readers](PORTABILITY.md#required-portable-media-readers)
shared with Legatus. Select `ffmpeg.wasm` for an in-memory FFmpeg process,
`mediabunny` for independent metadata or supported PCM, and `crossCheck` for
the comparison of one local snapshot. See [the file example](guides/media-diagnostics.md#media-diagnostics).

The default setup retains DevAiAye's own FFmpeg and ffprobe. The executable
digests and CPU architecture are checked in addition to the download
digests. The Playwright media helper is separate. A pre-existing explicit
`media-tools.local.json` configuration remains local.

To evaluate a different pair under your control, use
`node tools/qualify-media.mjs OWNER ABS_FFMPEG ABS_FFPROBE NEW_ABS_RECEIPT.json`.
These arguments select executables to **run**. Supply only trusted absolute
paths. Owners are `winget`, `homebrew`, `macports`, `distro` and `operator`.
Use physical paths for operator-managed tools. Package-manager paths have
additional location checks. Inspect the license and build of each binary
before distribution. The check tests file descriptors, probing and a
lossless audio round trip. It does not certify every codec.

Point `DEVAIAYE_MEDIA_PAIR` to the absolute new receipt **in the intended
process**. This command never edits PATH or changes the global installation.
Requalify after a binary update. A changed pair or unsupported requested
feature stops that operation. Check the actual encoder, muxer, output file,
frame count and expected content. To use the bundled selection explicitly
set `DEVAIAYE_MEDIA_PAIR=managed`. Unset the variable to restore ordinary
selection. Keep the receipt private with the installation it describes.

## Version and browser checks

On Windows, some Node.js builds can report inconsistent file identity
between a named path and its open file descriptor. This affects **more
than browser attachment**. A file identity diagnostic calls for a supported
Node patch on the affected volume and a fresh probe. Do not edit the
Playwright registry or skip the identity check. Test the actual volume.
See [native platform and Chrome setup](PORTABILITY.md).

A newer published Chrome build can be absent from this device. The update
inventory separates channel publication, observed rollout groups and a
current report from the actual installation manager. Do not add rollout
fractions or force an update based on a public version. Confirm the
selected build after restarting. Browser history and extension permissions
are separate from installation ownership.
