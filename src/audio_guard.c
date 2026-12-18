#include "audio_guard.h"

/* Abstract test range. No mapping to a DAC register or acoustic output. */
enum { FLOOR_TENTHS = -1200 };

static bool valid(const X8AudioGuard *g, X8AudioTarget t)
{
    if ((unsigned)t.route >= X8_ROUTE_COUNT ||
        (t.path != X8_PCM_EQ && t.path != X8_DIRECT)) return false;
    int32_t cap = g->ceiling[t.route];
    return cap < 0 && t.level_tenths_db >= FLOOR_TENTHS &&
           t.level_tenths_db <= cap;
}

void x8_audio_fault(X8AudioGuard *g)
{
    if (g) g->state = X8_BLOCKED;
}

void x8_audio_mute(X8AudioGuard *g)
{
    if (g && g->state != X8_BLOCKED) g->state = X8_MUTED;
}

bool x8_audio_boot(X8AudioGuard *g, X8AudioBoot boot,
                   const int32_t ceiling[X8_ROUTE_COUNT])
{
    x8_audio_fault(g);
    if (!g || !ceiling || boot != X8_AUDIO_CONFIRMED) return false;
    for (unsigned i = 0; i < X8_ROUTE_COUNT; ++i) {
        if (ceiling[i] < FLOOR_TENTHS || ceiling[i] >= 0) return false;
        g->ceiling[i] = ceiling[i];
    }
    /* Combined output must respect both individual line ceilings. */
    if (ceiling[X8_LINE_BOTH] > ceiling[X8_LINE_RCA] ||
        ceiling[X8_LINE_BOTH] > ceiling[X8_LINE_XLR]) return false;
    g->since_ms = 0;
    g->state = X8_MUTED;
    return true;
}

static bool matches(const X8AudioGuard *g, X8AudioTarget t)
{
    return valid(g,t) && t.route == g->target.route && t.path == g->target.path &&
           t.level_tenths_db == g->target.level_tenths_db;
}

void x8_audio_tick(X8AudioGuard *g, uint32_t now)
{
    if (!g) return;
    if (g->state == X8_BLOCKED) return;
    uint32_t elapsed = now - g->since_ms;
    switch (g->state) {
    case X8_WAIT_MUTE: case X8_WAIT_ROUTE:
        if (elapsed >= X8_ACK_MS) x8_audio_fault(g);
        break;
    case X8_READY:
        if (elapsed >= X8_READY_MS) x8_audio_mute(g);
        break;
    case X8_PERMITTED:
        if (elapsed >= X8_WATCH_MS) x8_audio_fault(g);
        break;
    case X8_BLOCKED: case X8_MUTED: break;
    default: x8_audio_fault(g);
    }
}

static uint32_t next_stage(X8AudioGuard *g, X8AudioState state, uint32_t now)
{
    if (g->ticket == UINT32_MAX) {
        x8_audio_fault(g);
        return 0;
    }
    g->since_ms = now;
    g->state = state;
    return ++g->ticket;
}

uint32_t x8_audio_request(X8AudioGuard *g, X8AudioTarget target, uint32_t now)
{
    x8_audio_tick(g,now);
    if (!g || g->state == X8_BLOCKED) return 0;
    x8_audio_mute(g);
    if (!valid(g,target)) return 0;
    if (g->ticket > UINT32_MAX - 3u) {
        x8_audio_fault(g);
        return 0;
    }
    g->target = target;
    return next_stage(g,X8_WAIT_MUTE,now);
}

static bool accept(X8AudioGuard *g, X8AudioState state, uint32_t ticket,
                   X8AudioProof proof, uint32_t now)
{
    x8_audio_tick(g,now);
    if (!g || g->state == X8_BLOCKED) return false;
    /* A negative observation dominates even a stale completion. */
    if (!proof.clock_locked || !proof.output_inhibited || !proof.dac_muted) {
        x8_audio_fault(g);
        return false;
    }
    return g->state == state && ticket && ticket == g->ticket;
}

uint32_t x8_audio_mute_ack(X8AudioGuard *g, uint32_t request,
                           X8AudioProof proof, uint32_t now)
{
    if (!accept(g,X8_WAIT_MUTE,request,proof,now)) return 0;
    return next_stage(g,X8_WAIT_ROUTE,now);
}

uint32_t x8_audio_route_ack(X8AudioGuard *g, uint32_t change, X8AudioTarget observed,
                            X8AudioProof proof, uint32_t now)
{
    if (!accept(g,X8_WAIT_ROUTE,change,proof,now)) return 0;
    if (!matches(g,observed)) {
        x8_audio_fault(g);
        return 0;
    }
    return next_stage(g,X8_READY,now);
}

bool x8_audio_unmute(X8AudioGuard *g, uint32_t user_ticket, X8AudioTarget observed,
                     X8AudioProof proof, uint32_t now)
{
    if (!accept(g,X8_READY,user_ticket,proof,now)) return false;
    if (!matches(g,observed)) {
        x8_audio_fault(g);
        return false;
    }
    g->since_ms = now;
    g->state = X8_PERMITTED;
    return true;
}

bool x8_audio_monitor(X8AudioGuard *g, uint32_t session, X8AudioTarget observed, bool clock_locked,
                      bool protection_healthy, uint32_t now)
{
    x8_audio_tick(g,now);
    if (!g) return false;
    if (!clock_locked || !protection_healthy) {
        x8_audio_fault(g);
        return false;
    }
    if (g->state != X8_PERMITTED || !session || session != g->ticket) return false;
    if (!matches(g,observed)) {
        x8_audio_fault(g);
        return false;
    }
    g->since_ms = now;
    return true;
}

bool x8_audio_permitted(const X8AudioGuard *g)
{
    return g && g->state == X8_PERMITTED && g->ticket && valid(g,g->target);
}
