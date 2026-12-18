#include "detect.h"

_Static_assert(X8_DETECT_SAMPLES <= UINT32_MAX / UINT16_MAX,
               "A full set of unsigned samples must fit in the accumulator");

void x8_detect_begin(X8Detector *d, uint32_t now_ms)
{
    if (!d) return;
    d->start_ms = d->last_ms = d->success_ms = now_ms;
    d->attempts = d->count = d->sum = d->high = 0;
    d->low = UINT16_MAX;
    d->state = X8_DETECT_COLLECTING;
}

X8DetectState x8_detect_poll(X8Detector *d, uint32_t now_ms,
                             X8DetectEvent event, uint32_t sample)
{
    if (!d) return X8_DETECT_INVALID;
    if (d->state != X8_DETECT_COLLECTING) return d->state;
    /* Use elapsed times for normal tick rollover. Reject a backwards clock. */
    if (now_ms - d->last_ms > UINT32_MAX / 2u)
        return d->state = X8_DETECT_INVALID;
    d->last_ms = now_ms;
    if (now_ms - d->start_ms >= X8_DETECT_TOTAL_MS)
        return d->state = X8_DETECT_TIMEOUT;
    if (now_ms - d->success_ms >= X8_DETECT_STALL_MS)
        return d->state = X8_DETECT_STALLED;
    if (event == X8_DETECT_WAIT) return d->state;
    if (event != X8_DETECT_SAMPLE && event != X8_DETECT_ERROR)
        return d->state = X8_DETECT_INVALID;
    ++d->attempts;
    if (event == X8_DETECT_SAMPLE) {
        if (sample > UINT16_MAX) return d->state = X8_DETECT_INVALID;
        d->success_ms = now_ms;
        d->sum += sample;
        if (sample < d->low) d->low = sample;
        if (sample > d->high) d->high = sample;
        if (++d->count == X8_DETECT_SAMPLES) {
            int clear = d->high < X8_DETECT_THRESHOLD - X8_DETECT_MARGIN ||
                        d->low >= X8_DETECT_THRESHOLD + X8_DETECT_MARGIN;
            return d->state = clear ? X8_DETECT_COMPLETE : X8_DETECT_AMBIGUOUS;
        }
    }
    /* Stop as soon as the remaining allowance cannot complete the set. */
    if (X8_DETECT_ATTEMPTS - d->attempts < X8_DETECT_SAMPLES - d->count)
        d->state = X8_DETECT_EXHAUSTED;
    return d->state;
}

int x8_detect_stock_class(const X8Detector *d)
{
    if (!d || d->count != X8_DETECT_SAMPLES ||
        (d->state != X8_DETECT_COMPLETE && d->state != X8_DETECT_AMBIGUOUS))
        return X8_CLASS_UNKNOWN;
    /* For unsigned data, integer mean >= 100 iff the sum is at least 1000. */
    return d->sum >= X8_DETECT_SAMPLES * X8_DETECT_THRESHOLD;
}

int x8_detect_class(const X8Detector *d)
{
    if (!d || d->state != X8_DETECT_COMPLETE) return X8_CLASS_UNKNOWN;
    return x8_detect_stock_class(d);
}
