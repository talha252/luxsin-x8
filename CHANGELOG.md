# X8 Monitor release history

[Project home](README.md) · [Original feed](distribution/android/stable.json) · [Migration](android/docs/MIGRATION.md) · [Roadmap](ROADMAP.md)

The original app reads the stable feed on main. Its published entries record promotion and verification. The separate app started with manual updates and checks public releases on launch from v0.26.0. A source change or a build alone does not establish delivery.

## v0.28.0 · 20 December 2026

**[Published](https://github.com/talha252/luxsin-x8/releases/tag/v0.28.0)** · AI EQ Assistant · 2800 · [Signed build](https://github.com/talha252/luxsin-x8/actions/runs/50579200961) · [Verification report](reports/Android-v0.28.0.md) · [Release notes](android/releases/v0.28.0.md)

- Explain each proposed band against the current T5 or LYD 5 draft. Reduce or skip changes the existing filters cover. Keep any subset in one undoable edit.
- Optionally copy a reviewed request to ChatGPT and import the goals through the [MCP recipe format](mcp/README.md). The phone recalculates every edit.
- Send a valid Live change before the final graph redraw, prepare readback off the UI thread and show [per-stage timings](GUIDE.md#live-eq).
- Keep imported drafts out of the other output’s history after a route change. Require explicit recovery when a volume change interrupts a blind preview.

## v0.27.0 · 20 December 2026

**[Published](https://github.com/talha252/luxsin-x8/releases/tag/v0.27.0)** · EQ Studio · 2700 · [Signed build](https://github.com/talha252/luxsin-x8/actions/runs/50573232642) · [Release notes](android/releases/v0.27.0.md) · [Quality checks](QA.md)

- Browse presets, edit a working copy and review local AI suggestions from [one workspace](GUIDE.md#edit-and-apply-eq). Accept a subset of the proposed bands as one undoable change.
- Enlarge the graph, pinch to zoom, pan with two fingers and switch among frequency, gain and Q rulers. Choose a theme, inspect individual curves and compare modeled headroom with conservative preamp requirements.
- Try one band in context. Use [blind A/B](GUIDE.md#blind-comparison) to compare the original and edited curves with estimated level matching. Hardware volume stays fixed.
- Resume an interrupted edit, save named snapshots and undo or redo during a session. The [phone library](android/docs/library.md), snapshots and X8 bank are separate.

## v0.26.0 · 20 December 2026

**Published** · 2600 · [GitHub Release](https://github.com/talha252/luxsin-x8/releases/tag/v0.26.0) · [Signed build](https://github.com/talha252/luxsin-x8/actions/runs/50560607786) · [Verification report](reports/Android-v0.26.0.md)

The live update reader verified the 775,886-byte APK and its SHA-256 `d1e5fc8e0c9cc24c46e0f7ba0d669a70f295a471d6347c48f12dce1c41f02dbb`. Its signing certificate matches v0.25.0.

- Open the [audio rack](reports/rack-26.png) for three LUFS windows, RMS and peak meters, estimated true peak, clip hold, 30-second history and a [72-band spectrum](reports/spectrum-26.png). The microphone starts on tap. A reference sound level meter enables a temporary dB(A) estimate.
- Browse [icon-based settings](reports/controls-26.png) with current values in English and Turkish. The volume dial follows verified X8 responses without a lock button, artificial delays or an eight-step gesture limit.
- The [new update channel](android/docs/updates.md) checks public GitHub Releases only when the app opens or on explicit request. Android installation requires approval. Upgrade v0.25.0 in place once. Keep the separate original app and its v0.24.1 feed.
- [Release notes](android/releases/v0.26.0.md) · [Previews](reports/README.md) · [Test results](QA.md)

## v0.25.0 · 20 December 2026

**Published** · version code 2500 · [GitHub Release](https://github.com/talha252/luxsin-x8/releases/tag/v0.25.0) · [Signed build](https://github.com/talha252/luxsin-x8/actions/runs/50556580627) · [Verification report](reports/Android-v0.25.0.md)

- [EQ presets](reports/eq-home-25.png) shows the selected curve and opens a picker with miniature graphs. Browsing a preset keeps playback unchanged. Choosing a preset on the X8 still requires review.
- In the [editor](reports/eq-editor-25.png), tap a band number and swipe on the graph. The first direction locks the gesture to gain or frequency. Tap the value and use the ruler for 0.1 dB or 1 Hz steps. Open **More** for exact values and band settings.
- The [silent lesson](docs/EQ-Tutorial.md) uses the same editor. Live stays off when opening a draft. An interrupted gesture restores the previous values.
- [Visualizer PR #1](https://github.com/talha252/luxsin-x8/pull/1) adds 11 themes, 10 palettes and four meter styles. A source change clears held bars and lamps. The hybrid panel updates the X8 status even with the demo paused.
- [Connection recovery from PR #2](https://github.com/talha252/luxsin-x8/pull/2) keeps local requests on Wi-Fi or Ethernet when mobile data takes over. The dashboard can retry a short failed read, offers **Retry** and **Find X8**, and never replays a change. A [local diagnostics note](GUIDE.md#checking-a-connection) can identify the last crash or page loss.
- The separate package `com.talha252.x8monitor` uses manual updates and its own storage. [Export the EQ library](android/docs/MIGRATION.md) before changing installations. The original `com.lab.x8` feed remains at v0.24.1.

**Verified download** · 746,952 bytes · SHA-256 `e532912c49cb25a9eaca295f302cf4d18907a24ee42ff0eab4db29f4398f87c1`. Both APK signature checks passed. The original app remains on its own feed. See [QA](QA.md) for device checks.

## v0.24.1 · 18 December 2026

**Published** · version code 2401 · [Source](https://github.com/talha252/luxsin-x8/commit/661a43fee4b8f239dacbf7ecf2a345152d42eca2) · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/028b1d35b031e86546ff48daf4008348ea050dac) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50325280738)

- Open **EQ tutorial** from [Welcome](reports/welcome-0241.png), **… → Soundware** or the book in the [editor](reports/editor-0241.png). [Practice in English](docs/EQ-Tutorial.md#practice-offline) or [follow the Turkish guide](docs/EQ-Tutorial.md#türkçe-rehber). Try a cut, adjust headroom, compare A/B and rehearse creating and reusing a preset. The lesson stays silent and makes no X8 or library changes. Opening it from the editor preserves the draft and switches Live off.
- Interrupted drags now roll back. The editor blocks conflicting actions and clears stale preview indications. Review recognizes both fixed XLR modes. The app checks PCM and filter limits before it reports processing. Verified presets appear in the source list.
- Reusing a verified update refreshes its release notes. The welcome screen keeps the book, AI EQ and library together. Updated the [development plan](docs/Luxsin-X8-Development-Plan.md), [roadmap](ROADMAP.md), [handover](HANDOVER.md), [QA](QA.md) and [evidence index](reports/README.md).

**Verified delivery** · 709,959 bytes · SHA-256 `233b5e004b9c65c009e6a0a51f39c892ea9a353ae53a51cc80d538e29ff48fb5`. The retrieved feed and APK matched the candidate byte for byte, including the original signer, version and packaged assets. The shipping Android reader and a simulated v0.24.0 updater accepted them. All 32 packaged browser suites and 21 Java suites passed. Installation, audible playback, launcher layout and persistence on a real X8 remain unverified.

## v0.24.0 · 18 December 2026

**Published** · version code 2400 · [Source](https://github.com/talha252/luxsin-x8/commit/f355dfea2bce24f6dcd9b3ae586dd13532603546) · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/15f10d1384ea9661b1c01845afcd4eab29f1e856) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50317504975)

- Tap the graph or **Edit EQ** on [Overview](https://github.com/talha252/luxsin-x8/blob/f355dfea2bce24f6dcd9b3ae586dd13532603546/reports/overview-0240.png) to edit a copy of the selected X8 preset. The preset name opens the browser. **Compare EQ** is under **EQ presets**. The same [editor](https://github.com/talha252/luxsin-x8/blob/f355dfea2bce24f6dcd9b3ae586dd13532603546/reports/editor-0240.png) opens from a saved X8 row, AI design or saved phone version.
- Drag a point or enter frequency, gain and Q. Compare the original and edited curves, bypass individual bands, undo edits or reset the draft. Edit peak filters and low or high shelves. Compatible automatic preamp presets offer a manual copy. [Filter limits and headroom](android/docs/transport.md#live-eq)
- **Live starts off.** Tap **Original** or **Edited** to compare. With Live on, releasing a dragged point sends one valid temporary preview. After typing, tap **Edited** to listen. The X8 can report the saved selection but cannot confirm which temporary curve is audible.
- [Apply on X8](https://github.com/talha252/luxsin-x8/blob/f355dfea2bce24f6dcd9b3ae586dd13532603546/reports/apply-0240.png) restores an active preview before review. Confirm to reuse a match or create and verify a new preset. Existing rows stay intact. PEQ enabling remains separate. **Return to original** reselects the original preset after a fresh identity check. [Step-by-step guide](GUIDE.md#edit-and-apply-eq)

All three delivery jobs passed. The downloaded 701,638 bytes matched the [build report](https://github.com/talha252/luxsin-x8/blob/f355dfea2bce24f6dcd9b3ae586dd13532603546/reports/apk.txt), signer, assets and SHA-256 `169525caa4bbeafaa941578e7a49d760d0969ada8f84eeedd1a5ca6566bdf9ed`. The v0.23.3 updater staged the exact download once in a simulated launch. All 31 packaged UI suites and 37 native, model and protocol suites passed, including 209 simulated EQ transactions. Installation on the Honor and audible results on the physical X8 still need device verification.

## v0.23.3 · 18 December 2026

**Published** · version code 2303 · [Source](https://github.com/talha252/luxsin-x8/commit/f79eda6a10f1af36ec7008d3b672c1be025d26f1) · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/eaf6aa6fa04a429fe339c289867709955bc95d97) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50310369783)

- [Overview](https://github.com/talha252/luxsin-x8/blob/f79eda6a10f1af36ec7008d3b672c1be025d26f1/reports/overview-0233.png), the [widget](https://github.com/talha252/luxsin-x8/blob/f79eda6a10f1af36ec7008d3b672c1be025d26f1/android/res/drawable-nodpi/x8_widget_preview.png) and the lock screen show the X8 setting in dB. The old 68% reading corresponds to **−32 dB**. The dial assigns 65% of its sweep to −40 through −15 dB and retains every step. **Units** still offers percentage and index in Overview.
- The display follows the reported output. Variable XLR shows **LYD 5** with a speaker estimate. Headphones show **T5** and the reported gain. Use **Listening level → T5** for a manual headphone calculation. Switching profiles leaves the audio settings and routing alone.
- [Listening level](android/docs/levels.md) remembers the XLR settings. At −32 dB, the model gives **≈54 dB SPL** for a pair at 3.5 m with −6 dB sensitivity, 4.2 Vrms full scale and music averaging −18 dB relative to a full-scale sine. Actual sound pressure depends on the passage and room. Overview can also use an opt-in seat reading when the setup and EQ match. The widget uses the model.

All three delivery jobs passed. The downloaded 689,213 bytes matched the [build report](https://github.com/talha252/luxsin-x8/blob/f79eda6a10f1af36ec7008d3b672c1be025d26f1/reports/apk.txt), signer, assets and SHA-256 `d531536104f8eb675d2a2322fbc5e7852625643a37db09fb3c17a03e7a60a58c`. A simulated v0.23.2 launch staged the downloaded bytes once. All 30 packaged UI suites passed, including 160 Overview layouts. Tests covered 887 native dial checks, 72 widget layouts and 26 additional widget cases. Installation on the Honor and physical X8 behavior still need device verification.

## v0.23.2 · 18 December 2026

**Published** · version code 2302 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/91b3677013fad24c361ed7ca27e033083f5bfa09) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50294901100)

- [Add the resizable widget](GUIDE.md#home-screen-widget) to your Android home screen. Tap the [widget dial](https://github.com/talha252/luxsin-x8/blob/79b869b924df6cefc2cd8d254ba63273606dec0e/android/res/drawable-nodpi/x8_widget_preview.png) to open Overview. Turn the rim or slide vertically from the center to adjust volume. The volume step buttons are gone from the widget, Overview and the lock screen dial.
- [Overview](reports/overview-0232.png) now centers a 333 px dial on a 390 × 844 viewport, up from 167 px. Tap **…** on the processing row for the full readings.
- Tap PEQ, Tone, Loudness, Width, Crossfeed or Effect in either view. Green shows the last confirmed on state. A stale or changed widget reading requires a fresh tap. Crossfeed requires headphones. Input changes still require **Apply**.

All three delivery jobs passed. The downloaded 676,800 bytes matched the [build report](https://github.com/talha252/luxsin-x8/blob/79b869b924df6cefc2cd8d254ba63273606dec0e/reports/apk.txt), manifest, signer, assets and SHA-256 `ed43c3207ab3347dca4c92e8c61e7a4e1eb134591e17c39504c202f26dc2fede`. The v0.23.1 updater staged the signed bytes in simulation. All 29 packaged UI suites passed, including 160 Overview layouts. The native tests covered 72 widget layouts and 356 offline widget checks. Physical installation, launcher behavior and listening on the X8 remain unverified.

## v0.23.1 · 18 December 2026

**Published** · version code 2301 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/d1c5be18d8feb639fb2b0ca1e04321cfa1f48f93) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50288724095)

- [Overview](reports/overview-0231.png) keeps the dial, loaded EQ curve, Processing and shortcuts on one screen. Short Android split windows scale the instrument area between the app bar and navigation.
- [AI EQ](GUIDE.md#listening-presets) opens with local design. **Apply on X8** shows the current and target presets, reuses matching filters and preamp, or saves a new preset under an unused name. The app checks the full list and selects the new slot only if needed. Missing listening modes use the same review. The clipboard is optional.
- **EQ presets** keeps the dropdown local. **Select on X8** opens a separate review. Neither flow changes the input, volume or bypass. Enabling PEQ remains a separate action.

All three private GitHub jobs passed. The downloaded 479,506-byte APK matched the [signed build report](https://github.com/talha252/luxsin-x8/blob/17f905e98e3ef892146ebceddede1510a9690aca/reports/apk.txt), manifest, signer, assets and SHA-256 `274a9454760fb3dac3e8592413ce8fbfb01de68e7887b4946f7036ca514096e6`. The v0.23.0 updater staged the exact published bytes in simulation. All 28 packaged UI suites passed, including 160 Overview checks and 40 touch swipes. One simulated Turkish preference reload failed in the parallel run. The unchanged reconnect suite passed twice in isolation. The X8 responses were simulated. Physical installation and listening have not been confirmed.

## v0.23.0 · 18 December 2026

**Published** · version code 2300 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/fa9c56d2b4f8e228452ca9604daeecb0b0cbef6e) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50277146327)

- [Overview](reports/overview-023.png) now shares the live Processing card with Activity → Audio. It shows tone, loudness, PEQ, balance, width, crossfeed, effects and scene without extra polling.
- [Controls](GUIDE.md#x8-controls) adds Bluetooth transport and on-demand track details, VU, RGB, timers, DSP, effects, balance, DAC, I²S, USB, output, gain, startup and power. Routing, digital inputs, startup and shutdown require a separate confirmation. Existing preset edits still save a new copy.
- [Device tools](GUIDE.md#device-tools) checks identity, shows optional firmware readings and retrieves a known public file through Android. The counter notification test requires separate review.
- The [coverage map](android/docs/api-coverage.md) accounts for 50 writable keys and 57 status fields in the reference. Scene remains read-only. Write-only command acknowledgments are distinguished from verified settings.

All three GitHub jobs passed. The downloaded 475,410-byte release matched the [signed build report](https://github.com/talha252/luxsin-x8/blob/748fc75ac621b88b1b6d81eaf1dac34b0f3a30bb/reports/apk.txt), certificate, manifest, assets and SHA-256 `799ed84b804f78930f71ef93184d3da6ab1e96946dafd486299cf4cd00b084c1`. The v0.22.0 updater staged the published bytes in simulation. All 27 interface suites passed, including a rerun of the saved dial preference suite after one Turkish reload mismatch. Installation and physical device responses still require confirmation on the Honor and X8.

## v0.22.0 · 18 December 2026

**Published** · version code 2200 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/15375c5aa0f7ffd08bf2440d63f08f721965925e) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50273109070)

- [Remember your X8](GUIDE.md#remember-your-x8) saves the last working address on this phone. A prefilled address from an earlier version needs one successful connection. Enable or disable automatic reconnection from the connection screen.
- **Find X8** checks local discovery replies. When a launch connection fails, one matching unit can be followed to a different IP after verification. A different X8 needs explicit confirmation. The old address survives a failed attempt.
- Paired devices retain EQ backups, speaker calibration and usual level markers across address changes. If the firmware omits the device identifier, tap **Connect** on the saved address.

All three GitHub jobs passed. The downloaded 454,793-byte release matched the [signed build report](https://github.com/talha252/luxsin-x8/blob/285089bce02dbfc3e2db80632509861981ba42d4/reports/apk.txt), certificate, manifest, assets and SHA-256 `010343032f941779fef259f9eba17f7a9079f861816ff2d14a26f340c3cf05ae`. A simulated v0.21.0 launch staged the same bytes. The packaged interface passed 25 offline suites including six reconnect cases across English and Turkish. Installation, identity and local advertisements on the physical X8 and Honor remain unverified.

## v0.21.0 · 18 December 2026

**Published** · version code 2100 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/a58d836237dad112e488d66454ab1125a56d3548) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50270383136)

- [Live A/B](GUIDE.md#live-eq) auditions a draft from AI EQ, a phone profile or a second X8 preset. Hear A sends the selected saved curve again. Vote after both taps to keep a preference in the model’s listening history.
- Edit up to ten peaking bands by touch or numeric entry. The preamp check covers overlapping boosts. Hear edit sends a temporary curve and keeps the editor open.
- [Preset management](GUIDE.md#manage-x8-presets) saves edits, duplicates and recoveries as new presets only. Manage selection, names, order and deletion with a separate review. Manual backups and automatic pre-edit copies are stored separately for each X8 address and output.
- After an interrupted preview the app flags a possible temporary curve. Reconnect and check the saved name before restoring A. The X8 reports the saved list, so the audible effect still needs a listening check.

All three GitHub jobs passed. The downloaded 425,988-byte release matched the [signed build report](https://github.com/talha252/luxsin-x8/blob/d85066df0fb1269809a6a594ace528e45922f623/reports/apk.txt), certificate, manifest, assets and SHA-256 `6d45f64c552e1298ba0a934a1cac1bd17282b907e46fafacd4212ee9af44ff33`. The v0.20.0 updater accepted and staged those bytes in a simulated launch. All 24 UI suites passed against the signed assets, alongside 173 simulated native EQ transaction cases and 125 backup checks. Installation on the Honor and operation on the physical X8 remain unverified.

## v0.20.0 · 18 December 2026

**Published** · version code 2000 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/5770d56551292081660ea8304b53a5c81ecc8006) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50265824422)

- [Overview → Controls](GUIDE.md#x8-controls) shows the current input and the proposed source together. Apply sends one reviewed setting. Undo opens another review. Bluetooth status omits device and track names.
- Adjust reported tone, loudness, width, headphone crossfeed, screen brightness and knob lighting with a live check before and after each change. Unsupported and stale settings stay unavailable.
- [AI EQ](android/docs/ai-recommendations.md) compares a draft with the selected preset, explains the preamp and suggests a strength from matching local A/B choices. Previewing leaves the X8 unchanged.
- [LYD 5 → At seat](android/docs/levels.md#link-a-measured-lyd-5-level) links a measured reference to confirmed X8 attenuation for this session. A detected change to setup, processing or active filters clears it.

All three GitHub jobs passed. The retrieved 384,557-byte package matched the [signed build report](https://github.com/talha252/luxsin-x8/blob/c82cc6690ee7f6f8eeefee4ccd7b192b14439ded/reports/apk.txt), source assets and distribution certificate. A simulated v0.19.0 cold launch staged those exact bytes once, issued one notice and reused the cache. The v0.20.0 reader reported current. Tests included 1,165 simulated control transactions, 545 volume cases and English and Turkish views from the signed package. Installation on the Honor, real X8 responses and listening-room measurements remain unverified.

## v0.19.0 · 18 December 2026

**Published** · version code 1900 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/12274b49dd51344c4603b6172af5efabcd97ca63) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50261620552)

- [Overview → Modes](GUIDE.md#listening-modes) matches Speech, Stadium and Music to saved filters and manual preamp on XLR or headphones. Tap **Switch** to select a unique match and verify the result. **Undo** is available while the relevant device state still matches. PEQ activation remains separate.
- Missing modes open [guided setup](GUIDE.md#listening-presets). Save a new slot in Luxsin and return for verification. Duplicate matches require review.
- The dial defers automatic EQ refreshes while turning. In a simulated two-movement turn with a curve loaded, both steps completed, with no bank read during the turn and one refresh on release. Each step still needs X8 confirmation. The limit stays at eight increases per touch.
- [Activity → Audio](GUIDE.md#dial-timing) shows processing and the duration of confirmed dashboard steps. Linked LYD 5 estimates now check seven additional processing fields when available. Detecting a change inside a preset slot requires a reference bank and a later read.

All three GitHub jobs passed. The downloaded feed and 367,979-byte package matched the [signed build report](https://github.com/talha252/luxsin-x8/blob/cf30d789170ee8db247bce23705eaa044dfde11a/reports/apk.txt). The v0.18.1 updater staged those bytes in a simulated launch with one download, one notice and cache reuse. The v0.19.0 reader reported current. Offline checks included 114 preset selection scenarios, 545 volume cases, 80 timing checks and English and Turkish screens. Installation on the Honor, latency on the home network, switching on stock 1.0.31.0 and room SPL remain unverified.

## v0.18.1 · 18 December 2026

**Published** · version code 1801 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/64e3c29f31e3beff385ba4a521b9ef55ac88bba3) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50253409975)

- [Turn the dial directly](GUIDE.md#direct-volume-control) in Overview or during the optional 30-minute lock screen session. No idle lock. Anyone holding the phone during that session can adjust volume. Manual locks and unconfirmed changes still require an unlock.
- A sustained turn keeps some finger travel while the X8 replies. Lifting stops new requests. Each touch still allows at most eight increases. In a simulated one-second half-turn, the dial moved eight steps with prompt replies and six with 150 ms replies, up from five in both cases.
- **Units → Auto → Mark usual** saves a familiar reference. **Check X8 display** offers a session-only way to link the LYD 5 estimate. The [model](android/docs/levels.md) depends on the source level and speaker settings.
- **Activity → Device** shows the reported X8 knob step and pre-out passthrough. The dial blocks volume writes on fixed speaker outputs. It leaves gain, step size and output mode unchanged.

All three GitHub jobs passed. The downloaded manifest and 347,376-byte release matched the signed build and [certificate report](https://github.com/talha252/luxsin-x8/blob/a4f43fd9534f55161ad0bfc980ec7b27b65fdfcf/reports/apk.txt). The v0.18.0 updater staged the release from those files in a simulated startup with one download, one notice and cache reuse. The v0.18.1 reader reported current. Installation, physical dial response on the Honor, live X8 behavior and room SPL remain unverified.

## v0.18.0 · 18 December 2026

**Published** · version code 1800 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/d7d422220f24e3a1822b386f5fd842ca218c3877) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50250473848)

- **Live → Lock screen dial → Open dial** starts an optional 30-minute session. Anyone holding the phone can adjust the X8 during that time. The dial relocks on sleep and requires fresh readings on wake. **End session** stops access early.
- **AI EQ → Set up on X8** copies the curve and preamp and opens Luxsin’s editor. Paste into a blank HP-EQ slot, save and select it, then return to check it against the draft.
- **Visuals → Overview** keeps stereo meters, route and volume on one screen. The meters reflect eligible phone audio. [Preview all three features](GUIDE.md#listening-controls-in-v0180)

All three GitHub jobs passed. The downloaded manifest and 343,280-byte release matched the signed build and [certificate report](https://github.com/talha252/luxsin-x8/blob/4505cf8c1f2db07a2fe7faf351da8523429b1c21/reports/apk.txt). A simulated v0.17.3 launch using those GitHub files staged the update, requested one quiet notice and reused the cached download. The v0.18.0 reader reported current. Installation on the Honor, lock screen behavior and live X8 readback remain unverified.

## v0.17.3 · 18 December 2026

**Published** · version code 1703 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/d508cd86cea527bb744501c343871bd9aebf2ec0) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50243656527)

- The [volume dial](GUIDE.md#volume) filters small movements. Keep turning the rim or slide vertically from the center for continuous adjustment. The X8 must confirm each step. Lifting stops new requests and each touch allows up to eight increases.
- In **AI EQ**, **Start here** marks the suggested strength for the [six listening presets](profiles/Listening.md). **Setup & details** explains how to use each preset. **Copy EQ** includes the manual preamp once.

In the [simulated dial tests](tests/ui_dial_motion.py), a one-second half-turn with prompt replies produced five steps in either direction, up from three. A small wobble produced none. Slower replies can reduce the step count.

The private feed served the approved 314,297-byte build with the expected [certificate and SHA-256](https://github.com/talha252/luxsin-x8/blob/149bd993ef4d8cd9d9b8a814de4f5f15061aa1ea/reports/apk.txt). In an offline replay of those files, the v0.17.2 startup updater staged v0.17.3 once, requested one quiet notice and reused the download. Android services were simulated. Installation on the Honor and the feel of the dial on the real X8 still need verification.

## v0.17.2 · 18 December 2026

**Published** · version code 1702 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/bf56d8449bd052422a1704bcd85f8460f6af2d18) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50241440063)

- In **AI EQ**, choose **LYD 5** or **T5**, then tap **Speech**, **Stadium** or **Music**. Each model has its own tuning. Preview the curve, adjust strength or compare it with the X8.
- **Save version** stores a local copy. To hear the result, use **Copy EQ** and a new blank slot in Luxsin’s editor. [All six presets and filter values](profiles/Listening.md)

GitHub served the approved 314,297-byte build with the expected certificate and [SHA-256](https://github.com/talha252/luxsin-x8/blob/545bbfdad2b89a98180001211060650bb2cdab0d/reports/apk.txt). In an offline replay of those files, the v0.17.1 startup updater detected v0.17.2, staged it for automatic installation and requested one notice. A second check reused the download without another notice. The test simulated Android services. The Honor installation and X8 playback still need device verification.

## v0.17.1 · 18 December 2026

**Published** · version code 1701 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/b3c280761893b9605e4f115a5c80788f199126e8) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50237885874)

- With automatic updates on, the app checks at launch and every 15 minutes while open. Timed checks download and verify the update without opening the installer while you listen.
- Each newly verified version gets one quiet notice. The dashboard stays clear. If Android notifications are blocked, the app gives one short message on a verified foreground check.
- [App updates](android/docs/updates.md#quiet-updates-in-v0171) shows the installed and published versions, the last successful check and any failure. Cancelled Android sessions can be retried manually.

The private feed and the signed download matched the approved bytes. The v0.16.0 and v0.17.0 readers recognized the upgrade in offline replay. Installation and native notifications on the Honor still need device verification.

## v0.17.0 · 18 December 2026

**Published** · version code 1700 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/abcb27cfa110aa782acdf97853b457486f2a4c8d) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50236280576)

- Turn the rim to change volume continuously. Each step needs fresh motion and an X8 readback. After eight increases, lift and turn again. Stopping or lifting leaves no queued changes.
- Use [Units](GUIDE.md#dial-units) to choose Auto, percentage or X8 index. Match two X8 readings for the LYD 5 estimate. Auto shows the percentage when a matching estimate is unavailable.
- Optionally save the speaker setup on the phone and confirm it on a later connection.

The v0.16 reader recognized the live update in replay. Actual installation and hardware latency still need phone testing.

## v0.16.0 · 18 December 2026

**Published** · version code 1600 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/a38fab14bb8a86bd58402b835bb312a3d82a28a7) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50231502481)

- Turn the volume ring or drag its center. The mint arc follows your finger. The gold marker and number show the last confirmed X8 reading. Each completed gesture requests at most one step.
- Tap the gold waves to rotate the 3D spectrum, compare EQ models or view stereo VU meters. Demo works offline. Phone playback requires permission and a player that allows capture.
- Startup checks and automatic installation requests are included. Android may require a tap to finish.

**Upgrading from v0.14.0** · Use **App updates → Check now → Install update** once. The startup updater was developed in v0.15.0 and first reached this feed in v0.16.0. There is no intermediate installation.

The previous readers recognized the published upgrade in replay tests. Installation, saved settings and capture permission on the Honor still need device verification.

## v0.14.0 · Previous stable

[Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50227266025) · version code 1400

Added the dashboard volume control with explicit unlocking, one-step changes, readback and automatic relocking. This was the version offered by **Check now** until the v0.16.0 promotion.

For earlier builds, see the [feed history](https://github.com/talha252/luxsin-x8/commits/main/distribution/android/stable.json).
