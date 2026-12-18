/* Offline controls shared by the browser, native harness and Arm emulator.
 * The entire fixture lives in memory, with no imports or external device API. */
#include "supervisor.h"

static LabModel model;
static LabRetained retained;
static LabBoot boot;
static X8AudioGuard audio;
static uint32_t now, receipt;
static const X8AudioTarget xlr={X8_LINE_XLR,X8_PCM_EQ,-600};
static const X8AudioProof good={true,true,true};
static const int32_t caps[X8_ROUTE_COUNT]={-510,-520,-530,-310,-320,-330};

void init(void)
{
    lab_fixture(&model);
    retained.epoch=retained.pending=retained.pending_id=0;
    retained.pending_generation=retained.exhausted=0;
    retained.refused[0]=retained.refused[1]=0;
    boot.phase=LAB_SAFE;
    boot.reason=LAB_NONE;
    boot.slot=LAB_RESCUE;
    boot.id=boot.epoch=boot.generation=boot.trial.active=0;
    boot.started_ms=boot.last_ms=boot.audio_prepared=0;
    audio.ticket=0;
    x8_audio_fault(&audio);
    now=receipt=0;
}

uint32_t read(uint32_t field)
{
    uint32_t gen;
    switch (field) {
    case 0: return boot.phase;
    case 1: return boot.slot;
    case 2: return lab_confirmed(&model,retained.refused,&gen);
    case 3: return audio.state;
    case 4: return retained.epoch;
    case 5: {
        uint32_t mask=0;
        for (unsigned i=0;i<2;++i)
            for (unsigned s=0;s<2;++s)
                if (model.image[s].id==retained.refused[i]) mask|=1u<<s;
        return mask;
    }
    case 6: return boot.reason;
    case 7: return now;
    default: return UINT32_MAX;
    }
}
int can(uint32_t action)
{
    bool active=boot.phase==LAB_RUNNING;
    switch (action) {
    case 1: case 6: return 1;
    case 2: return !retained.pending && read(2)==LAB_A && !(read(5)&2u);
    case 3: case 4: case 5: return boot.phase==LAB_TRYING || boot.phase==LAB_STARTING;
    case 7: return active && audio.state!=X8_BLOCKED;
    case 8: return active && audio.state==X8_WAIT_MUTE;
    case 9: return active && audio.state==X8_WAIT_ROUTE;
    case 10: return active && audio.state==X8_READY;
    case 11: return active && audio.state>=X8_WAIT_MUTE;
    case 12: return active && audio.state!=X8_BLOCKED;
    case 13: return boot.phase==LAB_RESTART_REQUIRED;
    default: return 0;
    }
}
static void observe(uint32_t flags)
{
    lab_heartbeat(&retained,&boot,&model,&audio,now,boot.epoch,boot.id,flags);
}

int act(uint32_t action)
{
    if (!can(action)) return 0;
    switch (action) {
    case 1: case 2: case 6:
        receipt=0;
        lab_restart(&retained,&boot,&model,&audio,
                    action==1 ? LAB_NORMAL : action==2 ? LAB_TRY_ONCE : LAB_MANUAL_RESCUE,now);
        break;
    case 3:
        for (unsigned i=0;i<30 && can(3);++i) {
            now+=1000;
            observe(LAB_HEALTH_OK);
        }
        if (boot.phase==LAB_RUNNING)
            lab_prepare_audio(&retained,&boot,&model,&audio,caps);
        break;
    case 4:
        now+=LAB_MAX_GAP_MS+1u;
        lab_watch(&retained,&boot,&model,&audio,now);
        break;
    case 5: now+=100; observe(LAB_HEALTH_OK ^ LAB_MUTED); break;
    case 7: receipt=x8_audio_request(&audio,xlr,now); break;
    case 8: receipt=x8_audio_mute_ack(&audio,receipt,good,now+=20u); break;
    case 9: receipt=x8_audio_route_ack(&audio,receipt,xlr,good,now+=20u); break;
    case 10: x8_audio_unmute(&audio,receipt,xlr,good,now+=10u); break;
    case 11:
        now+=audio.state==X8_READY ? X8_READY_MS :
             audio.state==X8_PERMITTED ? X8_WATCH_MS : X8_ACK_MS;
        lab_watch(&retained,&boot,&model,&audio,now);
        break;
    case 12: x8_audio_monitor(&audio,receipt,xlr,false,true,now); break;
    case 13:
        model.observed_dsp=2; /* artificial change, unknown to both builds */
        lab_restart(&retained,&boot,&model,&audio,LAB_NORMAL,now);
        break;
    default: return 0;
    }
    return 1;
}
