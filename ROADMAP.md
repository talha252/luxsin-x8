# X8 roadmap

[Project home](README.md) · [Release history](CHANGELOG.md) · [Live Android feed](distribution/android/stable.json) · [Engineering design](docs/Luxsin-X8-Development-Plan.md)

Updated 18 December 2026. Android and firmware have separate version numbers and release decisions.

## Android · X8 Monitor

The private feed includes the dB dial and automatic LYD 5 and T5 profiles. The next Android priority is [editing and applying EQ](#v024--edit-and-apply-eq). Keep the current Overview layout, volume controls and widget. Room calibration follows the EQ work.

| Release | What it covers | How to check it |
| --- | --- | --- |
| **v0.19.0 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50261620552)** | [Dial and audio timing](GUIDE.md#dial-timing), processing status, [Speech, Stadium and Music](GUIDE.md#listening-modes), guided setup and Undo. | The v0.18.1 updater recognized the signed [feed](distribution/android/stable.json) in a simulated launch. Check installation and response on the Honor and X8 below. |
| **v0.20.0 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50265824422)** | [Reviewed input, DSP and lighting changes](GUIDE.md#x8-controls), Bluetooth status, [local EQ suggestions](android/docs/ai-recommendations.md) and [measured LYD 5 reference](android/docs/levels.md#link-a-measured-lyd-5-level). | The v0.19.0 updater staged the published bytes in a simulated launch. On-device checks are below. |
| **v0.21.0 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50270383136)** | [Temporary EQ previews, curve editing and A/B preferences](GUIDE.md#live-eq), plus [preset management and recovery](GUIDE.md#manage-x8-presets). | The previous updater staged the verified package in simulation. Physical listening and preset persistence are pending. |
| **v0.22.0 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50273109070)** | [Saved X8, automatic reconnection and local discovery](GUIDE.md#remember-your-x8). | The v0.21.0 updater staged the published package in simulation. Verify the saved unit and local discovery on the Honor. |
| **v0.23.0 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50277146327)** | [Overview Processing, expanded Controls](GUIDE.md#x8-controls) and [Device tools](GUIDE.md#device-tools). | [API coverage](android/docs/api-coverage.md) checks all 50 setting names and 57 common fields. The v0.22.0 updater staged the verified bytes in simulation. |
| **v0.23.1 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50288724095)** | [Single-screen Overview](reports/overview-0231.png), [direct EQ and missing modes](GUIDE.md#listening-presets). | English and Turkish layout and preset tests passed. The v0.23.0 updater staged the published package in simulation. |
| **v0.23.2 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50294901100)** | [Home screen widget](GUIDE.md#home-screen-widget), [centered dial](reports/overview-0232.png) and six verified processing switches. | The v0.23.1 updater staged the published package in simulation. Verify launcher sizing and live readback on the Honor. |
| **v0.23.3 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50310369783)** | [X8 dB display](reports/overview-0233.png), [automatic output profiles and saved speaker settings](android/docs/levels.md). | The v0.23.2 updater staged the verified release in simulation. Compare both displays with the front panel. |

### Check v0.23.3 on the Honor

1. Confirm the version in **App updates** and connect. Load the EQ curve. Check that the dial, icons and shortcuts fit without scrolling in both orientations. Tap **…** for the full Processing card.
2. Add **X8 · Volume dial** at 4 × 4. Refresh, compare the input and output with the X8, then tap the dial to open Overview. Verify that opening Overview leaves the level unchanged. Tap **Lock volume** in Overview and check for **Locked** on the widget.
3. With playback paused, check one processing switch against the X8, then restore the original state. Check a change from the X8 front panel. The first tap on an outdated widget should refresh the reading.
4. Compare the dB values at the current volume. With variable XLR, check the distance and rear switches in **Listening level**. When using headphones, confirm the refreshed display shows **T5** and the reported gain. The profile should follow the X8 without making changes.
5. Optionally [save a seat reading](android/docs/levels.md#link-a-measured-lyd-5-level) and reopen Overview using the same passage and settings. Check the source in **Units**. The widget continues to use the speaker model.

### Check direct EQ

1. Note the current preset and output on the X8.
2. At a low listening level, open **AI EQ** and choose a listening preset for the connected output. Tap **Apply on X8**, check the two names and confirm. Compare the reported selection with the X8.
3. Reopen the same curve. A matching preset should be reused. After a strength change, confirm the original preset remains available. If PEQ is off, decide separately whether to enable it.

### v0.24 · Edit and apply EQ

**Proposed workflow** · From Overview, change one band on the selected X8 preset, hear the difference, and keep or discard the change without leaving the editor.

In v0.23.3, tapping the curve opens the preset browser. **Edit B** edits the comparison candidate, which excludes the selected preset by default. Editing the original requires going through **Live A/B → Presets → current row → Edit a copy**. An AI draft already has a direct, verified apply path. Use that same path for hand edits.

#### 1. Start from the right preset

- Tap the curve to edit a copy of the X8 selection. Read the bank automatically if needed. Tap the preset name to switch or browse. Opening either view sends no audio commands.
- Show the current output, selected X8 preset, processing state and draft name together. Distinguish a selected preset with PEQ off from one that can process the current signal.
- Give saved X8 presets, phone designs and AI drafts the same editor and **Apply on X8** action. Keep advanced management, backup and listening history available separately.

#### 2. Change and listen

- Overlay **Original** and **Edited** on the same graph. Use the reported sample rate and one consistent preamp convention. Label a fallback reference rate. Show changed bands, preamp and remaining headroom.
- Drag a point for frequency and gain. Tap it for exact frequency, gain and Q. Add per-band bypass, undo, redo and reset. Keep the listening controls and Apply visible while editing.
- Preserve every untouched filter. Cover shelves and automatic preamp explicitly. If a preset cannot round-trip through the X8, explain which setting prevents editing and leave the source intact.
- Keep **Original** and **Edited** listening controls on the editor. Distinguish a phone-only draft, a temporary preview sent to the X8 and a verified saved selection. The X8 cannot confirm which temporary curve is audible.

#### 3. Apply or go back

- **Apply on X8** opens one review showing the output, current preset, destination, changed bands and preamp. Resolve any temporary preview from here. Recheck the device, route and bank before committing.
- Reuse an exact match. Otherwise back up the bank, create a uniquely named preset, select it if necessary and verify the resulting curve, original rows and selection. Never overwrite an existing preset. A full bank still allows selection of a matching preset.
- If PEQ is off, offer **Enable PEQ** separately. Explain bypass, unknown processing and unsupported formats. Keep input, output, hardware volume and gain unchanged.
- **Return to original** restores the original selection after checking its identity. On a disconnect or external change, preserve the local draft, discard pending commands and require a fresh review. Never retry a write automatically.

#### Acceptance checks

1. Open the selected preset from Overview while another preset was last browsed. Confirm that the copied settings match the X8 selection. Compare a single band edit against the original and discard it without changing the bank.
2. Apply the same curve twice. The second application must create no duplicate. Repeat with a full bank, identical names but different curves, PEQ off, an unsupported filter and a lost confirmation after creation.
3. Switch from LYD 5 to T5 mid-edit. No draft or pending audition may be sent to the other output. Recover after reconnection without an automatic write.
4. Test English and Turkish, small screens, landscape and the on-screen keyboard. Keep Overview on one screen. Check actual preview, restore and saved selection on the X8 separately from simulated tests.
5. For release, replay the v0.23.3 updater against the next signed APK and verify the downloaded bytes.

### Later · LYD 5 calibration

After the EQ workflow is reliable, guide the user through measuring the speakers at the listening position, identifying repeatable bass peaks, comparing a proposed correction with the current sound and measuring the result.

#### What we can reuse

- [Room](android/docs/library.md) imports a left/right pair of REW text or CSV frequency responses and plots a prediction. [Listening level](GUIDE.md#dial-units) can use a meter reading at the seat. A single level reading cannot supply a frequency response.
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
| Private update | Replay the last stable updater against the calibration release and verify the downloaded bytes |

Prioritize the measurement-to-verification workflow. If the release needs to be smaller, defer blind matching, broader configuration restore and preference-based suggestions until the core loop is verified.

### Controls and processing checks

1. Verify the installed version under **App updates** and connect. Compare **Overview → Details** with **Activity → Audio**. The same readings should appear in both views. Unpin the VU meter if it occupies the space.
2. With Bluetooth active, check **Controls → Input** and request the current track. Leave the view and confirm the track is hidden on return. Try the brightness change below before editing audio.
3. Check **Activity → Device → Tools → Check identity**. The standard connection check remains read-only.
4. Try **Advanced** first in demo. On a real connection, cancel at the confirmation screen and verify that the output is unchanged. Do not use fixed output or power off as a connectivity test.
5. If using a usual volume marker, check that it persists after reopening the app in Turkish. The offline suite passed on rerun after one mismatch during a simulated reload.

### Check v0.22.0 on the Honor

1. On the same LAN as the X8, confirm the prefilled address against **About → Mobile Control** and tap **Connect**. If empty, try **Find X8** and choose the correct address. Paste it manually if necessary.
2. Tap the connection status and disconnect. Verify the saved address and look for **Reconnect on launch**. If the option is missing, the X8 may have omitted its device ID. The address is still saved.
3. Close X8 Monitor and launch it again. Confirm it shows the same unit and output. No volume, input or EQ command is necessary.
4. Check **Find X8** after disconnecting. If the device is absent, record the firmware version, Wi-Fi or Ethernet and whether a VPN was active. Avoid sharing MACs or raw responses. Compare the saved address after the router next assigns a new one.

### Check v0.21.0 on the Honor

1. Reopen X8 Monitor. Confirm installed version **0.21.0** in **… → App updates**. Keep the existing app installed.
2. At a low listening level, play a familiar PCM passage. Confirm headphones or variable XLR, DSP and PEQ. Open **EQ presets → Live A/B → Presets → Back up**. Check that **View backup** contains the selected preset.
3. Choose **New · Flat** for B, then try a small cut under **Edit B**. Tap **Hear edit**, **Use as B**, then **Hear A**. Listen for the return to the original and check that the saved list and volume remain unchanged. Repeat with a matching AI draft.
4. Use **Save B as new** with a distinct name. Verify the extra row and the untouched original in Luxsin. Check again after the X8 saves its settings. Confirm which preset the X8 selected. If verification fails, check the list before sending another command.
5. Repeat on the other output. Check each output’s phone backup and try **Recover as new** with a test copy. After an interruption, check the selected name and restore A explicitly.

### Controls regression check

1. Confirm the app is current and connected to the expected X8.
2. With the X8 connected, try **Overview → Controls → Display → Screen brightness**. Choose a different brightness and tap **Apply**. Compare the display with the verified reading. Try **Undo → Apply** before changing anything else.
3. Tap the input name. Choose a different source and confirm that both names are shown. **Cancel** should leave the source unchanged. If you want to switch, first check the target playback level, then review it again and tap **Apply**.
4. Check the tone, loudness and width readings against Luxsin. Crossfeed edits require headphones. Compare an AI EQ draft with the current selection and verify that previewing does not change it.
5. For the LYD 5, link the X8 scale and use a meter reading at your seat with a repeatable passage. Check sensitivity and distance first. Confirm a setup change clears the reference.

### Dial and modes regression check

1. With XLR selected and passthrough off, choose **Load curve**. Make two movements toward quieter volume without lifting between them. Compare the X8 display with the dial. Lift and check that new steps stop. **Activity → Audio** shows what took time.
2. At a comfortable low level, try **Overview → Modes**. Use **Apply on X8** for missing presets. For an existing match, try **Switch** and check the selected slot on the X8. Try **Undo** before changing anything else. Selection leaves the PEQ switch as it was.

**Release rule** · Publish each signed Android release automatically to private GitHub after validation. The owner has authorized future releases without a separate approval request. Verify the live feed with the previous reader and record publication in the [release history](CHANGELOG.md). Track on-phone installation separately. [Update procedure](android/docs/updates.md#approved-builds)

## Firmware · Offline only

| Stage | Evidence needed to move on |
| --- | --- |
| Current baseline | Android embeds the [0.7 recovery simulator](GUIDE.md#offline-firmware-lab). Main has the [0.8 display lab](docs/display-port.md) with 48 simulated layouts. Neither runs on the retail controller. |
| Next · Review 0.9 | Replay the [power-loss branch tests](https://github.com/talha252/luxsin-x8/blob/47af4b2439dc1fbd979b275d7778254c848841e7/docs/power-loss.md). One failed confirmed start of B must return to eligible A muted. If both fail, request rescue. If both journal copies are corrupt, keep audio locked. |
| Identify hardware | Match [board and controller evidence](docs/hardware.md) to the unit. Verify the DSP revision, memory map, storage geometry and supported volatile loader. Mark unresolved details unknown. |
| Prove recovery | Demonstrate independent output inhibition through reset and controller failure on matching bench hardware. Verify a recovery path independent of the running app. [Recovery requirements](docs/stock-recovery.md) |
| First hardware run | On matching development hardware only, show a build ID from RAM with audio inhibited. Cold restart must restore stock operation and settings. Record the result before considering any persistent change. |

Keep stock **1.0.31.0** on the owner's X8. Android release approval never covers a firmware image. A simulated fallback cannot establish physical mute or recovery.
