# X8 Monitor · Android build

The builder uses Android SDK tools directly. After installing the dependencies, builds run offline. The SDK, signing key and compiled intermediates stay outside the source archive.

## Tools

Use 64-bit Linux with Python 3.9 or later and OpenJDK 17 or 21. Put Java and keytool on PATH. The builder uses javac or the JDK compiler module. Install these two Android SDK components in Android Studio or the SDK Manager.

| Component | Tested release | Required location relative to the SDK |
| --- | --- | --- |
| Android SDK Platform 35 | Revision 2 | `platforms/android-35/android.jar` |
| Android SDK Build-Tools | 35.0.0 | `build-tools/35.0.0/` |

The build tools supply AAPT2, AAPT, D8, zipalign, apksigner and the Java lambda stubs. There are no application dependencies from Maven or Gradle.

## Offline regression checks

Run [project checks](../tests/check_project.py) before building. From the repository root, use `python3 tests/check_project.py` to check script syntax, local guide links, asset references and version labels. After signing, run [the packaged UI suite](../tests/check_android_ui.py) with the APK path, Python Playwright and Chromium. The [QA report](../QA.md) lists options, results and device limits.

Run from the repository root. The [test runner](tests/run_native.py) and [builder](build_apk.py) accept the same SDK root via `--sdk`, `ANDROID_HOME` or `ANDROID_SDK_ROOT`. With the local SDK and a downloaded copy of the Luxsin API reference in sibling directories, run the following command.

`python3 android/tests/run_native.py --sdk ../tmp/android-tools/sdk --api ../research/api.txt`

Replace the example paths with your own. You can omit `--api` to skip the vendor table comparison. The local status and command checks still run. With the SDK set in the environment and no vendor file, the shortest form is `python3 android/tests/run_native.py`.

The runner generates resource identifiers, compiles the production Java sources against API 35, and runs each Java test in a fresh JVM. It also checks release naming, required tutorial assets, startup and background update behavior, and API coverage. Temporary files stay outside the source tree. These checks need no phone, credentials, signing key or connection to the X8.

After preparing a signed candidate and its matching `android/approved.json`, add `--approved` to run the five publication tests. They exercise the local signed package, replay, invalid digest, downgrade, version reuse and missing file handling in disposable directories. They leave the repository feed unchanged.

## Build and inspect

From the root of the source bundle, run `python3 android/build_apk.py --sdk /absolute/path/to/Android/Sdk`. Replace the path with the installed SDK root. Use `--output` to select a different APK location.

The [manifest](AndroidManifest.xml) supplies the default output name, currently `build/X8-Monitor-v0.24.1.apk` with version code `2401`. The builder compiles Java 8 source against API 35, packages the manifest and runtime assets, emits DEX for API 26 and above, aligns the archive and signs it. Missing or empty tutorial assets stop the build before signing. The builder verifies the signature, alignment, package, version, launch activity and asset bytes before replacing the output. Review the printed package name, permission list, signer fingerprint and SHA-256 digest for the exact file built.

These checks establish package integrity. Verify installation, retention of saved settings, real X8 connectivity, widget controls and screen behavior separately on a phone. Open the [EQ tutorial](../docs/EQ-Tutorial.md) with Live on and no temporary preview active. Verify that Live switches off, the draft stays intact and the tutorial sends no playback or preset commands. During an active preview, the editor’s book button should be disabled.

## Signing and updates

The first build creates a private RSA test identity with a random passphrase in a user-only directory. The default is `~/.local/share/x8-monitor/signing/` on a standalone checkout. A local toolchain under a sibling `tmp/android-tools/sdk/` directory instead uses the matching `tmp/android-tools/signing/` directory. Override with `--signing-dir` pointing to a private directory outside the source tree. Back up both signing files securely if future in-place updates matter.

Android requires a matching signer to update an installed package in place. Keep the distribution identity private. For independent development, use a separate test device, emulator or distinct package identity. Use the private GitHub updater for the installed distribution app to retain its data. No build step communicates with the X8.

## Private distribution

See the [update guide](docs/updates.md) for one-time phone setup and release preparation. The only compiled files included in the private repository are the reviewed signed app builds under distribution/android. New builds from independent signing identities cannot use that feed to update an existing installation.
