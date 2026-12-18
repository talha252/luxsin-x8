#include "cold_start.h"

#define CHECK(expr) do { if (!(expr)) return __LINE__; } while (0)
#define HEARTBEAT(now, steps) cold_tick(&c, &m, &j, now, c.boot.epoch, c.boot.id, LAB_HEALTH_OK, steps)

static bool seed(LabModel *m, LabJournal *j)
{
    LabSettings s;
    LabRetained r;
    uint32_t serial;
    lab_fixture(m);
    return lab_persist_init(j, m, &r, &s, &serial) &&
           lab_settings_edit(&s, X8_LINE_XLR, -777, -650) &&
           lab_persist_save(j, m, &r, &s, &serial, LAB_SAVE_ALL);
}

/* Cut at each byte boundary of the first or final restart transaction, then
 * boot a different context from the remaining bytes. A commit can survive
 * even if the interrupted caller never saw its acknowledgement. */
static int boundary(uint32_t cut, bool final)
{
    LabCold c, next;
    LabModel m;
    LabJournal j;
    CHECK(seed(&m, &j));
    ColdResult result = cold_start(&c, &m, &j, 0, final ? LAB_SAVE_ALL : cut);
    if (final) {
        CHECK(result == COLD_STARTING);
        CHECK(HEARTBEAT(1000, LAB_SAVE_ALL) == COLD_STARTING);
        CHECK(HEARTBEAT(2000, LAB_SAVE_ALL) == COLD_STARTING);
        result = HEARTBEAT(3000, cut);
    }
    if (cut < LAB_SAVE_ALL) {
        CHECK(result == COLD_INTERRUPTED && c.guard.state == X8_BLOCKED && !c.serial);
        CHECK(HEARTBEAT(4000, LAB_SAVE_ALL) == COLD_FAILED);
        CHECK(c.guard.state == X8_BLOCKED);
    } else {
        CHECK(result == (final ? COLD_MUTED : COLD_STARTING));
        CHECK(c.guard.state == (final ? X8_MUTED : X8_BLOCKED));
    }
    bool pending = final ? cut < LAB_SAVE_COMMIT : cut >= LAB_SAVE_COMMIT;
    lab_fixture(&m);
    CHECK(cold_start(&next, &m, &j, 0, LAB_SAVE_ALL) ==
          (pending ? COLD_RESCUE : COLD_STARTING));
    CHECK(next.guard.state == X8_BLOCKED);
    CHECK(next.boot.slot == (pending ? LAB_RESCUE : LAB_A));
    CHECK(next.retained.refused[0] == (pending ? m.image[LAB_A].id : 0));
    CHECK(next.settings.route == X8_LINE_XLR && next.settings.level[X8_LINE_XLR] == -777);
    CHECK(next.settings.cap[X8_LINE_XLR] == -650 && next.settings.cap[X8_LINE_BOTH] == -650);
    return 0;
}

int cold_selftest(void)
{
    LabCold c;
    LabJournal j;
    LabModel m;
    for (unsigned cut = 0; cut <= LAB_SAVE_ALL; cut++) {
#ifdef LAB_EMULATED
        if (cut && cut < LAB_SAVE_COMMIT-1) continue;
#endif
        for (unsigned phase = 0; phase < 2; phase++) {
            int error = boundary(cut, phase != 0);
            if (error) return error;
        }
    }
    CHECK(seed(&m, &j));
    CHECK(cold_start(&c, &m, &j, 0, LAB_SAVE_ALL) == COLD_STARTING);
    /* A stale report must not keep a new boot alive. */
    CHECK(cold_tick(&c, &m, &j, 999, c.boot.epoch-1, c.boot.id,
                    LAB_HEALTH_OK, LAB_SAVE_ALL) == COLD_STARTING);
    CHECK(HEARTBEAT(1001, LAB_SAVE_ALL) == COLD_FAILED && c.guard.state == X8_BLOCKED);
    CHECK(cold_start(&c, &m, &j, 0, LAB_SAVE_ALL) == COLD_RESCUE);
    CHECK(c.guard.state == X8_BLOCKED && c.boot.reason == LAB_NO_COPY);
    CHECK(seed(&m, &j));
    CHECK(cold_start(&c, &m, &j, 0, LAB_SAVE_ALL) == COLD_STARTING);
    CHECK(cold_tick(&c, &m, &j, 999, c.boot.epoch, c.boot.id+1,
                    LAB_HEALTH_OK, LAB_SAVE_ALL) == COLD_STARTING);
    CHECK(c.boot.last_ms == 0);
    CHECK(cold_tick(&c, &m, &j, 1000, c.boot.epoch, c.boot.id,
                    LAB_HEALTH_OK ^ LAB_MUTED, LAB_SAVE_ALL) == COLD_FAILED);
    CHECK(c.guard.state == X8_BLOCKED);
    CHECK(seed(&m, &j));
    m.platform = 0;
    CHECK(cold_start(&c, &m, &j, 0, LAB_SAVE_ALL) == COLD_FAILED);
    CHECK(c.guard.state == X8_BLOCKED && !c.serial);
    lab_fixture(&m);
    uint32_t start = UINT32_MAX - 500u;
    CHECK(cold_start(&c, &m, &j, start, LAB_SAVE_ALL) == COLD_STARTING);
    CHECK(HEARTBEAT(start+1000u, LAB_SAVE_ALL) == COLD_STARTING);
    CHECK(HEARTBEAT(start+2000u, LAB_SAVE_ALL) == COLD_STARTING);
    CHECK(HEARTBEAT(start+3000u, LAB_SAVE_ALL) == COLD_MUTED);
    CHECK(c.guard.state == X8_MUTED && !x8_audio_permitted(&c.guard));
    j.slot[0][0] ^= 1;
    j.slot[1][0] ^= 1;
    CHECK(cold_start(&c, &m, &j, 0, LAB_SAVE_ALL) == COLD_INVALID);
    CHECK(c.guard.state == X8_BLOCKED && !c.serial);
    return 0;
}

#ifndef LAB_EMULATED
#include <stdio.h>
int main(void)
{
    int error = cold_selftest();
    if (error) {
        fprintf(stderr, "Cold-start test failed at line %d\n", error);
        return 1;
    }
    printf("PASS  %u restart save boundaries, stale identities, missing mute, rollover and damaged journal\n",
           2u * (LAB_SAVE_ALL + 1u));
    return 0;
}
#endif
