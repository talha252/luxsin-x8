/* Offline-only fixture shared by native, generic Arm and browser tests. */
#include "display_port.h"
#include "cold_start.h"

enum { NORMAL_A, B_FAILED, BOTH_FAILED, BAD_JOURNAL };
enum { POWER_OFF = 9, RESTORED_A, NO_IMAGE, JOURNAL_LOCKED, RESTORE_FAILED };

static DisplayJob job;
static LabJournal journal;
static LabModel model;
static LabCold live;
static RamProbe probe;
static RamEvidence proof = {
    {RAM_PROBE_ID, LAB_IMAGE_OK, RAM_PROBE_SIZE, RAM_PROBE_DSP}, 128,
    {true, true, true}
};
static DisplayWitness witness = {
    &probe, &proof, &model, &live.boot, &journal, &live.guard, 0, 0
};
static uint16_t tile[DISPLAY_SCRATCH];
static uint8_t staging[X8_WIDTH * (2 * X8_HEIGHT + 64)];
static uint32_t selection, history, power, verified;
/* The observer compares this snapshot only AFTER restart. It is never an
 * input to cold_start, a fallback journal, or a source of settings. */
static LabSettings prior;

uint32_t status(void) { return power ? power : (uint32_t)job.status; }
uint32_t rows(void) { return job.rows; }
uint32_t pitch(void) { return job.layout.pitch; }
const uint8_t *frame(void) { return display_frame(&job); }
uint32_t generation(void) { return live.serial; }
uint32_t settings_ok(void) { return verified; }
uint32_t audio_blocked(void)
{
    return live.guard.state == X8_BLOCKED || live.guard.state == X8_MUTED;
}
const LabJournal *journal_ptr(void) { return &journal; }

uint32_t excluded(void)
{
    if (!live.serial) return 255;
    uint32_t mask = 0;
    for (unsigned i = 0; i < 2; i++)
        for (unsigned k = 0; k < 2; k++)
            if (live.retained.refused[i] == model.image[k].id) mask |= 1u << k;
    return mask;
}

uint32_t scenario(uint32_t next)
{
    if (next > BAD_JOURNAL) return UINT32_MAX;
    return selection = next;
}

static bool save(void)
{
    return lab_persist_save(&journal, &model, &live.retained, &live.settings,
                            &live.serial, LAB_SAVE_ALL);
}

static bool reload(void)
{
    return lab_persist_load(&journal, &model, &live.retained, &live.settings, &live.serial);
}

/* Build the failed identities through the supervisor, never by injecting
 * exclusions. The journal retains each incomplete confirmed handoff. */
static bool fail_confirmed(uint32_t slot)
{
    if (cold_start(&live, &model, &journal, 0, LAB_SAVE_ALL) != COLD_STARTING ||
        live.boot.slot != slot) return false;
    return cold_tick(&live, &model, &journal, LAB_MAX_GAP_MS + 1, live.boot.epoch,
                     live.boot.id, LAB_HEALTH_OK, LAB_SAVE_ALL) == COLD_FAILED;
}

static bool failed_history(void)
{
    if (lab_restart(&live.retained, &live.boot, &model, &live.guard, LAB_TRY_ONCE, 0)
        != LAB_B || live.boot.phase != LAB_TRYING || !save()) return false;
    for (uint32_t ms = 1000; ms <= 30000; ms += 1000) {
        enum LabPhase phase = lab_heartbeat(&live.retained, &live.boot, &model,
            &live.guard, ms, live.boot.epoch, live.boot.id, LAB_HEALTH_OK);
        if (phase != (ms == 30000 ? LAB_RESTART_REQUIRED : LAB_TRYING)) return false;
    }
    if (!save() || !fail_confirmed(LAB_B)) return false;
    if (history == BOTH_FAILED && !fail_confirmed(LAB_A)) return false;
    return reload();
}

static bool session(void)
{
    lab_fixture(&model);
    live.guard.ticket = 0;
    x8_audio_fault(&live.guard);
    if (!lab_persist_init(&journal, &model, &live.retained, &live.settings, &live.serial))
        return false;
    /* Non-default profiles make a silent factory reset observable. */
    for (unsigned i = 0; i < X8_ROUTE_COUNT; i++)
        if (!lab_settings_edit(&live.settings, i, -720 - (int32_t)i,
                               -540 - (int32_t)i)) return false;
    live.settings.route = X8_LINE_XLR;
    if (!save()) return false;
    if ((history == B_FAILED || history == BOTH_FAILED) && !failed_history()) return false;
    if (lab_restart(&live.retained, &live.boot, &model, &live.guard, LAB_MANUAL_RESCUE, 0)
        != LAB_RESCUE || !save()) return false;
    witness.generation = live.serial;
    prior.route = live.settings.route;
    for (unsigned i = 0; i < X8_ROUTE_COUNT; i++) {
        prior.level[i] = live.settings.level[i];
        prior.cap[i] = live.settings.cap[i];
    }
    return ram_probe(&probe, true, &proof, &model, &live.boot, &journal, &live.guard,
                     witness.generation, 0) == RAM_RUNNING;
}

uint32_t reset(uint32_t degrees, uint32_t format, uint32_t pad, uint32_t seconds)
{
    /* Explicit new fixture only. Restore power never calls this function. */
    ram_stop(&probe, false);
    display_discard(&job);
    power = verified = 0;
    history = selection;
    if ((pad != 0 && pad != 16 && pad != 64) || seconds > 3600 ||
        (degrees != 0 && degrees != 90 && degrees != 180 && degrees != 270) ||
        format > BGR565_BE) return job.status = DISPLAY_LAYOUT;
    witness.now = 0;
    proof.audio.output_inhibited = true;
    if (!session()) return job.status = DISPLAY_PROOF;
    uint32_t width = degrees == 90 || degrees == 270 ? X8_HEIGHT : X8_WIDTH;
    DisplayLayout layout = {degrees, format, width * 2 + pad};
    return display_begin(&job, layout, staging, sizeof staging, seconds, &witness);
}

uint32_t step(uint32_t fault)
{
    if (power || job.status != DISPLAY_STAGING) return status();
    ++witness.now;
    uint32_t capacity = sizeof staging;
    switch (fault) {
    case 0: break;
    case 1: proof.audio.output_inhibited = false; break;
    case 2: witness.now += RAM_INTERVAL_MS; break;
    case 3: ++witness.generation; break;
    case 4: capacity = pitch() * job.height - 1; break;
    default: return job.status = DISPLAY_LAYOUT;
    }
    return display_step(&job, tile, DISPLAY_SCRATCH, capacity, &witness);
}

uint32_t power_cut(void)
{
    if (power || (job.status != DISPLAY_STAGING && job.status != DISPLAY_READY))
        return status();
    display_discard(&job);
    ram_stop(&probe, true);
    witness.now = witness.generation = 0;
    /* Discard the cached controller state before reading the journal again. */
    for (unsigned i = 0; i < sizeof live; i++) ((unsigned char *)&live)[i] = 0;
    x8_audio_fault(&live.guard);
    /* Synthetic image identities and platform facts describe the bench.
     * Discard the cached confirmation records, including the initial A. */
    for (unsigned i = 0; i < 2; i++)
        for (unsigned k = 0; k < LAB_RECORD_BYTES; k++) model.record[i].data[k] = 0;
    if (history == BAD_JOURNAL)
        for (unsigned i = 0; i < 2; i++) journal.slot[i][0] ^= 1u;
    return power = POWER_OFF;
}

uint32_t restore(void)
{
    if (power != POWER_OFF) return status();
    /* Both confirmation records and retained state come from the journal.
     * No fixture initialization or default application is available here. */
    ColdResult r = cold_start(&live, &model, &journal, 0, LAB_SAVE_ALL);
    if (r == COLD_INVALID) return power = JOURNAL_LOCKED;
    for (uint32_t ms = 1000; r == COLD_STARTING && ms <= LAB_BOOT_MS; ms += 1000)
        r = cold_tick(&live, &model, &journal, ms, live.boot.epoch, live.boot.id,
                      LAB_HEALTH_OK, LAB_SAVE_ALL);
    if ((r == COLD_MUTED && live.boot.slot == LAB_A) || r == COLD_RESCUE) {
        if (reload() && live.settings.route == prior.route && !live.retained.pending) {
            verified = 1;
            for (unsigned i = 0; i < X8_ROUTE_COUNT; i++)
                if (prior.level[i] != live.settings.level[i] ||
                    prior.cap[i] != live.settings.cap[i]) verified = 0;
            if (verified) return power = r == COLD_RESCUE ? NO_IMAGE : RESTORED_A;
        }
    }
    x8_audio_fault(&live.guard);
    return power = RESTORE_FAILED;
}
