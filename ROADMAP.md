# X8 roadmap

[Project home](README.md) · [Release history](CHANGELOG.md) · [Live Android feed](distribution/android/stable.json) · [Engineering design](docs/Luxsin-X8-Development-Plan.md)

Updated 18 December 2026. The next release is a proposal. Android and firmware have separate version numbers and release decisions.

## Android · X8 Monitor

The five planned Android updates now fit into two releases.

| Release | What it covers | How to check it |
| --- | --- | --- |
| **v0.19.0 · [Live](https://github.com/talha252/luxsin-x8/actions/runs/50261620552)** | [Dial and audio timing](GUIDE.md#dial-timing), processing status, [Speech, Stadium and Music](GUIDE.md#listening-modes), guided setup and Undo. | The v0.18.1 updater recognized the signed [feed](distribution/android/stable.json) in a simulated launch. Check installation and response on the Honor and X8 below. |
| **v0.20 · Planned** | Audio controls, source and display shortcuts, Bluetooth status, and AI EQ recommendations informed by listening preferences. | Expose only controls the X8 reports reliably. Show the expected effect before changes. Verify each explicit action, preserve preview-only AI behavior and test stale state and interrupted connections. |

### Check v0.19.0 on the Honor

1. Reopen the linked app with automatic updates on. Confirm **0.19.0** in **App updates**.
2. With XLR selected and passthrough off, choose **Load curve**. Make two movements toward quieter volume without lifting between them. Compare the X8 display with the dial. Lift and check that new steps stop. **Activity → Audio** shows what took time.
3. At a comfortable low level, try **Overview → Modes**. Use **Set up** for missing presets. For an existing match, try **Switch** and check the selected slot on the X8. Try **Undo** before changing anything else. Selection leaves the PEQ switch as it was.

### Scope for v0.20

- **Audio** · Start with tone, loudness, crossfeed and width. Show current values and bypass state. Require live readback for changes. Keep output, gain, passthrough and unmute outside automation.
- **Device** · Group input and display shortcuts with Bluetooth status. An input change needs a deliberate tap. Leave unverified operations in Luxsin’s editor.
- **Recommendations** · Compare AI previews with the live preset and local A/B preferences. Explain the suggested strength and preamp. Keep drafts local unless the user shares a request. Avoid silent changes to saved slots.
- **Listening level** · Use a measured LYD 5 reference with position, sensitivity and X8 attenuation. Invalidate it on setup changes. Keep T5 estimates and phone signal levels separate from room SPL.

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
