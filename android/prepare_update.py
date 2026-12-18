#!/usr/bin/env python3
"""Validate one signed build and stage a versioned APK and stable.json for private Git."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from xml.etree import ElementTree as ET
import zipfile

from build_apk import ANDROID, DEFAULT_SDK, HERE, inputs, ASSET_EXTENSIONS

# Public certificate digest of the existing X8 Monitor distribution. Never a private key.
SIGNER = "08356baee559d9f661f5f024413fc9117cb227a3ff5de60176574efbfc10bd9a"
PACKAGE = "com.lab.x8"
FEED = HERE.parent / "distribution" / "android"


def require(condition, reason):
    if not condition:
        raise SystemExit(reason)


def inspect(apk, tools, notes):
    require(0 < apk.stat().st_size <= 16 * 1024 * 1024, "Invalid APK size.")
    require(0 < len(notes) <= 320 and notes.isascii() and notes.isprintable()
            and notes == notes.strip(), "Use one short ASCII line of notes.")
    signature = subprocess.check_output(
        [tools / "apksigner", "verify", "--verbose", "--print-certs", apk], text=True)
    require(re.findall(r"certificate SHA-256 digest: ([a-f0-9]+)", signature) == [SIGNER],
            "Signing certificate differs from the existing distribution.")
    require("Verified using v2 scheme (APK Signature Scheme v2): true" in signature,
            "APK signature v2 required for all supported devices.")
    header = subprocess.check_output([tools / "aapt", "dump", "badging", apk], text=True)
    match = re.search(r"package: name='([^']+)' versionCode='([0-9]+)' versionName='([^']+)'", header)
    require(match and match[1] == PACKAGE, "Unexpected package identity.")
    version, code = match[3], int(match[2])
    require(re.fullmatch(r"(?:0|[1-9][0-9]{0,8})(?:\.(?:0|[1-9][0-9]{0,8})){2}", version)
            and 0 < code <= 2100000000, "Unsupported version format.")
    manifest = ET.parse(HERE / "AndroidManifest.xml").getroot()
    require(manifest.attrib[ANDROID + "versionName"] == version and
            int(manifest.attrib[ANDROID + "versionCode"]) == code, "Source and APK versions differ.")
    with zipfile.ZipFile(apk) as archive:
        contents = {path.relative_to(HERE).as_posix(): path.read_bytes()
                    for path in inputs(HERE / "assets", ASSET_EXTENSIONS)}
        require(contents == {name: archive.read(name) for name in archive.namelist()
                             if name.startswith("assets/")}, "Source and APK assets differ.")
    return dict(schema=1, package=PACKAGE, versionCode=code, versionName=version, size=apk.stat().st_size,
                sha256=hashlib.sha256(apk.read_bytes()).hexdigest(), notes=notes)


def save(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        temp.write(data)
    os.replace(temp.name, path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apk", type=Path)
    parser.add_argument("--notes", required=True)
    parser.add_argument("--approved-sha256",
                        help="Stage an approved release for CI using the exact reviewed APK hash.")
    parser.add_argument("--sdk", type=Path, default=DEFAULT_SDK)
    args = parser.parse_args()
    data = inspect(args.apk, args.sdk / "build-tools" / "35.0.0", args.notes)
    if args.approved_sha256 is not None:
        require(args.approved_sha256 == data["sha256"], "APK differs from the approved digest.")
    FEED.mkdir(parents=True, exist_ok=True)
    pointer = FEED / "stable.json"
    name = FEED / ("X8-Monitor-v" + data["versionName"] + ".apk")
    if pointer.exists():
        old = json.loads(pointer.read_text())
        require(old == data or data["versionCode"] > old["versionCode"],
                "Advance the app version code before publishing a new build.")
    blob = args.apk.read_bytes()
    require(hashlib.sha256(blob).hexdigest() == data["sha256"], "APK changed during preparation.")
    require(not name.exists() or blob == name.read_bytes(), "Do not overwrite versioned APKs.")
    save(name, blob)
    if args.approved_sha256 is not None:
        # The workflow validates the actual APK before promoting this manifest.
        pointer = HERE / "approved.json"
    save(pointer, (json.dumps(data, indent=2) + "\n").encode("utf-8"))
    print("Prepared", name.name, data["sha256"], "with", pointer.name)


if __name__ == "__main__":
    main()
