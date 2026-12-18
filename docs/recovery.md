# Recovery design and hardware decision

18 December 2026 · Retail Luxsin X8 running 1.0.31.0 (owner report) · **Physical installation on hold**

The proposed user experience is simple. A failed first start should return to the last working version on reset. If that version is also unavailable, a separate rescue environment should restore an approved original image from USB without a working touchscreen or network. No one has demonstrated those properties on this unit. Keep the installed firmware intact.

## What the stock manual says about Reset

The [X8 manual](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086), printed pages 6 and 29, describes a rear Reset action at power-on with a USB drive. It uses the logo as a timing cue and starts an **upgrade**. This can write immediately. Do not use it as a diagnostic test. [Luxsin's standard update guide](https://luxsinaudio.com/blogs/luxsin/update-firmware-on-your-luxsin-device/) covers local and network upgrades. Neither document confirms an independent boot ROM recovery path, restore after bootloader damage, same-version reinstall, downgrade eligibility or recovery without a working display.

[One X8 forum discussion](https://forum.zidoo.tv/index.php?threads/x8-freezing-on-splash-screen-cant-reset.102808/) includes a report of recovery at a frozen splash screen. That is a useful case to reproduce on a matching test board. It cannot establish which stage was still working. A settings backup, a factory reset and a complete firmware restore solve different problems.

## Our independent design

No part of the retail boot path is replaced by the prototype. The following is a contract for a future vendor-supported loader. The symbols A and B are logical application copies. Equalizer A/B listening in X8 Monitor is a separate feature. Actual X8 storage capacity, partitions and independent rescue support are unknown.

| Event | Decision in the model | What still has to exist on real hardware |
| --- | --- | --- |
| Normal power-on | Choose the latest confirmed, eligible application with matching identity. If none qualifies, request rescue. | Independent selector and image authentication, protected from application writes |
| Update request | Require separate storage, protected calibration, working recovery, independent watchdog and inhibited outputs. Reject a full disk or wrong hardware. | Real capacity, erase isolation, compatibility metadata, verified signatures and measured mute |
| First run | Issue a one-use RAM ticket. The existing confirmation stays intact. A reset loses the ticket. | A supported way to enter the trial once without changing the default image |
| Trial hangs or fails | No confirmation. Following reset, select the last confirmed eligible copy. | Watchdog independent of the hung application, glitch-free reset and mute |
| Trial succeeds | Simulate committing a second journal entry after 30 seconds of health checks. Keep the first entry. | Prove flash write order and readback, separate erase domains, power-fail characteristics |
| Confirmed build later fails | Exclude the image ID after one failed confirmed startup. Select the other eligible build or request rescue. | Durable failure records and an independent watchdog |
| Manual rescue or no eligible build | Return a rescue decision and withhold audio permission. | An independent USB recovery implementation, signed known-good package and feedback if the screen is dark |

The trial checks a clock, display, watchdog, settings, mute and DSP response at most one second apart. Thirty seconds and this sampling interval are simulation parameters. A future health monitor must exercise real peripherals, apply a strictly bounded deadline and prevent self-confirmation by the candidate. A successful boot does not enable audio.

## Lab 0.4 supervisor

See [stock recovery](stock-recovery.md) for the vendor evidence. The [supervisor](../src/supervisor.c) below models the 0.4 policy. Later lab versions add a [persistence journal](persistence.md), [RAM diagnostic](ram-rescue.md) and [cold start rehearsal](startup-rehearsal.md).

- **Before handoff** store the pending mode, immutable image ID, generation and increasing epoch. The original 0.4 fixture retained the supervisor object and model in memory across simulated attempts. An interrupted trial cannot be resumed even with a repeated trial intent.
- **Startup** requires matching epoch, image ID, six health checks and at most one second between good samples. Stale events never extend the deadline. The supervisor calls lab_watch during silence. A confirmed start requires three seconds. A thirty-second trial requires a separate confirmed start after the new metadata is checked.
- **One failure** during confirmed startup leaves the attempt armed. At the next reset the supervisor excludes the exact image even if its trust flags were refreshed. Any interruption during this window counts, including a power loss or deliberate restart. The two-entry exclusion list never silently drops an ID. List or epoch exhaustion requests rescue. Lab 0.4 assumed an atomic update to the retained object. Since 0.5 the simulator models interrupted saves with a two-page journal. The journal still assumes an atomic commit byte. Physical storage behavior remains untested.
- **Compatibility** requires the observed DSP identity to match the image expectation. The fixture uses fictional DSP ID 1. The mismatch scenario changes it to 2. There is no mapping to Luxsin versions. [Hardware-class detection](detection.md) is tested independently and cannot certify a board.
- **Audio** is blocked during startup by the [audio guard](audio-guard.md). Only one guard initialization is allowed after confirmed startup. A latched guard failure requires a fresh boot. Startup heartbeat checks stop at successful handoff. Runtime safety needs independent monitoring. The browser clock advances only on actions.

## What was tested

Run `make test` from the repository root for the [recovery cases](../tests/recovery_cases.c) and [supervisor tests](../tests/test_supervisor.c). The same C cases run on the host and a generic emulated ARM926. Both use simulated memory and synthetic image identities. They exercise 98 checks across journal erase/program boundaries for two update directions, 384 individual bit corruptions in the newest record, 30 trial resets, 128 incomplete image lengths and all 63 incomplete health bitmasks. Additional cases cover insufficient space including reserve, stale image IDs, late health sampling, incompatible images, failed build quarantine and rescue selection.

The checksums detect accidental corruption only. Image trust and board compatibility are supplied as test inputs. The incomplete image tests mark each partial size unverified. There is no production signature verifier, physical flash code, bootloader, USB recovery implementation or autonomous watchdog here. The power-cut simulation models ordered byte prefixes in separate records. It cannot establish real flash behavior, retention or protection against common-mode damage.

See the [regression matrix](regressions.md) for open integration tests.

## Acceptance before a first write

1. Confirm the exact board revision and a supported development path in writing. Obtain boot ownership, memory geometry and constraints for the UI, audio DSP, wireless firmware, calibration and settings.
2. Obtain an approved full restore image and identify precisely which components it covers. Verify allowed versions, signature policy, post-restore calibration and independent status indications.
3. First run the original display diagnostic in volatile memory on a matching development unit with the audio stages independently inhibited. Record the reset and mute states before software runs.
4. Only on expendable matching hardware with a proven recovery method, demonstrate a failed application boot and recovery without a working UI. Test interrupted updates in a controlled bench setup and measure all analog outputs and trigger behavior throughout. Never interrupt a normal retail firmware update.
5. Repeat restoration from a cold start with the network absent. Verify normal audio, settings, calibration, thermal protections and all routes. Keep dated results by board revision. A failure or unknown on any critical item keeps the retail unit on its stock firmware.

If the vendor cannot support separate application copies, prefer a reversible RAM-only development session. If neither route is available, keep development on a separate platform. Do not sacrifice the original rescue path to create room.
