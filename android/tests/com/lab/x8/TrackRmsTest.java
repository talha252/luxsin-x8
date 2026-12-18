package com.lab.x8;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Host-side vectors with known power. No Android runtime, playback or network. */
public final class TrackRmsTest {
    private static int checks;
    private static void check(boolean value) {
        if (!value) throw new AssertionError("Case " + (checks + 1));
        ++checks;
    }
    private static void reject(Runnable invalid) {
        try { invalid.run(); }
        catch (IllegalArgumentException | IllegalStateException expected) { check(true); return; }
        throw new AssertionError("invalid value accepted");
    }
    private static ByteBuffer block(int length) {
        return ByteBuffer.allocate(length).order(ByteOrder.nativeOrder());
    }
    private static void wave(boolean floating, int channels, double right, double level) {
        int rate = 48000;
        TrackRms rms = new TrackRms(rate, channels, floating);
        ByteBuffer bytes = block(rate * channels * (floating ? 4 : 2));
        double gain = Math.pow(10.0, level / 20);
        for (int sample = 0; sample < rate; sample++) {
            double left = gain * Math.sin((2 * Math.PI * 1000 / rate) * sample);
            for (int ch = 0; ch < channels; ++ch) {
                double value = ch == 0 ? left : left * right;
                if (floating) bytes.putFloat((float) value);
                else bytes.putShort((short) Math.min(32767, Math.round(value * 32768)));
            }
        }
        bytes.flip();
        rms.add(bytes);
        double correction = channels == 1 ? 0 : 10 * Math.log10((1 + right * right) / 2);
        check(Math.abs(rms.db() - level - correction) < 0.002);
        check(rms.seconds() == 1.0);
    }
    public static void main(String[] args) {
        for (boolean floating : new boolean[]{false, true}) {
            wave(floating, 1, 0, 0);
            wave(floating, 2, 1, -6);
            wave(floating, 2, -1, -18);
            wave(floating, 2, 0, -12);
            wave(floating, 2, .5, -20);
        }
        TrackRms limit = new TrackRms(8000, 2, false);
        reject(limit::db);
        limit.add(block(29 * 8000 * 4));
        check(limit.seconds() == 29 && !limit.full() && limit.db() == Double.NEGATIVE_INFINITY);
        ByteBuffer full = block(2 * 8000 * 4);
        while (full.hasRemaining()) full.putShort(Short.MIN_VALUE);
        full.flip();
        limit.add(full);
        check(limit.full() && limit.seconds() == 30 && full.remaining() == 32000);
        check(Math.abs(limit.db() - 10 * Math.log10(2.0 / 30)) < 1e-10);
        reject(() -> new TrackRms(100, 1, true));
        reject(() -> new TrackRms(768000, 1, false));
        reject(() -> new TrackRms(44100, 0, true));
        reject(() -> new TrackRms(44100, 6, false));
        reject(() -> new TrackRms(44100, 2, false).add(block(2)));
        reject(() -> new TrackRms(48000, 1, true).add(block(4).putFloat(0, Float.NaN)));
        reject(() -> new TrackRms(48000, 1, true).add(block(4).putFloat(0, Float.POSITIVE_INFINITY)));
        reject(() -> new TrackRms(48000, 1, true).add(block(4).putFloat(0, -1.25f)));
        System.out.println("PASS " + checks + " track RMS assertions. PCM16, float, silence, channel power and 30 s cap.");
    }
}
