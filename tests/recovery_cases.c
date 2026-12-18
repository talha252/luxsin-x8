/* Runs unmodified on the host and emulated Arm. Zero means every check passed. */
#include "recovery.h"
#include "audio_guard.h"
#define CHECK(x) do { if (!(x)) return __LINE__; } while (0)

static int health_run(const LabModel *m, LabCommit *c)
{
    LabTrial t;
    t.active=0;
    const uint32_t start=UINT32_MAX-12000u;
    CHECK(lab_begin(m,&t,start));
    CHECK(!lab_begin(m,&t,start));
    for (unsigned n=0;n<30;n++)
        CHECK(lab_poll(m,&t,start+n*1000u,LAB_HEALTH_OK,c)==0);
    CHECK(lab_poll(m,&t,start+30000u,LAB_HEALTH_OK,c)==1);
    CHECK(lab_poll(m,&t,start+30000u,LAB_HEALTH_OK,c)==-1);
    return 0;
}

static int journal_test(LabModel *m, unsigned previous)
{
    LabCommit c;
    CHECK(health_run(m,&c)==0);
    CHECK(c.index<2);
    LabRecord *r=&m->record[c.index];
    /* Reset before erase and after each simulated erased byte. */
    CHECK(lab_select(m,0)==previous);
    for (unsigned n=0;n<LAB_RECORD_BYTES;n++) {
        r->data[n]=0xff;
        CHECK(lab_select(m,0)==previous);
    }
    /* And at every boundary during programming. Only a full new record wins. */
    for (unsigned n=0;n<LAB_RECORD_BYTES;n++) {
        r->data[n]=c.record.data[n];
        CHECK(lab_select(m,0)==(n+1==LAB_RECORD_BYTES ? 1u-previous : previous));
    }
    for (unsigned bit=0;bit<8*LAB_RECORD_BYTES;bit++) {
        uint8_t mask=(uint8_t)(1u<<(bit%8));
        r->data[bit/8]^=mask;
        CHECK(lab_select(m,0)==previous);
        r->data[bit/8]^=mask;
    }
    CHECK(lab_select(m,1)==LAB_RESCUE);
    return 0;
}

int lab_selftest(void)
{
    LabModel m;
    LabTrial t;
    LabCommit c;
    t.active=0;
    lab_fixture(&m);
    CHECK(lab_select(&m,0)==LAB_A);
    CHECK(lab_select(&m,1)==LAB_RESCUE && lab_select(0,0)==LAB_RESCUE);
    /* An incomplete or unverified candidate cannot get a trial. */
    for (unsigned cut=0;cut<128;cut++) {
        m.image[1].length=cut;
        m.image[1].checks=LAB_IMAGE_OK ^ LAB_TRUSTED;
        CHECK(!lab_begin(&m,&t,0) && lab_select(&m,0)==LAB_A);
    }
    lab_fixture(&m);
    for (unsigned flags=0;flags<LAB_PLATFORM_OK;flags++) {
        m.platform=flags;
        CHECK(!lab_begin(&m,&t,0));
    }
    lab_fixture(&m);
    for (unsigned flags=0;flags<LAB_IMAGE_OK;flags++) {
        m.image[1].checks=flags;
        CHECK(!lab_begin(&m,&t,0));
    }
    lab_fixture(&m);
    m.free_bytes--;
    CHECK(!lab_begin(&m,&t,0));
    m.free_bytes=1;
    CHECK(!lab_begin(&m,&t,0));
    lab_fixture(&m);
    m.slot_capacity[1]=127;
    CHECK(!lab_begin(&m,&t,0));
    lab_fixture(&m);
    m.image[1].id=m.image[0].id;
    CHECK(!lab_begin(&m,&t,0));
    lab_fixture(&m);
    for (unsigned mask=0;mask<LAB_HEALTH_OK;mask++) {
        CHECK(lab_begin(&m,&t,100));
        CHECK(lab_poll(&m,&t,200,mask,&c)==-1 && !t.active);
        CHECK(lab_select(&m,0)==LAB_A);
    }
    CHECK(lab_begin(&m,&t,0));
    CHECK(lab_poll(&m,&t,1001,LAB_HEALTH_OK,&c)==-1);
    CHECK(lab_begin(&m,&t,0));
    m.image[1].id++;
    CHECK(lab_poll(&m,&t,500,LAB_HEALTH_OK,&c)==-1);
    CHECK(!lab_quarantine(&m,101)); /* stale B failure report */
    lab_fixture(&m); /* start an independent series of reset scenarios */
    for (unsigned cut=0;cut<30;cut++) {
        CHECK(lab_begin(&m,&t,0));
        for (unsigned tick=1;tick<=cut;tick++)
            CHECK(lab_poll(&m,&t,tick*1000u,LAB_HEALTH_OK,&c)==0);
        t.active=0; /* simulate lost volatile state */
        CHECK(lab_select(&m,0)==LAB_A);
    }
    int error=journal_test(&m,LAB_A);
    if (error) return error;
    /* After the next staged update, the old A metadata refers to another ID. */
    m.image[0].id=555;
    CHECK(lab_select(&m,0)==LAB_B);
    error=journal_test(&m,LAB_B);
    if (error) return error;
    CHECK(!lab_quarantine(&m,100)); /* old ID must not suppress the new A */
    CHECK(lab_select(&m,0)==LAB_A);
    CHECK(lab_quarantine(&m,555)==1);
    CHECK(lab_select(&m,0)==LAB_B);
    CHECK(!lab_begin(&m,&t,0));
    CHECK(lab_quarantine(&m,101)==1);
    CHECK(lab_select(&m,0)==LAB_RESCUE);
    lab_fixture(&m);
    m.record[0].data[1]^=1;
    CHECK(lab_select(&m,0)==LAB_RESCUE);

    /* A good selector result by itself must never give audio permission. */
    X8AudioGuard g;
    g.ticket=0;
    const int32_t limits[X8_ROUTE_COUNT]={-500,-500,-500,-500,-500,-500};
    CHECK(!x8_audio_boot(&g,X8_AUDIO_TRIAL,limits) && !x8_audio_permitted(&g));
    CHECK(!x8_audio_boot(&g,X8_AUDIO_RESCUE,limits) && !x8_audio_permitted(&g));
    CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,limits) && !x8_audio_permitted(&g));
    return 0;
}

#ifndef LAB_EMULATED
#include <stdio.h>
int main(void)
{
    int failed=lab_selftest();
    if (failed) {
        fprintf(stderr,"Recovery test failed at line %d\n",failed);
        return 1;
    }
    puts("PASS  A to B and B to A, 98 journal interruption checks, 384 single-bit corruptions");
    puts("PASS  128 incomplete sizes, 30 pre-confirmation resets, 63 incomplete health masks");
    puts("PASS  Rescue selection, storage budget, image binding, watchdog gap, audio inhibition");
    return 0;
}
#endif
