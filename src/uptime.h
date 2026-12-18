#ifndef X8_LAB_UPTIME_H
#define X8_LAB_UPTIME_H

#include "panel.h"

typedef struct {
    uint32_t last_ms;
    uint32_t seconds;
    uint16_t remainder_ms;
    uint8_t started;
} X8Timer;

/* Start with a zeroed timer. Call from a single display worker, at least
 * once per 32-bit tick period. Return 1 for a new frame, 0 if unchanged,
 * or -1 on invalid input. The adapter controls when to present the frame. */
int x8_tick(X8Timer *timer, uint32_t now_ms, uint16_t *pixels,
            uint32_t stride, uint32_t rows);

#endif
