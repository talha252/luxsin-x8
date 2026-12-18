"""Run offline Android regression tests on a host JDK without installing or signing an APK."""
import argparse
import os
from pathlib import Path
import sys
import tempfile

TESTS = Path(__file__).resolve().parent
sys.path.insert(0, str(TESTS.parent))
from build_apk import DEFAULT_SDK, HERE, RESOURCE_EXTENSIONS, compile_app, run, stage


def java_tests(sdk, scratch):
    tools = sdk / "build-tools" / "35.0.0"
    android = sdk / "platforms" / "android-35" / "android.jar"
    if not android.is_file() or not (tools / "aapt2").is_file():
        raise SystemExit("Install Android platform 35 and Build Tools 35.0.0 or set --sdk.")

    # Generate the real R.java so widget and activity code compile against current resources.
    gen, classes = scratch / "gen", scratch / "classes"
    gen.mkdir()
    classes.mkdir()
    stage(HERE / "res", scratch / "res", RESOURCE_EXTENSIONS)
    run(tools / "aapt2", "compile", "--dir", scratch / "res", "-o", scratch / "res.zip")
    run(tools / "aapt2", "link", "-I", android, "--manifest", HERE / "AndroidManifest.xml",
        "--java", gen, "-o", scratch / "resources.ap_", scratch / "res.zip")
    compile_app(HERE, tools, android, gen, classes)

    sources = sorted((TESTS / "com").rglob("*.java"))
    suites = [p for p in sources if p.name.endswith("Test.java")]
    if not suites:
        raise SystemExit("No native test suites found.")
    run("java", "-m", "jdk.compiler/com.sun.tools.javac.Main", "-encoding", "UTF-8",
        "-proc:none", "-cp", os.pathsep.join(map(str, (classes, android))), "-d", classes,
        *sources)
    for source in suites:
        # Several tests install process-wide mock URL handlers. Keep each JVM isolated.
        name = ".".join(source.relative_to(TESTS).with_suffix("").parts)
        run("java", "-ea", "-cp", classes, name, cwd=scratch, timeout=60)
    print(f"PASS {len(suites)} native Java suites", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sdk", type=Path, default=DEFAULT_SDK, help="Android SDK root")
    parser.add_argument("--api", type=Path, help="Local Luxsin X8 API Markdown for table checks")
    parser.add_argument("--approved", action="store_true",
                        help="Also verify the signed candidate using a temporary copy of the feed")
    args = parser.parse_args()
    sdk = args.sdk.expanduser().resolve()
    with tempfile.TemporaryDirectory(prefix="x8-native-") as tmp:
        java_tests(sdk, Path(tmp))
    run(sys.executable, TESTS / "test_build_inputs.py", "-v")
    run(sys.executable, TESTS / "test_update_startup.py", "-v")
    api_args = ["--api", args.api.expanduser().resolve()] if args.api else []
    run(sys.executable, TESTS / "test_api_coverage.py", "-v", *api_args)
    if args.approved:
        run(sys.executable, TESTS / "test_publish_approved.py", "-v",
            env=dict(os.environ, ANDROID_HOME=str(sdk)))


if __name__ == "__main__":
    main()
