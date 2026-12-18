# X8 Monitor · Developer handover

[Start here](README.md) · [User guide](GUIDE.md) · [EQ tutorial](docs/EQ-Tutorial.md) · [Quality checks](QA.md) · [Roadmap](ROADMAP.md) · [Release history](CHANGELOG.md)

## Resume work

On 18 December 2026, [v0.24.1, code 2401](CHANGELOG.md#v0241--18-december-2026) passed [private feed verification](https://github.com/talha252/luxsin-x8/actions/runs/50325280738). The v0.24.0 updater accepted the downloaded package in simulation. Installation on the Honor, audible EQ transitions, preset persistence and real launcher behavior need separate device observations.

1. Read the [project instructions](AGENTS.md). Check the current branch, local changes and latest private main revision. Preserve other work in progress.
2. Compare [stable.json](distribution/android/stable.json), [approved.json](android/approved.json), the [APK report](reports/apk.txt) and the [Android manifest](android/AndroidManifest.xml). Each answers a different question. The feed on remote main controls availability. The approval identifies a candidate. The report describes tested bytes. The manifest identifies the source version.
3. Check [QA](QA.md) for actual results and unresolved failures. The v0.24.1 scope covers maintenance and a guided EQ tutorial. Keep the [v0.25–0.27 proposals](ROADMAP.md) separate until the editing, listening and recovery checks have evidence.
4. Reproduce an issue with synthetic data first. For a device test, use the [Honor and X8 checklist](ROADMAP.md#honor-and-x8-regression-checks) and record the actual observations. No phone or device access is needed for a fixture test.

## Where each behavior lives

| Area | Start here | What to check |
| --- | --- | --- |
| Startup and navigation | [MainActivity](android/src/com/lab/x8/MainActivity.java), [index.html](android/assets/index.html), [screen.js](android/assets/screen.js), [locale.js](android/assets/locale.js) | Bundled WebView assets, native bridge, Android lifecycle, English and Turkish labels. |
| Connection | [X8Link](android/src/com/lab/x8/X8Link.java), [X8Discovery](android/src/com/lab/x8/X8Discovery.java), [X8Identity](android/src/com/lab/x8/X8Identity.java), [connection.js](android/assets/connection.js) | Saved unit, local discovery and identity continuity across address changes. |
| Monitoring and commands | [monitor.js](android/assets/monitor.js), [controls.js](android/assets/controls.js), [X8Client](android/src/com/lab/x8/X8Client.java), [X8Protocol](android/src/com/lab/x8/X8Protocol.java) | Freshness, queue, native allowlist, response validation and readback. Compare with [API coverage](android/docs/api-coverage.md) and [transport](android/docs/transport.md). |
| Overview, volume and widget | [overview.js](android/assets/overview.js), [dial.js](android/assets/dial.js), [db.js](android/assets/db.js), [DialReading](android/src/com/lab/x8/DialReading.java), [X8WidgetProvider](android/src/com/lab/x8/X8WidgetProvider.java), [WidgetCommand](android/src/com/lab/x8/WidgetCommand.java) | One-screen fit, locks, direct switches, stale widget actions, matching dB and route labels. |
| Guided practice | [tutorial.js](android/assets/tutorial.js), [tutorial.css](android/assets/tutorial.css), [offline fixtures](tests/ui_tutorial.py) | The lesson owns a disposable synthetic draft. Keep the bridge, saved bank, votes and library out of the lesson. Opening from the editor disables Live and preserves its draft. |
| Unified EQ editor | [eq-workbench.js](android/assets/eq-workbench.js), [curve-editor.js](android/assets/curve-editor.js), [live-model.js](android/assets/live-model.js) | Opening A, draft B, current selection, local history, gesture completion and manual headroom. |
| Audition, review and save | [live-eq.js](android/assets/live-eq.js), [eq-match.js](android/assets/eq-match.js), [eq-setup.js](android/assets/eq-setup.js), [preset-manager.js](android/assets/preset-manager.js), [PeqLive](android/src/com/lab/x8/PeqLive.java), [PeqVault](android/src/com/lab/x8/PeqVault.java) | Match a complete curve, preserve prior rows, snapshot before mutation and resolve an interrupted preview. |
| Local listening data | [LibraryBridge](android/src/com/lab/x8/LibraryBridge.java), [collection.js](android/assets/collection.js), [room.js](android/assets/room.js), [seat-memory.js](android/assets/seat-memory.js) | Separate phone versions and votes, room traces, seat readings and X8 bank backups. See [library](android/docs/library.md) and [levels](android/docs/levels.md). |
| Updates | [Updates](android/src/com/lab/x8/Updates.java), [ReleaseFeed](android/src/com/lab/x8/ReleaseFeed.java), [UpdateSecret](android/src/com/lab/x8/UpdateSecret.java), [UpdateInstaller](android/src/com/lab/x8/UpdateInstaller.java) | HTTPS feed, native credentials, verified package, foreground installation and Android’s result. |

## Preserve these behaviors

- **Connection.** Startup, discovery and resume may read status. They must never replay a pending change. A saved address is a hint. Verify the unit and invalidate old callbacks after a switch. Identity continuity does not authenticate plain HTTP. Use a trusted LAN and keep the X8 off the public internet.
- **Overview.** Keep the centered dial large without page scrolling or plus/minus buttons. The app and widget report the X8 dB setting. Variable XLR uses the LYD 5 profile. Headphones use T5 and reported gain. Neither profile identifies the physical transducer. A modeled SPL is an estimate. Speaker switch settings do not offset the X8 dB dial.
- **Commands.** Show current and target input, then require **Apply**. Keep the six direct switches separate from advanced operations. Recheck a fresh state, serialize requests and confirm readable changes. A lost reply after sending leaves the outcome unknown.
- **Editor.** Always start from a copy. Keep A fixed even if the draft source or X8 selection changes. Live starts off. With Live on, preview at the end of a valid drag. A cancelled drag sends nothing. Deliberate actions such as Undo can preview. Typing waits for **Edited**. Opening help or resuming must never send a draft.
- **Saving.** Restore an active preview before review. Reuse an exact supported match or create a fresh row and verify the bank and selection. Preserve existing presets. **Enable PEQ** is separate. Renaming, moving and deleting belong in the explicit manager. Keep a pre-edit backup and abort a mutation if it fails.
- **Privacy.** Keep credentials, key files, identity digests, device addresses, raw replies, Bluetooth strings, audio, private EQ libraries and measurements out of Git, examples, screenshots and support reports. Use synthetic fixtures. Handle GitHub tokens through the native Android dialog and [encrypted storage](android/src/com/lab/x8/UpdateSecret.java). Keep the signing key outside the repository and CI.

## Triage and recovery

| Symptom | First checks | Recovery |
| --- | --- | --- |
| X8 missing or changed | Compare the current network and selected unit. A responding counter alone cannot prove identity. | Use [Find X8 or the manual address](GUIDE.md#remember-your-x8). Confirm a replacement unit explicitly. Refresh the bank before editing. |
| Draft looks right but sound is unchanged | Check **Edited**, active route, PEQ, DSP, processing, PCM rate, Nyquist limit and headroom. Look for a stale session. | Use the [tutorial](docs/EQ-Tutorial.md). A saved selection and an audible temporary curve are independent observations. Avoid turning up volume to diagnose EQ. |
| Temporary EQ might still be playing | Verify the same unit, output and selected row. A pending marker can survive interruption. | **Restore & discard** restores the currently saved selection. If the editor is closed, use **EQ presets → Live A/B → Hear A** after checking that selection. Never auto-restore on reconnect. |
| Apply timed out, changed output or returned a different list | Stop issuing writes. Refresh the complete bank and selection. Look for a newly inserted matching row before trying again. | Review a match for selection. On a full bank, back up and [manage presets](GUIDE.md#manage-x8-presets) deliberately. **Return to original** reselects the opening preset after checks. It leaves new rows intact. |
| A row needs recovery | Verify that the local snapshot matches this device and output. Inspect the current bank and available space. | Restore as a new row. A preset backup cannot restore firmware, every setting or the physical audio state. |
| Update missing or failed | Compare installed code, last successful check, remote stable version and delivery run. | Follow [update troubleshooting](android/docs/updates.md#if-check-now-cannot-find-a-version). Keep the current installation and data. Resolve a signer or digest mismatch before retrying. |

For a useful bug record include app version and code, Android version, firmware ID, input, output, sample format, locale, orientation, actions, expected and actual state, and whether a fresh read succeeded. Use generic names for presets and tracks. Distinguish a response, readback, a later restart and audible results. A failed post-write check merits investigation even if the UI later appears normal.

## Reproduce a change

Use the repository root. [QA](QA.md) is the execution record. This section lists investigative entry points.

1. **Host.** `make check` runs C and Python tests, profile and model checks, JavaScript suites and embedded lab checks. Keep packaged Android and device results separate.
2. **EQ.** Run `node tests/check_eq_match.mjs`, `node tests/check_live_model.mjs` and `node tests/check_monitor.mjs` for matching, filter validation and queue behavior. Check successful and failed transactions, changed banks and stale replies.
3. **Native.** Set up the [Android toolchain](android/BUILD.md). Run `python3 android/tests/run_native.py` with the SDK configured. Use `--api` with a local copy of the vendor reference for the table comparison. Use `--approved` when the signed candidate exists. The host tests exercise fixtures and never install an app.
4. **Browser.** Use Python Playwright and Chromium with [workbench](tests/ui_workbench.py), [curve editor](tests/ui_curve_editor.py), [direct Apply](tests/ui_eq_setup.py), [Live A/B](tests/ui_live_eq.py) and [preset management](tests/ui_preset_manager.py). For example, `python3 tests/ui_workbench.py` exercises synthetic English and Turkish sessions at three sizes. Use `--assets` for the extracted APK assets and `--chromium` for a locally installed Chromium. Run [all packaged UI suites](tests/check_android_ui.py) against the signed APK. The runner verifies the full asset set before it starts the browser. See the [evidence index](reports/README.md).
5. **Device.** Start with a read-only connection and a brightness change on the front panel. Follow the regression checklist at a low listening level. Pause before switching routes. Restore original settings explicitly. Record anything skipped and why.

## Private Android releases

Follow [AGENTS.md](AGENTS.md) and the [approved-build procedure](android/docs/updates.md#approved-builds). Standing authorization covers signed X8 Monitor releases through private `talha252/luxsin-x8` on `main` after checks pass, subject to any later hold. It excludes development identities, firmware and external APK delivery.

1. **Preflight.** Confirm repository privacy, branch, current remote feed, versioned filenames and the current signer. Reconcile upstream changes first. A different APK requires a new immutable version and increasing code. Preserve every prior release.
2. **Build and test.** Follow [BUILD](android/BUILD.md) with the original distribution identity. An automatically generated test key is unsuitable. Record package, version, code, signer fingerprint, bytes and SHA-256 for the exact passing APK in [reports/apk.txt](reports/apk.txt). If the digest changes, repeat the checks and refresh the report.
3. **Stage.** Give [prepare_update.py](android/prepare_update.py) the signed APK, the verified report digest via `--approved-sha256` and one printable ASCII summary of at most 320 characters via `--notes`. Check the package, signature, version, assets, immutable APK and approval manifest. Commit reviewed source, tests, guides, evidence, versioned APK and approval together. Leave feed promotion to the workflow.
4. **Promote.** Follow the private [approved-build workflow](.github/workflows/x8-approved.yml). Changes to the approval or workflow trigger it on main. Verification checks the candidate first. Publication changes only the stable pointer when needed. Delivery reads back the remote files. A source commit alone never establishes availability.
5. **Verify.** Retrieve the remote manifest and named APK from main. Check byte equality, digest, size, original signer, package, version and assets. Run the [Android reader replay](android/tests/com/lab/x8/VerifyPublishedFeed.java) as described in the update guide. Where available, replay the previous updater against those bytes and label this a simulation.
6. **Close.** Record source and promotion revisions, delivery run, artifact digest, verification and outstanding device checks in [CHANGELOG](CHANGELOG.md), [ROADMAP](ROADMAP.md) and [QA](QA.md). Link the private repository and run. On the phone, reopen with automatic updates enabled or use **App updates → Check now**. Only claim installation after observing the installed version.

### Interrupted or failed release

- If the workflow cannot run, follow the fallback in [AGENTS.md](AGENTS.md) using [publish_approved.py](android/publish_approved.py) against the latest remote feed. Publish only the validated files through the private connector and repeat remote verification. A failed validation must be fixed before proceeding.
- If the workflow skipped publication, check whether the exact approved version is already live. If delivery failed after promotion, verify what main serves now before reporting a result. Never overwrite an immutable file, force-push or remove an older APK.
- If the matching signing identity is unavailable, preserve the reviewed source and test evidence. Keep the old feed intact. A local build with another certificate cannot update the installed package.

## Independent firmware lab

The owner reports stock 1.0.31.0. Leave the retail unit on stock firmware. The embedded 0.7 recovery simulator, 0.8 display lab and separate 0.9 power-loss work have independent evidence. Begin with the [engineering plan](docs/Luxsin-X8-Development-Plan.md), [hardware inventory](docs/hardware.md), [recovery requirements](docs/stock-recovery.md) and [regressions](docs/regressions.md). Simulated mute, boot and fallback prove policy behavior only. Hardware identification, independent inhibition and a demonstrated recovery path are prerequisites for any separately authorized bench work.
