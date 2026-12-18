# X8 Monitor v0.24.1 · Quality report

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

1. Use the [build prerequisites](android/BUILD.md) and a disposable copy for generated lab targets. Run `make -B -j2 check` and `make arm`. For lab rebuilds follow [the guide](GUIDE.md#reproducing-the-checks). Keep the documented packaged simulator unless intentionally updating it.
2. Run `python3 tests/check_project.py`. Use `--release candidate` after the signed APK and approval are staged, then `--release stable` after receiving the promoted feed. Run `sha256sum -c reports/SHA256SUMS` independently.
3. Run `python3 android/tests/run_native.py --approved` with Android SDK 35 configured. Add `--api` and the path to a local vendor reference for the table comparison. An omitted reference skips that comparison.
4. With Python Playwright and Chromium, run `python3 tests/check_android_ui.py distribution/android/X8-Monitor-v0.24.1.apk --jobs 4`. Use `--chromium` and a local browser path if needed. The runner compares the archive with this revision first. Logs and synthetic previews go to `build/android-ui`. Use the matching Git revision when checking an older package.
5. Follow [private delivery verification](HANDOVER.md#private-android-releases). Compare retrieved files with [the approved manifest](android/approved.json) and rerun the [Android feed reader](android/tests/com/lab/x8/VerifyPublishedFeed.java) against those files.

## Still needs the Honor and X8

| Device check | What counts as evidence |
| --- | --- |
| Update and launch | App updates reports 0.24.1 after Android completes installation. Reopen and check the saved unit, language, private connection and widget. |
| Offline lesson | Open the book over an unsaved draft, finish or close, and check the draft survived with Live off. Check the phone keyboard and real font size. |
| Listening | With a supported PCM source at a comfortable level, verify A, B, one release with Live on and a return to the saved sound on LYD 5 and T5 separately. |
| Apply and recovery | First reuse an existing match. If creating a new row, confirm the original survives. Verify selection, PEQ and persistence after restart. During interruption, refresh before retrying. |
| Device-specific controls | Check volume, fixed output warnings, real launcher layout, front-panel changes and the separate input confirmation. Keep personal data out of reports. |

Use the [full acceptance matrix](ROADMAP.md#honor-and-x8-regression-checks) before expanding the editor. A failed readback means the outcome needs checking.
