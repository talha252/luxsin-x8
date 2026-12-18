#include "panel.h"

/* Logical landscape coordinates only. Panel rotation, pixel order, power and
 * bus setup belong to a future board-specific adapter. */
typedef struct {
    uint16_t *pixels;
    uint32_t pitch;
    uint32_t left, top, right, bottom;
} Canvas;

enum { INK=0x0883, RULE=0x21a7, DIM=0x94d5, TEXT=0xf7bd, AMBER=0xfcc6 };

static void rect(const Canvas *c, unsigned x, unsigned y, unsigned w, unsigned h, uint16_t color)
{
    /* Intersect the fixed artwork with the half-open crop before forming a
     * pointer. The tile never needs storage for pixels before its origin. */
    unsigned end_x = x + w, end_y = y + h;
    if (x < c->left) x = c->left;
    if (y < c->top) y = c->top;
    if (end_x > c->right) end_x = c->right;
    if (end_y > c->bottom) end_y = c->bottom;
    if (x >= end_x || y >= end_y) return;
    for (unsigned row = y; row < end_y; ++row) {
        uint32_t offset = (row - c->top) * c->pitch + (x - c->left);
        uint16_t *line = c->pixels + offset;
        for (unsigned i = 0; i < end_x - x; ++i) line[i] = color;
    }
}

/* Small 5 by 7 labels. Each row uses five bits, leftmost pixel first. */
static const struct { char letter; uint8_t bits[7]; } font[] = {
    {'0',{14,17,19,21,25,17,14}}, {'1',{4,12,4,4,4,4,14}},
    {'2',{14,17,1,2,4,8,31}}, {'8',{14,17,17,14,17,17,14}},
    {'A',{14,17,17,31,17,17,17}},
    {'B',{30,17,17,30,17,17,30}}, {'D',{30,17,17,17,17,17,30}},
    {'E',{31,16,16,30,16,16,31}}, {'I',{14,4,4,4,4,4,14}},
    {'L',{16,16,16,16,16,16,31}}, {'M',{17,27,21,21,17,17,17}},
    {'P',{30,17,17,30,16,16,16}}, {'S',{15,16,16,14,1,1,30}},
    {'T',{31,4,4,4,4,4,4}}, {'U',{17,17,17,17,17,17,14}},
    {'X',{17,17,10,4,10,17,17}}, {'Y',{17,17,10,4,4,4,4}}
};

static void label(const Canvas *c, unsigned x, unsigned y, const char *s,
                  unsigned scale, unsigned spacing, uint16_t color)
{
    for (; *s; ++s, x += 5 * scale + spacing)
        for (unsigned k = 0; k < sizeof font / sizeof font[0]; ++k) {
            if (font[k].letter != *s)
                continue;
            for (unsigned j = 0; j < 7; ++j)
                for (unsigned i = 0; i < 5; ++i)
                    if (font[k].bits[j] & (16u >> i))
                        rect(c, x+i*scale, y+j*scale, scale, scale, color);
            break;
        }
}

/* Seven beveled segments in an 88 x 158 cell. */
static void digit(const Canvas *c, unsigned x, unsigned d)
{
    static const uint8_t masks[] = {63,6,91,79,102,109,125,7,127,111};
    static const uint8_t segments[][3] = {
        {9,0,1},{70,9,0},{70,79,0},{9,140,1},{0,79,0},{0,9,0},{9,70,1}
    };
    for (unsigned k=0; k<7; ++k) {
        if (!(masks[d] & (1u<<k))) continue;
        unsigned left=x+segments[k][0], top=182+segments[k][1];
        for (unsigned i=0; i<18; ++i) {
            unsigned inset = i<9 ? 10-i : i-7;
            if (segments[k][2])
                rect(c, left+inset, top+i, 70-2*inset, 1, TEXT);
            else
                rect(c, left+i, top+inset, 1, 70-2*inset, TEXT);
        }
    }
}

static void pair(const Canvas *c, unsigned x, unsigned value)
{
    digit(c, x, value / 10u);
    digit(c, x+106, value % 10u);
}

int x8_render(uint16_t *frame, uint32_t stride, uint32_t rows, uint32_t seconds)
{
    if (rows < X8_HEIGHT || stride > 65535u) return -1;
    return x8_render_tile(frame, stride * X8_HEIGHT, stride, 0, 0, X8_WIDTH, X8_HEIGHT, seconds);
}

int x8_render_tile(uint16_t *tile, uint32_t capacity_pixels, uint32_t stride_pixels,
                   uint32_t x, uint32_t y, uint32_t width, uint32_t height,
                   uint32_t seconds)
{
    if (!tile || !width || !height || x >= X8_WIDTH || y >= X8_HEIGHT ||
        width > X8_WIDTH - x || height > X8_HEIGHT - y ||
        stride_pixels < width || stride_pixels > 65535u) return -1;
    /* With these limits the last pixel count is at most 479 * 65535 + 960.
     * This check uses only uint32_t arithmetic even on a 32-bit target. */
    const uint32_t required = (height - 1u) * stride_pixels + width;
    if (required > capacity_pixels) return -1;
#if SIZE_MAX < UINT32_MAX
    if (required > SIZE_MAX / sizeof *tile) return -1;
#endif
    const Canvas crop = {tile, stride_pixels, x, y, x + width, y + height};
    const Canvas *c = &crop;
    rect(c,0,0,X8_WIDTH,X8_HEIGHT,INK);
    for (unsigned i=0; i<3; ++i)
        rect(c,54+12*i,44-6*i,7,16+6*i,AMBER);
    label(c,106,36,"X8",3,4,TEXT);
    rect(c,169,33,2,27,RULE);
    label(c,199,40,"DISPLAY TEST",2,5,DIM);
    label(c,767,40,"BUILD 002",2,6,TEXT);
    rect(c,54,89,852,2,RULE);
    label(c,424,129,"UPTIME",2,10,AMBER);
    pair(c,109,(seconds/3600u)%100u);
    pair(c,383,(seconds/60u)%60u);
    pair(c,657,seconds%60u);
    for (unsigned i=0; i<2; ++i) {
        rect(c,335+274*i,219,16,16,AMBER);
        rect(c,335+274*i,287,16,16,AMBER);
    }
    for (unsigned i=0; i<60; ++i) {
        unsigned h = i%5u ? 14 : 28;
        rect(c,64+i*14,437-h,6,h,i<=seconds%60u ? AMBER : RULE);
    }
    return 0;
}
