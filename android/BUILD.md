# X8 Monitor · Android build

The builder uses Android SDK tools directly. After installing the dependencies, builds run offline. The SDK, signing key and compiled intermediates stay outside the source archive.

## Manual release build

The [Android workflow](../.github/workflows/x8-build.yml) tests every push and pull request and builds an unsigned APK. Automatic runs have no access to the signing environment and upload no APK. To reproduce this step with the SDK installed, run `python3 android/build_apk.py --unsigned --side-by-side --output build/unsigned.apk`. This path skips all keystore creation and access.

| Installation | Application ID | Provider | Update status |
| --- | --- | --- | --- |
| Original | `com.lab.x8` | `com.lab.x8.updates` | Existing stable pointer, original signer only |
| Separate | `com.talha252.x8monitor` | `com.talha252.x8monitor.updates` | Owner builds only, no automatic feed |

AAPT2 assigns the second application ID at link time. Both use the existing Java namespace, app name and version. [Transfer the EQ library](docs/MIGRATION.md) before removing the original app.

1. Review the exact main commit, especially workflow changes. Under [Actions → X8 Monitor Android](https://github.com/talha252/luxsin-x8/actions/workflows/x8-build.yml), choose **Run workflow**, select **main**, enable the signing checkbox and start the run. A rerun cannot sign.
2. Once tests pass, check the run and approve **x8-android-signing** under **Review deployments**. Only the owner can request signing in this workflow. The environment is restricted to main, with the owner as the required reviewer and self-review allowed.
3. The signing job runs on a fresh runner without a checkout. It checks the unsigned artifact, certificate pin, APK alignment and v2/v3 signatures. Check the signed APK SHA-256 and the signer fingerprint in the run summary. There is no repository write, release publication or phone update.
4. A manual release run keeps the unsigned intermediate for one day. The signed APK is encrypted using [age](https://github.com/FiloSottile/age#ssh-keys) and kept in a separate Actions artifact for seven days. Artifacts in this repository are publicly readable to signed-in GitHub users. Only the matching SSH private key can open the encrypted file. The workflow pins the fingerprint of the owner's public Ed25519 key and stops before signing if it changes. Never paste a private key into Actions inputs. When retrieving a build, compare its decrypted SHA-256 with the summary.

### Signing identity

The signing step reads only `X8_RELEASE_KEYSTORE_B64` and `X8_RELEASE_STORE_PASSWORD` from the protected environment. The PKCS#12 alias is `monitor`. The public certificate SHA-256 is `6d93ec33c33115cd0d8fcffc1d497cb576eaf848dfdfba5ca7d379f6f522776d`.

GitHub Secrets is the only configured copy. GitHub's [secret metadata API](https://docs.github.com/en/rest/actions/secrets#get-an-environment-secret) cannot return secret values. Deleting or replacing either secret can prevent all later in-place updates. Preserve the environment when transferring or renaming the project. The SSH recipient protects build artifacts and cannot restore the Android signing key.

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

The local builder without `--unsigned` creates a private RSA test identity on first use with a random passphrase in a user-only directory. The default is `~/.local/share/x8-monitor/signing/` on a standalone checkout. A local toolchain under a sibling `tmp/android-tools/sdk/` directory instead uses the matching `tmp/android-tools/signing/` directory. Override with `--signing-dir` pointing to a private directory outside the source tree. Back up both signing files securely if future in-place updates matter.

Android requires a matching signer to update an installed package in place. Keep the distribution identity private. For independent development, use a separate test device, emulator or distinct package identity. Use the private GitHub updater for the installed distribution app to retain its data. No build step communicates with the X8.

## Original distribution

See the [update guide](docs/updates.md) for one-time phone setup and release preparation. The original release builds are under `distribution/android`. Use the [matching release source revision](https://github.com/talha252/luxsin-x8/tree/44f1fcb00229ffbdab2766bb0e0b3f57ef12e8e0) for v0.24.1 `--approved` replays. The validator rejects later asset changes by design. New builds from independent signing identities cannot use that feed to update an existing installation.
