#include "startup.h"

uint32_t start(uint32_t choice);
uint32_t advance(void);
uint32_t startup_value(uint32_t index);

#define CHECK(test) do { if (!(test)) return __LINE__; } while (0)
#define RUN(expr) do { int line = (expr); if (line) return line; } while (0)

typedef struct {
    Startup s;
    LabModel m;
    LabJournal j;
    uint32_t now;
} Bench;

static bool init(Bench *b, uint32_t now)
{
    LabRetained meta;
    LabSettings settings;
    uint32_t generation;
    b->now = now;
    lab_fixture(&b->m);
    return lab_persist_init(&b->j, &b->m, &meta, &settings, &generation) &&
           startup_begin(&b->s, &b->m, &b->j, now) == START_WAIT;
}

static StartupState poll_driver(Bench *b, uint32_t dt, uint32_t signals,
                                const DriverReply *reply)
{
    b->now += dt;
    return startup_poll(&b->s, &b->m, &b->j, b->now, signals, reply);
}

static StartupState send(Bench *b, uint32_t dt, uint32_t signals, DriverResult result)
{
    DriverReply reply;
    if (!startup_request(&b->s, &reply.request)) return START_ERROR;
    reply.result = result;
    return poll_driver(b, dt, signals, &reply);
}

static bool reach(Bench *b, StartupStage target)
{
    if (!init(b, UINT32_MAX - 110u)) return false;
    while (b->s.stage < target)
        if (send(b, 40, OBS_ALL, DRIVER_ACK) != START_WAIT) return false;
    return b->s.stage == target;
}

static int boundaries(void)
{
    Bench b;
    const uint32_t budget[] = {0, 150, 250, 300, 200, 1000};
    for (unsigned stage = INIT_INHIBIT; stage <= INIT_HEALTH; stage++) {
        CHECK(startup_budget((StartupStage)stage) == budget[stage]);
        for (int delta = -1; delta <= 1; delta++) {
            CHECK(reach(&b, (StartupStage)stage));
            StartupState result = send(&b, budget[stage] + delta, OBS_ALL, DRIVER_ACK);
            CHECK(result == (delta == 1 ? START_REBOOT : START_WAIT));
            CHECK(b.s.cold.guard.state == X8_BLOCKED);
            if (delta == 1) {
                CHECK(b.s.event == (stage == INIT_HEALTH ? EVENT_WATCHDOG : EVENT_TIMEOUT));
                CHECK(poll_driver(&b, 1, OBS_ALL, 0) == START_REBOOT);
                CHECK(startup_begin(&b.s, &b.m, &b.j, b.now) == START_RESCUE);
                CHECK(b.s.cold.retained.refused[0] == b.m.image[LAB_A].id);
            }
        }
        CHECK(reach(&b, (StartupStage)stage));
        CHECK(send(&b, 0, OBS_ALL, DRIVER_NACK) == START_REBOOT);
        CHECK(b.s.event == EVENT_REJECTED && b.s.cold.guard.state == X8_BLOCKED);
    }
    /* Deadlines are inclusive, even across rollover. */
    CHECK(init(&b, UINT32_MAX - 75));
    for (unsigned i = 1; i <= 4; i++)
        CHECK(send(&b, budget[i], OBS_ALL, DRIVER_ACK) == START_WAIT);
    CHECK(send(&b, 1000, OBS_ALL, DRIVER_ACK) == START_WAIT);
    CHECK(send(&b, 1000, OBS_ALL, DRIVER_ACK) == START_WAIT);
    CHECK(send(&b, 99, OBS_ALL, DRIVER_ACK) == START_WAIT);
    CHECK(send(&b, 1, OBS_ALL, DRIVER_ACK) == START_MUTED);
    CHECK(b.s.cold.guard.state == X8_MUTED && !b.s.cold.retained.pending);
    CHECK(poll_driver(&b, 5000, 0, 0) == START_MUTED); /* terminal snapshot */
    return 0;
}

static int observations(void)
{
    static const unsigned needed[] = {0, OBS_MUTED, OBS_MUTED | OBS_CLOCK_LOCKED,
        OBS_MUTED | OBS_CLOCK_LOCKED | OBS_PANEL_READY, OBS_ALL, OBS_ALL};
    Bench b;
    for (unsigned stage = INIT_INHIBIT; stage <= INIT_HEALTH; stage++)
        for (unsigned mask = 0; mask <= OBS_ALL; mask++) {
            CHECK(reach(&b, (StartupStage)stage));
            bool ok = (mask & needed[stage]) == needed[stage];
            CHECK(send(&b, 1, mask, DRIVER_ACK) == (ok ? START_WAIT : START_REBOOT));
            CHECK(b.s.cold.guard.state == X8_BLOCKED);
            if (!ok) CHECK(b.s.event == EVENT_LOST);
        }
    CHECK(reach(&b, INIT_PANEL));
    CHECK(poll_driver(&b, 1, OBS_ALL & ~OBS_DAC_MUTED, 0) == START_REBOOT);
    CHECK(b.s.event == EVENT_LOST);
    CHECK(reach(&b, INIT_DSP));
    CHECK(send(&b, 1, UINT32_MAX, DRIVER_ACK) == START_ERROR);
    CHECK(!x8_audio_permitted(&b.s.cold.guard));
    return 0;
}

static int stale(void)
{
    Bench b;
    DriverReply old;
    old.result = DRIVER_ACK;
    for (unsigned field = 0; field < 4; field++) {
        CHECK(reach(&b, INIT_PANEL));
        CHECK(startup_request(&b.s, &old.request));
        switch (field) {
        case 0: old.request.epoch--; break;
        case 1: old.request.image++; break;
        case 2: old.request.sequence--; break;
        default: old.request.stage = INIT_CLOCK; break;
        }
        const uint32_t issued = b.s.issued;
        CHECK(poll_driver(&b, 200, OBS_ALL, &old) == START_WAIT);
        CHECK(b.s.event == EVENT_STALE && b.s.stage == INIT_PANEL && b.s.issued == issued);
        CHECK(poll_driver(&b, 101, OBS_ALL, &old) == START_REBOOT);
        CHECK(b.s.event == EVENT_TIMEOUT);
    }
    CHECK(reach(&b, INIT_HEALTH));
    CHECK(startup_request(&b.s, &old.request));
    CHECK(poll_driver(&b, 500, OBS_ALL, &old) == START_WAIT);
    CHECK(poll_driver(&b, 999, OBS_ALL, &old) == START_WAIT && b.s.event == EVENT_STALE);
    CHECK(poll_driver(&b, 2, OBS_ALL, &old) == START_REBOOT);
    CHECK(b.s.event == EVENT_WATCHDOG);
    CHECK(reach(&b, INIT_HEALTH));
    CHECK(startup_request(&b.s, &old.request));
    old.request.epoch--;
    CHECK(poll_driver(&b, 1, OBS_ALL & ~OBS_OUTPUT_BLOCKED, &old) == START_REBOOT);
    CHECK(b.s.event == EVENT_LOST);
    return 0;
}

static int journal_checks(void)
{
    Bench b;
    for (unsigned i = 0; i < 5; i++) {
        CHECK(reach(&b, INIT_HEALTH));
        switch (i) {
        case 0: b.j.slot[1][0] ^= 1; break;
        case 1: b.m.record[1].data[0] ^= 1; break;
        case 2: b.s.cold.settings.cap[0]--; break;
        case 3: b.s.cold.serial++; break;
        default: b.s.cold.retained.refused[0] = 17; break;
        }
        CHECK(send(&b, 1, OBS_ALL, DRIVER_ACK) == START_LOCKED);
        CHECK(b.s.event == EVENT_LOCKED && b.s.cold.guard.state == X8_BLOCKED);
        CHECK(poll_driver(&b, 1, OBS_ALL, 0) == START_LOCKED);
    }
    CHECK(reach(&b, INIT_DSP));
    b.m.observed_dsp++;
    CHECK(send(&b, 1, OBS_ALL, DRIVER_ACK) == START_ERROR);
    CHECK(reach(&b, INIT_CLOCK));
    b.s.cold.guard.state = X8_PERMITTED;
    CHECK(send(&b, 1, OBS_ALL, DRIVER_ACK) == START_ERROR);
    CHECK(b.s.cold.guard.state == X8_BLOCKED);
    CHECK(!startup_request(&b.s, 0) && !startup_request(0, 0));
    CHECK(startup_begin(0, 0, 0, 0) == START_ERROR);
    CHECK(startup_poll(0, 0, 0, 0, 0, 0) == START_ERROR);
    return 0;
}

int startup_selftest(void)
{
    RUN(boundaries());
    RUN(observations());
    RUN(stale());
    RUN(journal_checks());
    static const uint32_t outcomes[] = {
        START_MUTED, START_MUTED, START_MUTED, START_MUTED, START_MUTED,
        START_MUTED, START_MUTED, START_RESCUE, START_LOCKED, START_RESCUE
    };
    for (uint32_t i = 0; i < 10; i++) {
        uint32_t state = start(i);
        unsigned count = 0;
        while (state == START_WAIT || state == START_REBOOT) {
            CHECK(++count < 30 && startup_value(7) == X8_BLOCKED);
            state = advance();
        }
        CHECK(state == outcomes[i] && advance() == state);
        CHECK(startup_value(7) == (state == START_MUTED ? X8_MUTED : X8_BLOCKED));
        if (state == START_RESCUE) CHECK(startup_value(6) == 3);
        if (state == START_MUTED && i != 0 && i != 5)
            CHECK(startup_value(1) == LAB_A && startup_value(6) == 2);
    }
    return 0;
}

#ifndef LAB_EMULATED
#include <stdio.h>
int main(void)
{
    int line = startup_selftest();
    if (line) {
        fprintf(stderr, "Startup test failed at line %d\n", line);
        return 1;
    }
    puts("PASS  160 stage and feedback combinations, 15 deadline probes, 10 histories, stale and duplicate replies, rollover and journal consistency");
    return 0;
}
#endif
