package com.lab.x8;

/** Exercise the native dial with sanitized X8 snapshots, without a launcher or network. */
public final class DialReadingTest {
    private static final X8Link LINK = new X8Link("192.168.1.80",
            X8Identity.digest("02:00:00:00:00:19"), true, false);
    private static final String PROFILE = "{\"schema\":1,\"metres\":3.5,\"full\":4.2,"
            + "\"signal\":-18,\"trim\":0,\"switchDb\":-6}";
    private static final String SEAT = "{\"schema\":1,\"reading\":63.4,\"refVol\":-32.5,"
            + "\"signature\":\"0123456789abcdef\"}";
    private static int checks;

    private static void check(boolean ok, String message) {
        if (!ok) throw new AssertionError(message);
        checks++;
    }

    private static WidgetState snapshot(int volume, int output, int direct, int gain) {
        String data = "{\"device\":\"Luxsin-X8\",\"version\":31,\"input\":1,\"msgCount\":18"
                + (volume < 0 ? "" : ",\"volume\":" + volume)
                + (output < 0 ? "" : ",\"output\":" + output)
                + (direct < 0 ? "" : ",\"dacVolumeDirect\":" + direct)
                + (gain < 0 ? "" : ",\"dacGain\":" + gain) + "}";
        return WidgetState.snapshot(LINK, data, false, 5000, 500);
    }

    private static void scale() {
        int[] indices = {0, 1, 120, 136, 170, 200};
        double[] fractions = {0, 1.0 / 600, .20, .408, .85, 1};
        String[] labels = {"—", "−99.5", "−40", "−32", "−15", "0"};
        for (int i = 0; i < indices.length; i++) {
            int n = indices[i];
            check(Math.abs(DialReading.fraction(n) - fractions[i]) < 1e-9, "angle " + n);
            DialReading face = DialReading.of(snapshot(n, 0, 0, 0), "", false);
            check(face.number.equals(labels[i]) && face.showDb == (n > 0), "display " + n);
            if (n == 0) check(face.value == -1 && face.caption.equals("Minimum"), "minimum");
        }
        for (int n = 1; n <= 200; n++) {
            check(DialReading.fraction(n) > DialReading.fraction(n - 1), "non-increasing dial " + n);
            WidgetState state = snapshot(n, 0, 0, 0);
            DialReading en = DialReading.of(state, "", false);
            DialReading tr = DialReading.of(WidgetState.decode(state.encode(), true), "", false);
            check(en.showDb && en.value == n && tr.showDb && tr.value == n, "index " + n);
            check(Double.parseDouble(en.number.replace('−', '-')) == n * .5 - 100, "dB " + n);
            check(tr.number.equals(en.number.replace('.', ',')), "localized dB " + n);
        }
    }

    private static void settings() {
        check(DialReading.validProfile("") && DialReading.validProfile(PROFILE), "defaults");
        check(DialReading.validSeat(SEAT), "seat");
        for (String bad : new String[]{null, "null", "[]", "{", "{}", SEAT,
                PROFILE.replace("3.5", "0.49"), PROFILE.replace("4.2", "11"),
                PROFILE.replace("-18", "1"), PROFILE.replace("trim\":0", "trim\":-101"),
                PROFILE.replace("-6", "5"), PROFILE.replace("-6", "\"-6\""),
                PROFILE.replace("switchDb", "other"), PROFILE.replace("schema\":1", "schema\":2"),
                PROFILE.replace("}", ",\"trim\":0}"), PROFILE.replace("}", ",\"extra\":1}"),
                PROFILE + new String(new char[257]).replace('\0', ' ')}) {
            check(!DialReading.validProfile(bad) && DialReading.estimate(136, bad) == -1,
                    "invalid profile accepted");
        }
        for (String bad : new String[]{null, "null", "", "[]", "{}", PROFILE,
                SEAT.replace("63.4", "-1"), SEAT.replace("63.4", "131"),
                SEAT.replace("-32.5", "-32.25"), SEAT.replace("-32.5", "-100"),
                SEAT.replace("-32.5", "0.5"), SEAT.replace("abcdef", "abcdeg"),
                SEAT.replace("abcdef", "abcde"), SEAT.replace("}", ",\"extra\":1}")}) {
            check(!DialReading.validSeat(bad), "invalid seat accepted");
        }
        String unknown = PROFILE.replace("-6", "null");
        check(DialReading.validProfile(unknown) && DialReading.estimate(136, unknown) == -1,
                "unknown sensitivity");
        check(DialReading.estimate(136, "") == 54 && DialReading.estimate(136, PROFILE) == 54,
                "LYD 5 default estimate");
        check(DialReading.estimate(136, PROFILE.replace("-6", "0")) == 60, "0 dB sensitivity");
        check(DialReading.estimate(136, PROFILE.replace("-6", "6")) == 66, "+6 dB sensitivity");
        // Two uncorrelated 85 dB sources at 100 mV each add about 3 dB at one metre.
        String pair = "{\"schema\":1,\"metres\":1,\"full\":0.1,\"signal\":0,\"trim\":0,\"switchDb\":0}";
        check(DialReading.estimate(200, pair) == 88, "stereo reference");
        check(DialReading.estimate(200, pair.replace("metres\":1", "metres\":2")) == 82, "distance");
        // 4.2 Vrms attenuated by 3 dB is below 3.1 V. The next half step exceeds it.
        check(DialReading.estimate(194, PROFILE) == 83 && DialReading.estimate(195, PROFILE) == -1,
                "full-scale headroom");
        for (int n : new int[]{-1, 0, 200, 201})
            check(DialReading.estimate(n, PROFILE) == -1, "suppressed estimate " + n);
    }

    private static void routes() {
        WidgetState xlr = snapshot(136, 0, 0, 0);
        String cached = xlr.encode();
        DialReading speakers = DialReading.of(xlr, PROFILE, false);
        check(speakers.heading.equals("LYD 5") && speakers.caption.equals("≈54 dB SPL"), "XLR");
        check(DialReading.of(xlr, PROFILE, true).caption.equals("Locked"), "locked");
        for (String status : new String[]{"stale", "offline", "busy", "preview", "unconfirmed"}) {
            DialReading last = DialReading.of(xlr.withStatus(status), PROFILE, false);
            check(last.heading.equals("LAST KNOWN") && last.value == -1
                    && !last.caption.contains("SPL"), status);
        }
        for (int direct : new int[]{1, 2}) {
            DialReading fixed = DialReading.of(snapshot(136, 0, direct, 0), PROFILE, false);
            check(!fixed.showDb && fixed.value == -1 && !fixed.caption.contains("SPL"), "fixed");
        }
        for (int output : new int[]{-1, 1, 3}) {
            DialReading other = DialReading.of(snapshot(136, output, 0, 0), PROFILE, false);
            check(!other.heading.equals("LYD 5") && !other.heading.equals("T5")
                    && !other.caption.contains("SPL"), "unknown or non-XLR " + output);
        }
        check(!DialReading.of(snapshot(136, 0, -1, 0), PROFILE, false).caption.contains("SPL"),
                "unknown direct mode");
        check(!DialReading.of(snapshot(-1, 0, 0, 0), PROFILE, false).showDb, "unknown volume");
        String[] gains = {"Headphones", "Low gain", "Medium gain", "High gain", "Gain 3"};
        for (int gain = -1; gain <= 3; gain++) {
            WidgetState hp = snapshot(136, 2, 1, gain);
            DialReading t5 = DialReading.of(WidgetState.decode(hp.encode(), false), PROFILE, false);
            check(t5.heading.equals("T5") && t5.showDb && t5.number.equals("−32")
                    && t5.caption.equals(gains[gain + 1]), "headphone gain " + gain);
        }
        check(DialReading.of(xlr, "", false).caption.equals(speakers.caption), "return to XLR");
        check(xlr.encode().equals(cached), "render mutated widget snapshot");
        for (String key : new String[]{"switchDb", "metres", "signal", "trim", "signature",
                "refVol", "reading", LINK.ip, LINK.identity})
            check(!cached.contains(key), "private field in widget state " + key);
    }

    public static void main(String[] args) {
        scale();
        settings();
        routes();
        System.out.println("PASS " + checks + " native dial checks across all half steps, profiles and routes");
    }
}
