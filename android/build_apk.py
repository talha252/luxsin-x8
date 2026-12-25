#!/usr/bin/env python3
"""Build an Android test APK using only local Android SDK tools and the JDK."""
import argparse
import hashlib
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile
from xml.etree import ElementTree as ET
import zipfile

HERE = Path(__file__).resolve().parent
LOCAL = HERE.parent.parent / "tmp" / "android-tools"
DEFAULT_SDK = os.getenv("ANDROID_HOME") or os.getenv("ANDROID_SDK_ROOT") or LOCAL / "sdk"
DEFAULT_KEYS = (LOCAL / "signing" if (LOCAL / "sdk").exists()
                else Path.home() / ".local" / "share" / "x8-monitor" / "signing")
ANDROID = "{http://schemas.android.com/apk/res/android}"
MIN_SDK, TARGET_SDK = 26, 35
LEGACY_ID = "com.lab.x8"
PARALLEL_ID = "com.talha252.x8monitor"
ASSET_EXTENSIONS = {
    ".html", ".css", ".js", ".json", ".svg", ".png", ".jpg", ".webp", ".ico",
    ".woff", ".woff2", ".ttf", ".otf", ".wasm", ".txt",
}
RESOURCE_EXTENSIONS = {".xml", ".png", ".webp", ".jpg", ".ttf", ".otf"}
REQUIRED_ASSETS = (
    "eq-advisor.js", "eq-handoff.js", "eq-timing.js",
    "graph-studio.js", "eq-history.js", "eq-history.css", "eq-assist.js", "eq-assist.css",
    "blind-test.js", "blind-test.css",
    "settings-icons.js", "settings-icons.css", "rack.js", "rack.css",
    "index.html", "lock.html", "lock.css", "lock.js", "quick-processing.js",
    "quick-processing.css", "eq-setup.js", "eq-match.js", "controls.js", "controls.css",
    "live-eq.css", "live-eq.js", "connection.css", "connection.js", "device-tools.css",
    "device-tools.js", "live-model.js", "curve-editor.js", "curve-editor.css", "eq-workbench.js",
    "eq-workbench.css", "touch-eq.js", "touch-eq.css", "tutorial.js", "tutorial.css", "preset-manager.js", "preset-manager.css",
    "recommend.js", "modes.js", "modes.css", "presets.js", "presets.css", "simulator.html", "screen.js", "level.js", "db.js",
    "seat-memory.js", "volume-display.js", "level-model.js", "level.css", "visualizer.css",
    "visualizer.js", "meters.js", "dock.css", "dial.js", "eq-fit.css", "monitor.js", "app.css",
    "profiles.js", "overview.js", "eq.js", "intent.js", "designer.js", "studio.js", "studio.css",
    "soundware.js", "soundware.css", "rear.js", "rear.css", "lyd5-rear.svg", "updates.js",
    "lyd5.svg", "t5.svg", "room.css", "room.js", "locale.js", "lab-tr.js", "listen.css",
    "listen.js", "collection.js", "library.js", "library.css",
)


def inputs(root, allowed):
    """Only include source or runtime files, skipping hidden and test paths."""
    for path in sorted(root.rglob("*")):
        if path.is_symlink():
            raise SystemExit("Unexpected symlink in application tree: " + str(path))
        parts = path.relative_to(root).parts
        if any(s.startswith(".") or s.lower() in ("test", "tests", "node_modules",
                                                  "__pycache__", "androidtest") for s in parts):
            continue
        if path.is_file() and path.suffix.lower() in allowed:
            yield path


def stage(root, target, allowed):
    for path in inputs(root, allowed):
        dest = target / path.relative_to(root)
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, dest)


def require_assets(assets):
    for entry in REQUIRED_ASSETS:
        if not (assets / entry).is_file() or not (assets / entry).stat().st_size:
            raise SystemExit("Missing or empty runtime asset: " + entry)


def run(*argv, **kwargs):
    return subprocess.run([str(x) for x in argv], check=True, **kwargs)


def sign(aligned, signed, tools, directory):
    """Make a private test identity once and reuse it for subsequent builds."""
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    if directory.stat().st_mode & 0o077:
        raise SystemExit("The signing directory must be accessible only by its owner (0700).")
    ks, pwd = directory / "monitor.p12", directory / "monitor.pass"
    if ks.exists() != pwd.exists():
        raise SystemExit("Incomplete signing identity. Restore the matching key and passphrase.")
    if not ks.exists():
        with pwd.open("x") as f:
            f.write(secrets.token_hex(32))
    env = dict(os.environ, X8_LOCAL_KEYPASS=pwd.read_text().strip())
    if not ks.exists():
        run("keytool", "-genkeypair", "-keystore", ks, "-storetype", "PKCS12",
            "-alias", "monitor", "-storepass:env", "X8_LOCAL_KEYPASS",
            "-keyalg", "RSA", "-keysize", "3072", "-validity", "7300",
            "-dname", "CN=X8 Monitor private test build", "-noprompt", env=env)
    run(tools / "apksigner", "sign", "--ks", ks, "--ks-key-alias", "monitor",
        "--ks-pass", "env:X8_LOCAL_KEYPASS", "--v4-signing-enabled", "false",
        "--out", signed, aligned, env=env)
    run(tools / "zipalign", "-c", 4, signed)
    run(tools / "apksigner", "verify", "--verbose", "--print-certs", signed)


def compile_app(project, tools, android, gen, classes):
    """Use the Android API surface for production code, including host-side tests."""
    sources = list(inputs(project / "src", {".java"})) + sorted(gen.rglob("*.java"))
    compiler = (["javac"] if shutil.which("javac") else
                ["java", "-m", "jdk.compiler/com.sun.tools.javac.Main"])
    run(*compiler, "-encoding", "UTF-8", "-proc:none", "-g:none", "-source", 8,
        "-target", 8, "-Xlint:-options", "-bootclasspath",
        os.pathsep.join(map(str, (android, tools / "core-lambda-stubs.jar"))),
        "-d", classes, *sources)


def default_output(project, manifest):
    version = manifest.get(ANDROID + "versionName", "")
    parts = version.split(".")
    if len(parts) != 3 or not all(p.isascii() and p.isdecimal() for p in parts):
        raise SystemExit("Expected a numeric major.minor.patch versionName.")
    return project.parent / "build" / f"X8-Monitor-v{version}.apk"


def parallel_manifest(doc, destination):
    """Keep Java and R in their source namespace. AAPT2 renames the installed package."""
    providers = doc.findall("application/provider")
    if (doc.get("package") != LEGACY_ID or len(providers) != 1
            or providers[0].get(ANDROID + "authorities") != LEGACY_ID + ".updates"):
        raise SystemExit("Unexpected source package or provider. Review side-by-side isolation.")
    providers[0].set(ANDROID + "authorities", PARALLEL_ID + ".updates")
    ET.register_namespace("android", ANDROID[1:-1])
    ET.ElementTree(doc).write(destination, encoding="utf-8", xml_declaration=True)


def build(args):
    project = args.project.resolve()
    sdk = args.sdk.expanduser().resolve()
    if not args.unsigned:
        keys = args.signing_dir.expanduser().resolve()
        if keys == project.parent or project.parent in keys.parents:
            raise SystemExit("Place the signing directory outside the source tree.")
    if (args.side_by_side or args.unsigned) and not args.output:
        raise SystemExit("Use --output for variant builds to keep the legacy build separate.")
    tools = sdk / "build-tools" / "35.0.0"
    android = sdk / "platforms" / "android-35" / "android.jar"
    if not android.is_file() or not (tools / "aapt2").is_file():
        raise SystemExit("Install Android platform 35 and Build Tools 35.0.0 or set --sdk.")
    manifest = project / "AndroidManifest.xml"
    doc = ET.parse(manifest).getroot()
    package = doc.attrib["package"]
    output = (args.output or default_output(project, doc)).expanduser().resolve()
    api = doc.find("uses-sdk")
    if (api is None or int(api.get(ANDROID + "minSdkVersion", "0")) != MIN_SDK
            or int(api.get(ANDROID + "targetSdkVersion", "0")) != TARGET_SDK):
        raise SystemExit("Expected manifest minSdkVersion=26 and targetSdkVersion=35.")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent, prefix=".x8-apk-") as scratch:
        tmp = Path(scratch)
        gen, classes, dex = tmp / "gen", tmp / "classes", tmp / "dex"
        for d in (gen, classes, dex):
            d.mkdir()
        unsigned = tmp / "app.apk"
        resources = tmp / "resources.zip"
        res, assets = tmp / "res", tmp / "assets"
        stage(project / "res", res, RESOURCE_EXTENSIONS)
        stage(project / "assets", assets, ASSET_EXTENSIONS)
        if package == LEGACY_ID:
            require_assets(assets)
        if args.side_by_side:
            manifest = tmp / "AndroidManifest.xml"
            parallel_manifest(doc, manifest)
            package = PARALLEL_ID
        link = [tools / "aapt2", "link", "-I", android, "--manifest", manifest,
                "--java", gen, "-o", unsigned]
        if args.side_by_side:
            link += ["--rename-manifest-package", package]
        if assets.is_dir():
            link += ["-A", assets]
        if res.is_dir() and any(p.is_file() for p in res.rglob("*")):
            run(tools / "aapt2", "compile", "--dir", res, "-o", resources)
            link += [resources]
        run(*link)
        compile_app(project, tools, android, gen, classes)
        with zipfile.ZipFile(tmp / "app.jar", "w") as jar:
            for path in sorted(classes.rglob("*.class")):
                jar.write(path, path.relative_to(classes).as_posix())
        run(tools / "d8", "--release", "--min-api", MIN_SDK, "--lib", android,
            "--output", dex, tmp / "app.jar")
        with zipfile.ZipFile(unsigned, "a") as apk:
            for path in sorted(dex.glob("classes*.dex")):
                apk.writestr(zipfile.ZipInfo(path.name), path.read_bytes())
        aligned, signed = tmp / "aligned.apk", tmp / "signed.apk"
        run(tools / "zipalign", "-f", 4, unsigned, aligned)
        if args.unsigned:
            run(tools / "zipalign", "-c", 4, aligned)
            candidate = aligned
        else:
            sign(aligned, signed, tools, keys)
            candidate = signed
        with zipfile.ZipFile(candidate) as apk:
            if apk.testzip() or "classes.dex" not in apk.namelist():
                raise SystemExit("APK integrity check failed.")
            packaged = {name for name in apk.namelist() if name.startswith("assets/")}
            expected = {asset.relative_to(tmp).as_posix(): asset
                        for asset in assets.rglob("*") if asset.is_file()}
            if packaged != set(expected):
                raise SystemExit("Unexpected packaged asset set.")
            for name, asset in expected.items():
                if apk.read(name) != asset.read_bytes():
                    raise SystemExit("Packaged asset does not match " + str(asset))
        info = run(tools / "aapt", "dump", "badging", candidate,
                   stdout=subprocess.PIPE, text=True).stdout
        identity = (f"package: name='{package}' versionCode='{doc.get(ANDROID + 'versionCode')}' "
                    f"versionName='{doc.get(ANDROID + 'versionName')}'")
        if identity not in info or "launchable-activity:" not in info:
            raise SystemExit("Manifest has no launcher or the APK package or version differs.")
        for line in info.splitlines():
            if line.startswith(("package:", "sdkVersion:", "targetSdkVersion:",
                                "uses-permission:", "launchable-activity:")):
                print(line)
        if args.side_by_side:
            tree = run(tools / "aapt", "dump", "xmltree", candidate, "AndroidManifest.xml",
                       stdout=subprocess.PIPE, text=True).stdout
            if (f'"{PARALLEL_ID}.updates"' not in tree or f'"{LEGACY_ID}.updates"' in tree
                    or f"launchable-activity: name='{LEGACY_ID}.MainActivity'" not in info):
                raise SystemExit("Side-by-side launcher or update provider mismatch.")
            for component in doc.findall("application/*"):
                name = component.get(ANDROID + "name", "")
                if name.startswith(".") and f'"{LEGACY_ID}{name}"' not in tree:
                    raise SystemExit("Incorrect component namespace for " + name)
        os.replace(candidate, output)
    print("APK:", output)
    print("SHA-256:", hashlib.sha256(output.read_bytes()).hexdigest())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sdk", type=Path, default=DEFAULT_SDK)
    signing = parser.add_mutually_exclusive_group()
    signing.add_argument("--signing-dir", type=Path, default=DEFAULT_KEYS)
    signing.add_argument("--unsigned", action="store_true",
                         help="Build an aligned APK without accessing or creating any key")
    parser.add_argument("--side-by-side", action="store_true",
                        help="Use the separate X8 Monitor application ID and update authority")
    parser.add_argument("--project", type=Path, default=HERE)
    parser.add_argument("--output", type=Path, help="Defaults to build/X8-Monitor-v<versionName>.apk")
    os.umask(0o077)
    build(parser.parse_args())
