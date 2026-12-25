# X8 Monitor and firmware lab guide

[Project home](README.md) · [EQ tutorial](docs/EQ-Tutorial.md) · [App updates](#app-updates) · [Move your library](android/docs/MIGRATION.md) · [Quality checks](QA.md) · [Roadmap](ROADMAP.md) · [Handover](HANDOVER.md)

**X8 Monitor v0.28.0 (2800)** adds [curve-aware suggestions](#suggest-changes-to-the-current-curve), an optional ChatGPT handoff and [Live EQ timing](#live-eq) to EQ Studio. Start with the [illustrated tutorial](docs/EQ-Tutorial.md) or go straight to [blind listening](#blind-comparison). From v0.26.0, check [App updates](#app-updates) for a newer release of `com.talha252.x8monitor`.

**Keep v0.24.1 (2401) installed** while you [copy its EQ library](android/docs/MIGRATION.md) to the new app. It remains on the [original feed](distribution/android/stable.json) for `com.lab.x8`. [Delivery passed](https://github.com/talha252/luxsin-x8/actions/runs/50325280738). This version uses a preset dropdown and numeric fields under the graph.

| On your phone | Sound and EQ | Development |
| --- | --- | --- |
| [Connect](#first-session) | [Practice offline](#eq-tutorial) · [Edit and apply EQ](#edit-and-apply-eq) · [Listening level](#listening-level) | [Recovery simulator](#offline-firmware-lab) |
| [Control volume](#volume) · [Home screen widget](#home-screen-widget) | [Live EQ](#live-eq) · [Compare presets](#comparing-presets) | [Display lab](#display-lab) |
| [Controls](#x8-controls) · [Device tools](#device-tools) | [EQ library](#eq-library) · [Preset backups](#manage-x8-presets) | [Reproduce checks](#reproducing-the-checks) |
| [Audio rack](#audio-rack) · [Visualizer](#visualizer) · [Dial units](#dial-units) | [Soundware](#soundware) · [Listening modes](#listening-modes) | [API coverage](android/docs/api-coverage.md) |
| [Troubleshoot a connection](#connection-diagnostics) | [AI EQ](#ai-eq) | [Evidence](#evidence) |

## EQ tutorial

Start with the [step-by-step EQ tutorial](docs/EQ-Tutorial.md). The in-app **EQ tutorial** (**EQ rehberi**) introduced in v0.24.1 works in English and Turkish without connecting to an X8. Choose the app language with **TR / EN**.

| Where you are | How to open it |
| --- | --- |
| Welcome screen | Tap **EQ tutorial** before connecting. |
| Overview, demo or connected | Open the top **…** menu and choose **Soundware → EQ tutorial**. The **…** in the processing row opens effect details. |
| EQ editor | Tap the book in the top bar near **Done**. The editor keeps the draft and switches **Live** off. |

The lesson uses example values. It sends no commands and saves no presets. If the book is unavailable, finish any gesture, confirmation or pending request. During a temporary preview, first [restore the saved sound](#keep-the-change-or-return). Returning to the editor leaves Live off.

### Follow the five in-app steps

1. Tap **Try the editor**. The lesson uses a synthetic preset named **Studio**.
2. At **340 Hz**, set band 1 gain to **−4 dB**. Tap **1**, swipe down in empty graph space, then tap **Gain** and use the ruler to finish. **Show me the edit** demonstrates the change. Tap **Next**.
3. The lesson moves preamp to 0 dB. Tap **Set to**. With the other bands untouched, +2.5 and +1.8 dB of boost call for **−4.3 dB** of trim.
4. Tap **B Edited**, then **A Original**. Compare the dip around 340 Hz visually. The solid line follows your choice.
5. Under **Practice only**, try creating a copy, returning to the original and selecting the copy again. The simulated count stays at two presets. **Finish** closes the lesson and clears its example.

### Practice one change in the silent demo

This separate exercise also works on v0.24.0. The demo uses a different preset.

1. From the welcome screen, choose **Explore demo → Overview → Edit EQ**. Look for **Demo** and **Studio contour**. Leave **Live** off.
2. Select band 3, the peak at **2,650 Hz**. Change **Gain** from **+2.6** to **+1.6 dB**. Keep **Q** at **1.20**. The edited line should fall near the numbered point.
3. Tap **Set to** if prompted. The draft now needs **−4.1 dB** of preamp or lower. The two boosts total 4 dB and the low shelf at Q 0.71 adds a 0.1 dB reserve.
4. Try **B Edited**, then **A Original**. The demo simulates the actions in silence. **Apply on X8** is unavailable. Tap **Done** and discard the practice draft.

## First session

1. Open **… → App updates**. Check the installed version and package before importing anything. Each installation remembers its own X8, library and settings.
2. [Practice an EQ change](#eq-tutorial) without hardware. For a separate graph check, choose **Explore demo → EQ Studio → Presets → Change preset → Overlapping peaks**. The demo uses fictional readings. Tap **Details** and type **1117** in the Hz box. At the demo rate of 96 kHz the preview should show **+3.00 dB**, with the dashed reference at **−2.77 dB**. Tap the status indicator to exit the demo.
3. Put the phone on the same trusted network as the X8. If the app has already reconnected, check the displayed unit and output. If you see a prefilled address, compare it with **About → Mobile Control** and tap **Connect**. Otherwise tap **Find X8** and choose your device, or paste its address and tap **Connect**. [How reconnection works](#remember-your-x8)
4. Open **Activity → Run check**. Keep the X8 idle until the report appears. If it shows **Review**, use **Copy report** to share the short error codes. The report stays fixed until another check, a new connection or a disconnect.
5. Compare the input, output group and format with the front panel. Open **EQ Studio → Presets**. Check the selected name against Luxsin’s interface. Use **Change preset** to preview another curve. Leave **Select on X8** untouched and check that the device selection is unchanged. There is no need to change sources, play sound or adjust the volume.
6. Select **EQ Studio → Presets → Compare EQ**. Choose **T5 Vocal** or **LYD5 Vocal**, then choose a reference. To check the calculations without hardware, compare T5 Vocal against Flat reference in the demo. At 2400 Hz expect +3.36 dB with Filters only and −1.64 dB with the preamp.
7. Tap **Lab** to suspend monitoring. Android Back returns to the dashboard. **Firmware lab** is also accessible before connecting.

In an earlier check the owner’s browser showed **199** at the counter endpoint. This is one sample of a state-change counter. It can change or reset. It says nothing about the level, number of presets, device identity or firmware version. The app still requires a valid model and numeric version from a separate status response. Earlier [offline checks](reports/monitor-test.txt) used simulated responses. Live device results must be verified separately.

## Remember your X8

After a successful connection, X8 Monitor saves the address on this phone. A failed attempt leaves the last working address intact. When the X8 reports a usable device ID, **Reconnect on launch** starts enabled. To turn it off, tap the connection status, disconnect and clear the checkbox. The address stays saved. A device without a usable ID requires a **Connect** tap each time.

If the router changes the IP, the app tries the saved address first on launch. If that fails, it looks for X8 announcements and follows a single matching device after another status check. To find it yourself, disconnect and tap **Find X8**. If no device appears, check Wi-Fi and VPN routing, then copy the new address from **About → Mobile Control**. You can paste the local HTTP address or enter just the IP. An optional DHCP reservation on your router can keep the IP stable. No port forwarding or router UPnP setting is required.

A short network failure can trigger one extra status read. If the connection drops, tap **Retry** to check immediately. After three missed reads, **Find X8** ends the previous session and searches again when available. A single match for the saved X8 reconnects after verification. The app also checks again when Wi-Fi returns in the foreground. It never repeats a setting change automatically. If a change was in progress, confirm the actual selection and settings before trying again.

When Android switches to mobile data, the app can still use a single available local Wi-Fi or Ethernet network. With a VPN as the default, connect manually through that VPN. Automatic startup, widget access and search stay offline in that case. See [network recovery](android/docs/transport.md#network-route-and-recovery).

An address change for the same recognized X8 keeps your EQ backups, speaker setup and usual volume markers. Confirm **Use this X8** only to replace the saved unit. Replacing the saved X8 clears local speaker settings, the saved seat reading and volume markers. The two devices keep separate EQ backups. Connecting and finding devices make no changes to the X8.

[Saved connection](reports/reconnect-saved-022.png) · [Choosing a device](reports/reconnect-found-022.png) · [Offline reconnect tests](tests/ui_reconnect.py). These examples use simulated addresses.

## App updates

Finish any temporary audition and verify the saved selection before installing. Android can restart the app. Save important work first. From v0.27.0, use [History](#studio-history) for local snapshots.

**Upgrading from v0.25.0** · If you see **Manual updates**, get the first update from [GitHub Releases](https://github.com/talha252/luxsin-x8/releases/tag/v0.26.0). Keep it installed. Android can update `com.talha252.x8monitor` in place with the same signer. No library import is needed.

**From v0.26.0 onward** · Open **… → App updates**. The public version needs no GitHub account or token.

1. **Check on launch** is on by default. The app checks for a new release when you open it or return after Android stopped it. It never polls on a timer or schedules background update checks.
2. A newer APK can download on your current connection, including mobile data. To choose when to check, turn off **Check on launch** and tap **Check now** on Wi-Fi.
3. When a verified update is ready, open **App updates**. If prompted, choose **Open Android settings**, grant the requested install permission and return to X8 Monitor.
4. Tap **Install update** and confirm in Android. Reopen **App updates** to check the installed version. A download alone leaves the installed version unchanged.

**From v0.24.1** · **Check now** in `com.lab.x8` checks the [original feed](distribution/android/stable.json) only. Use [library transfer](android/docs/MIGRATION.md) to move saved EQ work to the separate app. Keep the original for local preset snapshots and settings.

If a check fails, keep the current installation. Verify the internet connection and package name, then tap **Retry** or **Check now**. See the [update guide](android/docs/updates.md) for details.

## Edit and apply EQ

Open **EQ Studio** from the bottom bar after connecting or entering Demo. For an immediate copy of the X8 selection, tap the curve or **Edit EQ** on **Overview**.

- **Presets** shows the saved selection. Tap **Change preset** to inspect another curve, then **Edit** to work on its copy. **Details** shows the filter list and frequency probe. Browsing leaves the saved selection alone.
- **Edit** opens the selected source. The source picker includes X8 presets, compatible phone versions and **New · Flat**. During ordinary listening, **A Original** always refers to the preset selected when the editor opened. **B Edited** follows the draft.
- **AI EQ** designs a separate recipe. Once it has a result, tap **Edit** to work on that copy. To modify an existing draft directly, use [AI EQ inside Edit](#suggest-changes-to-the-current-curve).

| Goal | Use | What changes |
| --- | --- | --- |
| Keep a draft on the phone | **Edit → History** | Named snapshots remain local to this setup. |
| Run a concealed listening trial | [Blind A/B](#blind-comparison) | The X8 receives temporary curves. Completed trials have their own history. |
| Listen temporarily | **B Edited**, **A Original** or **Live** | The X8 receives a temporary curve. The selected preset stays saved. |
| Keep a selection on the X8 | **Apply on X8** and review | The app reuses a match or creates a new preset after confirmation. |
| Keep a generated design on the phone | **AI EQ → Save on phone** | The phone library stores the generated design. Later edits in the editor remain separate. |
| Vote, back up or manage the bank | [**EQ Studio → Presets → Live A/B**](#live-eq) | Listening votes and backups stay on the phone. Confirmed changes to the bank reach the X8. |

### Change one band

1. Check the output and preset name. The editor dropdown chooses the draft source. Try an X8 preset, a phone profile or **New · Flat**. You can also start from **EQ Studio → Presets → Edit EQ**, an **AI EQ** result or **EQ library → Versions**.
2. Tap a band number. If the row extends past the screen, swipe along it to reveal more bands. Drag the point itself or start on empty graph space to keep your finger clear of it. The first direction locks the gesture. Swipe up to boost, down to cut, left for a lower frequency or right for a higher one. Lift before switching axes.
3. Tap **Frequency**, **Gain** or **Q**. Tap left or right of the ruler center for one step of **1 Hz**, **0.1 dB** or **0.01 Q**, or slide across several marks. To reduce a peak from +2.0 to +1.0 dB without changing its frequency, select Gain and move ten steps left.
4. Open **More** for exact numbers, filter type, Q, preamp and band management. **Bypass** sets that band to zero gain while retaining its value in the draft. **Done** inside More closes the panel. **Undo** reverses one edit. **More → Redo** reapplies it. **More → Reset all** returns to the starting draft.
5. The editor graph shows filter shape before preamp. Compare the solid draft to the dashed original. Tap **Set to** for the suggested trim when prompted. If the required trim exceeds 15 dB, reduce the boosts manually or choose **Review fix**. Read the new gains and preamp, then choose **Adjust copy** to change the draft or **Cancel** to leave it alone.

Expand the graph for more space. Pinch to zoom, pan with two fingers and tap the zoom factor to fit the whole curve. Back exits full screen. Tap **Look** to open **Graph style**. Choose one of ten palettes and toggle **Individual bands**. These settings are separate from [Visualizer themes](android/docs/visualizer.md#themes-and-settings). Changing the view or palette leaves the filters intact. Tap **Headroom** to compare the modeled peak after preamp with the conservative trim required for playback. The graph cannot detect actual clipping.

Manual drafts support one to ten bands. A **Peak** shapes a region around its center frequency. Higher peak Q makes the change narrower. A **Low shelf** adjusts bass below the transition and a **High shelf** adjusts treble above it.

| Field | Accepted values |
| --- | --- |
| Frequency | Whole Hz from 20 to 20,000. For listening, keep each active frequency below half the PCM sample rate. |
| Gain | −15.0 to +15.0 dB in 0.1 dB steps |
| Q | 0.10–10.00 for a peak and 0.10–0.71 for a shelf, in 0.01 steps. Switching to a shelf reduces an excessive Q to 0.70. |
| Preamp | −15.0 to 0.0 dB in 0.1 dB steps. Allow for all positive gains and an extra 0.1 dB per nonzero shelf at Q 0.71. |

If the preset uses automatic preamp, choose **Edit a manual copy** to retain compatible bands and start with the displayed manual trim. Loudness may differ. For unsupported filters or incompatible values, choose another source or **New · Flat**. The original stays intact. [Filter limits and preamp rules](android/docs/transport.md#live-eq)

### Suggest changes to the current curve

1. Open **AI EQ** inside **Edit**. Try “Clearer vocals and less bass” or “Daha net vokal, daha az bas”. You can also choose up to four goals. The [offline model](docs/intent-model.md) interprets the words on this phone.
2. Check the output and the [three readings](reports/assistant-28.png) for bass, presence and treble. These describe your filters before preamp. Tap **Review changes**. The [assistant](reports/review-28.png) explains each proposed band and can reduce or skip changes already present in your draft. Try **Gentle**, **Standard** or **Strong**. Inspect the band numbers, frequencies and proposed gains. Tap a row to exclude or restore it. The graph compares the filter shapes before preamp. Check the proposed preamp separately.
3. Tap **Use in draft**. This changes the local copy with Live off. One **Undo** reverses the group. If a temporary preview was already playing, **B Edited** sends the new version when you choose to hear it. If the proposal exceeds the band or trim limits, reduce its strength or deselect changes. See [how suggestions fit the current draft](android/docs/ai-recommendations.md).

**Optional ChatGPT handoff.** Tap [ChatGPT](reports/chatgpt-28.png), describe the problem and open **View request**. The text includes your words, output profile, sample rate or reference, preamp and filters. Tap **Copy request** and paste it into ChatGPT. When connected, the [MCP tool](mcp/README.md#ask-chatgpt-about-an-existing-draft) can check the goals. Back in **Edit → AI EQ → ChatGPT**, paste only the single `X8EQ1` line and tap **Review reply**. The app checks that the profile matches and computes the edits on your phone. Nothing is sent automatically.

### Studio history

Inside **Edit**, open **History**. Give a snapshot a name and tap **Save** before trying a different approach. Use **Load** to bring it back or **Resume** to retrieve an interrupted draft. If History is unavailable during a preview, restore the saved sound first.

- Select the same X8, output and starting preset. The snapshot includes the selected band, ruler, bypass flags, preamp and filter settings. Loading it keeps Live off and adds one undo step. Check the result before listening.
- Undo and redo track edits in this session. Reopening the app starts a fresh undo history. The interrupted draft is cleared on explicit discard or successful Apply. Named snapshots remain until removed.
- These copies stay on the phone and are outside [library exports](android/docs/library.md). They are separate from [X8 bank backups](#manage-x8-presets).

### Listen without saving

The **Live** label on Overview describes the connection. **Live** in the editor controls automatic preview. Start at a low volume. Preview needs variable XLR or headphones, PEQ and audio processing switched on, active DSP and supported PCM from 8 to 192 kHz. If PEQ is off, tap **Enable PEQ** and review the saved selection. The draft stays local. For a fair comparison, replay the same passage. Loudness can differ between curves.

- **Live** starts off. Tap **B Edited** to hear the draft or **A Original** to hear the preset selected when you opened the editor. A stays fixed even if you change the draft source. The X8 reports its saved preset list but cannot confirm which temporary curve you hear.
- With **Live** on, a valid change can preview when you lift your finger from the graph or ruler. A cancelled swipe sends nothing. A ruler tap, **Undo** or **Set to** can also preview a valid change. Edits inside **More** and **Adjust copy** stay local. Tap **B Edited** to listen to them. Switching draft source or leaving the app turns Live off. Turning Live off stops automatic previews. A temporary curve may still be playing.
- To stop without applying, tap **Done**. If a preview is active, choose **Restore & discard** to send the current saved selection again and discard the draft. **Keep editing** returns to the draft. **Leave anyway** can leave a preview active if the X8 is unreachable.
- After a lost connection, check the device, output and selected name before restoring the saved curve. The app does not replay commands on reconnect. If the editor is closed, use **EQ Studio → Presets → Live A/B → Hear A** to restore the currently selected preset.

### Check one filter

Select a band with nonzero gain and tap **Band**. The editor turns Live off. It restores the current saved selection before starting if you already have a preview running.

- **With band** plays the whole draft. **Without band** removes just the selected filter’s gain.
- **Only this filter** applies that one filter to the full music signal. The rest of the EQ is flat. All three options keep the same draft preamp.
- Use **Restore & close** to send the current saved sound again. These actions leave your draft and preset list intact.

### Blind comparison

1. Use two compatible curves with manual preamps, a supported PCM signal and active PEQ. Open **Blind A/B** inside **Edit**. If a preview is active, the app restores the current saved selection first. Keep the source, output and volume steady.
2. Tap **A** and **B** and replay the same music passage for both. The app randomizes which letter means Original for each trial. **Estimated level gap** uses a [pink-noise model](android/docs/transport.md#blind-level-matching). It only lowers temporary preamps. The actual track may still sound louder with one curve.
3. Choose **A**, **B** or **No preference**. The app requests a restore of the current saved preset before revealing the order. **Restore & close** ends the trial without voting. Check the audible result on the X8. The device cannot read back the temporary sound.
4. If volume changes between sides, the trial stops. Closing the dialog sends nothing. When a temporary curve is still active, check the selected preset and tap **Original** or **Restore** to return to it. Live, B and Apply stay unavailable until recovery.
5. Open **History** inside Blind A/B to review or remove results for this output. Demo, identical filter shapes and interrupted trials save no votes. If the session breaks, check the output and selected preset, then [restore explicitly](#listen-without-saving).

### Keep the change or return

1. Tap **Apply on X8**. If an audition is active, the editor first sends the saved curve again. The review itself can therefore change what you hear. Review the output, selected and target names, changed band numbers and preamp.
2. Tap **Select on X8** for a matching set of active filters and manual preamp or **Create & apply** for a new preset. The name alone cannot establish a match. A matching selection needs no switch. A full bank of 50 can reuse a match. To add a new preset, [back up and manage the bank](#manage-x8-presets) first.
3. Wait for selection verification. **Enable PEQ** is a separate step if PEQ is off. Check for DSP bypass or an unsupported signal if you cannot hear a change. A failed confirmation can still leave a new preset on the X8. Refresh the bank before trying again.
4. Tap **Done** to return to the editor. After a selection change, **A Original** still auditions the starting curve. **Return to original** reselects the starting preset on the X8 after checking it. The new preset stays in the bank.

If the output, gain, input or preset bank changes elsewhere, stop and check the device. The open draft can remain visible while writes are blocked. Reopening starts a new session. If a temporary preview is active and you want to leave, **Done → Restore & discard** sends the current saved selection. After applying B, this restores B. **Return to original** instead changes the saved selection back to A. A disconnected phone cannot confirm either outcome. [Recovery after interruption](android/docs/transport.md#interrupted-operations)

## Live EQ

With Live enabled, lifting a finger sends a validated change before the final graph redraw. Open **Activity → Audio → Live EQ** for [timing details](reports/timing-28.png). Each connection keeps up to 64 attempts in memory. Successful previews and restores contribute to median and p95 times. The release rows cover touch edits only. Preflight, write acknowledgement and readback show where the X8 transaction spends time. A lost reply can also count as a timeout. The timestamps end at the app reply. Use a separate recording to measure the audible delay.

Use **EQ Studio → Presets → Live A/B** for listening votes, preset management and backups. **AI EQ → Live A/B** starts with an AI draft as B. To change the selected preset directly, use [Edit EQ](#edit-and-apply-eq). Choose **Explore demo** for a silent practice session. The comparison screenshots below show the earlier v0.21 interface with simulated readings.

| Compare | Edit a copy | Check the saved row |
| --- | --- | --- |
| ![A and B curves for two sample presets](reports/live-eq-021.png) | ![One peaking band and a matched preamp](reports/edit-eq-021.png) | ![A third preset saved separately](reports/presets-021.png) |

1. Start at a comfortable low level. Use headphones for the T5 or variable XLR for the LYD 5. Confirm the actual connected equipment. Listening needs active DSP, audio processing and PEQ with PCM from 8 to 192 kHz. Use **EQ Studio → Presets → Enable PEQ** if needed. The app leaves the volume, input, gain and processing switches alone.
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
- Tapping the widget dial opens the app without changing the listening level. The app no longer requires a volume unlock. The [Android lock screen dial](#lock-screen-dial) remains an optional, timed session.

## X8 controls

The large dial sits at the center of **Overview**. The EQ curve and processing icons share the same screen in portrait and landscape. Unpin the VU meter to return to the standard layout.

On Overview or the widget, tap a processing icon once to switch it on or off. In order, the six switches are **PEQ**, **Tone**, **Loudness**, **Width**, **Crossfeed** and **Effect**. Green means the X8 last reported the switch on. A dimmed icon is unavailable. Crossfeed requires headphones. PEQ uses the selected preset and leaves its filters intact. **Explore demo** changes sample readings only.

Tap **…** at the end of the processing row on Overview for the full **Processing** card. It shows tone and loudness gains, the raw threshold, balance, width, crossfeed, effect, scene and PEQ status. **Activity → Audio** shows the same readings. Scene is read-only.

Tap **Controls** above the dial or inside the Processing card. The icons group settings by function. Check the label and current value, then tap the setting to adjust it. Tap the input name on Overview to go directly to **Input**.

- **Audio** includes DSP, audio processing, PEQ off, tone, loudness, balance, width, crossfeed and effect presets. Turn PEQ back on using the **PEQ** icon or **EQ Studio → Presets → Enable PEQ**. Use the slider or ± to preview one value, then tap **Apply**.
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

## Sound presets

Open **Overview → Presets** and tap a style. The X8 firmware holds sixteen: Classical, Dance, Popular, Reggae, Live, Rock, Soft, Electronic, Club, Full bass, Full treble, Headphone, Hall, Party, Ska and Slow rock. The first screen shows seven and **More** shows the rest. **Off** turns the style off.

- The highlighted tile is the one the X8 reports. The app checks every change and never retries one by itself.
- A style uses the X8 **Effect** setting. Your EQ presets stay as they are, so an active PEQ curve still applies on top. Loudness can change.
- Styles need headphones or variable XLR, active DSP and PCM up to 192 kHz.

## Listening modes

With the X8 connected, open **Overview → Presets → Speech · Stadium · Music**. Use **Speech** for YouTube narration, **Stadium** for more crowd energy during football or **Music** for balanced vocals. XLR uses the LYD 5 profiles and headphones use the T5 profiles. Check the actual equipment plugged in before switching. Start at a low level.

- **Switch** selects a saved X8 preset with the matching filters and manual preamp. Loudness can change. The app checks the result. **Undo** returns to the previous preset while the relevant readings and slots still match.
- If the mode is missing, tap **Apply on X8** to [review the proposed preset](#listening-presets). **Create & apply** saves the curve in a new slot, selects it and verifies the result. Tap **Done** to return to Modes.
- **Review** appears when several other slots match. Check the first matching preset before selecting it, or choose another in **EQ Studio → Presets**. **Check** means the app cannot safely confirm a switch from the available readings. Check the output, active slot and preamp, then refresh.
- **Selected** identifies the chosen slot. If PEQ is off, tap **EQ Studio → Presets → Enable PEQ** separately. Check bypass on the X8 if the sound has not changed. The app cannot detect what you hear.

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

**Keep turning without lifting your finger.** The dial responds directly, with no unlock step or eight-step cap. The X8 sets the adjustment range. Each live step needs fresh motion and a verified response before the next step. Stop moving or lift to end the turn. A step already sent can still finish. On a keyboard, focus the dial and press an arrow key for a single step.

If the connection drops, check the X8 and wait for **Live** before starting a new gesture. **Fixed** means the X8 reports pre-out passthrough. **Activity → Device** shows the physical knob step and passthrough mode when reported. [Control behavior](android/docs/transport.md#changing-volume)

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

The primary screens fit the tested phone windows without page scrolling. Tap the status indicator for USB mode, processing and the latest read. **Activity** separates the check, device properties and recent events. Tap **Details** in **EQ Studio → Presets** and **Curve** to restore the graph. In **Compare EQ**, use **Filter bank** and **Response model**. Long details, generated results and enlarged text may still scroll.

## Audio rack

Place your phone at your listening position and tap the mint rack icon in the top bar. You can also open **Audio rack** from the microphone icon in **Visualizer**. A connected X8 is optional.

1. **Demo** shows simulated levels. Tap **Start mic**, grant Android microphone access and wait for **Mic on**. Keep the phone still and its microphone clear.
2. Choose **400 ms** for changes within a phrase, **3 s** for a steadier comparison or **Integrated** for the passage since the last reset. These LUFS values describe the microphone signal. The X8's volume setting and its **Loudness** switch are separate.
3. For an estimate in **dB(A)**, tap the **dB(A)** tile and match a [reference sound level meter](android/docs/visualizer.md#calibrate-a-room-reading). Without a reference, use the relative readings to compare two passages with the phone in the same position. This setup cannot measure sound pressure at your ears inside the T5s.
4. Tap **Stop mic** to end the session. Leaving the rack or sending the app to the background also stops capture and clears the reference. No audio file is saved.

See [rack meters and calibration](android/docs/visualizer.md#audio-rack) for the peak values, history, spectrum and session limits.

## Visualizer

Tap the gold waves at the top for a [rotatable spectrum, EQ models and dual VU meters](android/docs/visualizer.md). The silent demo works offline. To use your own music, start playback on this phone and choose **Use phone audio → Start**. The player must permit capture. From the connected dashboard, tap **Overview** inside the visualizer to put the stereo meters below the volume dial. **Stop** restores the EQ preview. The app processes the signal locally and stops when you leave. These readings describe the phone signal. The X8 and speakers can alter the sound downstream.

Tap the sliders beside the visualizer's source label to open [Look](android/docs/visualizer.md#themes-and-settings). Try **Winamp** for falling bars, **X8 LED** for separate channels or **X8 hybrid** to put the louder channel beside the X8 volume setting. The large dB value comes from the X8. The two dBFS values come from the audio source on the phone. **Reset** restores Classic. These choices affect only the display.

## Listening level

Open **Overview → Listening level**. The calculator follows the active X8 output. Select a different calculator here to try values locally. This leaves the actual output, EQ, gain and volume alone.

- **LYD 5 → Settings** starts at −6 dB rear sensitivity, 3.5 m, 4.2 V over XLR and −18 dB music level. Check both speakers and adjust the assumptions. Tap **Done** with the matching variable XLR output active to keep the settings on this phone. **Analyze file** uses up to the first 30 seconds of a local recording.
- **LYD 5 → At seat** uses an SPL meter reading for the same seat, passage and source level. [Check the X8 display](#dial-units), check EQ if prompted and enter the measured level. Select **Remember on this phone** for automatic reuse with the same setup, then tap **Use reading**. Leave it unchecked for this session only. [Measurement and reuse](android/docs/levels.md#link-a-measured-lyd-5-level)
- **T5** accepts a known average power or RMS voltage for one channel. The gain label alone cannot tell you the level at your ears. [Model and limits](android/docs/levels.md#electrical-and-acoustic-model)

## Soundware

Open **Soundware** on the welcome screen or tap the top **…** while connected. **EQ tutorial** opens [offline practice](#eq-tutorial) above the model selector. Switch between models to inspect specifications, connector details and LYD 5 switches. The cards link to each model’s three local profile comparisons in a demo or connected session. Tap **Listening on** in AI EQ to view your selected model. See [sources and next priorities](docs/soundware.md).

| Dynaudio LYD 5 | beyerdynamic T5, third generation | Original app update setup |
| --- | --- | --- |
| ![LYD 5 reference](reports/lyd5.png) | ![T5 reference](reports/t5.png) | ![Private updates](reports/updates.png) |

## Enabling PEQ and checking LYD 5 switches

**EQ Studio → Presets → Compare EQ** shows the output and the preset selected on the X8. If the switch is off, check the name and tap **Enable PEQ** once. The app verifies the setting on the device. Changing the local curve, choosing a different reference or browsing presets only changes the preview. Neither the app nor the updater automatically enables PEQ. [How readback works and what bypass means](android/docs/transport.md#enabling-peq).

**Soundware → LYD 5 → Rear panel** shows the five physical switches. Tap one, then choose a position to see its effect. The illustration works offline. The values are examples and the speakers cannot report switch positions over their analog connection.

| Compare EQ with simulated data | Interactive switch guide |
| --- | --- |
| ![Enable the selected preset](reports/peq-enable.png) | ![Dynaudio rear panel](reports/lyd5-rear.png) |

## Comparing presets

**EQ Studio → Presets** opens on the saved selection. Tap **Change preset** and choose a row to preview its curve locally. Look for **Preview only** and check the original name under **On X8**. If the two curves are available, the dashed line shows the saved selection. Tap **Cancel preview** to return to it.

- [Edit EQ](#edit-and-apply-eq) starts from a copy of the visible preset. A still refers to the original X8 selection.
- To use an existing preset unchanged, tap **Select on X8**, review both names, confirm the selection and wait for the readback. Browsing and **Cancel preview** never send a new curve. If you have already auditioned a temporary curve, use the [restore controls](#listen-without-saving).
- **EQ Studio → Presets → Compare EQ** overlays any of six [local profiles](profiles/README.md) on a reported X8 preset. Follow the device selection or pin an individual slot. A changed or replaced pin must be selected again. If the device goes offline the reference curve and difference disappear.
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

Open **EQ Studio → AI EQ** to design and save a new recipe. The same generator is available from the welcome screen without a connection. To propose changes to the curve you are editing, choose [AI EQ in Edit](#suggest-changes-to-the-current-curve).

Use [Edit EQ](#edit-and-apply-eq) to adjust the result before applying it. To use the design as proposed, choose **Apply on X8**. [Live A/B](#live-eq) opens the advanced comparison and **Save on phone** keeps a local version. Designing a curve leaves the X8 unchanged.

In a preview, check **Suggested** for the strength, the matching A/B results and the preamp calculation. **Preview** tries that strength locally. The comparison shows how the draft differs from the current preset at three frequencies. [How local preferences work](android/docs/ai-recommendations.md)

### Listening presets

Choose **AI EQ → LYD 5** for variable XLR or **T5** for headphones. Tap **Speech**, **Stadium** or **Music**. **Start here** marks the suggested strength. **Details** shows the listening tip and manual preamp. **Custom EQ** returns to your request.

1. With a live X8, tap **Apply on X8**. Check the output, current preset and proposed preset. The same action appears for missing presets under **Overview → Presets → Speech · Stadium · Music**.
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
| Stale | The previous data is retained for reference. Check the device IP, Wi-Fi, VPN routing and network isolation. Tap **Retry**. If the address changed, try **Find X8** when it appears. |
| Status works but no EQ | Reopen the EQ tab or use refresh. Preset schema support must be checked separately. A rejected entry keeps its original index. The viewer hides the curve if the result cannot be modeled. |
| X8 unreachable or unexpected format | Record the short UI error, firmware and whether the counter still opens. Avoid sharing raw configuration responses, MAC addresses or network captures. |
| No X8 available | Use the [written tutorial](docs/EQ-Tutorial.md), silent demo or offline lab. Both versions include offline practice. |

The [native transport](android/docs/transport.md) uses fixed endpoints for reads and separately checks every requested setting change. The dashboard polls the counter about once per second in the foreground, refreshes the full state after a change or 30 seconds, and reads presets while the EQ view is open, after **Load curve** on Overview, in Modes, during an EQ review or during a requested connection check. Failed reads invalidate pending work. The dashboard remembers the local IP separately from the private EQ library. The simulator separately saves its synthetic journal when local storage works. Plain HTTP provides no device authentication. Keep the X8 on a trusted LAN.

## Checking a connection

- **Activity → Run check** reads status, the change counter and presets in sequence. **Copy report** puts the result on the Android clipboard. If the initial status read fails, the same copy button appears below the connection error. The app never sends a report. It omits the IP, preset names, settings, playback metadata and raw replies.
- The report can include **Last app problem**. This is one local note with the time and a brief description of a page loss or exception types and code locations. Exception messages and X8 data are excluded. Review the report before sharing it.
- If Android stops the page renderer, the app rebuilds the screen once. A second loss within 30 seconds closes it. Check the unit and saved selection after reopening. Unsaved drafts may be lost. If a temporary audition may still be playing, [restore the saved sound](#keep-the-change-or-return).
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
| `python3 android/tests/run_native.py` | With the [Android toolchain](android/BUILD.md) configured, compile production sources and run Java fixtures, startup, build-input and API coverage tests. `--api` compares with a local copy of the reference. Reserve `--approved` for the matching original release revision. |
| `node tests/check_eq_match.mjs` | Verify matching of manual preamp and active filters before reusing a preset. |
| `node tests/check_eq.mjs` and `node tests/check_monitor.mjs` | Check the curve math, frequency probe, retry timing, snapshot consistency and lifecycle using synthetic fixtures. |
| `tests/ui_monitor.py`, `tests/ui_dashboard.py`, `tests/ui_soundware.py`, `tests/ui_library.py`, `tests/ui_locale.py` and `tests/ui_bench.py` | Run with Python Playwright. All accept `--chromium` and `--shots`. The browser runs offline. |
| `tests/ui_overview_fit.py`, `tests/ui_quick_processing.py` and `tests/ui_eq_setup.py` | Check dial position and fit in both orientations, processing switch readback and direct preset application with simulated X8 replies. |
| `tests/ui_modes.py`, `tests/ui_processing.py`, `tests/ui_dial_motion.py` | Exercise mode selection and Undo, timing and processing, and turns with an active curve. Use Python Playwright and `--chromium` with a Chromium executable. |
| [EQ Studio](tests/ui_eq_studio.py), [graph](tests/ui_graph_studio.py), [history](tests/ui_eq_history.py), [AI](tests/ui_eq_assist.py) and [blind comparison](tests/ui_blind.py) | Check navigation, filter audition, zoom, draft recovery, selective edits and matched listening with synthetic state and local storage. |
| `tests/ui_workbench.py`, `tests/ui_live_eq.py`, `tests/ui_curve_editor.py`, `tests/ui_preset_manager.py` and `node tests/check_live_model.mjs` | Check the editor, temporary auditions, recovery, copy-only saving, UI guards and readback against synthetic presets. |
| `tests/ui_controls.py`, `tests/ui_recommend.py`, `tests/ui_level.py` | Check input review, confirmed edits, local suggestions and measured references in English and Turkish. Use Python Playwright with `--chromium`. |
| `python3 -B tests/ui_tutorial.py` | Exercise the [five-step lesson](android/assets/tutorial.js), language choices, three entry points and draft isolation. On a phone, also check that the book is disabled during preview and opening it keeps the draft and turns Live off. |

**Build and release checks**

The [Android build guide](android/BUILD.md) covers the SDK, JDK, unsigned side-by-side tests and isolated owner signing. Keep signing material outside the source tree. See the [release handover](HANDOVER.md#separate-android-build) for the new package and the [original approval procedure](android/docs/updates.md#approved-builds) for historical feed checks. Confirm installation on the device separately.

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

These historical previews use simulated readings. The [release history](CHANGELOG.md) records what reached the original feed.

## Evidence

Use the [quality record](QA.md) for the maintenance pass. The linked lab reports and previews below describe their individual runs and versions. They cannot establish a phone installation or physical X8 behavior.

- [Display lab tests](reports/display-test.txt) · [Memory and frame contract](docs/display-port.md)
- [Native reports](reports/host-tests.txt) · [Sanitizers](reports/sanitizers.txt) · [ARM emulation](reports/arm-test.txt) · [Browser and WebAssembly](reports/browser-tests.txt) · [Monitor and EQ](reports/monitor-test.txt)
- [Roadmap](ROADMAP.md) · [Technical design](docs/Luxsin-X8-Development-Plan.md) · [Hardware evidence](docs/hardware.md) · [Board analysis](docs/board.md) · [Hardware map](reports/Luxsin-X8-Hardware-Map.json) · [Regression matrix](docs/regressions.md)
- [Stock recovery](docs/stock-recovery.md) · [Package inventory](reports/stock.json) · [Application fingerprints](reports/profile.json) · [Detection model](docs/detection.md)
- [Draft questions for Luxsin](docs/luxsin-request.md) and [ITE](docs/ite-request.md) remain unsent.

The owner reported 1.0.31.0 as the study baseline. A real X8 and phone are still needed to verify live audition, restoration, selection, readback and audible results for this maintenance pass. The first hardware milestone is a supported RAM-only display trial on matching development hardware with independently verified output inhibition and recovery. Board revision, processor variant, flash geometry, calibration boundaries, the physical mute circuit and a dependable recovery path remain unresolved. The simulator makes no changes to the factory bootloader, DSP or storage.
