#include "supervisor.h"

static bool refused(const LabRetained *r, uint32_t id)
{
    return id && (r->refused[0]==id || r->refused[1]==id);
}

static void retire(LabRetained *r)
{
    if (r->pending==LAB_STARTING && !refused(r,r->pending_id)) {
        if (!r->refused[0]) r->refused[0]=r->pending_id;
        else if (!r->refused[1]) r->refused[1]=r->pending_id;
        else r->exhausted=1;  /* never silently evict a failed ID */
    }
    r->pending=0;
    r->pending_id=0;
    r->pending_generation=0;
}

static bool intact(const LabRetained *r)
{
    if (!r->pending) return !r->pending_id && !r->pending_generation;
    return (r->pending==LAB_STARTING || r->pending==LAB_TRYING) &&
           r->epoch && r->pending_id && r->pending_generation;
}

static bool current(const LabRetained *r, const LabBoot *b, const LabModel *m)
{
    if (!r || !b || !m || r->exhausted || !intact(r) || !r->epoch ||
        r->epoch!=b->epoch || m->platform!=LAB_PLATFORM_OK ||
        b->slot>LAB_B || refused(r,b->id) || m->image[b->slot].id!=b->id ||
        !m->observed_dsp || m->image[b->slot].expected_dsp!=m->observed_dsp)
        return false;
    uint32_t generation;
    uint32_t slot=lab_confirmed(m,r->refused,&generation);
    if (slot>LAB_B || b->generation!=generation) return false;
    if (b->phase==LAB_RUNNING) return !r->pending && slot==b->slot;
    if (r->pending!=(uint32_t)b->phase || r->pending_id!=b->id ||
        r->pending_generation!=generation) return false;
    if (b->phase==LAB_TRYING)
        return b->trial.active==1 && slot!=b->slot && b->trial.candidate==b->slot &&
               m->image[slot].id==b->trial.previous_id &&
               b->id==b->trial.candidate_id && m->image[b->slot].checks==LAB_IMAGE_OK;
    return b->phase==LAB_STARTING && slot==b->slot;
}

uint32_t lab_restart(LabRetained *r, LabBoot *b, const LabModel *m,
                     X8AudioGuard *audio, enum LabIntent intent, uint32_t now)
{
    x8_audio_fault(audio);
    if (!b) return LAB_RESCUE;
    b->phase=LAB_SAFE;
    b->reason=LAB_BAD_STATE;
    b->slot=LAB_RESCUE;
    b->epoch=0;
    b->id=0;
    b->generation=0;
    b->audio_prepared=0;
    b->trial.active=0;
    b->started_ms=b->last_ms=now;
    if (!r || !m || !audio) return LAB_RESCUE;
    if (!intact(r) || r->epoch==UINT32_MAX) {
        r->exhausted=1;
        return LAB_RESCUE;
    }
    bool interrupted=r->pending!=0;
    retire(r);
    if (r->exhausted) { b->reason=LAB_NO_HISTORY_SPACE; return LAB_RESCUE; }
    b->epoch=++r->epoch;
    if (intent==LAB_MANUAL_RESCUE) { b->reason=LAB_OPERATOR; return LAB_RESCUE; }
    if (intent!=LAB_NORMAL && intent!=LAB_TRY_ONCE) return LAB_RESCUE;
    if (m->platform!=LAB_PLATFORM_OK) { b->reason=LAB_PREREQUISITE; return LAB_RESCUE; }
    if (!m->observed_dsp || (m->observed_dsp!=m->image[0].expected_dsp &&
                             m->observed_dsp!=m->image[1].expected_dsp)) {
        b->reason=LAB_DSP_MISMATCH;
        return LAB_RESCUE;
    }
    uint32_t slot=lab_confirmed(m,r->refused,&b->generation);
    if (slot>LAB_B) { b->reason=LAB_NO_COPY; return LAB_RESCUE; }
    b->reason=interrupted ? LAB_INTERRUPTED : LAB_NONE;
    b->phase=LAB_STARTING;
    if (intent==LAB_TRY_ONCE && !interrupted) {
        /* A fresh trial must never retry an ID that failed a confirmed boot. */
        if (!refused(r,m->image[1u-slot].id) && lab_begin(m,&b->trial,now)) {
            slot=b->trial.candidate;
            b->phase=LAB_TRYING;
        } else b->reason=LAB_REJECTED; /* stay on the confirmed copy */
    }
    b->slot=slot;
    b->id=m->image[slot].id;
    r->pending_id=b->id;
    r->pending_generation=b->generation;
    r->pending=(uint32_t)b->phase;
    return slot;
}

static enum LabPhase fail(LabBoot *b, X8AudioGuard *audio, enum LabReason why)
{
    x8_audio_fault(audio);
    if (!b) return LAB_SAFE;
    b->phase=LAB_FAILED;
    b->reason=why;
    b->trial.active=0;
    /* Leave the attempt armed. The next reset consumes it exactly once. */
    return LAB_FAILED;
}

enum LabPhase lab_watch(LabRetained *r, LabBoot *b, const LabModel *m,
                        X8AudioGuard *audio, uint32_t now)
{
    if (!b || !audio || !m || !r) return fail(b,audio,LAB_BAD_STATE);
    if (b->phase==LAB_SAFE || b->phase==LAB_FAILED || b->phase==LAB_RESTART_REQUIRED) {
        x8_audio_fault(audio);
        return b->phase;
    }
    if (!current(r,b,m)) return fail(b,audio,LAB_CHANGED);
    if (b->phase==LAB_RUNNING) {
        x8_audio_tick(audio,now);
        return b->phase;
    }
    x8_audio_fault(audio);
    if (now-b->last_ms>LAB_MAX_GAP_MS) return fail(b,audio,LAB_TIMED_OUT);
    return b->phase;
}

enum LabPhase lab_heartbeat(LabRetained *r, LabBoot *b, LabModel *m,
                            X8AudioGuard *audio, uint32_t now,
                            uint32_t epoch, uint32_t id, uint32_t health)
{
    enum LabPhase phase=lab_watch(r,b,m,audio,now);
    if (phase!=LAB_TRYING && phase!=LAB_STARTING) return phase;
    if (epoch!=b->epoch || id!=b->id) return phase; /* stale, no lease renewal */
    if (health!=LAB_HEALTH_OK) return fail(b,audio,LAB_UNHEALTHY);
    b->last_ms=now;
    if (phase==LAB_STARTING) {
        if (now-b->started_ms<LAB_BOOT_MS) return phase;
        r->pending=0;
        r->pending_id=0;
        r->pending_generation=0;
        b->phase=LAB_RUNNING;
        return b->phase;
    }
    LabCommit commit;
    int result=lab_poll(m,&b->trial,now,health,&commit);
    if (result<0) return fail(b,audio,LAB_CHANGED);
    if (!result) return phase;
    /* Synthetic storage only. Byte-interruption tests run on this same record
     * format in recovery_cases.c. No physical addressing or flash operations. */
    if (commit.index>1) return fail(b,audio,LAB_BAD_STATE);
    for (unsigned i=0;i<LAB_RECORD_BYTES;i++)
        m->record[commit.index].data[i]=commit.record.data[i];
    uint32_t gen;
    if (lab_confirmed(m,r->refused,&gen)!=b->slot || gen!=b->generation+1u)
        return fail(b,audio,LAB_CHANGED);
    retire(r); /* a completed trial never counts as a confirmed startup */
    b->phase=LAB_RESTART_REQUIRED;
    return b->phase;
}

bool lab_prepare_audio(const LabRetained *r, LabBoot *b, const LabModel *m,
                       X8AudioGuard *audio, const int32_t caps[X8_ROUTE_COUNT])
{
    bool ok=b && b->phase==LAB_RUNNING && !b->audio_prepared && current(r,b,m);
    if (ok) b->audio_prepared=1;
    return x8_audio_boot(audio,ok ? X8_AUDIO_CONFIRMED : X8_AUDIO_UNKNOWN,caps);
}
