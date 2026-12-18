package com.lab.x8;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

/** Synthetic PCM fixtures. No Android context or audio devices are used. */
public final class SpectrumTest {
    private static int checks;
    private static void check(boolean ok, String message) {
        if (!ok) throw new AssertionError(message);
        ++checks;
    }
    private static void near(double got, double expected, double error) {
        check(Math.abs(got - expected) <= error, "Expected " + expected + ", got " + got);
    }
    private static void reject(Runnable action) {
        try { action.run(); }
        catch (IllegalArgumentException expected) { checks++; return; }
        throw new AssertionError("Invalid input accepted");
    }

    private static final class Reading {
        final double left, right;
        final double[] bands = new double[72];
        int peak;
        Reading(Spectrum input, int rate, int channels) {
            Map<?,?> data = (Map<?,?>) Json.parse(input.frame());
            check(data.size() == 5 && data.get("rate").equals((long) rate)
                    && data.get("channels").equals((long) channels), "Frame schema");
            left = ((Number) data.get("left")).doubleValue();
            right = ((Number) data.get("right")).doubleValue();
            List<?> values = (List<?>) data.get("bands");
            check(values.size() == 72, "Band count");
            for (int i = 0; i < bands.length; i++) {
                bands[i] = ((Number) values.get(i)).doubleValue();
                if (bands[i] > bands[peak]) peak = i;
            }
        }
    }

    private static int band(double hz) {
        return (int) Math.round(71 * Math.log(hz / 30) / Math.log(16000.0 / 30));
    }
    private static short[] tone(int rate, int channels, double hzL, double hzR, double l, double r) {
        short[] samples = new short[rate * channels];
        for (int i = 0; i < rate; i++) {
            double phase = 2 * Math.PI * i / rate;
            samples[channels * i] = (short) Math.round(32767 * l * Math.sin(hzL * phase));
            if (channels == 2)
                samples[channels * i + 1] = (short) Math.round(32767 * r * Math.sin(hzR * phase));
        }
        return samples;
    }

    public static void main(String[] args) {
        Spectrum stereo = new Spectrum(48000, 2);
        Reading quiet = new Reading(stereo, 48000, 2);
        near(quiet.left, -96, 0);
        near(quiet.right, -96, 0);
        near(quiet.bands[quiet.peak], -96, 0);

        short[] anti = tone(48000, 2, 1000, 1000, .5, -.5);
        stereo.push(anti, anti.length);
        Reading opposite = new Reading(stereo, 48000, 2);
        near(opposite.left, -6.02, .1);
        near(opposite.right, opposite.left, 0);
        near(opposite.peak, band(1000), 0);
        near(opposite.bands[opposite.peak], -6.02, .4);
        Spectrum inPhase = new Spectrum(48000, 2);
        inPhase.push(tone(48000, 2, 1000, 1000, .5, .5), anti.length);
        check(inPhase.frame().equals(stereo.frame()), "Anti-phase channel cancellation");

        Spectrum chunks = new Spectrum(48000, 2);
        for (int i = 0; i < anti.length; i += 674) {
            int end = Math.min(anti.length, i + 674);
            chunks.push(Arrays.copyOfRange(anti, i, end), end - i);
        }
        check(chunks.frame().equals(stereo.frame()), "Chunk dependence");
        chunks.push(new short[0], 0);
        check(chunks.frame().equals(stereo.frame()), "Frame read advances meter");

        stereo.push(tone(48000, 2, 1000, 4000, 1, .25), anti.length);
        Reading split = new Reading(stereo, 48000, 2);
        near(split.left, 0, .1);
        near(split.right, -12.04, .3);
        near(split.bands[band(1000)], -3.01, .4);
        near(split.bands[band(4000)], -15.05, .4);
        check(split.bands[band(2000)] < -80, "Spurious mid-band tone");

        for (int rate : new int[]{44100, 48000, 96000, 192000}) {
            for (double hz : new double[]{30, 90, 440, 1000, 8000, 16000}) {
                Spectrum mono = new Spectrum(rate, 1);
                mono.push(tone(rate, 1, hz, 0, .1, 0), rate);
                Reading single = new Reading(mono, rate, 1);
                near(single.peak, band(hz), 1);
                near(single.bands[single.peak], -20, .5);
                near(single.left, single.right, 0);
            }
        }
        Spectrum lowRate = new Spectrum(8000, 1);
        lowRate.push(tone(8000, 1, 3500, 0, 1, 0), 8000);
        Reading narrow = new Reading(lowRate, 8000, 1);
        for (int i = band(4000) + 1; i < narrow.bands.length; i++)
            near(narrow.bands[i], -96, 0);

        Spectrum vu = new Spectrum(48000, 1);
        short[] sine = tone(48000, 1, 1000, 0, 1, 0);
        vu.push(sine, 4800);
        near(new Reading(vu, 48000, 1).left, -3.76, .15);
        vu.push(sine, 9600);
        near(new Reading(vu, 48000, 1).left, -.09, .08);
        vu.push(new short[48000], 48000);
        Reading rested = new Reading(vu, 48000, 1);
        near(rested.left, -96, 0);
        near(rested.bands[rested.peak], -96, 0);

        reject(() -> new Spectrum(7999, 1));
        reject(() -> new Spectrum(192001, 2));
        reject(() -> new Spectrum(44100, 3));
        reject(() -> stereo.push(null, 2));
        reject(() -> stereo.push(anti, -2));
        reject(() -> stereo.push(anti, anti.length + 2));
        reject(() -> stereo.push(anti, 1));
        System.out.println("PASS " + checks + " spectrum assertions, stereo power, mono, bands, VU and silence");
    }
}
