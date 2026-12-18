/* Offline-only fixture shared by native, generic Arm and browser tests. */
#include "display_port.h"

static DisplayJob job;
static LabJournal journal;
static LabModel model;
static LabBoot boot;
static LabRetained retained;
static LabSettings saved;
static X8AudioGuard guard;
static RamProbe probe;
static RamEvidence proof = {
    {RAM_PROBE_ID, LAB_IMAGE_OK, RAM_PROBE_SIZE, RAM_PROBE_DSP}, 128,
    {true, true, true}
};
static DisplayWitness witness = {
    &probe, &proof, &model, &boot, &journal, &guard, 0, 0
};
static uint16_t tile[DISPLAY_SCRATCH];
static uint8_t staging[X8_WIDTH * (2 * X8_HEIGHT + 64)];

uint32_t status(void) { return job.status; }
uint32_t rows(void) { return job.rows; }
uint32_t pitch(void) { return job.layout.pitch; }
const uint8_t *frame(void) { return display_frame(&job); }

uint32_t reset(uint32_t degrees, uint32_t format, uint32_t pad, uint32_t seconds)
{
    /* Each run creates a synthetic, committed rescue session. The displayed
     * time is a test pattern, independent of the proof and deadline clocks. */
    ram_stop(&probe, false);
    job.status = DISPLAY_LAYOUT;
    job.layout.pitch = job.rows = 0;
    if ((pad != 0 && pad != 16 && pad != 64) || seconds > 3600 ||
        (degrees != 0 && degrees != 90 && degrees != 180 && degrees != 270) ||
        format > BGR565_BE) return status();
    witness.now = 0;
    proof.audio.output_inhibited = true;
    guard.ticket = 0;
    lab_fixture(&model);
    if (!lab_persist_init(&journal, &model, &retained, &saved, &witness.generation) ||
        lab_restart(&retained, &boot, &model, &guard, LAB_MANUAL_RESCUE, 0) != LAB_RESCUE ||
        !lab_persist_save(&journal, &model, &retained, &saved, &witness.generation, LAB_SAVE_ALL) ||
        ram_probe(&probe, true, &proof, &model, &boot, &journal, &guard,
                  witness.generation, 0) != RAM_RUNNING)
        return job.status = DISPLAY_PROOF;
    uint32_t width = degrees == 90 || degrees == 270 ? X8_HEIGHT : X8_WIDTH;
    DisplayLayout layout = {degrees, format, width * 2 + pad};
    return display_begin(&job, layout, staging, sizeof staging, seconds, &witness);
}

uint32_t step(uint32_t fault)
{
    if (job.status != DISPLAY_STAGING) return status();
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
