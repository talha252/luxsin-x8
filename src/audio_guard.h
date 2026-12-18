#ifndef X8_AUDIO_GUARD_H
#define X8_AUDIO_GUARD_H

#include <stdbool.h>
#include <stdint.h>

/* Logical policy only. None of these functions operate hardware. */
typedef enum {
    X8_AUDIO_UNKNOWN, X8_AUDIO_TRIAL, X8_AUDIO_RESCUE, X8_AUDIO_CONFIRMED
} X8AudioBoot;

typedef enum {
    X8_HP_635, X8_HP_44, X8_HP_XLR4, X8_LINE_RCA, X8_LINE_XLR, X8_LINE_BOTH,
    X8_ROUTE_COUNT
} X8AudioRoute;

typedef enum { X8_PATH_UNKNOWN, X8_PCM_EQ, X8_DIRECT } X8AudioPath;
typedef enum {
    X8_BLOCKED, X8_MUTED, X8_WAIT_MUTE, X8_WAIT_ROUTE, X8_READY, X8_PERMITTED
} X8AudioState;

/* Synthetic deadlines for the test clock. No board timing assumptions. */
enum { X8_ACK_MS = 250, X8_READY_MS = 5000, X8_WATCH_MS = 250 };

typedef struct {
    X8AudioRoute route;
    X8AudioPath path;
    int32_t level_tenths_db;
} X8AudioTarget;

typedef struct {
    bool clock_locked, output_inhibited, dac_muted;
} X8AudioProof;

typedef struct {
    X8AudioState state;
    uint32_t ticket, since_ms;
    int32_t ceiling[X8_ROUTE_COUNT];
    X8AudioTarget target;
} X8AudioGuard;

/* Serialize all events. Initialize ticket to zero only once, retaining the
 * same instance through warm boots. Drain old queues before cold replacement. */
bool x8_audio_boot(X8AudioGuard *g, X8AudioBoot boot,
                   const int32_t ceiling[X8_ROUTE_COUNT]);
void x8_audio_fault(X8AudioGuard *g);
void x8_audio_mute(X8AudioGuard *g);

/* Nonzero receipts authorize exactly the next stage. The request by itself
 * never permits switching. Report live hardware faults even on stale events. */
uint32_t x8_audio_request(X8AudioGuard *g, X8AudioTarget target, uint32_t now);
uint32_t x8_audio_mute_ack(X8AudioGuard *g, uint32_t request,
                           X8AudioProof proof, uint32_t now);
uint32_t x8_audio_route_ack(X8AudioGuard *g, uint32_t change, X8AudioTarget observed,
                            X8AudioProof proof, uint32_t now);
bool x8_audio_unmute(X8AudioGuard *g, uint32_t user_ticket, X8AudioTarget observed,
                     X8AudioProof proof, uint32_t now);

/* Advance deadlines even with no replies. Live monitoring during playback
 * renews the lease only on fresh feedback. permitted() is a cached result. */
void x8_audio_tick(X8AudioGuard *g, uint32_t now);
bool x8_audio_monitor(X8AudioGuard *g, uint32_t session, X8AudioTarget observed, bool clock_locked,
                      bool protection_healthy, uint32_t now);
bool x8_audio_permitted(const X8AudioGuard *g);

#endif
