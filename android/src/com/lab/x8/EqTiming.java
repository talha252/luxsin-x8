package com.lab.x8;

import java.util.function.LongSupplier;

/**
 * One temporary EQ transaction. Only relative times and flags reach the page.
 * The UI deadline can take a snapshot while the worker is blocked in I/O.
 */
final class EqTiming {
    private final LongSupplier clock;
    private long mark;
    private Long preflightMs, writeMs, readbackMs;
    private Boolean readbackOk;
    private boolean timeout, writing, lostReply, mismatch;

    EqTiming(LongSupplier clock) {
        this.clock = clock;
        mark = clock.getAsLong();
    }

    private long elapsed() {
        long now = clock.getAsLong(), ns = now - mark;
        mark = now;
        return Math.max(0L, Math.round(ns / 1_000_000.0));
    }

    // Preflight includes the combined sync, validation, recovery marker and
    // form preparation. A rejected preflight never starts a write timer.
    synchronized void preflight(X8Client.Result result, boolean matches, boolean proceed) {
        preflightMs = elapsed();
        timeout = "\"timeout\"".equals(result.json);
        mismatch = result.ok && !matches;
        writing = proceed;
    }

    synchronized void reply(X8Client.Result result) {
        writeMs = elapsed();
        writing = false;
        timeout |= "\"timeout\"".equals(result.json);
        // A negative HTTP status is a reply. A transport failure leaves
        // delivery uncertain, even when the following bank read succeeds.
        lostReply = "\"timeout\"".equals(result.json) || "\"offline\"".equals(result.json);
    }

    synchronized void readback(X8Client.Result result, boolean matches) {
        readbackMs = elapsed();
        timeout |= "\"timeout\"".equals(result.json);
        mismatch = result.ok && !matches;
        readbackOk = result.ok && matches;
    }

    // Keep an unfinished phase null. A real sub-millisecond sample may round to 0.
    synchronized String snapshot(boolean deadline) {
        return "{\"preflightMs\":" + preflightMs + ",\"writeMs\":" + writeMs
                + ",\"readbackMs\":" + readbackMs + ",\"timeout\":" + (deadline || timeout)
                + ",\"lostReply\":" + (lostReply || (deadline && writing))
                + ",\"mismatch\":" + mismatch + ",\"readbackOk\":" + readbackOk + "}";
    }
}
