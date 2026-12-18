package com.lab.x8;

/** Activity-scoped launch and permission state. Transitions run on the UI thread. */
final class UpdateLaunch {
    static final long CHECK_INTERVAL = 15 * 60 * 1000L;
    enum Next { NONE, CHECK, INSTALL }
    private boolean starting = true;
    private boolean returning;
    private boolean permission;
    private boolean prompted;
    private volatile boolean active;
    private volatile int generation;

    void stopped() { starting = true; }
    void returning() { returning = true; }
    void requestPermission(boolean installOnGrant) {
        returning = true;
        permission = installOnGrant;
    }

    Next resume(boolean enabled, boolean allowed) {
        active = true;
        boolean launch = starting && !returning;
        boolean grant = permission && allowed;
        starting = returning = permission = false;
        if (launch) prompted = false;
        if (grant) return Next.INSTALL;
        return launch && enabled ? Next.CHECK : Next.NONE;
    }

    void pause() { active = false; generation++; }
    int token() { return generation; }
    boolean valid(int token) { return active && generation == token; }

    // Claim once, even if a background check, re-render or lifecycle event overlaps.
    boolean claim(int token, boolean enabled) {
        if (!valid(token) || !enabled || prompted) return false;
        prompted = true;
        return true;
    }
}
