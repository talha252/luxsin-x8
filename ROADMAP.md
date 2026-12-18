# X8 roadmap

[Project home](README.md) · [Release history](CHANGELOG.md) · [Live Android feed](distribution/android/stable.json) · [Engineering design](docs/Luxsin-X8-Development-Plan.md)

Updated 18 December 2026. The next versions below are proposals. Android and firmware have separate version numbers and release decisions.

## Android · X8 Monitor

**Live on GitHub · v0.17.3** improves [volume control](GUIDE.md#volume) and adds [EQ setup guidance](profiles/Listening.md). The [private feed](distribution/android/stable.json) passed the [delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50243656527). The v0.17.2 updater recognized and staged the release from the downloaded GitHub files in a simulated startup.

**Device checks** · Confirm v0.17.3 in **… → App updates** on the Honor Magic8 Pro. Check that the saved library and GitHub connection remain available. Try the dial in the demo first. On the X8, verify one downward step, then check a sustained turn and a center slide. Confirm that lifting stops new requests. In **AI EQ → LYD 5 → Music**, check for **Gentle** and a single −2 dB preamp in the copied text.

| Priority | Change | Acceptance test |
| --- | --- | --- |
| 1 · v0.18 | Fit listening controls on one screen | Keep route, verified volume and meters visible together on the Honor. Check rapid turns, cancellation, stale reads, a player that blocks capture and switching apps. Never queue a burst of volume changes. |
| 2 · v0.19 | Calibrate the LYD 5 over XLR | Store the measured reference with the exact listening position, sensitivity and X8 attenuation. Mark it invalid when the setup changes. Show the T5 estimate separately. Phone signal levels must stay distinct from measured sound pressure. |

**Then** compare AI EQ drafts with the current X8 preset and saved A/B preferences. Keep preset switching on the X8. Check that preview and comparison issue no device writes.

**Release rule** · Publish each approved signed build through the private GitHub workflow. Verify the live feed with the previous reader, then record publication in the [release history](CHANGELOG.md). Track on-phone installation separately. [Update procedure](android/docs/updates.md#approved-builds)

## Firmware · Offline only

| Stage | Evidence needed to move on |
| --- | --- |
| Current baseline | Android embeds the [0.7 recovery simulator](GUIDE.md#offline-firmware-lab). The standalone [0.9 power-loss lab](docs/power-loss.md) and [0.10 startup lab](docs/startup.md) test recovery and driver behavior offline. The [stock comparison](docs/stock-peripherals.md) covers 1.0.31.0 and 1.0.34.0. |
| Next · 0.11 | Simulate touch and encoder events. Check press, drag, reverse and cancel behavior. Reject events left over from a reset. |
| 0.12 | Model route-specific audio and DSP state. Check independent XLR, RCA and headphone EQ selection, mute interlocks and format changes without hardware writes. |
| 0.13 | Combine startup, display, controls and audio policy in one virtual controller. Verify recovery through a repeatable fault suite. |
| Identify hardware | Match [board and controller evidence](docs/hardware.md) to the unit. Verify the DSP revision, memory map, storage geometry and supported volatile loader. Mark unresolved details unknown. |
| Prove recovery | Demonstrate independent output inhibition through reset and controller failure on matching bench hardware. Verify a recovery path independent of the running app. [Recovery requirements](docs/stock-recovery.md) |
| First hardware run | On matching development hardware only, show a build ID from RAM with audio inhibited. Cold restart must restore stock operation and settings. Record the result before considering any persistent change. |

Keep stock **1.0.31.0** on the owner's X8. Android release approval never covers a firmware image. A simulated fallback cannot establish physical mute or recovery.
