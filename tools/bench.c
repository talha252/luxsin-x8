/* Offline, event-driven X8 development board. A journal is the only exportable state.
 * Inputs, DSP identity, power cuts and proof events are synthetic. No board I/O. */
#include "persist.h"
#include "ram_probe.h"
#include "panel.h"

static LabJournal journal;
static LabModel model;
static LabRetained retained;
static LabSettings settings;
static LabBoot boot;
static X8AudioGuard guard;
static X8AudioTarget target;
static const X8AudioProof good = {true,true,true};
static uint32_t millis, serial, ticket, valid_store, source, format;
static RamProbe ram;
static uint16_t pixels[X8_WIDTH*X8_HEIGHT];
static const RamEvidence display_proof={
    {RAM_PROBE_ID,LAB_IMAGE_OK,RAM_PROBE_SIZE,RAM_PROBE_DSP},128,{true,true,true}
};

uint8_t *storage(void) { return (uint8_t *)&journal; }

static void reset_volatile(void)
{
    ram_stop(&ram,false);
    boot.phase=LAB_SAFE; boot.reason=LAB_NONE; boot.slot=LAB_RESCUE;
    boot.trial.active=boot.id=boot.epoch=boot.generation=boot.audio_prepared=0;
    boot.last_ms=boot.started_ms=millis;
    ticket=0;
    x8_audio_fault(&guard);
}

/* Only the built-in diagnostic can draw. The browser cannot pass an image,
 * an address, a signature or an executable here. */
uint16_t *ram_frame(void)
{
    if (!ram_active(&ram)) return 0;
    ram_probe(&ram,false,&display_proof,&model,&boot,&journal,&guard,serial,millis);
    if (!ram_active(&ram)) return 0;
    if (x8_render(pixels,X8_WIDTH,X8_HEIGHT,(ram.last-ram.start)/1000u)) return 0;
    return pixels;
}

static int rescue_event(uint32_t id)
{
    if (boot.phase!=LAB_SAFE || (boot.reason!=LAB_OPERATOR && boot.reason!=LAB_NO_COPY))
        return 0;
    bool launch=id==19 || id==24;
    if (launch==ram_active(&ram)) return 0;
    if (id==23) {
        /* Lose the disposable diagnostic context, retain the rescue supervisor.
         * A cold reboot of the whole bench goes through reload() separately. */
        ram_stop(&ram,true);
        return 1;
    }
    RamEvidence proof=display_proof;
    if (id==24) proof.image.id=model.image[LAB_A].id;
    if (id==21) proof.audio.output_inhibited=false;
    if (!launch) millis+=RAM_INTERVAL_MS+(id==22);
    ram_probe(&ram,launch,&proof,&model,&boot,&journal,&guard,serial,millis);
    return 1;
}

static int invalid(void)
{
    reset_volatile();
    boot.reason=LAB_BAD_STATE;
    valid_store=0;
    return 0;
}

int reload(void)
{
    reset_volatile();
    if (!lab_persist_load(&journal,&model,&retained,&settings,&serial)) return invalid();
    valid_store=1;
    return 1;
}

int fresh(void)
{
    millis=source=format=guard.ticket=0;
    lab_fixture(&model);
    if (!lab_persist_init(&journal,&model,&retained,&settings,&serial)) return invalid();
    return reload();
}

/* Return 2 for an injected cut. No further execution until a simulated restart. */
static int commit(uint32_t steps)
{
    if (!lab_persist_save(&journal,&model,&retained,&settings,&serial,steps)) {
        if (steps<LAB_SAVE_ALL && reload()) return 2;
        return invalid();
    }
    return 1;
}

static int start(enum LabIntent intent)
{
    if (!reload()) return 0;
    lab_restart(&retained,&boot,&model,&guard,intent,millis);
    return commit(LAB_SAVE_ALL);
}

static int observe(uint32_t duration, uint32_t flags)
{
    millis+=duration;
    lab_heartbeat(&retained,&boot,&model,&guard,millis,boot.epoch,boot.id,flags);
    if (boot.phase==LAB_RUNNING || boot.phase==LAB_RESTART_REQUIRED) {
        if (commit(LAB_SAVE_ALL)!=1) return 0;
        if (boot.phase==LAB_RUNNING && !lab_prepare_audio(&retained,&boot,&model,&guard,settings.cap))
            return invalid();
    }
    return 1;
}

static int operational(void) { return boot.phase==LAB_RUNNING && guard.state!=X8_BLOCKED; }

int profile(uint32_t route, int32_t level, int32_t cap, uint32_t steps)
{
    if (!valid_store || !operational() || steps>LAB_SAVE_ALL) return 0;
    x8_audio_mute(&guard);
    if (!lab_settings_edit(&settings,route,level,cap)) return 0;
    int saved=commit(steps);
    if (saved==1) {
        /* Changing limits always revokes a prior receipt. No physical route is selected. */
        for (unsigned i=0;i<X8_ROUTE_COUNT;i++) guard.ceiling[i]=settings.cap[i];
        ticket=0;
    }
    return saved;
}

int input_format(uint32_t input,uint32_t mode)
{
    if (!valid_store || !operational() || input>5 || mode>3) return 0;
    x8_audio_mute(&guard);
    ticket=0;
    if ((input==2 || input==3) && mode>1) return 0;
    if (input==4 && mode!=0) return 0;
    source=input; format=mode;
    return 1;
}

int event(uint32_t id)
{
    if (!valid_store) return 0;
    if (id>=19 && id<=24) return rescue_event(id);
    int pending=boot.phase==LAB_TRYING || boot.phase==LAB_STARTING;
    switch (id) {
    case 1: return start(LAB_NORMAL);
    case 2:
        if (!pending) return 0;
        for (unsigned i=0;i<30 && (boot.phase==LAB_TRYING || boot.phase==LAB_STARTING);i++)
            if (!observe(1000,LAB_HEALTH_OK)) return 0;
        return 1;
    case 3:
        if (retained.pending || boot.phase!=LAB_RUNNING) return 0;
        return start(LAB_TRY_ONCE);
    case 4:
        if (!pending) return 0;
        millis+=LAB_MAX_GAP_MS+1;
        lab_watch(&retained,&boot,&model,&guard,millis);return 1;
    case 5: return pending ? observe(10,LAB_HEALTH_OK^LAB_MUTED) : 0;
    case 6: return start(LAB_MANUAL_RESCUE);
    case 7: model.observed_dsp=2;return start(LAB_NORMAL);
    case 17: return pending ? observe(1000,LAB_HEALTH_OK) : 0;
    case 18: model.observed_dsp=1;return start(LAB_NORMAL);
    default: break;
    }
    if (!operational()) return 0;
    switch (id) {
    case 8:
        target.route=(X8AudioRoute)settings.route;
        target.level_tenths_db=settings.level[settings.route];
        target.path=format>=2 ? X8_DIRECT : X8_PCM_EQ;
        ticket=x8_audio_request(&guard,target,millis);
        return ticket!=0;
    case 9:
        if (guard.state!=X8_WAIT_MUTE) return 0;
        ticket=x8_audio_mute_ack(&guard,ticket,good,millis+=20);
        return 1;
    case 10:
        if (guard.state!=X8_WAIT_ROUTE) return 0;
        ticket=x8_audio_route_ack(&guard,ticket,target,good,millis+=20);
        return 1;
    case 11:
        if (guard.state!=X8_READY) return 0;
        return x8_audio_unmute(&guard,ticket,target,good,millis+=10);
    case 12:
        if (guard.state<X8_WAIT_MUTE) return 0;
        millis+=guard.state==X8_READY ? X8_READY_MS :
                guard.state==X8_PERMITTED ? X8_WATCH_MS : X8_ACK_MS;
        lab_watch(&retained,&boot,&model,&guard,millis);return 1;
    case 13: x8_audio_monitor(&guard,ticket,target,false,true,millis);return 1;
    case 14: x8_audio_mute(&guard);ticket=0;return 1;
    case 15:
        if (guard.state!=X8_PERMITTED) return 0;
        return x8_audio_monitor(&guard,ticket,target,true,true,millis+=100);
    case 16: {
        if (guard.state!=X8_WAIT_ROUTE) return 0;
        X8AudioTarget wrong=target;
        wrong.route=target.route==X8_HP_635 ? X8_LINE_XLR : X8_HP_635;
        x8_audio_route_ack(&guard,ticket,wrong,good,millis+=20);
        return 1;
    }
    default: return 0;
    }
}

int32_t value(unsigned key)
{
    uint32_t g;
    switch (key) {
    case 0: return boot.phase;
    case 1: return (int32_t)boot.slot;
    case 2: return valid_store ? (int32_t)lab_confirmed(&model,retained.refused,&g) : LAB_RESCUE;
    case 3: return guard.state;
    case 4: return (int32_t)retained.epoch;
    case 5: {
        int32_t mask=0;
        for (unsigned i=0;i<2;i++) for(unsigned j=0;j<2;j++)
            if (retained.refused[i]==model.image[j].id) mask|=1<<j;
        return mask;
    }
    case 6: return boot.reason;
    case 7: return (int32_t)millis;
    case 8: return (int32_t)serial;
    case 9: return (int32_t)settings.route;
    case 10:return (int32_t)source;
    case 11:return (int32_t)format;
    case 12:return (int32_t)model.observed_dsp;
    case 13:return (int32_t)valid_store;
    case 14:return (int32_t)(millis-boot.started_ms);
    case 15:return LAB_JOURNAL_BYTES;
    case 16:return LAB_SAVE_ALL;
    case 17:return (int32_t)ram.status;
    case 18:return (int32_t)(ram.last-ram.start);
    default:
        if (key>=20 && key<20+X8_ROUTE_COUNT) return settings.level[key-20];
        if (key>=30 && key<30+X8_ROUTE_COUNT) return settings.cap[key-30];
        return -1;
    }
}

/* The automated exercise owns a disposable bench instance. Across cold resets
 * we transfer only journal bytes into a clean fixture. No live RAM, DSP state,
 * epochs, profiles or unmute receipts are carried over by reference. */
static int cold_restart(void)
{
    uint8_t saved[LAB_JOURNAL_BYTES];
    for (unsigned i=0;i<LAB_JOURNAL_BYTES;i++) saved[i]=storage()[i];
    if (!fresh()) return 0;
    for (unsigned i=0;i<LAB_JOURNAL_BYTES;i++) storage()[i]=saved[i];
    return event(1);
}

static bool profiles_intact(void)
{
    if (settings.route!=X8_LINE_BOTH) return false;
    for (int i=0;i<X8_ROUTE_COUNT;i++)
        if (settings.level[i]!=-700-i*10 || settings.cap[i]!=-540-i*10) return false;
    return true;
}

/* Read the seven segment centres of all six digits from RGB565 output.
 * Reference masks below encode 00:00:59, 00:01:00, 00:01:01. This catches a
 * frozen or incorrectly rendered display even if the timer still advances. */
static bool frame_matches(unsigned second)
{
    static const uint8_t wanted[3][6]={
        {63,63,63,63,109,111}, {63,63,63,6,63,63}, {63,63,63,6,63,6}
    };
    static const uint16_t origin[6]={109,215,383,489,657,763};
    static const uint8_t x[7]={44,79,79,44,9,9,44};
    static const uint16_t y[7]={191,225,296,331,296,225,261};
    const uint16_t *frame=ram_frame();
    if (!frame || second<59 || second>61) return false;
    for (unsigned digit=0;digit<6;digit++)
        for (unsigned bit=0;bit<7;bit++) {
            uint16_t color=(wanted[second-59][digit] & (1u<<bit)) ? 0xf7bd : 0x0883;
            if (frame[y[bit]*X8_WIDTH+origin[digit]+x[bit]]!=color) return false;
        }
    return true;
}

static bool unchanged(const uint8_t *snapshot)
{
    for (unsigned i=0;i<LAB_JOURNAL_BYTES;i++)
        if (storage()[i]!=snapshot[i]) return false;
    return true;
}

/* Return the first failed checkpoint (1..6), zero for a complete run, or the
 * negative checkpoint ONLY when the requested failure stopped safely there.
 * The UI runs this in a separate Wasm instance, never the interactive bench. */
int rehearse(uint32_t fault)
{
    if (fault>2 || !fresh() || !event(1) || !event(2) ||
        boot.slot!=LAB_A || guard.state!=X8_MUTED) return 1;
    for (int i=0;i<X8_ROUTE_COUNT;i++)
        if (profile(i,-700-i*10,-540-i*10,LAB_SAVE_ALL)!=1) return 1;
    if (!profiles_intact() || !event(3) || boot.phase!=LAB_TRYING ||
        boot.slot!=LAB_B || guard.state!=X8_BLOCKED) return 1;
    for (unsigned i=0;i<30;i++)
        if (!event(17) || guard.state!=X8_BLOCKED) return 1;
    if (boot.phase!=LAB_RESTART_REQUIRED || !cold_restart() ||
        boot.phase!=LAB_STARTING || boot.slot!=LAB_B || guard.state!=X8_BLOCKED ||
        !profiles_intact()) return 1;

    if (!event(4) || boot.phase!=LAB_FAILED || boot.reason!=LAB_TIMED_OUT ||
        guard.state!=X8_BLOCKED || !cold_restart() || boot.phase!=LAB_STARTING ||
        boot.slot!=LAB_A || value(5)!=2 || guard.state!=X8_BLOCKED ||
        !profiles_intact()) return 2;

    if (!event(5) || boot.phase!=LAB_FAILED || boot.reason!=LAB_UNHEALTHY ||
        guard.state!=X8_BLOCKED || !cold_restart() || boot.phase!=LAB_SAFE ||
        boot.slot!=LAB_RESCUE || boot.reason!=LAB_NO_COPY || value(5)!=3 ||
        guard.state!=X8_BLOCKED || !profiles_intact()) return 3;

    uint8_t snapshot[LAB_JOURNAL_BYTES];
    for (unsigned i=0;i<LAB_JOURNAL_BYTES;i++) snapshot[i]=storage()[i];
    if (!event(19) || ram.status!=RAM_RUNNING || guard.state!=X8_BLOCKED ||
        !unchanged(snapshot)) return 4;
    for (unsigned s=1;s<=61;s++) {
        if (fault==1 && s==60)
            return event(21) && ram.status==RAM_PROOF_LOST && !ram_frame() &&
                   guard.state==X8_BLOCKED && unchanged(snapshot) ? -4 : 4;
        if (!event(20) || guard.state!=X8_BLOCKED || !unchanged(snapshot) ||
            ram.status!=(s<3 ? RAM_RUNNING : RAM_PASSED) ||
            ram.last-ram.start!=s*1000u || (s>=59 && !frame_matches(s))) return 4;
    }
    if (!event(23) || ram.status!=RAM_POWER_LOSS || ram_frame() || event(11) ||
        guard.state!=X8_BLOCKED || !unchanged(snapshot)) return 5;

    if (fault==2) {
        /* Flip a header bit on each copy, including the active one. */
        journal.slot[0][0]^=1;
        journal.slot[1][0]^=1;
        return !cold_restart() && !valid_store && boot.reason==LAB_BAD_STATE &&
               guard.state==X8_BLOCKED && !event(19) && !event(11) ? -6 : 6;
    }
    if (!cold_restart() || ram.status!=RAM_OFF || ram_frame() ||
        boot.phase!=LAB_SAFE || boot.reason!=LAB_NO_COPY || boot.slot!=LAB_RESCUE ||
        value(5)!=3 || !profiles_intact() || guard.state!=X8_BLOCKED || event(11))
        return 6;
    return 0;
}
