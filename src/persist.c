#include "persist.h"

/* Each byte offset is part of the lab format, independent of ABI padding. */
enum {
    TAG = 0, SCHEMA = 4, SERIAL = 8,
    EPOCH = 12, PENDING = 16, ID = 20, GENERATION = 24,
    REFUSED0 = 28, REFUSED1 = 32, EXHAUSTED = 36,
    RECORDS = 40, ROUTE = RECORDS + 2*LAB_RECORD_BYTES,
    LEVEL = ROUTE + 4, CAP = LEVEL + 4*X8_ROUTE_COUNT,
    CRC = CAP + 4*X8_ROUTE_COUNT, GATE = CRC + 4,
    BLANK = 0xff, LIVE = 0xf0, RETIRED = 0x00
};
_Static_assert(GATE+1 == LAB_PAGE_BYTES, "unexpected page layout");
_Static_assert(sizeof(LabJournal)==LAB_JOURNAL_BYTES, "journal must be a byte array");
static const uint32_t magic = 0x4a503858u; /* X8PJ */
static const uint32_t schema = 1u;

static uint32_t word(const uint8_t *p, unsigned offset)
{
    p += offset;
    return (uint32_t)p[0] | ((uint32_t)p[1]<<8) |
           ((uint32_t)p[2]<<16) | ((uint32_t)p[3]<<24);
}

static void put(uint8_t *p, unsigned offset, uint32_t value)
{
    for (unsigned i=0; i<4; ++i) p[offset+i]=(uint8_t)(value>>(8*i));
}

static bool equal(const uint8_t *a, const uint8_t *b, unsigned n)
{
    for (unsigned i=0; i<n; ++i) if (a[i]!=b[i]) return false;
    return true;
}

/* Reflected CRC-32/ISO-HDLC. Integrity check only, not authentication. */
static uint32_t checksum(const uint8_t *p)
{
    static const uint32_t nibble[16] = {
        0x00000000,0x1db71064,0x3b6e20c8,0x26d930ac,
        0x76dc4190,0x6b6b51f4,0x4db26158,0x5005713c,
        0xedb88320,0xf00f9344,0xd6d6a3e8,0xcb61b38c,
        0x9b64c2b0,0x86d3d2d4,0xa00ae278,0xbdbdf21c
    };
    uint32_t v=UINT32_MAX;
    for (unsigned i=0; i<CRC; ++i) {
        v ^= p[i];
        v=(v>>4)^nibble[v&15u];
        v=(v>>4)^nibble[v&15u];
    }
    return ~v;
}

static bool settings_ok(const LabSettings *s)
{
    if (!s || s->route>=X8_ROUTE_COUNT) return false;
    for (unsigned i=0; i<X8_ROUTE_COUNT; ++i)
        if (s->level[i]<-1200 || s->level[i]>s->cap[i] || s->cap[i]>=0)
            return false;
    return s->cap[X8_LINE_BOTH]<=s->cap[X8_LINE_RCA] &&
           s->cap[X8_LINE_BOTH]<=s->cap[X8_LINE_XLR];
}

bool lab_settings_edit(LabSettings *s, uint32_t route, int32_t level, int32_t cap)
{
    if (!settings_ok(s) || route>=X8_ROUTE_COUNT || level < -1200 ||
        level>cap || cap>=0) return false;
    if (route==X8_LINE_BOTH &&
        (cap>s->cap[X8_LINE_RCA] || cap>s->cap[X8_LINE_XLR])) return false;
    s->route=route;
    s->level[route]=level;
    s->cap[route]=cap;
    if ((route==X8_LINE_RCA || route==X8_LINE_XLR) &&
        s->cap[X8_LINE_BOTH]>cap) {
        s->cap[X8_LINE_BOTH]=cap;
        if (s->level[X8_LINE_BOTH]>cap) s->level[X8_LINE_BOTH]=cap;
    }
    return true;
}

static bool retained_ok(const LabRetained *r)
{
    if (r->exhausted>1 || (r->refused[1] &&
        (!r->refused[0] || r->refused[1]==r->refused[0]))) return false;
    if (!r->pending) return !r->pending_id && !r->pending_generation;
    return (r->pending==LAB_STARTING || r->pending==LAB_TRYING) &&
           r->epoch && r->pending_id && r->pending_generation &&
           r->pending_id!=r->refused[0] && r->pending_id!=r->refused[1];
}

static void encode(uint8_t *p, const LabModel *m, const LabRetained *r,
                   const LabSettings *s, uint32_t serial)
{
    put(p,TAG,magic); put(p,SCHEMA,schema); put(p,SERIAL,serial);
    put(p,EPOCH,r->epoch); put(p,PENDING,r->pending);
    put(p,ID,r->pending_id); put(p,GENERATION,r->pending_generation);
    put(p,REFUSED0,r->refused[0]); put(p,REFUSED1,r->refused[1]);
    put(p,EXHAUSTED,r->exhausted);
    for (unsigned i=0; i<2; ++i)
        for (unsigned k=0; k<LAB_RECORD_BYTES; ++k)
            p[RECORDS+i*LAB_RECORD_BYTES+k]=m->record[i].data[k];
    put(p,ROUTE,s->route);
    for (unsigned i=0; i<X8_ROUTE_COUNT; ++i) {
        put(p,LEVEL+4*i,(uint32_t)-s->level[i]);
        put(p,CAP+4*i,(uint32_t)-s->cap[i]);
    }
    put(p,CRC,checksum(p));
    p[GATE]=LIVE;
}

static void restore(const uint8_t *p, LabRetained *r, LabSettings *s)
{
    r->epoch=word(p,EPOCH); r->pending=word(p,PENDING);
    r->pending_id=word(p,ID); r->pending_generation=word(p,GENERATION);
    r->refused[0]=word(p,REFUSED0); r->refused[1]=word(p,REFUSED1);
    r->exhausted=word(p,EXHAUSTED);
    s->route=word(p,ROUTE);
    for (unsigned i=0; i<X8_ROUTE_COUNT; ++i) {
        s->level[i]=-(int32_t)word(p,LEVEL+4*i);
        s->cap[i]=-(int32_t)word(p,CAP+4*i);
    }
}

static bool valid(const uint8_t *p)
{
    if (word(p,TAG)!=magic || word(p,SCHEMA)!=schema || !word(p,SERIAL) ||
        word(p,CRC)!=checksum(p)) return false;
    /* Validate magnitude before interpreting it as signed attenuation. */
    for (unsigned i=LEVEL; i<CRC; i+=4) if (word(p,i)>1200) return false;
    LabRetained r;
    LabSettings s;
    restore(p,&r,&s);
    return retained_ok(&r) && settings_ok(&s);
}

static bool transition(const uint8_t *old, const uint8_t *next);

/* Both pages may be LIVE only during commit. Corruption of either LIVE
 * record is ambiguous: rolling back could revive an excluded image. */
static int newest(const LabJournal *j)
{
    int found=-1;
    for (unsigned i=0; i<2; ++i) {
        const uint8_t *p=j->slot[i];
        if (p[GATE]==BLANK || p[GATE]==RETIRED) continue;
        if (p[GATE]!=LIVE || !valid(p)) return -1;
        uint32_t serial=word(p,SERIAL);
        if (found>=0) {
            uint32_t other=word(j->slot[found],SERIAL);
            if (serial==other || (serial>other ? serial-other : other-serial)!=1u)
                return -1;
            if (serial<other) {
                if (!transition(p,j->slot[found])) return -1;
                continue;
            }
            if (!transition(j->slot[found],p)) return -1;
        }
        found=(int)i;
    }
    return found;
}

bool lab_persist_load(const LabJournal *j, LabModel *m, LabRetained *r,
                      LabSettings *s, uint32_t *generation)
{
    if (!j || !m || !r || !s || !generation) return false;
    int index=newest(j);
    if (index<0) return false;
    const uint8_t *p=j->slot[index];
    restore(p,r,s);
    for (unsigned i=0; i<2; ++i)
        for (unsigned k=0; k<LAB_RECORD_BYTES; ++k)
            m->record[i].data[k]=p[RECORDS+i*LAB_RECORD_BYTES+k];
    *generation=word(p,SERIAL);
    return true;
}

bool lab_persist_init(LabJournal *j, LabModel *m, LabRetained *r,
                      LabSettings *s, uint32_t *generation)
{
    if (!j || !m || !r || !s || !generation) return false;
    static const int32_t caps[X8_ROUTE_COUNT]={-510,-520,-530,-310,-320,-330};
    r->epoch=r->pending=r->pending_id=r->pending_generation=0;
    r->refused[0]=r->refused[1]=r->exhausted=0;
    s->route=X8_HP_635;
    for (unsigned i=0; i<X8_ROUTE_COUNT; ++i) {
        s->level[i]=-600;
        s->cap[i]=caps[i];
    }
    encode(j->slot[0],m,r,s,1);
    for (unsigned i=0; i<LAB_PAGE_BYTES; ++i) j->slot[1][i]=BLANK;
    *generation=1;
    return true;
}

/* lab_restart and lab_heartbeat own the state transitions. This second
 * check prevents stale snapshots, forgotten exclusions, or trial settings
 * from being written together with a confirmation. */
static bool transition(const uint8_t *old, const uint8_t *next)
{
    uint32_t epoch=word(old,EPOCH), now=word(next,EPOCH);
    uint32_t armed=word(old,PENDING), pending=word(next,PENDING);
    if (now<epoch || now-epoch>1u || word(old,EXHAUSTED)) return false;
    for (unsigned i=REFUSED0; i<=REFUSED1; i+=4)
        if (word(old,i) && word(old,i)!=word(next,i)) return false;
    if (now!=epoch && armed==LAB_STARTING &&
        word(old,ID)!=word(next,REFUSED0) && word(old,ID)!=word(next,REFUSED1) &&
        !word(next,EXHAUSTED)) return false;
    if (now==epoch && pending && !equal(old+PENDING,next+PENDING,REFUSED0-PENDING))
        return false;
    if ((armed || pending || now!=epoch) && !equal(old+ROUTE,next+ROUTE,CRC-ROUTE))
        return false;
    /* A successful promotion and its new confirmation must share one page. */
    bool promoted=armed==LAB_TRYING && !pending && now==epoch;
    bool changed=!equal(old+RECORDS,next+RECORDS,ROUTE-RECORDS);
    if (promoted!=changed) return false;
    return true;
}

bool lab_persist_save(LabJournal *j, const LabModel *m, const LabRetained *r,
                      const LabSettings *s, uint32_t *generation, uint32_t steps)
{
    if (!j || !m || !r || !generation || !settings_ok(s) || !retained_ok(r) ||
        *generation==UINT32_MAX || steps>LAB_SAVE_ALL) return false;
    int index=newest(j);
    if (index<0 || word(j->slot[index],SERIAL)!=*generation) return false;
    uint8_t page[LAB_PAGE_BYTES];
    encode(page,m,r,s,*generation+1u);
    uint8_t *old=j->slot[index], *dst=j->slot[1-index];
    if (!transition(old,page)) return false;
    if (word(old,PENDING)==LAB_TRYING && !r->pending && word(old,EPOCH)==r->epoch) {
        uint32_t gen;
        uint32_t slot=lab_confirmed(m,r->refused,&gen);
        if (slot>LAB_B || m->image[slot].id!=word(old,ID) ||
            gen!=word(old,GENERATION)+1u) return false;
    }
    /* Logical byte steps. Invalidate the inactive gate before erasing its
     * body. Never erase or retire the source until the new commit verifies. */
    if (!steps) return false;
    dst[GATE]=BLANK;
    --steps;
    for (unsigned i=0; i<GATE; ++i) {
        if (!steps) return false;
        dst[i]=BLANK;
        --steps;
    }
    for (unsigned i=0; i<GATE; ++i) {
        if (!steps) return false;
        dst[i]=page[i];
        --steps;
    }
    if (!steps || !equal(dst,page,GATE) || !valid(dst)) return false;
    --steps;
    if (!steps) return false;
    dst[GATE]=LIVE;
    --steps;
    if (!steps || newest(j)!=1-index) return false;
    --steps;
    if (!steps) return false;
    old[GATE]=RETIRED;
    --steps;
    if (!steps || newest(j)!=1-index) return false;
    ++*generation;
    return true;
}
