CC ?= cc
PYTHON ?= python3
CFLAGS ?= -O2 -std=c11 -Wall -Wextra -Werror -pedantic
PANEL = src/panel.c src/panel.h
BOOT_SRC = src/supervisor.c src/recovery.c src/audio_guard.c
BOOT_HDR = $(BOOT_SRC:.c=.h)

.PHONY: test sample compare arm profile console
test: build/test-startup build/test-cold build/test-display build/test-tile build/test-ram build/test-persist build/test-bench build/test-panel build/test-recovery build/test-audio-guard build/test-detect build/test-supervisor build/test-console
	./build/test-startup
	./build/test-cold
	./build/test-display
	./build/test-tile
	./build/test-ram
	./build/test-persist
	./build/test-bench
	./build/test-panel
	./build/test-recovery
	./build/test-audio-guard
	./build/test-detect
	./build/test-supervisor
	./build/test-console
	$(PYTHON) -B -m unittest discover -s tests

build/test-recovery: src/recovery.c src/recovery.h src/audio_guard.c src/audio_guard.h tests/recovery_cases.c | build
	$(CC) $(CFLAGS) -Isrc src/recovery.c src/audio_guard.c tests/recovery_cases.c -o $@

build/test-audio-guard: src/audio_guard.c src/audio_guard.h tests/test_audio_guard.c | build
	$(CC) $(CFLAGS) -Isrc src/audio_guard.c tests/test_audio_guard.c -o $@

build/test-detect: src/detect.c src/detect.h tests/test_detect.c | build
	$(CC) $(CFLAGS) -Isrc src/detect.c tests/test_detect.c -o $@

build/test-supervisor: $(BOOT_SRC) $(BOOT_HDR) tests/test_supervisor.c | build
	$(CC) $(CFLAGS) -Isrc $(BOOT_SRC) tests/test_supervisor.c -o $@

build/test-console: $(BOOT_SRC) $(BOOT_HDR) tools/console.c tests/test_console.c | build
	$(CC) $(CFLAGS) -Isrc $(BOOT_SRC) tools/console.c tests/test_console.c -o $@

console: build/X8-Recovery-Lab.html

build/X8-Recovery-Lab.html: $(BOOT_SRC) $(BOOT_HDR) tools/console.c tools/console.template.html tools/embed.py | build
	zig cc -target wasm32-freestanding -std=c11 -Oz -ffreestanding -nostdlib -fno-builtin -Isrc $(BOOT_SRC) tools/console.c -Wl,--no-entry -Wl,--export=init -Wl,--export=read -Wl,--export=act -Wl,--export=can -Wl,--strip-all -o build/console.wasm
	$(PYTHON) -B tools/embed.py

build:
	mkdir -p build

build/test-panel: $(PANEL) src/uptime.c src/uptime.h tests/test_panel.c | build
	$(CC) $(CFLAGS) -Isrc src/panel.c src/uptime.c tests/test_panel.c -o $@

build/frame: $(PANEL) tools/frame.c | build
	$(CC) $(CFLAGS) -Isrc src/panel.c tools/frame.c -o $@

sample: build/frame
	./build/frame 45296 > build/sample.ppm

compare: | build
	$(PYTHON) -B tools/inventory.py "$(OLD)" "$(NEW)" > build/comparison.json
	$(PYTHON) -B tests/verify_report.py build/comparison.json

arm:
	$(PYTHON) -B tests/arm_smoke.py

profile: | build
	$(PYTHON) -B tools/profile.py "$(OLD)" "$(NEW)" > build/profile.json
	cmp reports/profile.json build/profile.json

STORAGE = $(BOOT_SRC) src/persist.c
BENCH_SRC = $(STORAGE) src/ram_probe.c src/panel.c
PERSIST_HDR = $(BOOT_HDR) src/persist.h
build/test-persist: $(STORAGE) $(PERSIST_HDR) tests/test_persist.c | build
	$(CC) $(CFLAGS) -Isrc $(STORAGE) tests/test_persist.c -o $@

build/test-bench: $(BENCH_SRC) src/ram_probe.h src/panel.h $(PERSIST_HDR) tests/test_bench.c tools/bench.c | build
	$(CC) $(CFLAGS) -Isrc $(BENCH_SRC) tools/bench.c tests/test_bench.c -o $@

.PHONY: simulator
simulator: build/bench.wasm tools/bench.html tools/pack_bench.py
	$(PYTHON) -B tools/pack_bench.py

build/bench.wasm: $(BENCH_SRC) src/ram_probe.h src/panel.h $(PERSIST_HDR) tools/bench.c | build
	zig cc -target wasm32-freestanding -std=c11 -Oz -ffreestanding -nostdlib -fno-builtin -Isrc $(BENCH_SRC) tools/bench.c -Wl,--no-entry -Wl,--export=rehearse -Wl,--export=ram_frame -Wl,--export=storage -Wl,--export=fresh -Wl,--export=reload -Wl,--export=event -Wl,--export=profile -Wl,--export=input_format -Wl,--export=value -Wl,--export-memory -Wl,--strip-all -o $@

build/test-ram: $(STORAGE) src/ram_probe.c src/ram_probe.h $(PERSIST_HDR) tests/test_ram_probe.c | build
	$(CC) $(CFLAGS) -Isrc $(STORAGE) src/ram_probe.c tests/test_ram_probe.c -o $@

.PHONY: check
check: test
	$(PYTHON) -B tools/pack_profiles.py --check
	node tests/check_eq.mjs
	node tests/check_profiles.mjs
	node tests/check_monitor.mjs
	node tests/check_level.mjs
	node tests/check_volume.mjs
	node tests/check_collection.mjs
	node tests/check_room.mjs
	node tools/train_intent.mjs --check
	node tests/check_intent.mjs
	node tests/check_designer.mjs
	node tests/check_mcp.mjs
	node tests/check_http.mjs
	node tests/check_bench.mjs android/assets/simulator.html
	node tests/check_display.mjs X8-Display-Lab-v0.9.0.html
	node tests/check_startup.mjs X8-Startup-Lab-v0.10.0.html
	node tests/check_console.mjs X8-Recovery-Lab.html

DISPLAY_SRC = $(BENCH_SRC) src/display_port.c src/cold_start.c
DISPLAY_HDR = $(PERSIST_HDR) src/ram_probe.h src/panel.h src/display_port.h src/cold_start.h
build/display.wasm: $(DISPLAY_SRC) $(DISPLAY_HDR) tools/display.c | build
	zig cc -target wasm32-freestanding -std=c11 -Oz -ffreestanding -nostdlib -fno-builtin -Isrc $(DISPLAY_SRC) tools/display.c -Wl,--no-entry -Wl,--export=reset -Wl,--export=step -Wl,--export=frame -Wl,--export=rows -Wl,--export=pitch -Wl,--export=status -Wl,--export=scenario -Wl,--export=power_cut -Wl,--export=restore -Wl,--export=excluded -Wl,--export=generation -Wl,--export=audio_blocked -Wl,--export=settings_ok -Wl,--export=journal_ptr -Wl,--export-memory -Wl,--strip-all -o $@

build/test-display: $(DISPLAY_SRC) $(DISPLAY_HDR) tools/display.c tests/test_display.c | build
	$(CC) $(CFLAGS) -Isrc $(DISPLAY_SRC) tools/display.c tests/test_display.c -o $@

build/test-tile: $(PANEL) tests/test_tile.c | build
	$(CC) $(CFLAGS) -Isrc src/panel.c tests/test_tile.c -o $@

.PHONY: display
display: build/display.wasm tools/display_lab.html tools/pack_display.py
	$(PYTHON) -B tools/pack_display.py

build/test-cold: $(STORAGE) $(PERSIST_HDR) src/cold_start.c src/cold_start.h tests/test_cold.c | build
	$(CC) $(CFLAGS) -Isrc $(STORAGE) src/cold_start.c tests/test_cold.c -o $@

STARTUP_SRC = $(STORAGE) src/cold_start.c src/startup.c tools/startup.c
STARTUP_HDR = $(PERSIST_HDR) src/cold_start.h src/startup.h

build/startup.wasm: $(STARTUP_SRC) $(STARTUP_HDR) | build
	zig cc -target wasm32-freestanding -std=c11 -Oz -ffreestanding -nostdlib -fno-builtin -Isrc $(STARTUP_SRC) -Wl,--no-entry -Wl,--export=start -Wl,--export=advance -Wl,--export=read -Wl,--strip-all -o $@

.PHONY: startup
startup: build/startup.wasm tools/startup_lab.html tools/pack_startup.py
	$(PYTHON) -B tools/pack_startup.py

build/test-startup: $(STARTUP_SRC) $(STARTUP_HDR) tests/test_startup.c | build
	$(CC) $(CFLAGS) -Isrc $(STARTUP_SRC) tests/test_startup.c -o $@

.PHONY: stock-check
stock-check: compare profile
	$(PYTHON) -B tools/inventory.py --layout "$(OLD)" "$(NEW)" > build/stock-layout.json
	cmp reports/stock-layout.json build/stock-layout.json
	$(PYTHON) -B tools/peripheral_profile.py "$(OLD)" "$(NEW)" > build/peripheral-profile.json
	cmp reports/peripheral-profile.json build/peripheral-profile.json
