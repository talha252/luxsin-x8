# Startup Lab 0.10 · Peripheral initialization and recovery

18 December 2026 · Standalone offline controller model

Open [X8-Startup-Lab-v0.10.0.html](../X8-Startup-Lab-v0.10.0.html) locally in a WebAssembly-capable browser. Leave **Display timeout on B** selected and tap **Run**. The default is automatic fallback with a timestamped log. **Step** advances a single event. **Pause before fallback** stops at the failed attempt for inspection. **Replay** starts a fresh synthetic history. No X8, phone permissions or firmware update are required.

## Reading the default trace

The fixture first confirms a trial build B in a virtual journal. An earlier confirmed build A remains eligible. The visible simulation starts at B's first confirmed startup. In this example no display completion arrives for B.

| Simulated elapsed time | What happens |
| ---: | --- |
| 0 ms | B's pending attempt is saved. Outputs are blocked. |
| 50 and 150 ms | The external observer reports both mute conditions, then clock lock. The panel request begins. |
| 451 ms | B has exceeded its 300 ms panel budget by 1 ms. Its saved attempt remains pending. |
| 476 ms | A fresh controller reads the journal, excludes B and commits the attempt for A. |
| 526 and 626 ms | A receives new mute and clock confirmations. |
| 676 ms | A late response tagged with B's boot identity is ignored. It cannot renew the deadline. |
| 776 and 876 ms | A receives its own display and DSP confirmations. The first complete health observation renews the watchdog. |
| 1,476 and 2,476 ms | Fresh health reports keep the attempt alive while audio remains blocked. |
| 3,476 ms | The supervisor commits A's successful startup. The audio guard enters muted state. B stays excluded. |

The apparent time on screen is simulated. The browser animates one event at a time, newest first. The model never issues an unmute command. “Blocked” and “muted” describe the [logical audio guard](audio-guard.md). Electrical output behavior on the retail unit remains unknown.

## Fault coverage

| Scenario | Expected result |
| --- | --- |
| Healthy startup | B completes muted with no exclusions. |
| Display or clock timeout on B | A replaces B after one missed deadline. |
| DSP rejection on B | A replaces B after a negative response. |
| CPU stall on B | The independent simulated watchdog expires after a gap of 1,001 ms. A starts muted. |
| Late display reply | Ignore a previous epoch's reply. B finishes on its own fresh observation. |
| Inhibit lost on B | Stop B even if a current response arrives. A needs entirely fresh feedback. |
| Display timeout on both, or no inhibit on either | Exclude each failed identity once. Stay in rescue with outputs blocked. |
| Corrupt journal | Reject startup before any handoff. Keep audio blocked and report eligibility as unknown. |

## Controller and simulated drivers

The [startup policy](../src/startup.c) accepts one pending request at a time. A response must match its boot epoch, image ID, sequence and stage. Each accepted response advances the sequence, including successive health observations. A duplicate or earlier-boot response cannot extend a deadline. Live proof loss and watchdog expiry take priority over a response. The [driver fixture](../tools/startup.c) supplies deterministic timestamps, completions and a separate simulated observation mask. JavaScript renders the state and advances the fixture.

| Stage | Required observations in addition to earlier ones | Budget |
| --- | --- | ---: |
| Inhibit | Independent output block and DAC mute | 150 ms |
| Clock | Clock locked | 250 ms |
| Display | Panel ready | 300 ms |
| DSP | DSP ready | 200 ms |
| Health | All five live signals, valid journal, current boot, no watchdog lapse | 1,000 ms per report |

A completion exactly at the deadline is accepted. One millisecond later it is rejected. All four initialization budgets together total 900 ms. The independent 1,000 ms watchdog starts at handoff and receives no partial-stage renewals. The first complete observation can renew it after DSP readiness. Completion also needs 3,000 ms since handoff. Timer arithmetic uses unsigned differences for rollover. All deadlines, the order and the 25 ms reset gap are design choices for the lab.

Each poll cross-checks the persisted epoch, image, generation, exclusions, both confirmation records and all six settings pairs. An inconsistent journal locks startup. Failure never clears a pending attempt. The [cold-start transaction](power-loss.md) records exclusions during the next restart and commits success before preparing the muted guard. A terminal outcome is a snapshot. Run-time audio protection and a real hardware watchdog require separate verification.

## Evidence and reproduction

- [Stock controller findings](stock-peripherals.md) distinguish observed strings and package structure from design choices. There is no evidence here that the X8 implements this sequence, two bootable slots or an independent output interlock.
- [Native tests](../tests/test_startup.c) and generic ARM926 emulation exercise deadline boundaries, feedback combinations, stale and duplicate replies, clock rollover, invalidated journal and cached records, and ten complete scenarios.
- [WebAssembly tests](../tests/check_startup.mjs) check the event traces, ordered scenario pairs, restarts at every interrupted prefix and invalid selections. [Browser tests](../tests/ui_startup.py) inspect automatic fallback, manual steps and the log offline at three viewport sizes.
- Run `make startup`, `make check` and `make arm` with the tools in the [guide](../GUIDE.md#reproducing-the-checks). The [test record](../reports/startup-test.txt) lists the hashes and checks used for this build.
