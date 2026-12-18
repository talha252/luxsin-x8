package com.lab.x8;

import java.util.Arrays;

/**
 * Streaming PCM16 analyzer for one worker thread. Only levels and a spectral
 * envelope leave the worker. All dB values use a full-scale sine as the reference.
 */
final class Spectrum {
    private static final int BANDS = 72;
    private static final double RATIO = Math.pow(16000.0 / 30.0, 1.0 / (BANDS - 1));
    private final int rate, channels, size;
    private final double alpha;
    private final double[] left, right, window, real, imag, cos, sin, power;
    private final int[] reversed;
    private final double[] centers = new double[BANDS];
    private int cursor;
    private double rectL, rectR, meterL, meterR;

    Spectrum(int sampleRate, int channels) {
        if (sampleRate < 8000 || sampleRate > 192000 || (channels != 1 && channels != 2))
            throw new IllegalArgumentException();
        this.rate = sampleRate;
        this.channels = channels;
        // Two cascaded one-pole filters reach 99% after 6.638 time constants.
        alpha = 1 - Math.exp(-6.638 / (0.300 * rate));

        int n = 1024;
        while (n < rate * 0.064) n <<= 1;
        size = n; // 4096 at 44.1 or 48 kHz. Pad to twice this length for smoother peaks.
        left = new double[n];
        right = new double[n];
        window = new double[n];
        real = new double[2 * n];
        imag = new double[2 * n];
        cos = new double[n];
        sin = new double[n];
        power = new double[n + 1];
        reversed = new int[n];
        int shift = 32 - Integer.numberOfTrailingZeros(2 * n);
        for (int i = 0; i < n; i++) {
            // A periodic Hann window sums to n/2. A unit sine contributes half
            // its amplitude to each side of the spectrum, hence the 4/n gain.
            window[i] = (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) * (4.0 / n);
            reversed[i] = Integer.reverse(i) >>> shift;
            cos[i] = Math.cos(-Math.PI * i / n);
            sin[i] = Math.sin(-Math.PI * i / n);
        }
        for (int i = 0; i < BANDS; i++)
            centers[i] = 30.0 * Math.pow(RATIO, i) * (2 * n) / rate;
    }

    /** count is the number of interleaved samples, including both channels for stereo. */
    void push(short[] interleaved, int count) {
        if (interleaved == null || count < 0 || count > interleaved.length || count % channels != 0)
            throw new IllegalArgumentException();
        for (int i = 0; i < count; i += channels) {
            double l = interleaved[i] / 32768.0;
            double r = channels == 2 ? interleaved[i + 1] / 32768.0 : 0;
            left[cursor] = l;
            right[cursor] = r;
            cursor = (cursor + 1) & (size - 1);
            // VU-style full-wave rectification, independent of UI refresh rate.
            rectL += alpha * (Math.abs(l) - rectL);
            rectR += alpha * (Math.abs(r) - rectR);
            meterL += alpha * (rectL - meterL);
            meterR += alpha * (rectR - meterR);
        }
    }

    private void transform() {
        Arrays.fill(real, 0);
        Arrays.fill(imag, 0);
        for (int i = 0; i < size; i++) {
            int source = (cursor + i) & (size - 1);
            real[reversed[i]] = left[source] * window[i];
            imag[reversed[i]] = right[source] * window[i];
        }
        // Pack L + jR into one radix-2 FFT. The positive and negative bin
        // powers sum to twice the separate L and R powers, even in anti-phase.
        int length = real.length;
        for (int half = 1; half < length; half <<= 1) {
            int stride = size / half;
            for (int start = 0; start < length; start += half * 2) {
                for (int a = start, k = 0; a < start + half; a++, k += stride) {
                    int b = a + half;
                    double x = real[b] * cos[k] - imag[b] * sin[k];
                    double y = real[b] * sin[k] + imag[b] * cos[k];
                    real[b] = real[a] - x;
                    imag[b] = imag[a] - y;
                    real[a] += x;
                    imag[a] += y;
                }
            }
        }
        for (int i = 1; i <= size; i++) {
            int j = length - i;
            power[i] = (real[i] * real[i] + imag[i] * imag[i]
                    + real[j] * real[j] + imag[j] * imag[j]) / (2 * channels);
        }
    }

    // Peak-bin envelope, not integrated band energy. Interpolate the narrower
    // bass bands and leave centers above Nyquist at the silence floor.
    private double band(double center) {
        if (center >= size) return 0;
        double edge = Math.sqrt(RATIO);
        if (center * (edge - 1 / edge) < 1.5) {
            int k = (int) Math.round(center);
            double f = center - k;
            double a = power[k - 1], b = power[k], c = power[k + 1];
            return b + 0.5 * f * (c - a + f * (a - 2 * b + c));
        }
        int end = Math.min(size, (int) Math.ceil(center * edge));
        double peak = 0;
        for (int i = (int) Math.ceil(center / edge); i < end; i++)
            peak = Math.max(peak, power[i]);
        return peak;
    }

    private static double db(double power) {
        return power <= 0 ? -96 : Math.max(-96, Math.round(100 * Math.log10(power)) / 10.0);
    }

    private static double level(double rectified) {
        // Mean absolute amplitude of a unit sine is 2/pi. A square wave
        // can read +3.9 dB on this scale. These values are not SPL.
        double gain = rectified * Math.PI / 2;
        return db(gain * gain);
    }

    /** Snapshot at the end of the latest push. A mono source mirrors the single level. */
    String frame() {
        transform();
        StringBuilder out = new StringBuilder(600);
        out.append("{\"left\":").append(level(meterL))
                .append(",\"right\":").append(level(channels == 1 ? meterL : meterR))
                .append(",\"bands\":[");
        for (int i = 0; i < BANDS; i++) {
            if (i != 0) out.append(',');
            out.append(db(band(centers[i])));
        }
        return out.append("],\"channels\":").append(channels)
                .append(",\"rate\":").append(rate).append('}').toString();
    }
}
