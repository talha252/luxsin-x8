"""Offline source, Android asset, documentation and release consistency checks."""
import argparse
import ast
from collections import Counter
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'android/assets'
FEED = ROOT / 'distribution/android'
ANDROID = '{http://schemas.android.com/apk/res/android}'


def source_files():
    if (ROOT / '.git').exists():
        out = subprocess.check_output(['git', 'ls-files', '-co', '--exclude-standard', '-z'], cwd=ROOT)
        return sorted({ROOT / p.decode() for p in out.split(b'\0') if p})
    return sorted(p for p in ROOT.rglob('*') if p.is_file() and
                  not {'build', '.git', '__pycache__', '.venv'}.intersection(p.relative_to(ROOT).parts))


def markdown(text):
    """Check repository-relative inline links outside fenced samples."""
    return re.sub(r'(?ms)^ *\x60{3}.*?^ *\x60{3}[ \t]*$', '', text)


def anchors(path):
    names = set()
    for title in re.findall(r'^#{1,6} (.+)$', markdown(path.read_text(encoding='utf-8')), re.M):
        title = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', title)
        name = re.sub(r'[^\w\- ]', '', title.lower().strip()).replace(' ', '-')
        unique = name
        i = 0
        while unique in names:
            i += 1
            unique = f'{name}-{i}'
        names.add(unique)
    return names


class AssetRefs(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = Counter()
        self.refs = []

    def handle_starttag(self, tag, attrs):
        row = dict(attrs)
        if row.get('id'):
            self.ids[row['id']] += 1
        if tag in ('script', 'link', 'img', 'use'):
            ref = row.get('src') or row.get('href')
            if ref and not ref.startswith('data:'):
                self.refs.append(ref)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--release', choices=['candidate', 'stable'],
                        help='Also verify approval, package bytes, build report and feed ordering.')
    args = parser.parse_args()
    files = source_files()
    errors, counts, slugs = [], Counter(), {}

    def check(ok, note):
        if not ok:
            errors.append(note)

    for path in files:
        label = path.relative_to(ROOT).as_posix()
        if not path.is_file():
            errors.append('Missing tracked file ' + label)
            continue
        suffix = path.suffix
        counts[suffix] += 1
        if suffix in ('.png', '.apk'):
            continue
        text = path.read_text(encoding='utf-8')
        if suffix in ('.js', '.mjs'):
            subprocess.run(['node', '--check', str(path)], check=True)
        elif suffix == '.py':
            ast.parse(text, filename=label)
        elif suffix == '.xml':
            ElementTree.fromstring(text)
        elif suffix == '.json':
            json.loads(text)
        elif suffix == '.md':
            for target in re.findall(r'\]\(([^ )\n]+)\)', markdown(text)):
                url = urlsplit(target)
                if url.scheme or url.netloc:
                    continue
                dest = (path.parent / unquote(url.path)).resolve() if url.path else path
                counts['refs'] += 1
                if ROOT not in dest.parents or not dest.exists():
                    errors.append(f'{label} missing local target {target}')
                elif dest.suffix == '.md' and url.fragment:
                    if dest not in slugs:
                        slugs[dest] = anchors(dest)
                    check(unquote(url.fragment) in slugs[dest], f'{label} missing heading {target}')
        elif path.parent == ASSETS and suffix == '.html':
            doc = AssetRefs()
            doc.feed(text)
            for name, number in doc.ids.items():
                check(number == 1, f'{label} repeats id {name}')
            for ref in doc.refs:
                counts['assets'] += 1
                if ref.startswith('#'):
                    check(ref[1:] in doc.ids, f'{label} missing icon {ref}')
                else:
                    dst = (ASSETS / ref).resolve()
                    check(ASSETS in dst.parents and dst.is_file(), f'{label} missing asset {ref}')

    manifest = ElementTree.parse(ROOT / 'android/AndroidManifest.xml').getroot()
    version = manifest.get(ANDROID + 'versionName')
    code = int(manifest.get(ANDROID + 'versionCode'))
    changes = (ASSETS / 'updates.js').read_text(encoding='utf-8')
    entry = re.search(r'<strong>(\d+\.\d+\.\d+) · ', changes)
    check(entry and entry[1] == version, 'First update history entry differs from manifest')
    check(f"version||'{version}'" in changes, 'Fallback app version differs from manifest')
    check(f'{version} | Read-only check' in (ASSETS / 'monitor.js').read_text(encoding='utf-8'),
          'Diagnostic report version differs from manifest')
    if args.release:
        approved = json.loads((ROOT / 'android/approved.json').read_bytes())
        stable = json.loads((FEED / 'stable.json').read_bytes())
        check(approved['versionName'] == version and approved['versionCode'] == code
              and approved['package'] == manifest.get('package'), 'Approval differs from manifest')
        if args.release == 'stable' or stable['versionCode'] == code:
            check(stable == approved, 'Feed differs from approval')
        else:
            check(stable['versionCode'] < code, 'Candidate would downgrade the feed')
        for data in [approved, stable]:
            apk = FEED / ('X8-Monitor-v' + data['versionName'] + '.apk')
            check(apk.is_file() and apk.stat().st_size == data['size'] and
                  hashlib.sha256(apk.read_bytes()).hexdigest() == data['sha256'],
                  'APK size or SHA-256 differs from metadata for ' + apk.name)
        checksums = {}
        for line in (ROOT / 'reports/SHA256SUMS').read_text(encoding='utf-8').splitlines():
            digest, filename = line.split('  ', 1)
            location = (ROOT / filename).resolve()
            check(filename not in checksums and ROOT in location.parents and location.is_file()
                  and hashlib.sha256(location.read_bytes()).hexdigest() == digest,
                  'Invalid or duplicate checksum for ' + filename)
            checksums[filename] = digest
        check(checksums.get('distribution/android/X8-Monitor-v' + version + '.apk') == approved['sha256'],
              'Current APK missing from checksums')
        report = (ROOT / 'reports/apk.txt').read_text(encoding='utf-8')
        check('SHA-256: ' + approved['sha256'] in report and
              f"versionCode='{code}' versionName='{version}'" in report, 'Build report mismatch')
    print(f'{len(files)} files, {counts[".md"]} Markdown documents, {counts["refs"]} local links, '
          f'{counts["assets"]} Android HTML references, {counts[".js"]+counts[".mjs"]} JS modules, '
          f'{counts[".py"]} Python modules, {counts[".xml"]} XML, {counts[".json"]} JSON')
    if errors:
        raise SystemExit('\n'.join(errors))
    print('PASS project consistency', version, args.release or 'source')


if __name__ == '__main__':
    main()
