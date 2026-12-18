# X8 Monitor and firmware lab guide

[Project home](README.md) · [Update help](android/docs/updates.md) · [Roadmap](ROADMAP.md)

| On your phone | Sound and EQ | Development |
| --- | --- | --- |
| [Connect](#first-session) | [Listening level](#listening-level) | [Recovery simulator](#offline-firmware-lab) |
| [Control volume](#volume) | [Live EQ](#live-eq) · [Compare presets](#comparing-presets) | [Display lab](#display-lab) |
| [Open the visualizer](#visualizer) | [EQ library](#eq-library) | [Reproduce checks](#reproducing-the-checks) |
| [Troubleshoot a connection](#connection-diagnostics) | [AI EQ](#ai-eq) | [Evidence](#evidence) |

## Live EQ

Open **EQ presets → Live A/B**, or start from a draft in **AI EQ → Live A/B**. Choose **Explore demo** for a silent practice session. The examples here use the signed app’s interface with simulated readings.

| Compare | Edit a copy | Check the saved row |
| --- | --- | --- |
| ![A and B curves for two sample presets](reports/live-eq-021.png) | ![One peaking band and a matched preamp](reports/edit-eq-021.png) | ![A third preset saved separately](reports/presets-021.png) |

1. Start at a comfortable low level. Use headphones for the T5 or variable XLR for the LYD 5. Confirm the actual connected equipment. Listening needs active DSP, audio processing and PEQ with PCM from 8 to 192 kHz. Use **EQ presets → Enable PEQ** if needed. The app leaves the volume, input, gain and processing switches alone.
2. **A** is the selected X8 preset. Choose **B** from the other X8 presets, phone profiles, saved designs or a new flat curve. An AI draft needs the matching output. Choosing B and dragging points only change the comparison on the phone. The graph includes the listed preamps. Actual loudness can differ, especially with automatic preamp.
3. Play the same passage and tap **Hear B** and **Hear A** to alternate. Each tap sends one temporary curve. The app checks that the saved list is unchanged. The X8 cannot report which temporary curve you hear, so check by listening. After both taps, you can record **A**, **Tie** or **B** in the current model’s listening history. This is a sighted comparison with no automatic loudness matching.
4. For a manual peaking curve choose **Edit B**. Drag a point or enter frequency, gain and Q. Add or remove bands, up to ten. **Set to** lowers preamp when needed to cover the sum of positive gains. **Hear edit** auditions the validated curve without leaving the editor. **Use as B** brings it back to the comparison. Cancel discards local edits and sends no command.
5. After a temporary preview tap **Hear A** before saving or leaving. **Done** offers **Restore A & exit** if a preview may still be active. After a lost connection, reconnect to the same output, check the selected preset name and send A explicitly. If another controller changed the selection, A now refers to the newly selected preset. A reconnect cannot prove what is playing.

### Manage X8 presets

- **Save B as new → Review → Create preset** checks for a unique name. Both the phone and Android client reject collisions, including case and common Unicode variants. There is no overwrite action. A full list of 50 needs a free slot first. The firmware may select the new preset, so check the selection after saving.
- **Presets → Back up** keeps a phone copy for this X8 and output. **View backup → [preset] → Recover as new** restores an individual copy. **Before last change** holds a separate automatic snapshot from before the most recent attempted create, rename, reorder or deletion. Save a manual backup before making several edits. These copies are in app-private storage, separate from the exported EQ library. Removing the app clears them.
- Tap a row to use it as B, duplicate it or select it on the X8. **Edit a copy** requires manual preamp and supported peaking bands. A locked preset cannot be renamed, moved directly or deleted. Deletion requires an unselected user preset and a separate confirmation. Rename and reorder require a firmware ID of 29 or later.
- If the app cannot verify a change, refresh and check the X8 before trying again. Avoid simultaneous edits in another controller. The X8 offers no atomic check-and-save operation. The [transport notes](android/docs/transport.md#live-eq) describe the exact checks.

## X8 controls

The **Processing** card on **Overview** shows live tone and loudness gains, the raw threshold, balance, width, crossfeed, effect, scene and PEQ status. It shares readings with **Activity → Audio**. Scroll within Overview on a short screen. Unpin the VU meter if it occupies the card area. The example below uses simulated readings.

| Overview | Controls → Advanced |
| --- | --- |
| ![Live Processing card beneath EQ shortcuts](reports/overview-023.png) | ![Advanced settings and available output controls](reports/advanced-023.png) |

Tap **Controls** above the dial. Tap the input name to go directly to **Input**. **Explore demo** uses synthetic data and sends no commands.

- **Audio** includes DSP, audio processing, PEQ off, tone, loudness, balance, width, crossfeed and effect presets. Turn PEQ back on using **EQ presets → Enable PEQ**. Scene is a status reading. Use the slider or ± to preview one value, then tap **Apply**.
- **Input** shows both the current and target sources. Check the new source’s playback level before tapping **Apply**. A connected Bluetooth source offers previous, play/pause, next and [track details](reports/bluetooth-023.png). Track information appears on request and clears when you leave the view.
- **Display** includes brightness, button lighting, RGB channels, VU style and offset, timers and the X8 display language. Try a brightness change first. **Undo** opens a new review for an eligible verified change.
- **Advanced** includes the PCM filter, dynamic range, physical knob step, analog outputs, headphone gain and impedance, XLR polarity, USB class, I²S, startup settings and power off. For routing, digital input and power changes, tap **Review**, read the [second confirmation](reports/confirm-023.png), then confirm or cancel. If a label is only a code, check its function on your firmware first.

**Fixed output bypasses the X8 volume dial.** Pause playback and mute the LYD 5 monitors before changing a fixed level or switching routes. Lower the level and remove headphones before changing gain. Leave fixed output off if you want to control speaker volume from the phone.

For most input and processing changes use headphones or variable XLR. Missing readings, bypass, incompatible signal formats or an unexpected change can block Apply. **Verified on X8** requires matching readback. **Command sent** means the device acknowledged a command whose result cannot be read reliably. Check the device before trying again if a result is unconfirmed. No setting is automatically resent.

## Device tools

Open **Activity → Device → Tools** while connected. [Example](reports/tools-023.png) · [Full API coverage](android/docs/api-coverage.md)

- **Check identity** compares the device’s two identifier responses locally. The browser shortcut opens Luxsin’s own interface and may forward the local IP address to Luxsin.
- **Firmware readings** shows available headphone protection, hearing compensation, crossfeed, scene and VU readings. The list varies with the installed firmware.
- **Public file** retrieves a single known filename up to 8 MiB. Use letters A–Z, digits, spaces, hyphens, underscores or dots. Choose the destination in Android. The app never opens the file.
- **Change counter** is a separate test for other controllers. **Review test → Send once** deliberately increments the counter. The normal **Run check** stays read-only.

## Listening modes

With the X8 connected, open **Overview → Modes**. Use **Speech** for YouTube narration, **Stadium** for more crowd energy during football or **Music** for balanced vocals. XLR uses the LYD 5 profiles and headphones use the T5 profiles. Check the actual equipment plugged in before switching. These examples use simulated readings from v0.19.0.

| Overview → Modes | Activity → Audio |
| --- | --- |
| ![Speech selected, Stadium needs setup, Music is ready to switch](reports/modes-v019.png) | ![Audio view with sample timing and processing values](reports/audio-v019.png) |

- **Switch** selects a saved X8 preset with the matching filters and manual preamp. Loudness can change. The app checks the result. **Undo** returns to the previous preset while the relevant readings and slots still match.
- **Set up** opens the [guided transfer](#listening-presets). Use a new blank HP-EQ slot in Luxsin, paste the Batch Edit text, turn Auto off, then save and select. Return to the app to verify it. The [starting choices](profiles/Listening.md) include strength and preamp.
- **Multiple** means several slots match. Check them in Luxsin. **Check** means the app cannot safely confirm a switch from the available readings. Check the output, active slot and preamp, then refresh.
- **Selected** identifies the chosen slot. If PEQ is off, tap **EQ presets → Enable PEQ** separately. Check bypass on the X8 if the sound has not changed. The app cannot detect what you hear.

## Dial timing

With **Load curve** active, try two slow movements toward quieter volume in one turn, then lift. The curve refresh waits until you finish. Compare the confirmed change with the X8. Open **Activity → Audio** to see the typical time per confirmed step (median) and how long slower steps took (95th percentile). The bar breaks down the time to read, write and verify. A longer segment shows which part contributes the most delay.

The panel also shows reported processing, including tone, loudness, width, crossfeed, effect, scene and balance. Stored values can remain visible for an effect labeled Off. The loudness threshold is shown as a raw value. These are read-only settings here.

## Direct volume control

Once **Live** appears, turn the rim or slide the center. For your own reference, tap **Units** in the lower right of the volume card. The examples below use simulated USB-C and XLR readings from v0.18.1.

| [Turn the dial](#volume) | [Mark a familiar setting](#dial-units) | [Check the X8 display](android/docs/levels.md#following-the-volume-setting) |
| --- | --- | --- |
| ![Overview with the usual level marked in mint](reports/dial-usual.png) | ![Auto with Mark usual and Check X8 display](reports/dial-units.png) | ![LYD 5 with a suggested X8 setting for comparison](reports/dial-scale.png) |
| The dot stays at the saved level. | Tap **Auto → Mark usual** once. | Tap **Yes, follow** only if the dB value matches. |

## Listening controls in v0.18.0

The images below show v0.18.0. Since v0.18.1, a deliberate turn works as soon as the dial is live. **Units → Auto** can show how the current setting compares with your usual one.

| [Lock screen dial](#lock-screen-dial) | [Set up on X8](#listening-presets) | [Stereo meters](#visualizer) |
| --- | --- | --- |
| ![Lock screen dial before enabling the volume controls](reports/listening-dial.png) | ![LYD 5 Music with Gentle strength and the included −2 dB preamp](reports/listening-setup.png) | ![Volume and phone audio meters on Overview](reports/listening-meters.png) |
| **Live → Lock screen dial** | **AI EQ → Music → Set up on X8** | **Visuals → Overview** |

These previews use simulated readings. Screenshots farther down show earlier versions. The [release history](CHANGELOG.md) records what reached the phone feed.

## First session

1. Open X8 Monitor. If **App updates** shows **Connect GitHub**, follow the [one-time setup](android/docs/updates.md#one-time-connection-on-the-phone). Leave **Automatic updates** on for startup checks.
2. For a dry run choose **Explore demo → EQ presets → Overlapping peaks**. The demo uses fictional readings. Type **1117** in the Hz box. At the demo rate of 96 kHz the preview should show **+3.00 dB**, with the dashed reference at **−2.77 dB**. Tap the status indicator to exit the demo.
3. Put the phone on the same trusted network as the X8. If you upgraded, check the prefilled address against **About → Mobile Control** and tap **Connect** once. Otherwise tap **Find X8** and choose your device, or paste its address and tap **Connect**. [How reconnection works](#remember-your-x8)
4. Open **Activity → Run check**. Keep the X8 idle until the report appears. If it shows **Review**, use **Copy report** to share the short error codes. The report stays fixed until another check, a new connection or a disconnect.
5. Compare the input, output group and format with the front panel. Open **EQ presets**. Check the selected name against Luxsin’s interface. Preview a different preset, then check that the selection on the X8 is unchanged. There is no need to change sources, play sound or adjust the volume.
6. Select **EQ presets → Compare EQ**. Choose **T5 Vocal** or **LYD5 Vocal**, then choose a reference. To check the calculations without hardware, compare T5 Vocal against Flat reference in the demo. At 2400 Hz expect +3.36 dB with Filters only and −1.64 dB with the preamp.
7. Tap **Lab** to suspend monitoring. Android Back returns to the dashboard. **Firmware lab** is also accessible before connecting.

The owner’s browser showed **199** at the counter endpoint. This is one sample of a state-change counter. It can change or reset. It says nothing about the level, number of presets, device identity or firmware version. The app still requires a valid model and numeric version from a separate status response. Earlier [offline checks](reports/monitor-test.txt) used simulated responses. Live device results must be verified separately.

## Remember your X8

After a successful connection, X8 Monitor saves the address on this phone. A failed attempt leaves the last working address intact. When the X8 reports a usable device ID, **Reconnect on launch** starts enabled. To turn it off, tap the connection status, disconnect and clear the checkbox. The address stays saved. A device without a usable ID requires a **Connect** tap each time.

If the router changes the IP, the app tries the saved address first on launch. If that fails, it looks for X8 announcements and follows a single matching device after another status check. To find it yourself, disconnect and tap **Find X8**. If no device appears, check Wi-Fi and VPN routing, then copy the new address from **About → Mobile Control**. You can paste the local HTTP address or enter just the IP. An optional DHCP reservation on your router can keep the IP stable. No port forwarding or router UPnP setting is required.

An address change for the same recognized X8 keeps your EQ backups, speaker setup and usual volume markers. Confirm **Use this X8** only to replace the saved unit. Switching units clears the speaker setup and volume markers, and keeps paired devices’ EQ backups separate. Connecting and finding devices make no changes to the X8.

[Saved connection](reports/reconnect-saved-022.png) · [Choosing a device](reports/reconnect-found-022.png) · [Offline reconnect tests](tests/ui_reconnect.py). These examples use simulated addresses.

## App updates

Use the [private feed](distribution/android/stable.json) from the app. A phone running v0.14 can upgrade directly to the latest stable build. For that first upgrade, choose **Check now → Install update**. The [update guide](android/docs/updates.md) covers permission and access errors.

Connect the private feed once, leave **Automatic updates** on and choose **Allow installs in Android** if prompted. Every launch then checks the feed on the current connection, including mobile data. The app verifies a newer release and asks Android to install it. Android may still need your approval. When the app is closed, the daily job can download an update on an unmetered connection and hold it for the next launch. [Update setup and release checks](android/docs/updates.md).

With v0.17.1 installed, the app checks every 15 minutes while open. You can keep listening. A newly verified release gets one notice and installation can wait until the next launch. For a quiet Android notification, choose **App updates → Allow quiet notifications** if shown. Without permission, you get a brief message in the foreground. The dashboard stays clear. **App updates** shows your installed version, the last version seen on GitHub and when the check succeeded.

## Overview

**Explore demo** opens the dashboard with sample data. When connected, the first read shows the volume dial, input and output, format, DSP and EQ status. The X8 index cannot establish mute, gain in dB or listening level. After a lost connection, **Last known** marks the retained reading and the preset curve disappears.

Tap **Load curve** to read the preset bank and model the selected preset. The amber curve shows the filters alone. The reported preamp is listed separately. Tap the plot for the full response, choose **Compare EQ** to compare a profile, or open **AI EQ** to draft a change. The app never applies drafts. If a pasted reply targets the other model, switching to that model keeps the reply.

| Overview in demo mode | T5 Vocal compared with Studio contour |
| --- | --- |
| ![Dashboard with a simulated USB signal and headphones](reports/overview.png) | ![Two response curves with a 2400 Hz cursor](reports/compare.png) |

The [offline dashboard checks](tests/ui_dashboard.py) cover three portrait sizes and one landscape size. Verify the input, output and preset name on the physical X8. On Android, check that Back dismisses the connection panel or returns from EQ to Overview. From an AI preview, the first Back returns to the request. Android gesture handling and live X8 responses still need a phone test.

## Volume

Try **Explore demo** offline first. On a real X8, confirm the output on **Overview** and wait for **Live**. Turn the rim clockwise to raise the volume or counterclockwise to lower it. You can also slide up or down from the center. Both gestures need a deliberate first movement. Keep moving in the same direction for smaller steps of finger travel. The mint arc follows a turn. The gold pointer shows the last confirmed setting.

Each touch allows **eight increases**. Lift and start again to raise further. Lowering stays available after verification. Stop moving or lift to stop new requests. The X8 can still finish a step already sent. A slow reply limits the rate of change. Use **−**, **+** or the keyboard arrows for one step. There is no idle lock. Tap **Lock volume** to disable the controls. After an unconfirmed change, check the X8 before tapping **Unlock X8 volume**. **Fixed** means the X8 reports pre-out passthrough. **Activity → Device** shows the physical knob step and passthrough mode when reported. [Control behavior](android/docs/transport.md#changing-volume)

### Lock screen dial

1. With the phone unlocked and the X8 connected, tap **Live → Lock screen dial → Open dial**. Check the input and output, leave the dial on screen, then lock the phone.
2. On wake, wait for **Live** and turn directly. Start with a small downward step and confirm it on the X8. The dial compares the current setting with your saved mark or the session start. Sleep or loss of focus stops an active gesture. Start a new one to continue.
3. Tap **End session** to close it early. The session expires after 30 minutes including time asleep. **Anyone holding the phone can adjust volume during this session.** Opening the dial gives no access to the rest of X8 Monitor. A change of audio route ends the session when detected.

## Dial units

Tap **Units** beside the DSP indicator or use **… → Dial units**. Your choice stays on this phone. Changing it sends no volume commands.

| Mode | Dial display |
| --- | --- |
| **Auto** (default) | Estimated LYD 5 level when linked. Otherwise compares your setting with the start of this connection or your usual level. |
| **Percentage** | Position on the X8 scale. Index 75 is 37.5%. This does not describe perceived loudness. |
| **X8 index** | The original 0–200 setting. |

**Save a familiar setting.** With your usual source and output selected, choose **Units → Auto → Mark usual**. A mint tick marks your reference. **Softer**, **Usual** and **Louder** compare X8 settings. Different recordings can sound different at the same setting. **Clear** removes the mark.

**Estimate the LYD 5 level over XLR.** With passthrough off, choose **Units → Check X8 display**. Compare the suggested dB value with the X8. Tap **Yes, follow** only if they agree. This lasts for the current connection. Check the distance, speaker sensitivity and music level in **Listening level**.

**If the display differs or you want a reusable setup**, enter the digits shown on the X8 at a familiar listening setting and tap **Match this level**. The minus sign is supplied. Set a second, quieter level on the X8, wait for the index to change, then enter its digits and match again. Check the distance and both rear sensitivity switches. If unsure, the dial shows the range across switch positions.

Tap **Done → Save speaker setup** to keep the two readings and speaker settings for later. On a new connection, choose **Units → Same setup · Reuse** only if the playback chain still matches. Replacing the saved X8 clears the profile. The estimate uses the selected music level or file average. It cannot detect silence or measure room SPL. [Model and limits](android/docs/levels.md)

The primary screens fit the tested phone windows without page scrolling. Tap the status indicator for USB mode, processing and the latest read. **Activity** separates the check, device properties and recent events. In **EQ presets** and **Compare EQ**, tap **Filter bank** for details and **Response model** to restore the plot. Long details, generated results and enlarged text may still scroll.

## Visualizer

Tap the gold waves at the top for a [rotatable spectrum, EQ models and dual VU meters](android/docs/visualizer.md). The silent demo works offline. To use your own music, start playback on this phone and choose **Use phone audio → Start**. The player must permit capture. From the connected dashboard, tap **Overview** inside the visualizer to put the stereo meters below the volume dial. **Stop** restores the EQ preview. The app processes the signal locally and stops when you leave. These readings describe the phone signal. The X8 and speakers can alter the sound downstream.

## Listening level

To follow your own meter reading, confirm the X8 display in **Units**. In **LYD 5 → At seat**, set speaker sensitivity and distance, check EQ if prompted and tap **Use reading** after entering the measured SPL. This session-only estimate applies to the same seat, passage and source level. [Measurement and invalidation rules](android/docs/levels.md#link-a-measured-lyd-5-level)

Open **Soundware → LYD 5 → Listening level**. Select XLR or RCA, enter the X8’s displayed attenuation and check the listening distance. Compare the three sensitivity positions. **Analyze file** averages up to the first 30 seconds of a chosen track locally. **At seat** uses a measured reference for the same passage. The calculation never changes the X8 or plays audio. The [level model](android/docs/levels.md) explains assumptions, optional volume following and the T5 per-ear calculation.

## Soundware

Open **Soundware** on the start screen or tap **…** while connected. Switch between models to inspect specifications, connector details and LYD 5 switches. The cards link to each model’s three local profile comparisons in a demo or connected session. Tap **Listening on** in AI EQ to view your selected model. See [sources and next priorities](docs/soundware.md).

| Dynaudio LYD 5 | beyerdynamic T5, third generation | Update setup |
| --- | --- | --- |
| ![LYD 5 reference](reports/lyd5.png) | ![T5 reference](reports/t5.png) | ![Private updates](reports/updates.png) |

## Enabling PEQ and checking LYD 5 switches

**EQ presets → Compare EQ** shows the output and the preset selected on the X8. If the switch is off, check the name and tap **Enable PEQ** once. The app verifies the setting on the device. Changing the local curve, choosing a different reference or browsing presets only changes the preview. Neither the app nor the updater automatically enables PEQ. [How readback works and what bypass means](android/docs/transport.md#enabling-peq).

**Soundware → LYD 5 → Rear panel** shows the five physical switches. Tap one, then choose a position to see its effect. The illustration works offline. The values are examples and the speakers cannot report switch positions over their analog connection.

| Compare EQ with simulated data | Interactive switch guide |
| --- | --- |
| ![Enable the selected preset](reports/peq-enable.png) | ![Dynaudio rear panel](reports/lyd5-rear.png) |

## Comparing presets

- **EQ presets → Compare EQ** overlays any of six [local profiles](profiles/README.md) on a reported X8 preset. Follow the device selection or pin an individual slot. A changed or replaced pin must be selected again. If the device goes offline the reference curve and difference disappear.
- **Filters only** compares tonal balance. **With preamp** includes both digital trims. The number under the cursor is local gain minus reference gain in dB. Positive means the local model adds more gain at that frequency. Tapping a frequency button moves the cursor to a filter center. No selection in this view is sent to the X8.

## Reading the graph

![Local T5 Vocal overlaid on a demo reference](reports/eq-preview.png)

Gold follows the preview. The dashed mint curve represents the reference. A demo reference always uses sample data. Both curves share the same scale and sample rate. Drag horizontally or enter an integer frequency to evaluate the filter cascade directly. A marker reaches the plot boundary when the magnitude falls outside the displayed scale. The response is floored at −160 dB.

The plot sums the modeled magnitude of each filter in decibels and adds each reported preamp once when preamps are included. The calculation uses 513 logarithmic anchor points, in-range filter centers and a refined estimate of the strongest sampled peak. The [filter implementation](android/assets/eq.js) supports the 11 documented enum values. It uses Q-based shelves, unity-peak band-pass and bilinear first-order filters. All-pass changes phase only. Bypass has unity magnitude. The [Audio EQ Cookbook](https://www.w3.org/TR/audio-eq-cookbook/) describes the reference filter equations.

The readout estimates a digital response. Automatic gain compensation, channel-specific behavior, phase, intersample peaks, analog gain and the headphone or room response are outside the model. A positive peak flags potential clipping of a full-scale signal. A negative one cannot establish listening safety. Missing rate information, DSD or PCM above 192 kHz gives a labeled 48 kHz reference. A preset may be selected while EQ processing is off.

## EQ library

On upgrade from 0.10, the first launch imports the saved recipe for each model.

- **AI EQ → Save version** adds a named version and optional listening notes. Compare two curves or undo the last library edit.
- **EQ library → A/B** records listening preferences. Switch presets manually on the X8 and mark both as heard before voting. You can resume an unfinished session.
- **Room** imports LYD 5 left and right measurements from REW text or CSV. **Backup** exports the library or previews a restore before replacement.
- **TR / EN** switches the app interface and remembers your choice.

See the [app guide, backup contents and device checks](android/docs/library.md). Screenshots below use example data. The curves, saved votes and names are synthetic.

| Versions | Listening | Room |
| --- | --- | --- |
| ![Version comparison](reports/library.png) | ![Manual listening session](reports/listen.png) | ![Synthetic measurement and prediction](reports/room.png) |

## AI EQ

Choose [Live A/B](#live-eq) for a temporary audition and direct save as a new preset. The guided transfer through Luxsin remains available.

In a preview, check **Suggested** for the strength, the matching A/B results and the preamp calculation. **Preview** tries that strength locally. The comparison shows how the draft differs from the current preset at three frequencies. [How local preferences work](android/docs/ai-recommendations.md)

### Listening presets

Choose **AI EQ → LYD 5** or **T5**. Tap **Speech** for narration, **Stadium** for more crowd energy or **Music** for a gentle vocal lift. Start with the strength the app selects. In v0.17.3, **Start here** marks it even after you change strength. **Setup & details** shows a listening tip, the new preamp value and the steps for your output.

With a live X8, choose **Set up on X8**. For the LYD 5 over XLR, try **Music → Gentle** first. The −2 dB preamp is already included.

1. Tap **Copy & open Luxsin**. The app copies the curve and opens your X8’s local page in the browser.
2. Open **HP-EQ** on the matching output. Create a blank preset, paste into **Batch Edit**, leave **Auto** off and check the preamp once. Save and select the preset. Turn HP-EQ on and Bypass off.
3. Return to X8 Monitor. It checks the selected preset and processing status. Follow the displayed correction or tap **Check again** after saving. A match confirms reported settings only.

For a football match on the LYD 5, choose **Overview → Modes → Stadium → Set up** if Stadium is missing. The first example below shows the original preset still selected. The second shows a successful check after saving. Tap **Done** to return to Modes. Both examples use simulated readings.

| Stadium · Standard · −4 dB | After saving and selecting |
| --- | --- |
| ![Stadium setup with Copy and open Luxsin](reports/stadium-guide-v019.png) | ![Successful verification of the saved Stadium preset](reports/stadium-verified-v019.png) |

**Copy EQ** also works offline. **Save version** keeps a local copy. **Custom EQ** returns to the previous request. [Settings for both models](profiles/Listening.md)

### Custom requests

Open **AI EQ** from the welcome screen or the bottom bar. No device connection is needed to design a curve. An untouched editor suggests **LYD 5** for XLR and **T5** for headphones. Confirm the model yourself. The monitor knows the output group and cannot identify the connected hardware.

1. **ChatGPT / MCP** is the default. Describe a change, choose the strength and tap **Copy request**. Review the prompt before sharing. Send it to your assistant, then paste just the reply line into **Paste reply → Preview curve**. The assistant can select goals directly, or use the [MCP server](mcp/README.md). This APK has no AI service account, credentials or automatic upload.
2. **Try example** supplies the vocal clarity example without contacting an assistant. On the T5, Standard should produce three peaks and a −5 dB preamp. On LYD 5, expect two peaks and −2 dB. For automatic interpretation on the phone, choose **On device** and type “Daha net vokal, daha az bas”. The [local classifier](docs/intent-model.md) recognizes ten tonal goals in short English and Turkish requests.
3. **Compare with X8** adds the draft to the local profile selector and opens the existing comparison against the X8. An X8 read or demo is required for comparison. The graph omits the preamp by default. Select **With preamp** in comparison to include digital trims.
4. **Save version** adds an entry to the selected model’s library. **Load saved** restores the most recent one. **Copy EQ** copies the manual preamp and ten Batch Edit lines. The export describes a standalone preset, so use a new blank slot if transferring it with Luxsin’s own editor. Only Luxsin’s editor saves those filters on the X8.

| Request on the phone | T5 example preview |
| --- | --- |
| ![Request and import screen](reports/ai-request.png) | ![Three-band preview](reports/ai-preview.png) |

### Assistant setup and limits

The [MCP guide](mcp/README.md) covers local stdio clients. The [ChatGPT setup guide](mcp/REMOTE.md) covers Streamable HTTP and a private tunnel. Both transports use the same [filter designer](android/assets/designer.js). Running either server requires a separate host. A direct ChatGPT connection requires setup on the web. The phone can exchange plain text immediately. This project has no integration with Luxsin’s cloud AI.

A reply selects up to four tonal goals. The app rejects unknown goals, opposing pairs and mismatched devices. Numeric gains, commands and arbitrary URLs are outside the recipe format. The selected goals map to broad preference filters. The T5 and LYD 5 vocal settings reuse the existing project profiles. The 48 kHz margin is a modeled steady-state value with manual preamp. It cannot predict room response, intersample peaks, hardware behavior or listening level. The [test report](reports/ai-tests.txt) covers 1,302 distinct device, intensity and goal combinations at four rates, plus invalid inputs.

## Connection diagnostics

| Observation | Meaning and next check |
| --- | --- |
| Live | A filtered status snapshot passed validation. The volume field is a raw index. Physical mute and jack identity remain unknown. |
| No X8 found | Some X8 firmware or networks may offer no compatible announcements. Enter the address from **About → Mobile Control** once. |
| Stale | The previous data is retained for reference. Check the device IP, Wi-Fi, VPN routing and network isolation. Tap the status indicator to retry. |
| Status works but no EQ | Reopen the EQ tab or use refresh. Preset schema support must be checked separately. A rejected entry keeps its original index. The viewer hides the curve if the result cannot be modeled. |
| X8 unreachable or unexpected format | Record the short UI error, firmware and whether the counter still opens. Avoid sharing raw configuration responses, MAC addresses or network captures. |
| No X8 available | The demo, packaged lab and standalone HTML run offline. |

The [native transport](android/docs/transport.md) uses fixed endpoints for reads and separately checks every requested setting change. The dashboard polls the counter about once per second in the foreground, refreshes the full state after a change or 30 seconds, and reads presets while the EQ view is open, after **Load curve** on Overview, in Modes, during guided EQ setup or during a requested connection check. Failed reads invalidate pending work. The dashboard remembers the local IP separately from the private EQ library. The simulator separately saves its synthetic journal when local storage works. Plain HTTP provides no device authentication. Keep the X8 on a trusted LAN.

## Checking a connection

- **Activity → Run check** reads status, the change counter and presets in sequence. **Copy report** puts the result on the Android clipboard. If the initial status read fails, the same copy button appears below the connection error. The app never sends a report. It omits the IP, preset names, settings, playback metadata and raw replies.
- A network failure during a preset read now marks the dashboard stale. The app checks status again and retries presets once if that view is still open. Leaving the foreground cancels outstanding reads.
- **Lab → Startup → Run rehearsal** runs [six simulated cold start checks](docs/startup-rehearsal.md) in separate memory. It exercises the first-failure rollback policy and verifies the clock display across a minute boundary. Try either additional fault to see where the diagnostic stops.

These are software test results. Android installation, the stock 1.0.31.0 response format on the owner's unit and native X8 startup still need physical verification.

| Android check with simulated replies | Isolated firmware simulation |
| --- | --- |
| ![Successful connection check with a simulated device](reports/connection-preview.png) | ![Six simulated startup checks](reports/startup-preview.png) |

## Offline firmware lab

**Lab → Scenarios → Double failure → Run RAM test** starts the [offline rescue diagnostic](docs/ram-rescue.md). The renderer runs in simulated RAM with audio blocked and both failed builds still excluded. The simulator checks synthetic proof of output inhibition. The physical circuit remains unknown.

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

## Display lab

Open [X8-Display-Lab-v0.8.0.html](X8-Display-Lab-v0.8.0.html) locally in a WebAssembly-capable browser. Select **90° → Start**, wait for **Frame ready**, then choose **Upright**. Select **Step → Inhibit loss** to see a partial frame withheld. The lab uses synthetic signals. It cannot access the X8.

The [display implementation](docs/display-port.md) checks the same 960 × 480 artwork across 48 possible panel layouts. A separate [exterior evidence check](docs/hardware.md#identifying-the-unit-without-moving-it) compares the model and version with any available revision markings. There is no need to open, move, update or reset the unit. The Android app retains its 0.7 recovery simulator.

## Reproducing the checks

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
| `tests/ui_modes.py`, `tests/ui_processing.py`, `tests/ui_dial_motion.py` | Exercise mode selection and Undo, timing and processing, and turns with an active curve. Use Python Playwright and `--chromium` with a Chromium executable. |
| `tests/ui_live_eq.py`, `tests/ui_curve_editor.py`, `tests/ui_preset_manager.py` and `node tests/check_live_model.mjs` | Check one-tap auditions, recovery, copy-only saving, UI guards and readback against synthetic presets. |
| `tests/ui_controls.py`, `tests/ui_recommend.py`, `tests/ui_level.py` | Check input review, confirmed edits, local suggestions and measured references in English and Turkish. Use Python Playwright with `--chromium`. |
| [Android build](android/BUILD.md) and [transport tests](android/docs/transport.md) | Rebuild and verify the APK and run the Java fixtures. A locally generated signing key differs from the supplied test key. |
| `make console` and `make sample` | Rebuild the older [0.4 console fixture](X8-Recovery-Lab.html) and the RGB565 display diagnostic. |

The earlier stock comparison tools accept only the documented fingerprints. The [official downloads](https://luxsinaudio.com/pages/download-for-x8/) share a filename. For optional offline verification, provide separate local files as OLD and NEW to the compare and profile Make targets. The profile check requires libucl1. No vendor code or packages are bundled.

## Evidence

- [Display lab tests](reports/display-test.txt) · [Memory and frame contract](docs/display-port.md)
- [Native reports](reports/host-tests.txt) · [Sanitizers](reports/sanitizers.txt) · [ARM emulation](reports/arm-test.txt) · [Browser and WebAssembly](reports/browser-tests.txt) · [Monitor and EQ](reports/monitor-test.txt)
- [Roadmap](ROADMAP.md) · [Technical design](docs/Luxsin-X8-Development-Plan.md) · [Hardware evidence](docs/hardware.md) · [Board analysis](docs/board.md) · [Hardware map](reports/Luxsin-X8-Hardware-Map.json) · [Regression matrix](docs/regressions.md)
- [Stock recovery](docs/stock-recovery.md) · [Package inventory](reports/stock.json) · [Application fingerprints](reports/profile.json) · [Detection model](docs/detection.md)
- [Draft questions for Luxsin](docs/luxsin-request.md) and [ITE](docs/ite-request.md) remain unsent.

Device validation is pending for the live EQ comparison on 1.0.31.0. The first hardware milestone is a supported RAM-only display trial on matching development hardware with independently verified output inhibition and recovery. Board revision, processor variant, flash geometry, calibration boundaries, the physical mute circuit and a dependable recovery path remain unresolved. The simulator makes no changes to the factory bootloader, DSP or storage.
