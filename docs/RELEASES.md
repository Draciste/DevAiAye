# Verifying a DevAiAye installation or update

Stable installations follow [published GitHub Releases](https://github.com/Draciste/DevAiAye/releases/latest). Development checkouts follow their chosen remote, branch or pin. Documentation and CI commits can advance a branch between releases. The product version identifies the release series. The commit identifies its source, and the release inventory identifies the distributed file contents.

For routine checks and managed installation without GitHub CLI, see [update modes and recovery](updates.md).

## Inspect an installation

Run these commands from the installation you actually use. The first is offline. The second explicitly reads public GitHub release and tag metadata. Both are read-only and use the project's supported Node runtime.

```text
node tools/release-status.mjs --verify-files
node tools/release-status.mjs --verify-files --online
```

A Git checkout reports its revision and working-tree state. The published ZIP includes `RELEASE-BUILD.json` with the source commit and hashes of the shipped files. The online check also compares this inventory's digest with GitHub's published asset digest. Additional local files, installed third-party dependencies and already running processes have their own identities. A Git-generated source archive can expose its original commit through `RELEASE-REVISION`. A copy without provenance reports that its origin is unknown. A higher local version or a different commit at the same version calls for inspection before switching.

## Install a verified public release

Starting with **0.5.18**, choose the named ZIP attached to the release.
Substitute a published tag everywhere in this example. Use a new directory
for the download and another for extraction. A local build can be verified
offline against its trusted commit and file hashes before publication.

```text
gh release download v0.5.65 --repo Draciste/DevAiAye --dir downloads --pattern "DevAiAye-v0.5.65.zip"
gh release verify v0.5.65 --repo Draciste/DevAiAye
gh release verify-asset v0.5.65 downloads/DevAiAye-v0.5.65.zip --repo Draciste/DevAiAye
```

The same verification command accepts the attached `DevAiAye-v0.5.65.manifest.json` and `SHA256SUMS` after downloading them. GitHub's automatically generated source archives have a different verification path. For a Git installation, fetch from the trusted remote and compare the tag's resolved **commit**, including for annotated tags, before selecting it. Older releases have only the evidence actually published with them. [GitHub release verification](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/verify-release-integrity)

Extract the verified ZIP into an empty installation directory using the native archive tool. Run `npm run setup` in the extracted directory and check `node bin/devaiaye.mjs version`. For an existing managed installation, preserve its state root, bridge settings and session ownership. Point new clients at the qualified installation. Use the MCP catalogue's runtime identity to inspect the connected process. Leave a working previous installation available until the new invocation succeeds. For shared dependencies, keep the installation channel and package manager that own them.

The standard portable ZIP includes readable Markdown. From 0.5.19, releases also
provide a `.guides.zip` asset for random access to individual sections.
Verify that asset with the same `gh release verify-asset` command before use.

## Source bytes and line endings

The repository uses LF for text. Save generated text as UTF-8 with explicit LF
and preserve the intended final newline. Leave byte fixtures and files marked
`-text` alone. `git status` can be clean after a conversion. Run
`git ls-files --eol` and `node tools/release-status.mjs --verify-files` to
locate CRLF or mixed line endings in sources indexed as LF.

After staging the intended changes, run `python tools/release-integrity.py`
in the Git checkout. It compares all tracked files with their raw index blobs.
Inspect local edits first. For a conversion alone, save the affected text
with LF and recheck. For other byte differences, review content, encoding,
final newlines, filters and `.git/info/attributes`. Keep local work backed up.
There is no need to change global Git settings.

Build and publish from a trusted checkout containing the tagged commit.
Both steps compare source paths and bytes with Git objects independently
of the generated manifest. `RELEASE-REVISION` expands to the commit ID and
`RELEASE-BUILD.json` is generated separately. ZIP timestamps and compression
can differ across tools. Verify the actual published asset and its digest.
The portable guide pack is also checked member by member against the source ZIP.

## Maintainer release procedure

After editing a guide, run `python tools/build-guide-pack.py --write-index`.
Commit the index with the Markdown. Review the case inventory and the
[qualification rules](REPOSITORY_CHECKS.md#running-the-tests) before tagging.
The publisher requires the archive inventory, release identity tests and
guide index checks in the hosted test jobs. `--check` verifies the canonical UTF-8
contents and section offsets on every supported OS. Release notes for an
existing series belong in its existing document, with a unique guide marker,
a changelog link, and matching `RELEASE.json` changes path and anchor.
Both published ZIPs are tested directly on all three platforms. To build a dedicated
data-only pack with one independently compressed entry per indexed section,
run `python tools/build-guide-pack.py --archive FRESH_PATH.zip`. The authoring
tool uses Python's standard library. Installed guide reads use Node.js.

1. Keep unpublished work identifiable by its commit and local changes. If a distinct local build already used a version, record it as a local build and allocate a fresh patch version for a different public payload. Keep the product manifest, package versions, lockfile root, changelog, CLI and MCP consistent. Third-party dependencies retain their upstream versions.
2. Commit the intended source, create an annotated `vX.Y.Z` tag on that commit and push the branch and new tag together with `git push --atomic origin main refs/tags/vX.Y.Z`. A tag selects a candidate. The portability workflow builds one ZIP from the committed tree and tests those bytes on each operating system. A simultaneous branch push defers to the tag run.
3. Identify the **Portability** run for this tag. From a trusted checkout, use `python .github/scripts/publish-release.py vX.Y.Z RUN_ID` with an authenticated maintainer GitHub CLI. It can wait for the run, retrieves the tested archive by its workflow receipt, checks the tag and repository immutability, fills a draft, compares GitHub's asset digests, publishes it and verifies each asset. The workflow token only needs read access to repository contents. An interrupted attempt can be resumed with the same tag and run. Existing conflicting assets stop publication.

   Publication requires completed platform jobs and their archive and test steps
   for Windows, macOS, Linux and the minimum Node release on Linux. A partial
   rerun can reuse earlier successful jobs within the tested bundle's lifetime.
   A skipped or failed replacement job requires a new successful result.
4. Confirm the latest release, download its named ZIP from GitHub and qualify the local installation from those verified bytes. Record the active CLI and the identity of a newly connected MCP. An already running client may still hold the previous version. Use a new patch release for corrections to a published payload.

If GitHub reports that it could not assign a macOS runner and the job has no
executed steps, the artifact still needs verification on Apple Silicon. Re-run
the affected job for the same tag. When a job reached setup or tests, inspect
the first failed step before retrying. [GitHub job reruns](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs)

## Reproducing guide packs

The packaging job records Python, zlib and the host platform in its job
summary. Use the same toolchain when comparing compressed bytes. A different
compressor can produce a different ZIP for the same entries. For a local
rebuild, compare sorted entry names, decoded lengths and SHA-256 of every
uncompressed entry against the published pack and check the guide index.
For installation, always verify the exact published asset and digest.
Matching extracted text cannot replace that check.
