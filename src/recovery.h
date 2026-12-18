#ifndef LAB_RECOVERY_H
#define LAB_RECOVERY_H
#include <stdint.h>

/* Pure policy model. No device addresses, loader, persistent writes or package
 * format. All identity numbers are symbolic handles for verified objects. */
enum { LAB_A, LAB_B, LAB_RESCUE, LAB_RECORD_BYTES = 24 };
enum {
    LAB_TRUSTED = 1u, LAB_EXACT_BOARD = 2u, LAB_DSP_COMPATIBLE = 4u,
    LAB_CONFIG_COMPATIBLE = 8u, LAB_IMAGE_OK = 15u
};
enum {
    LAB_CLOCK = 1u, LAB_PANEL = 2u, LAB_WATCHDOG = 4u, LAB_SETTINGS = 8u,
    LAB_MUTED = 16u, LAB_DSP_READY = 32u, LAB_HEALTH_OK = 63u
};
enum {
    LAB_SEPARATE_SLOTS = 1u, LAB_RECOVERY_PROVEN = 2u, LAB_WATCHDOG_PROVEN = 4u,
    LAB_OUTPUT_INHIBITED = 8u, LAB_PROTECTED_DATA = 16u, LAB_PLATFORM_OK = 31u
};
typedef struct { uint32_t id, checks, length, expected_dsp; } LabImage;
typedef struct { uint8_t data[LAB_RECORD_BYTES]; } LabRecord;
typedef struct {
    LabRecord record[2];
    LabImage image[2];
    uint32_t slot_capacity[2], free_bytes, reserved_bytes, platform, observed_dsp;
} LabModel;
typedef struct {
    uint32_t candidate, candidate_id, previous_id, prior_generation;
    uint32_t start_ms, last_ms, active;
} LabTrial;
typedef struct { uint32_t index; LabRecord record; } LabCommit;

/* Demo fixture. Its virtual values do not describe a retail X8. */
void lab_fixture(LabModel *m);
uint32_t lab_select(const LabModel *m, uint32_t rescue_requested);
/* Select a confirmed record excluding up to two failed image identities. */
uint32_t lab_confirmed(const LabModel *m, const uint32_t refused[2], uint32_t *generation);
/* A supervisor outside the candidate must retain failed image IDs across
 * resets. Unknown IDs cannot be used to nominate a different image. */
int lab_quarantine(LabModel *m, uint32_t failed_id);
/* Caller supplies a verified image and an explicit one-shot request. No
 * persistent "try next time" bit exists. Reset drops the RAM ticket. */
int lab_begin(const LabModel *m, LabTrial *t, uint32_t now_ms);
/* Return -1 to abort, 0 while waiting, 1 with a proposed metadata record.
 * The model expects a check at least once per simulated second. */
int lab_poll(const LabModel *m, LabTrial *t, uint32_t now_ms, uint32_t health,
             LabCommit *result);
#endif
