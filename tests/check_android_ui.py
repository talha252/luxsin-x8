"""Run the Android browser fixtures against the exact web assets in a local APK."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
LAB = {'ui_bench', 'ui_lab_locale', 'ui_display'}
PICTURES = {
    'ui_tutorial', 'ui_workbench', 'ui_quick_processing', 'ui_overview_fit',
    'ui_eq_studio', 'ui_graph_studio', 'ui_eq_history', 'ui_eq_assist', 'ui_blind',
}


def unpack(apk, target):
    # Trust only the files explicitly present in this checkout. Never extract arbitrary archive paths.
    src = ROOT / 'android/assets'
    expected = {'assets/' + p.relative_to(src).as_posix(): p for p in src.rglob('*') if p.is_file()}
    with ZipFile(apk) as archive:
        names = [name for name in archive.namelist() if name.startswith('assets/')]
        if sorted(names) != sorted(expected):
            raise SystemExit('APK assets differ from checkout or contain duplicate entries')
        for name, path in expected.items():
            data = path.read_bytes()
            if archive.getinfo(name).file_size != len(data) or archive.read(name) != data:
                raise SystemExit('APK asset mismatch: ' + name)
            dest = target / 'android' / name
            dest.parent.mkdir(exist_ok=True, parents=True)
            dest.write_bytes(data)
    print('Verified', len(names), 'assets in APK', hashlib.sha256(apk.read_bytes()).hexdigest(), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk', type=Path)
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--jobs', type=int, choices=range(1, 9), default=2)
    parser.add_argument('--out', type=Path, default=ROOT / 'build/android-ui')
    args = parser.parse_args()
    out = args.out.resolve()
    shots = out / 'shots'
    shots.mkdir(exist_ok=True, parents=True)

    def run(test):
        log = out / (test.stem + '.log')
        cmd = [sys.executable, str(test)]
        if args.chromium:
            cmd += ['--chromium', str(args.chromium.resolve())]
        if test.stem in PICTURES:
            cmd += ['--shots', str(shots)]
        with log.open('w') as stream:
            code = subprocess.run(cmd, stdout=stream, stderr=subprocess.STDOUT, cwd=test.parent.parent).returncode
        print('FAIL' if code else 'PASS', test.stem, flush=True)
        return test.stem if code else None

    with tempfile.TemporaryDirectory() as scratch:
        target = Path(scratch)
        unpack(args.apk, target)
        shutil.copytree(ROOT / 'tests', target / 'tests', ignore=shutil.ignore_patterns('__pycache__'))
        tests = [p for p in (target / 'tests').glob('ui_*.py') if p.stem not in LAB]
        missing = PICTURES.difference(p.stem for p in tests)
        if missing:
            raise SystemExit('Missing expected UI suites: ' + ', '.join(sorted(missing)))
        tests.sort(key=lambda p: (p.stem not in PICTURES, p.stem))
        with ThreadPoolExecutor(args.jobs) as pool:
            failed = list(filter(None, pool.map(run, tests)))
    print(len(tests), 'Android UI suites. Logs and previews in', out)
    if failed:
        raise SystemExit('Failed: ' + ', '.join(failed))


if __name__ == '__main__':
    main()
