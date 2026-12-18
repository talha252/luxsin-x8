#include "persist.h"

#define CHECK(expr) do { if (!(expr)) return __LINE__; } while (0)
#define RUN(expr) do { int failed=(expr); if (failed) return failed; } while (0)

typedef struct {
    LabModel m;
    LabRetained r;
    LabJournal j;
    LabSettings s;
    LabBoot b;
    X8AudioGuard a;
    uint32_t generation;
} Bench;

static void copy_page(uint8_t *to, const uint8_t *from)
{
    for (unsigned i=0; i<LAB_PAGE_BYTES; ++i) to[i]=from[i];
}

static void copy_journal(LabJournal *to, const LabJournal *from)
{
    for (unsigned i=0; i<2; ++i) copy_page(to->slot[i],from->slot[i]);
}

static bool seed(Bench *f)
{
    lab_fixture(&f->m);
    f->a.ticket=0;
    x8_audio_fault(&f->a);
    return lab_persist_init(&f->j,&f->m,&f->r,&f->s,&f->generation);
}

static bool recover(Bench *f)
{
    x8_audio_fault(&f->a);
    return lab_persist_load(&f->j,&f->m,&f->r,&f->s,&f->generation);
}

static bool save(Bench *f, uint32_t cut)
{
    return lab_persist_save(&f->j,&f->m,&f->r,&f->s,&f->generation,cut);
}

static uint32_t select_next(Bench *f, enum LabIntent intent)
{
    return lab_restart(&f->r,&f->b,&f->m,&f->a,intent,0);
}

static int healthy(Bench *f, unsigned count)
{
    for (unsigned i=1; i<=count; ++i) {
        lab_heartbeat(&f->r,&f->b,&f->m,&f->a,1000u*i,
                      f->b.epoch,f->b.id,LAB_HEALTH_OK);
        CHECK(!x8_audio_permitted(&f->a));
    }
    CHECK(f->b.phase==(count==30 ? LAB_RESTART_REQUIRED : LAB_RUNNING));
    return 0;
}

static int prepare_running(Bench *f)
{
    CHECK(seed(f) && select_next(f,LAB_NORMAL)==LAB_A && save(f,LAB_SAVE_ALL));
    RUN(healthy(f,3));
    CHECK(save(f,LAB_SAVE_ALL) && !f->r.pending && f->generation==3);
    return 0;
}

static int prepare_failed_b(Bench *f)
{
    CHECK(seed(f) && select_next(f,LAB_TRY_ONCE)==LAB_B && save(f,LAB_SAVE_ALL));
    RUN(healthy(f,30));
    CHECK(save(f,LAB_SAVE_ALL) && recover(f) && select_next(f,LAB_NORMAL)==LAB_B);
    CHECK(save(f,LAB_SAVE_ALL) && f->generation==4);
    CHECK(lab_watch(&f->r,&f->b,&f->m,&f->a,1001)==LAB_FAILED);
    CHECK(!x8_audio_permitted(&f->a));
    return 0;
}

static bool settings_are(const Bench *f, bool edited)
{
    static const int32_t caps[]={-510,-520,-530,-310,-320,-330};
    if (f->s.route!=(edited ? X8_LINE_XLR : X8_HP_635)) return false;
    for (unsigned i=0; i<X8_ROUTE_COUNT; ++i) {
        int32_t cap=caps[i], level=-600;
        if (edited && i==X8_HP_44) { cap=-610; level=-801; }
        if (edited && i==X8_LINE_XLR) { cap=-650; level=-777; }
        if (edited && i==X8_LINE_BOTH) { cap=-650; level=-650; }
        if (cap!=f->s.cap[i] || level!=f->s.level[i]) return false;
    }
    return true;
}

static bool edit(Bench *f)
{
    return lab_settings_edit(&f->s,X8_HP_44,-801,-610) &&
           lab_settings_edit(&f->s,X8_LINE_XLR,-777,-650);
}

static int cuts(unsigned cut)
{
    Bench f;
    const bool ack=cut==LAB_SAVE_ALL, live=cut>=LAB_SAVE_COMMIT;

    /* No handoff before the armed attempt is durable. If a cut follows the
     * commit but precedes handoff, intentionally count it as a failed start. */
    CHECK(seed(&f) && select_next(&f,LAB_NORMAL)==LAB_A);
    CHECK(save(&f,cut)==ack && recover(&f));
    CHECK(f.generation==1u+live && f.r.pending==(live ? LAB_STARTING : 0));
    CHECK(select_next(&f,LAB_NORMAL)==(live ? LAB_RESCUE : LAB_A));

    CHECK(seed(&f) && select_next(&f,LAB_NORMAL)==LAB_A && save(&f,LAB_SAVE_ALL));
    RUN(healthy(&f,3));
    CHECK(save(&f,cut)==ack && recover(&f));
    CHECK(f.generation==2u+live && select_next(&f,LAB_NORMAL)==(live ? LAB_A : LAB_RESCUE));

    CHECK(seed(&f) && select_next(&f,LAB_TRY_ONCE)==LAB_B);
    CHECK(save(&f,cut)==ack && recover(&f));
    CHECK(f.r.pending==(live ? LAB_TRYING : 0));
    CHECK(select_next(&f,LAB_NORMAL)==LAB_A && !f.r.refused[0]);

    CHECK(seed(&f) && select_next(&f,LAB_TRY_ONCE)==LAB_B && save(&f,LAB_SAVE_ALL));
    RUN(healthy(&f,30));
    CHECK(save(&f,cut)==ack && recover(&f) && settings_are(&f,false));
    CHECK(f.generation==2u+live && select_next(&f,LAB_NORMAL)==(live ? LAB_B : LAB_A));
    CHECK(f.b.phase==LAB_STARTING && !x8_audio_permitted(&f.a));

    RUN(prepare_failed_b(&f));
    CHECK(select_next(&f,LAB_NORMAL)==LAB_A && f.r.refused[0]==101);
    CHECK(save(&f,cut)==ack && recover(&f));
    CHECK(f.generation==4u+live);
    CHECK(select_next(&f,LAB_TRY_ONCE)==(live ? LAB_RESCUE : LAB_A));
    CHECK(f.r.refused[0]==101 && !x8_audio_permitted(&f.a));
    CHECK(f.r.refused[1]==(live ? 100u : 0u));

    RUN(prepare_running(&f));
    CHECK(edit(&f) && save(&f,cut)==ack && recover(&f));
    CHECK(settings_are(&f,live) && f.generation==3u+live);
    CHECK(select_next(&f,LAB_NORMAL)==LAB_A && !x8_audio_permitted(&f.a));
    return 0;
}

/* A second outage can hit a partially erased or partially programmed page.
 * After B failed, no sequence of interruptions may select B again. */
static int repeated_cuts(void)
{
    Bench f;
    LabJournal before, once;
    RUN(prepare_failed_b(&f));
    copy_journal(&before,&f.j);
    for (unsigned i=0; i<LAB_SAVE_ALL; ++i) {
        copy_journal(&f.j,&before);
        CHECK(recover(&f) && select_next(&f,LAB_NORMAL)==LAB_A && !save(&f,i));
        copy_journal(&once,&f.j);
        for (unsigned k=0; k<LAB_SAVE_ALL; ++k) {
#ifdef LAB_EMULATED
            if (i!=0 && i!=LAB_SAVE_COMMIT-1 && i!=LAB_SAVE_COMMIT) break;
            if (k!=0 && k!=LAB_SAVE_COMMIT-1 && k!=LAB_SAVE_COMMIT) continue;
#endif
            copy_journal(&f.j,&once);
            CHECK(recover(&f));
            uint32_t chosen=select_next(&f,LAB_NORMAL);
            CHECK(chosen==(i>=LAB_SAVE_COMMIT ? LAB_RESCUE : LAB_A));
            CHECK(!save(&f,k) && recover(&f));
            chosen=select_next(&f,LAB_NORMAL);
            bool fallback_armed=i>=LAB_SAVE_COMMIT || k>=LAB_SAVE_COMMIT;
            CHECK(chosen==(fallback_armed ? LAB_RESCUE : LAB_A));
            CHECK(f.r.refused[0]==101 && !x8_audio_permitted(&f.a));
        }
    }
    return 0;
}

/* Independent bit-at-a-time reference for otherwise well-formed wrong schema,
 * impossible attenuation and invalid generation tests. */
static void fix_crc(uint8_t *p)
{
    uint32_t c=UINT32_MAX;
    for (unsigned i=0; i<140; ++i) {
        c ^= p[i];
        for (unsigned k=0; k<8; ++k) c=(c>>1)^((c&1u)?0xedb88320u:0u);
    }
    c=~c;
    for (unsigned i=0; i<4; ++i) p[140+i]=(uint8_t)(c>>(8*i));
}

static int corruption(void)
{
    Bench f;
    LabJournal before;
    RUN(prepare_failed_b(&f));
    CHECK(select_next(&f,LAB_NORMAL)==LAB_A && !save(&f,LAB_SAVE_COMMIT));
    copy_journal(&before,&f.j);
    /* Two committed pages, after the gate but before retirement. A bad
     * committed record must not silently resurrect an earlier generation. */
    for (unsigned page=0; page<2; ++page)
        for (unsigned byte=0; byte<LAB_PAGE_BYTES; ++byte)
            for (unsigned bit=0; bit<8; ++bit) {
                f.j.slot[page][byte]^=(uint8_t)(1u<<bit);
                CHECK(!recover(&f) && f.generation==4 && f.r.refused[0]==101);
                f.j.slot[page][byte]^=(uint8_t)(1u<<bit);
            }
    CHECK(recover(&f) && f.generation==5);
    copy_page(f.j.slot[0],f.j.slot[1]);
    CHECK(!recover(&f)); /* Equal serials are ambiguous. */
    copy_journal(&f.j,&before);
    f.j.slot[0][8]=7;
    fix_crc(f.j.slot[0]);
    CHECK(!recover(&f)); /* 7 vs 4 cannot result from a legal save. */
    copy_journal(&f.j,&before);
    f.j.slot[0][28]=0;
    fix_crc(f.j.slot[0]);
    CHECK(!recover(&f)); /* Adjacent serials, but a failed identity vanished. */
    CHECK(seed(&f));
    uint8_t *p=f.j.slot[0];
    copy_journal(&before,&f.j);
    fix_crc(p);
    CHECK(recover(&f));
    p[4]=2;
    fix_crc(p);
    CHECK(!recover(&f)); /* No silent reinitialization on a future ABI. */
    copy_journal(&f.j,&before);
    p[95]=0x80;
    fix_crc(p);
    CHECK(!recover(&f)); /* INT32_MIN magnitude cannot be negated. */
    copy_journal(&f.j,&before);
    p[88]=X8_ROUTE_COUNT;
    fix_crc(p);
    CHECK(!recover(&f));
    copy_journal(&f.j,&before);
    p[8]=0;
    fix_crc(p);
    CHECK(!recover(&f));
    for (unsigned i=8; i<12; ++i) p[i]=0xff;
    fix_crc(p);
    CHECK(recover(&f) && f.generation==UINT32_MAX && !save(&f,LAB_SAVE_ALL));
    p[144]=0xff;
    CHECK(!recover(&f));
    return 0;
}

static int policy(void)
{
    Bench f;
    CHECK(seed(&f) && settings_are(&f,false));
    CHECK(!lab_settings_edit(0,X8_HP_635,-1000,-500));
    CHECK(!lab_settings_edit(&f.s,X8_ROUTE_COUNT,-800,-750));
    CHECK(!lab_settings_edit(&f.s,X8_HP_44,INT32_MIN,-1000));
    CHECK(!lab_settings_edit(&f.s,X8_HP_44,-1201,-1200));
    CHECK(!lab_settings_edit(&f.s,X8_HP_44,-199,-200));
    CHECK(!lab_settings_edit(&f.s,X8_HP_44,-100,0));
    CHECK(!lab_settings_edit(&f.s,X8_LINE_BOTH,-500,-319));
    CHECK(settings_are(&f,false) && lab_settings_edit(&f.s,X8_HP_44,-1200,-1200));
    CHECK(!save(&f,LAB_SAVE_ALL+1u));
    f.s.level[2]=INT32_MIN;
    CHECK(!save(&f,LAB_SAVE_ALL) && recover(&f));
    f.s.cap[X8_LINE_BOTH]=-100;
    CHECK(!save(&f,LAB_SAVE_ALL) && recover(&f));
    f.r.pending=LAB_RUNNING;
    CHECK(!save(&f,LAB_SAVE_ALL) && recover(&f));
    f.generation=0;
    CHECK(!save(&f,LAB_SAVE_ALL) && recover(&f));
    CHECK(edit(&f) && !save(&f,LAB_SAVE_COMMIT+1));
    CHECK(!save(&f,LAB_SAVE_ALL)); /* Lost acknowledgment, stale caller. */
    CHECK(recover(&f) && settings_are(&f,true));
    CHECK(select_next(&f,LAB_TRY_ONCE)==LAB_B && save(&f,LAB_SAVE_ALL));
    f.r.pending=f.r.pending_id=f.r.pending_generation=0;
    CHECK(!save(&f,LAB_SAVE_ALL) && recover(&f)); /* No matching promotion. */
    CHECK(lab_settings_edit(&f.s,X8_HP_635,-888,-520) && !save(&f,LAB_SAVE_ALL));
    RUN(healthy(&f,30));
    CHECK(!save(&f,LAB_SAVE_ALL)); /* Trial edits cannot ride promotion. */
    f.s.level[X8_HP_635]=-600;
    f.s.cap[X8_HP_635]=-510;
    f.s.route=X8_LINE_XLR;
    f.m.record[1].data[0]^=1u;
    CHECK(!save(&f,LAB_SAVE_ALL)); /* Confirmation identity must verify. */
    CHECK(recover(&f) && settings_are(&f,true));
    CHECK(select_next(&f,LAB_TRY_ONCE)==LAB_A && save(&f,LAB_SAVE_ALL));
    f.m.observed_dsp=77;
    f.m.image[1].id=777;
    f.m.platform=0;
    CHECK(recover(&f));
    CHECK(f.m.observed_dsp==77 && f.m.image[1].id==777 && !f.m.platform);
    CHECK(select_next(&f,LAB_NORMAL)==LAB_RESCUE);
    f.r.refused[0]=0;
    CHECK(!save(&f,LAB_SAVE_ALL)); /* Pending confirmed ID disappeared. */

    RUN(prepare_failed_b(&f));
    CHECK(select_next(&f,LAB_NORMAL)==LAB_A && save(&f,LAB_SAVE_ALL));
    RUN(healthy(&f,3));
    CHECK(save(&f,LAB_SAVE_ALL) && f.r.refused[0]==101);
    f.r.refused[0]=0;
    CHECK(!save(&f,LAB_SAVE_ALL) && recover(&f));
    CHECK(select_next(&f,LAB_TRY_ONCE)==LAB_A && f.b.reason==LAB_REJECTED);

    RUN(prepare_running(&f));
    CHECK(lab_prepare_audio(&f.r,&f.b,&f.m,&f.a,f.s.cap));
    X8AudioProof proof={true,true,true};
    X8AudioTarget t={X8_HP_635,X8_PCM_EQ,-600};
    uint32_t ticket=x8_audio_request(&f.a,t,0);
    ticket=x8_audio_mute_ack(&f.a,ticket,proof,10);
    ticket=x8_audio_route_ack(&f.a,ticket,t,proof,20);
    CHECK(x8_audio_unmute(&f.a,ticket,t,proof,30));
    CHECK(x8_audio_permitted(&f.a) && edit(&f) && save(&f,LAB_SAVE_ALL));
    CHECK(recover(&f) && settings_are(&f,true) && select_next(&f,LAB_NORMAL)==LAB_A);
    CHECK(save(&f,LAB_SAVE_ALL));
    RUN(healthy(&f,3));
    CHECK(save(&f,LAB_SAVE_ALL) && lab_prepare_audio(&f.r,&f.b,&f.m,&f.a,f.s.cap));
    CHECK(f.a.state==X8_MUTED && !x8_audio_permitted(&f.a));
    CHECK(!x8_audio_unmute(&f.a,ticket,t,proof,100));
    return 0;
}

int persist_selftest(void)
{
    RUN(policy());
    RUN(corruption());
    for (unsigned i=0; i<=LAB_SAVE_ALL; ++i) {
#ifdef LAB_EMULATED
        /* Keep all phase boundaries and selected byte prefixes under the
         * emulator instruction budget. Host coverage is exhaustive. */
        if (i>1 && i<LAB_SAVE_COMMIT-3 &&
            (i<LAB_PAGE_BYTES-1 || i>LAB_PAGE_BYTES+1) && i%32) continue;
#endif
        RUN(cuts(i));
    }
    RUN(repeated_cuts());
    return 0;
}

#ifndef LAB_EMULATED
#include <stdio.h>
int main(void)
{
    int result=persist_selftest();
    if (result) { fprintf(stderr,"Persistence failed at line %d\n",result); return 1; }
    printf("PASS  %d save boundaries across 6 transitions, %d paired cuts, %d bit flips\n",
           LAB_SAVE_ALL+1,LAB_SAVE_ALL*LAB_SAVE_ALL,LAB_JOURNAL_BYTES*8);
    puts("PASS  Atomic profiles, trial isolation, stale generations, exclusion and muted restart");
    return 0;
}
#endif
