# X8 Monitor · Android build

**X8 Monitor v0.28.0 (2800)** · Use `--side-by-side` for the separate app. The original [approval](approved.json), [build report](../reports/apk.txt) and [feed](../distribution/android/stable.json) remain at v0.24.1 (2401). Keep development packages and signing material out of Git.

The builder uses Android SDK tools directly. After installing the dependencies, builds run offline. The SDK, signing key and compiled intermediates stay outside the source archive.

## Manual release build

The [Android workflow](../.github/workflows/x8-build.yml) tests every push and pull request and builds an unsigned APK. Automatic runs have no access to the signing environment and upload no APK. To reproduce this step with the SDK installed, run `python3 android/build_apk.py --unsigned --side-by-side --output build/unsigned.apk`. This path skips all keystore creation and access.

| Installation | Application ID | Provider | Update status |
| --- | --- | --- | --- |
| Original | `com.lab.x8` | `com.lab.x8.updates` | Existing stable pointer, original signer only |
| Separate | `com.talha252.x8monitor` | `com.talha252.x8monitor.updates` | v0.25.0 manual, then launch checks against GitHub Releases from v0.26.0 |

AAPT2 assigns the second application ID at link time. Both build modes use the same Java namespace, app name and version from the current source. The Android package and provider distinguish them. [Transfer the EQ library](docs/MIGRATION.md) before removing the original app.

1. Review the exact main commit, especially workflow changes. Under [Actions → X8 Monitor Android](https://github.com/talha252/luxsin-x8/actions/workflows/x8-build.yml), choose **Run workflow**, select **main**, enable the signing checkbox and leave **publish_version** empty for an encrypted build. For a public release only, type the exact version (for example `0.28.0`) before starting the run. A rerun cannot sign.
2. Once tests pass, check the run and approve **x8-android-signing** under **Review deployments**. Only the owner can request signing in this workflow. The environment is restricted to main, with the owner as the required reviewer and self-review allowed.
3. The signing job runs on a fresh runner without a checkout. It checks the unsigned artifact, certificate pin, APK alignment and v2/v3 signatures. Check the signed APK SHA-256 and the signer fingerprint in the run summary. The signing job has no write access. The original update feed is always untouched.
4. A manual release run keeps the unsigned intermediate for one day. The signed APK is encrypted using [age](https://github.com/FiloSottile/age#ssh-keys) and kept in a separate Actions artifact for seven days. Artifacts in this repository are publicly readable to signed-in GitHub users. Only the matching SSH private key can open the encrypted file. The workflow pins the fingerprint of the owner's public Ed25519 key and stops before signing if it changes. Never paste a private key into Actions inputs. When retrieving a build, compare its decrypted SHA-256 with the summary.

### Optional public release

When the owner enters a matching **publish_version**, the signing job transfers the verified APK through a public artifact retained for one day. A separate publishing job with repository write access checks the digest and current main revision. Only approved public runs create a tag and a [GitHub Release](https://github.com/talha252/luxsin-x8/releases). Automatic build runs cannot publish.

For each new release, increase both version name and integer code. Start each [versioned release note](releases/v0.28.0.md) with a single plain-text line of up to 500 characters. Commit the file as `android/releases/vX.Y.Z.md` in the reviewed revision. The workflow uses that line for in-app notes. It creates three assets for v0.26.0 and later.

| Asset | How to verify |
| --- | --- |
| `X8-Monitor-v0.28.0.apk` | Check the exact signed bytes against the signing job summary and the certificate below. Use the matching version in future filenames. |
| `X8-Monitor.json` | Check schema 1, package `com.talha252.x8monitor`, version name, code, byte count, APK SHA-256 and notes. The app derives the download location from the version. |
| `SHA256SUMS` | Run `sha256sum -c SHA256SUMS` from the folder containing the downloaded assets. It covers both the APK and the JSON manifest. |

Verify that the tag points to the reviewed revision and that GitHub identifies it as the latest stable release. Compare the [manifest used by the app](https://github.com/talha252/luxsin-x8/releases/latest/download/X8-Monitor.json) with the copy from the specific release. The workflow checks the tagged downloads against its local copies. If a release step fails after publication, inspect the existing tag and asset digests before proceeding. Leave published tags immutable.

The first public build, v0.25.0 (2500), had no release manifest. The workflow uses code 2500 as the baseline for the first transition. For the following release it reads the previous code from the latest release manifest.

For an offline replay, compile [Json](src/com/lab/x8/Json.java), [ReleaseFeed](src/com/lab/x8/ReleaseFeed.java) and [VerifyPublicRelease](tests/com/lab/x8/VerifyPublicRelease.java) together. Run `com.lab.x8.VerifyPublicRelease DIRECTORY 0.28.0 2800` in a fresh JVM with the downloaded manifest and APK in DIRECTORY. This tests the app reader against those files using simulated redirects. Check the actual public URLs, signing identity and Android installation separately.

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

The runner generates resource identifiers, compiles the production Java sources against API 35, and runs each Java test in a fresh JVM. It also verifies release naming, required tutorial assets, launch behavior, package isolation and API coverage. Temporary files stay outside the source tree. These checks need no phone, credentials, signing key or connection to the X8.

Use the standard native suite for the side-by-side package. The `--approved` suite is specific to the original distribution. See [Original distribution](#original-distribution) for replay instructions.

## Build and inspect

With the SDK set in the environment, run `python3 android/build_apk.py --unsigned --side-by-side --output build/unsigned.apk` from the repository root. A local SDK path can be supplied with `--sdk`. Omitting `--side-by-side` selects the original package. Give each variant a separate output path to preserve prior test results.

The [manifest](AndroidManifest.xml) supplies version code `2600` and the default output name `build/X8-Monitor-v0.26.0.apk`. The builder compiles Java 8 source against API 35 and emits DEX for API 26 and above. Missing or empty touch editor or tutorial assets stop the build. The builder checks alignment, package, version, launcher, archive integrity and each asset byte before replacing the output. The side-by-side build also checks the new provider and component names. Review the SHA-256 digest and permissions for the exact file built. Verify the signer separately for a release.

Test the packaged assets with `python3 tests/check_android_ui.py build/unsigned.apk --jobs 4`. Repeat the suite on the signed APK downloaded from the release or decrypted from the owner build. Test microphone permission, stop and reset, update states, continuous dial movement, reconnect, the one-finger EQ editor, A/B and Apply review in both languages. See [QA](../QA.md) for test boundaries.

These checks establish package integrity. Verify installation, retention of saved settings, real X8 connectivity, widget controls and screen behavior separately on a phone. Open the [EQ tutorial](../docs/EQ-Tutorial.md) with Live on and no temporary preview active. Verify that Live switches off, the draft stays intact and the tutorial sends no playback or preset commands. During an active preview, the editor’s book button should be disabled.

## Signing and updates

The local builder without `--unsigned` creates a private RSA test identity on first use with a random passphrase in a user-only directory. The default is `~/.local/share/x8-monitor/signing/` on a standalone checkout. A local toolchain under a sibling `tmp/android-tools/sdk/` directory instead uses the matching `tmp/android-tools/signing/` directory. Override with `--signing-dir` pointing to a private directory outside the source tree. Back up both signing files securely if future in-place updates matter.

Android requires the same application ID and a compatible signer for an in-place update. Use an emulator or a dedicated device for locally signed tests. A locally signed copy of the separate package can block an owner-signed installation with that same ID. The [separate app](docs/MIGRATION.md) requires one manual in-place upgrade from v0.25.0. From v0.26.0, automatic checks run on opening the app. Installation still requires explicit approval. Keep these releases off the original feed. No build step communicates with the X8.

## Original distribution

See the [update guide](docs/updates.md) for the original app’s one-time setup and release preparation. The original release builds are under `distribution/android`. Use the [matching release source revision](https://github.com/talha252/luxsin-x8/tree/44f1fcb00229ffbdab2766bb0e0b3f57ef12e8e0) for v0.24.1 `--approved` replays. The validator rejects later asset changes by design. New builds from independent signing identities cannot use that feed to update an existing installation.
