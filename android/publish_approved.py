"""Verify a reviewed APK with Android tools and the shipping feed reader before promotion."""
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

from prepare_update import DEFAULT_SDK, FEED, HERE, PACKAGE, inspect, require, save


def promote(approval, directory, sdk):
    pointer = directory / "stable.json"
    require(not approval.is_symlink() and not pointer.is_symlink(), "Unexpected symbolic link.")
    raw = approval.read_bytes()
    require(0 < len(raw) <= 16384, "Invalid approval size.")
    data = json.loads(raw)
    version = data["versionName"]
    require(re.fullmatch(r"[0-9]{1,9}(?:\.[0-9]{1,9}){2}", version), "Invalid version.")
    name = "X8-Monitor-v" + version + ".apk"
    candidate = directory / name
    require(candidate.is_file() and not candidate.is_symlink(), "Missing signed APK.")
    actual = inspect(candidate, sdk / "build-tools" / "35.0.0", data["notes"])
    require(raw == (json.dumps(actual, indent=2) + "\n").encode("utf-8"),
            "Approval does not match the signed APK.")
    old = json.loads(pointer.read_bytes())
    require(old["package"] == PACKAGE and old["schema"] == 1, "Wrong current feed.")
    require(old == actual or (actual["versionCode"] > old["versionCode"]
                              and old["versionName"] != version),
            "Cannot downgrade, reuse a version or replace a stable build.")
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        (root / "stable.json").write_bytes(raw)
        shutil.copyfile(candidate, root / name)
        src = HERE / "src/com/lab/x8"
        test = HERE / "tests/com/lab/x8/VerifyPublishedFeed.java"
        subprocess.run(["java", "-m", "jdk.compiler/com.sun.tools.javac.Main", "-encoding",
                        "UTF-8", "-d", root, src / "Json.java", src / "ReleaseFeed.java", test],
                       check=True)
        subprocess.run(["java", "-cp", root, "com.lab.x8.VerifyPublishedFeed", root,
                        version, str(data["versionCode"])], check=True)
    if old != actual:
        save(pointer, raw)
        print("Verified newer release. Feed prepared for promotion.")
    else:
        print("Already published. No feed change.")


if __name__ == "__main__":
    promote(HERE / "approved.json", FEED, Path(DEFAULT_SDK))
