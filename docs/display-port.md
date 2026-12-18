# Display lab 0.8 · Rehearsing a RAM-only display test

18 December 2026 · Original C code · Host memory only

The first target is a visible build ID on matching development hardware with the audio path independently inhibited. The [product page](https://luxsinaudio.com/products/x8) describes both 960 × 480 and 480 × 960. The [manual](https://cdn.shopify.com/s/files/1/0705/3112/1379/files/Luxsin_X8_Manual_Slim_20261023.pdf?v=1792741086#page=6) gives 480 × 960. Neither specifies the framebuffer layout. Keeping rotation and byte order configurable lets us test the same logical artwork now. None of the simulated configurations identifies the actual display bus.

## Run a test

![Display Lab on a simulated landscape panel with a complete 59-second frame](../reports/display-preview.png)

1. Open a local copy of the [standalone file](../X8-Display-Lab-v0.8.0.html) in a browser with WebAssembly enabled. No installation or network connection is required. The Android app bundles the separate [0.7 startup simulator](startup-rehearsal.md) for boot, audio policy and rollback.
2. Choose **90°**, **BGR BE** and **64** bytes of row padding. Tap **Start**. The physical view is 480 × 960, with 1,024 bytes per row. **Upright** reverses the rotation for viewing. The clock should read 00:00:59 at the default setting.
3. Choose **Step**, then **Inhibit loss**. The partial frame remains hidden. **Retry** starts a fresh synthetic session. A fault selected after a complete frame starts a fresh test first.
4. For a late failure, advance with **Step** until **Awaiting commit**. Tap **Short buffer**. Even a fully staged image must stay hidden. Repeat and choose **Commit** for the successful case.

**Build 002** identifies the original test artwork. **0.8.0** identifies the lab. The clock field selects a fixed test pattern from 0 through 3,600 seconds. Each step advances the synthetic dispatcher by 1 ms independently of browser animation, user pauses or clock selection. Neither time nor frame rate measures X8 performance.

## Memory contract

[panel.c](../src/panel.c) renders a bounded, half-open crop of the 960 × 480 image. [display_port.c](../src/display_port.c) transforms eight physical rows at a time. The caller provides separate scratch and staging buffers. No calls address a peripheral. Rendering uses integer operations only.

| Quantity | Landscape | Portrait |
| --- | ---: | ---: |
| Pixel columns × rows | 960 × 480 | 480 × 960 |
| Logical crop per band | 960 × 8 | 8 × 480 |
| Scratch bytes used | 15,360 | 7,680 |
| Steps before separate commit | 60 | 120 |
| Pitch with 0 / 16 / 64 bytes of padding | 1,920 / 1,936 / 1,984 | 960 / 976 / 1,024 |
| Maximum staged bytes in browser fixture | 952,320 | 983,040 |

The [fixture](../tools/display.c) allocates 983,040 bytes for staging plus 15,360 bytes for scratch, before other state, stack and browser overhead. Tiling avoids a second full-size source framebuffer. It still requires a full staging buffer. The C interface accepts pitches from twice the physical width through 65,535 bytes. Capacity must cover pitch × height. The physical row padding is left untouched. A future transport must send only pixel bytes or initialize its own padding.

| Clockwise turn | Physical column for logical (x, y) | Physical row |
| --- | --- | --- |
| 0° | x | y |
| 90° | 479 − y | x |
| 180° | 959 − x | 479 − y |
| 270° | y | 959 − x |

The format selects red or blue in bits 15–11, green in 10–5, then the other channel in 4–0. LE sends the low byte first. BE sends the high byte first. The browser reverses channel and byte packing in both views. **Physical** preserves rotation. **Upright** also removes rotation.

## One-shot publication

The fixture creates a rescue session and commits its epoch to an in-memory journal. The display job pins the active RAM probe, its launch time, boot epoch, generation and one timestamp. Before the first band, each band and the separate final commit, it checks buffer capacity, session identity, image eligibility, journal state, blocked audio guard, output inhibition, DAC mute and clock lock. The 1,000 ms total deadline uses unsigned elapsed milliseconds and tolerates a timer rollover. Timing is synthetic.

| Fault | Injected condition | Result |
| --- | --- | --- |
| Inhibit loss | Negative output-inhibit observation | Stop with proof lost |
| Missed heartbeat | 1,001 ms gap | Stop with timeout |
| Stale boot | Generation no longer matches | Stop with stale session |
| Short buffer | One byte below required span | Stop with insufficient capacity |

An error latches until a new job begins. The public frame accessor returns a pointer only after commit. This is a publication rule for cooperative code. Staging bytes may remain in memory. The client must end its borrow before restarting and never scan out from a work buffer. A completed snapshot carries no ongoing liveness guarantee. The fixture has no electrical feedback, physical watchdog or real vertical blank synchronization.

## Verification and next milestone

Run these commands from the repository root. The linked reports record earlier runs. Preserve any local changes to generated files before rebuilding.

- `node tests/check_display.mjs X8-Display-Lab-v0.8.0.html` tests the embedded module without compiling anything. `make check` runs host checks and decodes the checked-in WebAssembly page. The independent [pixel test](../tests/check_display.mjs) reverses every layout and compares six full-frame SHA-256 hashes per layout against the previous [ARM reference](../reports/arm-test.txt). Test positions include 59/60 and 3,599/3,600 seconds.
- `make arm` runs the [freestanding build](../tests/arm_smoke.py) on a generic emulated ARM926EJ-S. The reference toolchain uses Zig 0.14.1, Python, Unicorn 2.1.4 and pyelftools 0.32. The C self-test checks a full 59-second frame and fault exits. This emulator cannot identify the fitted processor.
- `make build/display.wasm` compiles the WebAssembly with Zig. With Playwright and Chromium installed, `python3 -B tests/ui_display.py` verifies the artifact matches the template and compiled WebAssembly, then checks it offline at three viewport sizes. See [results](../reports/display-test.txt).
- To regenerate the standalone page intentionally, `make display` runs the [packer](../tools/pack_display.py) and replaces the tracked `X8-Display-Lab-v0.8.0.html`. Review its diff and rerun the page checks.

The next input is the [redacted exterior record](hardware.md#identifying-the-unit-without-moving-it). A match can narrow the documentation search. Hardware work still needs a confirmed controller and board revision, native panel details, a supported volatile loading path, verified independent mute and a demonstrated route back to stock. Permanent installation also needs confirmed flash and calibration boundaries. Keep [the one-failed-start fallback](recovery.md) in simulation until those requirements are met. The [supplier questions](luxsin-request.md) remain a draft.
