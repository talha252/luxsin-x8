# Luxsin X8 · Firmware and API design

[Current priorities](../ROADMAP.md) · [Monitor guide](../GUIDE.md#overview) · [AI EQ](../GUIDE.md#ai-eq) · [Release history](../CHANGELOG.md)

The [Android feed](../distribution/android/stable.json) distributes X8 Monitor for the stock controller. The [embedded recovery simulator](../GUIDE.md#offline-firmware-lab) and [standalone display lab](display-port.md) exercise controller logic offline. The retail unit remains on owner-reported 1.0.31.0. No custom build has run on it.

Use sections 1–5 for stock API behavior. Sections 6–8 give the prerequisites for any future hardware tests. The [roadmap](../ROADMAP.md) tracks acceptance tests separately from shipped features.

## 1. Try the stock interface today

1. Connect the X8 and phone to the same trusted local network. On the X8 open **About → Mobile Control** and note the device IP. The QR code on this page is for Luxsin’s app.
2. To check the API without changing settings, replace `<X8-IP>` in `http://<X8-IP>/msgCount` with that address and open it in the phone browser. Expect a plain integer. Zero is a valid result. This confirms only that the counter responds.
3. For Luxsin’s normal controls, open `http://<X8-IP>/` in the browser or use the official mobile app. The root address can redirect to a vendor-hosted interface. The local counter and web page can therefore behave differently.
4. If the counter times out, check the address and whether guest-network isolation separates the phone from the X8. If the response is HTML, an error, or a login page, stop there. A different page does not justify an update or reset.

Luxsin documents the developer API over Wi-Fi. USB can continue to carry music. The HTTP API has no documented authentication. Keep it on a trusted network and never forward the device port to the internet. Avoid arbitrary control links because some GET requests change live settings. Leave 1.0.31.0 installed for this check.

## 2. What we know about firmware 1.0.31.0

| Evidence | What it establishes | Remaining uncertainty |
| --- | --- | --- |
| Owner’s About screen | The unit reports 1.0.31.0. | Board revision, installed DSP marker and exact running bytes. |
| Luxsin’s manual and API notes | Local web control, status, settings and parametric EQ (PEQ) are documented. | The notes do not specify a minimum firmware version or guarantee every field on every build. |
| Offline comparison | In both public 1.0.31.0 and 1.0.34.0 controller applications, I found the documented `/dev/info.cgi`, `/msgCount`, `syncData`, `syncPeq` and the custom Base64 alphabet. Both decompressed applications matched their recorded SHA-256 hashes. | A matched string cannot confirm runtime behavior. No phone or X8 was contacted. |
| Existing lab | The C simulator exercises startup policy and output permission. Its offline reader can parse a saved status body and report six selected fields. | The reader only processes files. Real responses, knob behavior, control latency and electrical states remain untested. |

### Stock operations to build on

| Operation on the X8 | Meaning | First use |
| --- | --- | --- |
| `GET /msgCount` | Plain integer that indicates some change notifications. | Lightweight refresh hint. A reset or wrap invalidates the previous view. |
| `GET /dev/info.cgi?action=syncData` | Common state including input, output, volume, audio format and effect flags. | Confirm model, keep the raw version, display reported settings. |
| `GET /dev/info.cgi?action=syncPeq` | Preset list, selection, enable flag and counter. | Read and compare presets. Parse the embedded filter string separately. |
| `GET /dev/info.cgi?action=sync` | Common state and PEQ in one response. | Possible future reconciliation. The app currently uses separate state and bank reads. |
| Settings operation | The vendor exposes input, output, absolute volume, display controls, EQ selection, crossfeed and other controls. | Explicit PEQ enable, [selection and Undo](../android/docs/transport.md#choosing-an-existing-preset) of verified slots and deliberate one-step volume changes require fresh state and readback. |
| PEQ editing by POST | The vendor describes a possible message shape but explicitly leaves the handler firmware-dependent. | Keep the first EQ editor local. Require a verified round trip before ever writing a preset. |

The sync responses use gzip and a custom Base64 alphabet. A browser may already have removed gzip. Decode at most once, translate the alphabet, decode UTF-8 JSON and validate each field. An encoded string in the browser is expected for these sync operations. Keep raw responses private because they can contain a MAC address, Bluetooth device name and track details.

## 3. Architecture that serves both goals

Use one definition of device state and one set of recorded test cases across three implementations. Keep real device traffic explicitly separated from simulation.

| Mode | Source of truth | What the user sees |
| --- | --- | --- |
| **Simulator** | The existing C lab with a test clock, virtual settings and two logical applications. | A clearly marked simulation. Power cuts, failed starts and fake clock loss affect this mode only. |
| **Stock X8** | A local adapter reads the documented HTTP API from the selected X8. | A live or stale indicator, exact age of last good data and the fields the device actually reports. Read-only by default. |
| **Future firmware** | The controller owns commands, the audio guard and feedback from verified board drivers. | Separate requested, device-reported, physically verified and saved states. Unsupported checks remain unknown. |

X8 Monitor uses its own [Android HTTP client](../android/docs/transport.md) on the local network. The simulator also works in a browser. A desktop client could reuse the state contract later.

**What we can reuse** — The field definitions, limit rules, PEQ calculations, state transitions, interface layout and regression cases. The stock HTTP decoder, Android transport and touchscreen board drivers stay separate. The published API provides no operation for running custom firmware, drawing arbitrary pixels on the X8 or demonstrating independent hardware mute and recovery.

## 4. Proposed API improvements

The following names belong to our proposed interface. The device continues to use Luxsin’s URLs. Implement these as in-process operations on the phone first. An authenticated local service can expose them later if multiple clients need access.

| Proposed operation | Contract | Failure behavior |
| --- | --- | --- |
| `GET /v1/capabilities` | Report model, version, available fields and separate read/write support per operation. | Unknown firmware defaults to observation only. Never discover a feature by changing it. |
| `GET /v1/state` | Return typed JSON with session ID, local revision, observation time, freshness and source. Include raw values alongside validated labels. | Mark stale after missed reads. Never invent a mute state or show the last known output as current after disconnect. |
| `GET /v1/peq` | Return read-only preset snapshots with stable local fingerprints, typed filters and validation warnings. | Preserve unknown filter types locally and mark the preset unsupported for editing. |
| `GET /v1/events` | Publish change events to the UI. On stock X8 the adapter polls the counter. A future service could use server-sent events. | A missing revision triggers a fresh snapshot. Avoid replaying control commands. |
| `POST /v1/commands` | Accept an allowlisted operation with a unique request ID, expected revision, expected route and expiry. Serialize changes per device. | Reject stale or unsupported intents. On a timeout, read back state. Never blindly replay a change. |
| `GET /v1/commands/{id}` | Distinguish queued, sent, observed, conflicted, unknown and rejected. | HTTP success alone never marks a command applied, saved or electrically safe. |

**Security boundary** — The phone adapter can validate its own requests. It cannot add authentication to Luxsin’s listener or prevent another client on the LAN from sending requests directly. If a network service becomes useful, require local pairing, encrypted connections and separate read/control permissions. The future on-device API should enforce those checks itself and reserve GET for reads.

### Four product decisions that prevent misleading behavior

1. **Headphones vs monitors.** The stock output enum is 0 XLR, 1 RCA, 2 headphones, 3 XLR + RCA. Headphone detection can cause 2 to be reported. It cannot identify which of the three headphone sockets is active or whether a T5 is attached. Show “Headphones · jack unknown” until separately verified. Treat a T5 or LYD 5 label as a user profile.
2. **Volume.** Preserve the documented raw range of 0–200. Establish a mapping against the physical display before showing dB. A requested relative change would require a fresh read and an absolute write on stock. Another controller can change the level in between. Disable automated increases and avoid claiming atomic relative volume. The eventual controller can implement true relative steps locally.
3. **Saved settings.** Luxsin’s 1.0.30.0 notes describe roughly one minute before per-output settings persist. A matching readback means “reported by device.” Elapsed time alone cannot prove “saved.” A local snapshot is an export of known settings, never a full firmware backup.
4. **EQ and volume protection.** Preserve the active sample format separately from the EQ enable flag. Show a bypass warning for native DSD or PCM above 192 kHz. Calculate the complete EQ chain before applying a preset. The 1.0.31.0 headphone volume protection feature does not establish a calibrated line-output limit.

## 5. Stock adapter behavior and test cases

- Start with one status request. Verify the model and available fields before enabling monitoring. Read PEQ only on demand. Cache the most recent valid state with an observation time.
- Initial tuning proposal — Poll the counter once per second while visible. Refresh status on a change, reconnect, return to foreground or every 30 seconds as a cross-check. Pause polling in the background. Allow one request in flight and back off after errors. Adjust these values using observed latency and load.
- Reject malformed or oversized responses. Reject duplicate keys and invalid ranges. If a new firmware adds fields, keep known fields usable and hide unverified controls. Treat an unrecognized model as disconnected.
- A knob change between reading a state and sending a command must cancel any pending operation if detected. The stock interface cannot eliminate that race. Show the observed value and let the user decide again.
- Allow only explicit PEQ enable, selection of an existing verified preset (including Undo) and unlocked one-step volume changes. Check state before the request and verify the result by reading it back. Keep route changes, gain, passthrough, unmute, power, preset editing and firmware installation outside the adapter.

**First live demonstration** — Change screen brightness by one step on the front panel. The dashboard follows it. Restore the original brightness on the panel. Disconnect the phone from Wi-Fi, observe the stale indicator, reconnect and verify that the phone sends no settings changes. This checks the integration without adjusting the audio path.

## 6. The path from the API to native firmware

| Build | Required evidence before starting | Passing result |
| --- | --- | --- |
| **Hardware 1 · RAM-only display trial** | Identify the board and controller. Obtain a supported volatile loader and prove the outputs stay independently inhibited during startup and controller failure. | A matching development board shows our build ID and advances through a minute boundary. Cold restart returns to the original firmware with settings intact. |
| **Hardware 2 · Recovery rehearsal** | Identify protected storage, stock image coverage, installation policy and independent recovery on a matching spare. | Recover an unbootable controller without a working display or network. Verify controller, DSP, settings and calibration. Repeat and record elapsed recovery time. |
| **Hardware 3 · Audio qualification** | Establish measured limits for peak transients, DC offset, gain and settling time on instrumented loads. | Verify all three headphone sockets and XLR, RCA and combined line outputs through clock loss, restarts and format transitions. Complete repeated cold starts, a 24-hour endurance run and a timed restore. |

**Rollback rule** — A failed trial returns to the last eligible confirmation. A confirmed image that fails during startup is excluded on the next reset after that single failure. If no other verified build is eligible, request rescue. All paths start muted. Power loss inside the confirmed-start window currently counts as failure. This behavior is simulated.

**Stop conditions** — If only a RAM loader and hardware mute are proven, keep runs temporary. If neither is proven, continue on the simulator and reference hardware. The rear Reset procedure is a documented upgrade path. Its ability to recover a missing application remains unverified.

## 7. Hardware work in parallel

- Match the actual controller and board revision. ITE SDK paths and a 64 MiB RAM limit suggest the IT986x family. The audio build names ATS3625. Neither clue establishes the exact silicon.
- Confirm physical flash and erase geometry. The NOR package fields account for 26.5 MiB before an unresolved final size field. Avoid allocating any of that space based on the package alone.
- Determine how hardware mute behaves at reset, during a crash and after a missing clock. Stock software reports cannot prove electrical silence. Use instrumented loads with the T5 and LYD 5 disconnected for future bench tests.
- Verify the running DSP independently. The public controller packages carry markers 354 and 359. The observed updater can skip an older DSP payload. A controller downgrade alone cannot guarantee a matched pair.

## 8. Baseline and sources

The original 0.4.0 baseline included an offline browser simulation, a local status parser and draft vendor questions. Its trial and confirmed checks use 30 and 3 simulated seconds. Each audio acknowledgment has a 250 ms limit. Real timing still requires measurements. No vendor inquiry, firmware installation or live API request was made for this plan.

- [Luxsin X8 API reference](https://am.luxsinaudio.com/ota/202607/x8/4d2ab/README.md) — operations, field types, encoding and PEQ caveats.
- [Luxsin’s developer announcement](https://forum.zidoo.tv/index.php?threads/luxsin-x8-api-now-available.103689/) — supported uses and Wi-Fi transport.
- [X8 manual, printed pages 25–27](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086#page=28) — Mobile Control and browser access. See printed pages 6 and 12 for reset and DSP bypass.
- [X8 downloads and release history](https://luxsinaudio.com/pages/download-for-x8/) — public 1.0.31.0 and 1.0.34.0 packages, delayed settings persistence and headphone protection.
- [ITE family overview](https://soc.ite.com.tw/upload/2020_07_142/ITE~AP~SoC~IT986x~Series~Introduction-EN-2020061620200721135452.pdf#page=7) — processor family and memory configurations.
