#include "display_port.h"

_Static_assert(X8_WIDTH % DISPLAY_ROWS == 0 && X8_HEIGHT % DISPLAY_ROWS == 0,
               "rotated dimensions must contain whole bands");

static DisplayStatus validate(DisplayJob *j, uint32_t available, const DisplayWitness *w)
{
    /* pitch is bounded by 65535, height by 960. Require full padded rows. */
    uint32_t size = j->layout.pitch * j->height;
    if (!j->buffer || j->capacity < size || available < size)
        return DISPLAY_CAPACITY;
    if (!w || !w->boot || !ram_active(w->ram)) return DISPLAY_PROOF;
    if (w->ram != j->session || w->ram->start != j->launch ||
        w->boot->epoch != j->epoch || w->ram->epoch != j->epoch ||
        w->generation != j->generation || w->ram->generation != j->generation)
        return DISPLAY_STALE;

    RamStatus state = ram_probe(w->ram, false, w->proof, w->model, w->boot,
                                w->journal, w->guard, w->generation, w->now);
    if (state == RAM_TIMEOUT) return DISPLAY_TIMEOUT;
    if (state != RAM_RUNNING && state != RAM_PASSED) return DISPLAY_PROOF;
    /* A sequence of individually timely ticks can still miss a frame deadline. */
    if (w->now - j->started > RAM_INTERVAL_MS) return DISPLAY_TIMEOUT;
    return DISPLAY_STAGING;
}

DisplayStatus display_begin(DisplayJob *j, DisplayLayout layout,
                            uint8_t *buffer, uint32_t capacity_bytes,
                            uint32_t seconds, const DisplayWitness *w)
{
    if (!j) return DISPLAY_LAYOUT;
    j->rows = 0;
    j->status = DISPLAY_LAYOUT;
    j->buffer = buffer;
    j->capacity = capacity_bytes;
    j->layout = layout;
    switch (layout.degrees) {
    case 0: case 180: j->width = X8_WIDTH; j->height = X8_HEIGHT; break;
    case 90: case 270: j->width = X8_HEIGHT; j->height = X8_WIDTH; break;
    default: return j->status;
    }
    if (layout.format > BGR565_BE || layout.pitch < j->width * 2u ||
        layout.pitch > 65535u) return j->status;
    if (!w || !ram_active(w->ram)) return j->status = DISPLAY_PROOF;
    j->seconds = seconds;
    j->session = w->ram;
    j->launch = w->ram->start;
    j->epoch = w->ram->epoch;
    j->generation = w->ram->generation;
    j->started = w->now;
    return j->status = validate(j, capacity_bytes, w);
}

static uint32_t source_index(uint32_t degrees, uint32_t x, uint32_t y)
{
    switch (degrees) {
    case 0: return y * X8_WIDTH + x;
    case 90: return (X8_HEIGHT - 1u - x) * DISPLAY_ROWS + y;
    case 180: return (DISPLAY_ROWS - y) * X8_WIDTH - 1u - x;
    default: return x * DISPLAY_ROWS + DISPLAY_ROWS - 1u - y; /* 270 */
    }
}

DisplayStatus display_step(DisplayJob *j, uint16_t *scratch,
                           uint32_t scratch_pixels, uint32_t available_bytes,
                           const DisplayWitness *w)
{
    if (!j) return DISPLAY_LAYOUT;
    if (j->status != DISPLAY_STAGING) return j->status;
    j->status = validate(j, available_bytes, w);
    if (j->status != DISPLAY_STAGING) return j->status;
    /* The last band has no publication privilege. Commit on a fresh tick. */
    if (j->rows == j->height) return j->status = DISPLAY_READY;

    uint32_t angle = j->layout.degrees;
    bool portrait = angle == 90 || angle == 270;
    uint32_t offset = angle < 180 ? j->rows : j->height - j->rows - DISPLAY_ROWS;
    uint32_t width = portrait ? DISPLAY_ROWS : X8_WIDTH;
    uint32_t height = portrait ? X8_HEIGHT : DISPLAY_ROWS;
    if (!scratch || scratch_pixels < width * height)
        return j->status = DISPLAY_CAPACITY;
    if (x8_render_tile(scratch, scratch_pixels, width, portrait ? offset : 0,
                       portrait ? 0 : offset, width, height, j->seconds))
        return j->status = DISPLAY_RENDER;

    uint32_t low = j->layout.format & 1u;
    for (uint32_t y = 0; y < DISPLAY_ROWS; y++) {
        uint8_t *dst = j->buffer + (j->rows + y) * j->layout.pitch;
        for (uint32_t x = 0; x < j->width; x++) {
            uint16_t p = scratch[source_index(angle, x, y)];
            if (j->layout.format >= BGR565_LE)
                p = (uint16_t)(((p & 31u) << 11) | (p & 0x7e0u) | (p >> 11));
            dst[2*x + low] = (uint8_t)p;
            dst[2*x + 1u - low] = (uint8_t)(p >> 8);
        }
    }
    j->rows += DISPLAY_ROWS;
    return j->status;
}

const uint8_t *display_frame(const DisplayJob *j)
{
    return j && j->status == DISPLAY_READY ? j->buffer : 0;
}

void display_discard(DisplayJob *j)
{
    if (!j) return;
    /* Revoke the borrow even after a frame was published. The caller owns
     * the backing RAM. No claim of secure erasure is made. */
    j->status = DISPLAY_IDLE;
    j->rows = j->width = j->height = j->layout.pitch = 0;
    j->session = 0;
    j->buffer = 0;
    j->capacity = 0;
}
