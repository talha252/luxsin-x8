package com.lab.x8;

import java.util.List;
import java.util.Map;

/** Offline mono PCM fixtures, including cross-checks with FFmpeg ebur128 at 48 kHz. */
public final class MicLoudnessTest {
    private static int assertions;
    private static void check(boolean ok, String reason) {
        if (!ok) throw new AssertionError(reason);
        assertions++;
    }
    private static double db(Map<?,?> frame, String key) {
        Object value = frame.get(key);
        if (!(value instanceof Number)) throw new AssertionError("Missing value for " + key);
        return ((Number) value).doubleValue();
    }
    private static void near(Map<?,?> frame, String key, double expected, double tolerance) {
        double value = db(frame, key);
        check(Math.abs(value - expected) <= tolerance, key + " expected " + expected + ", got " + value);
    }
    private static void blank(Map<?,?> frame, String... keys) {
        for (String k : keys) check(frame.containsKey(k) && frame.get(k) == null, "Expected no " + k);
    }
    private static short[] tone(int hz, double amplitude) {
        short[] result = new short[MicLoudness.BLOCK];
        for (int i = 0; i < result.length; ++i) {
            double angle = (2 * Math.PI * hz * i) / MicLoudness.RATE;
            result[i] = (short) Math.round(32767 * amplitude * Math.sin(angle));
        }
        return result;
    }
    private static Map<?,?> feed(MicLoudness m, short[] samples, int blocks) {
        String frame = null;
        for (int n = 0; n < blocks; ++n) frame = m.analyze(samples, "unprocessed");
        return (Map<?,?>) Json.parse(frame);
    }
    private static void reject(Runnable r) {
        try { r.run(); }
        catch (IllegalArgumentException ok) { ++assertions; return; }
        throw new AssertionError("Invalid frame accepted");
    }

    public static void main(String[] args) {
        MicLoudness m = new MicLoudness();
        short[] quiet = new short[4800], reference = tone(1000, .1);
        reject(() -> new MicLoudness().analyze(null, "mic"));
        reject(() -> new MicLoudness().analyze(new short[4799], "mic"));
        reject(() -> new MicLoudness().analyze(quiet, "unknown"));
        Map<?,?> f = feed(m, reference, 3);
        near(f, "seconds", .3, 0);
        near(f, "rate", 48000, 0);
        near(f, "channels", 1, 0);
        check(((List<?>) f.get("bands")).size() == 72 && f.size() == 17, "Schema, no PCM");
        check("unprocessed".equals(f.get("source")) && Boolean.FALSE.equals(f.get("clip")), "Source");
        near(f, "rms", -23.01, .02);
        near(f, "peak", -20, .01);
        near(f, "truePeak", -20, .2);
        blank(f, "integrated", "momentary", "shortTerm", "aWeighted", "calibration");
        f = feed(m, reference, 1);
        near(f, "integrated", -23, .04);
        near(f, "momentary", -23, .04);
        blank(f, "shortTerm", "aWeighted", "calibration");
        f = feed(m, reference, 6);
        near(f, "aWeighted", -23.01, .02);
        blank(f, "shortTerm", "calibration");
        f = feed(m, reference, 19);
        blank(f, "shortTerm", "calibration");
        f = feed(m, reference, 1);
        near(f, "shortTerm", -23, .04);
        near(f, "calibration", -23.01, .02);
        near(f, "seconds", 3, 0);

        // 3 s at -20 dBFS peak followed by 3 s at -60 dBFS peak. The quiet
        // section clears the absolute gate but falls below the relative gate.
        short[] low = tone(1000, .001);
        f = feed(m, low, 1);
        blank(f, "calibration");
        f = feed(m, low, 29);
        near(f, "integrated", -23.2, .08);
        near(f, "momentary", -63, .15);
        near(f, "shortTerm", -62.7, .08);
        f = feed(new MicLoudness(), tone(1000, .0001), 30);
        blank(f, "integrated", "calibration");
        f = feed(new MicLoudness(), quiet, 30);
        blank(f, "rms", "peak", "truePeak", "peakHold", "momentary", "shortTerm",
                "integrated", "aWeighted", "calibration");

        // Reference A curve, relative to the -23.01 dBFS RMS of a 0.1-peak sine.
        double[][] expected = {{20,-50.39},{100,-19.14},{500,-3.25},{1000,0},
                {4000,.96},{8000,-1.15},{12500,-4.25},{16000,-6.71},{20000,-9.35}};
        for (double[] pair : expected) {
            f = feed(new MicLoudness(), tone((int) pair[0], .1), 13);
            near(f, "aWeighted", -23.01 + pair[1], .14);
            if (pair[0] == 100) near(f, "integrated", -24.8, .08);
            if (pair[0] == 4000) near(f, "integrated", -19.7, .08);
        }

        // 12 kHz sine at 45 degrees, beyond full scale between sample points.
        short[] over = new short[4800];
        for (int i = 0; i < over.length; i++) over[i] = (short) (i % 4 < 2 ? 26000 : -26000);
        m = new MicLoudness();
        f = feed(m, over, 30);
        near(f, "peak", -2.01, .02);
        near(f, "truePeak", 1, .3);
        check(Boolean.FALSE.equals(f.get("clip")), "True peak and PCM clipping are distinct");
        blank(f, "calibration");
        double maximum = db(f, "peakHold");
        check(maximum >= db(f, "truePeak"), "Peak hold");
        f = feed(m, quiet, 2);
        near(f, "peakHold", maximum, 0);
        blank(f, "truePeak", "peak");
        for (short rail : new short[]{Short.MIN_VALUE, Short.MAX_VALUE}) {
            short[] clipped = reference.clone();
            clipped[1000] = rail;
            f = feed(m, clipped, 1);
            check(Boolean.TRUE.equals(f.get("clip")), "PCM rail");
            blank(f, "calibration");
        }
        f = feed(m, reference, 29);
        blank(f, "calibration");
        check(Boolean.TRUE.equals(f.get("clip")), "Clip persists until reset");
        near(feed(m, reference, 1), "calibration", -23.01, .02);
        System.out.println("PASS " + assertions + " microphone DSP checks, K and A weighting, " +
                "gated LUFS, 4x intersample peaks, reference timing, clipping and silence");
    }
}
