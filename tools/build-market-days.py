"""Rebuild the public-domain IANA offset cross-check for market days.
Maintainer input is a verified tzdata wheel. No Python install at runtime.
"""
import argparse
import datetime
import hashlib
import io
import json
from pathlib import Path
import zipfile
import zoneinfo

WHEEL_SHA256 = "0a10eec6e13ef16b627fabed9a5f2ba61a62b1c67f327305f4e7e412a70b4aec"
START, END = (int(datetime.datetime(year, 1, 1, tzinfo=datetime.timezone.utc).timestamp())
              for year in (2025, 2033))


def transitions(zone):
    def offset(second):
        instant = datetime.datetime.fromtimestamp(second, datetime.timezone.utc)
        return int(instant.astimezone(zone).utcoffset().total_seconds())

    result = [offset(START)]
    # The supported years in this snapshot have at most one transition in a
    # UTC day. Check the midpoint as well and locate the first changed second.
    step = 43200
    for end in range(START + step, END + 1, step):
        if offset(end) == result[-1]:
            continue
        lo, hi = end - step, end
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if offset(mid) == result[-1]:
                lo = mid
            else:
                hi = mid
        if hi < END:
            result.extend((hi, offset(hi)))
    return tuple(result)


def snapshot(wheel):
    raw = wheel.read_bytes()
    if hashlib.sha256(raw).hexdigest() != WHEEL_SHA256:
        raise ValueError("Unexpected tzdata wheel. Check the pinned version and SHA-256.")
    zones, rules, seen = {}, {}, {}
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        prefix = "tzdata/zoneinfo/"
        version = z.read(prefix + "tzdata.zi").decode().splitlines()[0]
        if version != "# version 2026f":
            raise ValueError("Unexpected IANA release")
        for key in sorted(z.read("tzdata/zones").decode().splitlines()):
            content = z.read(prefix + key)
            if content not in seen:
                zone = zoneinfo.ZoneInfo.from_file(io.BytesIO(content), key=key)
                table = transitions(zone)
                seen[content] = rules.setdefault(table, len(rules))
            zones[key] = seen[content]
    return {"iana": version.split()[-1], "from": START, "until": END,
            "zones": zones, "offsets": list(rules)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wheel", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    target = Path(__file__).resolve().parents[1] / "assets" / "market-days.json"
    data = (json.dumps(snapshot(args.wheel), separators=(",", ":")) + "\n").encode()
    if args.check:
        if data != target.read_bytes():
            raise SystemExit("Market day reference differs")
    else:
        target.write_bytes(data)
    print(hashlib.sha256(data).hexdigest())
