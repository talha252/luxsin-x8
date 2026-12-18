#include "startup.h"

uint32_t startup_budget(StartupStage stage)
{
    switch (stage) {
    case INIT_INHIBIT: return 150;
    case INIT_CLOCK:   return 250;
    case INIT_PANEL:   return 300;
    case INIT_DSP:     return 200;
    case INIT_HEALTH:  return LAB_MAX_GAP_MS;
    default:           return 0;
    }
}

static StartupState stop(Startup *s, StartupState result, StartupEvent event)
{
    x8_audio_fault(&s->cold.guard);
    s->cold.boot.phase = LAB_FAILED;
    /* Do not disarm the journal. Only the next cold start consumes it. */
    s->event = event;
    return s->state = result;
}

StartupState startup_begin(Startup *s, LabModel *m, LabJournal *j, uint32_t now)
{
    if (!s) return START_ERROR;
    s->event_stage = s->stage = INIT_NONE;
    s->issued = now;
    s->sequence = s->required = 0;
    ColdResult r = cold_start(&s->cold, m, j, now, LAB_SAVE_ALL);
    if (r == COLD_INVALID) return stop(s, START_LOCKED, EVENT_LOCKED);
    if (r == COLD_RESCUE) {
        s->event = EVENT_RESCUE;
        return s->state = START_RESCUE;
    }
    if (r != COLD_STARTING) return stop(s, START_ERROR, EVENT_ERROR);
    s->stage = INIT_INHIBIT;
    s->sequence = 1;
    s->event = EVENT_ARM;
    return s->state = START_WAIT;
}

bool startup_request(const Startup *s, StartupRequest *out)
{
    if (!s || !out || s->state != START_WAIT || !startup_budget(s->stage)) return false;
    out->epoch = s->cold.boot.epoch;
    out->image = s->cold.boot.id;
    out->stage = s->stage;
    out->sequence = s->sequence;
    return true;
}

static bool current(const Startup *s, const StartupRequest *request)
{
    return request->epoch == s->cold.boot.epoch && request->image == s->cold.boot.id &&
           request->stage == s->stage && request->sequence == s->sequence;
}

static bool committed(const LabCold *c, const LabModel *m, const LabJournal *j)
{
    LabModel tmp;
    LabRetained meta;
    LabSettings settings;
    uint32_t serial;
    if (!lab_persist_load(j, &tmp, &meta, &settings, &serial) || serial != c->serial ||
        meta.epoch != c->boot.epoch || meta.pending != LAB_STARTING ||
        meta.pending_id != c->boot.id || meta.pending_generation != c->boot.generation ||
        meta.exhausted || meta.refused[0] != c->retained.refused[0] ||
        meta.refused[1] != c->retained.refused[1] || settings.route != c->settings.route)
        return false;
    for (unsigned i = 0; i < 2; i++)
        for (unsigned k = 0; k < LAB_RECORD_BYTES; k++)
            if (tmp.record[i].data[k] != m->record[i].data[k]) return false;
    for (unsigned i = 0; i < X8_ROUTE_COUNT; i++)
        if (settings.cap[i] != c->settings.cap[i] || settings.level[i] != c->settings.level[i])
            return false;
    return true;
}

static uint32_t stage_proof(StartupStage stage)
{
    switch (stage) {
    case INIT_INHIBIT: return OBS_MUTED;
    case INIT_CLOCK:   return OBS_CLOCK_LOCKED;
    case INIT_PANEL:   return OBS_PANEL_READY;
    case INIT_DSP:     return OBS_DSP_READY;
    case INIT_HEALTH:  return OBS_ALL;
    default:           return 0;
    }
}

StartupState startup_poll(Startup *s, LabModel *m, LabJournal *j, uint32_t now,
                          uint32_t observed, const DriverReply *reply)
{
    if (!s) return START_ERROR;
    if (s->state != START_WAIT) return s->state;
    s->event_stage = s->stage;
    LabCold *c = &s->cold;
    uint32_t budget = startup_budget(s->stage);
    if (!m || !j || !budget || !s->sequence || c->guard.state != X8_BLOCKED ||
        (observed & ~OBS_ALL)) return stop(s, START_ERROR, EVENT_ERROR);
    if (!committed(c, m, j)) return stop(s, START_LOCKED, EVENT_LOCKED);
    /* Live faults and elapsed time outrank even a correctly tagged ACK. */
    if ((observed & s->required) != s->required)
        return stop(s, START_REBOOT, EVENT_LOST);
    if (lab_watch(&c->retained, &c->boot, m, &c->guard, now) != LAB_STARTING) {
        if (c->boot.reason == LAB_TIMED_OUT) return stop(s, START_REBOOT, EVENT_WATCHDOG);
        return stop(s, START_ERROR, EVENT_ERROR);
    }
    if (now - s->issued > budget) return stop(s, START_REBOOT, EVENT_TIMEOUT);
    if (!reply || reply->result == DRIVER_SILENT) {
        s->event = EVENT_WAIT;
        return s->state;
    }
    if (!current(s, &reply->request)) {
        s->event = EVENT_STALE;
        return s->state;
    }
    if (reply->result != DRIVER_ACK) return stop(s, START_REBOOT, EVENT_REJECTED);
    uint32_t proof = stage_proof(s->stage);
    if ((observed & proof) != proof) return stop(s, START_REBOOT, EVENT_LOST);
    s->required |= proof;
    switch (s->stage) {
    case INIT_INHIBIT: s->event = EVENT_INHIBITED; s->stage = INIT_CLOCK; break;
    case INIT_CLOCK:   s->event = EVENT_CLOCK; s->stage = INIT_PANEL; break;
    case INIT_PANEL:   s->event = EVENT_PANEL; s->stage = INIT_DSP; break;
    case INIT_DSP:
    case INIT_HEALTH: {
        /* Journal and watchdog were checked above. Only a full set of live
         * observations can renew the supervisor lease or clear pending. */
        if (s->required != OBS_ALL) return stop(s, START_ERROR, EVENT_ERROR);
        ColdResult r = cold_tick(c, m, j, now, reply->request.epoch, reply->request.image,
                                 LAB_HEALTH_OK, LAB_SAVE_ALL);
        if (r == COLD_MUTED) {
            s->stage = INIT_READY;
            s->event = EVENT_READY;
            return s->state = START_MUTED;
        }
        if (r != COLD_STARTING) return stop(s, START_ERROR, EVENT_ERROR);
        s->event = s->stage == INIT_DSP ? EVENT_DSP : EVENT_HEALTH;
        s->stage = INIT_HEALTH;
        break;
    }
    default: return stop(s, START_ERROR, EVENT_ERROR);
    }
    s->issued = now;
    if (s->sequence == UINT32_MAX) return stop(s, START_ERROR, EVENT_ERROR);
    ++s->sequence;
    return s->state;
}
