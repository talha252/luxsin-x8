# Two-stage audio interlock

This interlock runs in the [offline startup simulator](startup-rehearsal.md). Its tickets and timers belong to a proposed controller. The Android app cannot use these simulated proofs to check physical silence on a retail X8.

An input change must first establish silence. Only then may the controller change routing. A second check verifies what the route actually became. The final unmute always requires a new action by the user.

The [X8 manual](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086) describes HP-EQ bypass for native DSD and PCM above 192 kHz. Format changes can remove attenuation provided by the EQ. The prototype separately tracks the observed path and the output level limit. A fixed delay cannot establish that a mute request completed.

## Event contract

Use one serialized worker. The guard controls logical permission only. Its muted state means that the controller withholds permission. Independent physical feedback must establish silence. All deadlines use a synthetic monotonic millisecond clock.

| Event | Evidence required | Effect |
| --- | --- | --- |
| x8_audio_boot | Confirmed startup, six valid ceilings, combined line limit at least as restrictive as each line | Remain muted. Trial, rescue and unknown boots remain blocked. |
| x8_audio_request | Valid output, path and level | Revoke previous permission. Issue a request ticket and wait for mute. |
| x8_audio_mute_ack | Current ticket, locked clock, independent output inhibit asserted and DAC mute confirmed | Issue a one-use route ticket. This is the earliest point a future adapter may switch. |
| x8_audio_route_ack | Route ticket, fresh mute proofs and clock lock, exact observed route, path and level | Issue a user ticket. Hold mute. |
| x8_audio_unmute | Explicit user action with current ticket, fresh proofs and unchanged readback | Start a limited playback permission. |
| x8_audio_monitor | Current playback session (the accepted user ticket), live lock, functioning protection and exact readback | Renew permission while playing. An asserted inhibit is only required before release. |
| x8_audio_tick | Current time, even if no events arrive | Expire stalled operations or stale permission. |

The adapter must keep outputs inhibited while waiting and during the entire route change. Serialize the physical action with its authorization and cancel queued work on a new request. For both acknowledgements the response must arrive before 250 ms have elapsed in that stage. A user ticket expires at 5 seconds and returns to muted. Playback requires a fresh monitor observation before each 250 ms lease expires. These are simulation settings. A real implementation needs measured limits for each format, load and board revision.

Call x8_audio_tick before using the cached x8_audio_permitted result and on a regular independent schedule. Unsigned subtraction handles clock wrap when checks run frequently. A hung controller cannot police its own deadline. The physical design still needs a separate watchdog and default output inhibition.

## Failure behavior

Missing acknowledgements, failed proofs, mismatched readback and lost playback monitoring latch a block. A stale positive reply cannot advance a stage. Negative mute evidence takes priority even with a stale ticket. Report current loss of protection or clock lock immediately through x8_audio_fault, without waiting for a transaction or timer. Use x8_audio_mute for a deliberate mute or an unplug. After either event, old tickets cannot unmute.

Only a trusted supervisor may call x8_audio_boot after a fault and a new successful startup. Keep the same guard instance across warm boots so its ticket counter survives. Never wrap the counter. Cold replacement requires an independent mute and draining all old commands and feedback before initializing a fresh guard. Tickets distinguish events and confer no authentication.

## Test scope

From the repository root, run `make test` for the native [audio guard tests](../tests/test_audio_guard.c). Compare the [public contract](../src/audio_guard.h) with the [implementation](../src/audio_guard.c). The optional [ARM suite](../tests/arm_smoke.py) runs the same self-test with `make arm`. The test exercises six output routes and two paths, all seven incomplete proof combinations at three decision points, stale and out-of-order events, mismatched readback, expiry across clock wrap and ticket exhaustion. The synthetic levels have no safe listening interpretation. Board wiring, physical mute, DSP behavior, gain, transients and clock stability remain unmeasured.
