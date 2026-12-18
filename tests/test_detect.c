#include "detect.h"

#define CHECK(c) do { if (!(c)) return __LINE__; } while (0)

int detect_selftest(void)
{
    X8Detector d;
    d.state = X8_DETECT_IDLE;
    CHECK(x8_detect_poll(0, 0, X8_DETECT_WAIT, 0) == X8_DETECT_INVALID);
    CHECK(x8_detect_class(0) == -1 && x8_detect_stock_class(0) == -1);
    CHECK(x8_detect_poll(&d, 0, X8_DETECT_SAMPLE, 45) == X8_DETECT_IDLE);
    CHECK(x8_detect_class(&d) == -1);

    /* Exercise both sides of the threshold including the full guard band. */
    for (uint32_t value = 0; value <= 130; ++value) {
        x8_detect_begin(&d, 0);
        for (unsigned i = 1; i <= 10; ++i) {
            CHECK(x8_detect_class(&d) == -1 && x8_detect_stock_class(&d) == -1);
            x8_detect_poll(&d, i * 50, X8_DETECT_SAMPLE, value);
        }
        CHECK(x8_detect_stock_class(&d) == (value >= 100));
        CHECK(x8_detect_class(&d) == (value <= 97 ? 0 : value >= 102 ? 1 : -1));
        CHECK(x8_detect_poll(&d, 2500, X8_DETECT_ERROR, 0) ==
              (value >= 98 && value <= 101 ? X8_DETECT_AMBIGUOUS : X8_DETECT_COMPLETE));
    }
    /* Sums 999 and 1000 produce different stock classes. Both sets cross
     * the threshold, so both are rejected even with no near-edge sample. */
    for (unsigned i = 0; i < 2; ++i) {
        x8_detect_begin(&d, 0);
        for (unsigned k = 1; k <= 9; ++k)
            x8_detect_poll(&d, k, X8_DETECT_SAMPLE, 90);
        CHECK(x8_detect_poll(&d, 10, X8_DETECT_SAMPLE, 189+i) == X8_DETECT_AMBIGUOUS);
        CHECK(x8_detect_stock_class(&d) == (int)i && x8_detect_class(&d) == -1);
    }
    const uint32_t start = UINT32_MAX - 60u;
    x8_detect_begin(&d, start);
    CHECK(x8_detect_poll(&d, start+10, X8_DETECT_ERROR, 0) == X8_DETECT_COLLECTING);
    CHECK(x8_detect_poll(&d, start+20, X8_DETECT_ERROR, 0) == X8_DETECT_COLLECTING);
    for (unsigned i = 1; i <= 10; ++i)
        x8_detect_poll(&d, start+i*100, X8_DETECT_SAMPLE, UINT16_MAX);
    CHECK(d.attempts == 12 && d.count == 10 && d.sum == 655350u);
    CHECK(x8_detect_class(&d) == 1);
    x8_detect_begin(&d, start);
    for (unsigned i = 1; i <= 3; ++i)
        x8_detect_poll(&d, start+i, X8_DETECT_ERROR, 0);
    CHECK(d.state == X8_DETECT_EXHAUSTED && d.count == 0);
    CHECK(x8_detect_poll(&d, start+4, X8_DETECT_SAMPLE, 0) == X8_DETECT_EXHAUSTED);
    CHECK(x8_detect_class(&d) == -1 && x8_detect_stock_class(&d) == -1);

    x8_detect_begin(&d, start);
    CHECK(x8_detect_poll(&d, start+249, X8_DETECT_WAIT, 0) == X8_DETECT_COLLECTING);
    CHECK(d.attempts == 0);
    CHECK(x8_detect_poll(&d, start+250, X8_DETECT_WAIT, 0) == X8_DETECT_STALLED);
    x8_detect_begin(&d, 0);
    x8_detect_poll(&d, 20, X8_DETECT_SAMPLE, 0);
    x8_detect_poll(&d, 200, X8_DETECT_ERROR, 0);
    CHECK(x8_detect_poll(&d, 270, X8_DETECT_SAMPLE, 0) == X8_DETECT_STALLED);
    for (unsigned n = 0; n <= 1; ++n) {
        x8_detect_begin(&d, start);
        for (unsigned i = 1; i <= 9; ++i)
            x8_detect_poll(&d, start+150*i, X8_DETECT_SAMPLE, 80);
        CHECK(x8_detect_poll(&d, start+1499+n, X8_DETECT_SAMPLE, 80) ==
              (n ? X8_DETECT_TIMEOUT : X8_DETECT_COMPLETE));
        CHECK(x8_detect_class(&d) == (n ? -1 : 0));
    }
    x8_detect_begin(&d, 120);
    CHECK(x8_detect_poll(&d, 119, X8_DETECT_WAIT, 0) == X8_DETECT_INVALID);
    x8_detect_begin(&d, 0);
    CHECK(x8_detect_poll(&d, 0, X8_DETECT_SAMPLE, 65536u) == X8_DETECT_INVALID);
    x8_detect_begin(&d, 0);
    CHECK(x8_detect_poll(&d, 1, (X8DetectEvent)99, 0) == X8_DETECT_INVALID);
    CHECK(x8_detect_class(&d) == -1);
    return 0;
}

#ifndef LAB_EMULATED
#include <stdio.h>
int main(void)
{
    int line = detect_selftest();
    if (line) {
        fprintf(stderr, "Detector test failed at line %d\n", line);
        return 1;
    }
    puts("PASS  Detector: 131 constant sets, mixed readings, retries, stalls, rollover and deadlines");
    return 0;
}
#endif
