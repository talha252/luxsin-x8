package com.lab.x8;

/** Offline tests for native consent, route pinning, projected state and stale writes. */
public final class LockDialSessionTest {
    private static final String HOST = "192.168.1.42";
    private static final String EXPECTED = "{\"version\":31,\"input\":4,\"output\":0,\"volume\":75,"
            + "\"msgCount\":199,\"soundStep\":3,\"dacGain\":2,\"dacVolumeDirect\":0}";
    private static final String DEVICE = "\"device\":\"Luxsin-X8\",";
    private static final String STATE = "{" + DEVICE + "\"private\":\"ignore\",\"peqSelect\":1,"
            + EXPECTED.substring(1);
    private static final String UP = "{\"direction\":1," + EXPECTED.substring(1);
    private static int checks;

    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("Lock check " + (checks + 1));
        checks++;
    }

    private static LockDialSession open() {
        LockDialSession.Observation source = new LockDialSession.Observation();
        check(source.update(HOST, STATE, 0));
        LockDialSession offer = LockDialSession.offer(HOST, source, EXPECTED, 1000);
        check(offer != null && LockDialSession.claim(offer.ticket, 1000) == offer);
        return offer;
    }

    public static void main(String[] args) {
        check(!LockDialSession.readable(null) && LockDialSession.readable("counter")
                && LockDialSession.readable("state") && !LockDialSession.readable("peq")
                && !LockDialSession.readable("volume") && !LockDialSession.readable("state&volume=180"));
        LockDialSession.Observation source = new LockDialSession.Observation();
        check(LockDialSession.offer(HOST, source, EXPECTED, 0) == null);
        String step = "\"soundStep\":3,";
        check(!source.update(HOST, STATE.replace(step, "\"soundStep\":4,"), 100));
        check(source.update(HOST, STATE.replace(step, ""), 100));
        check(LockDialSession.offer(HOST, source, EXPECTED, 100) == null);
        LockDialSession legacy = LockDialSession.offer(HOST, source, EXPECTED.replace(step, ""), 100);
        check(legacy != null && LockDialSession.claim(legacy.ticket, 110) == legacy);
        check(legacy.state(STATE.replace(step, ""), 120) != null);
        check(legacy.acceptStep(1, UP.replace(step, ""), 130));
        check(legacy.state(STATE, 140) == null && legacy.seconds(141) == 0);
        check(!source.update("1.1.1.1", STATE, 100));
        check(!source.update(HOST + "/?volume=200", STATE, 100));
        check(!source.canOpenEditor(HOST, 0, 100));
        check(source.update(HOST, STATE, 100));
        check(source.canOpenEditor(HOST, 0, 100));
        check(!source.canOpenEditor("192.168.1.43", 0, 100));
        check(!source.canOpenEditor(HOST + "/?volume=200", 0, 100));
        check(!source.canOpenEditor(HOST, 2, 100));
        check(!source.canOpenEditor(HOST, 0, 4600));
        check(LockDialSession.offer("192.168.1.43", source, EXPECTED, 100) == null);
        for (int output = 0; output <= 3; ++output) {
            check(source.update(HOST, STATE.replace("\"output\":0", "\"output\":" + output), 100));
            check(source.canOpenEditor(HOST, output, 100) == (output == 0 || output == 2));
        }
        check(source.update(HOST, STATE, 100));
        check(source.matches(EXPECTED, 4599) && !source.matches(EXPECTED, 4600));
        check(!source.matches(EXPECTED, 99));
        source.counter("199", 28000);
        check(source.matches(EXPECTED, 30099) && !source.matches(EXPECTED, 30100));
        source.counter("200", 30000);
        check(!source.matches(EXPECTED, 30000));
        check(!source.canOpenEditor(HOST, 0, 30000));
        check(source.update(HOST, STATE, 0));
        for (String bad : new String[]{null, "", "[]", "{}", EXPECTED.replace(":75", ":76"),
                EXPECTED.replace("199","20"), UP, STATE, EXPECTED.replace("31","31.0"),
                EXPECTED.replace("31","31,\"version\":31"), new String(new char[513])})
            check(LockDialSession.offer(HOST, source, bad, 10) == null);
        check(LockDialSession.offer("1.1.1.1", source, EXPECTED, 10) == null);
        LockDialSession stale = LockDialSession.offer(HOST, source, EXPECTED, 10);
        check(LockDialSession.claim(null, 20) == null && LockDialSession.claim("bad",20) == null);
        check(LockDialSession.claim(stale.ticket, 10010) == null);
        stale.expireInvitation();
        check(LockDialSession.claim(stale.ticket, 30) == null);
        LockDialSession s = open();
        check(LockDialSession.claim(s.ticket, 1050) == null);
        s.expireInvitation();
        check(s.seconds(999) == 0 && s.seconds(1000) == 1800 && s.seconds(1999) == 1800
                && s.seconds(2000) == 1799 && s.seconds(1800999) == 1 && s.seconds(1801000) == 0);
        check(!s.acceptStep(1, UP, 1050)); // Fresh state required after entry.
        String projection = s.state(STATE, 1100);
        check(Json.parse(projection).equals(Json.parse("{" + DEVICE + EXPECTED.substring(1))));
        for (String bad : new String[]{null, "", "{}", "[]", EXPECTED, UP.replace(":1,",":2,"),
                UP.replace(":1,",":1.0,"), UP.replace("75","76"), UP.replace("199","198"),
                UP.replace("31","31,\"host\":\"192.168.1.52\""), UP.replace("4,","4,\"volume\":75,")})
            check(!s.acceptStep(1,bad,1150));
        check(!s.acceptStep(1, UP.replace(step, ""), 1150));
        check(!s.acceptStep(1, UP.replace(step, "\"soundStep\":1,"), 1150));
        check(s.acceptStep(1, UP, 1200));
        check(!s.acceptStep(2, UP, 1250)); // No second write before fresh readback.
        check(s.state(STATE, 1250) != null);
        check(!s.acceptStep(1, UP, 1300)); // Duplicate ID.
        s.live.clear();
        check(!s.acceptStep(2, UP, 1350));
        check(s.state(STATE, 1400) != null);
        s.live.counter("200", 1401);
        check(!s.acceptStep(2, UP, 1402));
        check(s.state(STATE, 1500) != null);
        check(!s.acceptStep(2, UP, 6000));
        check(s.state(STATE, 1800500) != null && !s.acceptStep(2, UP, 1801000));
        for (String change : new String[]{STATE.replace("31","32"), STATE.replace("4,","3,"),
                STATE.replace("\"output\":0","\"output\":2"), STATE.replace("\"dacGain\":2","\"dacGain\":1"),
                STATE.replace("\"dacVolumeDirect\":0","\"dacVolumeDirect\":1"),
                STATE.replace(step, ""), STATE.replace(step, "\"soundStep\":0,"),
                STATE.replace("\"dacGain\":2,","")}) {
            s = open();
            check(s.state(change,1100) == null && s.seconds(1101) == 0);
            check(s.state(STATE,1200) == null && !s.acceptStep(3,UP,1300));
        }
        s = open();
        check(s.state(STATE.replace("75","200"),1100) != null);
        check(!s.acceptStep(1,UP.replace("75","200"),1150));
        check(s.acceptStep(2,UP.replace("75","200").replace(":1,",":-1,"),1150));
        check(s.state(STATE.replace("75","0"),1200) != null);
        check(!s.acceptStep(3,UP.replace("75","0").replace(":1,",":-1,"),1250));
        check(s.state(STATE.replace("Luxsin-X8","other"),1300) == null);
        check(!s.acceptStep(4,UP.replace("75","0"),1350));
        check(s.state(STATE,1400) != null);
        s.end();
        check(!s.acceptStep(5,UP,1450));
        s = open();
        LockDialSession.revoke();
        check(s.seconds(1050) == 0 && LockDialSession.claim(s.ticket,1100) == null);
        System.out.println("PASS " + checks + " lock dial and EQ editor checks. Consent, expiry, route, readback and privacy.");
    }
}
