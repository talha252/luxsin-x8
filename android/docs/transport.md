# X8 Monitor · Android transport

For a first listening session, use the [EQ tutorial](../../docs/EQ-Tutorial.md). For a transaction review, start with [temporary listening](#live-eq), [applying a draft](#applying-a-draft-on-the-x8) and [activation](#enabling-peq). Each has different evidence of success.

## First connection

Use a trusted local network shared by the phone and X8. Follow [Remember your X8](../../GUIDE.md#remember-your-x8) for the first connection. An old address only prefills the field. A foreground `syncData` response with the expected model and numeric version commits the address. The counter alone is insufficient. The app stores a SHA-256 digest of a usable normalized Wi-Fi MAC privately on Android. The digest checks continuity across address changes. Plain HTTP cannot authenticate a device against impersonation.

Automatic startup is enabled by default for a paired X8. It binds the initial status check to the local Wi-Fi or Ethernet network (see [Network route and recovery](#network-route-and-recovery)) and verifies identity again before accepting a new address. A manual selection of a different unit needs an explicit confirmation and a fresh matching response within 60 seconds. A missing device ID permits manual address recall on an unpaired installation. A paired connection rejects a missing or mismatched ID on status reads and control preflights.

**Find X8** runs for up to 7.5 seconds in the foreground. During a four-second window it looks for labeled HTTP services via Android DNS-SD on API 33+, asks for `Luxsin-X8.local` via mDNS, and sends an SSDP root-device discovery request. It uses up to six filtered local candidates and verifies up to three at a time via read-only X8 status requests. It never enumerates the subnet, follows a device-provided URL or requests a router port mapping. Pausing cancels discovery. The [Luxsin guide](https://luxsinaudio.com/blogs/luxsin/connect-your-phone-to-a-luxsin-device) describes same-network search without specifying the protocol. Support for these announcements still requires a physical check.

For a recognized device, EQ archives and pending preview markers follow the identity and output. An upgrade retains access to the previous IP-based archive on the first successful pairing at that address.

The stock [Luxsin API](https://am.luxsinaudio.com/ota/202607/x8/4d2ab/README.md) uses unauthenticated HTTP. Another client on the LAN could still change settings. Keep this address private and off the public internet. Never use the monitor as evidence of electrical mute, a calibrated volume limit or successful recovery.

## Transport and UI boundary

The dashboard, lock screen dial and simulator load separate packaged assets. All three WebViews disable network loads, access to general local files, content providers, secondary windows and external navigation. The dashboard has a native bridge and no DOM storage. The non-exported simulator has DOM storage for its local lab state and no native bridge. Opening the simulator cancels an active dashboard read. Android 30 and newer apply system-bar, keyboard and cutout insets to the content area. The manifest targets API 35. The X8 client uses INTERNET. The separate [Android app updater](updates.md) uses a fixed GitHub endpoint, Android scheduling and system installation approval. Its native bridge accepts only named actions and returns a status snapshot. The simulator has no access to this bridge.

The dashboard passes a kind and the selected private IPv4 address. The native client constructs requests on port 80 from fixed operations. The only variable file path is a single validated filename under the public directory. The dedicated PEQ, volume and Controls actions use the same host restrictions. Hostnames, schemes, ports, paths, suffixes, leading zeros and final octets 0 or 255 are rejected. Only literal addresses in 10/8, 172.16/12 or 192.168/16 are accepted. Requests are bound to the local network described below. A VPN or client isolation may still prevent local connectivity.

| Bridge kind | Only allowed GET | Result | Maximum body size |
| --- | --- | --- | --- |
| counter | `/msgCount` | Integer | 256 bytes |
| state | `/dev/info.cgi?action=syncData` | Allowlisted status fields | 256 KiB |
| bluetooth | `/dev/info.cgi?action=syncData` | Transient connected Bluetooth details on explicit request | 256 KiB |
| peq | `/dev/info.cgi?action=syncPeq` | Normalized preset list and selected index | 2 MiB |

The client bypasses proxies, disables redirects and caching, requires HTTP 200 and accepts a single in-flight read. Connect and socket read timeouts are 2.0 and 3.2 seconds. A separate 8-second foreground deadline invalidates the pending callback and schedules disconnection. Each activity pause invalidates outstanding work. Delayed completions cannot revalidate a later session. Opening another address cancels the previous request. Private preferences store the selected IP, [dial units and optional speaker setup](levels.md#dial-display-and-reuse). Named EQ versions, notes, listening history and room traces use a separate [app-private library](library.md). Raw AI requests are never stored as preferences. Raw X8 responses, files fetched from the device and MAC addresses stay in native code. The separate library picker can pass user-selected backup or measurement text to JavaScript. An explicit Bluetooth request can return three bounded plain-text fields. They are excluded from status snapshots, logs, saved state and reports.

Both transmitted and decompressed data are bounded. Gzip is recognized from the body signature. Sync replies can be already-decoded UTF-8 JSON or Luxsin’s custom Base64 with optional padding. Invalid JSON, duplicate keys, nonfinite values, malformed UTF-8 and noncanonical encoding are rejected. A state reply must contain exactly the model string `Luxsin-X8` and an integer version from 0 through 4294967295. Firmware IDs gate optional fields and startup volume ranges. The UI keeps the reported numeric ID. Optional out-of-range enum values are omitted. Unknown names in a valid preset filter remain visible to the graph validator. If one preset is malformed, its slot stays in place with an unreadable marker. If the entire bank is malformed, the app rejects it. The read bridge rejects setting operations.

## Network route and recovery

Android can switch to mobile data while the phone remains connected to the X8’s Wi-Fi. The dashboard, lock screen dial, widget and discovery bind each request to a specific Android network.

1. When Wi-Fi or Ethernet is the default, the app uses that network.
2. When mobile data is the default or Android has no default, the app can use one unambiguous Wi-Fi or Ethernet connection. Multiple local candidates, a visible VPN or missing network information block this fallback.
3. When a VPN is the default, enter the X8 address manually to connect through that VPN. Automatic startup, the widget and **Find X8** stay offline. A local session cannot switch to the VPN. If the VPN changes or disconnects, reconnect manually.

Each job checks the network before every connection and before reporting success. Losing Wi-Fi never redirects the job to mobile data. If Wi-Fi returns with a new Android network ID, the paired dashboard or lock dial must verify the X8 identity with a fresh status read before using that network for controls. A device without a saved identity needs a manual connection after that change. [Routing rules](../src/com/lab/x8/X8DiscoveryRules.java) · [Tests](../tests/com/lab/x8/X8DiscoveryRulesTest.java)

Phone Wi-Fi often drops a single reply, especially with power saving. When a counter or status read fails with `offline`, `timeout` or `http` while the session is live, the dashboard repeats one full status read after 400 ms before reporting a loss. The repeat happens at most once per success, never during a pending change or its verification, and not after a failure that took 4 s or longer. Writes are never repeated. The 4.5-second counter and 30-second status freshness windows still gate every change, so a stale session cannot authorize a write during the repeat. A second failure reports the loss and backs off at 2, 4, 8 and 15 seconds. While the app is in the foreground, Android reports a returning Wi-Fi or Ethernet network, and a lost session is read again at once. Nothing is replayed after reconnection. While the session is lost, the banner offers **Retry** for an immediate read. After three failed reads in a row it also offers **Find X8**, which disconnects and runs the foreground search. A single match for the saved unit reconnects through the usual identity check. [Monitor contract tests](../../tests/check_monitor.mjs)

An unexpected fault inside a native job fails it at once as `invalid_data`, so the screen does not wait for the 8-second deadline. If Android stops or loses the page renderer, the screen is rebuilt with fresh session tokens rather than ending the app. A second loss within 30 seconds closes the screen. The app keeps a single private note of the last crash or renderer loss: time, exception types and app code locations only, never messages, addresses or device data. The read-only check report includes it as **Last app problem**. [Crash note tests](../tests/com/lab/x8/CrashNoteTest.java)

## Live EQ

The [offline tutorial](../assets/tutorial.js) reuses the curve editor with a 96 kHz example. Practice changes stay inside its dialog. It has no path to the transport or library. Entering practice from the editor turns Live off and preserves the draft. End a temporary preview before opening the tutorial there.

The [EQ editor](../assets/eq-workbench.js) and [advanced Live A/B](../assets/live-eq.js) share the [monitor queue](../assets/monitor.js) for variable XLR or headphones. The counter check must be less than 4.5 seconds old, status and bank less than 30 seconds old. The [native transaction](../src/com/lab/x8/PeqLive.java) reads the combined `GET /dev/info.cgi?action=sync` before and after a single operation, with a 2 MiB response cap. It compares the complete sanitized status except transient Bluetooth status. The counter may advance after the operation. Invalid or ambiguous banks, stale snapshots and conflicting writes block the change. Losing foreground, focus or unlock invalidates the operation. There is no command retry.

| Gesture | X8 request | Evidence returned |
| --- | --- | --- |
| Edited, Live preview, Original, Band or Blind A/B. Advanced controls include Hear B, Hear edit and Hear A. | `peqApply` under the selected preset name, with the draft or saved curve | HTTP success and an unchanged saved bank. The audible curve remains unobservable. |
| Create, duplicate or recover | `peqChange` with a fresh, normalized name | All prior rows in their original order plus exactly one new record. The selected row must be either the previous row or the new one. |
| Rename, move or delete | `peqRename`, `peqSoft` with updated selection, or `peqRemove` | Exact expected rows, order, contents and selection. Only user rows can be targeted. Rename and move require reported firmware ID 29 or higher. The selected row cannot be deleted. |
| Select | Fixed `GET /dev/info.cgi?action=setting&peqSelect=N` | The requested slot and unchanged preset contents. |

The first three rows use fixed-length form POST to `/dev/info.cgi`, with a single URL-encoded `json` field in Luxsin’s custom Base64 alphabet. The bridge cannot supply a URL, arbitrary command or raw HTTP body. Temporary commands require a single explicit PCM rate of 8–192 kHz, PEQ and active processing. Every non-bypass band in the saved selection and audition must be 20–20,000 Hz and below half the sample rate. A zero-gain peak still needs a valid frequency. A 16 kHz padding band therefore blocks audition at a 32 kHz rate.

The [curve editor](../assets/curve-editor.js) draws the original and edited filters before preamp at the same sample rate. A labeled 48 kHz reference lets the user inspect a draft when a usable rate is unavailable. It cannot authorize an audition. **Live** defaults to off. With Live on, a completed drag can send a temporary preview on release. Other deliberate edits such as bypass or undo can also send a preview. A cancelled drag restores the local snapshot. Numeric input waits for **Edited**. A saved phone version or AI EQ draft for a different output is available for local editing only. Selecting another source resets Live.

The editor keeps a copy of the original preset, the current X8 selection and a separate local draft. After Apply, **Original** can send the starting curve temporarily under the new selection. Restoring a preview always sends the current saved selection. A changed output, preset list or selection blocks writes from the old session. A pause stops Live and clears any pending continuation.

New manual curves allow one to ten bands, integer frequencies from 20 to 20,000 Hz, gain from −15 to +15 dB in tenths and Q in hundredths. The native client accepts peaks (type 4, Q 0.10–10.00) and low or high shelves (types 5 and 6, Q 0.10–0.71). Manual preamp ranges from −15 to 0 dB in tenths. Its attenuation must cover the sum of all positive gains plus 0.1 dB per nonzero shelf at Q 0.71, including cuts. This extra margin allows for shelf overshoot. A locally bypassed band goes to the X8 at zero gain. The draft retains its previous gain. Exact stored and archived curves can retain other supported types and automatic preamp.

For a compatible automatic-preamp preset the user can choose **Edit a manual copy** and check the proposed trim. The original retains its automatic setting. Unsupported filter types, precision or shelf Q require a different source or **New · Flat**. Changing source replaces the working draft. The [phone library](library.md) stores AI EQ recipes separately.

The client saves a possible-preview marker before audition, scoped to the saved X8 and output. A successful explicit restore clears it. It never replays on resume. For bank mutations, a matching preflight is followed by an atomic [pre-edit snapshot](../src/com/lab/x8/PeqVault.java). If the backup fails the mutation stops. Manual snapshots must match a native readback. The phone retains up to 32 separate snapshots across routes, with one manual and one pre-edit copy per route. At capacity a new route is refused. Restoring creates a new row. The check and POST are separate on stock firmware, so concurrent clients can still race.

### Band listening

The [Studio workbench](../assets/eq-workbench.js) selects a filter by its current index. The audition uses a temporary copy of the entire draft, the draft with that gain set to zero, or a one-filter copy. All three retain the draft preamp. A bypassed or zero-gain filter is ineligible. This auditions a filter’s effect on a full-range signal. It does not isolate a narrow slice of the input audio.

### Blind level matching

[Blind A/B](../assets/blind-test.js) randomizes the original and edited order for each trial. If a temporary preview is already active, both Band and Blind A/B first request the current saved selection. A failed restore stops the operation.

1. Use compatible manual curves at the same verified PCM rate. Lower each temporary preamp as needed to satisfy the conservative filter budget.
2. Evaluate filter gain at 512 logarithmically spaced midpoints from 20 Hz to the lower of 20 kHz and 0.49 times the sample rate. Average the linear power ratios, convert the mean to dB and add the preamp. This models equal energy per octave. It cannot establish equal loudness for a particular recording.
3. Lower the louder temporary curve’s preamp in 0.1 dB steps. Reject a pair if the remaining modeled gap would exceed 0.05 dB within the −15 dB preamp limit. Show the residual estimate and preserve the hardware volume.
4. Allow a choice after both auditions succeed. Reveal the mapping after the restore succeeds. End a trial without a vote if the state changes, transport fails, the session is interrupted, the curves have identical filter shapes or the device is simulated. A successful response confirms the command and saved bank state. Actual playback needs a listening check.

The [Studio history](library.md#studio-data) stays on the phone. A recovered draft or accepted [AI suggestion](ai-recommendations.md) cannot start an audition.

### Interrupted operations

| Observation | Recovery |
| --- | --- |
| Preview unconfirmed | Check the X8 and the current output. Follow the restoration message. Before a new selection, **Original** can restore the saved curve. After selection, use **Done** and confirm the restore prompt to return to the current saved sound. |
| Output, input, gain, selection or bank changed elsewhere | Check the device. Reopen the editor on the correct route and verify the starting selection. Refresh cannot transfer a draft to a different output. |
| Save acknowledged but selection unconfirmed | Read the bank again. Inspect the new row and current selection before another Apply. A matching row should be reused. |
| Backup failed before mutation | Check local storage and backup availability. The bank mutation stops before posting. |

## Single-setting controls

[Controls](../../GUIDE.md#x8-controls) reviews one value at a time. [API coverage](api-coverage.md) maps all 50 settings, 57 common fields and the diagnostic endpoints to their interface and verification rules. Both the dashboard and [native client](../src/com/lab/x8/X8Client.java) enforce bounds. Parameter names come from the native enum or dedicated volume and preset paths.

Review the current and proposed source in **Controls → Input**, then tap **Apply** to switch. Changing the highlighted input alone leaves the X8 unchanged.

The [Overview switches](../assets/quick-processing.js) accept a single tap for PEQ, tone, loudness, stereo width, crossfeed or effect. Turning PEQ on checks the selected bank entry through the [dedicated activation path](#enabling-peq). The other changes use `changeControl`. Each switch waits for readback. Stale readings, a pending audition, DSP or audio bypass, direct formats and unsupported routes prevent a change. Crossfeed requires headphones. The details panel shares its readings with **Activity → Audio**.

Routing, digital inputs, power and startup settings require an extra confirmation. The reviewed request must carry the matching confirmation flag. The device is queried again under the foreground deadline, with focus, session, identity and state checked before dispatch. The native comparison ignores transient Bluetooth status except for Bluetooth commands. A value with readback must match the target, with an updated counter permitted. A change of input, output or digital interface can also change the reported format. A missing ACK on an action without readback remains unconfirmed.

[Control fixtures](../tests/com/lab/x8/ControlTest.java) · [Interface guards](../../tests/ui_advanced.py) · [Device tools](../../tests/ui_device_tools.py)

## Choosing an existing preset

**Overview → Presets → Speech · Stadium · Music** reads the preset bank on demand. XLR uses LYD 5 targets and the headphone output uses T5 targets. The dashboard compares each recommended curve with manual-preamp slots. It sorts active peaking filters, preserves multiplicity and ignores bypass and valid zero-gain peak padding. Names alone never select a slot. A missing mode opens the [direct EQ review](#applying-a-draft-on-the-x8). When several other slots match, **Review** offers the first one for confirmation. The **Switch** action below requires a trusted tap in an unlocked, focused dashboard.

1. The dashboard requires fresh state and bank readings with matching counter, selection and PEQ flag. It snapshots the two slots, including names, Auto flags, preamps and all normalized filter fields.
2. Native code checks status, bank and status again. It checks the expected firmware ID, input, output, volume, reported gain and direct mode, PEQ flag, selected slot and counter. It verifies the original and destination slot contents. Fixed XLR output, unsupported routes and conflicting readings block the write.
3. A single GET to `/dev/info.cgi?action=setting&peqSelect=N` carries the zero-based slot. No automatic write retry. The dashboard reads status and bank again before claiming success. If confirmation fails, check the X8 before trying again. Another controller can still intervene between calls.
4. **Undo** uses the same checks in reverse and expires if the observed counter, route, audio state or either preset no longer matches. Selection does not edit presets, enable PEQ, change the volume setting or exit bypass. The resulting sound can still change.

## Measuring dial response

The dashboard defers background preset reads during a turn and coalesces pending curve refreshes on release. It continues checking state. Explicit EQ reviews and diagnostic reads retain priority. A turn can interrupt a background curve read. No new volume writes are issued after lift.

**Activity → Audio** summarizes up to 64 confirmed dashboard steps in memory using a monotonic clock. It shows the median and nearest-rank P95 of total request time and separate medians for preflight, setting and readback. These medians need not sum to the total median. UI scheduling, failures, widget and lock screen steps and physical audio latency are excluded. Activity recreation or a device change clears the samples. This view sends no diagnostic network requests.

## Changing volume

The [stock interface](https://am.luxsinaudio.com/ota/202607/x8/4d2ab/README.md) accepts an absolute volume setting. It documents no continuous turn command. A turn in X8 Monitor therefore needs repeated checks, and network latency limits how quickly the X8 can follow.

| X8 field | How the app uses it |
| --- | --- |
| `volume` | Reads the 0–200 setting, changes one position at a time and checks the result. Converts nonzero settings to [X8 dB](levels.md#following-the-volume-setting) for display. |
| `soundStep` | Shows the X8 knob preference in Activity and checks for changes during a turn. |
| `input`, `output`, `dacGain`, `dacVolumeDirect` | Detects changes in the audio path. Fixed speaker passthrough blocks the dial. |
| `vu`, `vuSensor` | The API describes meter appearance and offset. Neither supplies program levels. The phone visualizer needs a separate audio source. |
| `balance`, `bootSound`, tone and loudness settings | Dial gestures leave these alone. Use the separate controls for channel balance, startup volume and processing. |

The central knob accepts deliberate adjustments when live and adjustable. Turn the rim or slide vertically from the center for continuous steps, or use keyboard arrows for individual steps. A single turn can continue in either direction throughout the device range. A tap cannot jump to a value. A second touch or an interruption cancels the gesture. On the rim, the grip and mint arc follow the turn while the gold pointer tracks confirmed volume. The demo only changes its in-memory sample.

- Starting, reversing direction or resuming after more than 550 ms of rest takes at least 22° and 18 CSS pixels of arc travel or 28 CSS pixels vertically. Continuing in the same direction takes at least 12° and 10 CSS pixels of arc travel or 16 CSS pixels vertically. The dial uses net movement so small direction changes tend to cancel out. Mostly sideways center movement cannot trigger a step.
- The foreground UI rejects commands while a step or conflicting operation is in progress. The last status must be under 30 seconds old and a successful check under 4.5 seconds old. Each confirmed step permits fresh input immediately. While a step is in flight, the dial carries at most 60% of the travel needed for one further step in the same direction. Reversing while waiting clears this travel. Only fresh, trusted motion can trigger a further drag step. No timer, release or acknowledgement can send a trailing adjustment.
- Android serializes PEQ and volume requests. It rejects an old ID, a stale session, a different host or malformed input. A fresh status response must match the expected X8 model, version, input, output, volume and available counter, gain, direct-mode and knob-step fields. The app reads the optional `soundStep` (0–3, displayed as 0.5, 1, 2 or 3 dB for the X8 knob). Volume gestures leave this value alone and send one index step per request. **Controls → Advanced** can change the physical knob step separately. For speaker outputs with `dacVolumeDirect` 1 or 2, both the UI and native transport block volume writes. Android computes the new absolute value from the fresh index and a direction of exactly +1 or −1, checking the range 0–200.
- The sole volume setting is `/dev/info.cgi?action=setting&volume=N`. Even if its acknowledgement is lost, the app attempts readback within the remaining foreground deadline. The app makes no automatic write retry. Only matching status on the same route confirms a step. An uncertain outcome ends the gesture and triggers a status refresh.
- Losing focus, leaving Overview, detecting an external volume or route change, or losing the live connection cancels the gesture. Once a fresh reading returns, start a new gesture. A command already received by the X8 cannot be recalled. The stock protocol has no atomic conditional update. Avoid using another controller or the physical knob during a step.

[Overview and the lock screen](../assets/db.js) and the [widget](../src/com/lab/x8/DialReading.java) format adjustable indices 1–200 as `index / 2 − 100` dB. Zero shows a dash at minimum. Fixed speaker passthrough shows **Fixed**. The arc interpolates between indices 0, 120, 170 and 200 at 0%, 20%, 85% and 100% respectively. This gives −40 to −15 dB 65% of the sweep. These display coordinates never enter a volume request.

The index cannot establish acoustic level, hardware mute or a maximum listening level. Try the demo first. To verify a real device, use the current listening setting, confirm the output and decrease by one step if above zero. Check the front panel before continuing. This build was tested with a simulated bridge and in-memory HTTP responses. Device testing remains pending.

## Home screen widget

The [non-exported provider](../src/com/lab/x8/X8WidgetProvider.java) shares one paired X8 across launcher instances. [RemoteViews](../src/com/lab/x8/X8WidgetView.java) shows the last check time, route, X8 dB and six switches. A variable XLR reading (`output=0`, `dacVolumeDirect=0`) uses the local [LYD 5 model](levels.md#getting-an-estimate). Headphones (`output=2`) show T5 and the reported gain. RCA has no automatic model. The widget does not use the saved seat reading or the Overview unit preference. Tapping the dial opens the app for continuous movement. Resizing only repaints. Foreground status results update the widget. Android can request a read about every 30 minutes when reconnect is enabled. Explicit refresh works independently of that preference. Network requests require an unlocked, interactive phone and an active local Wi-Fi or Ethernet network without VPN or cellular transport.

Tapping the widget dial opens Overview without changing the level. A previously saved volume lock is ignored. The separate [lock screen session](#lock-screen-dial) uses its own authorization.

1. Each immutable command targets an installed widget ID and a single [display revision](../src/com/lab/x8/WidgetState.java). The provider marks the revision used before a write and accepts one job at a time, with a 7.5-second deadline. A mismatched, used or expired revision allows only a read. Expiry is 31 minutes on both wall and elapsed clocks.
2. Each [command](../src/com/lab/x8/WidgetCommand.java) checks the saved identity at the saved IP and compares the full sanitized status against the displayed snapshot. A changed status refreshes the widget. An unresolved audition on that output blocks writes. Processing switches require headphones or variable XLR.
3. A matching tap can toggle one processing flag. The widget accepts no volume commands. The native transaction performs its own preflight and readback. PEQ activation also requires the original selection and unchanged preset list after the command. The widget never retries a write. **Recheck** means the result is uncertain. A command already delivered can still take effect.

## Lock screen dial

The foreground dashboard issues a single-use in-memory ticket after confirmation on the unlocked phone. Only the non-exported LockDialActivity can claim it, within ten seconds. The controller requests display over the keyguard only after a valid claim. It never requests dismissal of the keyguard or a wake lock. The 30-minute lifetime uses elapsed realtime and includes sleep. There is no automatic restart.

The isolated page shows X8 dB with gain for the T5 when reported. It omits speaker estimates and has a volume-only bridge. It can read sanitized state, the counter and the current route’s saved reference, request a single signed step, cancel work, check time and language, and end the session. It receives no host, preset bank, credentials or clipboard access. Native code binds the saved host, firmware ID, input, output, gain, knob step and direct mode. Each step consumes the observation and needs a new one before the next step. Screen off, pause and loss of focus invalidate pending replies and require fresh status and a new gesture. Anyone holding the phone during an active session can adjust the volume. Route changes seen on a status read end the session. A request already received by the X8 can still complete.

## Applying a draft on the X8

**Edit EQ → Apply on X8**, AI drafts, saved preset selection and missing listening modes share the same [review](../assets/eq-setup.js). When auditioning an edit, tapping Apply first sends the saved curve and checks the response before opening the review. In the advanced comparison, use **Hear A** before applying. Only an explicit confirmation can start a persistent change.

The review refreshes status and the preset bank. For editor drafts it also binds the original selection, prior rows, PEQ flag, firmware ID, input, output, gain and direct mode. A conflict stops the operation. The changed band numbers compare filter positions, while preset reuse compares filter values without relying on order.

1. Compare active filters and manual preamp for the requested output. Ignore order, bypassed slots and valid zero-gain peaking padding. Count duplicate active filters. A shelf at zero gain is still compared. A locally bypassed shelf can therefore require a new preset even when an otherwise matching slot omits that shelf. A flat editor draft still requires matching manual preamp. Prefer the current preset when it matches. Otherwise, present the first match by name for review. Explicit saved preset selection checks the full chosen row, even if another slot has the same sound.
2. If no draft match exists, choose an unused name and submit a named `peqChange` with manual preamp. Verify the complete bank, including the exact new record and all prior rows in their original order. A failed automatic backup or full bank blocks creation.
3. Use the verified slot from readback. Firmware can insert a row anywhere and may already have selected it. Only if needed, issue a separate `peqSelect` with its own preflight and readback. The editor keeps the review open during verification. Losing the foreground or receiving an unconfirmed result prevents the next command. A later refresh cannot replay a write. A successful save can remain on the X8 even if selection fails.
4. **Return to original** requests a separate verified selection of the saved original. This leaves any newly created preset in the bank.

Selection and processing are checked separately. A confirmed active draft requires the requested filters and manual preamp, PEQ on, enabled audio and DSP, and supported reported PCM. A preset match can coexist with unconfirmed processing if a stored padding frequency exceeds the current PCM limits. The app cannot observe the audible signal.

## Enabling PEQ

In **EQ Studio → Presets**, **Compare EQ** or after applying a draft, check the output and selected name, then tap **Enable PEQ**. In **Edit EQ**, the activation review targets the selected saved preset and leaves the draft unapplied. The hardware selection can differ from both profiles in the comparison. Enabling PEQ leaves the output, DSP master, preset selection and filters unchanged. Demo and offline modes stay isolated.

1. Activation requires a live foreground session, readable selected slot, known output, explicit off flag, and status and bank both less than 30 seconds old. The app ignores scripted clicks. No connection, page visit, poll or resume triggers a setting.
2. Android checks the saved host and serializes the operation. Within one 8-second deadline it reads **syncData → syncPeq → syncData**. It checks model, version, output, slot, raw name and available counters. Missing selectors can be supplied by the other reply. Malformed or conflicting ones fail closed. If already on, the app proceeds to readback without sending a setting.
3. Only after these checks can the app send the fixed GET `/dev/info.cgi?action=setting&peqEnable=1`. No user data enters the path. There is no application-level retry. The X8 queues this change. Its response alone cannot confirm activation. The protocol offers no atomic conditional write, so a competing controller can still intervene.
4. Readback starts after 250 ms and checks up to three pairs of status and presets, 500 ms apart. A timeout or lost acknowledgement also triggers readback. **PEQ on** requires a matching observed flag. The app reports a changed target or an unconfirmed result when appropriate. Refreshing reads the device again. Leaving the app invalidates the session and cannot undo a command already received by the X8.

The [X8 maintains PEQ settings independently by output](https://luxsinaudio.com/products/x8). Allow about a minute for [automatic saving](https://luxsinaudio.com/pages/download-for-x8). If the flag is on but the sound is unchanged, inspect **Sound Effects Control → Bypass** on the display. The [X8 manual, pp. 11–12](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086#page=14) calls the separate switch **HP-EQ**. Native DSD and PCM above 192 kHz bypass processing. A modeled 48 kHz curve is independent of that hardware path.

## Overview

Connecting starts with status. **Load curve** and **Edit EQ** enable preset reads through the same serialized queue as the EQ and connected AI EQ screens. A new bank read runs immediately or after the pending read. While this mode is active, the foreground scheduler refreshes the bank after invalidation or 30 seconds. Moving to another tab ends this dashboard request. The EQ tab has its own activation. Returning to Overview can reuse a recent valid bank.

The miniature plot excludes preamp and uses the reported PCM rate where supported. For unknown rates, DSD and rates above 192 kHz, 48 kHz is labeled as a reference. A changed selection or counter, a failed read or a pause invalidates the bank. The dashboard hides the preview for stale, expired or unreadable data. The read-only connection check can also supply a fresh bank.

## Connection check

**Activity → Run check** takes over the existing single-request queue. The app cancels an outstanding poll, starts a fresh syncData read, checks msgCount and requests syncPeq only after the previous steps pass. A changed counter stops that check and triggers a status refresh. If a common counter is absent, only available selectors and ranges can be compared. Even a pass cannot establish an atomic snapshot. Each duration covers dispatch through the JavaScript callback.

The report lists outcomes and elapsed milliseconds for each attempted read, the raw firmware ID if available, preset totals, unreadable slots and the number of successful reconnections after failures in this session. A partial bank can pass transport validation and still show **Review**. **Last check** is a snapshot. The header shows current reachability. A failure on the first read leaves a diagnostic on the connection screen. An interrupted test is marked paused. A new check replaces the result. The demo never generates a live report.

The report generator uses fixed status codes and numbers. A separate native validator limits clipboard text to that format. **Copy report** copies the diagnostic. AI EQ has separate copy operations for a user-reviewed request and a generated Batch Edit block. The app never reads the clipboard programmatically. If the clipboard is unavailable, the user can select the text manually. Reports are never written to preferences. Other applications with access to the system clipboard may see copied text.

When a preset read fails due to timeout or loss of connectivity, the app clears the comparison, marks the dashboard stale and rechecks status with backoff. After successful revalidation, it retries the preset read once if the EQ screen is still visible or Overview is still requesting the curve. A second failure requires an explicit preset refresh or reopening the view. Malformed data and unsupported endpoints stay on manual retry.

## Bridge contract

| Dashboard call | Behavior |
| --- | --- |
| `X8.getAddress()` | Returns a prefilled private address. |
| `X8.savedLink()`, `X8.setAutoConnect(enabled)` | Return the saved address and flags or set the local launch preference. |
| `X8.connectAddress(host, id, mode)` | Verify a manual, saved or confirmed replacement connection before committing it. |
| `X8.findX8(id)` | Resolve local announcements. The callback returns verified addresses and a match flag. |
| `X8.read(host, kind, id)` | Sends only an approved read for the saved host. The callback is `window.x8Reply(id, ok, data)`. A failure contains only a fixed error code. |
| `X8.deviceTool(host, id, expected)` | One fresh status check followed by an identity comparison, a bounded native download, or a confirmed counter notification with readback. |
| `X8.getDialUnit()`, `X8.setDialUnit(unit)` | Read or save the Overview display mode on the phone. `auto` means X8 dB. The other choices are `percent` and `index`. |
| `X8.getListeningProfile()`, `X8.setListeningProfile(json)` | Read or save LYD 5 distance, sensitivity, reference voltage, music level and trim for Overview and the widget. |
| `X8.getSeatReference()`, `X8.setSeatReference(json)` | Read, save or forget a local [seat reference](../assets/seat-memory.js). The record contains a schema version, measured SPL, reference X8 dB and a consistency check for the setup and EQ. |
| `X8.getSpeakerSetup()`, `X8.setSpeakerSetup(text)` | Read, save or forget a separate two-point speaker setup for manual reuse. |
| `X8.getUsual(key)`, `X8.setUsual(key, volume)` | Read, save or clear a local marker for the selected route. No X8 request. |
| `X8.liveEq(host, id, expected)` | One foreground audition, restoration, creation, selection, rename, move or deletion with native checks. |
| `X8.previewPending(output)`, `X8.eqBackup(output, manual)`, `X8.saveEqBackup(output, bank)` | App-private state for the current X8 and output. No network requests. |
| `X8.selectPeq(host, id, expected)` | Checks the expected state and both saved slots and requests one selection. The dashboard verifies the result separately. |
| `X8.getVolumeTiming()` | Returns aggregate counts and durations in milliseconds for the current dashboard session. |
| `X8.changeControl(host, id, expected)` | Checks the selected control and the full sanitized snapshot, then returns a verified state or a fixed error. Available only on the dashboard. |
| `X8.stepVolume(host, id, expected)` | Validates a signed step and the expected route and volume, performs one preflighted change and returns verified status or a fixed error. |
| `X8.enablePeq(host, id, expected)` | Checks the expected version, output, preset slot, name and optional counter. Returns an acknowledgement or a fixed error through the read callback. Fresh observations determine the displayed state. |
| `X8.copyReport(text)` | Copies a strictly formatted report in the foreground, returning false if validation or clipboard access fails. |
| `X8.copyDesign(text)` | Copies a bounded EQ request or a ten-band Batch Edit block in the foreground. |
| `X8.getRecipe(device)` | Reads a legacy private preference only for the initial 0.11 migration. |
| `X8Files.load()`, `X8Files.save(text)` | Read or replace the private library snapshot. No caller-provided paths. |
| `X8Files.pick(kind)`, `X8Files.exportBackup(json)` | Opens Android’s local picker for a backup or left or right measurement. File transfers run off the UI thread. |
| `X8.stop()` | Invalidates pending work. The UI clears its outstanding request on disconnect. |
| `X8.openLockDial(expected)` | Offers a temporary dial for the verified route after unlocked confirmation. |
| `X8.openEqEditor(output)` | Opens the stock controller at the saved private host after a fresh output check. The in-app **Edit EQ** dialog uses the live EQ bridge above. |
| `X8.openSimulator()` | Opens the offline activity. Use Android Back to return. |

When defined, `window.x8Lifecycle(false)` and `window.x8Lifecycle(true)` inform the dashboard of foreground changes. The native client also independently refuses reads while the dashboard is paused. The simulator exposes none of these methods.

## Tests

[Widget transactions](../tests/com/lab/x8/WidgetCommandTest.java) check that the widget rejects volume commands and exercise all six switches, stale snapshots, conflicting state and lost confirmation. [Overview switches](../../tests/ui_quick_processing.py) use synthetic replies in English and Turkish. Check widget sizing, refresh and tap behavior on the actual launcher with the paired X8.

[Live EQ transport](../tests/com/lab/x8/PeqLiveTest.java) simulates shelf headroom, encoded POSTs, lifecycle interruption, name collisions, archived curves and state conflicts. [Backup tests](../tests/com/lab/x8/PeqVaultTest.java) check snapshot storage and validation. [Editor integration](../../tests/ui_workbench.py) and [advanced Live A/B](../../tests/ui_live_eq.py) check UI gestures with a simulated Android bridge in English and Turkish.

[PeqSelectTest](../tests/com/lab/x8/PeqSelectTest.java) exercises offline selection cases. [VolumeTimingTest](../tests/com/lab/x8/VolumeTimingTest.java) checks timing samples and aggregation. [Mode tests](../../tests/ui_modes.py) and [audio panel tests](../../tests/ui_processing.py) use simulated devices in English and Turkish.

[Native session checks](../tests/com/lab/x8/LockDialSessionTest.java) exercise ticket lifetime, stale data and route checks. The [dial UI](../../tests/ui_lock_dial.py), [EQ matching](../../tests/check_eq_match.mjs) and [direct EQ application](../../tests/ui_eq_setup.py) checks use simulated inputs. Verify screen off and wake on the Honor, a single downward step on the X8, and actual HP-EQ readback before relying on the result.

[VolumeStepTest](../tests/com/lab/x8/VolumeStepTest.java) covers offline cases including range limits, route changes and lost acknowledgements. [Queue tests](../../tests/check_volume.mjs) check serialization. [Gesture tests](../../tests/ui_dial.py) cover continuous turning beyond eight steps, pointer and keyboard controls, pause and interrupted changes. [Motion tests](../../tests/ui_dial_motion.py) replay jitter, sustained turns, slides and pauses against a simulated bridge. [Layout tests](../../tests/ui_compact.py) check viewport fit in English and Turkish.

Run `python3 android/tests/run_native.py` with the Android SDK to check the native suites together. The [runner](../tests/run_native.py) also accepts `--api` for a local vendor reference.

The standalone transport suite uses an in-memory fake HTTP connection whose `connect()` fails if called. For a repeat run, start in the source bundle root with a JDK and an empty output directory. Compile the platform-independent classes and the test using `javac -encoding UTF-8 -d build/test-transport android/src/com/lab/x8/Json.java android/src/com/lab/x8/X8Identity.java android/src/com/lab/x8/X8Client.java android/src/com/lab/x8/PeqLive.java android/src/com/lab/x8/X8Protocol.java android/tests/com/lab/x8/TransportTest.java`. Then invoke `java -cp build/test-transport com.lab.x8.TransportTest` to run the fixtures without a device.

The suite checks synthetic counters, response parsing, filtering, redirect rejection, malformed data, timeouts, cancellation, private address validation and clipboard filtering. Installation, physical-device lifecycle, actual response schemas and LAN reachability from Android still require a device test.

[PeqEnableTest](../tests/com/lab/x8/PeqEnableTest.java) runs separate offline checks against scripted connections. [Queue tests](../../tests/check_monitor.mjs) and [touch tests](../../tests/ui_peq.py) cover acknowledgement without a change, delayed effects, loss of focus, a changed output and pinned references. The [rear panel tests](../../tests/ui_soundware.py) exercise all 13 switch positions with no device requests.
