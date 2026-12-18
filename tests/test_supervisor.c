#include "supervisor.h"
#define CHECK(x) do { if (!(x)) return __LINE__; } while (0)

typedef struct {
    LabRetained keep;
    LabBoot run;
    LabModel model;
    X8AudioGuard audio;
} Rig;

static const int32_t caps[X8_ROUTE_COUNT]={-500,-500,-500,-500,-500,-500};
static void reset_fixture(Rig *f)
{
    lab_fixture(&f->model);
    f->audio.ticket=0;
    f->audio.state=X8_BLOCKED;
    f->keep.epoch=f->keep.pending=f->keep.pending_generation=f->keep.pending_id=0;
    f->keep.refused[0]=f->keep.refused[1]=f->keep.exhausted=0;
}
static uint32_t boot(Rig *f, enum LabIntent intent, uint32_t now)
{
    return lab_restart(&f->keep,&f->run,&f->model,&f->audio,intent,now);
}
static enum LabPhase beat(Rig *f, uint32_t t, uint32_t health)
{
    return lab_heartbeat(&f->keep,&f->run,&f->model,&f->audio,t,
                         f->run.epoch,f->run.id,health);
}
static bool prepare(Rig *f)
{
    return lab_prepare_audio(&f->keep,&f->run,&f->model,&f->audio,caps);
}
static int endorse(Rig *f)
{
    uint32_t start=UINT32_MAX-9900u;
    CHECK(boot(f,LAB_TRY_ONCE,start)==LAB_B);
    CHECK(f->run.phase==LAB_TRYING && !prepare(f));
    for (unsigned i=1;i<=30;++i) {
        CHECK(beat(f,start+1000u*i,LAB_HEALTH_OK)==
              (i==30 ? LAB_RESTART_REQUIRED : LAB_TRYING));
        CHECK(!x8_audio_permitted(&f->audio));
    }
    CHECK(!prepare(f) && !f->keep.pending && lab_select(&f->model,0)==LAB_B);
    return 0;
}

int supervisor_selftest(void)
{
    Rig f;
    for (unsigned cut=0;cut<30;++cut) {
        reset_fixture(&f);
        CHECK(boot(&f,LAB_TRY_ONCE,0)==LAB_B);
        for (unsigned i=1;i<=cut;++i)
            CHECK(beat(&f,1000*i,LAB_HEALTH_OK)==LAB_TRYING);
        CHECK(boot(&f,LAB_TRY_ONCE,0)==LAB_A); /* even a repeated trial intent is ignored */
        CHECK(f.run.reason==LAB_INTERRUPTED && !f.keep.refused[0] && !prepare(&f));
    }
    for (unsigned mask=0;mask<LAB_HEALTH_OK;++mask) {
        reset_fixture(&f);
        CHECK(boot(&f,LAB_TRY_ONCE,0)==LAB_B);
        CHECK(beat(&f,1000,mask)==LAB_FAILED && f.run.reason==LAB_UNHEALTHY);
        CHECK(boot(&f,LAB_NORMAL,0)==LAB_A && !f.keep.refused[0]);
        reset_fixture(&f);
        int line=endorse(&f);
        if (line) return line;
        CHECK(boot(&f,LAB_NORMAL,0)==LAB_B);
        CHECK(beat(&f,1000,mask)==LAB_FAILED);
        CHECK(boot(&f,LAB_NORMAL,0)==LAB_A && f.keep.refused[0]==101);
        f.model.image[1].checks=LAB_IMAGE_OK;
        CHECK(beat(&f,1000,LAB_HEALTH_OK)==LAB_STARTING);
        CHECK(beat(&f,2000,LAB_HEALTH_OK)==LAB_STARTING);
        CHECK(beat(&f,3000,LAB_HEALTH_OK)==LAB_RUNNING);
        CHECK(prepare(&f) && !x8_audio_permitted(&f.audio));
        x8_audio_fault(&f.audio);
        CHECK(!prepare(&f) && f.audio.state==X8_BLOCKED);
        CHECK(boot(&f,LAB_TRY_ONCE,5000)==LAB_A && f.run.reason==LAB_REJECTED);
        CHECK(boot(&f,LAB_NORMAL,0)==LAB_RESCUE && !prepare(&f));
        CHECK(boot(&f,LAB_NORMAL,0)==LAB_RESCUE && f.keep.refused[1]==100);
    }
    reset_fixture(&f);
    CHECK(endorse(&f)==0);
    CHECK(boot(&f,LAB_NORMAL,UINT32_MAX-499u)==LAB_B);
    uint32_t epoch=f.run.epoch;
    CHECK(lab_heartbeat(&f.keep,&f.run,&f.model,&f.audio,100,epoch-1,101,
                        LAB_HEALTH_OK)==LAB_STARTING);
    CHECK(lab_heartbeat(&f.keep,&f.run,&f.model,&f.audio,300,epoch,100,
                        LAB_HEALTH_OK)==LAB_STARTING);
    CHECK(lab_watch(&f.keep,&f.run,&f.model,&f.audio,501)==LAB_FAILED);
    CHECK(f.run.reason==LAB_TIMED_OUT);
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_A && f.keep.refused[0]==101);
    CHECK(boot(&f,LAB_MANUAL_RESCUE,0)==LAB_RESCUE && f.run.reason==LAB_OPERATOR);
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_RESCUE);
    reset_fixture(&f);
    CHECK(boot(&f,LAB_MANUAL_RESCUE,0)==LAB_RESCUE);
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_A && !f.keep.refused[0]);
    f.model.image[0].id=999;
    CHECK(beat(&f,1,LAB_HEALTH_OK)==LAB_FAILED && f.run.reason==LAB_CHANGED);
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_RESCUE && f.keep.refused[0]==100);
    reset_fixture(&f);
    CHECK(endorse(&f)==0);
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_B);
    f.model.image[0].id=555; /* no longer a bootable fallback */
    CHECK(boot(&f,LAB_NORMAL,1)==LAB_RESCUE && !prepare(&f));
    reset_fixture(&f);
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_A);
    f.model.platform^=LAB_OUTPUT_INHIBITED;
    CHECK(beat(&f,20,LAB_HEALTH_OK)==LAB_FAILED);
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_RESCUE && f.run.reason==LAB_PREREQUISITE);
    reset_fixture(&f);
    f.model.observed_dsp=0;
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_RESCUE && f.run.reason==LAB_DSP_MISMATCH);
    reset_fixture(&f);
    f.model.image[1].expected_dsp=2;
    CHECK(boot(&f,LAB_TRY_ONCE,0)==LAB_A && f.run.reason==LAB_REJECTED);
    reset_fixture(&f);
    CHECK(boot(&f,LAB_TRY_ONCE,0)==LAB_B);
    f.model.observed_dsp=2;
    CHECK(beat(&f,1000,LAB_HEALTH_OK)==LAB_FAILED && !prepare(&f));
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_RESCUE && f.run.reason==LAB_DSP_MISMATCH);
    reset_fixture(&f);
    f.keep.epoch=UINT32_MAX;
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_RESCUE && f.keep.exhausted);
    reset_fixture(&f);
    f.keep.pending=55;
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_RESCUE && f.keep.exhausted);
    reset_fixture(&f);
    f.keep.refused[0]=110;
    f.keep.refused[1]=111;
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_A);
    CHECK(boot(&f,LAB_NORMAL,0)==LAB_RESCUE && f.keep.exhausted);
    CHECK(lab_restart(0,&f.run,&f.model,&f.audio,LAB_NORMAL,0)==LAB_RESCUE);
    CHECK(lab_watch(0,0,0,0,0)==LAB_SAFE);
    return 0;
}

#ifndef LAB_EMULATED
#include <stdio.h>
int main(void)
{
    int failed=supervisor_selftest();
    if (failed) { fprintf(stderr,"Supervisor failed at line %d\n",failed); return 1; }
    puts("PASS  30 interrupted trials, 63 trial and 63 confirmed startup failures");
    puts("PASS  Retained quarantine, stale events, DSP mismatch, stalled heartbeat, double failure");
    return 0;
}
#endif
