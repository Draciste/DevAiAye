# Native platform contract

Primary-source research and concrete prior gaps:
OS portability report (local project material).
Execution evidence is separate in PLATFORM_CAPABILITIES.json and the latest
cross-platform receipt; syntax tests do not establish another OS's behavior.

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

## Standard diagnostic dependencies

Run `npm run setup` after installing or updating DevAiAye. npm installs the pinned
Lighthouse version. The installer uses `tar` to extract a matching FFmpeg/ffprobe
pair into the checkout's ignored `runtime/toolchains/` directory. It checks the
archive digests, launches each executable, and checks the `fd` input protocol
used for local media inspection. The platform map covers x64 and ARM64 on
Windows, glibc-based Linux, and macOS. Binaries come from the pinned
[FFmpeg-Builds releases](https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases)
and [Martin Riedl's macOS builds](https://ffmpeg.martin-riedl.de/). Chrome,
Lighthouse's browser connection, and Playwright's media helper are separate.

For updates, refresh the Lighthouse version and lockfile together and keep the
archive URLs and SHA-256 digests in `tools/media-toolchain.mjs` in sync. Prefer
builds from a retained release. A changed digest gets a new install directory.
Use `node bin/devaiaye.mjs doctor --request-file FILE` with
`{"browser":false,"versions":true}` to inspect dependency presence without
connecting to Chrome. The media inspection result reports the version of the
tool it actually invoked.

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
the header watch immediately. `openDOMWatch` keeps its30s default and accepts
explicit `ttlMs`100..3600000 with unchanged capacity/privacy/source binding.

These settings permit functional tests in slow TCG environments; passing with
longer budgets does not establish native speed or the original short deadlines.
Terminal observation and later registry absence are distinct receipts: require
positive stop/root-detach evidence first, and keep a later unavailable close/reset
labelled as a limitation. Disposing an owned test profile does not demonstrate
exact restoration of an unrelated shared profile.
