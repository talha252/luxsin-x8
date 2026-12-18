package com.lab.x8;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Streaming power across interleaved channels. Never sum stereo samples before squaring. */
final class TrackRms {
    static final int SECONDS = 30;
    final int rate, channels;
    final boolean floating;
    private final int sampleLimit;
    private int samples;
    private double energy;

    TrackRms(int rate, int channels, boolean floating) {
        if (rate < 8000 || rate > 192000 || (channels != 1 && channels != 2))
            throw new IllegalArgumentException();
        this.rate = rate;
        this.channels = channels;
        this.floating = floating;
        sampleLimit = SECONDS * channels * rate;
    }

    boolean full() { return samples >= sampleLimit; }

    void add(ByteBuffer pcm) {
        int width = floating ? 4 : 2;
        if (pcm.remaining() % (channels * width) != 0) throw new IllegalArgumentException();
        pcm.order(ByteOrder.nativeOrder());
        int count = Math.min(sampleLimit - samples, pcm.remaining() / width);
        for (int i = 0; i < count; ++i) {
            double value = floating ? pcm.getFloat() : pcm.getShort() / 32768.0;
            if (!Double.isFinite(value) || Math.abs(value) > 1) throw new IllegalArgumentException();
            energy += value * value;
        }
        samples += count;
    }

    double seconds() { return (double) samples / (rate * channels); }

    // The mean square of a full-scale sine is 0.5. Silence has no finite dB result.
    double db() {
        if (samples == 0) throw new IllegalStateException();
        return 10 * Math.log10(2 * energy / samples);
    }
}
