#ifndef X8_COLD_START_H
#define X8_COLD_START_H

#include "persist.h"

/* Disposable state for one cold start. The caller provides the independent
 * synthetic platform and a journal. There is no formatting path here. */
typedef struct {
    LabRetained retained;
    LabBoot boot;
    LabSettings settings;
    X8AudioGuard guard;
    uint32_t serial;
} LabCold;

typedef enum {
    COLD_INVALID, COLD_INTERRUPTED, COLD_RESCUE, COLD_STARTING, COLD_MUTED, COLD_FAILED
} ColdResult;

/* steps models interruption of each metadata write. After any interruption
 * discard the context and reload. No handoff before the armed save returns. */
ColdResult cold_start(LabCold *c, LabModel *m, LabJournal *journal,
                      uint32_t now, uint32_t steps);
/* Supply the original epoch and ID on each health report. Omit no
 * watchdog ticks, including when only stale reports are arriving. */
ColdResult cold_tick(LabCold *c, LabModel *m, LabJournal *journal,
                     uint32_t now, uint32_t epoch, uint32_t id,
                     uint32_t health, uint32_t steps);
#endif
