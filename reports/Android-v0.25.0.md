# X8 Monitor v0.25.0 release verification

20 December 2026 · [GitHub Release](https://github.com/talha252/luxsin-x8/releases/tag/v0.25.0) · [Source commit](https://github.com/talha252/luxsin-x8/commit/ad4a2f86d9cf6075bdf1f7e55e6a28e6f8478a03) · [Signing and publication](https://github.com/talha252/luxsin-x8/actions/runs/50556580627)

## Public download

| Check | Verified value |
| --- | --- |
| File | `X8-Monitor-v0.25.0.apk` · 746,952 bytes |
| APK SHA-256 | `e532912c49cb25a9eaca295f302cf4d18907a24ee42ff0eab4db29f4398f87c1` |
| Certificate SHA-256 | `6d93ec33c33115cd0d8fcffc1d497cb576eaf848dfdfba5ca7d379f6f522776d` |
| Signature and alignment | One signer, APK v2 and v3 verified, 4-byte alignment passed |
| Package and version | `com.talha252.x8monitor` · 0.25.0 (2500) |
| Launcher | `com.lab.x8.MainActivity` |
| Provider | `com.talha252.x8monitor.updates` |
| Source | `ad4a2f86d9cf6075bdf1f7e55e6a28e6f8478a03` |

The [push run](https://github.com/talha252/luxsin-x8/actions/runs/50556559212) passed its build and skipped signing and publishing. The owner-authorized manual run passed all three jobs. The signing job verified the certificate against the pinned fingerprint. The publishing job verified the signed digest before upload and compared a fresh download byte for byte.

The public APK was downloaded again without authentication. Its SHA-256 matched the GitHub asset digest, release notes and `SHA256SUMS`. Android Build Tools 35.0.0 independently verified the signature, package, launcher, provider and alignment. All 70 packaged web assets matched the source tree. All 437 files in the [public source archive](https://github.com/talha252/luxsin-x8/archive/refs/tags/v0.25.0.zip) matched the tagged commit, including the six [simulated previews](README.md).

## Migration and test limits

All 33 offline interface suites passed across the initial run and one isolated rerun. The five-worker run timed out on **Use reading** in the calibration suite. All 22 cases in that suite passed separately on the same APK without changing any timeouts.

The original [stable feed](../distribution/android/stable.json), [approval](../android/approved.json) and APK are unchanged. A fresh download of the feed and original APK matched the prior files. The v0.24.1 feed reader accepted the original 709,959-byte APK and reported v0.24.1 as current in the offline replay. Its original certificate was verified separately.

The separate app uses manual updates. Keep the original installation while [copying the EQ library](../android/docs/MIGRATION.md). Installation, import on the phone, launcher widgets, Wi-Fi switching and playback on physical X8 hardware still need device checks. See [QA](../QA.md) for the simulated test coverage.
