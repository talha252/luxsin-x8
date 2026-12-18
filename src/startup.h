#ifndef X8_STARTUP_H
#define X8_STARTUP_H

#include "cold_start.h"

/* Asynchronous, serialized startup model. These deadlines and observations
 * are lab assumptions. No device addresses, pin numbers or register writes. */
typedef enum {
    START_IDLE, START_WAIT, START_REBOOT, START_MUTED, START_RESCUE,
    START_LOCKED, START_ERROR
} StartupState;

typedef enum {
    INIT_NONE, INIT_INHIBIT, INIT_CLOCK, INIT_PANEL, INIT_DSP, INIT_HEALTH, INIT_READY
} StartupStage;

typedef enum {
    EVENT_IDLE, EVENT_ARM, EVENT_INHIBITED, EVENT_CLOCK, EVENT_PANEL, EVENT_DSP,
    EVENT_HEALTH, EVENT_STALE, EVENT_TIMEOUT, EVENT_REJECTED, EVENT_WATCHDOG,
    EVENT_LOST, EVENT_READY, EVENT_RESCUE, EVENT_LOCKED, EVENT_ERROR, EVENT_WAIT
} StartupEvent;

enum {
    OBS_OUTPUT_BLOCKED = 1u, OBS_DAC_MUTED = 2u, OBS_CLOCK_LOCKED = 4u,
    OBS_PANEL_READY = 8u, OBS_DSP_READY = 16u,
    OBS_MUTED = OBS_OUTPUT_BLOCKED | OBS_DAC_MUTED,
    OBS_ALL = OBS_MUTED | OBS_CLOCK_LOCKED | OBS_PANEL_READY | OBS_DSP_READY
};

typedef struct {
    uint32_t epoch, image, sequence;
    StartupStage stage;
} StartupRequest;

typedef enum { DRIVER_SILENT, DRIVER_ACK, DRIVER_NACK } DriverResult;

typedef struct {
    StartupRequest request;
    DriverResult result;
} DriverReply;

typedef struct {
    LabCold cold;
    StartupState state;
    StartupStage stage, event_stage;
    StartupEvent event;
    uint32_t issued, sequence, required;
} Startup;

/* Begin only after a simulated reset. The platform and images are independently
 * supplied. Only the journal restores settings and boot history. */
StartupState startup_begin(Startup *s, LabModel *m, LabJournal *j, uint32_t now);
/* One outstanding request at a time. A new token follows every accepted ACK. */
bool startup_request(const Startup *s, StartupRequest *out);
uint32_t startup_budget(StartupStage stage);
/* Invoke on deadlines even without replies. observed is a fresh, independent
 * sample of all live readiness signals. Latched failures require a restart. */
StartupState startup_poll(Startup *s, LabModel *m, LabJournal *j, uint32_t now,
                          uint32_t observed, const DriverReply *reply);
#endif
