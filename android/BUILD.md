# X8 Monitor · Android build

The builder uses Android SDK tools directly. After installing the dependencies, builds run offline. The SDK, signing key and compiled intermediates stay outside the source archive.

## Tools

Use 64-bit Linux with Python 3.9 or later and OpenJDK 17 or 21. Put Java and keytool on PATH. The builder uses javac or the JDK compiler module. Install these two Android SDK components in Android Studio or the SDK Manager.

| Component | Tested release | Required location relative to the SDK |
| --- | --- | --- |
| Android SDK Platform 35 | Revision 2 | `platforms/android-35/android.jar` |
| Android SDK Build-Tools | 35.0.0 | `build-tools/35.0.0/` |

The build tools supply AAPT2, AAPT, D8, zipalign, apksigner and the Java lambda stubs. There are no application dependencies from Maven or Gradle.

## Build and inspect

From the root of the source bundle, run `python3 android/build_apk.py --sdk /absolute/path/to/Android/Sdk`. Replace the path with the installed SDK root. The SDK path may instead come from `ANDROID_HOME` or `ANDROID_SDK_ROOT`. Use `--output` to select a different APK location.

The default output is `build/X8-Monitor-v0.16.0.apk`. The builder compiles Java 8 source against API 35, packages the manifest and runtime assets, emits DEX for API 26 and above, aligns the archive and signs it. It verifies the signature, alignment, manifest, launch activity and asset bytes before replacing the output. Review the printed package name, permission list, signer fingerprint and SHA-256 digest for the exact file built.

These checks establish package integrity. Real-device installation, connectivity and screen behavior need separate tests.

## Signing and updates

The first build creates a private RSA test identity with a random passphrase in a user-only directory. The default is `~/.local/share/x8-monitor/signing/` on a standalone checkout. A local toolchain under a sibling `tmp/android-tools/sdk/` directory instead uses the matching `tmp/android-tools/signing/` directory. Override with `--signing-dir` pointing to a private directory outside the source tree. Back up both signing files securely if future in-place updates matter.

The provided test APK and your own first build use different keys. Android requires a matching signer to replace an installed app with the same package name. For an independently signed build, first remove the previous test app if you accept losing its app-local settings, or use a distinct package identity. No build step communicates with the X8.

## Private distribution

See the [update guide](docs/updates.md) for one-time phone setup and release preparation. The only compiled files included in the private repository are the reviewed signed app builds under distribution/android. New builds from independent signing identities cannot use that feed to update an existing installation.
