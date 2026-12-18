# Luxsin X8

[Update help](android/docs/updates.md) · [User guide](GUIDE.md) · [Roadmap](ROADMAP.md) · [Release history](CHANGELOG.md)

**X8 Monitor** runs on Android and works with the stock X8. The **firmware lab** runs offline. Installing a phone update leaves the X8 firmware alone.

## Update X8 Monitor

Reopen X8 Monitor with **Automatic updates** on. Since v0.15 the app checks GitHub on launch. If **… → App updates** shows **Connect GitHub**, complete the [one-time setup](android/docs/updates.md#one-time-connection-on-the-phone). On v0.14 use **Check now → Install update** once. Keep the app installed to retain your library.

Since v0.17.1, the app also checks every 15 minutes while open. You get one quiet notice per verified upgrade and the dashboard stays clear. Android may ask you to allow installation. The [private stable feed](distribution/android/stable.json) shows exactly what the phone can find. [Delivery checks](https://github.com/talha252/luxsin-x8/actions/workflows/x8-approved.yml) track publication.

## Edit the EQ on your X8

In v0.24.0, tap the curve or **Edit EQ** on Overview to start from a copy of the selected preset. Drag a band, then tap **Edited** and **Original** to hear the difference. **Live** starts off. Turn it on to preview a valid change when you lift your finger.

Tap **Apply on X8** to review the change. The app reuses a matching preset or creates and selects a new one. It checks the selection and leaves the original preset intact.

[Editor walkthrough](GUIDE.md#edit-and-apply-eq) · [Editor preview](reports/editor-0240.png) · [Apply review](reports/apply-0240.png)

## Read the dial

With [X8 dB](GUIDE.md#dial-units), the large number follows the X8 display. **−32 dB** corresponds to the old **68%** setting. The [Overview and widget](GUIDE.md#home-screen-widget) follow the reported output. Variable XLR shows the LYD 5 speaker estimate when available. Headphones show the T5 profile and the X8 gain setting. Switching profiles leaves playback settings unchanged.

## Find a feature

| I want to | Start here |
| --- | --- |
| Open the dial or switch effects from the Android home screen | [Widgets → X8 · Volume dial](GUIDE.md#home-screen-widget) |
| Switch PEQ, tone or effects with one tap | [Overview → Processing icons](GUIDE.md#x8-controls) |
| See the exact gains, threshold and balance | [Overview → … in the processing row](GUIDE.md#x8-controls) |
| Review routing, gain or fixed output | [Controls → Advanced](GUIDE.md#x8-controls) |
| Check the unit, download a known file or test the counter | [Activity → Device → Tools](GUIDE.md#device-tools) |
| Find every documented setting and status group | [Luxsin API coverage](android/docs/api-coverage.md) |
| Remember my X8 or follow a new IP | [Find X8 and reconnect](GUIDE.md#remember-your-x8) |
| Fine-tune an AI draft or saved phone version | [Edit EQ](GUIDE.md#edit-and-apply-eq) |
| Compare presets and record a listening preference | [EQ presets → Live A/B](GUIDE.md#live-eq) |
| Save a new copy, organize presets or recover a backup | [Live A/B → Presets](GUIDE.md#manage-x8-presets) |
| Review an input switch or check Bluetooth | [Overview → Controls → Input](GUIDE.md#x8-controls) |
| Adjust tone, loudness, width, crossfeed or lighting | [Overview → Controls](GUIDE.md#x8-controls) |
| Compare a draft with the X8 and prior A/B choices | [AI EQ recommendations](android/docs/ai-recommendations.md) |
| Follow a measured LYD 5 level on the dial | [Listening level → At seat](android/docs/levels.md#link-a-measured-lyd-5-level) |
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

The app checks the X8 before each setting change and verifies the resulting value when the firmware reports it. The X8 can confirm the saved selection. It cannot report which temporary curve you hear. **Save on phone** keeps a local version. The visualizer reads eligible phone playback. It cannot measure acoustic output.

## Development

- **Android** · [Build and signing](android/BUILD.md) · [Device transport](android/docs/transport.md) · [Release procedure](android/docs/updates.md#approved-builds)
- **Firmware** · [Architecture and API](docs/Luxsin-X8-Development-Plan.md) · [Board evidence](docs/hardware.md) · [Recovery policy](docs/recovery.md) · [Display](docs/display-port.md)
- **Testing** · [Reproduce the checks](GUIDE.md#reproducing-the-checks) · [Evidence and limits](GUIDE.md#evidence)

The retail X8 remains on owner-reported **1.0.31.0**. Custom startup and recovery are simulated. There is no installable X8 firmware here.
