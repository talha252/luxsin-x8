# X8 Monitor · Quality report

## v0.28.0 · AI EQ Assistant · 20 December 2026

**[Published on GitHub](https://github.com/talha252/luxsin-x8/releases/tag/v0.28.0).** The [verification report](reports/Android-v0.28.0.md) covers the public download, pinned certificate, production update reader and browser timing comparison.

The local unsigned SDK 35 builds of `com.talha252.x8monitor` code 2800 produced identical 801,939-byte APKs with SHA-256 `d73538ffc5c85459969a8865b19a43c18241e3a4ea41189cad2cde0d60b4b9c7`. The [APK runner](tests/check_android_ui.py) matched all 84 packaged web assets to source.

- Host checks passed. The [advisor](tests/check_eq_advisor.mjs) covered overlapping filters, trim, bypass, band limits and 1,302 complete recipes without duplicate adjustments. The [handoff](tests/check_eq_handoff.mjs) exercised 18 local MCP round trips, output binding, privacy and rejection of commands.
- All 27 native Java suites passed, including 150 timing checks, 209 simulated Live EQ transactions, 378 transport assertions and the simulated v0.27.0 upgrade. The optional vendor reference was unavailable.
- All 41 packaged browser suites passed on the unsigned APK. On the signed APK, 40 passed in the batch. The listening-level suite timed out on a Turkish 844 × 390 badge update. All 22 cases passed on rerun and the specific case passed five more times on the same signed assets. The cause remains unconfirmed.
- [History](tests/ui_eq_history.py) and [blind comparison](tests/ui_blind.py) regressions reproduced the original failures and passed with the fixes. Exercise both output directions. Interrupt a trial by changing volume, close it, then verify recovery to the selected preset even after Apply changed the selection.
- [Timing tests](tests/ui_eq_timing.py) verified dispatch before the final redraw in English and Turkish. The [preview](reports/timing-28.png) shows synthetic data. For each output, record the sample count, median, p95 and failure counts from **Activity → Audio → Live EQ** under the same network conditions. Compare audible changes using an independent recording.
- Actual phone installation, real X8 playback and a ChatGPT session connected to the external MCP host still need separate checks. Confirm [draft review](tests/ui_eq_assist.py) and manual restoration on the device before drawing conclusions from listening.

## v0.27.0 · EQ Studio · 20 December 2026

The target package is `com.talha252.x8monitor`, version code 2700. Verify the [separate app](HANDOVER.md#separate-android-build) against the [v0.26.0 signer](reports/Android-v0.26.0.md). The original app and its v0.24.1 update feed stay independent.

**Local build.** The unsigned SDK 35 APK is 787,934 bytes with SHA-256 `2a02aea59c4464f306b4e31efbea2e403ac63ac59409441f9e534999c0abbc5a`. All 81 packaged web assets matched the source. This digest applies only to the unsigned test build.

- The host checks and all 26 Java suites passed, including 209 simulated live EQ transactions, Studio storage isolation and a simulated upgrade from v0.26.0. The local API registry checks passed. The optional vendor reference file was unavailable.
- All 40 offline Chromium suites passed across the batch and one rerun on the same APK. Of the 40, 39 passed together. The history fixture selected the first of two same-name drafts when testing damaged storage. After targeting the manual draft explicitly, the complete history suite passed in English and Turkish. The earlier standalone curve fixture now loads its graph dependencies and passed all five layouts in the batch.
- The five new Studio suites exercised the [combined editor](tests/ui_eq_studio.py), [graph](tests/ui_graph_studio.py), [offline AI review](tests/ui_eq_assist.py), [history](tests/ui_eq_history.py) and [blind comparison](tests/ui_blind.py) with simulated X8 responses. The [previews](reports/README.md) show synthetic presets.
- Follow the [combined build checks](#checks-for-the-combined-build) with **Check on launch** enabled for the upgrade test. Actual installation on the Honor, audio changes, level matching by ear and persistence after an X8 restart still need [physical checks](#still-needs-the-honor-and-x8).

| Area | Acceptance checks |
| --- | --- |
| Studio and graph | Open Presets, Edit and AI EQ in English and Turkish, portrait and landscape. Check all three rulers, cancellation, full screen, two-finger navigation, themes and overlapping filters. Navigation alone cannot preview a change. |
| Draft integrity | Save and resume a snapshot, recover after interruption, change route and repeat the offline lesson. Verify local scope, undisturbed original, Live off and separate undo history. |
| Local AI | Accept a subset of proposed filters and undo once. Check preserved bands, preamp limits and rejection of an eleventh band. No external service or playback request is needed. |
| Listening | Compare a band and its bypass. Check blind assignments, level estimates, ties, identical curves, failed restore, changed output and interrupted listening. Never count an invalid trial. Keep LYD 5 and T5 histories separate. |
| Release | Run host and native suites, then the [packaged UI tests](tests/check_android_ui.py). Verify the signed download and live manifest separately. Confirm actual installation and playback on the [phone and X8](#still-needs-the-honor-and-x8). |

## v0.26.0 · Audio rack and public updates · 20 December 2026

**[Published on GitHub](https://github.com/talha252/luxsin-x8/releases/tag/v0.26.0).** The [release checks](reports/Android-v0.26.0.md) verified the download and live feed for `com.talha252.x8monitor` version code 2600. The package and signer match v0.25.0. The original app remains on the v0.24.1 channel.

- All 35 offline interface suites passed on both the combined unsigned APK and the downloaded GitHub release. Each run checked 74 packaged assets against source. [Rack navigation](tests/ui_rack_navigation.py) covered switching from playback capture and using Back without automatically activating the microphone. [Microphone simulations](tests/ui_rack.py) covered English and Turkish, permission denial, calibration, clipping and interruption.
- The Android SDK 35 build, host tests and 25 Java suites passed. The local Luxsin registry checks ran. The optional comparison against the vendor file was skipped.
- [Microphone DSP](android/tests/com/lab/x8/MicLoudnessTest.java) passed 70 synthetic checks. Session checks cover permission results after cancellation, reset and shutdown. A simulated Android bridge exercises calibration, interrupted measurements and the transition from phone playback without starting the mic automatically.
- Dial tests exercise more than eight increases per touch, reversal, the 0–200 boundaries, lost responses and stopping on release. A simulated one-second half-turn produced 12 verified steps with prompt responses and six with 150 ms replies. The X8 determines real response time.
- The public update tests cover launch-only checks, optional manual refresh, disabled automatic checks, rejected signatures, rollback attempts, network failure, strict redirects and separate credentials. The build workflow generates the public index from the actual APK identity, signed digest and release summary.

See the [device checks](#still-needs-the-honor-and-x8) and [simulated previews](reports/README.md).

## v0.25.0 · Separate Android app · 20 December 2026

**[Published on GitHub](https://github.com/talha252/luxsin-x8/releases/tag/v0.25.0).** See [signed APK verification](reports/Android-v0.25.0.md) for the exact digest, signing certificate and release run. The combined source targets `com.talha252.x8monitor` with version code 2500 and manual updates. It combines the touch editor and visualizer with [PR #2 recovery](https://github.com/talha252/luxsin-x8/pull/2) and the separate package. The earlier EQ test results below apply only to their recorded APK. The [original feed](distribution/android/stable.json), [approval](android/approved.json) and [build report](reports/apk.txt) remain at v0.24.1.

### Combined build results

**Public APK.** The offline browser run verified all 70 assets against the tagged source. With five workers, 32 of 33 suites passed. In the English 390 × 844 seat-calibration case, `ui_level` timed out after 4.2 seconds while **Use reading** was disabled. The entire suite passed all 22 cases in isolation using the same signed download, unchanged test code and the same timeouts. The cause of the first timeout is unconfirmed. Check seat calibration on the phone.

The local unsigned APK was 727,955 bytes with SHA-256 `3dc98aca44136cac07b435674c721ae89776646040e34bbd4cd81703c0151379`. All 70 assets matched. The package, launcher, provider and alignment checks passed. This digest identifies this unsigned file only.

The project and host checks passed, along with 22 native Java suites, the startup regression and the local API checks. The optional comparison against the vendor file was skipped. Of 33 offline UI suites, 32 passed initially. Activity → Audio exceeded the 568 × 320 screen during a simulated connection loss. Only the CSS changed in the rebuilt APK. All 12 processing cases passed on retest, as did the overview and update UI suites. Android installation, real Wi-Fi handover and physical X8 behavior still need device confirmation.

### Checks for the combined build

| Area | Acceptance criteria |
| --- | --- |
| Source and native tests | Run `python3 tests/check_project.py`, `make check` and `python3 android/tests/run_native.py` with [SDK 35](android/BUILD.md). Include [network selection](android/tests/com/lab/x8/X8DiscoveryRulesTest.java), [diagnostics](android/tests/com/lab/x8/CrashNoteTest.java) and startup isolation. |
| Separate package | Build with `python3 android/build_apk.py --unsigned --side-by-side --output build/unsigned.apk`. Confirm ID, provider, launcher, version and assets. **App updates** shows **Manual updates** in v0.25.0 and **Check on launch** from v0.26.0. Neither needs credentials. Android prompts before installation. |
| Packaged UI | Run `python3 tests/check_android_ui.py build/unsigned.apk --jobs 4`. Exercise both languages, one-finger gestures, Live on release, A/B, restored playback state, Apply review, the offline lesson and lost-session controls. Recheck landscape seat calibration. |
| Recovery | Simulate a short failed read, repeated loss, Wi-Fi return, an ambiguous route, an active VPN and changed identity. Verify **Retry** and **Find X8**. Confirm no write is repeated after a failure, navigation or renderer restart. Validate local crash-note privacy and clipboard rejection of altered text. |
| Owner build | Follow [isolated signing](android/BUILD.md#manual-release-build) when authorized. Verify the actual artifact against the workflow summary and signing pin. Repeat the asset and interface checks on the exact signed bytes. If public delivery is requested, verify the tag revision, checksum and downloaded bytes separately. |
| Phone and X8 | Follow [migration](android/docs/MIGRATION.md) with both installations present. Verify independent settings, library transfer, widget ownership, touch accuracy, temporary listening and saved presets against the [device matrix](ROADMAP.md#honor-and-x8-regression-checks). |

### Earlier EQ and visualizer test

The [preset browser](reports/eq-home-25.png), [editor](reports/eq-editor-25.png) and [lesson](docs/EQ-Tutorial.md) were exercised with simulated devices. A test-only signing identity allowed local validation. The distribution check rejected this identity as expected. Keep the existing installation and feed. The GitHub release uses a different certificate and Android identity.

| Check | Result |
| --- | --- |
| Build | `com.lab.x8` · 0.25.0 · 2500 · 734,664 bytes. APK v2 and v3 signatures verified under a temporary certificate. All 70 assets matched source byte for byte. |
| Local APK SHA-256 | `dd5c8f76dadfdcc09fb01855ec032890df101da53eb4f479326dd80e78302297` |
| Test certificate SHA-256 | `d9598e3cd671f33bd41cf408498d9fd8f57c94ac0fd0b135dcea9b29f8abfaa6` |
| [Host checks](Makefile) | The host suite passed. The targeted model and monitor rerun passed 54 of 54 cases. [Source consistency](tests/check_project.py) covered labels, assets, links and syntax. |
| [Native checks](android/tests/run_native.py) | 21 Java suites and six distinct Python checks passed, including the vendor API table. This test build did not qualify for original distribution checks. |
| [Packaged interface](tests/check_android_ui.py) | **33 of 33 suites passed across runs on the earlier EQ and visualizer APK.** The first run passed 32 suites. One English landscape seat-calibration step did not display the expected badge after a tap. All 22 listening-level scenarios passed when the unchanged suite was rerun on the same APK. This intermittent result still needs a phone check. An earlier EQ-only run passed 31 suites on the first attempt. Reconnect and dial units lost fixture data on reload. A probe caught empty or stale browser storage before app startup. The four affected fixtures now transfer only simulated saved preferences to a new document. Those four and the monitor suite passed on rerun without any app changes. |
| [One-finger controls](tests/ui_touch_eq.py) | English 390 × 844 and Turkish 320 × 640 passed. Initial direction locks, off-point drags, fine steps, undo, interrupted input, Live on release and restore used real browser touch events with a simulated X8. |
| [Editor](tests/ui_workbench.py) and [lesson](tests/ui_tutorial.py) | A/B, verification, return, five practice steps, editor isolation and no practice writes passed in both languages at 390 × 844, 320 × 640 and 844 × 390. Additional checks covered the ten-band cap, excessive-boost review, cancellation, undo and practice over a draft. |
| [Visualizer](https://github.com/talha252/luxsin-x8/pull/1) | The reviewed branch passed five visualizer layouts, 21 Overview scenarios and additional checks for old audio after Stop, permission denial, invalid styles, paused device updates and expanded LED tick spacing. All eight files on merged main matched the reviewed files. |
| Existing feed | Retrieved main’s v0.24.1 manifest and APK. Size, digest, package, version and distribution certificate matched the release below. The merged source passed the stable manifest and checksum checks. The Android feed reader reported 2400 eligible, 2401 current and 2500 newer than the feed. |

The earlier test build used a temporary certificate for the original application ID. It provided no evidence of a signed separate app, physical installation or live X8 operation. Its digest and certificate cannot validate a later build. See [handover](HANDOVER.md#separate-android-build) for the current procedure.

## v0.24.1 · Published release evidence

18 December 2026 · [Guide](GUIDE.md) · [EQ lesson](docs/EQ-Tutorial.md) · [Handover](HANDOVER.md) · [Plan](ROADMAP.md) · [Build evidence](reports/README.md)

**Local verdict** · The corrected signed package passed the automated checks below. Browser and Java tests used synthetic devices. No phone installation, X8 operation, firmware upload or listening measurement took place.

**Delivery** · [Source](https://github.com/talha252/luxsin-x8/commit/661a43fee4b8f239dacbf7ecf2a345152d42eca2) · [Promotion](https://github.com/talha252/luxsin-x8/commit/028b1d35b031e86546ff48daf4008348ea050dac) · [Workflow](https://github.com/talha252/luxsin-x8/actions/runs/50325280738). All three jobs passed. Retrieved main’s stable.json and signed APK, compared both with the approved bytes and verified the certificate, package, version, SHA-256 and assets. The remote APK was 709,959 bytes and matched the identity below. The Android feed reader reported an update for 2400 and current for 2401. Replaying the retrieved bytes with the prior updater reproduced the candidate result.

| Identity | Reviewed build |
| --- | --- |
| Package | `com.lab.x8` · 0.24.1 · 2401 |
| APK | 709,959 bytes · [build report](reports/apk.txt) |
| SHA-256 | `233b5e004b9c65c009e6a0a51f39c892ea9a353ae53a51cc80d538e29ff48fb5` |
| Distribution certificate SHA-256 | `08356baee559d9f661f5f024413fc9117cb227a3ff5de60176574efbfc10bd9a` |
| Assets | All 68 entries matched the checkout byte for byte. APK v2 and v3 signatures and alignment passed. |

## What changed after testing

- The first welcome layout overflowed by 33 CSS pixels at 390 × 844. The book now shares the existing EQ row. All 12 compact combinations passed on the rebuilt APK. The table below applies to that final build.
- Entering an ambiguous PCM rate or changing sample rate during a drag could leave inconsistent graphs or a stale action. Overview, comparison and the editor now use the same PCM parser. Ambiguous rates cannot authorize a preview. Cancelling a drag restores the prior state.
- Apply now labels both fixed XLR modes, checks selected filters against playback limits and refreshes new verified preset choices. Opening help stops Live and preserves the draft. An App updates shortcut cannot open through another dialog.
- The updater now refreshes release notes when an already verified package is reused. Tests reproduce the stale metadata case. The MCP handler rejects line separators in a single-line EQ request.
- The guide, plan, engineering and handover references distinguish local work, temporary playback, saved selection and physical verification. The release authority in [AGENTS.md](AGENTS.md) and historical test evidence stay intact.

## Automated evidence

| Check | Result and limits |
| --- | --- |
| [Android UI](tests/check_android_ui.py) | **32 of 32 suites passed** in offline Chromium on the final APK’s web assets. Includes connection, localization, dial, Overview, EQ, library, processing, app updates, measurements and recovery fixtures. |
| [Tutorial](tests/ui_tutorial.py) | Both languages at 390 × 844, 320 × 640 and 844 × 390. Five steps, invalid gain, example, Undo, Redo, preamp, A/B, new and reused row, Back, Close, overlay blocking and draft isolation passed. Zero practice commands. |
| [Overview](tests/ui_overview_fit.py) | 16 phone and four split layouts in each of four states and two languages. All 160 combinations passed. Viewport emulation cannot test a physical launcher. |
| [Android host](android/tests/run_native.py) | 21 Java test suites and 11 Python tests passed, including five signed-candidate cases. Checks include update launch, cache, version reuse, digest failure, downgrade rejection and missing APK. Android APIs are simulated. The JDK emitted deprecation notes. |
| [API coverage](android/docs/api-coverage.md) | All 50 setting names and 57 common status fields passed static coverage against the cached vendor table. Reference SHA-256 `a2af21fa63077cb050b159b03660d76550ce0814342123b06533c73dc920a7af`. The table cannot prove firmware behavior. |
| [Host suite](Makefile) | 11 C programs, 19 Python cases, profile pack, classifier parity and 18 JavaScript test programs passed. The six Node test harnesses reported 82 named cases in the final rerun. Independent programs also ran. |
| Offline lab and MCP | Nine simulated ARM926 suites, 12 native frame comparisons and eight browser checks passed. Display checks covered 48 layouts and 288 frames. SDK and local HTTP handshake passed. Historical v0.6 and v0.7 simulator builds reproduced their original bytes. No live server was used. |
| Instrumented C build | AddressSanitizer and UndefinedBehaviorSanitizer passed on all 11 programs. LeakSanitizer could not run under ptrace. Leak detection remains unverified. |
| Previous updater | An isolated v0.24.0 worker replayed the proposed feed. It downloaded and staged the correct bytes once, reused the cached APK, issued one notice and reached a simulated installer callback. Paused and current installations made no download. |
| [Project consistency](tests/check_project.py) | Checks Markdown paths and anchors, local HTML references and IDs, JavaScript and Python syntax, JSON and XML parsing, release labels and checksums. External URLs and old vendor statements were outside this check. |

## Reproduce from the repository root

These steps reproduce **v0.24.1 only**. Use the [matching release revision](android/BUILD.md#original-distribution). The separate v0.25.0 app has different assets and its own signing identity. For the side-by-side build use [the combined checks](#checks-for-the-combined-build).

1. Use the [build prerequisites](android/BUILD.md) and a disposable copy for generated lab targets. Run `make -B -j2 check` and `make arm`. For lab rebuilds follow [the guide](GUIDE.md#reproducing-the-checks). Keep the documented packaged simulator unless intentionally updating it.
2. Run `python3 tests/check_project.py`. Use `--release candidate` after the signed APK and approval are staged, then `--release stable` after receiving the promoted feed. Run `sha256sum -c reports/SHA256SUMS` independently.
3. Run `python3 android/tests/run_native.py --approved` with Android SDK 35 configured. Add `--api` and the path to a local vendor reference for the table comparison. An omitted reference skips that comparison.
4. With Python Playwright and Chromium, run `python3 tests/check_android_ui.py distribution/android/X8-Monitor-v0.24.1.apk --jobs 4`. Use `--chromium` and a local browser path if needed. The runner compares the archive with this revision first. Logs and synthetic previews go to `build/android-ui`. Use the matching Git revision when checking an older package.
5. Follow [private delivery verification](HANDOVER.md#private-android-releases). Compare retrieved files with [the approved manifest](android/approved.json) and rerun the [Android feed reader](android/tests/com/lab/x8/VerifyPublishedFeed.java) against those files.

## Still needs the Honor and X8

| Device check | What counts as evidence |
| --- | --- |
| Original app | App updates reports 0.24.1 after Android completes installation. Reopen and check the saved unit, language, original connection and widget. |
| In-place upgrade | Update v0.27.0 to v0.28.0. Check the existing library and widget, **Check on launch**, the reported GitHub version, a manual refresh and the off switch. |
| Audio rack | Test permission denial and retry, the active mic route, a quiet room, steady reference sound, clipping, screen lock and switching to another app. Check the approximate calibrated level at several levels against the same external meter. |
| Continuous dial | At low listening level, turn in both directions and lift. Verify the X8 follows verified steps and stops. Check display and control after losing and regaining the network. |
| Offline lesson | Open the book over an unsaved draft, finish or close, and check the draft survived with Live off. Check the phone keyboard and real font size. |
| Studio | Run a pinch and pan across several bands, fine-tune Q, save a snapshot and restart during an edit. Recover the copy and confirm no temporary change was sent. |
| Blind comparison | Use the same passage twice. Keep playback volume fixed and verify a completed trial restores the saved sound. Leave a trial early. Check for any unwanted vote or automatic restore. |
| Listening | With a supported PCM source at a comfortable level, verify A, B, one release with Live on and a return to the saved sound on LYD 5 and T5 separately. |
| Apply and recovery | First reuse an existing match. If creating a new row, confirm the original survives. Verify selection, PEQ and persistence after restart. During interruption, refresh before retrying. |
| Device-specific controls | Check volume, fixed output warnings, real launcher layout, front-panel changes and the separate input confirmation. Keep personal data out of reports. |

Use the [full acceptance matrix](ROADMAP.md#honor-and-x8-regression-checks) for on-device checks. A failed readback means the outcome needs checking.
