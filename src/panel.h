#ifndef X8_LAB_PANEL_H
#define X8_LAB_PANEL_H

#include <stdint.h>

enum { X8_WIDTH = 960, X8_HEIGHT = 480 };

/* Caller owns at least rows * stride RGB565 pixels. Stride is in pixels.
 * Seconds are supplied by a monotonic clock. Display rolls over at 100 hours.
 * Returns zero on success, -1 for an invalid canvas. No hardware I/O. */
int x8_render(uint16_t *frame, uint32_t stride, uint32_t rows, uint32_t seconds);

/* Render a nonempty crop of the same 960 x 480 logical image. tile[0] is
 * pixel (x,y). Use one timestamp for all tiles of a frame. Capacity and
 * stride count uint16_t pixels. The caller supplies an aligned buffer with
 * capacity_pixels accessible elements. Row padding is left alone. Required
 * capacity is (height - 1) * stride_pixels + width, stride <= 65535.
 * Returns zero on success or -1 before any write on invalid arguments. */
int x8_render_tile(uint16_t *tile, uint32_t capacity_pixels, uint32_t stride_pixels,
                   uint32_t x, uint32_t y, uint32_t width, uint32_t height,
                   uint32_t seconds);

#endif
