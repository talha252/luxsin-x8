# Luxsin X8 · Android, API and firmware development plan

[Roadmap](../ROADMAP.md) · [Engineering handover](../HANDOVER.md) · [Quality checks](../QA.md) · [Monitor guide](../GUIDE.md) · [EQ tutorial](EQ-Tutorial.md)

Reviewed 20 December 2026. X8 Monitor v0.28.0 (2800) adds output-specific suggestions, optional ChatGPT review and Live EQ timings to [EQ Studio](../GUIDE.md#edit-and-apply-eq). The separate Android app retains the [microphone rack](../android/docs/visualizer.md#audio-rack) and launch checks introduced in v0.26.0. The [original feed](../distribution/android/stable.json) remains at [v0.24.1](../CHANGELOG.md#v0241--18-december-2026). The [release history](../CHANGELOG.md) distinguishes delivered builds from candidates. Firmware lab versions are independent.

| Track | What exists | Next decision |
| --- | --- | --- |
| Android on stock X8 | A local HTTP client, widget, icon-based controls, touch EQ and verified bank operations. | Verify local routing, continuous turns and [migration](../android/docs/MIGRATION.md). Compare real X8 readback with the phone. |
| Phone audio | Playback visualization, a foreground microphone rack, loudness history and optional one-point calibration. | Check Honor microphone routing and gain, reference stability, clipping indicators and capture interruption. |
| Offline controller research | An [embedded recovery simulator](../GUIDE.md#offline-firmware-lab) and a [standalone display lab](display-port.md). | Reproduce the separate power-loss work and resolve [hardware identity](hardware.md) and [recovery](stock-recovery.md) before any bench trial. |

Keep the retail unit on owner-reported **1.0.31.0**. No custom firmware has run on it. The stock API offers no documented way to load our code, draw arbitrary pixels on the device or prove electrical mute.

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
| Offline comparison | In both public 1.0.31.0 and 1.0.34.0 controller applications, the earlier lab identified the documented `/dev/info.cgi`, `/msgCount`, `syncData`, `syncPeq` and the custom Base64 alphabet. Both decompressed applications matched their recorded SHA-256 hashes. | A matched string cannot confirm runtime behavior. No phone or X8 was contacted. |
| Existing lab | The C simulator exercises startup policy and output permission. Its offline reader can parse a saved status body and report six selected fields. | The reader only processes files. Real responses, knob behavior, control latency and electrical states remain untested. |

## 3. Current Android design

[API coverage](../android/docs/api-coverage.md) maps 50 setting names and 57 common fields. That count describes the documented surface. A particular device may omit fields, reject a write or implement a different range. Emit only validated state and make a missing capability visible. Never send a speculative write to discover support.

### Installations and updates

The [builder](../android/BUILD.md) uses `--side-by-side` to assign `com.talha252.x8monitor` and its own provider at link time. The Java namespace stays `com.lab.x8`. The new package has isolated Android storage. Version 0.25.0 needs one manual upgrade in place. From v0.26.0 the app checks the public [release manifest](https://github.com/talha252/luxsin-x8/releases/latest/download/X8-Monitor.json) at launch, or when the user selects **Check now**. It needs no token or scheduled background job. Verify size, digest, package, version and signing identity before offering installation. The user initiates the install and approves it in Android.

Keep the original v0.24.1 feed, APK and checksums for `com.lab.x8` unchanged. Verify the source and unsigned build independently of the owner-approved signing job. [Release procedure](../android/BUILD.md#optional-public-release)

### Read, compare and refresh

| Operation | Current use | Limit of the evidence |
| --- | --- | --- |
| `GET /msgCount` | Foreground refresh hint about once per second. Refresh state on change, reconnect, foreground return and a periodic cross-check of about 30 seconds. | A quiet counter can miss changes. It cannot validate identity or a complete preset bank. |
| `GET /dev/info.cgi?action=syncData` | Validate the model and numeric version. Keep supported status fields and observation time. Isolate optional Bluetooth details behind an explicit request. | A familiar IP can belong to another unit. Use the saved identity where available. |
| `GET /dev/info.cgi?action=syncPeq` | Load the bank, selected index, PEQ enable state and counter on demand. Validate embedded filters separately. | Never renumber valid slots around an unreadable row. An ambiguous bank blocks edits. |
| `GET /dev/info.cgi?action=sync` | Read combined state and bank before and after a native EQ transaction. Compare the relevant fields and bank against the reviewed snapshot and expected result. | Another controller can intervene between calls. Stock HTTP supplies no atomic compare-and-set. |

[Transport](../android/docs/transport.md) defines response limits and discovery. The native decoder accepts bounded plain or compressed sync data, UTF-8 JSON or the vendor's Base64 encoding. It rejects duplicate JSON keys and invalid framing. Never expose raw replies to the WebView or store them in test reports. Reject late callbacks after loss of foreground or a device switch. Back off on read failures and do not replay commands.

### Change one thing at a time

The foreground app stages an intent in [monitor.js](../android/assets/monitor.js). [X8Client](../android/src/com/lab/x8/X8Client.java) limits requests to supported operations and checks live state. [Controls](../GUIDE.md#x8-controls) covers input, output, processing, gain, display and other settings with operation-specific review and eligibility checks. Input selection must show current and target names and require a separate **Apply**. The six Overview switches have their own direct path. A command without readable state cannot be labeled verified.

| EQ intent | Stock operation | Required result |
| --- | --- | --- |
| Listen or restore | `peqApply` with the selected name | The bank and selection remain unchanged. A response cannot identify the audible curve. |
| Keep an existing match | Select via `setting&peqSelect=N` if needed | Confirm the target slot, full curve and unchanged bank. Reusing an already selected match needs no selection write. |
| Keep a new edit | `peqChange` using a fresh name, then select if necessary | Preserve every prior row in order. Find exactly one new matching row, even if inserted away from the end. Verify selection. |
| Manage a user row | `peqRename`, `peqSoft` for move, or `peqRemove` | Only an explicit manager operation may target the existing row. Check all expected rows, order and selection. |

The EQ POST operations use a fixed endpoint and a single encoded `json` form field. [PeqLive](../android/src/com/lab/x8/PeqLive.java) checks the transaction. [PeqVault](../android/src/com/lab/x8/PeqVault.java) stores the pending-preview marker or the pre-edit snapshot. A failed backup stops a mutation. A failed readback after a write has an unknown outcome. Re-read before deciding what to do next. At 50 rows, reuse a match or stop. Never overwrite a preset to make room.

### Recover a lost connection

This version incorporates [PR #2](https://github.com/talha252/luxsin-x8/pull/2). Bind a job to one local network, including when Android prefers mobile data. Stop on route change and verify the unit again before control resumes. Respect the default VPN. A transient failed read can trigger one extra status check. A failed write requires readback and a new user decision. [Network recovery](../android/docs/transport.md#network-route-and-recovery) covers routing limits, Retry, discovery and page recovery.

Rebuilding the page must invalidate previous session tokens. Keep only one local diagnostic note with the time, failure type and code locations. Exclude exception messages and device data. Validate the note against the native copy before clipboard export.

### Keep the draft, selection and listening state separate

1. **Draft.** Capture the opening selection as A. Edit B locally. The current selection can later change without redefining A. Manual curves use one to ten bands, 20–20,000 Hz, ±15 dB gain, peak Q 0.10–10.00 or shelf Q 0.10–0.71. Manual preamp runs from −15 to 0 dB. Cover the sum of positive gains plus 0.1 dB for each nonzero shelf at Q 0.71. Model limits cannot establish measured headroom.
2. **Audition.** Live starts off. A completed drag with Live enabled can preview on release. Deliberate band actions may also preview. Numeric edits wait for **Edited**. Require a recent check under 4.5 seconds and state and bank under 30 seconds, a valid output, active processing and PEQ, supported PCM at 8–192 kHz and active bands below Nyquist. A 48 kHz reference plot cannot authorize playback.
3. **Apply.** Restore the saved selection after a preview before reviewing the target. Verify the device, output, selection and bank again. Match all relevant curve parameters, including preamp. Use a new name if needed. Handle PEQ enable separately. **Return to original** reselects A after verification. It leaves the new row intact.
4. **Recover.** Invalidate outstanding work when the app loses focus, the phone locks or the device identity or state becomes invalid. A marker records that a temporary audition may remain. Confirm the device, route and saved selection, then explicitly restore. See the [tutorial](EQ-Tutorial.md) and [transaction rules](../android/docs/transport.md#live-eq).

### Display and control limits

- The reported output is 0 XLR, 1 RCA, 2 headphones or 3 XLR + RCA. Apply the LYD 5 profile to variable XLR and the T5 profile to headphones. A profile label cannot identify the physical speaker, plug or headphone model.
- Preserve the raw volume index 0–200. For 1–200 display `index / 2 − 100` dB. Treat zero as the minimum. The owner's reference at 68% is index 136, or −32 dB. The dial's travel is intentionally nonlinear. Confirm other points against the panel. Continuous gestures have no app volume lock or per-touch step ceiling. Send one checked index step per command, stop on release or interruption and never raise volume to match an EQ. Fixed output bypasses volume.
- Treat the −6 dB LYD 5 sensitivity switch as a speaker model input. It does not change the X8 dial. Show T5 gain, with headphone SPL estimation confined to the manual calculator. A speaker estimate, a linked seat reading and a measured frequency response answer different questions. See [listening levels](../android/docs/levels.md).
- Preserve the signal format separately from PEQ enable. Native DSD and PCM above 192 kHz can bypass processing. A changed selection proves neither an audible change nor persistence after restart. Earlier vendor notes describe delayed per-output persistence. A saved bank snapshot covers only the known preset data.

### Phone microphone and playback meters

The [audio rack](../android/docs/visualizer.md#audio-rack) and the playback visualizer have separate signal paths. Enter the rack in Demo. Request permission only for an explicit microphone start. Process mono microphone samples locally and pass the UI numerical levels, band data and session state. Clear input history and the calibration offset when capture ends. A return from the background must never resume the mic on its own.

LUFS and dBFS refer to the digital signal at the microphone. Use an A-weighted reference sound level meter to estimate room dB(A) for the current session. The estimate is independent of the speaker model, EQ draft, X8 setting and headphone calculator. A steady reference alone cannot calibrate a frequency response.

## 4. Development sequence and evidence

| Scope | Engineering decision | Evidence before claiming the result |
| --- | --- | --- |
| v0.24.1 maintenance | Keep the workbench, local practice, tutorial, localization, examples and native checks consistent. | [QA](../QA.md) records what ran, what failed and what still needs hardware. Verify read-only startup, cancel, exact match, new preset, backup and reconnect fixtures. |
| v0.25.0 separate app | Use one graph, a numbered band selector and one axis per drag. Keep Live off by default. Preview on release when enabled. | [Touch tests](../tests/ui_touch_eq.py) cover direction, cancellation, undo and release. Check fine adjustments, crowded bands and return to the original on real hardware. |
| v0.26.0 audio rack | Meter microphone input, simplify controls and update on launch. | Validate loudness and peaks with known signals. Check denied permission, interruption, reference reset, long dial gestures, both locales and rejection of a mismatched APK. Verify signed downloads separately. |
| [v0.27.0 EQ Studio](../GUIDE.md#edit-and-apply-eq) | Keep the original, local draft, audition and saved selection distinct. Support pinch and pan, three rulers, graph themes, band listening, headroom review, local history, AI review and blind comparison. | Demonstrate one undo step for a gesture or an accepted suggestion. Verify no write on navigation or draft recovery, attenuation-only matching, separate histories, interrupted-trial rejection and explicit restore. |
| Listening follow-up | Measure Live latency and test preference quality with the same passages and settings on each output. | Separate client timings from audible latency. Include rapid edits, app pause, process death, route changes and lost readback. |
| [v0.28.0 Assistant](../android/docs/ai-recommendations.md) | Adapt recommendations to overlapping filters, keep ChatGPT optional and move validated dispatch ahead of the redraw. | Check interrupted trial recovery, cross-output draft isolation, recipe-only import, timing counters and separate estimates for each phase. |
| Proposed v0.29 | Extend Room import into a measured LYD 5 correction workflow. | Validate paired traces across positions, confirm repeatable peaks, bound proposed cuts and compare fresh measurements after applying. |

The [roadmap](../ROADMAP.md) carries the full acceptance cases. For a low-impact live check, use the front panel to move brightness one step and restore it. Observe the dashboard, disconnect the phone from Wi-Fi, confirm stale state, then reconnect. Verify that no setting was sent during recovery. Keep simulation, live readback, listening and electrical measurements separate in the results.

## 5. Deferred API proposal

These endpoint names are proposals for a future authenticated service. They are absent from the stock X8 API and from today's Android client. First validate the state and command contracts inside the app. Consider a service only when more than one client needs it.

| Proposed operation | Contract | Failure behavior |
| --- | --- | --- |
| `GET /v1/capabilities` | Report model, version, available fields and separate read/write support per operation. | Unknown firmware defaults to observation only. Never discover a feature by changing it. |
| `GET /v1/state` | Return typed JSON with session ID, local revision, observation time, freshness and source. Include raw values alongside validated labels. | Mark stale after missed reads. Never invent a mute state or show the last known output as current after disconnect. |
| `GET /v1/peq` | Return read-only preset snapshots with stable local fingerprints, typed filters and validation warnings. | Preserve unknown filter types locally and mark the preset unsupported for editing. |
| `GET /v1/events` | Publish change events to the UI. On stock X8 the adapter polls the counter. A future service could use server-sent events. | A missing revision triggers a fresh snapshot. Avoid replaying control commands. |
| `POST /v1/commands` | Accept an allowlisted operation with a unique request ID, expected revision, expected route and expiry. Serialize changes per device. | Reject stale or unsupported intents. On a timeout, read back state. Never blindly replay a change. |
| `GET /v1/commands/{id}` | Distinguish queued, sent, observed, conflicted, unknown and rejected. | HTTP success alone never marks a command applied, saved or electrically safe. |

The phone adapter can validate its own requests. It cannot add authentication to Luxsin’s listener or prevent another client on the LAN from sending requests directly. If a network service becomes useful, require local pairing, encrypted connections and separate read/control permissions. The future on-device API should enforce those checks itself and reserve GET for reads.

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

The original 0.4.0 firmware lab baseline included an offline browser simulation, a local status parser and draft vendor questions. Its trial and confirmed checks use 30 and 3 simulated seconds. Each audio acknowledgment has a 250 ms limit. Real timing still requires measurements. No vendor inquiry, firmware installation or live API request was made for this plan.

- [Luxsin X8 API reference](https://am.luxsinaudio.com/ota/202607/x8/4d2ab/README.md) — operations, field types, encoding and PEQ caveats.
- [Luxsin’s developer announcement](https://forum.zidoo.tv/index.php?threads/luxsin-x8-api-now-available.103689/) — supported uses and Wi-Fi transport.
- [X8 manual, printed pages 25–27](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086#page=28) — Mobile Control and browser access. See printed pages 6 and 12 for reset and DSP bypass.
- [X8 downloads and release history](https://luxsinaudio.com/pages/download-for-x8/) — public 1.0.31.0 and 1.0.34.0 packages, delayed settings persistence and headphone protection.
- [ITE family overview](https://soc.ite.com.tw/upload/2020_07_142/ITE~AP~SoC~IT986x~Series~Introduction-EN-2020061620200721135452.pdf#page=7) — processor family and memory configurations.
