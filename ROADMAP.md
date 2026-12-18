# X8 roadmap

[Project home](README.md) · [Release history](CHANGELOG.md) · [Live Android feed](distribution/android/stable.json) · [Engineering design](docs/Luxsin-X8-Development-Plan.md)

Updated 18 December 2026. The next versions below are proposals. Android and firmware have separate version numbers and release decisions.

## Android · X8 Monitor

**Live on GitHub · v0.17.1 · [Quiet updates](android/docs/updates.md#quiet-updates-in-v0171)** adds automatic checks while listening, one notice per verified version and update diagnostics. The [feed](distribution/android/stable.json) includes the [continuous dial and display units](GUIDE.md#volume) from v0.17.0.

**Device checks** · Verify the in-place upgrade on the Honor Magic8 Pro, saved EQ library and GitHub connection. Confirm notification delivery and duplicate suppression when another release becomes available. Check touch responsiveness and one verified downward step on the X8.

| Priority | Change | Acceptance test |
| --- | --- | --- |
| 1 · v0.18 | Fit listening controls on one screen | Keep route, verified volume and meters visible together on the Honor. Check rapid turns, cancellation, stale reads, a player that blocks capture and switching apps. Never queue a burst of volume changes. |
| 2 · v0.19 | Calibrate the LYD 5 over XLR | Store the measured reference with the exact listening position, sensitivity and X8 attenuation. Mark it invalid when the setup changes. Show the T5 estimate separately. Phone signal levels must stay distinct from measured sound pressure. |

**Then** compare AI EQ drafts with the current X8 preset and saved A/B preferences. Keep preset switching on the X8. Check that preview and comparison issue no device writes.

**Release rule** · Publish each approved signed build through the private GitHub workflow. Verify the live feed with the previous reader, then record publication in the [release history](CHANGELOG.md). Track on-phone installation separately. [Update procedure](android/docs/updates.md#approved-builds)

## Firmware · Offline only

| Stage | Evidence needed to move on |
| --- | --- |
| Current baseline | Android embeds the [0.7 recovery simulator](GUIDE.md#offline-firmware-lab). Main has the [0.8 display lab](docs/display-port.md) with 48 simulated layouts. Neither runs on the retail controller. |
| Next · Review 0.9 | Replay the [power-loss branch tests](https://github.com/talha252/luxsin-x8/blob/47af4b2439dc1fbd979b275d7778254c848841e7/docs/power-loss.md). One failed confirmed start of B must return to eligible A muted. If both fail, request rescue. If both journal copies are corrupt, keep audio locked. |
| Identify hardware | Match [board and controller evidence](docs/hardware.md) to the unit. Verify the DSP revision, memory map, storage geometry and supported volatile loader. Mark unresolved details unknown. |
| Prove recovery | Demonstrate independent output inhibition through reset and controller failure on matching bench hardware. Verify a recovery path independent of the running app. [Recovery requirements](docs/stock-recovery.md) |
| First hardware run | On matching development hardware only, show a build ID from RAM with audio inhibited. Cold restart must restore stock operation and settings. Record the result before considering any persistent change. |

Keep stock **1.0.31.0** on the owner's X8. Android release approval never covers a firmware image. A simulated fallback cannot establish physical mute or recovery.
