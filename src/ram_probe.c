#include "ram_probe.h"

bool ram_active(const RamProbe *r)
{
    return r && (r->status==RAM_RUNNING || r->status==RAM_PASSED);
}

void ram_stop(RamProbe *r, bool power_loss)
{
    if (r) {
        r->epoch=r->generation=r->start=r->last=0;
        r->status=power_loss ? RAM_POWER_LOSS : RAM_OFF;
    }
}

static bool approved(const RamEvidence *e, const LabModel *m, const LabBoot *b,
                     const LabJournal *j, const X8AudioGuard *guard, uint32_t serial)
{
    if (!e || !m || !b || !j || !guard || guard->state!=X8_BLOCKED ||
        b->phase!=LAB_SAFE || b->slot!=LAB_RESCUE || !b->epoch ||
        (b->reason!=LAB_OPERATOR && b->reason!=LAB_NO_COPY) ||
        m->platform!=LAB_PLATFORM_OK || m->observed_dsp!=RAM_PROBE_DSP ||
        e->image.id!=RAM_PROBE_ID || e->image.checks!=LAB_IMAGE_OK ||
        e->image.id==m->image[0].id || e->image.id==m->image[1].id ||
        e->image.expected_dsp!=m->observed_dsp ||
        e->image.length!=RAM_PROBE_SIZE || e->image.length>e->capacity ||
        !e->audio.clock_locked || !e->audio.output_inhibited || !e->audio.dac_muted)
        return false;

    /* Load into scratch space. A damaged or replaced journal closes the gate.
     * Recovery does not reinitialize, promote, retire or edit either image. */
    LabModel scratch;
    LabSettings saved;
    LabRetained meta;
    uint32_t generation;
    return lab_persist_load(j,&scratch,&meta,&saved,&generation) &&
           generation==serial && meta.epoch==b->epoch && !meta.pending &&
           !meta.exhausted && meta.refused[0]!=e->image.id && meta.refused[1]!=e->image.id;
}

RamStatus ram_probe(RamProbe *r, bool launch, const RamEvidence *e,
                    const LabModel *m, const LabBoot *b, const LabJournal *j,
                    const X8AudioGuard *guard, uint32_t generation, uint32_t now)
{
    if (!r) return RAM_DENIED;
    if (!launch && !ram_active(r)) return r->status;
    if (!approved(e,m,b,j,guard,generation))
        return r->status=launch ? RAM_DENIED : RAM_PROOF_LOST;
    if (launch) {
        if (ram_active(r)) return r->status=RAM_DENIED;
        r->start=r->last=now;
        r->generation=generation;
        r->epoch=b->epoch;
        return r->status=RAM_RUNNING;
    }
    if (r->epoch!=b->epoch || r->generation!=generation)
        return r->status=RAM_PROOF_LOST;
    if (now-r->last>RAM_INTERVAL_MS) return r->status=RAM_TIMEOUT;
    r->last=now;
    if (now-r->start>=RAM_PASS_MS) r->status=RAM_PASSED;
    return r->status;
}
