#ifndef X8_BOOT_SUPERVISOR_H
#define X8_BOOT_SUPERVISOR_H

#include "recovery.h"
#include "audio_guard.h"

/* A host/Arm policy simulator. A real independent watchdog and durable,
 * authenticated storage are prerequisites for an actual port. */
enum LabIntent { LAB_NORMAL, LAB_TRY_ONCE, LAB_MANUAL_RESCUE };
enum LabPhase {
    LAB_SAFE, LAB_STARTING, LAB_TRYING, LAB_RESTART_REQUIRED, LAB_RUNNING, LAB_FAILED
};
enum LabReason {
    LAB_NONE, LAB_OPERATOR, LAB_NO_COPY, LAB_PREREQUISITE, LAB_TIMED_OUT,
    LAB_UNHEALTHY, LAB_CHANGED, LAB_INTERRUPTED, LAB_NO_HISTORY_SPACE,
    LAB_DSP_MISMATCH, LAB_REJECTED, LAB_BAD_STATE
};
enum { LAB_BOOT_MS = 3000, LAB_MAX_GAP_MS = 1000 };

/* This object alone (plus LabModel) survives a simulated restart. Initialize
 * once to zero. Only a supervisor may write it. Each image ID is immutable.
 * A pending confirmed handoff is armed before the simulated branch. */
typedef struct {
    uint32_t epoch, pending, pending_id, pending_generation, refused[2], exhausted;
} LabRetained;

typedef struct {
    enum LabPhase phase;
    enum LabReason reason;
    uint32_t slot, epoch, id, generation, started_ms, last_ms, audio_prepared;
    LabTrial trial;
} LabBoot;

/* Serialized calls. Rebooting discards all LabBoot state. The same audio
 * guard retains its ticket counter. Events carry both epoch and image ID. */
uint32_t lab_restart(LabRetained *r, LabBoot *b, const LabModel *m,
                     X8AudioGuard *audio, enum LabIntent intent, uint32_t now);
/* A supervisor time source calls this even when the application is silent. */
enum LabPhase lab_watch(LabRetained *r, LabBoot *b, const LabModel *m,
                        X8AudioGuard *audio, uint32_t now);
/* Health comes from a simulated external observer. A good trial commits
 * only to the synthetic journal and mandates a separate confirmed start. */
enum LabPhase lab_heartbeat(LabRetained *r, LabBoot *b, LabModel *m,
                            X8AudioGuard *audio, uint32_t now,
                            uint32_t epoch, uint32_t id, uint32_t health);
/* Arms the logical guard in its muted state. Never enables a physical route. */
bool lab_prepare_audio(const LabRetained *r, LabBoot *b, const LabModel *m,
                       X8AudioGuard *audio, const int32_t caps[X8_ROUTE_COUNT]);

#endif
