"""Make and check the release companion from a trusted checkout and the packaged locks."""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from urllib.parse import unquote
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
ROOTS = {
    'runtime': 'required runtime',
    'runtime/readers': 'local article and OCR readers, opt-in',
    'runtime/mcp-v2': 'MCP SDK 2, opt-in',
    'tools/update': 'private release verifier',
    'tools/update/portable-node': 'private verifier Node fallback by platform',
    'tools/mcp-clients': 'release tests only',
}
FORMATS = ('spdx', 'cyclonedx')
COMPONENT_INPUTS = ('tools/component-sources.mjs', 'tools/portable-media-lock.json', 'tools/media-toolchain.mjs', 'tools/media-digests.mjs',
                 'tools/ocr-models.mjs', 'tools/tab-witness/witness.js', 'tools/tab-witness/manifest.json',
                 'tools/update/github-root.json', 'assets/public-suffix-generation.json',
                 'assets/public-suffix-source.json', 'assets/public-suffix-list.dat')


def require(ok, detail):
    if not ok:
        raise ValueError(detail)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(obj):
    return (json.dumps(obj, ensure_ascii=False, sort_keys=True, indent=2) + '\n').encode()


def derived(manifest, lock, version):
    """Only add a missing *root* version in two scratch files."""
    original = json.loads(lock)
    root = json.loads(manifest)
    project = original['packages']['']
    name = root['name']
    require(re.fullmatch(r'[a-z0-9][a-z0-9._-]{0,99}', name), 'Unexpected package name')
    require(project['name'] == original['name'] == name, 'Inconsistent lock name')
    for key in ('dependencies', 'devDependencies', 'optionalDependencies'):
        require(root.get(key) == project.get(key), 'Inconsistent direct dependencies')
    filled = 'version' not in root
    for target in (root, original, project):
        require(('version' not in target) == filled and target.get('version', version) == version,
                'Inconsistent product version')
        target['version'] = version
    docs = (encode(root), encode(original)) if filled else (manifest, lock)
    return docs, dict(package=name, version=version, rootVersionAddedInScratch=filled,
                      manifestSHA256=sha(manifest), lockSHA256=sha(lock),
                      preparedManifestSHA256=sha(docs[0]), preparedLockSHA256=sha(docs[1]))


def expected(lock):
    entries = json.loads(lock)['packages']
    result = {}
    for location, spec in entries.items():
        if not location:
            continue
        name = location.split('node_modules/')[-1]
        key = (name, spec['version'])
        require(spec['integrity'].startswith('sha512-'), 'Unexpected hash algorithm')
        checksum = base64.b64decode(spec['integrity'][7:], validate=True)
        require(len(checksum) == 64 and spec['resolved'].startswith('https://registry.npmjs.org/'),
                'Unexpected package source')
        value = (checksum.hex(), spec['resolved'], spec.get('license'))
        require(key not in result or result[key] == value, 'Divergent data for ' + str(key))
        result[key] = value
    require(result, 'Empty lockfile')
    return result


def placements(lock):
    """Retain physical copies even when npm prints one row per package/version."""
    result = {}
    for location, spec in json.loads(lock)['packages'].items():
        if location:
            key = (location.split('node_modules/')[-1], spec['version'])
            result.setdefault(key, []).append(location)
    return {key: sorted(paths) for key, paths in result.items()}


def release_graph(lock, meta):
    """Resolve ordinary, nested and peer npm edges for these standalone v3 locks."""
    data = json.loads(lock)
    nodes = data['packages']
    require(data['lockfileVersion'] == 3 and not nodes[''].get('workspaces'), 'Unsupported lock layout')

    def name(loc):
        return ((loc.split('node_modules/')[-1], nodes[loc]['version']) if loc
                else (meta['package'], meta['version']))

    def parent(loc):
        return loc.rsplit('node_modules/', 1)[0].rstrip('/')

    result = set()
    for path, spec in nodes.items():
        require(not spec.get('link') and not spec.get('devDependencies'), 'Unsupported release dependency group')
        for field, role in (('dependencies', 'DEPENDENCY_OF'), ('optionalDependencies', 'OPTIONAL_DEPENDENCY_OF'),
                            ('peerDependencies', 'PREREQUISITE_FOR')):
            for package in spec.get(field, {}):
                peer = field == 'peerDependencies'
                if peer and package in spec.get('dependencies', {}):
                    continue
                if field != 'optionalDependencies' and package in spec.get('optionalDependencies', {}):
                    continue
                current = parent(path) if peer else path
                while True:
                    child = (current + '/' if current else '') + 'node_modules/' + package
                    if child in nodes:
                        result.add((name(path), name(child), role))
                        break
                    if not current:
                        require(peer and spec.get('peerDependenciesMeta', {}).get(package, {}).get('optional'),
                                'Unresolved dependency in lock: ' + package)
                        break
                    current = parent(current)
    return result


def normalized(data, kind, lock):
    """npm 10 predates npm/cli#7992. Coalesce only equal copies at verified locations.

    Only called on fresh generator output. A published document with duplicate
    IDs always fails. The check below reconstructs the graph from the lock.
    """
    spdx = kind == 'spdx'
    key = 'packages' if spdx else 'components'
    identity = 'SPDXID' if spdx else 'bom-ref'
    copies = {}
    for row in data[key]:
        copies.setdefault(row[identity], []).append(row)
    sites = placements(lock)
    unique = []
    for group in copies.values():
        first = group[0]
        if len(group) > 1:
            source = (first['name'], first['versionInfo']) if spdx else (
                (first.get('group') + '/' if first.get('group') else '') + first['name'], first['version'])
            paths, others = [], []
            for item in group:
                copy = dict(item)
                if spdx:
                    paths.append(copy.pop('packageFileName'))
                else:
                    props = copy['properties']
                    path, = [v for v in props if v['name'] == 'cdx:npm:package:path']
                    paths.append(path['value'])
                    copy['properties'] = [v for v in props if v is not path]
                others.append(copy)
            require(sites.get(source) == sorted(paths) and all(v == others[0] for v in others),
                    'Conflicting duplicate component: ' + str(source))
            # The identifier now describes the distribution, not just its first copy.
            first = others[0]
        unique.append(first)
    data[key] = unique
    if spdx:
        data['relationships'] = list({encode(link): link for link in data['relationships']}.values())
    else:
        adjacent = {}
        for edge in data['dependencies']:
            require(set(edge) == {'ref', 'dependsOn'}, 'Unsupported CycloneDX dependency')
            adjacent.setdefault(edge['ref'], set()).update(edge['dependsOn'])
        data['dependencies'] = [{'ref': k, 'dependsOn': sorted(v)} for k, v in adjacent.items()]
    return data


def verify_graph(obj, kind, expected_edges):
    if kind == 'spdx':
        ref = {r['SPDXID']: (r['name'], r['versionInfo']) for r in obj['packages']}
        links = obj['relationships']
        root = obj['documentDescribes'][0]
        described = [link for link in links if link['relationshipType'] == 'DESCRIBES']
        require(len(described) == 1 and described[0]['spdxElementId'] == obj['SPDXID'] and
                described[0]['relatedSpdxElement'] == root, 'SPDX document relationship mismatch')
        actual = {(ref[r['relatedSpdxElement']], ref[r['spdxElementId']], r['relationshipType'])
                  for r in links if r['relationshipType'] != 'DESCRIBES'}
        require(actual == expected_edges and len(links) == len(actual) + 1, 'SPDX dependency graph mismatch')
    else:
        nodes = [obj['metadata']['component']] + obj['components']
        ref = {r['bom-ref']: ((r['group'] + '/' if r.get('group') else '') + r['name'], r['version']) for r in nodes}
        links = obj['dependencies']
        actual = {(ref[r['ref']], ref[target]) for r in links for target in r['dependsOn']}
        require(len(links) == len(ref) and {r['ref'] for r in links} == set(ref) and
                sum(len(r['dependsOn']) for r in links) == len(actual) and
                actual == {(a, b) for a, b, _ in expected_edges}, 'CycloneDX dependency graph mismatch')

def verify_bom(data, kind, pins, meta):
    obj = json.loads(data)
    if kind == 'spdx':
        require(obj['spdxVersion'].startswith('SPDX-') and len(obj['documentDescribes']) == 1, 'SPDX header')
        roots = [p for p in obj['packages'] if p['SPDXID'] == obj['documentDescribes'][0]]
        require(len(roots) == 1, 'Ambiguous SPDX root')
        root, = roots
        require((root['name'], root['versionInfo']) == (meta['package'], meta['version']), 'SPDX root mismatch')
        items = [p for p in obj['packages'] if p is not root]
        identifiers = [p['SPDXID'] for p in obj['packages']]
    else:
        require(obj['bomFormat'] == 'CycloneDX', 'CycloneDX header')
        root = obj['metadata']['component']
        require((root['name'], root['version']) == (meta['package'], meta['version']), 'CycloneDX root mismatch')
        items = obj['components']
        identifiers = [p['bom-ref'] for p in [root] + items]
    require(len(identifiers) == len(set(identifiers)) and len(items) == len(pins), 'Component count or identifier conflict')
    found = set()
    for entry in items:
        if kind == 'spdx':
            key = (entry['name'], entry['versionInfo'])
            hashes = [h['checksumValue'] for h in entry['checksums'] if h['algorithm'] == 'SHA512']
            sources = [entry['downloadLocation']]
            purls = [v['referenceLocator'] for v in entry['externalRefs'] if v['referenceType'] == 'purl']
        else:
            key = ((entry['group'] + '/' if entry.get('group') else '') + entry['name'], entry['version'])
            hashes = [h['content'] for h in entry['hashes'] if h['alg'] == 'SHA-512']
            sources = [v['url'] for v in entry['externalReferences'] if v['type'] == 'distribution']
            purls = [entry['purl']]
        require(key in pins and key not in found, 'Unexpected or repeated component ' + str(key))
        found.add(key)
        digest, url, _ = pins[key]
        require(hashes == [digest] and sources == [url], 'Integrity or source mismatch for ' + str(key))
        require(len(purls) == 1 and unquote(purls[0]) == 'pkg:npm/' + '@'.join(key), 'Package URL mismatch for ' + str(key))
    require(found == set(pins), 'Incomplete SBOM')


def npm_scratch(meta, files):
    output = {}
    npm = shutil.which('npm.cmd') or shutil.which('npm')
    with tempfile.TemporaryDirectory() as tmp:
        cwd = Path(tmp) / meta['package']
        cwd.mkdir()
        names = ('package.json', 'package-lock.json')
        for file, data in zip(names, files):
            (cwd / file).write_bytes(data)
        for fmt in FORMATS:
            result = subprocess.check_output(
                [npm, 'sbom', '--ignore-scripts', '--package-lock-only', '--offline', '--include=optional',
                 '--include=dev', '--include=peer', '--sbom-format=' + fmt], timeout=120, cwd=cwd)
            require(files == tuple((cwd / f).read_bytes() for f in names), 'npm changed a prepared input')
            output[fmt] = encode(normalized(json.loads(result), fmt, files[1]))
    return output


def collect(bundle, source, check=None):
    info = json.loads(bundle.read('RELEASE-BUILD.json'))
    version = info['version']
    locks = {name.removesuffix('/package-lock.json') for name in bundle.namelist()
             if name.endswith('/package-lock.json')}
    require(locks == set(ROOTS), 'Account for each packaged npm lock')
    index = dict(schema=1, project=info['repository'], version=version, commit=info['commit'],
                 archiveSHA256=sha(source.read_bytes()), roots={},
                 scope='Locked sources across platforms. Optional packages may be absent from a given installation.')
    parts = {}
    for location, role in ROOTS.items():
        manifest = bundle.read(location + '/package.json')
        lock = bundle.read(location + '/package-lock.json')
        prepared, meta = derived(manifest, lock, version)
        pins = expected(lock)
        sites = placements(lock)
        graph = release_graph(lock, meta)
        files = npm_scratch(meta, prepared) if check is None else None
        index['roots'][location] = dict(meta, role=role, uniquePackages=len(pins))
        for kind in FORMATS:
            key = location + '/' + kind + '.json'
            data = files[kind] if check is None else check.read(key)
            verify_bom(data, kind, pins, meta)
            verify_graph(json.loads(data), kind, graph)
            parts[key] = data
        parts[location + '/lock-sources.json'] = encode([
            dict(name=key[0], version=key[1], sha512=v[0], source=v[1], declaredLicense=v[2], locations=sites[key])
            for key, v in sorted(pins.items())])
    # Run only trusted local source. Neither the ZIP nor an SBOM supplies the command.
    for name in COMPONENT_INPUTS:
        require((ROOT / name).read_bytes() == bundle.read(name), 'Local component inputs differ from release: ' + name)
    sources = json.loads(subprocess.check_output(['node', 'tools/component-sources.mjs'], cwd=ROOT, timeout=30))
    parts['external.json'] = encode(sources)
    index['sha256'] = {k: sha(v) for k, v in parts.items()}
    parts['index.json'] = encode(index)
    return parts


def verify(source, companion):
    with ZipFile(source) as bundle, ZipFile(companion) as check:
        members = check.infolist()
        require(len(members) == 2 + 3 * len(ROOTS) and sum(x.file_size for x in members) < 32 * 1024**2,
                'Unexpected component archive size')
        expected_files = collect(bundle, source, check)
        require(len(members) == len(expected_files) and set(check.namelist()) == set(expected_files)
                and all(check.read(k) == v for k, v in expected_files.items()), 'Invalid companion contents')
        return json.loads(expected_files['index.json'])


def generate(folder):
    source, = [
        p for p in folder.iterdir() if re.fullmatch(r'DevAiAye-v[0-9]+\.[0-9]+\.[0-9]+\.zip', p.name)]
    target = source.with_suffix('.sbom.zip')
    sums = folder / 'SHA256SUMS'
    before = sums.read_bytes()
    require(not target.exists() and target.name.encode() not in before, 'Use a fresh release directory')
    memory = io.BytesIO()
    with ZipFile(source) as bundle, ZipFile(memory, 'w') as archive:
        for name, body in sorted(collect(bundle, source).items()):
            item = ZipInfo(name)
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            archive.writestr(item, body, compress_type=ZIP_DEFLATED)
    index = verify(source, memory)
    with target.open('xb') as f:
        f.write(memory.getvalue())
    with sums.open('ab') as f:
        f.write((sha(target.read_bytes()) + '  ' + target.name + '\n').encode())
    print({k: v['uniquePackages'] for k, v in index['roots'].items()})


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('release', type=Path)
    args = parser.parse_args()
    generate(args.release)