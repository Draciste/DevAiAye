"""Exercise checkout, archive and dirty-copy identity without network access."""
import hashlib
import importlib.machinery
import importlib.util
import json
import os
import py_compile
import runpy
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOOL_DIR = "tools"
PROJECT = "DevAiAye"
META = "RELEASE.json"
PACKAGES = ["package.json","tools/tab-witness/manifest.json","runtime/package.json"]
LOCK = "runtime/package-lock.json"


class SourceOnlyLoader(importlib.machinery.SourceFileLoader):
    """Test the current file even when an older cache has its size and timestamp."""

    def get_code(self, fullname):
        return self.source_to_code(self.get_data(self.path), self.path)


def load_publisher(path=ROOT / ".github/scripts/publish-release.py"):
    loader = SourceOnlyLoader("publisher", str(path))
    spec = importlib.util.spec_from_file_location(loader.name, path, loader=loader)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class PublisherTests(unittest.TestCase):
    def setUp(self):
        self.mod = load_publisher()
        self.tag, self.sha, self.run_id = "v1.2.3", "a" * 40, "123"
        self.repo = "Draciste/" + PROJECT
        self.run = dict(workflow_id=42, head_sha=self.sha, head_branch=self.tag, event="push",
                        repository={"full_name": self.repo}, head_repository={"full_name": self.repo},
                        status="completed", conclusion="success", run_attempt=2)
        route = "actions/runs/" + self.run_id
        def job(job_id, name, steps):
            return dict(id=job_id, name=name, status="completed", conclusion="success",
                        head_sha=self.sha, run_id=int(self.run_id),
                        steps=[dict(name=step, status="completed", conclusion="success") for step in steps])

        self.job = job(20, "Release archive verified", ("Verify the tested release digests", "Attest the tested release assets",
                                                            "Record the archive accepted by every test job"))
        required = [
            ("test (ubuntu-24.04, 26)", ("Test release with disposable Chrome",)),
            ("test (macos-26, 26)", ("Test release with disposable Chrome",)),
            ("test (windows-2025, 26)", ("Test release with disposable Chrome",)),
            ("test (ubuntu-24.04, 24)", ("Test release with disposable Chrome",)),
            ("test (ubuntu-24.04, 22.19.0)", ("Test release with disposable Chrome",
                                             "Verify the packaged CLI at the minimum Node.js version")),
        ]
        self.platform_jobs = [job(index, name, ("Verify the installed archive inventory", "Test release identity and changed files",
                                                     "Check the guide index against the extracted release", "Check release tag",
                                                     "Check clean dependencies and isolated verifier recovery",
                                                     "Test optional local readers and independent MCP clients", *steps,
                                                     "Retain per-case results including platform exemptions"))
                              for index, (name, steps) in enumerate(required, 1)]
        native = ("native (ubuntu-24.04-arm, arm64)", "native (windows-11-arm, arm64)", "native (macos-26-intel, x64)")
        for ident, name in enumerate(native, 10):
            self.platform_jobs.append(job(ident, name, ("Extract matching native test source",
                "Verify native media, PDF, local OCR and both MCP generations")))
        self.jobs = {1: self.platform_jobs, 2: [self.job]}
        routes = {"commits/" + self.tag: {"sha": self.sha}, "actions/workflows/portability.yml": {"id": 42},
                  route: self.run}
        self.extra_responses = {}

        def fake_api(endpoint):
            if endpoint in self.extra_responses:
                return self.extra_responses[endpoint]
            for attempt, jobs in self.jobs.items():
                if endpoint == f"{route}/attempts/{attempt}/jobs?per_page=100":
                    return {"jobs": jobs, "total_count": len(jobs)}
            return routes[endpoint]

        self.enter_mock("api", side_effect=fake_api)
        self.archive_name = PROJECT + "-" + self.tag + ".zip"
        self.assets = {self.archive_name: b"tested source fixture"}
        self.bundle = "release-" + self.sha + "-1"
        self.proof = {"GITHUB_SHA": self.sha, "GITHUB_RUN_ID": self.run_id, "BUNDLE": self.bundle,
                      "DIGEST": hashlib.sha256(self.assets[self.archive_name]).hexdigest()}
        self.assets[PROJECT + "-" + self.tag + ".guides.zip"] = b"tested guide fixture"
        self.proof["GUIDES_DIGEST"] = hashlib.sha256(b"tested guide fixture").hexdigest()
        self.assets[PROJECT + "-" + self.tag + ".sbom.zip"] = b"tested components"
        self.proof["SBOM_DIGEST"] = hashlib.sha256(b"tested components").hexdigest()
        self.cli = self.enter_mock("gh", side_effect=self.fake_gh)
        self.publish = self.enter_mock("publish")

    def enter_mock(self, name, **kwargs):
        patcher = patch.object(self.mod, name, **kwargs)
        self.addCleanup(patcher.stop)
        return patcher.start()

    def fake_gh(self, *args):
        if args[:2] == ("run", "watch"):
            self.assertEqual(args, ("run", "watch", self.run_id, "--repo", self.repo,
                                    "--exit-status", "--interval", "20"))
            self.run["status"] = "completed"
            return
        self.assertEqual(args[:6], ("run", "download", self.run_id, "-R", self.repo, "--name"))
        name, flag, destination = args[6:]
        self.assertEqual(flag, "--dir")
        folder = Path(destination)
        if name == "release-proof-2":
            (folder / "proof.json").write_text(json.dumps(self.proof), encoding="utf-8")
        else:
            self.assertEqual(name, self.bundle)
            folder.mkdir()
            for filename, data in self.assets.items():
                (folder / filename).write_bytes(data)

    def invoke(self):
        self.mod.publish_tested_run(self.tag, self.run_id)

    def test_no_missing_skipped_or_duplicate_tag_step(self):
        for job in [self.job, *self.platform_jobs]:
            original = job["steps"]
            for index, step in enumerate(original):
                for replacement in [[], [dict(step, conclusion="skipped")], [step, step]]:
                    steps = original[:index] + replacement + original[index+1:]
                    with self.subTest(job=job["name"], step=step["name"], count=len(replacement)), patch.dict(job, steps=steps):
                        with self.assertRaisesRegex(ValueError, "platform matrix"):
                            self.invoke()
                        self.publish.assert_not_called()

    def test_release_link_destinations(self):
        for href in ["../FIELD100.md", "unknown.md", "#local", "/docs/extra.md"]:
            with self.assertRaises(ValueError):
                self.mod.release_links(f"[Notes]({href})", self.tag, [])
        links = "[Field](docs/FIELD100.md#offers) [Upstream](https://example.org/)"
        self.assertEqual(self.mod.release_links(links, self.tag, ["docs/FIELD100.md"]),
                         f"[Field](https://github.com/{self.repo}/blob/{self.tag}/docs/FIELD100.md#offers) [Upstream](https://example.org/)")

    def test_publisher_accepts_tested_archive_and_manual_tag_rerun(self):
        for event, status in [("push", "completed"), ("workflow_dispatch", "in_progress")]:
            with self.subTest(event=event), patch.dict(self.run, event=event, status=status):
                self.cli.reset_mock()
                self.publish.reset_mock()
                self.invoke()
                self.publish.assert_called_once()
                folder, tag, sha = self.publish.call_args.args
                self.assertEqual((folder.name, tag, sha), ("assets", self.tag, self.sha))
                operations = [call.args[:2] for call in self.cli.call_args_list]
                self.assertEqual(operations, ([("run", "watch")] if status == "in_progress" else []) +
                                 [("run", "download"), ("run", "download")])

    def test_publisher_requires_matching_run_identity_before_download(self):
        other = {"full_name": "example/other"}
        for field, value in [("head_branch", "main"), ("workflow_id", 43), ("head_sha", "b" * 40),
                             ("event", "pull_request"), ("repository", other), ("head_repository", other)]:
            with self.subTest(field=field), patch.dict(self.run, {field: value}):
                self.cli.reset_mock()
                self.publish.reset_mock()
                with self.assertRaisesRegex(ValueError, "exact release tag"):
                    self.invoke()
                self.cli.assert_not_called()
                self.publish.assert_not_called()

    def test_publisher_requires_a_successful_run_and_verification_job(self):
        for obj, change in [(self.run, {"conclusion": "failure"}), (self.job, {"conclusion": "skipped"}),
                            (self.job, {"name": "another job"})]:
            with self.subTest(change=change), patch.dict(obj, change):
                self.cli.reset_mock()
                self.publish.reset_mock()
                with self.assertRaisesRegex(ValueError, "passed the platform matrix"):
                    self.invoke()
                self.cli.assert_not_called()
                self.publish.assert_not_called()

    def test_publisher_requires_successful_platform_steps_from_the_selected_bundle(self):
        windows = self.platform_jobs[2]
        for scenarios, replacement, expected in (
            ({1: [], 2: [self.job]}, {}, "missing"),
            ({2: [self.job, dict(windows, id=22, conclusion="skipped")]}, {}, "windows"),
            ({2: [self.job, dict(windows, id=22, steps=windows["steps"][:-1])]}, {}, "windows"),
            ({2: [self.job, dict(windows, id=22, head_sha="b" * 40)]}, {}, "windows"),
            ({}, {"BUNDLE": f"release-{self.sha}-2"}, "missing"),
            ({}, {"BUNDLE": f"release-{self.sha}-3"}, "receipt"),
        ):
            with self.subTest(expected=expected), patch.dict(self.jobs, scenarios), patch.dict(self.proof, replacement):
                with self.assertRaisesRegex(ValueError, expected):
                    self.invoke()
                self.publish.assert_not_called()

    def test_publisher_reads_later_platform_job_pages_and_rejects_an_incomplete_inventory(self):
        endpoint = f"actions/runs/{self.run_id}/attempts/1/jobs?per_page=100"
        first = [{"id": number, "name": f"other {number}"} for number in range(1000, 1100)]
        self.extra_responses[endpoint] = {"total_count": 100 + len(self.platform_jobs), "jobs": first}
        self.extra_responses[endpoint + "&page=2"] = {"total_count": 100 + len(self.platform_jobs), "jobs": self.platform_jobs}
        self.invoke()
        self.publish.assert_called_once()
        self.publish.reset_mock()
        self.extra_responses[endpoint + "&page=2"]["jobs"] = self.platform_jobs[:-1]
        with self.assertRaisesRegex(ValueError, "Incomplete or ambiguous"):
            self.invoke()
        self.publish.assert_not_called()

    def test_publisher_binds_the_receipt_and_downloaded_bytes_before_handoff(self):
        for field, value, message in [("GITHUB_SHA", "b" * 40, "receipt"),
                                      ("GITHUB_RUN_ID", "124", "receipt"),
                                      ("BUNDLE", "release-" + "b" * 40 + "-1", "receipt"),
                                      ("DIGEST", "0" * 64, "archive used"),
                                      ("SBOM_DIGEST", "0" * 64, "component inventory used"),
                                      ("GUIDES_DIGEST", "0" * 64, "guide pack used")]:
            with self.subTest(field=field), patch.dict(self.proof, {field: value}):
                self.publish.reset_mock()
                with self.assertRaisesRegex(ValueError, message):
                    self.invoke()
                self.publish.assert_not_called()


class ReleaseTests(unittest.TestCase):
    def test_multiple_npm_placements_require_the_same_distribution_and_accurate_edges(self):
        checker = runpy.run_path(str(ROOT / '.github/scripts/components.py'))
        locs = ['node_modules/a', 'node_modules/b/node_modules/a']
        lock = json.dumps({'lockfileVersion': 3, 'packages': {
            '': {'dependencies': {'a': '1', 'b': '1'}},
            locs[0]: {'version': '1.0.0'},
            'node_modules/b': {'version': '1.0.0', 'dependencies': {'a': '1'},
                               'peerDependencies': {'a': '1'}},
            locs[1]: {'version': '1.0.0'}}})
        root, a, b = [(name, '1.0.0') for name in ('root', 'a', 'b')]
        graph = checker['release_graph'](lock, dict(package='root', version='1.0.0'))
        self.assertEqual(graph, {(root, a, 'DEPENDENCY_OF'), (root, b, 'DEPENDENCY_OF'), (b, a, 'DEPENDENCY_OF')})
        self.assertEqual(checker['placements'](lock)[a], locs)
        for fmt in ('spdx', 'cyclonedx'):
            def output(second, check):
                if fmt == 'spdx':
                    return {'packages': [dict(name='a', versionInfo=a[1], SPDXID='a', packageFileName=path,
                                              checksums=[value]) for path, value in [(locs[0], 'digest'), (second, check)]],
                            'relationships': []}
                return {'components': [{'name': 'a', 'version': a[1], 'bom-ref': 'a', 'hashes': [value],
                                        'properties': [{'name': 'cdx:npm:package:path', 'value': path}]}
                                       for path, value in [(locs[0], 'digest'), (second, check)]], 'dependencies': []}
            name = 'packages' if fmt == 'spdx' else 'components'
            self.assertEqual(len(checker['normalized'](output(locs[1], 'digest'), fmt, lock)[name]), 1)
            for path, digest in [(locs[0], 'digest'), (locs[1], 'conflict')]:
                with self.assertRaisesRegex(ValueError, 'Conflicting duplicate'):
                    checker['normalized'](output(path, digest), fmt, lock)

    def test_npm_pack_excludes_local_updater_state_and_keeps_runtime_sources(self):
        # Use the actual npm packlist. The root gitignore is not a packing policy.
        expected = {"tools/field-value.mjs", "tools/tab-witness/witness.js",
                    "tools/tab-witness/manifest.json", "tools/update/contract.json",
                    "tools/update/package-lock.json", "tools/update/portable-node/package.json",
                    "tools/update/portable-node/package-lock.json", "runtime/package-lock.json",
                    "tools/update/verifier-cache.mjs", "tools/update/verifier-files.json",
                    "runtime/mcp-v2/package-lock.json", "runtime/mcp-v2/package.json",
                    "runtime/readers/package-lock.json", "runtime/readers/package.json", "tools/ocr-models.mjs"}
        unwanted = {"tools/update/node_modules/demo/index.js", "runtime/readers/node_modules/demo/blob.dat",
                    "runtime/mcp-v2/node_modules/demo/index.js", "tools/mcp-clients/package-lock.json",
                    "tools/update/portable-node/node_modules/demo/index.js",
                    "tools/update/diagnostics.local.json", "tools/update/.env",
                    "tools/tab-witness/session.log", "bridge.config.json"}
        with tempfile.TemporaryDirectory(prefix="DevAiAye pack ") as tmp:
            root = Path(tmp)
            shutil.copyfile(ROOT / "package.json", root / "package.json")
            for item in expected | unwanted:
                target = root / item
                target.parent.mkdir(parents=True, exist_ok=True)
                if item in expected:
                    shutil.copyfile(ROOT / item, target)
                else:
                    target.write_bytes(b"fixture")
            npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
            self.assertTrue(npm, "Node.js with npm is needed for the package checks")
            result = subprocess.check_output(
                [npm, "pack", "--ignore-scripts", "--offline", "--dry-run", "--json"],
                cwd=root, env={**os.environ, "npm_config_update_notifier": "false"})
            files = {f["path"] for f in json.loads(result)[0]["files"]}
            self.assertEqual(expected - files, set())
            self.assertEqual(unwanted & files, set())

    def test_publisher_reads_current_source_despite_matching_bytecode(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "publish-release.py"
            with patch.object(sys, "pycache_prefix", None):
                stamp = 1700000000
                path.write_bytes(b"VALUE = 1\n")
                os.utime(path, (stamp, stamp))
                cache = Path(py_compile.compile(str(path), doraise=True,
                             invalidation_mode=py_compile.PycInvalidationMode.TIMESTAMP))
                before = cache.read_bytes()
                path.write_bytes(b"VALUE = 2\n")
                os.utime(path, (stamp, stamp))
                self.assertEqual(load_publisher(path).VALUE, 2)
                self.assertEqual(cache.read_bytes(), before)
                cache.unlink()
                self.assertEqual(load_publisher(path).VALUE, 2)
                self.assertFalse(cache.exists())

    def assert_published_assets_verified(self, folder, tag, sha, source_root):
        publisher = load_publisher()
        publisher.ROOT = source_root
        names = sorted(file.name for file in folder.iterdir())
        release = {"draft": False, "prerelease": False, "immutable": True, "tag_name": tag,
                   "html_url": "https://example.test/release", "assets": [
                       {"name": name, "digest": "sha256:" + hashlib.sha256((folder / name).read_bytes()).hexdigest()}
                       for name in names]}
        repo = "Draciste/" + PROJECT
        routes = {"commits/" + tag: {"sha": sha}, "immutable-releases": {"enabled": True},
                  "releases/tags/" + tag: release}
        list_command = ("api", "--paginate", "--slurp", "repos/" + repo + "/releases?per_page=100")
        verify_tag = ("release", "verify", tag, "--repo", repo)
        verify_assets = [("release", "verify-asset", tag, str(folder / name), "--repo", repo) for name in names]
        def verify_only(*args):
            if args == list_command:
                return json.dumps([[release]])
            self.assertIn(args, [verify_tag, *verify_assets])
        with patch.object(publisher, "api", side_effect=routes.__getitem__), \
                patch.object(publisher, "gh", side_effect=verify_only) as cli, patch("builtins.print"):
            publisher.publish(folder, tag, sha)
            self.assertCountEqual([call.args for call in cli.call_args_list], [list_command, verify_tag, *verify_assets])
            cli.reset_mock()
            release["assets"][0]["digest"] = "sha256:" + "0" * 64
            with self.assertRaisesRegex(ValueError, "Published asset digests differ"):
                publisher.publish(folder, tag, sha)
            cli.assert_called_once_with(*list_command)

    def test_git_clean_conversion_and_byte_controls(self):
        def run(*cmd, success=True):
            result = subprocess.run(cmd, cwd=repo, capture_output=True)
            self.assertEqual(result.returncode == 0, success, (cmd, result.stdout, result.stderr))
            return result.stdout

        with tempfile.TemporaryDirectory() as tmp:
            repo = Path(tmp).resolve()
            for item in [META, LOCK, *PACKAGES, TOOL_DIR + "/release-status.mjs", TOOL_DIR + "/release-integrity.py"]:
                (repo / item).parent.mkdir(exist_ok=True, parents=True)
                shutil.copyfile(ROOT / item, repo / item)
            run("git", "init", "-q")
            run("git", "config", "core.autocrlf", "true")
            run("git", "config", "core.safecrlf", "false")
            (repo / ".gitattributes").write_bytes(b"* text=auto eol=lf\n*.wire -text\n")
            (repo / "exact.wire").write_bytes(b"keep\r\n")
            (repo / "opaque.bin").write_bytes(b"\0\r\n\xff")
            name = "unicode test.txt"
            fixture = repo / name
            lf = "Příliš 🐉\nWrocław\n".encode()
            fixture.write_bytes(lf)
            run("git", "add", ".")
            run("git", "-c", "user.name=Release Test", "-c", "user.email=release@example.invalid",
                "-c", "commit.gpgsign=false", "commit", "-qm", "fixture")
            check = [sys.executable, TOOL_DIR + "/release-integrity.py"]
            status = ["node", TOOL_DIR + "/release-status.mjs", "--verify-files"]
            self.assertFalse(json.loads(run(*check))["differences"])
            self.assertEqual(json.loads(run(*status))["source"]["verification"]["state"], "match")
            for label, data in [("CRLF", lf.replace(b"\n", b"\r\n")),
                                ("mixed LF/CRLF", lf.replace(b"\n", b"\r\n", 1))]:
                with self.subTest(label=label):
                    fixture.write_bytes(data)
                    run("git", "add", "--", name)
                    self.assertFalse(run("git", "status", "--porcelain"))
                    self.assertEqual(json.loads(run(*check, success=False))["differences"], {name: label})
                    observed = json.loads(run(*status, success=False))["source"]
                    self.assertFalse(observed["dirty"])
                    self.assertEqual(observed["verification"]["lineEndings"],
                                     [{"path": name, "format": "crlf" if label == "CRLF" else "mixed"}])
            # A local rule can silently override the repository's eol=lf.
            rule = repo / ".git/info/attributes"
            rule.parent.mkdir(exist_ok=True)
            rule.write_bytes(b"*.txt text eol=crlf\n")
            fixture.write_bytes(lf.replace(b"\n", b"\r\n"))
            run("git", "add", "--", name)
            self.assertFalse(run("git", "status", "--porcelain"))
            self.assertEqual(json.loads(run(*status, success=False))["source"]["verification"]["lineEndings"],
                             [{"path": name, "format": "crlf"}])
            rule.unlink()
            for bad in (lf[:-1], b"\xef\xbb\xbf" + lf, lf.replace(b"\n", b"\r"),
                        lf.replace(b"\n", b"\r\r\n"), lf + b" ", lf + b"edit\r\n"):
                with self.subTest(data=bad):
                    fixture.write_bytes(bad)
                    self.assertEqual(json.loads(run(*check, success=False))["differences"],
                                     {name: "different bytes"})
            fixture.write_bytes(lf)
            run("git", "add", "--", name)
            self.assertFalse(json.loads(run(*check))["differences"])
            self.assertEqual(json.loads(run(*status))["source"]["verification"]["state"], "match")

    def test_archive_uses_committed_bytes_and_detects_modified_install(self):
        def run(*args, cwd, ok=True):
            proc = subprocess.run(args, cwd=cwd, capture_output=True, text=True, encoding="utf-8")
            self.assertEqual(proc.returncode == 0, ok, (proc.stdout, proc.stderr))
            return proc.stdout
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            root = base / "source with spaces"
            root.mkdir()
            tracked = [META, LOCK, *PACKAGES, ".gitattributes", "RELEASE-REVISION",
                       TOOL_DIR + "/release-status.mjs", TOOL_DIR + "/build-release.py",
                       TOOL_DIR + "/build-guide-pack.py", "CHANGELOG.md",
                       json.loads((ROOT / META).read_bytes())["changes"]]
            tracked.append(TOOL_DIR + "/release-integrity.py")
            component_tools = ROOT / '.github/scripts/components.py'
            definitions = runpy.run_path(str(component_tools))
            tracked.extend(definitions['COMPONENT_INPUTS'])
            tracked.extend(folder + '/' + name for folder in definitions['ROOTS']
                           for name in ['package.json', 'package-lock.json'])
            for item in set(tracked):
                target = root / item
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / item, target)
            # The outer CI job may itself be running from an expanded Git archive.
            (root / "RELEASE-REVISION").write_bytes(b"$Format:%H$\n")
            (root / "docs").mkdir(exist_ok=True)
            (root / "docs/sample.md").write_bytes(b"# Sample\n")
            run(sys.executable, TOOL_DIR + "/build-guide-pack.py", "--write-index", cwd=root)
            sample = root / "docs/sample.md"
            sample.write_bytes(b"# Sample\r\n")
            run(sys.executable, TOOL_DIR + "/build-guide-pack.py", "--check", cwd=root, ok=False)
            sample.write_bytes(b"# Sample\n")
            run(sys.executable, TOOL_DIR + "/build-guide-pack.py", "--check", cwd=root)
            tracked_sample = "tracked-fixture.txt"
            (root / tracked_sample).write_bytes(b"committed\n")
            run("git", "init", "-q", cwd=root)
            run("git", "add", ".", cwd=root)
            run("git", "-c", "user.name=Release Test", "-c", "user.email=release@example.invalid",
                "-c", "commit.gpgsign=false", "commit", "-qm", "fixture", cwd=root)
            version = json.loads((root / META).read_bytes())["version"]
            tag = "v" + version
            run("git", "-c", "tag.gpgsign=false", "tag", tag, cwd=root)
            status = ["node", TOOL_DIR + "/release-status.mjs", "--verify-files"]
            self.assertEqual(json.loads(run(*status, cwd=root))["source"]["verification"]["state"], "match")
            (root / "private-local.txt").write_text("not shipped", encoding="utf-8")
            self.assertTrue(json.loads(run(*status, cwd=root, ok=False))["source"]["dirty"])
            (root / tracked_sample).write_bytes(b"uncommitted edit\n")
            build = [sys.executable, TOOL_DIR + "/build-release.py"]
            run(*build, str(base / "bad"), "--tag", tag + ".9", cwd=root, ok=False)
            attributes = root / ".git/info/attributes"
            attributes.parent.mkdir(exist_ok=True)
            for i, override in enumerate(("text eol=crlf", "export-ignore", "export-subst")):
                with self.subTest(override=override):
                    rule = (tracked_sample + " " + override if i < 2 else "RELEASE-REVISION -export-subst")
                    attributes.write_bytes((rule + "\n").encode())
                    dest = base / f"override-{i}"
                    result = subprocess.run([*build, str(dest), "--tag", tag], cwd=root, capture_output=True)
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn(b"differ from commit", result.stderr)
                    self.assertFalse(list(dest.glob("*.zip")))
            attributes.unlink()
            run(*build, str(base / "bundle"), "--tag", tag, cwd=root)
            run(sys.executable, str(component_tools), str(base / "bundle"), cwd=root)
            output = root / "detached-install"
            stem = PROJECT + "-" + tag
            with zipfile.ZipFile(base / "bundle" / (stem + ".zip")) as archive:
                self.assertNotIn("private-local.txt", archive.namelist())
                self.assertEqual(archive.read(tracked_sample), b"committed\n")
                archive.extractall(output)
            manifest = (base / "bundle" / (stem + ".manifest.json")).read_bytes()
            with zipfile.ZipFile(base / "bundle" / (stem + ".guides.zip")) as pack:
                self.assertEqual(pack.read("docs/sample.md"), b"# Sample\n")
                self.assertEqual(pack.read("docs/guide-index.json"), (output / "docs/guide-index.json").read_bytes())
            self.assertEqual((output / "RELEASE-BUILD.json").read_bytes(), manifest)
            identity = json.loads(run(*status, cwd=output))["source"]
            self.assertEqual(identity["kind"], "release-archive")
            self.assertEqual(identity["manifestDigest"], "sha256:" + hashlib.sha256(manifest).hexdigest())
            self.assertEqual(identity["verification"]["state"], "match")
            self.assert_published_assets_verified(base / "bundle", tag, identity["commit"], root)
            # Even a perfectly self-consistent manifest must not authorize a different blob.
            altered = base / "altered"
            shutil.copytree(base / "bundle", altered)
            meta_path = altered / (stem + ".manifest.json")
            altered_meta = json.loads(manifest)
            wrong = b"committed\r\n"
            altered_meta["files"][tracked_sample] = hashlib.sha256(wrong).hexdigest()
            meta_path.write_bytes((json.dumps(altered_meta, sort_keys=True, indent=2) + "\n").encode())
            with zipfile.ZipFile(base / "bundle" / (stem + ".zip")) as old, \
                    zipfile.ZipFile(altered / (stem + ".zip"), "w") as new:
                for entry in old.infolist():
                    data = old.read(entry)
                    if entry.filename == tracked_sample:
                        data = wrong
                    elif entry.filename == "RELEASE-BUILD.json":
                        data = meta_path.read_bytes()
                    new.writestr(entry, data)
            sums = altered / "SHA256SUMS"
            names = [line.split("  ")[1] for line in sums.read_text(encoding="utf-8").splitlines()]
            sums.write_bytes("".join(hashlib.sha256((altered / n).read_bytes()).hexdigest() +
                                     "  " + n + "\n" for n in names).encode())
            publisher = load_publisher()
            publisher.ROOT = root
            with patch.object(publisher, "gh") as cli, self.assertRaisesRegex(ValueError, "ZIP bytes differ"):
                publisher.publish(altered, tag, identity["commit"])
            cli.assert_not_called()
            # The same package name and version with different bytes must not pass the locked inventory.
            bad_bom = base / "bad-bom"
            shutil.copytree(base / "bundle", bad_bom)
            companion = stem + ".sbom.zip"
            with zipfile.ZipFile(base / "bundle" / companion) as old, zipfile.ZipFile(bad_bom / companion, "w") as new:
                for entry in old.infolist():
                    data = old.read(entry)
                    if entry.filename == "runtime/cyclonedx.json":
                        bom = json.loads(data)
                        bom["components"][0]["hashes"][0]["content"] = "0"*128
                        data = json.dumps(bom).encode()
                    new.writestr(entry, data)
            with patch.object(publisher, "gh") as cli, self.assertRaisesRegex(ValueError, "Integrity or source mismatch"):
                publisher.publish(bad_bom, tag, identity["commit"])
            cli.assert_not_called()
            # A substituted graph must fail even with every package name, source and digest intact.
            for fmt in ("spdx", "cyclonedx"):
                edited = base / ("wrong-edge-" + fmt)
                shutil.copytree(base / "bundle", edited)
                with zipfile.ZipFile(base / "bundle" / companion) as old, zipfile.ZipFile(edited / companion, "w") as new:
                    for entry in old.infolist():
                        data = old.read(entry)
                        if entry.filename == f"runtime/{fmt}.json":
                            bom = json.loads(data)
                            if fmt == "spdx":
                                edge = next(e for e in bom["relationships"] if e["relationshipType"] == "DEPENDENCY_OF")
                                edge["relatedSpdxElement"] = edge["spdxElementId"]
                            else:
                                node = next(n for n in bom["dependencies"] if n["dependsOn"])
                                node["dependsOn"][0] = node["ref"]
                            data = json.dumps(bom).encode()
                        new.writestr(entry, data)
                with patch.object(publisher, "gh") as cli, self.assertRaisesRegex(ValueError, "dependency graph mismatch"):
                    publisher.publish(edited, tag, identity["commit"])
                cli.assert_not_called()
            bad_guides = base / "bad-guides"
            shutil.copytree(base / "bundle", bad_guides)
            with zipfile.ZipFile(bad_guides / (stem + ".guides.zip"), "a") as guides:
                guides.writestr("unexpected.md", b"extra\n")
            with patch.object(publisher, "gh") as cli, self.assertRaisesRegex(ValueError, "Guide pack paths"):
                publisher.publish(bad_guides, tag, identity["commit"])
            cli.assert_not_called()
            (output / ".gitattributes").write_bytes(b"modified")
            self.assertEqual(json.loads(run(*status, cwd=output, ok=False))["source"]["verification"]["changed"], [".gitattributes"])
            (output / tracked_sample).unlink()
            changed = json.loads(run(*status, cwd=output, ok=False))["source"]["verification"]["changed"]
            self.assertCountEqual(changed, [".gitattributes", tracked_sample])
            (output / "RELEASE-BUILD.json").unlink()
            unknown_inventory = json.loads(run(*status, cwd=output, ok=False))["source"]
            self.assertEqual(unknown_inventory["kind"], "source-archive")
            self.assertEqual(unknown_inventory["commit"], identity["commit"])


if __name__ == "__main__":
    unittest.main()
