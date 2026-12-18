# X8 roadmap

[Project home](README.md) · [Release history](CHANGELOG.md) · [Live Android feed](distribution/android/stable.json) · [Engineering design](docs/Luxsin-X8-Development-Plan.md)

Updated 18 December 2026. The next versions below are proposals. Android and firmware have separate version numbers and release decisions.

## Android · X8 Monitor

**Live on GitHub · v0.18.0** adds a [lock screen volume dial, guided EQ setup and Overview meters](GUIDE.md#listening-controls-in-v0180). The [private feed](distribution/android/stable.json) passed the [delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50250473848). The v0.17.3 updater recognized and staged the release from the GitHub files in a simulated startup.

**Device checks** · Confirm v0.18.0 in **… → App updates** on the Honor Magic8 Pro. Verify that saved EQ versions and the GitHub connection remain available. Start **Live → Lock screen dial**, lock and wake the phone, then unlock the dial and check a single downward step on the X8. End the session. Check **AI EQ → LYD 5 → Music → Set up on X8** with Gentle strength and one −2 dB preamp. Verify that **Visuals → Overview** fits the meters and dial together and that **Stop** restores the EQ preview.

| Priority | Change | Acceptance test |
| --- | --- | --- |
| 1 · v0.19 | Calibrate the LYD 5 over XLR | Store the measured reference with the exact listening position, sensitivity and X8 attenuation. Mark it invalid when the setup changes. Show the T5 estimate separately. Keep phone signal levels distinct from measured sound pressure. |
| 2 · EQ comparison | Compare AI drafts with the current X8 preset and saved A/B preferences | Keep preset switching on the X8. Verify preview and comparison issue no device writes. |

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
