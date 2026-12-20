# X8 roadmap

[Project home](README.md) · [Release history](CHANGELOG.md) · [Engineering design](docs/Luxsin-X8-Development-Plan.md) · [Handover](HANDOVER.md) · [Quality checks](QA.md)

Plan reviewed 20 December 2026. Android and the offline firmware lab have independent version numbers and release decisions.

## Android · X8 Monitor

X8 Monitor v0.28.0 (2800) shares `com.talha252.x8monitor` with [v0.27.0](https://github.com/talha252/luxsin-x8/releases/tag/v0.27.0), [v0.26.0](reports/Android-v0.26.0.md) and [v0.25.0](reports/Android-v0.25.0.md). Make one manual in-place upgrade from v0.25.0. Later updates use [checks when the app opens](GUIDE.md#app-updates) and Android approval. The [original feed](distribution/android/stable.json) for `com.lab.x8` stays at [v0.24.1](https://github.com/talha252/luxsin-x8/actions/runs/50325280738). See [build and signing](HANDOVER.md#separate-android-build) and [library migration](android/docs/MIGRATION.md).

| Milestone | Goal | Evidence to collect |
| --- | --- | --- |
| v0.24.1 · Published | Teach the existing EQ workflow and check the full app before expanding it. | [Quality checks](QA.md), reproducible examples, signed artifact checks for release. |
| v0.25.0 · [Published](https://github.com/talha252/luxsin-x8/releases/tag/v0.25.0) | Simplify EQ, recover from lost connections and run alongside the original app. | [Signed download verified](reports/Android-v0.25.0.md). Confirm library transfer and [device checks](#honor-and-x8-regression-checks). |
| v0.26.0 · [Published](https://github.com/talha252/luxsin-x8/releases/tag/v0.26.0) | Meter phone mic input, simplify settings, remove app volume locks and check updates when the app opens. | [Signed package and public feed verified](reports/Android-v0.26.0.md). Check phone calibration and gesture response. |
| v0.27.0 · [EQ Studio](android/releases/v0.27.0.md) | Bring presets, precision editing and AI together. Compare edits by ear. | [Test status](QA.md), [release record](CHANGELOG.md), listening checks and in-place upgrade from v0.26.0. |
| v0.28.0 · [Published](https://github.com/talha252/luxsin-x8/releases/tag/v0.28.0) | [AI EQ Assistant](android/releases/v0.28.0.md), interrupted comparisons, draft isolation and earlier Live dispatch. | [Signed build and live feed verified](reports/Android-v0.28.0.md). Collect control timings on the Honor and measure audible delay separately. |
| v0.29 · Proposed | Measure and correct repeated LYD 5 bass peaks. | Paired measurements, a conservative draft and a fresh measurement after applying it. |

### v0.24.1 · Maintenance and EQ tutorial

- Start with the [EQ tutorial](docs/EQ-Tutorial.md). Walk through one small cut with Live off, then listen, compare and decide whether to keep it. A reader should be able to stop after local practice with no X8 change.
- Distinguish a phone draft, a temporary audition, a selected preset and a preset verified after a restart. Explain how to return to the original, handle a full bank and recover after an interrupted preview.
- Keep Overview on one screen with a large centered dB dial, the existing widget and six switches. Keep input selection and its **Apply** step separate. Preserve existing presets and the opt-in Live default.
- Align the user and engineering guides with the current controls and API. Keep test results, missing equipment and unresolved failures explicit in [QA](QA.md). Use the [release procedure](HANDOVER.md#private-android-releases) for build and delivery evidence.

### v0.25.0 · Touch EQ

[Visualizer PR #1](https://github.com/talha252/luxsin-x8/pull/1) merged into main on 20 December. This version combines this display update with the editor changes. Verify meter resets, paused status, expanded labels and the original EQ workflow together.

- [Preset browser](reports/eq-home-25.png). Keep the current selection visible while previewing another row. **Details** holds the exact probe and filter bank. Selecting a preset on the X8 requires its own review.
- [Editor](reports/eq-editor-25.png). Tap one of the numbered bands, then drag the point or swipe over empty graph space. Lock the first direction to gain or frequency. Make one undo step per completed gesture and roll back on interruption. The fine ruler changes gain by 0.1 dB or frequency by 1 Hz.
- [Practice](docs/EQ-Tutorial.md). Reuse the editor in a silent, disposable lesson in English or Turkish. Keep Q, filter type, preamp and band actions in **More**. The headroom fix above 15 dB requires review before reducing boosts in the copy.
- [Connection recovery from PR #2](https://github.com/talha252/luxsin-x8/pull/2). Check local Wi-Fi while mobile data is active, VPN routing, failed reads, a changed IP and a page restart. Verify **Retry**, **Find X8**, identity checks, no repeated writes and the limited diagnostics note.
- **Separate package.** The signed package passed [release checks](reports/Android-v0.25.0.md). Test migration alongside the original app. Keep the legacy approval, feed and release evidence intact.

### v0.26.0 · Audio rack and controls

- **Meter a room.** Start with labelled demo data. Require an explicit microphone start, show relative levels and enable an estimated dB(A) reading only after [reference calibration](android/docs/visualizer.md#calibrate-a-room-reading). Keep calibration in the active session. Test source changes, loss of audio and interruption without retaining microphone recordings.
- **Operate by icon.** Fit settings and current values on phone and landscape screens. Retain accessible names, the active source and the target input before **Apply**. Use both English and Turkish fixtures.
- **Turn continuously.** Remove manual volume locks and per-gesture step caps. Preserve the X8 range, fixed-output behavior and readback. Check that releasing the dial prevents further requests and a stale widget cannot change an unverified route.
- **Update on open.** Read the public GitHub release manifest on launch, or on **Check now**. Verify the package, version, digest and signer. Require an install tap and Android confirmation. Keep the legacy app’s feed and release files unchanged.

### v0.27.0 · EQ Studio

The [Studio workflow](GUIDE.md#edit-and-apply-eq) keeps the X8 selection, local draft and temporary playback separate. The [tutorial](docs/EQ-Tutorial.md) walks through an edit.

| Area | Design | Check |
| --- | --- | --- |
| Graph and rulers | Full screen, two-finger zoom and pan, a ruler for frequency, gain or Q. | Navigate across crowded points without editing or starting a preview. Confirm one undo step per completed gesture. |
| Appearance and headroom | Color individual responses, keep the reference visible and compare the modeled margin with the required preamp trim. | Change themes, overlap peaks and test shelves at Q 0.71. The graph never measures clipping. |
| Band listening | Check what one band contributes to a draft. | The chosen audition leaves the working copy, hardware volume and saved bank intact. |
| Local history | Save named snapshots and recover interrupted drafts for the same setup. | Check the device, output and original preset. Loading leaves Live off. The offline lesson cannot publish its draft. |
| AI EQ | Review local suggestions in the editor and keep the separate recipe generator available. | Test a full bank of ten filters, unknown text, invalid preamp and a partial selection. Undo the accepted edits together. |
| Blind listening | Conceal the comparison order, match estimated levels by attenuation and allow no preference. | Verify restore before recording. Reject interrupted trials and keep LYD 5 and T5 histories separate. |

**Further listening work.** Measure time from finger release to request, reply and readback separately on a real X8. Report sample count, median, tail latency, lost replies and mismatches. Measuring audible latency needs an independent audio capture. Explore opt-in preference suggestions only after validating results across repeated trials. Keep device writes under listener control.

### v0.28.0 · AI EQ Assistant and Live EQ

- [Inspect the current curve](android/docs/ai-recommendations.md). Account for output, overlap, disabled bands and available trim. Explain proposed changes, accept a subset and undo together.
- Keep [ChatGPT](mcp/README.md#ask-chatgpt-about-an-existing-draft) optional. Review what leaves the phone. Recalculate the returned goals against the current draft and require a separate playback action.
- Keep imported history bound to its output. Cancel a blind trial after a volume change and require explicit recovery for an unconfirmed preview.
- Dispatch validated Live changes before the final redraw. Use [Activity → Audio → Live EQ](GUIDE.md#live-eq) to collect control timings. Compare the same edits on both outputs and keep hardware observations separate from simulation.

### v0.29 · Proposed LYD 5 room correction

Use repeated measurements at the listening position to identify bass peaks, compare a proposed correction and measure the result. The existing Room importer is the starting point. Multi-position fitting and guided remeasurement remain future work.

#### What we can reuse

- [Room](android/docs/library.md) imports a left/right pair of REW text or CSV frequency responses and plots a prediction. [Listening level](GUIDE.md#dial-units) can use a meter reading at the seat. A single level reading cannot supply a frequency response. The rack spectrum shows current microphone input and does not replace a reference sweep.
- [Live A/B](GUIDE.md#live-eq) already sends temporary curves. [Apply on X8](GUIDE.md#listening-presets) checks the preset list and resulting selection. The stock API reports saved settings. Acoustic evidence comes from a measuring microphone and fresh measurements.
- Keep Overview at one screen with six direct switches. Open calibration from **EQ library → Room**. Keep numeric settings and input changes behind a separate **Apply** step.

#### 1. Capture the starting point

1. Confirm LYD 5 on variable XLR. Record the speaker switches, listening distance, microphone position and a short setup name. Keep these details local.
2. Read the selected preset and filters, preamp, PEQ, DSP bypass, tone, loudness, width, balance, crossfeed and effects where available. Save the original bank and a snapshot of the reported settings before editing. Show any missing values.
3. For a first correction, ask for an unprocessed reference using a flat preset and neutral signal processing. Explain which settings need attention and offer a route to review them. Do not switch input, increase volume or apply settings on launch. If the reference is uncertain, allow viewing the data and defer correction.

#### 2. Measure and check the data

- Start with REW exports from a measurement microphone. Import left and right separately at the main listening position and two nearby positions. Guide the user through one pair at a time. Keep the source files and derived plots separate.
- Compare frequency coverage, channel labels, sample density, relative levels and consistency across positions. Flag missing pairs, mismatched baselines and insufficient bass coverage. One valid pair is useful for inspection. Require repeated evidence for automatic suggestions.
- A test WAV is a stimulus. Turning recorded audio into a response requires a separate acquisition and processing path with a known reference. Keep raw WAV capture and microphone calibration files as follow-up work.

#### 3. Generate a conservative draft

- Start with a proposed search range of **40–250 Hz**, up to **three** shared peaking cuts and at most **3 dB** attenuation per band. Treat these as initial product limits to validate on real measurements. Never boost a deep cancellation.
- Align traces on a common frequency grid. Compare each channel to the target and show the spread across positions. Only suggest a cut for a peak that repeats in both speakers at multiple positions. Flag one-sided problems for placement review.
- Fit the frequency, gain and Q within X8 limits. Show the reason for each band and allow disabling it. Plot measured and predicted curves separately for each speaker. A flat response should produce no suggested edits.
- Recalculate headroom after each change, including preamp and overlapping bands. Label unavailable processing contributions as unknown. Keep the existing ten-band limit and reject unsupported edits. Do not imply the model detects hardware clipping.

#### 4. Listen, apply and undo

1. Keep the selected curve as A and audition the draft as B on supported PCM. Hide labels in a randomized comparison and reveal them after voting. Offer attenuation-only matching using a common reference, with the estimated difference shown. Leave the hardware volume alone. Only label the comparison acoustically matched when meter readings support it.
2. Restore A after the audition. A temporary curve has no independent readback from the X8. On interruption, show recovery instructions and require an explicit restore. Never replay writes after reconnect.
3. Review the current and target preset. Reuse an exact match or create a new preset, verify all original rows and select the new row if necessary. Keep PEQ enabling separate. Provide **Return to original** after checking the device, output and original curve again.
4. For broader configuration recovery, show the difference between the snapshot and live settings. Restore only readable, supported settings with confirmation and readback one change at a time. Stop on any mismatch. Leave routing, volume, gain, power and write-only commands outside bulk restore.

#### 5. Verify the result and keep profiles separate

- Repeat the same left/right measurements at the same positions, levels and settings with the correction active. Show original, predicted and newly measured traces. Compare the peak reduction by channel and flag regressions. Only a fresh measurement can verify the acoustic result.
- Save the report, equipment, baseline and chosen preset together. Suggest a profile when the matching setup returns. Wait for a tap before applying. Keep T5 headphone preferences and vote history separate from the LYD 5 room data, using stable local IDs through renames.
- Keep **Speech**, **Stadium** and **Music** as optional listening choices. Any combination with room correction needs a fresh headroom and band-count check. Never silently replace a saved curve.

#### Release checks

| Check | Required outcome |
| --- | --- |
| Flat data, isolated dip or peak on one speaker | No shared automatic cut |
| Repeatable synthetic bass peak | Bounded proposal, predicted response and clear explanation |
| Missing or incompatible data | Show the affected trace and the next measurement needed |
| Wrong output, changed preset, full list or connection loss | No overwrite or automatic retry. Review and restore remain explicit |
| English and Turkish, portrait and landscape | Overview still fits. Calibration details stay in Room |
| Real LYD 5 and Honor test | Complete one baseline, audition, verified selection, remeasurement and return to original |
| T5 headphones | No speaker correction is selected automatically |
| Package continuity | Check the package and signer against the previous separate build and verify local calibration data survives the upgrade. |

### Honor and X8 regression checks

Run the relevant cases after the automated checks. Keep listening levels low. Pause playback before switching routes. Record the app and firmware versions, input, output, signal format, expected result and observed result. Mark missing hardware evidence as pending.

| Area | What to do | Expected result |
| --- | --- | --- |
| First separate install | Check **App updates** for `com.talha252.x8monitor`. [Move the library](android/docs/MIGRATION.md) from v0.24.1 and restart both installations. | The original data stays available. Compare recipes, votes and traces. Set up the new app’s connection, preferences and widget separately. |
| In-place upgrade | Use v0.27.0 to check for the release, confirm installation and reopen. | Version 0.28.0 (2800) retains the existing library and preferences. No library replacement is required. |
| Launch check | Check **App updates** on launch, on returning from Android settings and with **Check on launch** off. Try **Check now** and a newer release fixture. | No token, periodic polling, background updater or silent install. A newer verified build can be installed only after explicit approval. |
| Microphone | Test Demo, decline and then grant permission, start capture, reset, switch apps and return. | The source is visible. Leaving stops capture and clears calibration. Returning never starts live input automatically. |
| Calibration | Compare a steady sound against a nearby A-weighted reference. Change the level slightly, check drift, then end the session. | Record the difference and microphone path. Without calibration, use relative levels only. The speaker profile remains unchanged. |
| Connection | Use a manual address once, reopen and interrupt Wi-Fi. Check **Retry**, **Find X8**, fallback with mobile data active and the default VPN case. Present a different unit in a fixture. | The saved unit is recognized. A changed identity never inherits write permission. No change is replayed or rerouted to mobile data. |
| Screen recovery | Simulate renderer loss, then repeat within 30 seconds. Inspect **Activity → Run check** with synthetic inputs. | The first loss rebuilds the screen, the second closes it. No change is replayed. The local note excludes personal data and exception messages. |
| Overview and widget | Check both languages and orientations, loaded EQ and a 4 × 4 widget. Open Overview from the dial, try a continuous turn in Demo and test a stale widget. | No page scroll, volume unlock or eight-step stop. Lifting ends new commands. A stale widget refreshes before acting. |
| Display and input | Change brightness one step on the panel and restore it. Stage an input and cancel. Only if safe, review both names, apply explicitly and restore. | Status follows the device. Selecting or cancelling an input alone leaves it unchanged. |
| Controls and privacy | Compare a processing switch with the front panel, then put it back. Review Device tools without requesting Bluetooth details. | The icon follows verified state. Optional Bluetooth text stays hidden until requested. |
| Profiles | Compare the X8, app and widget at the same volume. Check LYD 5 distance, rear switches and any saved seat reference. Switch to T5 with playback paused. | At the owner's 68% example, the dial reads −32 dB. The widget uses the speaker model. T5 shows reported gain without a claim of measured SPL. |
| Listening modes | Compare Speech, Stadium and Music on a familiar passage, then Undo. Check dial timing against a front-panel change. | The selected mode and original can be identified. No unintended level change occurs. |
| Preset browser | Preview another saved row, inspect **Details**, then try **Cancel preview**. Reopen the picker and edit that row. Finally open **Edit EQ** from Overview. | No writes during browsing. Editing the row opens its copy with the original selection as A. Overview starts from the X8 selection. |
| Editor | Tap a crowded band by number. Swipe vertically with a sideways slip and repeat from empty graph space. Change frequency in a separate swipe. Check each ruler step, **More**, Undo and cancellation. | One value changes per swipe. The fine steps are 0.1 dB, 1 Hz and 0.01 Q. Live off leaves changes local. With Live on, a valid release previews once and an interruption sends nothing. |
| Studio draft | Zoom, edit Q, save a named snapshot, apply part of an AI suggestion locally and undo it. Interrupt the app and reopen the same setup. | No write on zoom, AI acceptance or recovery. The recovered copy is editable with Live off. |
| Band and blind A/B | Audition one band. Restore the saved sound. Repeat a passage with both blind choices, vote and check the selection again. Interrupt a second trial. | No hardware volume change. The blind result appears only after restoration. No interrupted vote. |
| Practice | Open the book with a draft and Live enabled but no active preview. Complete the [tutorial](docs/EQ-Tutorial.md) and close it. | The tutorial stays silent. The previous draft returns unchanged with Live off. |
| Apply and recovery | Check the output, preamp and changed bands. Apply a small edit, repeat the exact curve and try **Return to original**. Check a missing listening mode, too. | One new row at most. All originals survive. An exact match is reused. PEQ enable stays separate. Verify persistence independently after a later restart. |
| Interruption | In fixtures, change output, fill the bank, interrupt preview, lose a reply or change the bank during review. Test the recovery path before real listening. | No blind retry, existing-row replacement or write to a new output. Re-read state and explicitly choose a recovery action. |

### Recent Android delivery history

Each run links to repository evidence. Phone, launcher, audio and persistence checks need separate observations. For earlier releases and exact artifacts see [CHANGELOG](CHANGELOG.md).

| Release | What it covers | How to check it |
| --- | --- | --- |
| **v0.19.0 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50261620552)** | [Dial and audio timing](GUIDE.md#dial-timing), processing status, [Speech, Stadium and Music](GUIDE.md#listening-modes), guided setup and Undo. | The v0.18.1 updater recognized the release in a simulated launch. Check installation and response on the Honor and X8. |
| **v0.20.0 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50265824422)** | [Reviewed input, DSP and lighting changes](GUIDE.md#x8-controls), Bluetooth status, [local EQ suggestions](android/docs/ai-recommendations.md) and [measured LYD 5 reference](android/docs/levels.md#link-a-measured-lyd-5-level). | The v0.19.0 updater staged the published bytes in a simulated launch. Check each change against the front panel. |
| **v0.21.0 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50270383136)** | [Temporary EQ previews, curve editing and A/B preferences](GUIDE.md#live-eq), plus [preset management and recovery](GUIDE.md#manage-x8-presets). | The previous updater staged the verified package in simulation. Physical listening and preset persistence are pending. |
| **v0.22.0 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50273109070)** | [Saved X8, automatic reconnection and local discovery](GUIDE.md#remember-your-x8). | The v0.21.0 updater staged the published package in simulation. Verify the saved unit and local discovery on the Honor. |
| **v0.23.0 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50277146327)** | [Overview Processing, expanded Controls](GUIDE.md#x8-controls) and [Device tools](GUIDE.md#device-tools). | [API coverage](android/docs/api-coverage.md) checks all 50 setting names and 57 common fields. The v0.22.0 updater staged the verified bytes in simulation. |
| **v0.23.1 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50288724095)** | [Single-screen Overview](reports/overview-0231.png), [direct EQ and missing modes](GUIDE.md#listening-presets). | English and Turkish layout and preset tests passed. The v0.23.0 updater staged the published package in simulation. |
| **v0.23.2 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50294901100)** | [Home screen widget](GUIDE.md#home-screen-widget), [centered dial](reports/overview-0232.png) and six verified processing switches. | The v0.23.1 updater staged the published package in simulation. Verify launcher sizing and live readback on the Honor. |
| **v0.23.3 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50310369783)** | [X8 dB display](reports/overview-0233.png), [automatic output profiles and saved speaker settings](android/docs/levels.md). | The v0.23.2 updater staged the verified release in simulation. Compare both displays with the front panel. |
| **v0.24.0 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50317504975)** | [Edit a copy](reports/editor-0240.png), opt-in Live preview, Original and Edited, [review and apply](reports/apply-0240.png), Return to original. | The previous updater staged the downloaded bytes in simulation. Verify the audible transitions and saved selection on the X8. |
| **v0.24.1 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50325280738)** | [Five-step EQ practice](docs/EQ-Tutorial.md), English and Turkish, [16 previews](reports/README.md), interrupted edits and cached update notes. | The remote APK matched the verified build. Check the physical phone and X8 using the [QA list](QA.md#still-needs-the-honor-and-x8). |
| **v0.25.0 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50556580627)** | [Touch EQ](docs/EQ-Tutorial.md), visualizer improvements, connection recovery and the first separate Android package. | [Signed download and public source](reports/Android-v0.25.0.md) verified. Check the manual transition to v0.26.0 on the phone. |
| **v0.26.0 · [Run](https://github.com/talha252/luxsin-x8/actions/runs/50560607786)** | [Audio rack](GUIDE.md#audio-rack), icon controls, continuous dial and checks on launch. | [Signed APK, tagged source and live feed](reports/Android-v0.26.0.md) verified. Check installation and microphone readings on the phone. |

## Firmware · Offline only

| Stage | Evidence needed to move on |
| --- | --- |
| Current baseline | Android embeds the [0.7 recovery simulator](GUIDE.md#offline-firmware-lab). Main has the [0.8 display lab](docs/display-port.md) with 48 simulated layouts. Neither runs on the retail controller. |
| Next · Review 0.9 | Reproduce the separate [power-loss branch tests](https://github.com/talha252/luxsin-x8/blob/47af4b2439dc1fbd979b275d7778254c848841e7/docs/power-loss.md). One failed confirmed start of B must return to eligible A muted. If both fail, request rescue. If both journal copies are corrupt, keep audio locked. |
| Identify hardware | Match [board and controller evidence](docs/hardware.md) to the unit. Verify the DSP revision, memory map, storage geometry and supported volatile loader. Mark unresolved details unknown. |
| Prove recovery | Demonstrate independent output inhibition through reset and controller failure on matching bench hardware. Verify a recovery path independent of the running app. [Recovery requirements](docs/stock-recovery.md) |
| First hardware run | On matching development hardware only, show a build ID from RAM with audio inhibited. Cold restart must restore stock operation and settings. Record the result before considering any persistent change. |

Keep the retail X8 on its reported stock firmware, **1.0.31.0**. Android release approval never covers a firmware image. A simulated fallback cannot establish physical mute or recovery.
