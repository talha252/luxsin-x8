# Cold start rehearsal · 0.7.0

This is the 0.7 offline lab bundled with X8 Monitor. A and B stand for synthetic application images. For comparing equalizer settings, use the [Android EQ guide](../GUIDE.md) instead.

Open **Lab → Startup → Run rehearsal** in X8 Monitor, or open a local copy of the [standalone simulator](../X8-Firmware-Lab-v0.7.0.html) in a browser and start at **Startup**. Leave **Extra fault** set to **None** for the first run. The expected result is **6 of 6 passed · Simulation only**. The event clock advances immediately, so there is no need to wait a minute.

The lab creates a separate WebAssembly instance for each run. It has its own memory, 290-byte journal, synthetic build identities, output profiles and simulated clock. The interactive bench keeps its current state, including unsaved edits. The module has zero imports. No X8 connection is needed.

## What each checkpoint proves in the model

| Check | Stimulus | Required observation |
| --- | --- | --- |
| 1 | Start A, seed distinct level and ceiling values on six output routes, then run a 30-second trial of B. | A starts muted. B stays blocked for every trial tick. After a separate cold start, B is the confirmed selection. All settings match. |
| 2 | Delay B’s first heartbeat by 1,001 ms, one millisecond past the simulated deadline. Reset once. | The supervisor reports timeout. The next start excludes B, selects A, and keeps audio blocked. |
| 3 | Remove A’s mute feedback during startup. Reset once. | Both IDs are excluded. The supervisor selects rescue with no eligible application. |
| 4 | Launch the built-in RAM diagnostic and advance 61 one-second ticks. | Every tick requires valid inhibit evidence, a blocked audio guard and an unchanged journal. Read all six RGB565 digits at 59, 60 and 61 s. |
| 5 | Discard diagnostic RAM and request an unmute. | Display access stops, the request is denied and all journal bytes match the snapshot taken before launching the diagnostic. |
| 6 | Rebuild the simulated controller from the journal. | The diagnostic stays off. Rescue remains selected. Both exclusions, all six levels and ceilings, and the selected route survive. Audio remains blocked. |

The six profiles here are simulated output settings. The Android EQ curves are separate. Only the supervisor updates the journal during a restart. The diagnostic itself cannot commit a new record. Each reset starts a clean fixture, restores the prior journal bytes and runs the normal startup path.

## Check the failure paths

| Extra fault | Expected result |
| --- | --- |
| Lose output inhibit at 60 s | Check 4 stops after the earlier three-second probe has passed. The image disappears, audio remains blocked and the journal stays unchanged. Checks 5 and 6 are skipped. |
| Damage journal before restart | A header bit flips on each page. Check 6 refuses the restart, RAM launch and unmute. There is no automatic switch to a fresh profile. |

An expected stop is reported only when the fault occurs at the intended checkpoint and the corresponding guard checks pass. An unexpected outcome reports the first failed checkpoint.

## Reproduction

The entry point is [rehearse](../tools/bench.c). It calls the same supervisor, journal, audio guard, RAM diagnostic and display renderer used by the interactive bench. The display assertion samples each segment centre against fixed masks for 00:00:59, 00:01:00 and 00:01:01. It can catch a frozen display even when elapsed time is correct.

Run from the repository root.

- `make test` runs the native integration test in [test_bench.c](../tests/test_bench.c). `make arm` runs the same C checks under generic ARM926 emulation.
- `node tests/check_bench.mjs android/assets/simulator.html` tests the embedded module, including isolation and both fault paths. Repeat with `X8-Firmware-Lab-v0.7.0.html` as the argument to check the archived standalone page.
- With Playwright and Chromium, run `python3 -B tests/ui_bench.py` for the [browser tests](../tests/ui_bench.py). They verify the visible controls and preservation of the current draft and stored journal. Use `--chromium /path/to/chromium` for a system browser.
- Rebuild only when required. `make simulator` uses Zig and the [packer](../tools/pack_bench.py) to write `build/X8-Firmware-Lab-v0.7.0.html` and replace the tracked [Android asset](../android/assets/simulator.html). The top-level standalone page remains unchanged. Review the asset diff and test both versions before distributing a rebuilt page.

These checks cover software behavior under synthetic inputs. Actual board identification, a supported way to load code into RAM, independent measurement of physical mute through resets and faults, and recoverability with a failed main application remain open. This exercise provides no X8 installation image.
