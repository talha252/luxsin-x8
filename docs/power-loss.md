# X8 Display Lab 0.9 · Cold restart after a display interruption

18 December 2026 · Independent controller simulation

Open [X8-Display-Lab-v0.9.0.html](../X8-Display-Lab-v0.9.0.html) locally in a browser with WebAssembly enabled. All controls operate on an in-memory test fixture. No X8, photo, local network or Android installation is needed. Keep the retail X8 running normally.

## One-minute check

Choose **B failed once → Step → Cut power**. The partial frame disappears. **Restore power** should show **A restored**, **Audio muted**, **Excluded B** and **Settings matched**. Try again with **Both failed** or **Bad journal**.

| Simulated boot history | Expected after Restore power | Saved settings | Output guard |
| --- | --- | --- | --- |
| A confirmed | A starts after health checks | Match | Muted |
| B failed once | A starts, B stays excluded | Match | Muted |
| Both failed | Rescue with A and B excluded | Match | Blocked |
| Bad journal | Locked, eligibility unknown | Unavailable | Blocked |

The journal uses two pages to store the simulated startup records and settings. **Cut power** discards the volatile display session. **Restore power** reads that same journal. **New test** explicitly creates another fixture. Reloading the browser page also discards the entire simulation. The journal is RAM in the browser and does not persist through closing the tab.

## What actually executes

The [display fixture](../tools/display.c) uses the [existing supervisor](../src/supervisor.c) to create a history. It saves six distinct level and ceiling pairs and selects the XLR line route. The levels are synthetic. For a failed B history it completes a 30-second trial using simulated time, saves the promotion, arms B and lets its confirmed start miss the 1,000 ms watchdog deadline. The next restart consumes that single failed attempt. The double-failure case repeats that startup failure for A. The display diagnostic itself never becomes a boot candidate.

1. **Before interruption** — The [display renderer](display-port.md) publishes only a complete validated frame. Each power-loss test selects a cut before the first row, halfway through rendering, before publication or after publication.
2. **Power off** — The frame accessor is revoked, the canvas cleared, the RAM session stopped and the live controller state discarded. The cached image confirmation records are cleared. Synthetic platform facts and the journal remain. A separate test observer retains prior settings for comparison only. The bad-journal scenario deliberately damages both pages at this point.
3. **Start** — [cold_start.c](../src/cold_start.c) begins blocked. It validates the saved pages and reconstructs both confirmation records, exclusions and settings. The path contains no factory initialization. If no eligible build remains, it commits the new rescue epoch. Unreadable storage stays locked.
4. **Handoff** — The supervisor records a pending confirmed attempt before the first health check. Only fresh health reports for this epoch and image renew the watchdog. Three simulated seconds of valid reports permit the completion save. Only its successful acknowledgment allows the guard to enter the muted state. No unmute command exists in this lab.
5. **Readback** — The fixture reads the journal again and compares the route and all six level and ceiling pairs. Independent tests also check image records, excluded identities, serial increments and the CRC of each live page.

## What a second interruption means

The [logical journal](persistence.md) has two 145-byte pages. A save has 294 logical steps. On the next restart the surviving commit decides the outcome, even when the interrupted caller never received the final acknowledgment.

| Interrupted operation | Before step 291 commits | At or after the commit |
| --- | --- | --- |
| Arm the confirmed startup | The previous idle record survives. The confirmed build is eligible. | The surviving pending record counts as one failed attempt, even if execution had yet to begin. |
| Mark the startup healthy | The pending record survives. Exclude the unfinished build. | The cleared record survives. The build remains eligible on a fresh restart. |

The host tests exercise 295 boundaries for each operation, including no writes and complete success. The emulated ARM926 suite samples the transitions around commit and acknowledgment. See the [test log](../reports/power-loss-test.txt).

## Remaining work

These results cover a synchronous software model. Real boot slots, flash atomicity, RAM loading, watchdog independence, output inhibition and a working stock recovery path have yet to be demonstrated. The model revokes access to a frame through its API without making a secure memory-erasure claim. The hardware photo may narrow the search for documentation. It cannot establish electrical mute or recoverability.

The next development task that needs no board is to model interrupted peripheral initialization, particularly delayed display completion and stale responses from a previous boot. Before any physical trial, verify the exact board and processor, a supported volatile loader, independent output inhibition and a way back to stock on matching development hardware.
