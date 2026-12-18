# X8 roadmap

[Project home](README.md) · [Release history](CHANGELOG.md) · [Live Android feed](distribution/android/stable.json) · [Engineering design](docs/Luxsin-X8-Development-Plan.md)

Updated 18 December 2026. Android and firmware have separate version numbers and release decisions.

## Android · X8 Monitor

The private update feed now includes the live Processing card and expanded X8 controls. Check the displayed values and connection on the Honor before testing audio changes.

| Release | What it covers | How to check it |
| --- | --- | --- |
| **v0.19.0 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50261620552)** | [Dial and audio timing](GUIDE.md#dial-timing), processing status, [Speech, Stadium and Music](GUIDE.md#listening-modes), guided setup and Undo. | The v0.18.1 updater recognized the signed [feed](distribution/android/stable.json) in a simulated launch. Check installation and response on the Honor and X8 below. |
| **v0.20.0 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50265824422)** | [Reviewed input, DSP and lighting changes](GUIDE.md#x8-controls), Bluetooth status, [local EQ suggestions](android/docs/ai-recommendations.md) and [measured LYD 5 reference](android/docs/levels.md#link-a-measured-lyd-5-level). | The v0.19.0 updater staged the published bytes in a simulated launch. On-device checks are below. |
| **v0.21.0 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50270383136)** | [Temporary EQ previews, curve editing and A/B preferences](GUIDE.md#live-eq), plus [preset management and recovery](GUIDE.md#manage-x8-presets). | The previous updater staged the verified package in simulation. Physical listening and preset persistence are pending. |
| **v0.22.0 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50273109070)** | [Saved X8, automatic reconnection and local discovery](GUIDE.md#remember-your-x8). | The v0.21.0 updater staged the published package in simulation. Verify the saved unit and local discovery on the Honor. |
| **v0.23.0 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50277146327)** | [Overview Processing, expanded Controls](GUIDE.md#x8-controls) and [Device tools](GUIDE.md#device-tools). | [API coverage](android/docs/api-coverage.md) checks all 50 setting names and 57 common fields. The v0.22.0 updater staged the verified bytes in simulation. |

### Check v0.23.0 on the Honor

1. Verify the installed version under **App updates** and connect. Compare **Overview → Processing** with **Activity → Audio**. The same readings should appear in both views. On short screens scroll inside Overview. Unpin the VU meter if it occupies the space.
2. With Bluetooth active, check **Controls → Input** and request the current track. Leave the view and confirm the track is hidden on return. Try the brightness change below before editing audio.
3. Check **Activity → Device → Tools → Check identity**. The standard connection check remains read-only.
4. Try **Advanced** first in demo. On a real connection, cancel at the confirmation screen and verify that the output is unchanged. Do not use fixed output or power off as a connectivity test.
5. If using a usual volume marker, check that it persists after reopening the app in Turkish. The offline suite passed on rerun after one mismatch during a simulated reload.

### Check v0.22.0 on the Honor

1. On the same LAN as the X8, confirm the prefilled address against **About → Mobile Control** and tap **Connect**. If empty, try **Find X8** and choose the correct address. Paste it manually if necessary.
2. Tap the connection status and disconnect. Verify the saved address and look for **Reconnect on launch**. If the option is missing, the X8 may have omitted its device ID. The address is still saved.
3. Close X8 Monitor and launch it again. Confirm it shows the same unit and output. No volume, input or EQ command is necessary.
4. Check **Find X8** after disconnecting. If the device is absent, record the firmware version, Wi-Fi or Ethernet and whether a VPN was active. Avoid sharing MACs or raw responses. Compare the saved address after the router next assigns a new one.

### Check v0.21.0 on the Honor

1. Reopen X8 Monitor. Confirm installed version **0.21.0** in **… → App updates**. Keep the existing app installed.
2. At a low listening level, play a familiar PCM passage. Confirm headphones or variable XLR, DSP and PEQ. Open **EQ presets → Live A/B → Presets → Back up**. Check that **View backup** contains the selected preset.
3. Choose **New · Flat** for B, then try a small cut under **Edit B**. Tap **Hear edit**, **Use as B**, then **Hear A**. Listen for the return to the original and check that the saved list and volume remain unchanged. Repeat with a matching AI draft.
4. Use **Save B as new** with a distinct name. Verify the extra row and the untouched original in Luxsin. Check again after the X8 saves its settings. Confirm which preset the X8 selected. If verification fails, check the list before sending another command.
5. Repeat on the other output. Check each output’s phone backup and try **Recover as new** with a test copy. After an interruption, check the selected name and restore A explicitly.

### Controls regression check

1. Confirm the app is current and connected to the expected X8.
2. With the X8 connected, try **Overview → Controls → Display → Screen brightness**. Choose a different brightness and tap **Apply**. Compare the display with the verified reading. Try **Undo → Apply** before changing anything else.
3. Tap the input name. Choose a different source and confirm that both names are shown. **Cancel** should leave the source unchanged. If you want to switch, first check the target playback level, then review it again and tap **Apply**.
4. Check the tone, loudness and width readings against Luxsin. Crossfeed edits require headphones. Compare an AI EQ draft with the current selection and verify that previewing does not change it.
5. For the LYD 5, link the X8 scale and use a meter reading at your seat with a repeatable passage. Check sensitivity and distance first. Confirm a setup change clears the reference.

### Dial and modes regression check

1. With XLR selected and passthrough off, choose **Load curve**. Make two movements toward quieter volume without lifting between them. Compare the X8 display with the dial. Lift and check that new steps stop. **Activity → Audio** shows what took time.
2. At a comfortable low level, try **Overview → Modes**. Use **Set up** for missing presets. For an existing match, try **Switch** and check the selected slot on the X8. Try **Undo** before changing anything else. Selection leaves the PEQ switch as it was.

**Release rule** · Publish each signed Android release automatically to private GitHub after validation. The owner has authorized future releases without a separate approval request. Verify the live feed with the previous reader and record publication in the [release history](CHANGELOG.md). Track on-phone installation separately. [Update procedure](android/docs/updates.md#approved-builds)

## Firmware · Offline only

| Stage | Evidence needed to move on |
| --- | --- |
| Current baseline | Android embeds the [0.7 recovery simulator](GUIDE.md#offline-firmware-lab). Main has the [0.8 display lab](docs/display-port.md) with 48 simulated layouts. Neither runs on the retail controller. |
| Next · Review 0.9 | Replay the [power-loss branch tests](https://github.com/talha252/luxsin-x8/blob/47af4b2439dc1fbd979b275d7778254c848841e7/docs/power-loss.md). One failed confirmed start of B must return to eligible A muted. If both fail, request rescue. If both journal copies are corrupt, keep audio locked. |
| Identify hardware | Match [board and controller evidence](docs/hardware.md) to the unit. Verify the DSP revision, memory map, storage geometry and supported volatile loader. Mark unresolved details unknown. |
| Prove recovery | Demonstrate independent output inhibition through reset and controller failure on matching bench hardware. Verify a recovery path independent of the running app. [Recovery requirements](docs/stock-recovery.md) |
| First hardware run | On matching development hardware only, show a build ID from RAM with audio inhibited. Cold restart must restore stock operation and settings. Record the result before considering any persistent change. |

Keep stock **1.0.31.0** on the owner's X8. Android release approval never covers a firmware image. A simulated fallback cannot establish physical mute or recovery.
