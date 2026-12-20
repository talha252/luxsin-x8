# X8 Monitor v0.26.0 release verification

20 December 2026 · [GitHub Release](https://github.com/talha252/luxsin-x8/releases/tag/v0.26.0) · [Tagged source](https://github.com/talha252/luxsin-x8/commit/813d5de90b85ee3b80a9cc093761a62cd74eff7f) · [Build, signing and publication](https://github.com/talha252/luxsin-x8/actions/runs/50560607786)

## Public artifacts

| Check | Verified result |
| --- | --- |
| APK | `X8-Monitor-v0.26.0.apk` · 775,886 bytes |
| APK SHA-256 | `d1e5fc8e0c9cc24c46e0f7ba0d669a70f295a471d6347c48f12dce1c41f02dbb` |
| Certificate SHA-256 | `6d93ec33c33115cd0d8fcffc1d497cb576eaf848dfdfba5ca7d379f6f522776d` |
| Android package | `com.talha252.x8monitor` · 0.26.0 · version code 2600 |
| Launcher and provider | `com.lab.x8.MainActivity` · `com.talha252.x8monitor.updates` |
| Signatures and alignment | One signer · APK v2 and v3 · 4-byte alignment passed |
| [Public index](https://github.com/talha252/luxsin-x8/releases/download/v0.26.0/X8-Monitor.json) | 360 bytes · SHA-256 `e8bc9849d3035937b762031561024be220d7f7e706fcf46ceb5752b3237b1e8c` |
| [Checksums](https://github.com/talha252/luxsin-x8/releases/download/v0.26.0/SHA256SUMS) | Verified the APK and index independently |
| [Source ZIP](https://github.com/talha252/luxsin-x8/archive/refs/tags/v0.26.0.zip) | All 460 files matched the tagged commit, including [eight previews](README.md) |

## Delivery checks

1. The first [manual run](https://github.com/talha252/luxsin-x8/actions/runs/50560391983) stopped before signing because the public key lookup returned HTTP 403. The follow-up commit authenticated that lookup while preserving the fingerprint check. It changed only the workflow.
2. The [push build](https://github.com/talha252/luxsin-x8/actions/runs/50560591492) tested the source and skipped signing and publication. The approved manual workflow verified its unsigned artifact, signed with the pinned certificate, published the versioned package and compared fresh downloads.
3. All 86 payload entries in the public APK matched the unsigned artifact from that GitHub run, including `classes.dex`. The only additions were the three signature files. The local build used a different Java compiler output for enum switches. The other 85 entries, including all 74 web assets, matched the local build too.
4. The [production update reader](../android/src/com/lab/x8/ReleaseFeed.java) fetched the live latest index, followed the permitted GitHub redirects and verified the versioned APK against its expected size and SHA-256 on a networked Java host. The latest index matched the tagged index. The [offline replay](../android/tests/com/lab/x8/VerifyPublicRelease.java) passed on independent downloads.
5. Fresh downloads of the original feed and 709,959-byte v0.24.1 APK matched the original records. The old reader reported v0.24.1 as current and its original certificate verified. The original approval and distribution files did not change.

## Application checks

All 35 [interface suites](../tests/check_android_ui.py) passed twice, first against the local unsigned build and then against the APK downloaded from GitHub. Both runs verified all 74 packaged web assets against the source. The browser tests used simulated device responses and microphone readings. The 25 [Java suites](../android/tests/run_native.py) included 70 checks on the microphone signal processing with synthetic audio.

## Upgrade and device checks

The package and signer match [v0.25.0](Android-v0.25.0.md). Update that installation once from the release. From v0.26.0, checks run when the app opens or when you ask. Android approval is required to install. For a phone still using the original v0.24.1 app, follow the [migration guide](../android/docs/MIGRATION.md).

See [QA](../QA.md) for automated tests. A physical Honor and X8 are still needed to confirm installation, data retention, microphone permissions and routing, calibration accuracy, volume response, widget behavior and actual playback.
