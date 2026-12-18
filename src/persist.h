#ifndef X8_LAB_PERSIST_H
#define X8_LAB_PERSIST_H

#include "supervisor.h"

/* Offline model. Only LabJournal is serialized. No live commands, permissions,
 * hardware capabilities or observations are copied to persistent storage. */
enum {
    LAB_PAGE_BYTES = 145,
    LAB_JOURNAL_BYTES = 2 * LAB_PAGE_BYTES,
    LAB_SAVE_COMMIT = 2 * LAB_PAGE_BYTES + 1,
    LAB_SAVE_ALL = LAB_SAVE_COMMIT + 3
};

typedef struct {
    uint8_t slot[2][LAB_PAGE_BYTES];
} LabJournal;

typedef struct {
    uint32_t route;
    int32_t level[X8_ROUTE_COUNT], cap[X8_ROUTE_COUNT]; /* Synthetic 0.1 dB units */
} LabSettings;

/* All-or-nothing edit. A stricter line limit also limits combined output.
 * Any trial preview must use a disposable copy of these settings. */
bool lab_settings_edit(LabSettings *s, uint32_t route, int32_t level, int32_t cap);

/* Explicit factory setup only, after lab_fixture(). Never call on a bad load. */
bool lab_persist_init(LabJournal *j, LabModel *m, LabRetained *r,
                      LabSettings *s, uint32_t *generation);

/* Restore only the two confirmation records within m. Image identity, platform
 * and live DSP state remain the caller's responsibility. On failure leave all
 * outputs untouched and require rescue. Clear audio permission at every reset. */
bool lab_persist_load(const LabJournal *j, LabModel *m, LabRetained *r,
                      LabSettings *s, uint32_t *generation);

/* Single supervisor writer. Pass the last loaded generation. Store the armed
 * start BEFORE handoff, and the final success BEFORE allowing normal operation.
 * steps < LAB_SAVE_ALL injects power loss. A missing acknowledgment may leave a
 * valid commit. Always reload after failure, never retry from stale RAM. */
bool lab_persist_save(LabJournal *j, const LabModel *m, const LabRetained *r,
                      const LabSettings *s, uint32_t *generation, uint32_t steps);
#endif
