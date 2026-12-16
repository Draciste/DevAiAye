"""Reproduce the installed guide index and optionally write a compact resource ZIP."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import re
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "docs/guide-index.json"
MARKER = re.compile(rb'^<a name="([a-z0-9-]+)"></a>\n<!-- guide: ([A-Za-z0-9_.-]+) -->\n\n', re.M)
MAX_GUIDE = 1024 * 1024


def inventory(sources, version):
    files, entries, ids = {}, {}, set()
    for name in sorted(sources):
        data = sources[name]()
        if b"\r" in data:
            raise ValueError(f"Expected LF in {name}. Check git ls-files --eol.")
        if data.startswith(b"<!-- devaiaye-guide-redirect -->\n"):
            continue
        if len(data) > MAX_GUIDE:
            raise ValueError(f"Unexpected guide encoding, size or source: {name}")
        data.decode("utf-8")
        record = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        matches = list(MARKER.finditer(data))
        if len(matches) != data.count(b"<!-- guide: "):
            raise ValueError(f"Invalid guide marker in {name}")
        if matches:
            parts = record["sections"] = []
            prefix = f"parts/{name}/"
            entries[prefix + "_head"] = data[:matches[0].start()]
            anchors = set()
            for i, match in enumerate(matches):
                anchor, key = (v.decode("ascii") for v in match.groups())
                if key.casefold() in ids or anchor in anchors:
                    raise ValueError(f"Duplicate guide ID or anchor: {name}#{anchor}")
                ids.add(key.casefold())
                anchors.add(anchor)
                end = matches[i + 1].start() if i + 1 < len(matches) else len(data)
                body = data[match.end():end]
                parts.append({"id": key, "anchor": anchor, "start": match.end(),
                              "bytes": len(body), "sha256": hashlib.sha256(body).hexdigest()})
                entries[prefix + anchor] = body
        else:
            entries[name] = data
        files[name] = record
    index = json.dumps({"format": 1, "version": version, "files": files},
                       ensure_ascii=False, indent=2).encode("utf-8") + b"\n"
    return index, entries


def check_release_reference(index, meta, changelog):
    version = meta["version"]
    path, anchor = meta["changes"], meta["changesAnchor"]
    guide = json.loads(index)["files"][path]
    if not any(s["id"] == "RELEASE_" + version and s["anchor"] == anchor
               for s in guide.get("sections", [])):
        raise ValueError("Current release does not point to its own guide section")
    rows = [r for r in changelog.splitlines() if r.startswith("| [" + version + "](")]
    if len(rows) != 1 or f"[Notes]({path}#{anchor})" not in rows[0]:
        raise ValueError("Changelog must link the current release to its own notes")


def compact(index, entries):
    buffer = io.BytesIO()
    members = {**entries, "docs/guide-index.json": index, "GUIDE-PACK": b"DevAiAye guide pack 1\n"}
    with zipfile.ZipFile(buffer, "w") as archive:
        for name in sorted(members):
            info = zipfile.ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, members[name], compress_type=zipfile.ZIP_DEFLATED)
    return buffer.getvalue()


def release_contents(archive, version):
    sources = {n: (lambda name=n: archive.read(name)) for n in archive.namelist()
               if n.endswith(".md") and ("/" not in n or n.startswith("docs/"))}
    index, entries = inventory(sources, version)
    if archive.read("docs/guide-index.json") != index:
        raise ValueError("Committed Markdown, guide index and release version differ")
    check_release_reference(index, json.loads(archive.read("RELEASE.json")), archive.read("CHANGELOG.md").decode())
    return index, entries


def compact_from_release(archive, version):
    return compact(*release_contents(archive, version))


def verify_compact(archive, version, path):
    # Compare expanded members, independent of zlib versions and ZIP headers.
    index, expected = release_contents(archive, version)
    expected.update({"docs/guide-index.json": index, "GUIDE-PACK": b"DevAiAye guide pack 1\n"})
    with zipfile.ZipFile(path) as guides:
        if sorted(guides.namelist()) != sorted(expected):
            raise ValueError("Guide pack paths differ from the source archive")
        for entry in guides.infolist():
            data = expected[entry.filename]
            if entry.file_size != len(data) or guides.read(entry) != data:
                raise ValueError(f"Guide pack bytes differ from source: {entry.filename}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true", help="check the committed index")
    mode.add_argument("--write-index", action="store_true", help="refresh the index after editing guides")
    mode.add_argument("--archive", type=Path, help="create a fresh compact ZIP matching the current index")
    args = parser.parse_args()
    files = [*ROOT.glob("*.md"), *(ROOT / "docs").rglob("*.md")]
    if any(f.is_symlink() or f.stat().st_size > MAX_GUIDE * 2 for f in files):
        raise ValueError("Unexpected documentation source type or size")
    sources = {f.relative_to(ROOT).as_posix(): f.read_bytes for f in files}
    meta = json.loads((ROOT / "RELEASE.json").read_bytes())
    index, entries = inventory(sources, meta["version"])
    check_release_reference(index, meta, (ROOT / "CHANGELOG.md").read_text(encoding="utf-8"))
    if args.write_index:
        with tempfile.NamedTemporaryFile(dir=INDEX.parent, delete=False) as tmp:
            staged = Path(tmp.name)
        try:
            staged.write_bytes(index)
            os.replace(staged, INDEX)
        finally:
            staged.unlink(missing_ok=True)
        return
    if INDEX.read_bytes() != index:
        parser.exit(1, "Guide index differs. Run python tools/build-guide-pack.py --write-index.\n")
    if args.archive:
        data = compact(index, entries)
        with args.archive.open("xb") as target:
            try:
                target.write(data)
                target.flush()
            except BaseException:
                target.close()
                args.archive.unlink(missing_ok=True)
                raise


if __name__ == "__main__":
    main()
