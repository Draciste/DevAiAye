"""Reproduce the verifier pins from the exact npm archives, without installing code."""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import tarfile
import time
from urllib.request import urlopen
from urllib.error import URLError


def digest(b):
    return hashlib.sha256(b).hexdigest()


def read_archive(name, spec, cache):
    expected = 'https://registry.npmjs.org/' + name + '/-/' + name.split('/')[-1] + '-' + spec['version'] + '.tgz'
    if spec['resolved'] != expected or not spec['integrity'].startswith('sha512-'):
        raise ValueError(f'Unsupported source for {name}')
    target = cache / (digest(expected.encode()) + '.tgz') if cache else None
    if target and target.exists():
        body = target.read_bytes()
    else:
        for attempt in range(3):
            try:
                with urlopen(expected, timeout=100) as response:
                    if response.geturl() != expected or response.status != 200:
                        raise ValueError(f'Unexpected registry response for {name}')
                    body = response.read(128 * 1024**2)
                break
            except (TimeoutError, URLError):
                if attempt == 2:
                    raise
                time.sleep(2**attempt)
    if 'sha512-' + base64.b64encode(hashlib.sha512(body).digest()).decode() != spec['integrity']:
        raise ValueError(f'Integrity mismatch for {name}')
    if target and not target.exists():
        with target.open('xb') as f:
            f.write(body)
    return body


def pin(name, spec, cache, portable):
    # The private Node route only loads the native executable and its manifest.
    selected = {'package.json', spec['bin']['node']} if portable else None
    archive = read_archive(name, spec, cache)
    files = {}
    total = 0
    with tarfile.open(fileobj=io.BytesIO(archive), mode='r|gz') as f:
        for item in f:
            if item.isdir():
                continue
            key = item.name.removeprefix('package/')
            if (item.name == key or not key.isascii() or any(c in key for c in '\\\r\n:')
                    or set(key.split('/')) & {'', '.', '..'} or key in files):
                raise ValueError(f'Invalid path in {name}')
            if selected and key not in selected:
                continue
            total += item.size
            if not item.isreg() or total > 256 * 1024**2:
                raise ValueError(f'Unexpected contents in {name}')
            files[key] = digest(f.extractfile(item).read())
    if not files or selected and set(files) != selected:
        raise ValueError(f'Incomplete {name}')
    tree = ''.join(files[k] + '  ' + k + '\n' for k in sorted(files))
    return dict(files=len(files), sha256=digest(tree.encode()), size=total)


def collect(directory, cache, portable=False):
    lock = (directory / 'package-lock.json').read_bytes()
    manifest = (directory / 'package.json').read_bytes()
    packages = json.loads(lock)['packages']
    kind = 'optionalDependencies' if portable else 'dependencies'
    if packages[''][kind] != json.loads(manifest)[kind]:
        raise ValueError('Lock root does not match manifest')
    pins = {}
    for path, spec in sorted(packages.items()):
        if not path:
            continue
        name = path.removeprefix('node_modules/')
        if name == path or 'node_modules/' in name or name in pins:
            raise ValueError('Review changed installer layout')
        pins[name] = pin(name, spec, cache, portable)
    return dict(lock=digest(lock), manifest=digest(manifest), packages=pins)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, help='Optional local cache for integrity-checked archives')
    parser.add_argument('--write', action='store_true', help='Regenerate after a reviewed installer lock change')
    args = parser.parse_args()
    if args.cache:
        args.cache.mkdir(exist_ok=True, parents=True)
    root = Path(__file__).resolve().parents[2] / 'tools' / 'update'
    out = root / 'verifier-files.json'
    pins = dict(libraries=collect(root, args.cache), node=collect(root / 'portable-node', args.cache, True))
    data = (json.dumps(pins, indent=2, ensure_ascii=True) + '\n').encode()
    if args.write:
        out.write_bytes(data)
    if out.read_bytes() != data:
        raise SystemExit('Verifier pins differ from the locked npm archives')
    print({k: len(v['packages']) for k, v in pins.items()})


if __name__ == '__main__':
    main()
