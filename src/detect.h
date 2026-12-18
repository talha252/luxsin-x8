#ifndef X8_LAB_DETECT_H
#define X8_LAB_DETECT_H

#include <stdint.h>

/* A software class never establishes board identity or permission to play. */
enum {
    X8_CLASS_UNKNOWN = -1,
    X8_DETECT_SAMPLES = 10,
    X8_DETECT_THRESHOLD = 100,
    /* Synthetic policy below. These values need bench characterization. */
    X8_DETECT_MARGIN = 2,
    X8_DETECT_ATTEMPTS = 12,
    X8_DETECT_STALL_MS = 250,
    X8_DETECT_TOTAL_MS = 1500
};

typedef enum {
    X8_DETECT_IDLE, X8_DETECT_COLLECTING, X8_DETECT_COMPLETE,
    X8_DETECT_AMBIGUOUS, X8_DETECT_TIMEOUT, X8_DETECT_STALLED,
    X8_DETECT_EXHAUSTED, X8_DETECT_INVALID
} X8DetectState;
typedef enum {
    X8_DETECT_WAIT, X8_DETECT_SAMPLE, X8_DETECT_ERROR
} X8DetectEvent;
typedef struct {
    X8DetectState state;
    uint32_t start_ms, last_ms, success_ms;
    uint32_t attempts, count, sum, low, high;
} X8Detector;

/* Single owner. Discard any queued responses from a previous session before
 * beginning a new session. Report each completed conversion exactly once.
 * Poll with WAIT on a periodic tick even when a conversion never returns. */
void x8_detect_begin(X8Detector *d, uint32_t now_ms);
X8DetectState x8_detect_poll(X8Detector *d, uint32_t now_ms,
                             X8DetectEvent event, uint32_t sample);
/* The stock classifier is diagnostic only. Both getters return -1 if unknown. */
int x8_detect_stock_class(const X8Detector *d);
int x8_detect_class(const X8Detector *d);

#endif
