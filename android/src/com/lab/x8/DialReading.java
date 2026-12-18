package com.lab.x8;

import java.util.Map;

/** Local readout only. No part of the display transform is used to set volume. */
final class DialReading {
    final String heading, number, caption;
    final int value;
    final boolean showDb;

    private DialReading(String heading, String number, String caption, int value, boolean showDb) {
        this.heading = heading;
        this.number = number;
        this.caption = caption;
        this.value = value;
        this.showDb = showDb;
    }

    // Same angles as db.js. The 120…170 interval gets 65% of the sweep.
    static double fraction(int n) {
        return n <= 120 ? n / 600.0 : n <= 170 ? .20 + (n - 120) * .013 : .85 + (n - 170) * .005;
    }

    static String decibels(int n, boolean tr) {
        int steps = 200 - n;
        return (steps == 0 ? "" : "−") + (steps / 2) + (steps % 2 == 0 ? "" : tr ? ",5" : ".5");
    }

    private static double bounded(Map<?,?> values, String key, double low, double high) {
        Object val = values.get(key);
        if (!(val instanceof Number)) throw new IllegalArgumentException();
        double x = ((Number)val).doubleValue();
        if (!Double.isFinite(x) || x < low || x > high) throw new IllegalArgumentException();
        return x;
    }

    private static Map<?,?> parse(String json, int fields) {
        if (json == null || json.length() > 256) throw new IllegalArgumentException();
        Map<?,?> obj = (Map<?,?>)Json.parse(json);
        if (obj.size() != fields || !Long.valueOf(1).equals(obj.get("schema"))) throw new IllegalArgumentException();
        return obj;
    }

    static boolean validSeat(String json) {
        try {
            Map<?,?> data = parse(json, 4);
            bounded(data, "reading", 0, 130);
            double twice = 2 * bounded(data, "refVol", -99.5, 0);
            return twice == Math.rint(twice) && data.get("signature") instanceof String
                    && ((String)data.get("signature")).matches("[a-f0-9]{16}");
        } catch (RuntimeException invalid) { return false; }
    }

    // An unconfigured installation uses the owner's variable XLR setup.
    // The music and distance defaults are assumptions, not telemetry.
    private static final class Speaker {
        final double metres, full, signal, trim, sensitivity;
        Speaker(String json) {
            if ("".equals(json)) {
                metres = 3.5; full = 4.2; signal = -18; trim = 0; sensitivity = -6;
                return;
            }
            Map<?,?> data = parse(json, 6);
            metres = bounded(data, "metres", .5, 15);
            full = bounded(data, "full", .01, 10);
            signal = bounded(data, "signal", -60, 0);
            trim = bounded(data, "trim", -100, 0);
            if (data.containsKey("switchDb") && data.get("switchDb") == null) sensitivity = Double.NaN;
            else {
                sensitivity = bounded(data, "switchDb", -6, 6);
                if (sensitivity != -6 && sensitivity != 0 && sensitivity != 6) throw new IllegalArgumentException();
            }
        }
    }

    static boolean validProfile(String json) {
        try {
            new Speaker(json);
            return true;
        } catch (RuntimeException invalid) { return false; }
    }

    static int estimate(int n, String json) {
        if (n <= 0 || n > 200) return -1;
        try {
            Speaker p = new Speaker(json);
            if (!Double.isFinite(p.sensitivity)) return -1;
            double reference = p.full * Math.pow(10, (n / 2.0 - 100 + p.trim) / 20);
            double limit = p.sensitivity < 0 ? 3.1 : p.sensitivity > 0 ? .775 : 1.5;
            if (reference >= limit) return -1;
            double v = reference * Math.pow(10, p.signal / 20);
            double pair = 85 + 20 * Math.log10(v / .1) + p.sensitivity + 10 * Math.log10(2);
            double spl = pair - 20 * Math.log10(p.metres);
            return pair < 106 && spl >= 0 && spl <= 130 ? (int)Math.round(spl) : -1;
        } catch (RuntimeException invalid) { return -1; }
    }

    static DialReading of(WidgetState s, String profile, boolean locked) {
        boolean tr = s.tr;
        if ("unpaired".equals(s.status))
            return new DialReading(tr ? "KURULUM" : "SETUP", "X8", tr ? "Bağlan" : "Connect", -1, false);
        int n = s.value("volume"), route = s.value("output"), direct = s.value("dacVolumeDirect");
        boolean fresh = "ready".equals(s.status) || "changed".equals(s.status);
        String heading = !fresh ? (tr ? "SON DEĞER" : "LAST KNOWN") :
                route == 0 ? "LYD 5" : route == 1 ? "RCA" : route == 2 ? "T5" : "X8";
        if (route != 2 && direct > 0)
            return new DialReading(heading, tr ? "Sabit" : "Fixed", tr ? "Doğrudan" : "Passthrough", -1, false);
        if (n < 1 || n > 200)
            return new DialReading(heading, "—", n == 0 ? (tr ? "En düşük" : "Minimum") : "X8", -1, false);
        String caption = tr ? "X8 ayarı" : "X8 setting";
        if (!fresh) caption = tr ? "X8’i kontrol et" : "Check X8";
        else if (locked) caption = tr ? "Kilitli" : "Locked";
        else if (route == 2) {
            String[] gains = tr ? new String[]{"Düşük kazanç","Orta kazanç","Yüksek kazanç","Kazanç 3"}
                    : new String[]{"Low gain","Medium gain","High gain","Gain 3"};
            int g = s.value("dacGain");
            caption = g >= 0 && g < gains.length ? gains[g] : tr ? "Kulaklık" : "Headphones";
        } else if (route == 0 && direct == 0) {
            int db = estimate(n, profile);
            if (db >= 0) caption = "≈" + db + " dB SPL";
        }
        return new DialReading(heading, decibels(n, tr), caption, fresh ? n : -1, true);
    }
}
