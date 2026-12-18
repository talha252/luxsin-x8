#include "display_port.h"

uint32_t reset(uint32_t degrees, uint32_t format, uint32_t pad, uint32_t seconds);
uint32_t step(uint32_t fault);
uint32_t status(void);
uint32_t scenario(uint32_t history);
uint32_t power_cut(void);
uint32_t restore(void);
uint32_t generation(void);
uint32_t excluded(void);
uint32_t audio_blocked(void);
uint32_t settings_ok(void);
uint32_t rows(void);
uint32_t pitch(void);
const uint8_t *frame(void);

#define OK(test) do { if (!(test)) return __LINE__; } while (0)

int display_selftest(void)
{
    OK(status() == DISPLAY_IDLE && !frame() && step(0) == DISPLAY_IDLE);
    OK(reset(0, RGB565_LE, 0, 59) == DISPLAY_STAGING && pitch() == 1920);
    for (uint32_t i = 0; i < X8_HEIGHT; i += DISPLAY_ROWS) {
        OK(step(0) == DISPLAY_STAGING && !frame() && rows() == i + DISPLAY_ROWS);
    }
    OK(step(0) == DISPLAY_READY && frame());
    uint32_t hash = 2166136261u;
    const uint8_t *p = frame();
    for (uint32_t i = 0; i < X8_WIDTH * X8_HEIGHT * 2; i += 2)
        hash = (hash ^ ((uint32_t)p[i] | (uint32_t)p[i+1] << 8)) * 16777619u;
    OK(hash == 0x8341bdd5u);
    OK(power_cut() == 9 && !frame() && !rows() && audio_blocked());
    OK(restore() == 10 && settings_ok() && !excluded() && audio_blocked());
    OK(scenario(4) == UINT32_MAX);
    for (uint32_t history = 0; history < 4; history++) {
        OK(scenario(history) == history);
        OK(reset(270, RGB565_BE, 16, 59) == DISPLAY_STAGING);
        uint32_t before = generation();
        OK(step(0) == DISPLAY_STAGING && rows() == 8);
        OK(scenario(0) == 0); /* next run only */
        OK(power_cut() == 9 && step(0) == 9 && !frame() && !rows() && audio_blocked());
        uint32_t result = restore();
        OK(result == (history < 2 ? 10u : history + 9u));
        OK(restore() == result && power_cut() == result && step(0) == result);
        OK(!rows() && !frame() && audio_blocked());
        OK(settings_ok() == (history != 3));
        OK(excluded() == (history == 3 ? 255u : history == 2 ? 3u : history * 2u));
        OK(generation() == (history == 3 ? 0 : before + (history == 2 ? 1u : 2u)));
    }
    OK(reset(360, 0, 0, 1) == DISPLAY_LAYOUT && !frame());
    for (uint32_t fault = 1; fault <= 4; fault++) {
        OK(reset(90, BGR565_BE, 64, 60) == DISPLAY_STAGING && pitch() == 1024);
        OK(step(0) == DISPLAY_STAGING && rows() == DISPLAY_ROWS);
        OK(step(fault) == fault + 3 && !frame() && rows() == DISPLAY_ROWS);
        OK(step(0) == fault + 3 && !frame());
    }
    OK(reset(270, RGB565_BE, 16, 1) == DISPLAY_STAGING);
    OK(step(5) == DISPLAY_LAYOUT && !frame());
    return 0;
}

#ifndef LAB_EMULATED
#include <stdio.h>
#include <string.h>

static int boundary_test(void)
{
    LabModel m;
    LabSettings s;
    LabRetained r;
    LabJournal j;
    LabBoot b;
    X8AudioGuard g = {0};
    RamProbe ram = {0};
    RamEvidence proof = {{RAM_PROBE_ID, LAB_IMAGE_OK, RAM_PROBE_SIZE, RAM_PROBE_DSP},
                         128, {true, true, true}};
    DisplayWitness w = {&ram, &proof, &m, &b, &j, &g, 0, UINT32_MAX-127};
    DisplayJob job = {0};
    enum { STRIDE = 1921, SIZE = STRIDE * X8_HEIGHT };
    DisplayLayout layout = {180, BGR565_LE, STRIDE};
    static uint8_t storage[SIZE+2];
    static uint16_t scratch[DISPLAY_SCRATCH+2];
    memset(storage, 0xa5, sizeof storage);
    memset(scratch, 0x5a, sizeof scratch);
    lab_fixture(&m);
    OK(lab_persist_init(&j, &m, &r, &s, &w.generation));
    OK(lab_restart(&r, &b, &m, &g, LAB_MANUAL_RESCUE, w.now) == LAB_RESCUE);
    OK(lab_persist_save(&j, &m, &r, &s, &w.generation, LAB_SAVE_ALL));
    LabJournal before = j;
    OK(!display_frame(NULL));
    OK(display_begin(NULL, layout, storage+1, SIZE, 60, &w) == DISPLAY_LAYOUT);
    OK(display_step(NULL, scratch+1, DISPLAY_SCRATCH, SIZE, &w) == DISPLAY_LAYOUT);
    #define BEGIN() display_begin(&job, layout, storage+1, SIZE, 60, &w)
    #define TICK() display_step(&job, scratch+1, DISPLAY_SCRATCH, SIZE, &w)
    OK(BEGIN() == DISPLAY_PROOF);
    OK(ram_probe(&ram, true, &proof, &m, &b, &j, &g, w.generation, w.now) == RAM_RUNNING);
    layout.pitch = 1919;
    OK(BEGIN() == DISPLAY_LAYOUT);
    layout.pitch = UINT32_MAX;
    OK(BEGIN() == DISPLAY_LAYOUT);
    layout.pitch = STRIDE;
    OK(display_begin(&job, layout, NULL, SIZE, 0, &w) == DISPLAY_CAPACITY);
    OK(display_begin(&job, layout, storage+1, SIZE-1, 0, &w) == DISPLAY_CAPACITY);
    OK(BEGIN() == DISPLAY_STAGING);
    OK(display_step(&job, scratch+1, DISPLAY_SCRATCH-1, SIZE, &w) == DISPLAY_CAPACITY);
    OK(!display_frame(&job) && job.rows == 0 && TICK() == DISPLAY_CAPACITY);
    for (size_t i = 0; i < sizeof storage; i++) OK(storage[i] == 0xa5);
    OK(BEGIN() == DISPLAY_STAGING);
    w.now += 600; /* exercise rollover */
    OK(TICK() == DISPLAY_STAGING);
    w.now += 401; /* both ticks timely, total duration excessive */
    OK(TICK() == DISPLAY_TIMEOUT && job.rows == DISPLAY_ROWS && !display_frame(&job));
    OK(BEGIN() == DISPLAY_STAGING);
    RamProbe other = ram;
    w.ram = &other;
    OK(TICK() == DISPLAY_STALE);
    w.ram = &ram;
    OK(BEGIN() == DISPLAY_STAGING);
    b.epoch++;
    OK(TICK() == DISPLAY_STALE);
    b.epoch--;
    OK(BEGIN() == DISPLAY_STAGING);
    for (unsigned i = 0; i < X8_HEIGHT; i += DISPLAY_ROWS) {
        w.now += 16;
        OK(TICK() == DISPLAY_STAGING && !display_frame(&job));
    }
    w.now = job.started + RAM_INTERVAL_MS;
    OK(TICK() == DISPLAY_READY && display_frame(&job) == storage+1);
    OK(storage[0] == 0xa5 && storage[SIZE+1] == 0xa5);
    for (size_t i = 1; i <= X8_HEIGHT; i++) OK(storage[STRIDE*i] == 0xa5);
    OK(scratch[0] == 0x5a5a && scratch[DISPLAY_SCRATCH+1] == 0x5a5a);
    OK(BEGIN() == DISPLAY_STAGING && !display_frame(&job));
    for (unsigned i = 0; i < X8_HEIGHT; i += DISPLAY_ROWS)
        OK(TICK() == DISPLAY_STAGING && !display_frame(&job));
    OK(memcmp(&j, &before, sizeof j) == 0 && g.state == X8_BLOCKED);
    memset(&j, 0, sizeof j);
    OK(TICK() == DISPLAY_PROOF && !display_frame(&job));
    OK(!ram_active(&ram) && g.state == X8_BLOCKED);
    return 0;
}

int main(void)
{
    int line = display_selftest();
    if (!line) line = boundary_test();
    if (line) {
        fprintf(stderr, "Display test failed at line %d\n", line);
        return 1;
    }
    puts("PASS  Display staging, proof, clock rollover, deadline, odd pitch, canaries and final commit");
    return 0;
}
#endif
