# Luxsin X8

[Update help](android/docs/updates.md) · [User guide](GUIDE.md) · [Roadmap](ROADMAP.md) · [Release history](CHANGELOG.md)

**X8 Monitor** runs on Android and works with the stock X8. The **firmware lab** runs offline. Installing a phone update leaves the X8 firmware alone.

## Update X8 Monitor

Reopen X8 Monitor with **Automatic updates** on. Since v0.15 the app checks GitHub on launch. If **… → App updates** shows **Connect GitHub**, complete the [one-time setup](android/docs/updates.md#one-time-connection-on-the-phone). On v0.14 use **Check now → Install update** once. Keep the app installed to retain your library.

With v0.17.1 installed, the app also checks every 15 minutes while open. You get one quiet notice per verified upgrade and the dashboard stays clear. Android may ask you to allow installation. The [private stable feed](distribution/android/stable.json) shows exactly what the phone can find. [Delivery checks](https://github.com/talha252/luxsin-x8/actions/workflows/x8-approved.yml) track publication.

## Find a feature

| I want to | Start here |
| --- | --- |
| Preview Speech, Stadium or Music | [AI EQ → Listening presets](profiles/Listening.md) |
| Check signal, route and processing | [Overview](GUIDE.md#overview) |
| Try the continuous dial offline | [Explore demo → Volume](GUIDE.md#volume) |
| Switch between percentage, estimated SPL and index | [Overview → Units](GUIDE.md#dial-units) |
| See the 3D spectrum and stereo meters | [Gold waves → Use phone audio](android/docs/visualizer.md) |
| Compare T5 and LYD 5 profiles | [EQ presets → Compare EQ](GUIDE.md#comparing-presets) |
| Draft an EQ curve | [AI EQ](GUIDE.md#ai-eq) · [Optional MCP tools](mcp/README.md) |
| Estimate level at the listening seat | [Soundware → LYD 5 → Listening level](GUIDE.md#listening-level) |
| Watch automatic fallback after a display timeout | [Startup Lab 0.10](X8-Startup-Lab-v0.10.0.html) → **Run** · [Reading the log](docs/startup.md) |
| Simulate a power cut | [Display Lab 0.9](X8-Display-Lab-v0.9.0.html) → **Cut power → Restore power** |
| Test a failed boot offline | [Lab → Scenarios](GUIDE.md#offline-firmware-lab) |

Only **Enable PEQ** and unlocked volume steps can change the X8. Both check device state before and after a change. The visualizer reads eligible phone playback. It cannot measure acoustic output.

## Development

- **Android** · [Build and signing](android/BUILD.md) · [Device transport](android/docs/transport.md) · [Release procedure](android/docs/updates.md#approved-builds)
- **Firmware** · [Architecture and API](docs/Luxsin-X8-Development-Plan.md) · [Board evidence](docs/hardware.md) · [Recovery policy](docs/recovery.md) · [Display](docs/display-port.md) · [Stock comparison](docs/stock-peripherals.md)
- **Testing** · [Reproduce the checks](GUIDE.md#reproducing-the-checks) · [Evidence and limits](GUIDE.md#evidence)

The retail X8 remains on owner-reported **1.0.31.0**. Custom startup and recovery are simulated. There is no installable X8 firmware here.
