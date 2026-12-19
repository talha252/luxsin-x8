# Luxsin X8

[User guide](GUIDE.md) · [EQ tutorial](docs/EQ-Tutorial.md) · [Update help](android/docs/updates.md) · [Release history](CHANGELOG.md)

**X8 Monitor** controls a stock Luxsin X8 from an Android phone on the same trusted network. It also includes a silent demo and a separate offline firmware lab. Installing a phone update leaves X8 firmware alone.

| Version | Where it stands |
| --- | --- |
| v0.24.1 · 2401 | [Verified on the original feed](https://github.com/talha252/luxsin-x8/actions/runs/50325280738). Includes the [offline EQ lesson](docs/EQ-Tutorial.md). Reopen the app or choose **App updates → Check now**. |
| Installed on your phone | Check **App updates** on the device. [See the release history](CHANGELOG.md) for previous builds. |

## Moving to the separate Android app

**Keep the original installation.** The new X8 Monitor build has its own Android ID. Follow [Move your EQ library](android/docs/MIGRATION.md) before removing either installation. The published v0.24.1 feed still belongs to the original app.

[Android checks](https://github.com/talha252/luxsin-x8/actions/workflows/x8-build.yml) run on pushes and pull requests. [Signing](android/BUILD.md#manual-release-build) requires a manual release run on main and owner approval. A build does not publish an update.

## Learn EQ without connecting

Read the [EQ tutorial](docs/EQ-Tutorial.md) now, or use **Explore demo → Overview → Edit EQ** to try the editor silently. A demo edit cannot reach your X8.

In v0.24.1, **EQ tutorial** (**EQ rehberi**) opens in English or Turkish from the welcome screen, **… → Soundware** or the book icon in the EQ editor. Practice needs no X8, audio source or internet connection. Opening the tutorial from the editor turns **Live** off and keeps the draft. [How to practice](GUIDE.md#eq-tutorial)

## Update X8 Monitor

Finish any temporary EQ audition and check the saved selection before updating. Reopen X8 Monitor with **Automatic updates** on. Since v0.15 the app checks GitHub on launch. If **… → App updates** shows **Connect GitHub**, complete the [one-time setup](android/docs/updates.md#one-time-connection-on-the-phone). On v0.14 use **Check now → Install update** once. Keep the app installed to retain your library.

Since v0.17.1, the app also checks every 15 minutes while open. You get one quiet notice per verified upgrade and the dashboard stays clear. Android may ask you to allow installation. Check the installed version after reopening. [Delivery checks](https://github.com/talha252/luxsin-x8/actions/workflows/x8-approved.yml) track publication.

## Edit the EQ on your X8

On **Overview**, tap the curve or **Edit EQ** to start from a copy of the selected X8 preset. With **Live** off, dragging a band only changes the draft. Start at a low listening level. Tap **B Edited** and **A Original** to compare on a supported output. With **Live** on, releasing a point can send a valid temporary preview. After typing a value, tap **B Edited**.

Tap **Apply on X8** to review the change. Confirm **Select on X8** to reuse a matching preset or **Create & apply** to create and select a new one. The app checks the saved selection and leaves the original preset intact. If a preview is active, starting a review first sends the saved curve again. [Restore a preview or return to the original](GUIDE.md#keep-the-change-or-return).

[Editor walkthrough](GUIDE.md#edit-and-apply-eq) · [Editor preview](reports/editor-0240.png) · [Apply review](reports/apply-0240.png)

## Read the dial

With [X8 dB](GUIDE.md#dial-units), the large number follows the X8 display. **−32 dB** corresponds to the old **68%** setting. The [Overview and widget](GUIDE.md#home-screen-widget) follow the reported output. The widget opens the full dial in the app for adjustments. Variable XLR shows the LYD 5 speaker estimate when available. Headphones show the T5 profile and the X8 gain setting. Switching profiles leaves playback settings unchanged.

## Find a feature

| I want to | Start here |
| --- | --- |
| Open the dial or switch effects from the Android home screen | [Widgets → X8 · Volume dial](GUIDE.md#home-screen-widget) |
| Switch PEQ, tone or effects with one tap | [Overview → Processing icons](GUIDE.md#x8-controls) |
| See the exact gains, threshold and balance | [Overview → … in the processing row](GUIDE.md#x8-controls) |
| Review routing, gain or fixed output | [Controls → Advanced](GUIDE.md#x8-controls) |
| Check the unit, download a known file or test the counter | [Activity → Device → Tools](GUIDE.md#device-tools) |
| Check the 50 settings and 57 common status fields in the reference | [Luxsin API coverage and device limits](android/docs/api-coverage.md) |
| Remember my X8 or follow a new IP | [Find X8 and reconnect](GUIDE.md#remember-your-x8) |
| Fine-tune an AI draft or saved phone version | [Edit EQ](GUIDE.md#edit-and-apply-eq) |
| Compare presets and record a listening preference | [EQ presets → Live A/B](GUIDE.md#live-eq) |
| Save a new copy, organize presets or recover a backup | [Live A/B → Presets](GUIDE.md#manage-x8-presets) |
| Review an input switch or check Bluetooth | [Overview → Controls → Input](GUIDE.md#x8-controls) |
| Adjust tone, loudness, width, crossfeed or lighting | [Overview → Controls](GUIDE.md#x8-controls) |
| Compare a draft with the X8 and prior A/B choices | [AI EQ recommendations](android/docs/ai-recommendations.md) |
| Link the LYD 5 estimate to a measured seat level | [Listening level → At seat](android/docs/levels.md#link-a-measured-lyd-5-level) |
| Switch Speech, Stadium or Music on the X8 | [Overview → Modes](GUIDE.md#listening-modes) |
| Check dial response time and processing | [Activity → Audio](GUIDE.md#dial-timing) |
| Use the volume dial while the phone is locked | [Live → Lock screen dial → Open dial](GUIDE.md#lock-screen-dial) |
| Apply a draft or a missing mode directly | [AI EQ → Apply on X8](GUIDE.md#listening-presets) |
| Keep stereo meters beside the volume controls | [Visuals → Overview](android/docs/visualizer.md#meters-on-overview) |
| Preview Speech, Stadium or Music | [AI EQ → Listening presets](profiles/Listening.md) |
| Check signal, route and processing | [Overview](GUIDE.md#overview) |
| Try the continuous dial offline | [Explore demo → Volume](GUIDE.md#volume) |
| Mark my usual volume | [Overview → Units → Mark usual](GUIDE.md#dial-units) |
| See the 3D spectrum and stereo meters | [Gold waves → Use phone audio](android/docs/visualizer.md) |
| Compare T5 and LYD 5 profiles | [EQ presets → Compare EQ](GUIDE.md#comparing-presets) |
| Design an EQ curve on the phone | [AI EQ → Local model](GUIDE.md#custom-requests) · [Optional MCP tools](mcp/README.md) |
| Set LYD 5 sensitivity and distance or estimate T5 level per ear | [Overview → Listening level](GUIDE.md#listening-level) |
| Test a failed boot offline | [Lab → Scenarios](GUIDE.md#offline-firmware-lab) |

The app checks the X8 before each setting change and verifies the resulting value when the firmware reports it. The X8 can confirm the saved selection. It cannot report which temporary curve you hear. **AI EQ → Save on phone** keeps a local design. A draft in the editor lasts for the editing session. The visualizer reads eligible phone playback. It cannot measure acoustic output.

## Development

- **Project status** · [Roadmap](ROADMAP.md) · [Quality checks](QA.md) · [Engineering handover](HANDOVER.md)
- **Android** · [Build and signing](android/BUILD.md) · [Device transport](android/docs/transport.md) · [Release procedure](android/docs/updates.md#approved-builds)
- **Firmware** · [Architecture and API](docs/Luxsin-X8-Development-Plan.md) · [Board evidence](docs/hardware.md) · [Recovery policy](docs/recovery.md) · [Display](docs/display-port.md)
- **Testing** · [Reproduce the checks](GUIDE.md#reproducing-the-checks) · [Evidence and limits](GUIDE.md#evidence)

The owner reported X8 firmware **1.0.31.0** for the [hardware study](docs/hardware.md). This is a historical observation. Custom startup and recovery run in simulation only. The project ships no installable X8 firmware.
