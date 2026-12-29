"""Publish the tested artifact, resuming a partial draft without replacing assets."""
import argparse
import hashlib
import json
import re
import runpy
import subprocess
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REPO = "Draciste/DevAiAye"

# Release requirements are independent of the workflow job inventory.
FULL_SUITE = (
    "Verify the installed archive inventory",
    "Test release identity and changed files",
    "Check the guide index against the extracted release",
    "Check release tag",
    "Check clean dependencies and isolated verifier recovery",
    "Test optional local readers and independent MCP clients",
    "Test release with disposable Chrome",
    "Retain per-case results including platform exemptions",
)
NATIVE_SUITE = ("Extract matching native test source", "Verify native media, PDF, local OCR and both MCP generations")
REQUIRED_PLATFORM_STEPS = {
    "native (ubuntu-24.04-arm, arm64)": NATIVE_SUITE,
    "native (windows-11-arm, arm64)": NATIVE_SUITE,
    "native (macos-26-intel, x64)": NATIVE_SUITE,
    "test (ubuntu-24.04, 24)": FULL_SUITE,
    "test (ubuntu-24.04, 26)": FULL_SUITE,
    "test (macos-26, 26)": FULL_SUITE,
    "test (windows-2025, 26)": FULL_SUITE,
    "test (ubuntu-24.04, 22.19.0)": FULL_SUITE + ("Verify the packaged CLI at the minimum Node.js version",),
}


def gh(*args):
    return subprocess.check_output(["gh", *args], text=True, encoding="utf-8").strip()


def release_links(text, tag, members):
    """Render inline links in the root changelog against the exact release tree."""
    def resolve(match):
        href = match[1]
        if href.startswith("https://"):
            return match[0]
        path = href.partition("#")[0]
        if not re.fullmatch(r"[a-zA-Z0-9._/-]+(?:#[a-zA-Z0-9._-]+)?", href) or path not in members:
            raise ValueError(f"Unverified release link {href}")
        return f"](https://github.com/{REPO}/blob/{tag}/{href})"

    return re.sub(r"\]\(([^)]*)\)", resolve, text)


def api(route):
    return json.loads(gh("api", "repos/" + REPO + "/" + route))


def publish(folder, tag, commit):
    match = re.fullmatch(r"v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", tag)
    if not match or not re.fullmatch(r"[a-f0-9]{40}", commit):
        raise ValueError("A stable tag and the tested commit are required")
    stem = "DevAiAye-" + tag
    names = [stem + ".zip", stem + ".manifest.json", stem + ".guides.zip", stem + ".sbom.zip", "SHA256SUMS"]
    hashes = {n: hashlib.sha256((folder / n).read_bytes()).hexdigest() for n in names}
    expected = "".join(f"{hashes[n]}  {n}\n" for n in names[:-1]).encode()
    manifest = json.loads((folder / names[1]).read_bytes())
    with zipfile.ZipFile(folder / names[0]) as bundle:
        if bundle.read("RELEASE-BUILD.json") != (folder / names[1]).read_bytes():
            raise ValueError("External manifest differs from the tested archive inventory")
        # Independently check the downloaded artifact before creating or resuming a draft.
        verify_tree = runpy.run_path(str(ROOT / "tools/release-integrity.py"))["verify_tree"]
        verify_tree(ROOT, commit, bundle, manifest)
        rows = bundle.read("CHANGELOG.md").decode().splitlines()
        row, = [r for r in rows if r.startswith("| [" + tag[1:] + "](")]
        meta = json.loads(bundle.read("RELEASE.json"))
        guides = runpy.run_path(str(ROOT / "tools/build-guide-pack.py"))
        guides["verify_compact"](bundle, meta["version"], folder / names[2])
        path, anchor = meta["changes"], meta["changesAnchor"]
        if (f"[Notes]({path}#{anchor})" not in row or
                f'<a name="{anchor}"></a>\n<!-- guide: RELEASE_{tag[1:]} -->' not in bundle.read(path).decode()):
            raise ValueError("Changelog and release manifest must identify the same release notes")
        changes = release_links(row.split("|")[3].split(" [Notes]")[0].strip(), tag, bundle.namelist())
    companion = runpy.run_path(str(Path(__file__).with_name('components.py')))
    companion['verify'](folder / names[0], folder / names[3])
    if (folder / names[-1]).read_bytes() != expected or (
        manifest["repository"], manifest["version"], manifest["tag"], manifest["commit"]
    ) != (REPO, tag[1:], tag, commit):
        raise ValueError("The tested asset set does not match this release")
    if api("commits/" + tag)["sha"] != commit:
        raise ValueError("Remote tag differs from the tested commit")
    if api("immutable-releases").get("enabled") is not True:
        raise ValueError("Enable immutable releases before publishing")
    pages = json.loads(gh("api", "--paginate", "--slurp", "repos/" + REPO + "/releases?per_page=100"))
    releases = [r for page in pages for r in page]
    matches = [r for r in releases if r["tag_name"] == tag]
    if len(matches) > 1:
        raise ValueError("Ambiguous releases for this tag")
    release = matches[0] if matches else None
    if not release or release["draft"]:
        for r in releases:
            stable = re.fullmatch(r"v(\d+)\.(\d+)\.(\d+)", r["tag_name"])
            if stable and not r["draft"] and not r["prerelease"] and (
                tuple(map(int, stable.groups())) > tuple(map(int, match.groups()))
            ):
                raise ValueError("A newer stable release is already public")
        if not release:
            notes = changes + "\n\nVerified portable source bundle, compact guide pack, file inventory, CycloneDX and SPDX component inventories, and SHA-256 checksums. " + (
                f"[Release notes](https://github.com/{REPO}/blob/{tag}/{path}#{anchor}) · "
                f"[Update instructions](https://github.com/{REPO}/blob/{tag}/docs/RELEASES.md)."
            )
            notes_file = folder / "release-notes.md"
            notes_file.write_bytes(notes.encode("utf-8"))
            gh("release", "create", tag, "--repo", REPO, "--verify-tag", "--draft",
               "--title", "DevAiAye " + tag[1:], "--notes-file", str(notes_file))
            draft = json.loads(gh("release", "view", tag, "--repo", REPO, "--json", "databaseId"))
            release = api("releases/" + str(draft["databaseId"]))
        if not release["draft"]:
            raise ValueError("Expected an unpublished draft")
        current = {a["name"]: a.get("digest") for a in release["assets"]}
        if not current.keys() <= hashes.keys():
            raise ValueError("Draft contains an unexpected asset")
        for n in names:
            if n not in current:
                gh("release", "upload", tag, str(folder / n), "--repo", REPO)
            elif current[n] != "sha256:" + hashes[n]:
                raise ValueError("Existing draft asset differs: " + n)
        completed = api("releases/" + str(release["id"]))
        uploaded = {a["name"]: a.get("digest") for a in completed["assets"]}
        if uploaded != {n: "sha256:" + h for n, h in hashes.items()}:
            raise ValueError("GitHub draft asset digests do not match")
        if api("commits/" + tag)["sha"] != commit:
            raise ValueError("Tag changed during release preparation")
        gh("release", "edit", tag, "--repo", REPO, "--draft=false", "--latest")
    published = api("releases/tags/" + tag)
    if published["draft"] or published["prerelease"] or not published.get("immutable"):
        raise ValueError("Expected a published immutable stable release")
    if {a["name"]: a.get("digest") for a in published["assets"]} != {n: "sha256:" + h for n, h in hashes.items()}:
        raise ValueError("Published asset digests differ")
    gh("release", "verify", tag, "--repo", REPO)
    for n in names:
        gh("release", "verify-asset", tag, str(folder / n), "--repo", REPO)
    print(published["html_url"])


def attempt_jobs(route, attempt):
    endpoint = f"{route}/attempts/{attempt}/jobs?per_page=100"
    first = api(endpoint)
    rows = list(first["jobs"])
    for page in range(2, (first["total_count"] + 99) // 100 + 1):
        rows.extend(api(f"{endpoint}&page={page}")["jobs"])
    if len(rows) != first["total_count"] or len({job["id"] for job in rows}) != len(rows):
        raise ValueError("Incomplete or ambiguous platform job inventory")
    return rows


def require_job(rows, name, steps, commit, run_id):
    jobs = [row for row in rows if row["name"] == name]
    if not jobs:
        return False
    if len(jobs) == 1:
        job = jobs[0]
        if (job["status"] == "completed" and job["conclusion"] == "success"
                and job["head_sha"] == commit and str(job["run_id"]) == run_id):
            current = job.get("steps") or []
            if all(len(matches := [step for step in current if step["name"] == required]) == 1
                   and matches[0]["status"] == "completed" and matches[0]["conclusion"] == "success"
                   for required in steps):
                return True
    raise ValueError(f"The release archive has not passed the platform matrix: {name}")


def require_platform_matrix(route, current_attempt, bundle_attempt, current_jobs, commit, run_id):
    missing = dict(REQUIRED_PLATFORM_STEPS)
    for attempt in range(current_attempt, bundle_attempt - 1, -1):
        rows = current_jobs if attempt == current_attempt else attempt_jobs(route, attempt)
        # A newer failed or skipped job cannot fall back to an older success.
        for name, steps in tuple(missing.items()):
            if require_job(rows, name, steps, commit, run_id):
                del missing[name]
        if not missing:
            return
    raise ValueError("The release archive has not passed the platform matrix: missing " + ", ".join(missing))


def publish_tested_run(tag, run_id):
    if not re.fullmatch(r"v(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}", tag) or not re.fullmatch(r"[1-9]\d*", run_id):
        raise ValueError("Expected a stable tag and numeric GitHub Actions run ID")
    commit = api("commits/" + tag)["sha"]
    workflow = api("actions/workflows/portability.yml")
    route = "actions/runs/" + run_id
    run = api(route)
    if (run["workflow_id"] != workflow["id"] or run["head_sha"] != commit or
        run["head_branch"] != tag or run["event"] not in ("push", "workflow_dispatch") or
        run["repository"]["full_name"] != REPO or run["head_repository"]["full_name"] != REPO):
        raise ValueError("Expected this repository's portability run on the exact release tag")
    if run["status"] != "completed":
        gh("run", "watch", run_id, "--repo", REPO, "--exit-status", "--interval", "20")
    finished = api(route)
    attempt = finished["run_attempt"]
    if (finished["status"] != "completed" or finished["conclusion"] != "success"
            or type(attempt) is not int or attempt < 1):
        raise ValueError("The release archive has not passed the platform matrix")
    current_jobs = attempt_jobs(route, attempt)
    if not require_job(current_jobs, "Release archive verified",
                       ("Verify the tested release digests", "Attest the tested release assets",
                        "Record the archive accepted by every test job"), commit, run_id):
        raise ValueError("The release archive has not passed the platform matrix")
    with tempfile.TemporaryDirectory() as tmp:
        gh("run", "download", run_id, "-R", REPO, "--name", "release-proof-" + str(attempt), "--dir", tmp)
        proof = json.loads((Path(tmp) / "proof.json").read_bytes())
        bundle = re.fullmatch("release-" + commit + r"-([1-9]\d*)", proof["BUNDLE"])
        if (proof["GITHUB_SHA"] != commit or proof["GITHUB_RUN_ID"] != run_id or not bundle
                or int(bundle[1]) > attempt):
            raise ValueError("Portability receipt does not identify this run's archive")
        require_platform_matrix(route, attempt, int(bundle[1]), current_jobs, commit, run_id)
        folder = Path(tmp) / "assets"
        gh("run", "download", run_id, "-R", REPO, "--name", proof["BUNDLE"], "--dir", str(folder))
        if hashlib.sha256((folder / ("DevAiAye-" + tag + ".zip")).read_bytes()).hexdigest() != proof["DIGEST"]:
            raise ValueError("Download differs from the archive used by the platform matrix")
        if hashlib.sha256((folder / ("DevAiAye-" + tag + ".guides.zip")).read_bytes()).hexdigest() != proof["GUIDES_DIGEST"]:
            raise ValueError("Download differs from the guide pack used by the platform matrix")
        if hashlib.sha256((folder / ("DevAiAye-" + tag + ".sbom.zip")).read_bytes()).hexdigest() != proof["SBOM_DIGEST"]:
            raise ValueError("Download differs from the component inventory used by the platform matrix")
        latest = api(route)
        if (latest["status"], latest["conclusion"], latest["run_attempt"], latest["head_sha"]) != (
                "completed", "success", attempt, commit):
            raise ValueError("The portability run changed before publication")
        publish(folder, tag, commit)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tag")
    parser.add_argument("run_id")
    args = parser.parse_args()
    publish_tested_run(args.tag, args.run_id)
