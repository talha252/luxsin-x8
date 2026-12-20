package com.lab.x8;

import java.util.Map;

/** One-shot authorization, reset boundaries and late callbacks. No audio device required. */
public final class MicSessionTest {
    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("Unexpected mic session state");
    }
    private static void expect(MicSession s, String status, long number) {
        Map<?,?> state = (Map<?,?>) Json.parse(s.poll(1000));
        check(status.equals(state.get("status")) && Long.valueOf(number).equals(state.get("seq")));
        check((state.get("frame") != null) == (number > 0));
    }
    public static void main(String[] args) {
        MicSession s = new MicSession(1);
        check(s.fresh() && s.ask() && s.asking() && !s.ask());
        s.permission(2, true);
        check(!s.open(1000));
        expect(s, "asking", 0);
        s.permission(1, false);
        s.permission(1, true);
        check(!s.open(1000) && !s.active());
        expect(s, "denied", 0);

        s = new MicSession(2);
        check(s.ask());
        s.end("stopped");
        s.permission(2, true);
        check(!s.open(1000));
        expect(s, "stopped", 0);

        s = new MicSession(3);
        check(s.ask());
        s.permission(3, true);
        expect(s, "starting", 0);
        check(s.open(1000) && !s.open(1001));
        check(!s.expired(9000) && s.expired(9001));
        int v = s.revision();
        s.frame(v, "{}");
        expect(s, "running", 1);
        check(s.reset());
        s.frame(v, "{}");
        expect(s, "starting", 0);
        s.frame(s.revision(), "{}");
        expect(s, "running", 2);
        s.end("interrupted");
        s.frame(s.revision(), "{}");
        s.end("failed");
        check(!s.active() && !s.reset());
        expect(s, "interrupted", 0);

        s = new MicSession(4);
        check(s.open(1000) && !s.ask());
        s.end("blocked");
        check(!s.open(1000));
        expect(s, "blocked", 0);
        System.out.println("PASS mic session permission, late callback, timeout, reset and shutdown");
    }
}
