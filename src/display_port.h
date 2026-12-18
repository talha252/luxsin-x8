#ifndef X8_DISPLAY_PORT_H
#define X8_DISPLAY_PORT_H

#include "panel.h"
#include "ram_probe.h"

/* Portable, synchronous RAM sink. No GPIO, DMA, device addresses or bus. */
enum { DISPLAY_ROWS = 8, DISPLAY_SCRATCH = X8_WIDTH * DISPLAY_ROWS };
typedef enum {
    DISPLAY_IDLE, DISPLAY_STAGING, DISPLAY_READY, DISPLAY_LAYOUT,
    DISPLAY_PROOF, DISPLAY_TIMEOUT, DISPLAY_STALE, DISPLAY_CAPACITY,
    DISPLAY_RENDER
} DisplayStatus;
typedef enum {
    RGB565_LE, RGB565_BE, BGR565_LE, BGR565_BE
} DisplayFormat;

typedef struct {
    uint32_t degrees, format, pitch; /* clockwise, wire format, bytes per row */
} DisplayLayout;

typedef struct {
    RamProbe *ram;
    const RamEvidence *proof;
    const LabModel *model;
    const LabBoot *boot;
    const LabJournal *journal;
    const X8AudioGuard *guard;
    uint32_t generation, now;
} DisplayWitness;

/* Owned by this module between begin and completion. Zero-initialize before
 * first use. Serialize all events and supply a new witness at every step. */
typedef struct {
    DisplayStatus status;
    DisplayLayout layout;
    uint32_t width, height, rows, seconds, epoch, generation, launch, started;
    RamProbe *session;
    uint8_t *buffer;
    uint32_t capacity;
} DisplayJob;

/* The caller owns disjoint buffers for staging and scratch. Never scan out
 * from staging. A successful frame is an immutable snapshot only until the
 * next begin or discard. A borrow must end before reuse. Times are synthetic. */
DisplayStatus display_begin(DisplayJob *job, DisplayLayout layout,
                            uint8_t *buffer, uint32_t capacity_bytes,
                            uint32_t seconds, const DisplayWitness *w);
DisplayStatus display_step(DisplayJob *job, uint16_t *scratch,
                           uint32_t scratch_pixels, uint32_t available_bytes,
                           const DisplayWitness *w);
const uint8_t *display_frame(const DisplayJob *job);
void display_discard(DisplayJob *job);

#endif
