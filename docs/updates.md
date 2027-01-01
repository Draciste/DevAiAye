# Updating DevAiAye

## Version differences and runtime checks

For `ATTACH_REGISTRY_UNSUPPORTED`, inspect `doctor` under `checks.attachRegistry` before retrying. It resolves the CLI's actual Playwright core, including a nested copy, and checks the session registry implementation offline. A different 1.x build with the same registry code works automatically. Comments and formatting can change. A different algorithm, conflicting dependency or unsupported layout stops attachment before dispatch. Restore a compatible CLI/core pair through the installation owner. Do not clear the token, remove another session or approve a new browser connection to fix this local error. A passing registry check does not establish Chrome access.

Use a fresh dependency check to compare installed versions with package pins
and upstream releases. Numeric comparisons report direction and the first
different component, including four-part builds. Unrecognized formats stay
unknown. Missing optional packages need no installation. A newer release
notice or a pin difference alone cannot establish compatibility. Reproducible
installations still use the release lockfile.

Check the runtime result alongside the fresh CLI and MCP results during
verification and recovery. In `update status` inspect
`clientObservation.reconnectRequired`. On MCP, check
`devaiaye_update_status` and its `serverRuntime.reconnectRequired`.
True means the process disagrees with the observed version. Finish or
reconcile work with its original process, then restart and verify the newly
connected client. False records a version match. Null leaves the selection
unconfirmed. Independently verify the installed files when identity matters.

The default is **notify**. Normal CLI and MCP use can check for new stable releases and installed dependencies in the background. A notification never installs software. No GitHub account, GitHub CLI, system service or administrator access is required.

```text
node bin/devaiaye.mjs update status
node bin/devaiaye.mjs update check --fresh
node bin/devaiaye.mjs update plan
```

`status` reads the last observation offline. `check --only product` and `check --only dependencies` select a scope. Results are JSON and include the installed version, source of an observation, available version, timestamp and errors. A failed refresh retains the last successful observation. Use `--fresh` to bypass normal expiry. Rate-limit backoff still applies. Routine checks normally run at most once per day for the product and once a week for dependencies, per installation. The CLI writes notices to stderr and keeps stdout for results. MCP exposes the read-only `devaiaye_update_status` tool. Legacy connections support cached notices at initialize and fresh notices through protocol logging. Modern SDK 2 connections report changes on stderr. [Verify the selected server](RUNTIME_CHOICES.md#select-the-devaiaye-mcp-implementation).

Inspect each dependency offer's `origins` for the channel, installed version,
observation time and age. Host and local installations can differ. The same
offer can have more than one origin. Dismissing a specific version leaves
other versions eligible. A valid but unordered build or prerelease label can
stay in inventory across restarts without implying a known upgrade order.
Repeat a fresh check when the configured server changes.

## Public Suffix List

`update status` includes the list in use. `update psl` checks the official
data source subject to a rolling daily limit. Automatic public data refresh
is independent of release installation and never changes the signed release.
For offline operation, cache recovery and provenance see
[Public Suffix List maintenance](NETWORK_SCOPE.md#public-suffix-list-maintenance).

## Respond to one offer

In the default `notify` mode, pass the user the product or component name,
installed version, offered version and installation route. Keep working if
no choice is made. Use the normal installation owner for an approved update.
For a managed copy, review the plan before running
`node launch.mjs update apply --version X.Y.Z`. Explicit installation still
checks pins and release integrity.

Read `update status` first. Use the exact `version` from an entry in
`notifications`. For a dependency also copy its exact `name`, including
any package scope, and quote names with spaces. Keep these values as separate
arguments. Replace the placeholders below before running the commands.

```text
node bin/devaiaye.mjs update skip --version X.Y.Z
node bin/devaiaye.mjs update snooze --version X.Y.Z --hours 24
node bin/devaiaye.mjs update remind --version X.Y.Z
node bin/devaiaye.mjs update skip --dependency "COMPONENT" --version OFFERED_VERSION
```

For a managed installation, replace `node bin/devaiaye.mjs` with
`node launch.mjs` in the managed home. Use the CLI for decisions.
The MCP status tool is read-only.

- `skip` suppresses just this offer. The next detected version is eligible
  immediately, even when the previous offer was skipped.
- `snooze` delays this offer for 1 to 8760 whole hours. `until` is an absolute
  timestamp in Unix milliseconds. A running MCP monitor can remind on expiry.
  Otherwise the reminder waits for a normal invocation. There is no timer service.
- `remind` clears the decision and re-arms a notice for that version. It does
  not fetch, install or roll back software. All three commands accept
  `--dependency`. A changed offer cannot silently retarget a skip or snooze.
- A product skip or snooze also holds automatic application of that exact
  version, including a pinned target. Check `automaticHold` in the plan.
  A dependency decision only affects notices. Use `update configure --mode manual`
  only for a request to stop all passive checks and notifications.

The CLI and MCP share per-installation receipts across restarts. A change to
one component does not re-announce the others. Status still lists available
offers as `ready`, `announced`, `skipped` or `snoozed`. An announcement
records handoff to a client, not confirmation that a person read it. On
migration from the old combined notices, an offer may be announced once again.
If `notificationDiagnostic` reports invalid decisions, automatic application
pauses. Inspect and back up `notifications.json` in the maintenance directory
before repairing it. Removing it resets all explicit notification choices.

## Select an update policy

```text
node bin/devaiaye.mjs update configure --mode manual
node bin/devaiaye.mjs update configure --mode notify
```

`manual` leaves checks to explicit commands. An offline run can set `DEVAIAYE_UPDATE_MODE=manual`. CI and Node test processes skip passive checks. `DEVAIAYE_UPDATE_DIR` selects an absolute maintenance-state parent for unmanaged copies. Configuration follows the individual installation.

## Managed installation

From a trusted checkout or named release that includes the updater, run `node bin/devaiaye.mjs update install --to ABSOLUTE_NEW_DIRECTORY`. Its parent must exist. Use `--version X.Y.Z` for a specific supported release. The installer places the official stable release beside the source copy. A Git checkout, local fork, package-manager installation or lab pin retains its original owner. No checkout is reset, no browser configuration is edited, and no global package is installed.

The installer sets up dependencies in the new installation. It can start
from a clean unpack without a second copy of the runtime in the source
directory. Each MCP check compiles the advertised schemas with the Ajv
installation of the release being checked. If that package is missing, verify
or repair the target runtime. Installers through 0.5.64 can instead look in
the source directory. Use a newer installer or finish setup there before
retrying from the same trusted source.

Use the stable entry points in that directory. Pass separate arguments for paths containing spaces.

```text
node launch.mjs locate
node launch.mjs cli version
node launch.mjs update verify --expect X.Y.Z
node launch.mjs mcp
node launch.mjs update plan
node launch.mjs update apply
node launch.mjs update configure --mode auto
node launch.mjs update configure --pin X.Y.Z
node launch.mjs update rollback
```

Point the AI host at the stable `SKILL.md` and the MCP command `node /absolute/path/to/launch.mjs mcp`. `locate` reports the current full skill, CLI and MCP paths. Keep any existing MCP arguments after `mcp`. A skill-manager copy has its own update channel. Register the stable launcher or keep using that manager for the copy.

`auto` is opt-in. It checks release identity, compatibility, the current source inventory, the candidate CLI and an MCP handshake before changing the active version. Within 0.x it follows patch releases in the same minor series. Later major series stay separate. A pin limits the selected version. Rollback rechecks a retained release and pauses automatic reactivation until `configure --unpin` or an explicit successful forward switch. Running clients keep their release. To recover work through a previously qualified version, use `node launch.mjs --release X.Y.Z cli …` or `mcp …`.

Browser session origins remain tied to their creating release. Retained tabs and ownership records can be recovered through that version. Candidate qualification loads the catalogue and initializes MCP without opening user tabs. Private npm dependencies include the platform packages required by Sharp. The installation also sets up FFmpeg and ffprobe and carries forward an existing external media selection. Conflicting local selections are reported for review. The independently signed release digest covers the matching compact guide pack. `launch.mjs locate` returns its path as `guideArchive` when present. Pass this path to `guide ID --archive PATH` to read guides from that release.

In a managed update the new installer detects existing `readers` and
`mcp-v2` groups and installs them from the candidate's lockfiles. It checks
their imports, the chosen MCP and any installed alternative before switching.
A retained release lacking a requested group needs attention. Bring its
runtime into agreement or choose an appropriate SDK for that release.
For a source or external installation run the optional setup commands
separately. Check the actual host's SDK choice after reconnecting.

## Trust, recovery and tools

The installer rechecks the private verifier's library files and portable
Node executable against independent pins even when a ready marker exists.
Corrupt contents require a clean rebuild. If recovery is interrupted, keep the
working selection. Review diagnostics for the affected directory and retry
after fixing permissions, disk space or incompatible runtime selection.

The update client fetches the named ZIP and manifest over HTTPS and verifies GitHub’s immutable release attestation, signer, signed timestamp, repository ID, tag object, commit and asset digests. Extraction checks every listed file and rejects duplicate, missing, oversized or nonportable entries. The old selection stays available after an interrupted download, failed candidate test or incompatible state contract. A private npm lock selects the verifier libraries. On older Node.js the apply operation can install a pinned verifier-only Node in user storage. Set `DEVAIAYE_VERIFIER_NODE` to an absolute compatible local Node if desired, for example on a musl system. The application keeps its original Node. The bundled GitHub TUF bootstrap root comes from [GitHub CLI](https://github.com/cli/cli/blob/529111a21612ff1e29dc45e567a157df24e0e243/pkg/cmd/attestation/verification/embed/tuf-repo.github.com/root.json). [GitHub release verification](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/verify-release-integrity)

### If installation, a restart or reconnection looks incomplete

Query the already-connected MCP client as well as a fresh CLI. If both report the same version but behavior differs, compare the selected installation path or build identity when exposed. Verify one affected capability through the actual client after reconnect. A notification setting controls what is displayed; check network policy separately for offline operation.

1. Run `node launch.mjs update verify --expect X.Y.Z` from the managed directory. This offline check launches a fresh CLI and opens a fresh MCP connection through that launcher. It checks both product identities and versions and verifies MCP tool discovery and the read-only status call on releases that provide it. The two results are independent. An unexpected version, failed connection, incompatible tool contract or a selection change during the check produces an unsuccessful exit. Omit `--expect` to test the version selected on disk. If the launcher itself cannot start, run `node bin/devaiaye.mjs update verify --to ABSOLUTE_MANAGED_HOME --expect X.Y.Z` from a working checkout.
2. Read `update status` for `lastInstallation`. A pending switch records the intended version before changing the selector. A failed attempt reports the phase, available OS evidence, selected version if readable, and recovery result. On a failed post-switch check the installer tries to restore the previous selection and retests both entry points. With a first install it clears the failed selection. If restoration is blocked, the result records the version still selected. A prepared directory alone is insufficient evidence of activation. After an interrupted check, `verify` provides a fresh observation and preserves the historical receipt.
3. Check the client you actually use. Run its configured CLI with `version` and ask the connected MCP server for `devaiaye_update_status`. Compare `clientObservation.version`, `root` and `pid` with the intended installation. Older servers can supply their version at MCP initialization. If the host still starts a hard-coded release or an independent copy, point its command back at the stable launcher and reconnect that client. The installer observes the clients it starts. Another application's restart or a live connection needs evidence from that application.

If an older launcher cannot apply an update, use a current trusted checkout or
release to run `node bin/devaiaye.mjs update apply --to ABSOLUTE_MANAGED_HOME`.
Add `--version X.Y.Z` to choose a specific release. This uses the named
installation's pins, lock, inventory, qualification and recovery checks. A home
without an active release still needs `update install`.

A read-only attribute on an installer file being replaced stops that write. Existing release files that only need reading may stay read-only. Filesystem errors include the operation and paths where the OS supplies them. On Windows, a failed replacement can trigger a read-only diagnostic using the system Windows PowerShell. It asks for the access needed to rename the existing file and immediately closes the handle. `replacementAccess` can confirm a sharing violation, a denial, or that access became available since the failure. If the check is unavailable the original error is retained. Check the named file, its parent and open handles before retrying. Installation uses the current user's rights and leaves unrelated processes running. [Windows file access and sharing](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createfilew)

Each installation admits one maintenance writer. `update status` reports a
lock that blocks passive refresh and whether the recorded local PID is present,
absent or unverifiable. A present PID establishes process existence only.
After termination, confirm the writer exited and inspect the exact stale lock
and its interrupted operation before clearing it. Use `verify` before retrying
a failed or interrupted switch, including a failure releasing the writer lock.
When access prevents saving a receipt, use the current command's output.

Dependency checks compare installed npm packages with their release pins and public registry versions. Native tools, browser extensions and host plugins follow their original installation channel. An absent optional tool is left alone. Some hosts do not expose presence, versions or the selected profile to a standalone CLI. To supply host observations use `update configure --inventory ABSOLUTE_JSON_PATH`, then `update check --only dependencies --fresh`. Use `--inventory none` to stop reading the file. The snapshot takes `observedAt` in ISO 8601 and a `components` array of `{ "name": "...", "present": true, "installed": "1.2.3", "latest": "1.2.4" }`. Use a component name from `update status`. The host observation and timestamp remain separate from directly sampled versions.

Chrome DevTools follows its Chrome installation. The checker reads the standard Chrome executable version without opening a browser and compares it with Google's stable release feed. A staged rollout can reach a device later. Set `DEVAIAYE_UPDATE_CHROME` to an absolute executable and `DEVAIAYE_UPDATE_CHROME_CHANNEL` to stable, beta, dev or canary to check a different Google Chrome installation. Profile-specific extensions can use the host inventory. Set `CHROME_DEVTOOLS_MCP_PACKAGE_DIR` to the absolute package directory to select the standalone MCP explicitly. Otherwise the checker looks for the locally configured Codex server and a direct Node entry into the installed package, using `CODEX_HOME` or `~/.codex`. It checks the package name and entry without starting the server. An ambiguous wrapper needs the explicit directory. A different copy on PATH cannot prove which package the host runs. Browser binary revisions bundled with Playwright follow its pin.

When a managed release predates the built-in updater, the stable launcher
supplies the update commands. It reads Codex settings only with a TOML reader
declared and installed in that release. If the reader is missing, point
`CHROME_DEVTOOLS_MCP_PACKAGE_DIR` at the selected package directory before
checking again. The launcher leaves the selection unverified in the
meantime. It does not import a parser from a parent installation.

The [shared media installation](PORTABILITY.md#required-portable-media-readers)
has separate rows for `@ffmpeg/core`, `mediabunny` and `ffmpeg.wasm engine`.
The engine row tracks same-line upstream fixes independently from npm.
Use release setup for a changed pin and `node tools/setup-portable-media.mjs check`
for actual decoder evidence. The cached dependency inventory records file checks.

Native FFmpeg and ffprobe use the same local paths as the application. For release-managed builds, the checker compares the pinned build with its upstream source for that OS, architecture and build flavor. An externally selected executable identifies its own installation channel. The release installs the pair together. When both components have the same managed build and update, status lists both executable observations and one `ffmpeg + ffprobe` offer. Use `--dependency ffmpeg` or `--dependency ffprobe` for that offer. Separate sources and different builds keep their own decisions.

To check while the agent is closed, `update schedule` prints a daily current-user Task Scheduler action on Windows, a LaunchAgent on macOS, or systemd user unit templates on Linux. Register them only if desired. All invoke `update tick` and honor the selected policy.

The `mediaEnvironment` field lists the names of media settings in the
invoking process. Values are private. Configure the same settings for the
scheduler account and verify them there. A scheduled job may have a different
environment from your interactive shell. The templates do not install a job.

The background worker and its setup and check processes preserve
`DRACISTE_MEDIA_HOME`, `DRACISTE_MEDIA_SEED` and `XDG_DATA_HOME`.
The ZIP supplies the media pack only. A complete product update may still
need network access. To migrate a custom installation from an older
updater, run `node tools/setup-portable-media.mjs install` from the
verified new source first. Keep the same environment for the foreground
update and for the client after restart. With an older background worker,
use the foreground update for this first switch. Earlier workers can lose
the selected media directory or the offline seed. Run
`node launch.mjs update verify --expect 0.5.71` in the managed directory
for this release, adjusting the expected version for later upgrades.

Changing media stores, replacing the pack or selecting a different lock
invalidates cached local claims. The inventory also checks changes to
the native media pair or selected Chrome channel.
File metadata can invalidate a result. It cannot prove integrity or decoding.
A recorded version is a past observation. Run `update check --fresh` for
the current inventory and `node tools/setup-portable-media.mjs check`
for both sample decodes. Existing rate limits still apply.

The offline status shows the configured mode, the effective mode and why passive
checks are enabled or suppressed in this process. A partial dependency observation
identifies the affected rows and schedules another check after one hour. Healthy
sources keep their normal cache lifetime. Rate-limited sources respect their retry
window. Verification checks the required MCP tool names and rejects duplicates.

Status reports the product retry separately from dependenciesRetryAt. Each
failed cached source has its own retry time under dependenciesSources. Missing
or invalid version data retains the last valid observation when available.
An unreadable JSON observation cache is reported separately from installation
state. Use update check --fresh to rebuild recoverable observations.
MCP qualification compiles every advertised object-shaped input schema using
its supported JSON Schema dialect and resolves references offline within that
schema. From candidate version 0.5.24 onward, qualification also checks the
exact arguments of the read-only status call against its advertised schema
before sending the call, then verifies the product and version in its reply.
`MCP_TOOLS_UNAVAILABLE` includes schemas that cannot compile.
`MCP_TOOL_INPUT_INCOMPATIBLE` identifies a schema that rejects the call.
Before the first selection, a staged release can return its identity with
`clientObservation.selection: "no-active-release"`. The installer verifies
the selected CLI and MCP again through the stable launcher.

## Check a quiet updater

`passiveChecksEnabled` describes policy. `passiveRefreshEligible` means that at
the observation time a refresh was due, allowed and unblocked. It does not
confirm a worker started. `available: current` compares the last recorded release.
Check `lastSuccess`, `releaseAgeMs` (null when unknown or in the future),
`releaseError` and `passiveCheckBlock` before trusting its freshness.

An unreadable lock still blocks a writer. `maintenanceOwner` reports a local
PID observation only. A matching PID may have been reused and a missing PID
does not authorize automatic cleanup. Confirm the host, actual writer, pending
switches and last installation receipt. If interrupted, retain the exact
unchanged lock as a backup once no writer is active. Verify a pending switch
first. Then run `update check --only product --fresh` and check the new
successful timestamp and lock release. Never clear a lock based on age alone.

### Recover an interrupted metadata check

Run `devaiaye update status` from the affected installation. An eligible
`lockRecovery` includes the token of the exact lock you inspected. In a
private, local Git or external installation, first confirm independent evidence
that the writer and its children stopped, the PID namespace is the same and
there is no pending switch. A legacy record has no operation name. Review
interrupted work separately. If uncertain, preserve it for manual diagnosis.

```text
devaiaye update recover-lock --observed TOKEN
devaiaye update status
devaiaye update check --only product --fresh
```

Substitute the reviewed token only once. The command rechecks ownership
and archives the original under `interrupted-<token>/owner.json`. It never
replays a command. Inspect the returned path and status before the fresh
check. Stop if the token changed or the recovery directory already exists.
A concurrent administrator, shared filesystem or container with a different
PID namespace rules out this procedure. Managed installations, unknown hosts,
unreadable records, linked locks, live PIDs and known modifying operations
do not qualify. Review those manually with the installation owner.

## Short-lived clients and interrupted refresh

MCP initialization reads cached notices. Listing tools or reading cached
status does not launch a refresh. Browser or artifact use can start one.
Long-running servers also check periodically. A manual policy suppresses
passive checks. For an immediate check, run `node bin/devaiaye.mjs update check --fresh`.

On a local filesystem with working SQLite locks, an empty `refresh.sqlite`
coordinates passive readers that refresh a cache and explicit maintenance
writers. The operating system releases the lock on process exit. The empty
file can remain. Do not remove it to unlock a running process. Use a Node
runtime with its built-in SQLite module enabled. On an unsupported runtime
or filesystem, resolve the diagnostic before retrying.

Explicit maintenance and automatic installation still use durable
`update.lock` receipts. A previous client may also have left a `tick`
receipt. Check `update status`, the installation and the interrupted operation.
Only after reviewing a stale local owner on an eligible external checkout,
use `update recover-lock --observed TOKEN` with the current token. The
command archives the exact receipt without replaying the interrupted work.
If a stopped recovery reserved an empty folder, a retry uses a separate
destination. Existing archives and unverifiable owners require inspection.
Recheck the product and dependency timestamps separately after a refresh.

The catalogue ID `mcp.updateStatus` identifies `devaiaye_update_status`.
Use that tool on the actual connected server. Compare its reported identity
with a fresh CLI process after a switch or restart.
