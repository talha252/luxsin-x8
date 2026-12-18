package com.lab.x8;

import java.util.Map;

/** Timed volume checks run against the existing in-memory 3-request fixture. */
public final class VolumeTimingTest {
    private static final long MS = 1_000_000L;
    private static int checks;

    private static void require(boolean condition) {
        if (!condition) throw new AssertionError("Volume timing check " + (checks + 1));
        checks++;
    }

    private static void expect(VolumeTiming window, int count, int median, int p95,
                               int preflight, int write, int confirm) {
        Map<?, ?> result = (Map<?, ?>) Json.parse(window.snapshot());
        String[] names = {"count", "median", "p95", "preflight", "write", "confirm"};
        int[] expected = {count, median, p95, preflight, write, confirm};
        // This is the entire bridge contract. No IP, time, volume or direction.
        require(result.size() == names.length);
        for (int i = 0; i < names.length; i++) require(Long.valueOf(expected[i]).equals(result.get(names[i])));
    }

    private static void exercise(VolumeStepTest.Device x8, VolumeTiming window, boolean ok, int sent) {
        // Times advance only when a simulated HTTP request has finished.
        long[] times = {5000 * MS, 5011 * MS, 5041 * MS, 5058 * MS};
        String step = "{\"version\":31,\"input\":4,\"output\":0,\"volume\":75,\"direction\":1,"
                + "\"dacGain\":2,\"dacVolumeDirect\":0,\"msgCount\":199,\"soundStep\":3}";
        X8Client.Result result = x8.client.stepVolume(step, () -> x8.sent != x8.staleAt,
                () -> times[x8.closed]);
        require(result.ok == ok);
        require((x8.client.stepTimes() != null) == ok);
        require(x8.sent == sent && x8.opened == x8.closed && x8.writes == (sent >= 2 ? 1 : 0));
        if (ok) require(result.json.equals(X8Protocol.sanitize("state", x8.body[2])));
        window.add(x8.client.stepTimes());
    }

    public static void main(String[] args) {
        VolumeTiming window = new VolumeTiming();
        require(window.snapshot().equals("{\"count\":0}"));
        VolumeStepTest.Device x8 = new VolumeStepTest.Device();
        x8.body[0] = x8.body[2];
        exercise(x8, window, false, 1);
        for (int stale = 0; stale <= 3; stale++) {
            x8 = new VolumeStepTest.Device();
            x8.staleAt = stale;
            exercise(x8, window, false, stale);
        }
        x8 = new VolumeStepTest.Device();
        x8.body[2] = x8.body[0];
        exercise(x8, window, false, 3);
        x8 = new VolumeStepTest.Device();
        x8.response[2] = -1;
        exercise(x8, window, false, 3);
        require(window.snapshot().equals("{\"count\":0}"));

        exercise(new VolumeStepTest.Device(), window, true, 3);
        expect(window, 1, 58, 58, 11, 30, 17);
        x8 = new VolumeStepTest.Device();
        x8.response[1] = -1; // Missing ACK, independently verified setting.
        exercise(x8, window, true, 3);
        expect(window, 2, 58, 58, 11, 30, 17);

        window = new VolumeTiming();
        window.add(new X8Client.StepTimes(400_000, 400_000, 400_000));
        expect(window, 1, 1, 1, 0, 0, 0); // Sum first, then round.
        window = new VolumeTiming();
        window.add(new X8Client.StepTimes(10 * MS, 0, 0));
        window.add(new X8Client.StepTimes(0, 20 * MS, 0));
        window.add(new X8Client.StepTimes(0, 0, 30 * MS));
        expect(window, 3, 20, 30, 0, 0, 0);

        window = new VolumeTiming();
        for (int i = 1; i <= 68; i++) {
            window.add(new X8Client.StepTimes(i * MS, 0, 0));
            if (i == 20) expect(window, 20, 11, 19, 11, 0, 0);
        }
        expect(window, 64, 37, 65, 37, 0, 0);
        window.add(new X8Client.StepTimes(3 * MS, -1, MS));
        expect(window, 64, 37, 65, 37, 0, 0);
        System.out.println("PASS " + checks + " volume timing checks. No live requests.");
    }
}
