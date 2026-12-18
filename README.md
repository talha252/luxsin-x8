# Luxsin X8 · Monitor 0.16.0 and firmware lab 0.8.0

18 December 2026 · Independent development build · Owner-reported stock firmware **1.0.31.0**

Use **X8 Monitor** on Android to inspect the stock controller. Use **Firmware lab** to exercise our own controller logic offline. Only the unlocked volume controls and **Enable PEQ** can change the X8. Its updater handles Android app releases. The lab has no network bridge, audio driver, flasher or X8 installation image. Leave the retail firmware in place.

## Visualizer and touch dial in 0.16

Tap the gold waves at the top for a [rotatable spectrum, EQ models and dual VU meters](android/docs/visualizer.md). The silent demo works offline. To use your own music, start playback on this phone and choose **Use phone audio → Start**. The player must permit capture. The app processes the signal locally and stops when you leave. These readings describe the phone signal. The X8 and speakers can alter the sound downstream.

On the dashboard the textured rim and mint arc follow your finger. The gold indicator and number reflect the last confirmed volume. Try it in **Explore demo** before unlocking the live control.

## Automatic startup updates in 0.15

Coming from 0.14 or earlier, use **App updates → Check now → Install update** once the new build appears in the [private feed](distribution/android/stable.json). You can also install the signed 0.15.0 APK over your current copy. Keep the app installed to retain your settings and saved work.

Connect the private feed once, leave **Automatic updates** on and choose **Allow installs in Android** if prompted. Every launch then checks the feed on the current connection, including mobile data. The app verifies a newer release and asks Android to install it. Android may still need your approval. When the app is closed, the daily job can download an update on an unmetered connection and hold it for the next launch. [Update setup and release checks](android/docs/updates.md).

## Volume control in 0.14

Choose **Explore demo** to try the knob offline. For a real X8, connect, check the output on **Overview**, then tap **Unlock X8 volume**. Turn the ring, drag the center up or down, or tap **−** or **+**. Each gesture requests one index step and waits for readback. The control relocks after 20 seconds of inactivity or when you leave the dashboard. [How the volume control works](android/docs/transport.md#changing-volume).

The primary screens fit the tested phone windows without page scrolling. Tap the status indicator for USB mode, processing and the latest read. **Activity** separates the check, device properties and recent events. In **EQ presets** and **Compare EQ**, tap **Filter bank** for details and **Response model** to restore the plot. Long details, generated results and enlarged text may still scroll.

## Listening level in 0.13

Open **Soundware → LYD 5 → Listening level**. Select XLR or RCA, enter the X8’s displayed attenuation and check the listening distance. Compare the three sensitivity positions. **Analyze file** averages up to the first 30 seconds of a chosen track locally. **At seat** uses a measured reference for the same passage. The calculation never changes the X8 or plays audio. The [level model](android/docs/levels.md) explains assumptions, optional volume following and the T5 per-ear calculation.

## One-tap PEQ and LYD 5 rear panel in 0.12

**EQ presets → Compare EQ** shows the output and the preset selected on the X8. If the switch is off, check the name and tap **Enable PEQ** once. The app verifies the setting on the device. Changing the local curve, choosing a different reference or browsing presets only changes the preview. Neither the app nor the updater automatically enables PEQ. [How readback works and what bypass means](android/docs/transport.md#enabling-peq).

**Soundware → LYD 5 → Rear panel** shows the five physical switches. Tap one, then choose a position to see its effect. The illustration works offline. The values are examples and the speakers cannot report switch positions over their analog connection.

| Compare EQ with simulated data | Interactive switch guide |
| --- | --- |
| ![Enable the selected preset](reports/peq-enable.png) | ![Dynaudio rear panel](reports/lyd5-rear.png) |

## Display lab 0.8

Open [X8-Display-Lab-v0.8.0.html](X8-Display-Lab-v0.8.0.html) locally in a WebAssembly-capable browser. Select **90° → Start**, wait for **Frame ready**, then choose **Upright**. Select **Step → Inhibit loss** to see a partial frame withheld. The lab uses synthetic signals. It cannot access the X8.

The [display implementation](docs/display-port.md) checks the same 960 × 480 artwork across 48 possible panel layouts. A separate [exterior evidence check](docs/hardware.md#identifying-the-unit-without-moving-it) compares the model and version with any available revision markings. There is no need to open, move, update or reset the unit. The Android APK retains its 0.7 recovery simulator.

## EQ library in 0.11

On upgrade from 0.10, the first launch imports the saved recipe for each model.

- **AI EQ → Save version** adds a named version and optional listening notes. Compare two curves or undo the last library edit.
- **EQ library → A/B** records listening preferences. Switch presets manually on the X8 and mark both as heard before voting. You can resume an unfinished session.
- **Room** imports LYD 5 left and right measurements from REW text or CSV. **Backup** exports the library or previews a restore before replacement.
- **TR / EN** switches the app interface and remembers your choice.

See the [app guide, backup contents and device checks](android/docs/library.md). Screenshots below use example data. The curves, saved votes and names are synthetic.

| Versions | Listening | Room |
| --- | --- | --- |
| ![Version comparison](reports/library.png) | ![Manual listening session](reports/listen.png) | ![Synthetic measurement and prediction](reports/room.png) |

## Soundware and private app updates in 0.10

Open **App updates** and follow the [one-time GitHub setup](android/docs/updates.md). Version 0.15 adds a launch check and automatic installation to the original daily download. The X8 firmware stays unchanged.

Open **Soundware** on the start screen or tap **…** while connected. Switch between models to inspect specifications, connector details and LYD 5 switches. The cards link to each model’s three local profile comparisons in a demo or connected session. Tap **Listening on** in AI EQ to view your selected model. See [sources and next priorities](docs/soundware.md).

| Dynaudio LYD 5 | beyerdynamic T5, third generation | Update setup |
| --- | --- | --- |
| ![LYD 5 reference](reports/lyd5.png) | ![T5 reference](reports/t5.png) | ![Private updates](reports/updates.png) |

## Overview in 0.9

**Explore demo** opens the dashboard with sample data. When connected, the first read shows the X8 volume index, input and output, format, DSP and EQ status. The X8 index cannot establish mute, gain in dB or listening level. After a lost connection, **Last known** marks the retained reading and the preset curve disappears.

Tap **Load curve** to read the preset bank and model the selected preset. The amber curve shows the filters alone. The reported preamp is listed separately. Tap the plot for the full response, choose **Compare EQ** to compare a profile, or open **AI EQ** to draft a change. The app never applies drafts. If a pasted reply targets the other model, switching to that model keeps the reply.

| Overview in demo mode | T5 Vocal compared with Studio contour |
| --- | --- |
| ![Dashboard with a simulated USB signal and headphones](reports/overview.png) | ![Two response curves with a 2400 Hz cursor](reports/compare.png) |

The [offline dashboard checks](tests/ui_dashboard.py) cover three portrait sizes and one landscape size. Verify the input, output and preset name on the physical X8. On Android, check that Back dismisses the connection panel or returns from EQ to Overview. From an AI preview, the first Back returns to the request. Android gesture handling and live X8 responses still need a phone test.

## AI EQ in 0.8

Open **AI EQ** from the welcome screen or the bottom bar. No device connection is needed to design a curve. Choose **T5 · 3rd gen** or **LYD 5** yourself. The monitor cannot identify which model is plugged in.

1. **ChatGPT / MCP** is the default. Describe a change, choose the strength and tap **Copy request**. Review the prompt before sharing. Send it to your assistant, then paste just the reply line into **Paste reply → Preview curve**. The assistant can select goals directly, or use the [MCP server](mcp/README.md). This APK has no AI service account, credentials or automatic upload.
2. **Try example** supplies the vocal clarity example without contacting an assistant. On the T5, Standard should produce three peaks and a −5 dB preamp. On LYD 5, expect two peaks and −2 dB. For automatic interpretation on the phone, choose **On device** and type “Daha net vokal, daha az bas”. The [local classifier](docs/intent-model.md) recognizes ten tonal goals in short English and Turkish requests.
3. **Compare with X8** adds the draft to the local profile selector and opens the existing comparison against the X8. An X8 read or demo is required for comparison. The graph omits the preamp by default. Select **With preamp** in comparison to include digital trims.
4. **Save version** adds an entry to the selected model’s library. **Load saved** restores the most recent one. **Copy EQ** copies the manual preamp and ten Batch Edit lines. The export describes a standalone preset, so use a new blank slot if transferring it with Luxsin’s own editor. Device writes remain outside the app.

| Request on the phone | T5 example preview |
| --- | --- |
| ![Request and import screen](reports/ai-request.png) | ![Three-band preview](reports/ai-preview.png) |

### Assistant setup and limits

The [MCP guide](mcp/README.md) covers local stdio clients. The [ChatGPT setup guide](mcp/REMOTE.md) covers Streamable HTTP and a private tunnel. Both transports use the same [filter designer](android/assets/designer.js). Running either server requires a separate host. A direct ChatGPT connection requires setup on the web. The phone can exchange plain text immediately. This project has no integration with Luxsin’s cloud AI.

A reply selects up to four tonal goals. The app rejects unknown goals, opposing pairs and mismatched devices. Numeric gains, commands and arbitrary URLs are outside the recipe format. The selected goals map to broad preference filters. The T5 and LYD 5 vocal settings reuse the existing project profiles. The 48 kHz margin is a modeled steady-state value with manual preamp. It cannot predict room response, intersample peaks, hardware behavior or listening level. The [test report](reports/ai-tests.txt) covers 1,302 distinct device, intensity and goal combinations at four rates, plus invalid inputs.

## Connection and startup tools from 0.7

- **Activity → Run check** reads status, the change counter and presets in sequence. **Copy report** puts the result on the Android clipboard. If the initial status read fails, the same copy button appears below the connection error. The app never sends a report. It omits the IP, preset names, settings, playback metadata and raw replies.
- A network failure during a preset read now marks the dashboard stale. The app checks status again and retries presets once if that view is still open. Leaving the foreground cancels outstanding reads.
- **Lab → Startup → Run rehearsal** runs [six simulated cold start checks](docs/startup-rehearsal.md) in separate memory. It exercises the first-failure rollback policy and verifies the clock display across a minute boundary. Try either additional fault to see where the diagnostic stops.

These are software test results. Android installation, the stock 1.0.31.0 response format on the owner's unit and native X8 startup still need physical verification.

| Android check with simulated replies | Isolated firmware simulation |
| --- | --- |
| ![Successful connection check with a simulated device](reports/connection-preview.png) | ![Six simulated startup checks](reports/startup-preview.png) |

## EQ and display tools

- **EQ presets → Compare EQ** overlays any of six [local profiles](profiles/README.md) on a reported X8 preset. Follow the device selection or pin an individual slot. A changed or replaced pin must be selected again. If the device goes offline the reference curve and difference disappear.
- **Filters only** compares tonal balance. **With preamp** includes both digital trims. The number under the cursor is local gain minus reference gain in dB. Positive means the local model adds more gain at that frequency. Tapping a frequency button moves the cursor to a filter center. No selection in this view is sent to the X8.
- **Lab → Scenarios → Double failure → Run RAM test** starts the [offline rescue diagnostic](docs/ram-rescue.md). The renderer runs in simulated RAM with audio blocked and both failed builds still excluded. The simulator checks synthetic proof of output inhibition. The physical circuit remains unknown.

## First session on the phone

1. Install the separately supplied test-signed **X8-Monitor-v0.16.0.apk** on your phone. Its [package verification](reports/apk.txt) and [release hashes](reports/SHA256SUMS) are included. Use a current Android System WebView.
2. For a dry run choose **Explore demo → EQ presets → Overlapping peaks**. The demo uses fictional readings. Type **1117** in the Hz box. At the demo rate of 96 kHz the preview should show **+3.00 dB**, with the dashed reference at **−2.77 dB**. Tap the status indicator to exit the demo.
3. To check your device, put the phone on the same trusted local network as the X8. Confirm the displayed IP under **About → Mobile Control**. A new installation starts with an empty field. An upgrade retains the last saved address. Tap **Connect**. No connection starts on launch.
4. Open **Activity → Run check**. Keep the X8 idle until the report appears. If it shows **Review**, use **Copy report** to share the short error codes. The report stays fixed until another check, a new connection or a disconnect.
5. Compare the input, output group and format with the front panel. Open **EQ presets**. Check the selected name against Luxsin’s interface. Preview a different preset, then check that the selection on the X8 is unchanged. There is no need to change sources, play sound or adjust the volume.
6. Select **EQ presets → Compare EQ**. Choose **T5 Vocal** or **LYD5 Vocal**, then choose a reference. To check the calculations without hardware, compare T5 Vocal against Flat reference in the demo. At 2400 Hz expect +3.36 dB with Filters only and −1.64 dB with the preamp.
7. Tap **Lab** to suspend monitoring. Android Back returns to the dashboard. **Firmware lab** is also accessible before connecting.

The owner’s browser showed **199** at the counter endpoint. This is one sample of a state-change counter. It can change or reset. It says nothing about the level, number of presets, device identity or firmware version. The app still requires a valid model and numeric version from a separate status response. The 0.12 change has passed [offline tests](reports/monitor-test.txt). The new action still needs confirmation on the physical X8.

## Interpreting the EQ view

![Local T5 Vocal overlaid on a demo reference](reports/eq-preview.png)

Gold follows the preview. The dashed mint curve represents the reference. A demo reference always uses sample data. Both curves share the same scale and sample rate. Drag horizontally or enter an integer frequency to evaluate the filter cascade directly. A marker reaches the plot boundary when the magnitude falls outside the displayed scale. The response is floored at −160 dB.

The plot sums the modeled magnitude of each filter in decibels and adds each reported preamp once when preamps are included. The calculation uses 513 logarithmic anchor points, in-range filter centers and a refined estimate of the strongest sampled peak. The [filter implementation](android/assets/eq.js) supports the 11 documented enum values. It uses Q-based shelves, unity-peak band-pass and bilinear first-order filters. All-pass changes phase only. Bypass has unity magnitude. The [Audio EQ Cookbook](https://www.w3.org/TR/audio-eq-cookbook/) describes the reference filter equations.

The readout estimates a digital response. Automatic gain compensation, channel-specific behavior, phase, intersample peaks, analog gain and the headphone or room response are outside the model. A positive peak flags potential clipping of a full-scale signal. A negative one cannot establish listening safety. Missing rate information, DSD or PCM above 192 kHz gives a labeled 48 kHz reference. A preset may be selected while EQ processing is off.

## Connection behavior and diagnostics

| Observation | Meaning and next check |
| --- | --- |
| Live | A filtered status snapshot passed validation. The volume field is a raw index. Physical mute and jack identity remain unknown. |
| Stale | The previous data is retained for reference. Check the device IP, Wi-Fi, VPN routing and network isolation. Tap the status indicator to retry. |
| Status works but no EQ | Reopen the EQ tab or use refresh. Preset schema support must be checked separately. A rejected entry keeps its original index. The viewer hides the curve if the result cannot be modeled. |
| X8 unreachable or unexpected format | Record the short UI error, firmware and whether the counter still opens. Avoid sharing raw configuration responses, MAC addresses or network captures. |
| No X8 available | The demo, packaged lab and standalone HTML run offline. |

The [native transport](android/docs/transport.md) restricts the X8 client to three fixed reads and one explicit PEQ enable action. The dashboard polls the counter about once per second in the foreground, refreshes the full state after a change or 30 seconds, and reads presets while the EQ view is open, after **Load curve** on Overview, or during a requested connection check. Failed reads invalidate pending work. The dashboard remembers the local IP separately from the private EQ library. The simulator separately saves its synthetic journal when local storage works. Plain HTTP provides no device authentication. Keep the X8 on a trusted LAN.

## Offline firmware lab

Open [X8-Firmware-Lab-v0.7.0.html](X8-Firmware-Lab-v0.7.0.html) in a modern browser with WebAssembly enabled or use the Android lab. The C module is embedded. The layout reflects a 960 × 480 display target. Time advances on events. All feedback, identities, faults, level values and limits are synthetic. No sound is generated.

![The RAM display passes while both applications stay excluded](reports/bench-preview.png)

| Exercise | Expected result |
| --- | --- |
| Scenarios → B fails once | B passes its trial and fails during confirmed startup. The next reset excludes B and returns to A muted. |
| Scenarios → Double failure | A also fails. Both builds stay excluded. The supervisor selects rescue and blocks audio. |
| Scenarios → Verified path | Verified feedback still requires a separate simulated unmute. Changing format or editing a level cancels the earlier permission. |
| Power cut → plus → Before commit → Cut power and restart | Step 290 restores the old profile. The level returns to its previous value, muted. |
| Power cut → plus → After commit → Cut power and restart | Step 291 restores the new profile even when the acknowledgment was lost. The level moves by 0.5 dB, muted. |
| Startup → Run rehearsal | Six checks pass without changing the interactive bench. Loss of inhibit stops at check 4. Corrupting both journal copies stops at check 6. |
| Startup → trial controls | A trial cannot save a profile. A reset while startup is pending counts as an interruption. |

Scenario presets run in a sandbox. Return to the saved bench to leave it. **New bench** requires two taps and discards the local simulation only. The browser can restrict file storage. A **Session only** indicator means settings may disappear on reload. If another tab writes a new journal, reload before proceeding.

The [journal](docs/persistence.md) uses two 145-byte logical pages with checksums and a final commit marker. It stores image history, the selected output, six levels and six ceilings. The other volatile state, such as an unmute permission, never comes from this journal. The [startup supervisor](docs/recovery.md) and [audio guard](docs/audio-guard.md) run in C. Browser storage models the result of an injected failure. It cannot establish atomic writes, erase behavior, independent output inhibition or boot recovery on the retail unit.

## Reproduce the checks

Start in the extracted project root. The HTML and reports are prebuilt. Build tools, firmware downloads, test signing secrets and compiled Android intermediates are excluded.

| Target or file | Purpose |
| --- | --- |
| `make check` | Run the C, Python, Node, WebAssembly, profile, AI model and MCP tests. The HTTP tests use temporary loopback listeners. No Android SDK is needed. |
| `make test` | Run eleven native C binaries and the Python test suite. Use Make, C11 and Python 3.9 or newer. |
| `make arm` | Run nine policy and integration test entries plus twelve display timestamps on generic ARM926EJ-S under Unicorn. Use Zig 0.14.1, Unicorn 2.1.4 and pyelftools 0.32. |
| `make display` | Rebuild the standalone display lab with Zig 0.14.1 and Python. Run `python3 -B tests/ui_display.py` with Playwright and Chromium to check the packaged page. |
| `make simulator` | Compile the same C policies to a freestanding WebAssembly module. Generate the HTML in build and update the Android asset. |
| `node tests/check_bench.mjs X8-Firmware-Lab-v0.7.0.html` | Check the embedded module, all save boundaries on six routes, failed-image exclusion and single-bit corruptions. Use Node 20 or newer. |
| `node tests/check_eq.mjs` and `node tests/check_monitor.mjs` | Check the curve math, frequency probe, retry timing, snapshot consistency and lifecycle using synthetic fixtures. |
| `tests/ui_monitor.py`, `tests/ui_dashboard.py`, `tests/ui_soundware.py`, `tests/ui_library.py`, `tests/ui_locale.py` and `tests/ui_bench.py` | Run with Python Playwright. All accept `--chromium` and `--shots`. The browser runs offline. |
| [Android build](android/BUILD.md) and [transport tests](android/docs/transport.md) | Rebuild and verify the APK and run the Java fixtures. A locally generated signing key differs from the supplied test key. |
| `make console` and `make sample` | Rebuild the older [0.4 console fixture](X8-Recovery-Lab.html) and the RGB565 display diagnostic. |

The earlier stock comparison tools accept only the documented fingerprints. The [official downloads](https://luxsinaudio.com/pages/download-for-x8/) share a filename. For optional offline verification, provide separate local files as OLD and NEW to the compare and profile Make targets. The profile check requires libucl1. No vendor code or packages are bundled.

## Evidence and next milestones

- [Display lab tests](reports/display-test.txt) · [Memory and frame contract](docs/display-port.md)
- [Native reports](reports/host-tests.txt) · [Sanitizers](reports/sanitizers.txt) · [ARM emulation](reports/arm-test.txt) · [Browser and WebAssembly](reports/browser-tests.txt) · [Monitor and EQ](reports/monitor-test.txt)
- [Development roadmap](docs/Luxsin-X8-Development-Plan.md) · [Hardware evidence](docs/hardware.md) · [Board analysis](docs/board.md) · [Hardware map](reports/Luxsin-X8-Hardware-Map.json) · [Regression matrix](docs/regressions.md)
- [Stock recovery](docs/stock-recovery.md) · [Package inventory](reports/stock.json) · [Application fingerprints](reports/profile.json) · [Detection model](docs/detection.md)
- [Draft questions for Luxsin](docs/luxsin-request.md) and [ITE](docs/ite-request.md) remain unsent.

Device validation is pending for the live EQ comparison on 1.0.31.0. The first hardware milestone is a supported RAM-only display trial on matching development hardware with independently verified output inhibition and recovery. Board revision, processor variant, flash geometry, calibration boundaries, the physical mute circuit and a dependable recovery path remain unresolved. The simulator makes no changes to the factory bootloader, DSP or storage.
