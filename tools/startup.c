/* Offline peripheral simulator. The UI advances time, the C policy owns
 * deadlines, visible outcomes, exclusion history and restart decisions. */
#include "startup.h"

enum {
    HEALTHY, PANEL_SILENT, CLOCK_SILENT, DSP_REJECTS, CPU_STALL, OLD_PANEL,
    LOSE_INHIBIT, BOTH_PANELS_SILENT, CORRUPT, BOTH_INHIBITS_SILENT
};
static Startup run;
static LabModel model;
static LabJournal journal;
static uint32_t scenario, attempts, failures, stale, elapsed, origin;
static uint32_t signals;
static bool delayed;

static uint32_t error(void)
{
    x8_audio_fault(&run.cold.guard);
    run.event = EVENT_ERROR;
    return run.state = START_ERROR;
}

/* Exercise a real trial and promotion in the model. Neither a hand-made
 * confirmation nor a fabricated list of exclusions can shortcut recovery. */
static bool seed(void)
{
    LabCold *c = &run.cold;
    lab_fixture(&model);
    c->guard.ticket = 0;
    x8_audio_fault(&c->guard);
    if (!lab_persist_init(&journal, &model, &c->retained, &c->settings, &c->serial) ||
        !lab_settings_edit(&c->settings, X8_LINE_XLR, -770, -650) ||
        !lab_persist_save(&journal, &model, &c->retained, &c->settings,
                          &c->serial, LAB_SAVE_ALL) ||
        lab_restart(&c->retained, &c->boot, &model, &c->guard, LAB_TRY_ONCE, 0) != LAB_B ||
        c->boot.phase != LAB_TRYING ||
        !lab_persist_save(&journal, &model, &c->retained, &c->settings,
                          &c->serial, LAB_SAVE_ALL)) return false;
    for (uint32_t ms = 1000; ms <= 30000; ms += 1000) {
        enum LabPhase phase = lab_heartbeat(&c->retained, &c->boot, &model, &c->guard,
                                            ms, c->boot.epoch, c->boot.id, LAB_HEALTH_OK);
        if (phase != (ms == 30000 ? LAB_RESTART_REQUIRED : LAB_TRYING) ||
            c->guard.state != X8_BLOCKED) return false;
    }
    return lab_persist_save(&journal, &model, &c->retained, &c->settings,
                            &c->serial, LAB_SAVE_ALL);
}

static uint32_t boot(void)
{
    signals = 0;
    delayed = false;
    origin = elapsed;
    StartupState result = startup_begin(&run, &model, &journal, origin);
    if (result == START_WAIT) ++attempts;
    return result;
}

uint32_t start(uint32_t choice)
{
    scenario = choice;
    attempts = failures = stale = origin = elapsed = 0;
    run.stage = run.event_stage = INIT_NONE;
    run.cold.serial = 0;
    if (choice > BOTH_INHIBITS_SILENT || !seed()) return error();
    if (scenario == CORRUPT)
        for (unsigned i = 0; i < 2; i++) journal.slot[i][0] ^= 1u;
    return boot();
}

static uint32_t silence(DriverReply *d)
{
    d->result = DRIVER_SILENT;
    return run.issued - origin + startup_budget(run.stage) + 1;
}

/* Deterministic drivers return a completion time relative to this attempt.
 * The independent watchdog can still fire when the CPU or a driver stalls. */
static uint32_t driver(DriverReply *d)
{
    bool first = attempts == 1;
    d->result = DRIVER_ACK;
    switch (run.stage) {
    case INIT_INHIBIT:
        if (scenario == BOTH_INHIBITS_SILENT) return silence(d);
        signals = OBS_MUTED;
        return 50;
    case INIT_CLOCK:
        if (scenario == CLOCK_SILENT && first) return silence(d);
        signals |= OBS_CLOCK_LOCKED;
        return 150;
    case INIT_PANEL:
        if (!delayed && (!first || scenario == OLD_PANEL)) {
            /* An earlier boot's successful completion arrives while the
             * same stage is pending. It cannot create fresh observations. */
            delayed = true;
            d->request.epoch--;
            d->request.image = model.image[LAB_B].id;
            return 200;
        }
        if (scenario == BOTH_PANELS_SILENT || (scenario == PANEL_SILENT && first))
            return silence(d);
        signals |= OBS_PANEL_READY;
        return 300;
    case INIT_DSP:
        if (scenario == DSP_REJECTS && first) d->result = DRIVER_NACK;
        else signals |= OBS_DSP_READY;
        return 400;
    case INIT_HEALTH:
        if (scenario == CPU_STALL && first) return silence(d);
        if (scenario == LOSE_INHIBIT && first && elapsed - origin >= 1000) {
            signals &= ~OBS_OUTPUT_BLOCKED;
            return 1100;
        }
        if (elapsed - origin < 1000) return 1000;
        return elapsed - origin + 1000;
    default: return 0;
    }
}

uint32_t advance(void)
{
    if (run.state == START_REBOOT) {
        elapsed += 25; /* synthetic reset gap, independent of UI animation */
        return boot();
    }
    if (run.state != START_WAIT) return run.state;
    DriverReply d;
    if (!startup_request(&run, &d.request)) return error();
    elapsed = origin + driver(&d);
    StartupState result = startup_poll(&run, &model, &journal, elapsed, signals, &d);
    if (run.event == EVENT_STALE) ++stale;
    if (result == START_REBOOT) ++failures;
    return result;
}

static uint32_t excluded(void)
{
    uint32_t mask = 0;
    if (!run.cold.serial || run.state == START_LOCKED || run.state == START_ERROR)
        return 255;
    for (unsigned i = 0; i < 2; i++)
        for (unsigned slot = 0; slot < 2; slot++)
            if (run.cold.retained.refused[i] == model.image[slot].id) mask |= 1u << slot;
    return mask;
}

/* Keep the browser ABI separate from the host C library's read function. */
#ifdef __wasm__
uint32_t read(uint32_t index)
#else
uint32_t startup_value(uint32_t index)
#endif
{
    switch (index) {
    case 0: return run.state;
    case 1: return attempts && run.state != START_RESCUE &&
                   run.state != START_LOCKED && run.state != START_ERROR ?
                   run.cold.boot.slot : LAB_RESCUE;
    case 2: return elapsed;
    case 3: return attempts;
    case 4: return run.stage;
    case 5: return run.event;
    case 6: return excluded();
    case 7: return run.cold.guard.state; /* only X8_BLOCKED or X8_MUTED */
    case 8: return run.cold.serial ? run.cold.boot.epoch : 0;
    case 9: return stale;
    case 10: return failures;
    case 11: return elapsed - origin;
    case 12: return run.state == START_WAIT ? startup_budget(run.stage) : 0;
    case 13: return run.event_stage;
    default: return UINT32_MAX;
    }
}
