# Luxsin X8 · Firmware and API development plan

**Roadmap revision 12 · 18 December 2026 · Stock 1.0.31.0**

## Current development status

| Area | Implemented | Next evidence |
| --- | --- | --- |
| Android 0.16 | Smooth touch tracking and a [playback visualizer](../android/docs/visualizer.md) with a rotatable spectrum, EQ profiles and stereo meters. | Test capture approval, player support and on-device responsiveness on the Honor. |
| Android 0.15 | Signed build with [startup checks and self-updates](../android/docs/updates.md). The 0.14 feed reader accepts its manifest and APK in a local replay. [Stable feed](../distribution/android/stable.json) identifies the published version. | Verify an in-place phone upgrade preserves the private connection and saved EQ library. Observe the Honor installer with the next approved version. |
| Android 0.14 | [Volume knob](../android/docs/transport.md#changing-volume) with a one-step limit, readback and automatic locking. | Check the displayed output and readback before relying on remote adjustments. |
| Android 0.13 | [Listening level](../android/docs/levels.md) for LYD 5 and T5, with local file analysis. | Calibrate the LYD 5 over XLR with a measurement at the listening seat. |
| Firmware Lab 0.8 | One-failure fallback, muted restart and [display validation](display-port.md) across 48 simulated layouts. No program has run on the retail controller. | Match the board and DSP revision to documentation, prove hardware mute and independent recovery, then display a build ID from RAM on matching development hardware. |

## Prior milestones

> **Android 0.12.0** · One explicit [Enable PEQ](../android/docs/transport.md#enabling-peq) action on the selected stock preset plus an interactive [LYD 5 rear panel](soundware.md). Verify the control on the owner's 1.0.31.0 unit with the intended output selected. No firmware, volume, routing or bank edits are part of this release.

> **Firmware lab 0.8.0** · The standalone [display diagnostic](display-port.md) renders in eight-row bands with a final check before publication. The next hardware input is an [exterior record](hardware.md#identifying-the-unit-without-moving-it). Confirm revision, panel interface and RAM execution with matching board documentation. The first physical milestone remains open. The Android build and embedded 0.7 lab are unchanged.

> **Android 0.11.0** · The [EQ library](../android/docs/library.md) now includes versions, notes, undoable restore, manual A/B sessions, room overlays and Turkish controls. Next validate an upgrade from 0.10 on the phone, including file selection and saved draft migration. The read-only X8 client and recovery model are unchanged.

> **Android 0.10.0** · [Private Android updates](../android/docs/updates.md) and [Soundware references](soundware.md) are implemented. Validate GitHub access, scheduled download and installation on the phone. The next app priority is a versioned EQ library with listening notes and Undo. Firmware lab remains at 0.7.0.

> **Android 0.9.0** · The [dashboard](../README.md#overview-in-09) now shows signal routing, processing state and an optional preview of the selected EQ. The next phone check covers stale readings, preset identity and Android Back. No firmware image or physical X8 changes are part of this release.

> **Android 0.8.0** · [AI EQ](../README.md#ai-eq-in-08) adds an assistant handoff, a local bilingual model, preview comparison and manual Batch Edit export. The optional [MCP tools](../mcp/README.md) operate on drafts only. Live device validation and all hardware milestones remain open. The embedded firmware lab stays at 0.7.0.

> **0.7.0 update** · The app now has [read-only diagnostics](../android/docs/transport.md) and bounded EQ retry after connection loss. The [six startup checks](startup-rehearsal.md) run with synthetic data. The next evidence needed is a live report on the stock X8 and vendor confirmation of the controller, RAM loader, hardware mute and independent recovery. Physical milestones below have separate labels to distinguish them from lab releases.

> **0.6.0 update** · The six-profile comparison and RAM-only rescue display are implemented and verified with synthetic data. See the [test instructions](../README.md) and [rescue model](ram-rescue.md). Real flash access, electrical mute and recovery remain open.

> **0.5.0 implementation note** · This is the original planning baseline. See the [release guide](../README.md) for what shipped. The read-only Android app, preset curves, simulator and journal now run against fixtures. The owner observed 199 on the counter endpoint. Live status, EQ compatibility and hardware recovery are still open. The proposed versioned API and board drivers remain future work.

**First useful result** — A local dashboard on your Android phone that shows what your X8 is doing, follows changes from its knob or remote and previews EQ profiles. You can use Luxsin’s own interface immediately. The dashboard now runs against the stock API. The replacement API and on-device firmware remain development goals.

**Long-term result** — An original controller running on the X8 with a 960 × 480 touchscreen interface, predictable output switching and recovery after one failed startup. Keep the original DSP, boot environment and calibration intact through the first trial.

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
| `GET /dev/info.cgi?action=sync` | Common state and PEQ in one response. | Optional reconciliation after reconnect or inconsistent separate reads. |
| Settings operation | The vendor exposes input, output, absolute volume, display controls, EQ selection, crossfeed and other controls. | Only explicit PEQ enable and unlocked single-step volume changes are implemented. Both require fresh state and readback. |
| PEQ editing by POST | The vendor describes a possible message shape but explicitly leaves the handler firmware-dependent. | Keep the first EQ editor local. Require a verified round trip before ever writing a preset. |

The sync responses use gzip and a custom Base64 alphabet. A browser may already have removed gzip. Decode at most once, translate the alphabet, decode UTF-8 JSON and validate each field. An encoded string in the browser is expected for these sync operations. Keep raw responses private because they can contain a MAC address, Bluetooth device name and track details.

## 3. Architecture that serves both goals

Use one definition of device state and one set of recorded test cases across three implementations. Keep real device traffic explicitly separated from simulation.

| Mode | Source of truth | What the user sees |
| --- | --- | --- |
| **Simulator** | The existing C lab with a test clock, virtual settings and two logical applications. | A clearly marked simulation. Power cuts, failed starts and fake clock loss affect this mode only. |
| **Stock X8** | A local adapter reads the documented HTTP API from the selected X8. | A live or stale indicator, exact age of last good data and the fields the device actually reports. Read-only by default. |
| **Future firmware** | The controller owns commands, the audio guard and feedback from verified board drivers. | Separate requested, device-reported, physically verified and saved states. Unsupported checks remain unknown. |

**Recommended first client** — An Android app with its own local HTTP client. Keep device data on the phone. The simulator stays usable from a browser. A desktop client can reuse the state contract later. No cloud server or second always-on machine is necessary for the first phone client.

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

## 5. Delivery plan for 0.5

**Recommended order** — Define the common state on day 1, then prioritize the two stock blocks so you have a usable phone dashboard early. Follow with offline days 2–5. If no X8 is reachable, use recorded or simulated responses and label the live checks pending.

Keep the original five-workday goal for the offline prototype. I estimate another two to four focused days for the stock adapter and device checks if done sequentially. These are planning estimates. That puts the complete 0.5 scope at **7–9 focused workdays** if the unit is available for checks. Device-dependent checks can wait while offline work continues.

| Work block | Deliverable | Acceptance test |
| --- | --- | --- |
| **Offline day 1** | Define state, command, event and capability schemas. Build fixtures for the T5, LYD 5, combined output and an unknown device. | Every screen distinguishes simulation, live values and stale data. The UI cannot invoke a real device from simulator mode. |
| **Stock adapter · 1–2 days** | Direct read-only connection from Android. First status screen, local PEQ viewer and privacy-filtered diagnostics. | The device’s current input, output group, format and preset agree with the front panel where reported. Logs contain no MAC, Bluetooth metadata or raw payloads. |
| **Stock validation · 1–2 days** | Reconnection, change tracking and one optional reversible display-only test. | Handle a Wi-Fi interruption and recovery without replaying a command. Observe a front-panel brightness change. A write test, if separately chosen, must restore the previous brightness and confirm readback. |
| **Offline day 2** | 960 × 480 home screen and phone layout. Show input, format, output, level, active PEQ, bypass and last update. | Replay knob, remote and app changes. Stale responses never overwrite a newer view. |
| **Offline day 3** | Transactional startup records, separate trial settings and committed snapshots per output. | Interrupt each modeled write boundary. Recover all-old or all-new settings or request rescue. Never restore permission to play. |
| **Offline day 4** | Connect the offline screen to the existing mute and route state machine. | Simulate a jack insertion, lost clock, frozen UI, slow save and a 192 → 384 kHz change. No unverified switch or automatic gain rise. |
| **Offline day 5** | Regression report, downloadable offline demo and failure traces. | Repeat host and ARM926 tests. A failed confirmed build is excluded once. A second failed build requests rescue. |

### Stock adapter behavior and test cases

- Start with one status request. Verify the model and available fields before enabling monitoring. Read PEQ only on demand. Cache the most recent valid state with an observation time.
- Initial tuning proposal — Poll the counter once per second while visible. Refresh status on a change, reconnect, return to foreground or every 30 seconds as a cross-check. Pause polling in the background. Allow one request in flight and back off after errors. Adjust these values using observed latency and load.
- Reject malformed or oversized responses. Reject duplicate keys and invalid ranges. If a new firmware adds fields, keep known fields usable and hide unverified controls. Treat an unrecognized model as disconnected.
- A knob change between reading a state and sending a command must cancel any pending operation if detected. The stock interface cannot eliminate that race. Show the observed value and let the user decide again.
- For the first release, keep route changes, volume, gain, volume passthrough, remote unmute, power, firmware updates and PEQ writes out of the custom client. The existing manufacturer interface remains available for daily controls.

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

The existing 0.4.0 lab includes an offline browser simulation, a local status parser and draft vendor questions. Its trial and confirmed checks use 30 and 3 simulated seconds. Each audio acknowledgment has a 250 ms limit. Real timing still requires measurements. No vendor inquiry, firmware installation or live API request was made for this plan.

- [Luxsin X8 API reference](https://am.luxsinaudio.com/ota/202607/x8/4d2ab/README.md) — operations, field types, encoding and PEQ caveats.
- [Luxsin’s developer announcement](https://forum.zidoo.tv/index.php?threads/luxsin-x8-api-now-available.103689/) — supported uses and Wi-Fi transport.
- [X8 manual, printed pages 25–27](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086#page=28) — Mobile Control and browser access. See printed pages 6 and 12 for reset and DSP bypass.
- [X8 downloads and release history](https://luxsinaudio.com/pages/download-for-x8/) — public 1.0.31.0 and 1.0.34.0 packages, delayed settings persistence and headphone protection.
- [ITE family overview](https://soc.ite.com.tw/upload/2020_07_142/ITE~AP~SoC~IT986x~Series~Introduction-EN-2020061620200721135452.pdf#page=7) — processor family and memory configurations.
