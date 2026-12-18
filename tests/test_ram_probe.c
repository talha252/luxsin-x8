#include "ram_probe.h"

#define OK(test) do { if (!(test)) return __LINE__; } while (0)
#define RUN(launch) ram_probe(&probe,launch,&proof,&model,&boot,&journal,&guard,serial,now)
int ram_selftest(void)
{
    LabModel model;
    LabSettings saved;
    LabRetained retained;
    LabBoot boot;
    LabJournal journal;
    uint32_t serial, now=UINT32_MAX-499;
    RamProbe probe;
    ram_stop(&probe,false);
    X8AudioGuard guard;
    guard.ticket=0;
    RamEvidence proof={{RAM_PROBE_ID,LAB_IMAGE_OK,RAM_PROBE_SIZE,RAM_PROBE_DSP},128,{true,true,true}};
    lab_fixture(&model);
    OK(lab_persist_init(&journal,&model,&retained,&saved,&serial));
    OK(lab_restart(&retained,&boot,&model,&guard,LAB_MANUAL_RESCUE,now)==LAB_RESCUE);
    OK(RUN(true)==RAM_DENIED); /* supervisor epoch not committed */
    OK(lab_persist_save(&journal,&model,&retained,&saved,&serial,LAB_SAVE_ALL));
    for (unsigned mask=0;mask<=LAB_PLATFORM_OK;mask++) {
        model.platform=mask;
        if (mask!=LAB_PLATFORM_OK) OK(RUN(true)==RAM_DENIED);
    }
    for (unsigned mask=0;mask<=LAB_IMAGE_OK;mask++) {
        proof.image.checks=mask;
        if (mask!=LAB_IMAGE_OK) OK(RUN(true)==RAM_DENIED);
    }
    proof.capacity=RAM_PROBE_SIZE-1; OK(RUN(true)==RAM_DENIED);
    proof.capacity=RAM_PROBE_SIZE;
    proof.image.length=0; OK(RUN(true)==RAM_DENIED);
    proof.image.length=RAM_PROBE_SIZE;
    model.observed_dsp=0; OK(RUN(true)==RAM_DENIED);
    model.observed_dsp=RAM_PROBE_DSP;
    guard.state=X8_PERMITTED; OK(RUN(true)==RAM_DENIED);
    guard.state=X8_BLOCKED;
    proof.image.id=model.image[0].id; OK(RUN(true)==RAM_DENIED);
    proof.image.id=RAM_PROBE_ID;
    for (unsigned mask=0;mask<8;mask++) {
        proof.audio.clock_locked=(mask&1)!=0;
        proof.audio.output_inhibited=(mask&2)!=0;
        proof.audio.dac_muted=(mask&4)!=0;
        if (mask!=7) OK(RUN(true)==RAM_DENIED);
    }
    OK(RUN(true)==RAM_RUNNING);
    for (unsigned i=1; i<=3; i++) {
        now+=RAM_INTERVAL_MS;
        OK(RUN(false)==(i<3 ? RAM_RUNNING : RAM_PASSED));
    }
    proof.audio.dac_muted=false;
    OK(RUN(false)==RAM_PROOF_LOST && !ram_active(&probe));
    proof.audio.dac_muted=true;
    OK(RUN(false)==RAM_PROOF_LOST); /* no automatic restart */
    OK(RUN(true)==RAM_RUNNING);
    now+=RAM_INTERVAL_MS+1;
    OK(RUN(false)==RAM_TIMEOUT && !ram_active(&probe));
    OK(RUN(true)==RAM_RUNNING);
    OK(lab_persist_save(&journal,&model,&retained,&saved,&serial,LAB_SAVE_ALL));
    OK(RUN(false)==RAM_PROOF_LOST); /* journal changed while probing */
    OK(RUN(true)==RAM_RUNNING);
    journal.slot[0][0]^=1;
    OK(RUN(false)==RAM_PROOF_LOST);
    journal.slot[0][0]^=1;
    retained.refused[0]=RAM_PROBE_ID;
    OK(lab_persist_save(&journal,&model,&retained,&saved,&serial,LAB_SAVE_ALL));
    OK(RUN(true)==RAM_DENIED);
    OK(guard.state==X8_BLOCKED);
    return 0;
}

#ifndef LAB_EMULATED
#include <stdio.h>
int main(void)
{
    int code=ram_selftest();
    if(code) { fprintf(stderr,"RAM proof failure at line %d\n",code);return 1; }
    puts("PASS  RAM diagnostic prerequisites, independent image, wraparound, lost proofs and stale journal");
    return 0;
}
#endif
