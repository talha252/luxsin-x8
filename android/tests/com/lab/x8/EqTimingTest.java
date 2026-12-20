package com.lab.x8;

import java.util.List;
import java.util.Map;

/** Exercise the actual combined sync → temporary POST → combined sync path. */
public final class EqTimingTest {
    private static int checks;
    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("EQ timing check " + (checks + 1));
        checks++;
    }

    private static void verify(String sample, Long first, Long write, Long last,
                               boolean timeout, boolean lost, boolean mismatch, Boolean readback) {
        // Exact keys and primitive values only. No host, curve, or wall clock.
        String expected = "{\"preflightMs\":" + first + ",\"writeMs\":" + write
                + ",\"readbackMs\":" + last + ",\"timeout\":" + timeout
                + ",\"lostReply\":" + lost + ",\"mismatch\":" + mismatch
                + ",\"readbackOk\":" + readback + "}";
        check(expected.equals(sample));
        check(((Map<?,?>) Json.parse(sample)).size() == 7);
    }

    private static String exercise(PeqLiveTest.Device device, String op, String error, int count) {
        long[] ms = {9000, 9018, 9029, 9051};
        String body = op.equals("audition") ?
                device.request(op, "preset", ((List<?>) device.observed.get("peq")).get(1))
                : device.request(op);
        Map<?,?> parsed = PeqLive.parseRequest(body);
        X8Client.Result result = device.client.liveEqParsed(() -> parsed, () -> true, () -> {
            check(device.opened == 1 && device.closed == 1 && ++device.backed == 1);
            return device.backup;
        }, () -> new String[0], () -> ms[device.closed] * 1_000_000L);
        check(device.sent == count && device.closed == count && device.opened == count);
        check(result.ok == (error == null) && (error == null || result.json.equals(Json.encode(error))));
        check((device.client.eqReceipt() != null) == result.ok);
        String json = device.client.eqTimingJson(false);
        check(!device.client.liveEq(body, () -> true).ok && device.sent == count);
        check(json.equals(device.client.eqTimingJson(false)));
        return json;
    }

    public static void main(String[] args) {
        for (String op : new String[]{"audition", "restore"}) {
            PeqLiveTest.Device d = new PeqLiveTest.Device();
            verify(exercise(d, op, null, 3), 18L, 11L, 22L, false, false, false, true);
            d = new PeqLiveTest.Device();
            d.first.put("volume", 70L);
            verify(exercise(d, op, "changed", 1), 18L, null, null, false, false, true, null);
            d = new PeqLiveTest.Device();
            d.backup = false;
            verify(exercise(d, op, "backup", 1), 18L, null, null, false, false, false, null);
            d = new PeqLiveTest.Device();
            d.last.put("volume", 70L);
            verify(exercise(d, op, "unconfirmed", 3), 18L, 11L, 22L, false, false, true, false);
            d = new PeqLiveTest.Device();
            d.status[0] = -1;
            verify(exercise(d, op, "timeout", 1), 18L, null, null, true, false, false, null);
            d = new PeqLiveTest.Device();
            d.status[1] = -1;
            verify(exercise(d, op, "unconfirmed", 3), 18L, 11L, 22L, true, true, false, true);
            d = new PeqLiveTest.Device();
            d.status[1] = 500;
            verify(exercise(d, op, "unconfirmed", 3), 18L, 11L, 22L, false, false, false, true);
            d = new PeqLiveTest.Device();
            d.status[2] = -1;
            verify(exercise(d, op, "unconfirmed", 3), 18L, 11L, 22L, true, false, false, false);
            d = new PeqLiveTest.Device();
            d.status[2] = 500;
            verify(exercise(d, op, "unconfirmed", 3), 18L, 11L, 22L, false, false, false, false);
        }
        // Hard deadlines can race each stage. A partial observation is neither
        // a zero-duration sample nor a valid readback.
        EqTiming partial = new EqTiming(() -> 0L);
        X8Client.Result ok = new X8Client.Result(true, "true");
        verify(partial.snapshot(true), null, null, null, true, false, false, null);
        partial.preflight(ok, true, true);
        verify(partial.snapshot(true), 0L, null, null, true, true, false, null);
        partial.reply(ok);
        verify(partial.snapshot(true), 0L, 0L, null, true, false, false, null);
        partial.readback(ok, true);
        verify(partial.snapshot(false), 0L, 0L, 0L, false, false, false, true);

        // No contribution from a non-listening edit or a malformed request.
        PeqLiveTest.Device d = new PeqLiveTest.Device();
        d.selection = "1";
        d.last.put("peqSelect", 1L);
        d.run(d.request("select", "slot", 1L), null, 3);
        check(d.client.eqTimingJson(false) == null);
        d = new PeqLiveTest.Device();
        d.run("{}", "invalid_data", 0);
        check(d.client.eqTimingJson(false) == null);
        System.out.println("PASS " + checks + " EQ timing checks, deadlines, ACK loss, readback and mismatch");
    }
}
