#include "uptime.h"

int x8_tick(X8Timer *timer, uint32_t now_ms, uint16_t *pixels,
            uint32_t stride, uint32_t rows)
{
    if (!timer || !pixels || stride < X8_WIDTH || stride > 65535u || rows < X8_HEIGHT)
        return -1;
    uint32_t delta = timer->started ? now_ms - timer->last_ms : 0;
    uint32_t fraction = timer->remainder_ms + delta % 1000u;
    uint32_t elapsed = delta / 1000u + fraction / 1000u;
    timer->last_ms = now_ms;
    timer->remainder_ms = (uint16_t)(fraction % 1000u);
    if (timer->started && elapsed == 0) return 0;
    timer->seconds = (timer->seconds + elapsed) % 360000u;
    timer->started = 1;
    return x8_render(pixels,stride,rows,timer->seconds) == 0 ? 1 : -1;
}
