# Native platform contract

See [repository checks](REPOSITORY_CHECKS.md) for the published test scope
and platform workflow. The capability of a specific browser, profile or
native provider still depends on the target environment.

## Paths, state and downloads

Use Node native `path`, `fileURLToPath`, `os.homedir`/`os.tmpdir`, argument arrays
and explicit configuration. `path.win32`/`path.posix` handle foreign syntax for
tests or metadata, not filesystem access on the wrong OS. `C:foo` is drive-relative;
UNC can be valid. No implicit `~`, `%VAR%` or `$VAR` expansion and no shell parsing.
Keep labels distinct from generated filenames; preserve original Unicode and
case. Do not globally lowercase/normalize names to infer file identity. APFS,
NTFS and attached volumes can have different case/normalization behavior.

Project-local state remains the compatible default. For read-only/shared tool
installations, explicitly choose `--state-root auto` or an absolute native path,
or set `DEVAIAYE_STATE_DIR`. Library option: `new BrowserAccess(id,{stateRoot:'auto'})`.
Auto selects durable state under Windows LocalAppData, macOS user Application
Support, or XDG_STATE_HOME (default ~/.local/state) on Linux/Unix. Relative XDG
values are ignored per the specification. Home-layout fallbacks are labeled by
the helper, not asserted to be an OS known-folder query. Provider working files
also use the chosen writable session directory; code/config stay at the install
root. Use the same state root for inspection/recovery and subsequent calls.

Selecting a different state root while legacy evidence for that session exists
is refused. Resume the original location or review an explicit move with no live
owner; never silently fork/copy operation state. There is no automatic migration,
cleanup daemon or fallback to a temporary journal after a permission failure.

From 0.4.47, active use of an explicit state root records its originating
release, session directory and provider working directory and registry. The
managed stable entry also keeps a per-user origin index under the durable state
layout, keyed by installation and session. This lets future managed releases
detect a changed state root while keeping the code installation read-only.
Existing external state without an origin marker remains available for read-only
inspection and exact-origin lock recovery. Continue active work through the
release that created that state or use a fresh name for independent work.
Standalone packages cannot discover old state in arbitrary other directories.

Browser download settings override OS defaults. Windows Known Folders may be
redirected; Linux desktop user dirs may be localized/moved; ~/Downloads is only a
layout guess. Do not execute `user-dirs.dirs` as shell code. A known path/custom
Chrome setting or an explicit native-API result is needed for file verification.
Laboratory fixtures use `DEVAIAYE_LAB_DOWNLOAD_DIR` matching their configured
disposable profile. That helper's home/Downloads fallback is not profile discovery.

## Files, permissions and processes

New private files request0600, new private directories0700 where created by the
helper. POSIX umask/ACL/mount policy and search rights on ancestor directories still
matter. Windows mode bits do not configure equivalent ACL isolation; inherited
ACLs/effective access remain a separate check. Do not chmod existing user files.

Exclusive create and same-directory temporary publication protect ordinary
cooperation. Rename/hard links may fail with unsupported filesystems, Windows
sharing locks, AV access, permissions or cross-device boundaries; return the real
failure and reconcile prior effects. Do not weaken exclusivity, copy over a user
file or repeat a browser action to hide a filesystem error. `fsync` is scoped
evidence, not universal crash durability or hostile-writer isolation.

Run the existing Node executable plus JS entry point with `shell:false` and an
argument array. Avoid requiring PowerShell, cmd, Bash, global PATH edits or a
second runtime for core operation. Native helpers need their own OS/architecture,
execute permission and compatible dependencies. Decode each subprocess by its
actual protocol/encoding; JSON transport is UTF-8, localized human errors need not
be. Prefer machine codes over English/Czech text matching. Validate EN and the
user's locale at applicable layers, including numbers, dates, units and timezones.

## Browser, media and formats

`node tools/portable-launch.mjs status` checks the optional Playwright
cache of this runtime. Inspect `enginesStatus` for the three browser
executables and `helpers` for the separate Chromium headless shell, recording
FFmpeg, and Windows dependency checker. A full Chromium executable can be
present while the headless shell for its tests is missing. Presence alone
does not qualify a launch. A different cached revision cannot supply that
evidence. The cache's recording binary cannot replace the media pair.

An installed browser is not a usable display/profile/extension/permission grant.
Headless, virtual display and logged-in desktop sessions have distinct evidence;
do not silently transfer profiles/cookies or turn a browser block into a fallback.
Preserve actual sandbox/permissions and identify unsupported routes precisely.

Separate browser codecs/decoders, the Playwright release's matching native helper,
and independently maintained system tools such as FFmpeg/Poppler. Installed Node
packages or a Windows helper do not establish Linux/macOS native binaries. Never
replace Playwright's helper with a random system FFmpeg binary to make a version
string look newer. Track each source/version/security-backport status separately.

Codec availability queries are declarations, not decode proof. Small actual image,
audio, video and PDF fixtures should check relevant loading/decoding/export routes;
label unsupported formats and codec/OS/hardware differences. PDF creation does not
prove PDF text extraction; MP4/container support does not prove each codec. GPU,
software rendering and emulated CPU results must be distinguished. Current media
qualification is recorded per lab/platform, not inferred from one Chrome brand.

Use the graphics capability guide (local project material) to select native,
virtualized and explicit software paths. API exposure and SystemInfo feature
labels are not executed-workload proof; a CPU WebGPU adapter can complete work
while the summary still says unavailable_software. Preserve that distinction.

## Required portable media readers

Use either provider directly, even on a host with native FFmpeg. Both run
under Node.js 22+ on Windows, macOS and Linux. Each command below runs from
the product root. Replace the example archive path with an absolute local
path. Use one of the install forms.

```text
node tools/setup-portable-media.mjs install
node tools/setup-portable-media.mjs status
node tools/setup-portable-media.mjs check
node tools/setup-portable-media.mjs export ABSOLUTE_NEW.zip
node tools/setup-portable-media.mjs install --offline --from ABSOLUTE_NEW.zip
```

`status` verifies the installed files. `check` also starts each reader
separately, checks a 100 ms WAV, and verifies all 4,800 decoded PCM bytes
against a known waveform. Both must pass for release qualification.
Run `install --offline` to reuse an existing verified generation without
downloading. `DRACISTE_MEDIA_SEED` can supply an absolute path to the ZIP
if setup needs a generation. Use `install --repair` for confirmed damage
to expected files. It qualifies a new copy first and retains the suspect
directory for review. Resolve permission problems and unrelated entries
explicitly. Do not solve a denied probe by running as administrator.

DevAiAye and Legatus share one generation per user when the
[media lock](../tools/portable-media-lock.json) matches. Different generations
coexist so an update to one product leaves the other usable. Allow about
34 MiB per generation plus space for staging. The default locations are
`%LOCALAPPDATA%/Draciste/media` on Windows,
`~/Library/Application Support/Draciste/media` on macOS and
`$XDG_DATA_HOME/Draciste/media` (usually `~/.local/share/Draciste/media`)
on Linux. An empty or relative `XDG_DATA_HOME` uses the per-user Linux
default. A malformed explicit override fails the check. For a different
location set `DRACISTE_MEDIA_HOME` to the same
absolute, private, physical directory in the installer, CLI and agent host.
Keep access restricted to your account. On Unix the directory must be owned
by your user and must not be writable by group or others. These checks
also apply when reusing an existing pack. Resolve the parent folder before
choosing a custom location. For example, macOS can expose a system temp
directory via a symbolic link. Choose a persistent private folder instead.

Initial online setup needs HTTPS access to `registry.npmjs.org`. It checks
the release-pinned SHA-512 of each npm archive before extracting any data,
then SHA-256 and length for each selected file. There are no package hooks,
global installs or PATH changes. Processing uses local bytes, with no
download on demand. A fresh scoped child receives the verified modules and
input on stdin. The child has read access to its worker and lock, no file
writes or subprocesses, no attached browser and no remote media loader.
Node [permissions](https://nodejs.org/api/permissions.html) limit accidental
access. For hostile inputs use appropriate OS isolation as well.

The helper receives input in bounded chunks. Only this process runs V8
with background work disabled to avoid hangs during shutdown. This can
add startup time. A timeout stays unverified even when a reply has started.
The diagnostic records the last observed phase, whether the input finished
writing, whether a reply started and whether the OS reported an exit.
A late phase such as `flushed` points to shutdown. Check host resources
and the deadline before trying another reader. Reinstalling a healthy pack
does not address a shutdown stall.

If a file is locked or changing (`MEDIA_PACK_BUSY`), wait for the other
process to finish and run `node tools/setup-portable-media.mjs check`
again. Read-only files work if readable. For `MEDIA_PERMISSION` check
access to the selected directory and the worker. For `MEDIA_PACK_IO`
check storage and open-file limits. These conditions block repair, even
if the other reader has a missing file. The installer checks again before
replacing the directory so a new lock also stops the switch.

`ffmpeg.wasm` uses the single-threaded [@ffmpeg/core](https://ffmpegwasm.netlify.app/docs/faq/)
build with FFmpeg and ffprobe. The upstream core is GPL-2.0-or-later.
[Mediabunny](https://github.com/Vanilagy/mediabunny) is MPL-2.0. The product
archive contains the loader and pins. The installed third-party components
retain their own licenses. Review upstream terms and corresponding source
requirements before redistributing any offline copy.

The updater checks both package versions and separately looks for upstream
FFmpeg patch tags on the embedded engine's release line. A new upstream tag
does not establish that a matching WebAssembly build exists. Notifications
are the default. Verified product updates install the reviewed pins, including
in managed automatic mode. A source checkout needs another setup after a
pin change. Keep earlier generations while a retained version uses them.

## Standard diagnostic dependencies

Run `npm run setup` after installing or updating DevAiAye. npm installs the pinned
Lighthouse version. Setup prepares both required portable readers above.
The native installer uses `tar` to extract a matching FFmpeg/ffprobe
pair into the checkout's ignored `runtime/toolchains/` directory. It checks the
archive digests, launches each executable, and checks the `fd` input protocol
used for local media inspection. The platform map covers x64 and ARM64 on
Windows, glibc-based Linux, and macOS. Binaries come from the pinned
[FFmpeg-Builds releases](https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases)
and [Martin Riedl's macOS builds](https://ffmpeg.martin-riedl.de/). Chrome,
Lighthouse's browser connection, and Playwright's media helper are separate.

A newly extracted macOS binary can take time to start. Setup allows up to
120 seconds for the first version check of each macOS executable. The
post-move check of that same pair, all protocol checks and version checks
on other platforms retain a 10-second limit. If setup reports a timeout,
check the named step, host load and executable permissions before retrying.
An interrupted or failed probe never certifies the pair.

For updates, refresh the Lighthouse version and lockfile together and keep the
archive URLs and SHA-256 digests in `tools/media-toolchain.mjs` in sync. Prefer
builds from a retained release. A changed digest gets a new install directory.
Use `node bin/devaiaye.mjs doctor --request-file FILE` with
`{"browser":false,"versions":true}` to inspect dependency presence without
connecting to Chrome. The media inspection result reports the version of the
tool it actually invoked.

[Runtime choices](RUNTIME_CHOICES.md) covers the optional local readers,
the separate second generation of the DevAiAye MCP SDK, Playwright MCP
as a backup and explicit media-pair qualification. The mapped platform
archives and each executable have independent SHA-256 pins. Match the CPU,
OS, loader, archive tool and the required codecs on each target. Before a new
media download, setup uses the same system `tar` command as the installer to
extract and read a small local sample (ZIP on Windows and macOS, tar.xz on
Linux). Check staging directory permissions and ensure Linux has XZ support
if this fails. An already verified local pair needs no archive download.

## Required Chrome diagnostics

A Chrome installation has two host prerequisites for independent diagnosis.
Check them when setting up Chrome for DevAiAye and when maintaining the
installation. `npm run setup` handles DevAiAye's own runtime. The host checks
below use the browser and agent tools selected for the installation.
Browser-independent commands can use the ordinary runtime setup.

1. **Google Chrome and its built-in DevTools.** In the intended browser,
   `chrome://version` identifies the running build. For standard Chrome,
   check **Help → About Google Chrome** (`chrome://settings/help`) or the
   distribution's package manager. Record a pending restart separately from
   the running version. For **Chrome for Testing**, compare the selected
   build with the published build for its channel and platform, keeping an
   intentional test pin visible. DevTools updates with that browser. To verify
   actual availability, open its DevTools on a disposable tab outside an
   active Playwright debugging session. [Google Chrome updates](https://support.google.com/chrome/answer/95414) · [Chrome for Testing channels](https://googlechromelabs.github.io/chrome-for-testing/)
2. **Google Chrome DevTools for agents.** The official npm package
   `chrome-devtools-mcp` provides both the `chrome-devtools` CLI and the
   `chrome-devtools-mcp` server. Reuse the copy selected by the AI host.
   Run both installed entries with `--version` and compare them with
   `npm view chrome-devtools-mcp@latest version`. When the host uses absolute
   Node entry paths, check those exact entries. Running `npx …@latest` tests
   the version npm resolves for that invocation. If the registry is
   unreachable, record the installed version and leave freshness unverified.
   [Official package and setup](https://github.com/ChromeDevTools/chrome-devtools-mcp) · [CLI reference](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/cli.md)

For a missing package, choose a dedicated tools directory and run
`npm install --prefix "/absolute/path/to/ai-tools" --save-exact chrome-devtools-mcp@latest`.
Update an existing copy through its owning installation. Connect the chosen
server using the AI host's documented stdio configuration. Unless you choose
otherwise, pass `--no-usage-statistics` and `--no-performance-crux` to that
server. These disable Google's MCP usage reporting and the extra CrUX lookup
for performance traces. Keep the two flags across upgrades. The
[Google server guide](https://github.com/ChromeDevTools/chrome-devtools-mcp)
explains their scope. An MCP handshake
and tool listing verify the server. When browser access needs qualification,
use its normal Chrome approval flow and read a uniquely identified disposable
tab. Keep the existing Playwright connection and any unrelated tabs intact.
Routine Playwright sessions can continue to use their existing authorization.

## Slow emulation and independent time budgets

Keep browser action deadlines, observer lifetimes, whole-workflow limits, outer
transport/process deadlines and cache freshness separate. A timed-out transport
does not cancel an already dispatched action; reconcile its actual effect before
replay. An expired read cache correctly falls back to a fresh read. Increase an
explicit cache lifetime only when the caller can justify that data/rights remain
valid; slower infrastructure alone does not justify serving stale user data.

`BrowserAccess` accepts optional `transportGraceMs` (or
`DEVAIAYE_TRANSPORT_GRACE_MS`), integer0..60000, default0. It extends only the
outer command deadline, with no automatic retry or session-lock bypass. On-demand
doctor configuration reports the effective numeric value. Owned navigation keeps
its30s default and accepts explicit `timeoutMs` up to300000. `cssCascade`
accepts `headerWatchTtlMs`1000..3600000, default900000; normal completion closes
the header watch immediately. `openDOMWatch` keeps its 30s default and accepts
explicit `ttlMs`100..3600000 with unchanged capacity/privacy/source binding.

These settings permit functional tests in slow TCG environments; passing with
longer budgets does not establish native speed or the original short deadlines.
Terminal observation and later registry absence are distinct receipts: require
positive stop/root-detach evidence first, and keep a later unavailable close/reset
labelled as a limitation. Disposing an owned test profile does not demonstrate
exact restoration of an unrelated shared profile.

## Disposable browser revisions

Check the runtime that actually launches the scenario. The MCP and
`runDisposableScenario084` use the Playwright package in `runtime`.
A separate library may load `playwright-core` at another revision.
Check the engine and build in the diagnostic. To install optional engines
for these two paths, run the corresponding command from the installation
root after setup. Run only the line for the consumer you intend to use.

```text
node runtime/node_modules/playwright/cli.js install firefox webkit
node runtime/node_modules/playwright-core/cli.js install firefox webkit
```

Preserve the same OS account and browser cache when testing. Launch the
engine and check a normal and a deceptive scenario. An executable on disk
does not establish that the system libraries work. WebKit is distinct from
Apple Safari. Do not substitute a different build by renaming directories.
