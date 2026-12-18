#include "cold_start.h"

static ColdResult halt(LabCold *c, ColdResult result)
{
    x8_audio_fault(&c->guard);
    c->boot.phase = LAB_FAILED;
    c->boot.slot = LAB_RESCUE;
    c->serial = 0;
    return result;
}

ColdResult cold_start(LabCold *c, LabModel *m, LabJournal *journal,
                      uint32_t now, uint32_t steps)
{
    if (!c) return COLD_INVALID;
    x8_audio_fault(&c->guard);
    c->guard.ticket = 0; /* cold fixture, no queued messages survive */
    if (!lab_persist_load(journal, m, &c->retained, &c->settings, &c->serial))
        return halt(c, COLD_INVALID);
    uint32_t slot = lab_restart(&c->retained, &c->boot, m, &c->guard, LAB_NORMAL, now);
    if (slot == LAB_RESCUE && c->boot.reason != LAB_NO_COPY)
        return halt(c, COLD_FAILED);
    if (!lab_persist_save(journal, m, &c->retained, &c->settings, &c->serial, steps))
        return halt(c, COLD_INTERRUPTED);
    return slot == LAB_RESCUE ? COLD_RESCUE : COLD_STARTING;
}

ColdResult cold_tick(LabCold *c, LabModel *m, LabJournal *journal,
                     uint32_t now, uint32_t epoch, uint32_t id,
                     uint32_t health, uint32_t steps)
{
    if (!c) return COLD_INVALID;
    if (!m || !journal || !c->serial || c->boot.phase != LAB_STARTING ||
        c->guard.state != X8_BLOCKED) return halt(c, COLD_FAILED);
    enum LabPhase phase = lab_heartbeat(&c->retained, &c->boot, m, &c->guard, now,
                                        epoch, id, health);
    if (phase == LAB_STARTING) return COLD_STARTING;
    if (phase != LAB_RUNNING) return halt(c, COLD_FAILED);
    /* Never prepare audio from a volatile success alone. A lost acknowledgment
     * requires a fresh read even when the new page is already durable. */
    if (!lab_persist_save(journal, m, &c->retained, &c->settings, &c->serial, steps))
        return halt(c, COLD_INTERRUPTED);
    if (!lab_prepare_audio(&c->retained, &c->boot, m, &c->guard, c->settings.cap) ||
        c->guard.state != X8_MUTED) return halt(c, COLD_FAILED);
    return COLD_MUTED;
}
