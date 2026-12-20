# X8 Monitor v0.28.0 release verification

20 December 2026 · [GitHub Release](https://github.com/talha252/luxsin-x8/releases/tag/v0.28.0) · [Tagged source](https://github.com/talha252/luxsin-x8/commit/22e6f7eab020d330d4d4f43294df751e6c56391f) · [Protected build and publication](https://github.com/talha252/luxsin-x8/actions/runs/50579200961)

## Signed package

| Check | Verified result |
| --- | --- |
| Android identity | `com.talha252.x8monitor` · 0.28.0 · 2800 |
| Launcher and update provider | `com.lab.x8.MainActivity` · `com.talha252.x8monitor.updates` |
| Public file | `X8-Monitor-v0.28.0.apk` · 825,700 bytes |
| APK SHA-256 | `0324af94c8faa70203bd7f0e77f534e4c9d6f624da78213e61aa4c4671afe86f` |
| Certificate SHA-256 | `6d93ec33c33115cd0d8fcffc1d497cb576eaf848dfdfba5ca7d379f6f522776d` |
| Signing and alignment | One signer, v2 and v3 verified, 4-byte alignment passed |
| [Public index](https://github.com/talha252/luxsin-x8/releases/download/v0.28.0/X8-Monitor.json) | 482 bytes · SHA-256 `cb672d42a0e5e6b674f7cfa5c445a009748c3714a3b58c80a99ba74f46f00e92` |
| [Checksums](https://github.com/talha252/luxsin-x8/releases/download/v0.28.0/SHA256SUMS) | Both entries matched independent downloads |
| [Source archive](https://github.com/talha252/luxsin-x8/archive/refs/tags/v0.28.0.zip) | All 500 paths and file contents matched the tagged source, including four [previews](README.md) |

## Update delivery

1. The [push build](https://github.com/talha252/luxsin-x8/actions/runs/50578203745) passed. The manual run tested that same revision, received approval for the signing environment and verified the published bytes. The tag and the latest public release both pointed to `22e6f7e` at verification.
2. All 96 payload files in the signed APK match the unsigned APK from the same run, including `classes.dex`. The three added entries are signature metadata. Comparing the separate local build with the Actions build, 95 of 96 entries matched. Only `classes.dex` differed. The Actions build includes a compiler-generated enum switch class for `MainActivity.Operation`. All 84 web assets match the source.
3. The [production reader](../android/src/com/lab/x8/ReleaseFeed.java) from v0.27.0 downloaded the live latest index, followed the permitted redirects and verified the v0.28.0 package size and SHA-256. The reader and its [replay test](../android/tests/com/lab/x8/VerifyPublicRelease.java) are unchanged in v0.28.0. Independent downloads of the latest and versioned manifests matched byte for byte. The offline replay also passed.
4. [Host and Android checks](../QA.md) passed, including all 27 Java suites. The unsigned build passed all 41 UI suites in one batch. The signed build passed 40 in parallel. One [level test](../tests/ui_level.py) timed out waiting for the 65 dB SPL badge in Turkish landscape at 844 × 390. On the same signed assets, the full 22-case suite passed separately, as did five further repetitions of that case. The timeout’s cause remains unconfirmed. The simulations cover both reported regressions, offline goals, partial adoption and undo, optional handoff, invalid replies, timing and restoration. The optional vendor reference file was unavailable. The original v0.24.1 feed remains unchanged.

## Live EQ dispatch

This comparison measures browser time from the gain ruler’s pointer release to entry into the simulated Android bridge. Previously the editor rebuilt the graph first. With v0.28.0 it dispatches the validated edit first. [The automated timing test](../tests/ui_eq_timing.py) checks the event order independently of elapsed time.

| Test conditions | Version | Edits | Median | p95 |
| --- | --- | ---: | ---: | ---: |
| UI test suites running | 0.27.0 | 48 | 16.35 ms | 49.7 ms |
| UI test suites running | 0.28.0 | 48 | 1.20 ms | 8.6 ms |
| No other suites running | 0.27.0 | 48 | 12.10 ms | 22.1 ms |
| No other suites running | 0.28.0 | 48 | 0.90 ms | 3.1 ms |

**Method.** Run [measure_eq_dispatch.py](../tests/measure_eq_dispatch.py) with the v0.27.0 and v0.28.0 asset directories as arguments. The first comparison used the same probe before it was packaged as a command-line test. Chromium 152.0.7977.0 ran offline at 390 × 844 with touch enabled. Each page used a ten-band preset and synthetic 96 kHz PCM on XLR. Four warm-up cuts preceded twelve alternating gain edits. The eight blocks ran in the order 27, 28, 28, 27, 28, 27, 27, 28. Each edit waited for the previous simulated readback. The table pools the four blocks for each version and uses nearest-rank p95. Scheduling and browser load affect the results.

**What remains unmeasured.** These figures exclude Android transport, Wi-Fi, X8 processing and acoustic delay. The [Activity timing panel](../GUIDE.md#live-eq) measures control transactions on the phone. Check both outputs under the same conditions and use an independent audio recording to measure audible transitions. The offline tests exercised the MCP handler locally. A real ChatGPT session, installation on the Honor, retained settings and listening on a physical X8 remain unverified.
