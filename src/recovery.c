#include "recovery.h"

/* Two independent in-memory journal entries. An erased or partial entry must
 * never turn an unconfirmed candidate into the preferred image. */
static uint32_t get(const LabRecord *r, unsigned i)
{
    const uint8_t *p = r->data + 4*i;
    return (uint32_t)p[0] | (uint32_t)p[1]<<8 | (uint32_t)p[2]<<16 | (uint32_t)p[3]<<24;
}

static void put(LabRecord *r, unsigned i, uint32_t value)
{
    for (unsigned j=0;j<4;j++) r->data[4*i+j] = (uint8_t)(value>>(8*j));
}

static uint32_t checksum(const LabRecord *r)
{
    uint32_t v=UINT32_MAX;
    for (unsigned i=0;i<16;i++) {
        v ^= r->data[i];
        for (unsigned j=0;j<8;j++) v=(v>>1)^((v&1u)?0xedb88320u:0u);
    }
    return ~v;
}

static void encode(LabRecord *r, uint32_t generation, uint32_t slot, uint32_t id)
{
    put(r,0,0x584c4142u);
    put(r,1,generation);
    put(r,2,slot);
    put(r,3,id);
    put(r,4,checksum(r));        /* corruption detection only */
    put(r,5,0x434d4954u);        /* virtual commit marker, written last */
}

static int eligible(const LabModel *m, unsigned slot)
{
    return slot < 2 && m->image[slot].id && m->image[slot].checks == LAB_IMAGE_OK
        && m->observed_dsp && m->image[slot].expected_dsp==m->observed_dsp
        && m->image[slot].length && m->image[slot].length <= m->slot_capacity[slot];
}

static int valid(const LabModel *m, unsigned index)
{
    const LabRecord *r = &m->record[index];
    uint32_t slot = get(r,2);
    return get(r,5)==0x434d4954u && get(r,0)==0x584c4142u && get(r,1)!=0
        && get(r,4)==checksum(r) && eligible(m,slot) && get(r,3)==m->image[slot].id;
}

static int allowed(const LabModel *m, unsigned i, const uint32_t refused[2])
{
    if (!valid(m,i)) return 0;
    uint32_t id = get(&m->record[i],3);
    return !refused || (id != refused[0] && id != refused[1]);
}

static unsigned newest_allowed(const LabModel *m, const uint32_t refused[2])
{
    if (!allowed(m,0,refused)) return allowed(m,1,refused) ? 1u : 2u;
    if (!allowed(m,1,refused)) return 0;
    uint32_t a=get(&m->record[0],1), b=get(&m->record[1],1);
    if (a==b) return 2; /* ambiguous generation */
    return a>b ? 0u : 1u;
}

static unsigned newest(const LabModel *m) { return newest_allowed(m,0); }

uint32_t lab_confirmed(const LabModel *m, const uint32_t refused[2], uint32_t *generation)
{
    if (!generation) return LAB_RESCUE;
    *generation=0;
    if (!m) return LAB_RESCUE;
    unsigned i=newest_allowed(m,refused);
    if (i>=2) return LAB_RESCUE;
    *generation=get(&m->record[i],1);
    return get(&m->record[i],2);
}

uint32_t lab_select(const LabModel *m, uint32_t rescue_requested)
{
    if (!m || rescue_requested) return LAB_RESCUE;
    unsigned i = newest(m);
    return i<2 ? get(&m->record[i],2) : LAB_RESCUE;
}

int lab_quarantine(LabModel *m, uint32_t failed_id)
{
    if (!m || !failed_id) return 0;
    int matches=0;
    for (unsigned s=0;s<2;s++) {
        if (m->image[s].id!=failed_id) continue;
        m->image[s].checks=0;
        matches++;
    }
    return matches;
}

static int ready(const LabModel *m, unsigned i)
{
    if (i>=2 || m->platform != LAB_PLATFORM_OK || get(&m->record[i],1)==UINT32_MAX)
        return 0;
    unsigned s=get(&m->record[i],2);
    const LabImage *other=&m->image[1u-s];
    return eligible(m,1u-s) && other->id != m->image[s].id
        && m->free_bytes >= m->reserved_bytes
        && m->free_bytes - m->reserved_bytes >= other->length;
}

int lab_begin(const LabModel *m, LabTrial *t, uint32_t now_ms)
{
    if (!t || !m || t->active) return 0;
    unsigned i=newest(m);
    if (!ready(m,i)) return 0;
    t->candidate=1u-get(&m->record[i],2);
    t->candidate_id=m->image[t->candidate].id;
    t->previous_id=get(&m->record[i],3);
    t->prior_generation=get(&m->record[i],1);
    t->start_ms=now_ms;
    t->last_ms=now_ms;
    t->active=1;
    return 1;
}

int lab_poll(const LabModel *m, LabTrial *t, uint32_t now_ms, uint32_t health,
             LabCommit *result)
{
    if (!t || t->active!=1) return -1;
    unsigned i = m ? newest(m) : 2;
    if (!result || health!=LAB_HEALTH_OK || now_ms-t->last_ms>1000u || !ready(m,i)
        || t->candidate!=1u-get(&m->record[i],2)
        || t->prior_generation!=get(&m->record[i],1)
        || t->previous_id!=get(&m->record[i],3)
        || t->candidate_id!=m->image[t->candidate].id) {
        t->active=0;
        return -1;
    }
    t->last_ms=now_ms;
    if (now_ms-t->start_ms<30000u) return 0;
    result->index=1u-i;
    encode(&result->record,t->prior_generation+1u,t->candidate,t->candidate_id);
    t->active=0;
    return 1;
}

void lab_fixture(LabModel *m)
{
    m->observed_dsp=1; /* Synthetic compatibility ID. No vendor version mapping. */
    for (unsigned s=0;s<2;s++) {
        m->image[s].id=100+s;
        m->image[s].expected_dsp=m->observed_dsp;
        m->image[s].checks=LAB_IMAGE_OK;
        m->image[s].length=128;
        m->slot_capacity[s]=256;
    }
    m->free_bytes=192;
    m->reserved_bytes=64;
    m->platform=LAB_PLATFORM_OK;
    encode(&m->record[0],1,LAB_A,100);
    for (unsigned i=0;i<LAB_RECORD_BYTES;i++) m->record[1].data[i]=0xff;
}
