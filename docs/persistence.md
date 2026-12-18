# Lab 0.5 · Restart and settings persistence

This journal first appeared in Lab 0.5 and is part of the [0.7 startup rehearsal](startup-rehearsal.md). It stores synthetic startup and output settings only. It cannot back up Android preferences or X8 equalizer presets.

The simulator keeps one 290-byte journal containing two 145-byte pages. A page includes a complete startup snapshot and all six output profiles. A confirmation and the settings that go with it therefore share one commit point. The lab has no physical flash driver, installed bootloader or electrical mute feedback.

## What survives a restart

| Byte offsets in one page | Contents |
| --- | --- |
| 0–11 | X8PJ tag, schema 1 and monotonically increasing page serial |
| 12–39 | Boot epoch, pending mode, pending image ID, pending generation, two failed IDs and history exhaustion |
| 40–87 | Two 24-byte logical application confirmation records from the 0.4 model |
| 88–91 | Selected output profile |
| 92–115 | Six positive attenuation magnitudes, one per route |
| 116–139 | Six positive ceiling magnitudes, one per route |
| 140–143 | CRC-32/ISO-HDLC of bytes 0–139 |
| 144 | One logical commit byte |

All fields except the gate use little-endian encoding. The journal consists only of byte arrays. The application never serializes C struct padding. CRC detects accidental corruption. A production design would also need authenticated state, a trusted supervisor and independent recovery.

An application generation describes which image was confirmed. A journal serial identifies the latest complete state, including settings-only changes. An epoch identifies one simulated boot. These counters serve different purposes.

A load recovers the retained supervisor state, output profiles and two confirmation records. Of the application model itself, only the confirmation records come from the journal. The caller supplies current platform checks, image identities, capacities, trust flags and DSP identity independently. A stored snapshot cannot certify current hardware. Activation tickets, permission to play, previous proof timestamps and volatile trial edits never enter a page.

## Ordered save and power cuts

The inactive page is the only page erased during a save. The previous page stays committed until readback confirms the new one. A simulated cut stops immediately after the specified number of steps.

| Steps completed | Last operation | State after reload |
| --- | --- | --- |
| 0 | No write | Previous |
| 1–145 | Invalidate the destination gate first and erase its body in order | Previous |
| 146–289 | Program a prefix of the 144-byte body | Previous |
| 290 | Verify the entire staged body including schema, CRC and value bounds | Previous |
| 291 | Commit destination by changing its gate to 0xf0 | New, acknowledgment lost |
| 292 | Verify selection of the new page | New, acknowledgment lost |
| 293 | Retire the older page by changing its gate to 0x00 | New, acknowledgment lost |
| 294 | Read back and acknowledge the new serial | New, success |

An erased gate is 0xff. During steps 291 and 292 two pages can be live. Require valid adjacent serials, a valid state transition and matching integrity checks on both. An unknown gate, invalid live page, unsupported schema, duplicate page serial or absent live page requires rescue. Never automatically reformat after a failed load. A new write at the maximum serial is refused.

A false return can mean the write actually committed and lost its acknowledgment. Discard volatile work and reload before making another selection. A stale writer cannot overwrite a newer acknowledged or unacknowledged serial.

## Supervisor integration

1. Call `lab_fixture` and `lab_persist_init` only for an explicitly fresh simulation. For a restart, block audio, reload the existing journal and discard old UI events.
2. Call `lab_restart`. It consumes any interrupted attempt, blocks audio, excludes a failed confirmed identity and arms the next eligible attempt. Persist the new state before allowing handoff. If the save fails, do not run the selected image.
3. Keep the armed record throughout startup. The next reset consumes it even when a failing app was unable to write anything. A trial interruption does not exclude the trial identity. A confirmed interruption counts as failure, including loss of power after the commit point but before handoff.
4. After a successful trial, save confirmation and retirement of its pending attempt together. An acknowledged trial requires another reset and a separate confirmed start. After confirmed startup, persist the cleared attempt before preparing the audio guard. A reset that interrupts this save may conservatively exclude the image.
5. Use the profile ceilings for the new muted guard. Every playback authorization still requires fresh proof and explicit user action. A profile is an intended configuration, never evidence that an analog output has switched. An explicit change to a live level or route must go through the same guard.

## Settings policy

Levels and caps use synthetic tenths of a decibel, bounded from −1200 to −1. The initial level is −600 on each route. The simulated caps for 6.35 mm, 4.4 mm, XLR4, RCA, XLR and RCA + XLR are −510, −520, −530, −310, −320 and −330. None of these numbers implies a safe electrical or acoustic level.

A valid level cannot exceed its route cap. Tightening an individual line cap also tightens the shared cap and reduces the saved combined level when needed. Relaxing an individual limit never raises a saved level automatically. A combined limit above either individual cap is rejected. Invalid edits leave the profile unchanged.

Use a disposable settings copy for trial previews. The journal rejects edits while either snapshot has a pending start or the epoch changes. A trial cannot smuggle profile edits into a promotion. This design retains one compatible settings schema across both logical applications. It declines unknown schemas. Migration across incompatible releases and a hardware-specific storage adapter remain future work.

## Verification

From the repository root, run `make test` for the [native persistence tests](../tests/test_persist.c) against the [journal implementation](../src/persist.c). Run `node tests/check_bench.mjs android/assets/simulator.html` for the [embedded module checks](../tests/check_bench.mjs).

The native persistence suite runs all 295 cut positions across six transaction types, including the complete acknowledged write. It covers arming a confirmed image, clearing its successful start, arming a trial, promoting a trial, excluding a failed image while arming a fallback and saving multiple profile changes.

A second test interrupts **two consecutive saves** after B failed during confirmed startup. None of the 294 × 294 interruption pairs can return B. A cut that also interrupts the armed A fallback requests rescue. The corruption suite independently flips all 2,320 bits across a two-live-page journal. Other checks include a new schema with valid CRC, contradictory history, stale writers, generation exhaustion, trial isolation, DSP identity changes and a muted restart after prior playback permission.

The generic ARM926 checks sample cut positions to fit the instruction budget. The shipped WebAssembly module is tested at all 295 positions on every route. Both also test single-bit corruption. Native tests cover all 86,436 paired interruptions. The model assumes an ordered byte prefix, an atomic gate byte and an independent intact source page. Real erase physics, common-mode corruption, arbitrary storage replays, watchdog autonomy and the integrity of any browser storage layer are outside this proof.
