# RAM display rescue · 0.6.0

This exercise started in Lab 0.6 and remains available in the [0.7 simulator](startup-rehearsal.md). The separate [0.8 display lab](display-port.md) covers pixel layout and frame publication.

**Purpose** · Exercise an independent diagnostic after the supervisor has excluded both confirmed builds. Its only output is a simulated 960 × 480 RGB565 frame. The display proves that the original diagnostic code can run in this model while the normal audio path remains blocked. Recovering an application, repairing storage or verifying the retail X8 would require separate work.

## Try it

1. In X8 Monitor, open **Lab**. Alternatively, open the [standalone lab](../X8-Firmware-Lab-v0.7.0.html) locally with WebAssembly enabled. Under **Scenarios**, choose **Double failure**. The retained exclusions contain both A and B. **Try build A** demonstrates why an ordinary application identity fails the independent diagnostic check.
2. Choose **Run RAM test**. Press **+1 s healthy** three times. The event clock runs only when an action advances it. The image shows the existing Build 002 display diagnostic and its own uptime.
3. **Lose inhibit** withdraws synthetic output protection. The display closes immediately. Restart the diagnostic and try **Miss heartbeat** or **Cut RAM power**. Each leaves both failed images excluded. Only an explicit launch starts another test.
4. **Back to bench** exits the isolated scenario. From the normal bench choose **Startup → Rescue** to test the same display against your saved profiles. **Restart → Pass checks** starts an eligible application muted. Entering or leaving rescue via a simulated reboot uses the existing startup journal. The diagnostic itself leaves every byte alone.

**New bench** clears the entire simulation after confirmation. That is a test fixture reset. It is never a recovery step for the physical product.

## What the C supervisor checks

| Check | Behavior |
| --- | --- |
| Entry | The startup supervisor must have selected rescue explicitly or exhausted the eligible images. An uncommitted epoch, invalid journal, active application, trial, unresolved startup, exhausted history or DSP mismatch blocks entry. |
| Diagnostic | The built-in test image has a fixed synthetic identity distinct from A and B, a known symbolic size, simulated trust and board checks, and a compatible DSP identity. Available capacity must cover that size. The model receives no external executable. |
| Audio | The command interlock must be blocked. The independent observer must also report clock lock, output inhibition and DAC mute. Route, profile and unmute commands stay unavailable even after the diagnostic passes. |
| Lifetime | Launch binds the diagnostic to the current boot epoch and journal generation. Every simulated observation revalidates the prerequisites. A gap above 1000 ms stops the display. Three seconds of healthy observations mark it passed. A subsequent failure still stops it. |
| Power | A diagnostic power cut drops the RAM session. A full supervisor reload also drops it. Neither path promotes an image, restores audio permission or removes a failed identifier. |
| Display | The original C renderer supplies the raw RGB565 pixels. JavaScript converts the frame to a canvas for presentation. The lab provides no panel, backlight, bus, reset or flash drivers. |

## Verification and limits

- The [policy tests](../tests/test_ram_probe.c) check all platform, image and feedback masks, a missing commit, insufficient capacity, wrong identity, stale generation, wraps in the unsigned clock, a corrupted live page and loss of mute.
- The [integrated C tests](../tests/test_bench.c) interrupt the diagnostic at five points and compare every journal byte. They also verify that a cold reload retains the two exclusions.
- The [WebAssembly checks](../tests/check_bench.mjs) compare frame hashes at zero and one second with the existing native and generic ARM926 references. The [offline browser suite](../tests/ui_bench.py) covers the visible controls, fault indicators and saved settings.

The [0.5 journal format](persistence.md) and storage key are unchanged. The [RAM probe](../src/ram_probe.c) works entirely inside the model. The synthetic image ID represents a preverified object. No signature, hardware watchdog, RAM allocation map, physical inhibit or independent boot mechanism on the X8 has been established. The proof model assumes a serialized external supervisor and trustworthy test inputs. Memory disposal means dropping the active session and hiding its frame. No secure erasure is claimed.
