package com.lab.x8;

/**
 * Fixed-rate mono analysis. One worker owns one instance per measurement.
 * All windows advance on PCM sample counts, independently of WebView polling.
 * Numeric references: ITU-R BS.1770-5 Annexes 1 and 2, EBU Tech 3341.
 */
final class MicLoudness {
    static final int RATE = 48000, BLOCK = RATE / 10;
    private final Spectrum spectrum = new Spectrum(RATE, 1);

    private static final class Biquad {
        final double b0, b1, b2, a1, a2;
        double u, v;
        Biquad(double b0, double b1, double b2, double a1, double a2) {
            this.b0 = b0;
            this.b1 = b1;
            this.b2 = b2;
            this.a1 = a1;
            this.a2 = a2;
        }
        double next(double x) {
            double y = b0 * x + u;
            u = b1 * x - a1 * y + v;
            v = b2 * x - a2 * y;
            return y;
        }
    }

    private final Biquad shelf = new Biquad(1.53512485958697, -2.69169618940638,
            1.19839281085285, -1.69065929318241, 0.73248077421585);
    private final Biquad highPass = new Biquad(1, -2, 1, -1.99004745483398, 0.99007225036621);

    // A weighting at 48 kHz. Bilinear high-pass pairs (20.599 Hz twice,
    // 107.653 and 737.862 Hz), then a biquad fit to the remaining response
    // including the two 12194.217 Hz poles. Normalize at 1 kHz. The fit avoids
    // large high-frequency warping from bilinear conversion near Nyquist.
    private final Biquad a1 = new Biquad(1, -2, 1, -1.9946144559930215, 0.9946217070140843);
    private final Biquad a2 = new Biquad(1, -2, 1, -1.8938704947230707, 0.8951597690946617);
    private final Biquad a3 = new Biquad(0.5948245377068646, -0.01573379583442554,
            -0.08583571506488327, -0.7175988943587216, 0.13262926297670619);

    // 4x true-peak FIR. Annex 2 phases 2 and 3 are reversed phases 1 and 0.
    // The integer numerators have a common denominator of 8192. Floating point
    // preserves overshoot. The delay line spans block boundaries.
    private static final int[] PHASE_0 = {14, 90, -161, 272, -487, 1125, 7964, -838, 390, -218, 122, -68};
    private static final int[] PHASE_1 = {-239, 240, -424, 730, -1364, 3810, 6388, -1641, 832, -477, 271, -155};
    private final double[] delay = new double[24];
    private int head;
    private double interpolate(double sample) {
        if (--head < 0) head = 11;
        delay[head] = delay[head + 12] = sample;
        double p = 0, q = 0, r = 0, s = 0;
        for (int i = 0; i < 12; ++i) {
            double a = delay[head + i], b = delay[head + 11 - i];
            p += PHASE_0[i] * a;
            q += PHASE_1[i] * a;
            r += PHASE_1[i] * b;
            s += PHASE_0[i] * b;
        }
        return Math.max(Math.max(Math.abs(p), Math.abs(q)), Math.max(Math.abs(r), Math.abs(s))) / 8192;
    }

    private static double db(double power) {
        return power > 1e-12 ? 10 * Math.log10(power) : Double.NaN;
    }
    private static double lufs(double power) { return db(power) - .691; }

    // 400 ms overlapping blocks, 100 ms hop. Bounded histogram for the
    // changing relative gate. Gate resolution is 0.01 LU. Keep the exact sums
    // of block energies rather than reconstructing them from bin centers.
    private final double[] powers = new double[8401];
    private final long[] counts = new long[powers.length];
    private long count;
    private double sum;
    private double integrate(double power) {
        double loudness = lufs(power);
        if (loudness > -70) {
            int i = Math.min(powers.length - 1, (int) ((loudness + 70) * 100));
            powers[i] += power;
            counts[i]++;
            sum += power;
            count++;
        }
        if (count == 0) return Double.NaN;
        double gate = lufs(sum / count) - 10;
        if (gate <= -70) return lufs(sum / count);
        int first = (int) Math.round((gate + 70) * 100);
        double accepted = 0;
        long n = 0;
        for (int i = first; i < powers.length; ++i) {
            accepted += powers[i];
            n += counts[i];
        }
        return n == 0 ? Double.NaN : lufs(accepted / n);
    }

    private final double[] kHistory = new double[30], aHistory = new double[30];
    private long blocks, lastOver = -30;
    private int cursor;
    private double hold;
    private boolean clipHold;
    private double mean(double[] history, int length) {
        if (blocks < length) return Double.NaN;
        double power = 0;
        for (int i = 1; i <= length; ++i) power += history[(cursor + 30 - i) % 30];
        return power / length;
    }

    // A reference reading must span three stable, unclipped seconds. The UI
    // applies a session-only reference offset. A phone is not a calibrated SLM.
    private double calibration() {
        if (blocks < 30 || blocks - lastOver < 30) return Double.NaN;
        double min = Double.POSITIVE_INFINITY, max = 0;
        for (double a : aHistory) {
            min = Math.min(min, a);
            max = Math.max(max, a);
        }
        if (min < 1e-8 || max > min * 2) return Double.NaN;
        return db(mean(aHistory, 30));
    }

    private static String reading(double value) {
        return Double.isFinite(value) ? Double.toString(Math.round(value * 100) / 100.0) : "null";
    }

    String analyze(short[] pcm, String source) {
        if (pcm == null || pcm.length != BLOCK ||
                !("unprocessed".equals(source) || "voice".equals(source) || "mic".equals(source)))
            throw new IllegalArgumentException();
        double power = 0, kPower = 0, aPower = 0, peak = 0, truePeak = 0;
        boolean clipped = false;
        for (short sample : pcm) {
            if (sample == Short.MIN_VALUE || sample == Short.MAX_VALUE) clipped = true;
            double x = sample / 32768.0;
            double k = highPass.next(shelf.next(x));
            double a = a3.next(a2.next(a1.next(x)));
            power += x * x;
            kPower += k * k;
            aPower += a * a;
            peak = Math.max(peak, Math.abs(x));
            truePeak = Math.max(truePeak, interpolate(x));
        }
        truePeak = Math.max(peak, truePeak);
        hold = Math.max(hold, truePeak);
        kHistory[cursor] = kPower / BLOCK;
        aHistory[cursor] = aPower / BLOCK;
        cursor = (cursor + 1) % 30;
        blocks++;
        if (clipped || truePeak >= 1) lastOver = blocks;
        clipHold |= clipped; // A delayed display poll must not miss a single overloaded sample.
        double blockPower = mean(kHistory, 4);
        spectrum.push(pcm, BLOCK);
        String visual = spectrum.frame();
        return visual.substring(0, visual.length() - 1)
                + ",\"source\":\"" + source + "\",\"seconds\":" + blocks / 10.0
                + ",\"rms\":" + reading(db(power / BLOCK))
                + ",\"peak\":" + reading(db(peak * peak))
                + ",\"truePeak\":" + reading(db(truePeak * truePeak))
                + ",\"peakHold\":" + reading(db(hold * hold))
                + ",\"clip\":" + clipHold
                + ",\"momentary\":" + reading(lufs(blockPower))
                + ",\"shortTerm\":" + reading(lufs(mean(kHistory, 30)))
                + ",\"integrated\":" + reading(integrate(blockPower))
                + ",\"aWeighted\":" + reading(db(mean(aHistory, 10)))
                + ",\"calibration\":" + reading(calibration()) + "}";
    }
}
