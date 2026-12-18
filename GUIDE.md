# X8 Monitor and firmware lab guide

[Project home](README.md) · [EQ tutorial](docs/EQ-Tutorial.md) · [Update help](android/docs/updates.md) · [Quality checks](QA.md) · [Roadmap](ROADMAP.md) · [Handover](HANDOVER.md)

The [private feed](distribution/android/stable.json) lists **v0.24.0** (2400). The **v0.24.1** source (2401) is in preparation. You can use the written tutorial and silent demo on v0.24.0. The in-app tutorial entry points below belong to v0.24.1. Check **App updates** for the version installed on your phone.

| On your phone | Sound and EQ | Development |
| --- | --- | --- |
| [Connect](#first-session) | [Practice offline](#eq-tutorial) · [Edit and apply EQ](#edit-and-apply-eq) · [Listening level](#listening-level) | [Recovery simulator](#offline-firmware-lab) |
| [Control volume](#volume) · [Home screen widget](#home-screen-widget) | [Live EQ](#live-eq) · [Compare presets](#comparing-presets) | [Display lab](#display-lab) |
| [Controls](#x8-controls) · [Device tools](#device-tools) | [EQ library](#eq-library) · [Preset backups](#manage-x8-presets) | [Reproduce checks](#reproducing-the-checks) |
| [Visualizer](#visualizer) · [Dial units](#dial-units) | [Soundware](#soundware) · [Listening modes](#listening-modes) | [API coverage](android/docs/api-coverage.md) |
| [Troubleshoot a connection](#connection-diagnostics) | [AI EQ](#ai-eq) | [Evidence](#evidence) |

## EQ tutorial

Start with the [step-by-step EQ tutorial](docs/EQ-Tutorial.md). The in-app **EQ tutorial** (**EQ rehberi**) in v0.24.1 works in English and Turkish without connecting to an X8. Choose the app language with **TR / EN**.

| Where you are | How to open it |
| --- | --- |
| Welcome screen | Tap **EQ tutorial** before connecting. |
| Overview, demo or connected | Open the top **…** menu and choose **Soundware → EQ tutorial**. The **…** in the processing row opens effect details. |
| EQ editor | Tap the book in the top bar near **Done**. The editor keeps the draft and switches **Live** off. |

The lesson uses example values. It sends no commands and saves no presets. If the book is unavailable, finish any gesture, confirmation or pending request. During a temporary preview, first [restore the saved sound](#keep-the-change-or-return). Returning to the editor leaves Live off.

### Follow the five in-app steps

1. Tap **Try the editor**. The lesson uses a synthetic preset named **Studio**.
2. At **340 Hz**, set band 1 gain to **−4 dB**. **Show me the edit** demonstrates the change. Tap **Next**.
3. The lesson moves preamp to 0 dB. Tap **Set to**. With the other bands untouched, +2.5 and +1.8 dB of boost call for **−4.3 dB** of trim.
4. Tap **B Edited**, then **A Original**. Compare the dip around 340 Hz visually. The solid line follows your choice.
5. Under **Practice only**, try creating a copy, returning to the original and selecting the copy again. The simulated count stays at two presets. **Finish** closes the lesson and clears its example.

### Practice one change in the silent demo

This separate exercise works with the v0.24.0 editor. The demo uses a different preset.

1. From the welcome screen, choose **Explore demo → Overview → Edit EQ**. Look for **Demo** and **Studio contour**. Leave **Live** off.
2. Select band 3, the peak at **2,650 Hz**. Change **Gain** from **+2.6** to **+1.6 dB**. Keep **Q** at **1.20**. The edited line should fall near the numbered point.
3. Tap **Set to** if prompted. The draft now needs **−4.1 dB** of preamp or lower. The two boosts total 4 dB and the low shelf at Q 0.71 adds a 0.1 dB reserve.
4. Try **B Edited**, then **A Original**. The demo simulates the actions in silence. **Apply on X8** is unavailable. Tap **Done** and discard the practice draft.

## First session

1. Open X8 Monitor. If **App updates** shows **Connect GitHub**, follow the [one-time setup](android/docs/updates.md#one-time-connection-on-the-phone). Leave **Automatic updates** on for startup checks.
2. [Practice an EQ change](#eq-tutorial) without hardware. For a separate graph check, choose **Explore demo → EQ presets → Overlapping peaks**. The demo uses fictional readings. Type **1117** in the Hz box. At the demo rate of 96 kHz the preview should show **+3.00 dB**, with the dashed reference at **−2.77 dB**. Tap the status indicator to exit the demo.
3. Put the phone on the same trusted network as the X8. If the app has already reconnected, check the displayed unit and output. If you see a prefilled address, compare it with **About → Mobile Control** and tap **Connect**. Otherwise tap **Find X8** and choose your device, or paste its address and tap **Connect**. [How reconnection works](#remember-your-x8)
4. Open **Activity → Run check**. Keep the X8 idle until the report appears. If it shows **Review**, use **Copy report** to share the short error codes. The report stays fixed until another check, a new connection or a disconnect.
5. Compare the input, output group and format with the front panel. Open **EQ presets**. Check the selected name against Luxsin’s interface. Choose a different entry in the dropdown to inspect its response. Leave **Select on X8** untouched and check that the device selection is unchanged. There is no need to change sources, play sound or adjust the volume.
6. Select **EQ presets → Compare EQ**. Choose **T5 Vocal** or **LYD5 Vocal**, then choose a reference. To check the calculations without hardware, compare T5 Vocal against Flat reference in the demo. At 2400 Hz expect +3.36 dB with Filters only and −1.64 dB with the preamp.
7. Tap **Lab** to suspend monitoring. Android Back returns to the dashboard. **Firmware lab** is also accessible before connecting.

In an earlier check the owner’s browser showed **199** at the counter endpoint. This is one sample of a state-change counter. It can change or reset. It says nothing about the level, number of presets, device identity or firmware version. The app still requires a valid model and numeric version from a separate status response. Earlier [offline checks](reports/monitor-test.txt) used simulated responses. Live device results must be verified separately.

## Remember your X8

After a successful connection, X8 Monitor saves the address on this phone. A failed attempt leaves the last working address intact. When the X8 reports a usable device ID, **Reconnect on launch** starts enabled. To turn it off, tap the connection status, disconnect and clear the checkbox. The address stays saved. A device without a usable ID requires a **Connect** tap each time.

If the router changes the IP, the app tries the saved address first on launch. If that fails, it looks for X8 announcements and follows a single matching device after another status check. To find it yourself, disconnect and tap **Find X8**. If no device appears, check Wi-Fi and VPN routing, then copy the new address from **About → Mobile Control**. You can paste the local HTTP address or enter just the IP. An optional DHCP reservation on your router can keep the IP stable. No port forwarding or router UPnP setting is required.

An address change for the same recognized X8 keeps your EQ backups, speaker setup and usual volume markers. Confirm **Use this X8** only to replace the saved unit. Replacing the saved X8 clears local speaker settings, the saved seat reading and volume markers. The two devices keep separate EQ backups. Connecting and finding devices make no changes to the X8.

[Saved connection](reports/reconnect-saved-022.png) · [Choosing a device](reports/reconnect-found-022.png) · [Offline reconnect tests](tests/ui_reconnect.py). These examples use simulated addresses.

## App updates

Before an install, finish any temporary audition and verify the saved selection. Android can restart the app and discard an open editor draft. Keep the installed app in place to retain its local library and backups. Use the [private feed](distribution/android/stable.json) from the app. A phone running v0.14 can upgrade directly to the latest stable build. For that first upgrade, choose **Check now → Install update**. The [update guide](android/docs/updates.md) covers permission and access errors.

Connect the private feed once, leave **Automatic updates** on and choose **Allow installs in Android** if prompted. Every launch then checks the feed on the current connection, including mobile data. The app verifies a newer release and asks Android to install it. Android may still need your approval. When the app is closed, the daily job can download an update on an unmetered connection and hold it for the next launch. [Update setup and release checks](android/docs/updates.md).

From v0.17.1 onward, the app checks every 15 minutes while open. You can keep listening. A newly verified release gets one notice and installation can wait until the next launch. For a quiet Android notification, choose **App updates → Allow quiet notifications** if shown. Without permission, you get a brief message in the foreground. The dashboard stays clear. **App updates** shows your installed version, the last version seen on GitHub and when the check succeeded.

## Edit and apply EQ

Tap **Edit EQ** or the curve on **Overview**. The editor starts with a copy of the preset selected on the X8, even if you last browsed another preset. Opening the editor leaves playback unchanged.

| Edit a copy | Review before saving |
| --- | --- |
| ![Editor showing the original and edited curves](reports/editor-0241.png) | ![Apply review with the current and target presets](reports/apply-0241.png) |

Both screenshots show v0.24.1 with simulated device readings.

| Goal | Use | What changes |
| --- | --- | --- |
| Shape a draft | **Edit EQ**, Live off | Only the open draft. Closing it can discard unsaved changes. |
| Listen temporarily | **B Edited**, **A Original** or **Live** | The X8 receives a temporary curve. The selected preset stays saved. |
| Keep a selection on the X8 | **Apply on X8** and review | The app reuses a match or creates a new preset after confirmation. |
| Keep a generated design on the phone | **AI EQ → Save on phone** | The phone library stores the generated design. Later edits in the editor remain separate. |
| Vote, back up or manage the bank | [**EQ presets → Live A/B**](#live-eq) | Listening votes and backups stay on the phone. Confirmed changes to the bank reach the X8. |

### Change one band

1. Check the output and **On X8** name. The dropdown underneath chooses what to edit. Try a saved X8 preset, a phone profile or **New · Flat**. You can also open **Edit EQ** beside the dropdown in **EQ presets**, on an **AI EQ** result or inside a saved version under **EQ library → Versions**. Use the matching output for the LYD 5 or T5.
2. Drag a numbered point sideways to change frequency and vertically to change gain. For precise changes, select the band and enter frequency, gain and Q. For example, to soften an existing peak by 1 dB, change its gain from +2.0 to +1.0 dB and leave frequency and Q unchanged.
3. Compare the curves before preamp. **Bypass** temporarily sets one band to zero gain and keeps its value in the draft. **Undo** and **Redo** step through edits. **Reset** returns to the starting draft.
4. Check the preamp. If the boosts need more headroom, tap **Set to** for the suggested trim. If the required trim exceeds 15 dB, reduce the boosts first.

Manual drafts support one to ten bands. A **Peak** shapes a region around its center frequency. Higher peak Q makes the change narrower. A **Low shelf** adjusts bass below the transition and a **High shelf** adjusts treble above it.

| Field | Accepted values |
| --- | --- |
| Frequency | Whole Hz from 20 to 20,000. For listening, keep each active frequency below half the PCM sample rate. |
| Gain | −15.0 to +15.0 dB in 0.1 dB steps |
| Q | 0.10–10.00 for a peak and 0.10–0.71 for a shelf, in 0.01 steps. Switching to a shelf reduces an excessive Q to 0.70. |
| Preamp | −15.0 to 0.0 dB in 0.1 dB steps. Allow for all positive gains and an extra 0.1 dB per nonzero shelf at Q 0.71. |

If the preset uses automatic preamp, choose **Edit a manual copy** to retain compatible bands and start with the displayed manual trim. Loudness may differ. For unsupported filters or incompatible values, choose another source or **New · Flat**. The original stays intact. [Filter limits and preamp rules](android/docs/transport.md#live-eq)

### Listen without saving

The **Live** label on Overview describes the connection. **Live** in the editor controls automatic preview. Start at a low volume. Preview needs variable XLR or headphones, PEQ and audio processing switched on, active DSP and supported PCM from 8 to 192 kHz. If PEQ is off, tap **Enable PEQ** and review the saved selection. The draft stays local. For a fair comparison, replay the same passage. Loudness can differ between curves.

- **Live** starts off. Tap **B Edited** to hear the draft or **A Original** to hear the preset selected when you opened the editor. A stays fixed even if you change the draft source. The X8 reports its saved preset list but cannot confirm which temporary curve you hear.
- With **Live** on, releasing a dragged point sends a valid preview. Band actions such as **Bypass** and **Undo** can also send previews. Typing a number changes the draft on the phone. Tap **B Edited** to listen after typing. Switching draft source or leaving the app turns Live off. Turning Live off stops automatic previews. A temporary curve may still be playing.
- To stop without applying, tap **Done**. If a preview is active, choose **Restore & discard** to send the current saved selection again and discard the draft. **Keep editing** returns to the draft. **Leave anyway** can leave a preview active if the X8 is unreachable.
- After a lost connection, check the device, output and selected name before restoring the saved curve. The app does not replay commands on reconnect. If the editor is closed, use **EQ presets → Live A/B → Hear A** to restore the currently selected preset.

### Keep the change or return

1. Tap **Apply on X8**. If an audition is active, the editor first sends the saved curve again. The review itself can therefore change what you hear. Review the output, selected and target names, changed band numbers and preamp.
2. Tap **Select on X8** for a matching set of active filters and manual preamp or **Create & apply** for a new preset. The name alone cannot establish a match. A matching selection needs no switch. A full bank of 50 can reuse a match. To add a new preset, [back up and manage the bank](#manage-x8-presets) first.
3. Wait for selection verification. **Enable PEQ** is a separate step if PEQ is off. Check for DSP bypass or an unsupported signal if you cannot hear a change. A failed confirmation can still leave a new preset on the X8. Refresh the bank before trying again.
4. Tap **Done** to return to the editor. After a selection change, **A Original** still auditions the starting curve. **Return to original** reselects the starting preset on the X8 after checking it. The new preset stays in the bank.

If the output, gain, input or preset bank changes elsewhere, stop and check the device. The open draft can remain visible while writes are blocked. Reopening starts a new session. If a temporary preview is active and you want to leave, **Done → Restore & discard** sends the current saved selection. After applying B, this restores B. **Return to original** instead changes the saved selection back to A. A disconnected phone cannot confirm either outcome. [Recovery after interruption](android/docs/transport.md#interrupted-operations)

## Live EQ

Use **EQ presets → Live A/B** for listening votes, preset management and backups. **AI EQ → Live A/B** starts with an AI draft as B. To change the selected preset directly, use [Edit EQ](#edit-and-apply-eq). Choose **Explore demo** for a silent practice session. The comparison screenshots below show the earlier v0.21 interface with simulated readings.

| Compare | Edit a copy | Check the saved row |
| --- | --- | --- |
| ![A and B curves for two sample presets](reports/live-eq-021.png) | ![One peaking band and a matched preamp](reports/edit-eq-021.png) | ![A third preset saved separately](reports/presets-021.png) |

1. Start at a comfortable low level. Use headphones for the T5 or variable XLR for the LYD 5. Confirm the actual connected equipment. Listening needs active DSP, audio processing and PEQ with PCM from 8 to 192 kHz. Use **EQ presets → Enable PEQ** if needed. The app leaves the volume, input, gain and processing switches alone.
2. **A** is the selected X8 preset. Choose **B** from the other X8 presets, phone profiles, saved designs or a new flat curve. An AI draft needs the matching output. Choosing B and dragging points only change the comparison on the phone. The graph includes the listed preamps. Actual loudness can differ, especially with automatic preamp.
3. Play the same passage and tap **Hear B** and **Hear A** to alternate. Each tap sends one temporary curve. The app checks that the saved list is unchanged. The X8 cannot report which temporary curve you hear, so check by listening. After both taps, you can record **A**, **Tie** or **B** in the current model’s listening history. This is a sighted comparison with no automatic loudness matching.
4. For a manual peaking curve choose **Edit B**. Drag a point or enter frequency, gain and Q. Add or remove bands, up to ten. **Set to** lowers preamp when needed to cover the sum of positive gains. **Hear edit** auditions the validated curve without leaving the editor. **Use as B** brings it back to the comparison. Cancel discards local edits and sends no command.
5. After a temporary preview tap **Hear A** before saving or leaving. **Done** offers **Restore A & exit** if a preview may still be active. After a lost connection, reconnect to the same output, check the selected preset name and send A explicitly. If another controller changed the selection, A now refers to the newly selected preset. A reconnect cannot prove what is playing.

### Manage X8 presets

- **Save B as new → Review → Create preset** checks for a unique name. The interface and native client reject collisions, including case and common Unicode variants. There is no overwrite action. A full list of 50 needs a free slot first. The firmware may select the new preset, so check the selection after saving.
- **Presets → Back up** keeps a phone copy for this X8 and output. **View backup → [preset] → Recover as new** restores an individual copy. **Before last change** holds a separate automatic snapshot from before the most recent attempted create, rename, reorder or deletion. Save a manual backup before making several edits. These copies are in app-private storage, separate from the exported EQ library. Removing the app clears them.
- Tap a row to use it as B, duplicate it or select it on the X8. **Edit a copy** requires manual preamp and supported peaking bands. A locked preset cannot be renamed, moved directly or deleted. Deletion requires an unselected user preset and a separate confirmation. Rename and reorder require a firmware ID of 29 or later.
- If the app cannot verify a change, refresh and check the X8 before trying again. Avoid simultaneous edits in another controller. The X8 offers no atomic check-and-save operation. The [transport notes](android/docs/transport.md#live-eq) describe the exact checks.

## Home screen widget

1. [Connect to the X8](#remember-your-x8) in X8 Monitor once. The widget needs a saved device ID. If **Pair X8** appears, tap it to open the app.
2. On the Android home screen, press and hold an empty area, open **Widgets** and add **X8 · Volume dial** (**X8 · Ses düğmesi** in Turkish). Start with a 4 × 4 space. Resize it to suit your launcher.
3. With the phone unlocked on the same Wi-Fi or Ethernet network, tap the circular arrow. Check the input, output and last reading time. Use headphones or variable XLR. Tap the center of the widget to open the [rotary dial](#volume) in the app. Turn its rim or drag vertically from the center to change the volume. The widget always shows the X8 setting in dB when volume is adjustable. Your **Units** choice applies to Overview.

| Overview in v0.24.0 | Android home screen widget |
| --- | --- |
| ![Overview with the X8 setting in dB above the estimated speaker level](reports/overview-0240.png) | ![Widget with the X8 setting in dB and six processing switches](android/res/drawable-nodpi/x8_widget_preview.png) |

Both images use simulated readings. **−32 dB** is the X8 setting. **≈54 dB SPL** is the calculated sound level at a 3.5 m seat with the LYD 5 defaults. The [speaker model](android/docs/levels.md#getting-an-estimate) supplies the widget estimate. The speaker’s −6 dB rear sensitivity switch, the X8 dial and the EQ preamp describe different controls. A file analysis or seat reading in the app can give a different estimate.

The widget shows the last check. X8 Monitor shares new readings while open. With **Reconnect on launch** enabled, Android can also refresh the widget about every 30 minutes while unlocked. If the IP changes, reopen the app to [find the X8](#remember-your-x8).

- **Changed** or an expired reading means the tap only refreshed the display. Review the new values before tapping again.
- **Recheck** means a command may have reached the X8. Check the front panel and refresh before another tap. **Preview** means a temporary EQ audition needs attention in [Live A/B](#live-eq).
- The widget shows **Locked** when you lock volume in Overview. Opening the dial leaves the listening level unchanged. The lock survives an app restart. Tap **Unlock X8 volume** in the app to resume adjustment. The [lock screen dial](#lock-screen-dial) is a separate, timed session.

## X8 controls

The large dial sits at the center of **Overview**. The EQ curve and processing icons share the same screen in portrait and landscape. Unpin the VU meter to return to the standard layout.

On Overview or the widget, tap a processing icon once to switch it on or off. In order, the six switches are **PEQ**, **Tone**, **Loudness**, **Width**, **Crossfeed** and **Effect**. Green means the X8 last reported the switch on. A dimmed icon is unavailable. Crossfeed requires headphones. PEQ uses the selected preset and leaves its filters intact. **Explore demo** changes sample readings only.

Tap **…** at the end of the processing row on Overview for the full **Processing** card. It shows tone and loudness gains, the raw threshold, balance, width, crossfeed, effect, scene and PEQ status. **Activity → Audio** shows the same readings. Scene is read-only.

For detailed changes, tap **Controls** above the dial or inside the Processing card. Tap the input name to go directly to **Input**.

- **Audio** includes DSP, audio processing, PEQ off, tone, loudness, balance, width, crossfeed and effect presets. Turn PEQ back on using the **PEQ** icon or **EQ presets → Enable PEQ**. Use the slider or ± to preview one value, then tap **Apply**.
- **Input** shows both the current and target sources. Check the new source’s playback level before tapping **Apply**. A connected Bluetooth source offers previous, play/pause, next and [track details](reports/bluetooth-023.png). Track information appears on request and clears when you leave the view.
- **Display** includes brightness, button lighting, RGB channels, VU style and offset, timers and the X8 display language. Try a brightness change first. **Undo** opens a new review for an eligible verified change.
- [**Advanced**](reports/advanced-023.png) includes the PCM filter, dynamic range, physical knob step, analog outputs, headphone gain and impedance, XLR polarity, USB class, I²S, startup settings and power off. For routing, digital input and power changes, tap **Review**, read the [second confirmation](reports/confirm-023.png), then confirm or cancel. If a label is only a code, check its function on your firmware first.

**Fixed output bypasses the X8 volume dial.** Pause playback and mute the LYD 5 monitors before changing a fixed level or switching routes. Lower the level and remove headphones before changing gain. Leave fixed output off if you want to control speaker volume from the phone.

For most input and processing changes use headphones or variable XLR. Missing readings, bypass, incompatible signal formats or an unexpected change can block Apply. **Verified on X8** requires matching readback. **Command sent** means the device acknowledged a command whose result cannot be read reliably. Check the device before trying again if a result is unconfirmed. No setting is automatically resent.

## Device tools

Open **Activity → Device → Tools** while connected. [Example](reports/tools-023.png) · [Full API coverage](android/docs/api-coverage.md)

- **Check identity** compares the device’s two identifier responses locally. The browser shortcut opens Luxsin’s own interface and may forward the local IP address to Luxsin.
- **Firmware readings** shows available headphone protection, hearing compensation, crossfeed, scene and VU readings. The list varies with the installed firmware.
- **Public file** retrieves a single known filename up to 8 MiB. Use letters A–Z, digits, spaces, hyphens, underscores or dots. Choose the destination in Android. The app never opens the file.
- **Change counter** is a separate test for other controllers. **Review test → Send once** deliberately increments the counter. The normal **Run check** stays read-only.

## Listening modes

With the X8 connected, open **Overview → Modes**. Use **Speech** for YouTube narration, **Stadium** for more crowd energy during football or **Music** for balanced vocals. XLR uses the LYD 5 profiles and headphones use the T5 profiles. Check the actual equipment plugged in before switching. Start at a low level.

- **Switch** selects a saved X8 preset with the matching filters and manual preamp. Loudness can change. The app checks the result. **Undo** returns to the previous preset while the relevant readings and slots still match.
- If the mode is missing, tap **Apply on X8** to [review the proposed preset](#listening-presets). **Create & apply** saves the curve in a new slot, selects it and verifies the result. Tap **Done** to return to Modes.
- **Review** appears when several other slots match. Check the first matching preset before selecting it, or choose another in **EQ presets**. **Check** means the app cannot safely confirm a switch from the available readings. Check the output, active slot and preamp, then refresh.
- **Selected** identifies the chosen slot. If PEQ is off, tap **EQ presets → Enable PEQ** separately. Check bypass on the X8 if the sound has not changed. The app cannot detect what you hear.

## Dial timing

With **Load curve** active, try two slow movements toward quieter volume in one turn, then lift. The curve refresh waits until you finish. Compare the confirmed change with the X8. Open **Activity → Audio** to see the typical time per confirmed step (median) and how long slower steps took (95th percentile). The bar breaks down the time to read, write and verify. A longer segment shows which part contributes the most delay.

The panel also shows reported processing, including tone, loudness, width, crossfeed, effect, scene and balance. Stored values can remain visible for an effect labeled Off. The loudness threshold is shown as a raw value. These are read-only settings here.

## Direct volume control

Once **Live** appears, [turn the rim or slide the center](#volume). The [v0.24.0 previews](#home-screen-widget) show how to read the dial. Use [Units](#dial-units) in the lower right of the volume card to mark a familiar setting or match the X8 display.

## Overview

**Explore demo** opens the dashboard with sample data. When connected, the first read shows the volume dial, input and output, format, DSP and EQ status. The [dial](#dial-units) converts the X8 setting to dB. The X8 does not report the acoustic level or confirm mute through this reading. After a lost connection, **Last known** marks the retained reading and the preset curve disappears.

Tap **Load curve** to read the preset bank and model the selected preset. The amber curve shows the filters alone. The reported preamp is listed separately. Tap the plot or **Edit EQ** to [edit a copy](#edit-and-apply-eq). Tap the preset name to browse the full response and open **Compare EQ**. Use **AI EQ** to draft a change from a listening goal.

The [layout checks](tests/ui_overview_fit.py) test the full dashboard before and after loading the curve, after losing connection and in demo mode. The [offline dashboard checks](tests/ui_dashboard.py) cover three portrait sizes and one landscape size. Verify the input, output and preset name on the physical X8. On Android, check that Back dismisses the connection panel or returns from EQ to Overview. From an AI preview, the first Back returns to the request. Android gesture handling and live X8 responses still need a phone test.

## Volume

Try **Explore demo** offline first. On a real X8, confirm the output on **Overview** and wait for **Live**. Turn the rim clockwise to raise the volume or counterclockwise to lower it. You can also slide up or down from the center. Both gestures need a deliberate first movement. Keep moving in the same direction for smaller steps of finger travel. The mint arc follows a turn. The gold pointer shows the last confirmed setting.

Each touch allows **eight increases**. Lift and start again to raise further. Lowering stays available after verification. Stop moving or lift to stop new requests. The X8 can still finish a step already sent. A slow reply limits the rate of change. For a single step with a keyboard, focus the dial and press an arrow key. There is no idle lock. Tap **Lock volume** to disable the controls. After an unconfirmed change, check the X8 before tapping **Unlock X8 volume**. **Fixed** means the X8 reports pre-out passthrough. **Activity → Device** shows the physical knob step and passthrough mode when reported. [Control behavior](android/docs/transport.md#changing-volume)

### Lock screen dial

1. With the phone unlocked and the X8 connected, tap **Live → Lock screen dial → Open dial**. Check the input and output, leave the dial on screen, then lock the phone.
2. On wake, wait for **Live** and turn directly. Start with a small downward step and confirm it on the X8. The lock screen shows X8 dB and the saved mark when available. Headphones show gain. Speaker SPL stays in the app and widget. Sleep or loss of focus stops an active gesture. Start a new one to continue.
3. Tap **End session** to close it early. The session expires after 30 minutes including time asleep. **Anyone holding the phone can adjust volume during this session.** Opening the dial gives no access to the rest of X8 Monitor. A change of audio route ends the session when detected.

## Dial units

The **large number** follows the X8 display. The old 68% reading corresponds to index 136 and **−32 dB**. Turning up one index changes the displayed setting by 0.5 dB. The dial gives **65% of the arc** to −40 through −15 dB, the former 60–85% range. The full adjustment range remains available.

The display follows the output that the X8 reports. Check the equipment that is actually connected. The app cannot identify a speaker or headphone model from the cable. Changing the displayed profile sends no commands to the X8.

| X8 output | What to expect in Overview and the widget |
| --- | --- |
| Variable XLR | **LYD 5** with an estimated listening level below the X8 setting when available. |
| Headphones | **T5** with the reported gain. Use [Listening level](#listening-level) for a manual estimate per ear. |
| RCA or combined line outputs | The X8 setting. These outputs do not activate the automatic XLR speaker estimate. |
| Fixed speaker output | **Fixed**. The X8 bypasses the volume control. |

At index zero the dial shows a dash and **Minimum**. Check mute on the X8 itself. If **Last known** appears, reconnect or refresh before relying on the reading.

**Choose a display.** Tap **Units** beside the DSP indicator or open **… → Dial units**. After upgrading, **X8 dB** is the default. **Percentage** and **X8 index** are still available on Overview. Changing the display leaves the volume alone.

**Mark a familiar setting.** With your usual source and output selected, choose **Units → Mark usual**. A mint tick marks the saved setting for this route. The **X8 dB** row compares the current setting with the mark or the start of the connection. **Clear** removes the mark.

**Check the X8 scale.** For a measured speaker reference, choose **Units → Check X8 display** with passthrough off. Tap **Yes, follow** only if the suggested dB value matches the X8. If it differs, use [two matched readings](android/docs/levels.md#following-the-volume-setting). **Save speaker setup** and **Same setup · Reuse** keep this optional two-point calibration separate from the automatic speaker model.

The primary screens fit the tested phone windows without page scrolling. Tap the status indicator for USB mode, processing and the latest read. **Activity** separates the check, device properties and recent events. In **EQ presets** and **Compare EQ**, tap **Filter bank** for details and **Response model** to restore the plot. Long details, generated results and enlarged text may still scroll.

## Visualizer

Tap the gold waves at the top for a [rotatable spectrum, EQ models and dual VU meters](android/docs/visualizer.md). The silent demo works offline. To use your own music, start playback on this phone and choose **Use phone audio → Start**. The player must permit capture. From the connected dashboard, tap **Overview** inside the visualizer to put the stereo meters below the volume dial. **Stop** restores the EQ preview. The app processes the signal locally and stops when you leave. These readings describe the phone signal. The X8 and speakers can alter the sound downstream.

## Listening level

Open **Overview → Listening level**. The calculator follows the active X8 output. Select a different calculator here to try values locally. This leaves the actual output, EQ, gain and volume alone.

- **LYD 5 → Settings** starts at −6 dB rear sensitivity, 3.5 m, 4.2 V over XLR and −18 dB music level. Check both speakers and adjust the assumptions. Tap **Done** with the matching variable XLR output active to keep the settings on this phone. **Analyze file** uses up to the first 30 seconds of a local recording.
- **LYD 5 → At seat** uses an SPL meter reading for the same seat, passage and source level. [Check the X8 display](#dial-units), check EQ if prompted and enter the measured level. Select **Remember on this phone** for automatic reuse with the same setup, then tap **Use reading**. Leave it unchecked for this session only. [Measurement and reuse](android/docs/levels.md#link-a-measured-lyd-5-level)
- **T5** accepts a known average power or RMS voltage for one channel. The gain label alone cannot tell you the level at your ears. [Model and limits](android/docs/levels.md#electrical-and-acoustic-model)

## Soundware

Open **Soundware** on the welcome screen or tap the top **…** while connected. In the v0.24.1 source, **EQ tutorial** opens [offline practice](#eq-tutorial) above the model selector. Switch between models to inspect specifications, connector details and LYD 5 switches. The cards link to each model’s three local profile comparisons in a demo or connected session. Tap **Listening on** in AI EQ to view your selected model. See [sources and next priorities](docs/soundware.md).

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

In **EQ presets**, the dropdown previews a saved slot locally. [Edit EQ](#edit-and-apply-eq) starts from a copy of that slot. To switch directly to the saved preset, tap **Select on X8**, review the current and target presets, then confirm the selection. Wait for the X8 to report the result.

- **EQ presets → Compare EQ** overlays any of six [local profiles](profiles/README.md) on a reported X8 preset. Follow the device selection or pin an individual slot. A changed or replaced pin must be selected again. If the device goes offline the reference curve and difference disappear.
- **Filters only** compares tonal balance. **With preamp** includes both digital trims. The number under the cursor is local gain minus reference gain in dB. Positive means the local model adds more gain at that frequency. Tapping a frequency button moves the cursor to a filter center. No selection in this view is sent to the X8.

## Reading the graph

![Local T5 Vocal overlaid on a demo reference](reports/eq-preview.png)

Gold follows the preview. The dashed mint curve represents the reference. A demo reference always uses sample data. Both curves share the same scale and sample rate. Drag horizontally or enter an integer frequency to evaluate the filter cascade directly. A marker reaches the plot boundary when the magnitude falls outside the displayed scale. The response is floored at −160 dB.

The plot sums the modeled magnitude of each filter in decibels and adds each reported preamp once when preamps are included. The calculation uses 513 logarithmic anchor points, in-range filter centers and a refined estimate of the strongest sampled peak. The [filter implementation](android/assets/eq.js) supports the 11 documented enum values. It uses Q-based shelves, unity-peak band-pass and bilinear first-order filters. All-pass changes phase only. Bypass has unity magnitude. The [Audio EQ Cookbook](https://www.w3.org/TR/audio-eq-cookbook/) describes the reference filter equations.

The readout estimates a digital response. Automatic gain compensation, channel-specific behavior, phase, intersample peaks, analog gain and the headphone or room response are outside the model. A positive peak flags potential clipping of a full-scale signal. A negative one cannot establish listening safety. Missing rate information, DSD or PCM above 192 kHz gives a labeled 48 kHz reference. A preset may be selected while EQ processing is off.

## EQ library

The phone library stores generated designs, notes, votes and imported room data. Back it up before changing phones. X8 preset snapshots use a [separate backup](#manage-x8-presets). For upgrades from v0.10, the first launch imports the saved recipe for each model.

- **AI EQ → Save on phone** adds a named version and optional listening notes. Compare two curves or undo the last library edit.
- While connected, expand a saved version in **Versions** and tap [Edit EQ](#edit-and-apply-eq) to tune a copy. The saved phone version stays intact.
- **EQ library → A/B** records listening preferences. Switch presets manually on the X8 and mark both as heard before voting. You can resume an unfinished session.
- **Room** imports LYD 5 left and right measurements from REW text or CSV. **Backup** exports the library or previews a restore before replacement.
- **TR / EN** switches the app interface and remembers your choice.

See the [app guide, backup contents and device checks](android/docs/library.md). Screenshots below use example data. The curves, saved votes and names are synthetic.

| Versions | Listening | Room |
| --- | --- | --- |
| ![Version comparison](reports/library.png) | ![Manual listening session](reports/listen.png) | ![Synthetic measurement and prediction](reports/room.png) |

## AI EQ

Use [Edit EQ](#edit-and-apply-eq) to adjust the result before applying it. To use the design as proposed, choose **Apply on X8**. [Live A/B](#live-eq) opens the advanced comparison and **Save on phone** keeps a local version. Designing a curve leaves the X8 unchanged.

In a preview, check **Suggested** for the strength, the matching A/B results and the preamp calculation. **Preview** tries that strength locally. The comparison shows how the draft differs from the current preset at three frequencies. [How local preferences work](android/docs/ai-recommendations.md)

### Listening presets

Choose **AI EQ → LYD 5** for variable XLR or **T5** for headphones. Tap **Speech**, **Stadium** or **Music**. **Start here** marks the suggested strength. **Details** shows the listening tip and manual preamp. **Custom EQ** returns to your request.

1. With a live X8, tap **Apply on X8**. Check the output, current preset and proposed preset. The same action appears for missing presets under **Overview → Modes**.
2. Tap **Select on X8** to reuse a preset whose filters and manual preamp match. If it is already selected, no switch is needed. With no match, tap **Create & apply**. The app chooses an unused name and leaves existing presets intact. If the bank is full, back it up and [manage the 50 slots](#manage-x8-presets) first.
3. Keep the review open until the app verifies the saved curve and selection on the X8. If PEQ is off, tap **Enable PEQ** separately. A verified selection can still be bypassed. Check DSP and the audio format if you cannot hear a change.

If an audition is pending, return to **Live A/B → Hear A** first. If the connection drops, refresh before trying again. The new preset may already be saved. Avoid editing the same bank in another controller during the change.

| Review before applying | Verified selection |
| --- | --- |
| ![Review of the current and target presets on a simulated X8](reports/apply-0231.png) | ![Verified selection on the simulated X8](reports/match-0231.png) |

### Custom requests

**AI EQ** opens with **Local model** selected. An untouched editor suggests LYD 5 for XLR and T5 for headphones. Confirm the connected equipment yourself.

1. Enter a short request such as “Clearer vocals and less bass” or “Daha net vokal, daha az bas”. Choose a strength and tap **Design EQ**. The [local classifier](docs/intent-model.md) recognizes ten tonal goals in English and Turkish and works offline.
2. Inspect the curve and preamp. **Compare with X8** overlays the draft on a saved preset. Choose **With preamp** to include digital trims. Use [Apply on X8](#listening-presets) when ready.
3. **Save on phone** adds a named version to this model’s library. **Load saved** restores the most recent one. For a standalone text copy, expand **Manual export** and tap **Copy EQ**. Direct application needs no clipboard or browser.

### Assistant setup and limits

Choose **Assistant (optional)** only if you want an external assistant to interpret your request. Review the request before sharing it. **Try example** previews the reply format without contacting an assistant. The app has no AI service credentials and sends no request automatically.

The [MCP guide](mcp/README.md) covers local stdio clients. The [ChatGPT setup guide](mcp/REMOTE.md) covers Streamable HTTP and a private tunnel. Both transports use the same [filter designer](android/assets/designer.js). Running either server requires a separate host. A direct ChatGPT connection requires setup on the web. The phone can exchange plain text immediately. This project has no integration with Luxsin’s cloud AI.

A reply selects up to four tonal goals. The app rejects unknown goals, opposing pairs and mismatched devices. Numeric gains, commands and arbitrary URLs are outside the recipe format. The selected goals map to broad preference filters. The T5 and LYD 5 vocal settings reuse the existing project profiles. The 48 kHz margin is a modeled steady-state value with manual preamp. It cannot predict room response, intersample peaks, hardware behavior or listening level. The [earlier test report](reports/ai-tests.txt) covers 1,302 distinct device, intensity and goal combinations at four rates, plus invalid inputs.

## Connection diagnostics

| Observation | Meaning and next check |
| --- | --- |
| Live | A filtered status snapshot passed validation. The volume field is a raw index. Physical mute and jack identity remain unknown. |
| No X8 found | Some X8 firmware or networks may offer no compatible announcements. Enter the address from **About → Mobile Control** once. |
| Stale | The previous data is retained for reference. Check the device IP, Wi-Fi, VPN routing and network isolation. Tap the status indicator to retry. |
| Status works but no EQ | Reopen the EQ tab or use refresh. Preset schema support must be checked separately. A rejected entry keeps its original index. The viewer hides the curve if the result cannot be modeled. |
| X8 unreachable or unexpected format | Record the short UI error, firmware and whether the counter still opens. Avoid sharing raw configuration responses, MAC addresses or network captures. |
| No X8 available | Use the [written tutorial](docs/EQ-Tutorial.md), silent demo or offline lab. The v0.24.1 in-app tutorial also works offline. |

The [native transport](android/docs/transport.md) uses fixed endpoints for reads and separately checks every requested setting change. The dashboard polls the counter about once per second in the foreground, refreshes the full state after a change or 30 seconds, and reads presets while the EQ view is open, after **Load curve** on Overview, in Modes, during an EQ review or during a requested connection check. Failed reads invalidate pending work. The dashboard remembers the local IP separately from the private EQ library. The simulator separately saves its synthetic journal when local storage works. Plain HTTP provides no device authentication. Keep the X8 on a trusted LAN.

## Checking a connection

- **Activity → Run check** reads status, the change counter and presets in sequence. **Copy report** puts the result on the Android clipboard. If the initial status read fails, the same copy button appears below the connection error. The app never sends a report. It omits the IP, preset names, settings, playback metadata and raw replies.
- A network failure during a preset read marks the dashboard stale. The app checks status again and retries presets once if that view is still open. Leaving the foreground cancels outstanding reads.
- **Lab → Startup → Run rehearsal** runs [six simulated cold start checks](docs/startup-rehearsal.md) in separate memory. It exercises the first-failure rollback policy and verifies the clock display across a minute boundary. Try either additional fault to see where the diagnostic stops.

These are software test results. Android installation, the stock 1.0.31.0 response format on the owner's unit and native X8 startup still need physical verification.

| Android check with simulated replies | Isolated firmware simulation |
| --- | --- |
| ![Successful connection check with a simulated device](reports/connection-preview.png) | ![Six simulated startup checks](reports/startup-preview.png) |

## Offline firmware lab

**Lab → Scenarios → Double failure → Run RAM test** starts the [offline rescue diagnostic](docs/ram-rescue.md). The renderer runs in simulated RAM with audio blocked and both failed builds still excluded. The simulator checks synthetic proof of output inhibition. The physical circuit remains unknown.

Open a local copy of [X8-Firmware-Lab-v0.7.0.html](X8-Firmware-Lab-v0.7.0.html) in a modern browser with WebAssembly enabled or use the Android lab. The C module is embedded. The layout reflects a 960 × 480 display target. Time advances on events. All feedback, identities, faults, level values and limits are synthetic. No sound is generated.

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

Run the commands below from the repository root. See [QA](QA.md) for recorded results and [Handover](HANDOVER.md) for interrupted releases and outstanding checks. Historical reports accompany the prebuilt lab pages. The project excludes SDKs, vendor packages, private signing material and compiled Android intermediates.

**Host and app checks**

Use Make, a C11 compiler, Python 3.9 or newer and Node 20 or newer for the host suite. The browser checks additionally need Python Playwright and Chromium. For example, run `python3 -B tests/ui_workbench.py`, adding `--chromium /path/to/chromium` for a system browser. Keep screenshots in a temporary directory when using `--shots`.

| Target or file | Purpose |
| --- | --- |
| `make check` | Run the C, Python, Node, WebAssembly, profile, AI model and MCP tests. The HTTP tests use temporary loopback listeners. No Android SDK is needed. |
| `make test` | Run eleven native C binaries and the Python tests under `tests/`. The Android fixtures run separately. |
| `python3 android/tests/run_native.py` | With the [Android toolchain](android/BUILD.md) configured, compile production sources and run Java fixtures, startup, build-input and API coverage tests. `--api` compares with a local copy of the reference. Reserve `--approved` for a staged signed candidate. |
| `node tests/check_eq_match.mjs` | Verify matching of manual preamp and active filters before reusing a preset. |
| `node tests/check_eq.mjs` and `node tests/check_monitor.mjs` | Check the curve math, frequency probe, retry timing, snapshot consistency and lifecycle using synthetic fixtures. |
| `tests/ui_monitor.py`, `tests/ui_dashboard.py`, `tests/ui_soundware.py`, `tests/ui_library.py`, `tests/ui_locale.py` and `tests/ui_bench.py` | Run with Python Playwright. All accept `--chromium` and `--shots`. The browser runs offline. |
| `tests/ui_overview_fit.py`, `tests/ui_quick_processing.py` and `tests/ui_eq_setup.py` | Check dial position and fit in both orientations, processing switch readback and direct preset application with simulated X8 replies. |
| `tests/ui_modes.py`, `tests/ui_processing.py`, `tests/ui_dial_motion.py` | Exercise mode selection and Undo, timing and processing, and turns with an active curve. Use Python Playwright and `--chromium` with a Chromium executable. |
| `tests/ui_workbench.py`, `tests/ui_live_eq.py`, `tests/ui_curve_editor.py`, `tests/ui_preset_manager.py` and `node tests/check_live_model.mjs` | Check the editor, temporary auditions, recovery, copy-only saving, UI guards and readback against synthetic presets. |
| `tests/ui_controls.py`, `tests/ui_recommend.py`, `tests/ui_level.py` | Check input review, confirmed edits, local suggestions and measured references in English and Turkish. Use Python Playwright with `--chromium`. |
| `python3 -B tests/ui_tutorial.py` | Exercise the [five-step lesson](android/assets/tutorial.js), language choices, three entry points and draft isolation. On a phone, also check that the book is disabled during preview and opening it keeps the draft and turns Live off. |

**Build and release checks**

The [Android build guide](android/BUILD.md) describes the SDK, JDK, APK inspection and signing. An independent test identity cannot update an existing distribution install. Keep signing material private and outside the source tree. A built APK, a source commit, a verified private feed and a phone installation are separate milestones. For distribution, follow the [approved build procedure](android/docs/updates.md#approved-builds) and [release handover](HANDOVER.md).

**Offline lab checks**

| Command | Scope |
| --- | --- |
| `node tests/check_bench.mjs android/assets/simulator.html` | Check the embedded module, all save boundaries on six routes, failed-image exclusion and single-bit corruptions. Repeat with `X8-Firmware-Lab-v0.7.0.html` to test the standalone page. |
| `node tests/check_display.mjs X8-Display-Lab-v0.8.0.html` | Compare all 48 layouts and 288 frame hashes without rebuilding the page. |
| `make arm` | Run the simulated policy and display checks on a generic ARM926EJ-S. The reference environment used Zig 0.14.1, Unicorn 2.1.4 and pyelftools 0.32. |
| `make build/display.wasm` then `python3 -B tests/ui_display.py` | Compile with Zig and compare the checked-in display page with the template and WebAssembly. Run the browser tests. |
| `make display` or `make simulator` | Regenerate only when intended. The first overwrites the tracked standalone display page. The second replaces the Android simulator asset and writes a copy under `build/`, leaving the top-level 0.7 page untouched. Review generated diffs. |
| `make console` and `make sample` | Rebuild the earlier [0.4 console fixture](X8-Recovery-Lab.html) under `build/` and render the display diagnostic to `build/sample.ppm`. |

The earlier stock comparison tools accept only the documented fingerprints. The [official downloads](https://luxsinaudio.com/pages/download-for-x8/) share a filename. For optional offline verification, provide separate local files as OLD and NEW to the compare and profile Make targets. The profile check requires libucl1. No vendor code or packages are bundled.

## Listening controls in v0.18.0

The images below show v0.18.0. Current builds accept a deliberate turn as soon as the dial is live. The [lock screen dial](#lock-screen-dial) now shows dB.

| [Lock screen dial](#lock-screen-dial) | [Stereo meters](#visualizer) |
| --- | --- |
| ![Lock screen dial before enabling the volume controls](reports/listening-dial.png) | ![Volume and phone audio meters on Overview](reports/listening-meters.png) |
| **Live → Lock screen dial** | **Visuals → Overview** |

These historical previews use simulated readings. The [release history](CHANGELOG.md) records what reached the phone feed.

## Evidence

Use the [quality record](QA.md) for the maintenance pass. The linked lab reports and previews below describe their individual runs and versions. They cannot establish a phone installation or physical X8 behavior.

- [Display lab tests](reports/display-test.txt) · [Memory and frame contract](docs/display-port.md)
- [Native reports](reports/host-tests.txt) · [Sanitizers](reports/sanitizers.txt) · [ARM emulation](reports/arm-test.txt) · [Browser and WebAssembly](reports/browser-tests.txt) · [Monitor and EQ](reports/monitor-test.txt)
- [Roadmap](ROADMAP.md) · [Technical design](docs/Luxsin-X8-Development-Plan.md) · [Hardware evidence](docs/hardware.md) · [Board analysis](docs/board.md) · [Hardware map](reports/Luxsin-X8-Hardware-Map.json) · [Regression matrix](docs/regressions.md)
- [Stock recovery](docs/stock-recovery.md) · [Package inventory](reports/stock.json) · [Application fingerprints](reports/profile.json) · [Detection model](docs/detection.md)
- [Draft questions for Luxsin](docs/luxsin-request.md) and [ITE](docs/ite-request.md) remain unsent.

The owner reported 1.0.31.0 as the study baseline. A real X8 and phone are still needed to verify live audition, restoration, selection, readback and audible results for this maintenance pass. The first hardware milestone is a supported RAM-only display trial on matching development hardware with independently verified output inhibition and recovery. Board revision, processor variant, flash geometry, calibration boundaries, the physical mute circuit and a dependable recovery path remain unresolved. The simulator makes no changes to the factory bootloader, DSP or storage.
