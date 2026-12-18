#ifndef X8_LAB_PANEL_H
#define X8_LAB_PANEL_H

#include <stdint.h>

enum { X8_WIDTH = 960, X8_HEIGHT = 480 };

/* Caller owns at least rows * stride RGB565 pixels. Stride is in pixels.
 * Seconds are supplied by a monotonic clock. Display rolls over at 100 hours.
 * Returns zero on success, -1 for an invalid canvas. No hardware I/O. */
int x8_render(uint16_t *frame, uint32_t stride, uint32_t rows, uint32_t seconds);

#endif
