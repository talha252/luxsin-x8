#ifndef X8_RAM_PROBE_H
#define X8_RAM_PROBE_H

#include "persist.h"

/* Independent, display-only lab image. These are invented identity and time
 * values. RAM is a disposable buffer. No external binary is ever executed. */
enum {
    RAM_PROBE_ID = 0x52414d31u, RAM_PROBE_DSP = 1, RAM_PROBE_SIZE = 64,
    RAM_INTERVAL_MS = 1000, RAM_PASS_MS = 3000
};

typedef enum {
    RAM_OFF, RAM_RUNNING, RAM_PASSED, RAM_DENIED, RAM_PROOF_LOST,
    RAM_TIMEOUT, RAM_POWER_LOSS
} RamStatus;

typedef struct {
    LabImage image;
    uint32_t capacity;
    X8AudioProof audio;
} RamEvidence;

typedef struct {
    RamStatus status;
    uint32_t epoch, generation, start, last;
} RamProbe;

/* Caller serializes events, keeps the audio guard blocked, and supplies a
 * fresh external observation per tick. No reference here can write the journal. */
RamStatus ram_probe(RamProbe *r, bool launch, const RamEvidence *e,
                    const LabModel *m, const LabBoot *b, const LabJournal *j,
                    const X8AudioGuard *guard, uint32_t generation, uint32_t now);
bool ram_active(const RamProbe *r);
void ram_stop(RamProbe *r, bool power_loss);

#endif
