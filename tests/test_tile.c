#include "panel.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

enum {
    PIXELS = X8_WIDTH * X8_HEIGHT,
    SENTINEL = 0xa5a5,
    GUARD = 11,
    SPACE = 65535 + X8_WIDTH
};
static uint16_t frame[PIXELS], stitched[PIXELS], buffer[SPACE + 2 * GUARD];

/* Word-wise FNV recurrence, recorded from the Build 002 full-frame renderer
 * before tiling. The expected value is independent of host byte order. */
static uint32_t frame_hash(void)
{
    uint32_t acc = UINT32_C(2166136261);
    for (size_t i = 0; i < PIXELS; ++i)
        acc = (acc ^ frame[i]) * UINT32_C(16777619);
    return acc;
}

static void one_tile(uint32_t x, uint32_t y, uint32_t w, uint32_t h,
                     uint32_t pitch, uint32_t seconds)
{
    const uint32_t used = (h - 1) * pitch + w;
    assert(used <= SPACE);
    uint16_t *tile = buffer + GUARD;
    memset(buffer, 0xa5, (used + 2 * GUARD) * sizeof *tile);
    assert(x8_render_tile(tile, used, pitch, x, y, w, h, seconds) == 0);
    for (uint32_t j = 0; j < h; ++j) {
        const uint32_t off = (y + j) * X8_WIDTH + x;
        assert(memcmp(tile + j * pitch, frame + off, w * sizeof *tile) == 0);
        memcpy(stitched + off, tile + j * pitch, w * sizeof *tile);
        if (j + 1 < h)
            for (uint32_t i = w; i < pitch; ++i)
                assert(tile[j * pitch + i] == SENTINEL);
    }
    for (size_t i = 0; i < GUARD; ++i) {
        assert(buffer[i] == SENTINEL);
        assert(tile[used + i] == SENTINEL);
    }
}

static void mosaic(uint32_t seconds, uint32_t width, uint32_t height, uint32_t pad)
{
    memset(stitched, 0xa5, sizeof stitched);
    for (uint32_t y = 0; y < X8_HEIGHT; y += height)
        for (uint32_t x = 0; x < X8_WIDTH; x += width) {
            uint32_t w = width < X8_WIDTH - x ? width : X8_WIDTH - x;
            uint32_t h = height < X8_HEIGHT - y ? height : X8_HEIGHT - y;
            one_tile(x, y, w, h, width + pad, seconds);
        }
    assert(memcmp(stitched, frame, sizeof frame) == 0);
}

static void invalid_tiles(void)
{
    const uint32_t bad[][6] = {
        /* capacity, pitch, x, y, width, height */
        {0,1,0,0,1,1}, {1,0,0,0,1,1}, {1,1,0,0,0,1}, {1,1,0,0,1,0},
        {100,4,1,2,5,2}, {100,65536,0,0,1,1}, {100,UINT32_MAX,0,0,1,1},
        {100,1,960,0,1,1}, {100,1,0,480,1,1}, {100,5,956,0,5,1},
        {100,1,0,479,1,2}, {100,8,UINT32_MAX,10,3,1},
        {100,8,1,UINT32_MAX,4,3}, {100,8,1,1,UINT32_MAX,1},
        {100,8,1,1,4,UINT32_MAX}, {20,9,8,9,3,3},
        {65535,65535,959,478,1,2}, {PIXELS-1,960,0,0,960,480},
        {UINT32_MAX,65535,2,3,1,UINT32_MAX}
    };
    memset(frame, 0xa5, sizeof frame);
    assert(x8_render_tile(NULL, 1, 1, 0, 0, 1, 1, 0) == -1);
    for (size_t n = 0; n < sizeof bad / sizeof bad[0]; ++n) {
        const uint32_t *b = bad[n];
        assert(x8_render_tile(frame, b[0], b[1], b[2], b[3], b[4], b[5], 0) == -1);
    }
    for (size_t i = 0; i < PIXELS; ++i) assert(frame[i] == SENTINEL);
}

int main(void)
{
    static const uint32_t vectors[][2] = {
        {0,0x9a80011d}, {59,0x8341bdd5}, {60,0x890a1d6d},
        {3599,0xb9890825}, {3600,0xc7266e6d}, {45296,0xa33dafb1},
        {359999,0x0ae45fd5}, {360000,0x9a80011d}, {UINT32_MAX,0x1e89632d}
    };
    invalid_tiles();
    for (size_t n = 0; n < sizeof vectors / sizeof vectors[0]; ++n) {
        uint32_t t = vectors[n][0];
        assert(x8_render(frame, X8_WIDTH, X8_HEIGHT, t) == 0);
        assert(frame_hash() == vectors[n][1]);
        mosaic(t, 71, 37, 7);
        mosaic(t, X8_WIDTH, 1, 0);
        one_tile(959, 479, 1, 1, 65535, t);
        one_tile(109, 182, 88, 2, 65535, t);
        one_tile(335, 219, 1, 1, 1, t);
    }
    puts("PASS  Build 002 golden frames, padded tiles, scanlines, exact capacity and rejection guards");
    return 0;
}
