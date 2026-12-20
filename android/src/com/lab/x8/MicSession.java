package com.lab.x8;

/** One deliberate microphone request. A stale permission or worker result cannot reopen it. */
final class MicSession {
    static final String IDLE = empty("idle");
    final int id;
    private static final int NEW = 0, ASKING = 1, READY = 2, OPEN = 3, END = 4;
    private volatile int phase = NEW;
    private volatile String state = empty("starting");
    private volatile long polled;
    private volatile int revision;
    private long seq;

    MicSession(int id) { this.id = id; }

    private static String empty(String status) {
        return "{\"status\":\"" + status + "\",\"seq\":0,\"frame\":null}";
    }

    boolean active() { return phase != END; }
    boolean asking() { return phase == ASKING; }
    boolean fresh() { return phase == NEW; }
    int revision() { return revision; }
    boolean expired(long now) { return now - polled > 8000; }
    String poll(long now) {
        polled = now;
        return state;
    }

    synchronized boolean ask() {
        if (phase != NEW) return false;
        phase = ASKING;
        state = empty("asking");
        return true;
    }

    synchronized void permission(int request, boolean granted) {
        if (request != id || phase != ASKING) return;
        if (!granted) { end("denied"); return; }
        phase = READY;
        state = empty("starting");
    }

    synchronized boolean open(long now) {
        if (phase != NEW && phase != READY) return false;
        polled = now;
        phase = OPEN;
        return true;
    }

    synchronized void frame(int version, String data) {
        if (phase == OPEN && revision == version)
            state = "{\"status\":\"running\",\"seq\":" + ++seq + ",\"frame\":" + data + "}";
    }

    synchronized boolean reset() {
        if (phase != OPEN) return false;
        revision++;
        state = empty("starting");
        return true;
    }

    synchronized void end(String reason) {
        if (phase == END) return;
        phase = END;
        state = empty(reason);
    }
}
