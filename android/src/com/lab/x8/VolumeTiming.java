package com.lab.x8;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;

/** Rolling in-memory latency of confirmed dashboard steps for the current X8. */
final class VolumeTiming {
    private final X8Client.StepTimes[] samples = new X8Client.StepTimes[64];
    private int next, count;

    synchronized void add(X8Client.StepTimes sample) {
        if (sample == null || sample.preflightNs < 0 || sample.writeNs < 0 || sample.confirmNs < 0)
            return;
        samples[next] = sample;
        next = (next + 1) % samples.length;
        if (count < samples.length) count++;
    }

    // Calculate on demand, away from the volume dispatch path. Each stage
    // has its own distribution. Total percentiles use complete transactions.
    synchronized String snapshot() {
        if (count == 0) return "{\"count\":0}";
        long[] preflight = new long[count], write = new long[count];
        long[] confirm = new long[count], total = new long[count];
        for (int i = 0; i < count; i++) {
            X8Client.StepTimes s = samples[i];
            preflight[i] = s.preflightNs;
            write[i] = s.writeNs;
            confirm[i] = s.confirmNs;
            total[i] = s.preflightNs + s.writeNs + s.confirmNs;
        }
        Map<String, Number> out = new LinkedHashMap<>();
        out.put("count", count);
        out.put("median", medianMs(total));
        // The preceding median call sorts total. Use nearest rank for P95.
        out.put("p95", Math.round(total[(95 * count - 1) / 100] / 1_000_000.0));
        out.put("preflight", medianMs(preflight));
        out.put("write", medianMs(write));
        out.put("confirm", medianMs(confirm));
        return Json.encode(out);
    }

    private static long medianMs(long[] values) {
        Arrays.sort(values);
        int hi = values.length / 2, lo = (values.length - 1) / 2;
        return Math.round((values[lo] + values[hi]) / 2_000_000.0);
    }
}
