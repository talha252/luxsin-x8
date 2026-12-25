# Luxsin X8

[User guide](GUIDE.md) · [EQ tutorial](docs/EQ-Tutorial.md) · [Move your EQ library](android/docs/MIGRATION.md) · [Release history](CHANGELOG.md)

**X8 Monitor** controls a stock Luxsin X8 from an Android phone on the same trusted network. It also includes a silent demo and a separate offline firmware lab. Installing a phone update leaves X8 firmware alone.

| Version | Where it stands |
| --- | --- |
| [v0.28.0 · 2800](https://github.com/talha252/luxsin-x8/releases/tag/v0.28.0) | [AI EQ Assistant](GUIDE.md#suggest-changes-to-the-current-curve), optional [ChatGPT handoff](mcp/README.md), Live EQ timing and two fixes for history and blind tests. [Release notes](android/releases/v0.28.0.md) · [Verified download and feed](reports/Android-v0.28.0.md) |
| [v0.27.0 · 2700](https://github.com/talha252/luxsin-x8/releases/tag/v0.27.0) | [EQ Studio](GUIDE.md#edit-and-apply-eq) combines presets, precision controls, local AI, draft recovery and blind listening. [Release notes](android/releases/v0.27.0.md) · [Checks](QA.md) |
| [v0.26.0 · 2600](https://github.com/talha252/luxsin-x8/releases/tag/v0.26.0) | [Audio rack](reports/rack-26.png), [icon controls](reports/controls-26.png), continuous volume gestures and [checks on launch](android/docs/updates.md). [Release notes](android/releases/v0.26.0.md) |
| v0.25.0 · 2500 | [Published on GitHub](https://github.com/talha252/luxsin-x8/releases/tag/v0.25.0). Updates are manual. Preview the [simpler preset screen](reports/eq-home-25.png), [one-finger editor](reports/eq-editor-25.png) and [connection recovery](GUIDE.md#remember-your-x8). |
| v0.24.1 · 2401 | [Verified on the original feed](https://github.com/talha252/luxsin-x8/actions/runs/50325280738). Includes the [offline EQ lesson](docs/EQ-Tutorial.md). |
| Installed on your phone | Check **App updates** on the device. [See the release history](CHANGELOG.md) for previous builds. |

## Moving to the separate Android app

**Keep the original installation.** Both apps use the name X8 Monitor. The newer app uses `com.talha252.x8monitor`. Look for **Check on launch** in v0.26.0 and later or **Manual updates** in v0.25.0. It can run alongside the original `com.lab.x8`. Each has its own library, device pairing and settings. [Move your EQ library](android/docs/MIGRATION.md) explains how to copy recipes and votes and which backups stay in the original app.

[Android checks](https://github.com/talha252/luxsin-x8/actions/workflows/x8-build.yml) run on pushes and pull requests. [Signing](android/BUILD.md#manual-release-build) requires a manual release run on main and owner approval. A signed build stays encrypted unless the owner explicitly requests a [public GitHub Release](android/BUILD.md#optional-public-release). Neither option changes the original feed.

## Try EQ Studio

Open [**EQ Studio → Presets**](reports/presets-27.png) and tap [**Edit**](reports/studio-27.png) to work on a copy. The curve on **Overview** also opens the editor. For silent practice, follow the [illustrated EQ lesson](docs/EQ-Tutorial.md).

- Use one finger to edit and two to zoom or pan. Tap [**Look**](reports/look-27.png) on the [graph](reports/graph-27.png) to choose a theme or show individual bands.
- Choose a peak and make a small cut. Tap [**Band**](reports/band-27.png) to hear the difference with and without it.
- Try “Clearer vocals and less bass” in the editor’s [**AI EQ Assistant**](reports/assistant-28.png). [Review each change](reports/review-28.png) against your existing curve, keep the bands you want and undo the group in one step. The assistant works offline. You can also [copy a request to ChatGPT](reports/chatgpt-28.png).
- After a Live edit, open **Activity → Audio → Live EQ** to see [control timings](reports/timing-28.png). The preview uses synthetic data.
- Keep a named snapshot in [**History**](reports/history-27.png). Try [Blind A/B](reports/blind-27.png) to compare the original and edited curves before deciding whether to save a preset on the X8.

## Measure the room

Use the mint rack icon in the top bar. The [audio rack](android/docs/visualizer.md#audio-rack) opens in a silent demo. Tap **Start mic** to measure through the built-in microphone. Watch LUFS, RMS, sample and estimated true peaks, then switch between [30-second history](reports/rack-26.png) and [spectrum](reports/spectrum-26.png). Tap **dB(A)** with a reference SPL meter beside the phone for a session-only room estimate. The phone discards audio after analysis.

## Learn EQ without connecting

Read the [EQ tutorial](docs/EQ-Tutorial.md) now, or use **Explore demo → Overview → Edit EQ** to try the editor silently. A demo edit cannot reach your X8.

Open **EQ tutorial** (**EQ rehberi**) in English or Turkish from the welcome screen, **… → Soundware** or the book icon in the EQ editor. Practice needs no X8, audio source or internet connection. Opening the tutorial from the editor turns **Live** off and keeps the draft. [How to practice](GUIDE.md#eq-tutorial)

## Update X8 Monitor

Finish any temporary EQ audition and check the saved selection before updating. Upgrade v0.25.0 in place once via [v0.26.0 on GitHub](https://github.com/talha252/luxsin-x8/releases/tag/v0.26.0). From v0.26.0 the app checks for updates when you open it. It needs no GitHub token. You can disable **Check on launch** or use **Check now**. Review verified downloads and confirm installation in Android. The [original feed](distribution/android/stable.json) stays at v0.24.1. **Check now** in the original app checks that feed only. See [update help](GUIDE.md#app-updates) for the differences.

## Edit the EQ on your X8

On **Overview**, tap the curve or **Edit EQ** to copy the selected X8 preset. To edit another preset, open **EQ Studio → Presets → Change preset**, preview a row and tap **Edit EQ**. Browsing leaves playback unchanged.

Tap a band number. Drag its point or swipe in empty graph space to keep the point visible. Up or down changes gain. Left or right changes frequency. Lift your finger to switch axes. Tap **Frequency**, **Gain** or **Q**. Each ruler mark changes the selected value by 1 Hz, 0.1 dB or 0.01 Q. **More** opens exact values, filter type and preamp. **Done** inside that panel keeps your changes in the draft.

**Live** starts off. Start at a low listening level. Tap **B Edited** and **A Original** to compare on a supported output. With **Live** on, a valid graph edit previews when you lift your finger. After typing a value, tap **B Edited** to hear it.

Tap **Apply on X8** to review the change. Confirm **Select on X8** to reuse a matching preset or **Create & apply** to create and select a new one. The app checks the saved selection and leaves the original preset intact. If a preview is active, starting a review first sends the saved curve again. [Restore a preview or return to the original](GUIDE.md#keep-the-change-or-return).

[Editor walkthrough](GUIDE.md#edit-and-apply-eq) · [Studio previews](reports/README.md) · [Apply review](reports/apply-0240.png)

## Read the dial

With [X8 dB](GUIDE.md#dial-units), the large number follows the X8 display. **−32 dB** corresponds to the old **68%** setting. The [Overview and widget](GUIDE.md#home-screen-widget) follow the reported output. The widget opens the full dial in the app for adjustments. Variable XLR shows the LYD 5 speaker estimate when available. Headphones show the T5 profile and the X8 gain setting. Switching profiles leaves playback settings unchanged.

## Find a feature

| I want to | Start here |
| --- | --- |
| Measure loudness with the phone | [Audio rack → Start mic](android/docs/visualizer.md#audio-rack) |
| Open the dial or switch effects from the Android home screen | [Widgets → X8 · Volume dial](GUIDE.md#home-screen-widget) |
| Switch PEQ, tone or effects with one tap | [Overview → Processing icons](GUIDE.md#x8-controls) |
| See the exact gains, threshold and balance | [Overview → … in the processing row](GUIDE.md#x8-controls) |
| Review routing, gain or fixed output | [Controls → Advanced](GUIDE.md#x8-controls) |
| Check the unit, download a known file or test the counter | [Activity → Device → Tools](GUIDE.md#device-tools) |
| Check the 50 settings and 57 common status fields in the reference | [Luxsin API coverage and device limits](android/docs/api-coverage.md) |
| Remember my X8 or follow a new IP | [Find X8 and reconnect](GUIDE.md#remember-your-x8) |
| Fine-tune an AI draft or saved phone version | [EQ Studio → Edit](GUIDE.md#edit-and-apply-eq) |
| Compare presets and record a listening preference | [EQ Studio → Presets → Live A/B](GUIDE.md#live-eq) |
| Save a new copy, organize presets or recover a backup | [Live A/B → Presets](GUIDE.md#manage-x8-presets) |
| Review an input switch or check Bluetooth | [Overview → Controls → Input](GUIDE.md#x8-controls) |
| Adjust tone, loudness, width, crossfeed or lighting | [Overview → Controls](GUIDE.md#x8-controls) |
| Compare a draft with the X8 and prior A/B choices | [AI EQ recommendations](android/docs/ai-recommendations.md) |
| Link the LYD 5 estimate to a measured seat level | [Listening level → At seat](android/docs/levels.md#link-a-measured-lyd-5-level) |
| Pick a built-in X8 sound style with one tap | [Overview → Presets](GUIDE.md#sound-presets) |
| Switch Speech, Stadium or Music on the X8 | [Overview → Presets → Speech · Stadium · Music](GUIDE.md#listening-modes) |
| Check dial response time and processing | [Activity → Audio](GUIDE.md#dial-timing) |
| Use the volume dial while the phone is locked | [Live → Lock screen dial → Open dial](GUIDE.md#lock-screen-dial) |
| Apply a draft or a missing mode directly | [AI EQ → Apply on X8](GUIDE.md#listening-presets) |
| Keep stereo meters beside the volume controls | [Visuals → Overview](android/docs/visualizer.md#meters-on-overview) |
| Preview Speech, Stadium or Music | [AI EQ → Listening presets](profiles/Listening.md) |
| Check signal, route and processing | [Overview](GUIDE.md#overview) |
| Try the continuous dial offline | [Explore demo → Volume](GUIDE.md#volume) |
| Mark my usual volume | [Overview → Units → Mark usual](GUIDE.md#dial-units) |
| Choose a playback meter style | [Visualizer → Look](android/docs/visualizer.md#themes-and-settings) |
| See the 3D spectrum and stereo meters | [Gold waves → Use phone audio](android/docs/visualizer.md) |
| Compare T5 and LYD 5 profiles | [EQ Studio → Presets → Compare EQ](GUIDE.md#comparing-presets) |
| Design an EQ curve on the phone | [EQ Studio → AI EQ → Local model](GUIDE.md#custom-requests) · [Optional MCP tools](mcp/README.md) |
| Set LYD 5 sensitivity and distance or estimate T5 level per ear | [Overview → Listening level](GUIDE.md#listening-level) |
| Test a failed boot offline | [Lab → Scenarios](GUIDE.md#offline-firmware-lab) |

The app checks the X8 before each setting change and verifies the resulting value when the firmware reports it. The X8 can confirm the saved selection. It cannot report which temporary curve you hear. **AI EQ → Save on phone** keeps a local design. Studio snapshots and interrupted drafts stay on this phone, separately from library exports. The visualizer reads eligible phone playback. It cannot measure acoustic output.

## Development

- **Project status** · [Roadmap](ROADMAP.md) · [Quality checks](QA.md) · [Engineering handover](HANDOVER.md)
- **Android** · [Build and signing](android/BUILD.md) · [Device transport](android/docs/transport.md) · [Original feed procedure](android/docs/updates.md#approved-builds)
- **Firmware** · [Architecture and API](docs/Luxsin-X8-Development-Plan.md) · [Board evidence](docs/hardware.md) · [Recovery policy](docs/recovery.md) · [Display](docs/display-port.md)
- **Testing** · [Reproduce the checks](GUIDE.md#reproducing-the-checks) · [Evidence and limits](GUIDE.md#evidence)

The owner reported X8 firmware **1.0.31.0** for the [hardware study](docs/hardware.md). This is a historical observation. Custom startup and recovery run in simulation only. The project ships no installable X8 firmware.
